import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildBrain } from '../src/brain/build.js';
import { flowId, symbolId } from '../src/graph/ids.js';
import { readGraph, writeGraph } from '../src/graph/jsonl.js';
import { createServer } from '../src/mcp/server.js';
import { scanProject } from '../src/scan/scan.js';

let root: string;
let project: string;
let brain: string;
let client: Client;

const FILES: Record<string, string> = {
  'src/auth/session.ts': [
    `export class Session {`,
    `  refresh() { return this.validate(); }`,
    `  validate() { return true; }`,
    `}`,
  ].join('\n'),
  'src/auth/login.ts': [
    `import { Session } from './session.js';`,
    `export function login(user: string) { const s = new Session(); s.refresh(); return user; }`,
  ].join('\n'),
  'src/api/routes.ts': [
    `import { login } from '../auth/login.js';`,
    `export function handleLogin() { return login('x'); }`,
  ].join('\n'),
  'src/api/admin.ts': [
    `import { handleLogin } from './routes.js';`,
    `export function adminLogin() { return handleLogin(); }`,
  ].join('\n'),
  'src/util/format.ts': `export function format(s: string) { return s.trim(); }\nexport function login() {}\n`,
};

async function put(files: Record<string, string>): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(project, path)), { recursive: true });
    await writeFile(join(project, path), content);
  }
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  const text = (result.content as { type: string; text: string }[])[0]!.text;
  return { isError: result.isError === true, text };
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'neuroplex-mcp-'));
  project = join(root, 'shop');
  brain = join(root, 'shop-brain');
  await put(FILES);
  await scanProject({ projectDir: project, brainDir: brain });

  // Simulate AI enrichment: a summary, a concept and a flow.
  const graph = await readGraph(brain);
  const login = symbolId('src/auth/login.ts', 'login');
  graph.updateNode(login, { summary: 'Authenticates a user and opens a session.' });
  graph.addNode({ id: 'concept:authentication', type: 'concept', name: 'Authentication' });
  graph.addEdge({ from: login, to: 'concept:authentication', type: 'implements_concept' });
  graph.addNode({ id: flowId('Sign in'), type: 'flow', name: 'Sign in' });
  graph.addEdge({ from: symbolId('src/api/routes.ts', 'handleLogin'), to: flowId('Sign in'), type: 'step_of', props: { order: 1 } });
  graph.addEdge({ from: login, to: flowId('Sign in'), type: 'step_of', props: { order: 2 } });
  await writeGraph(brain, graph);
  await buildBrain({ brainDir: brain });

  const server = await createServer(brain);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: 'test', version: '1.0.0' });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
});

afterAll(async () => {
  await client?.close();
  await rm(root, { recursive: true, force: true });
});

describe('MCP server', () => {
  it('advertises the read tools and usage instructions', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(
      ['ask', 'explain', 'flow', 'impact', 'neighbors', 'overview', 'path', 'search', 'source', 'status'].sort(),
    );
    expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true);
    expect(client.getInstructions()).toContain('Start with `ask`');
  });

  it('offers the enrichment tools only when asked', async () => {
    const tools = async (options: Parameters<typeof createServer>[1]) => {
      const server = await createServer(brain, options);
      const [a, b] = InMemoryTransport.createLinkedPair();
      const c = new Client({ name: 'test', version: '1.0.0' });
      await Promise.all([server.connect(b), c.connect(a)]);
      const names = (await c.listTools()).tools.map((t) => t.name);
      await c.close();
      return names;
    };
    expect(await tools({ enrich: true })).toEqual(expect.arrayContaining(['pending_tasks', 'submit_task']));
    const readOnly = await tools({ enrich: true, readOnly: true });
    expect(readOnly).toContain('pending_tasks');
    expect(readOnly).not.toContain('submit_task');
  });

  it('ask returns the relevant code, relationships, flows and code in one call', async () => {
    const { text } = await call('ask', { question: 'how does sign in work' });
    expect(text).toContain('FLOW Sign in');
    expect(text).toMatch(/1\. handleLogin \[function\] src\/api\/routes\.ts/);
    const byName = await call('ask', { question: 'what breaks if I change Session' });
    expect(byName.text).toContain('- Session [class] src/auth/session.ts:1  id=src/auth/session.ts#Session');
    expect(byName.text).toContain('affects: login, handleLogin');
    expect(byName.text).toContain('members: refresh, validate');
    expect(byName.text).toContain('CODE src/auth/session.ts:1-4');
    expect(byName.text).toContain('export class Session {');
    // Models sometimes call the argument `query`.
    const aliased = await call('ask', { query: 'what breaks if I change Session' });
    expect(aliased.text).toContain('affects: login, handleLogin');
    const viaQuery = await call('explain', { query: 'src/auth/login.ts' });
    expect(viaQuery.text).toContain('src/auth/login.ts [file]');
    const nothing = await call('ask', { question: 'zzzz' });
    expect(nothing.text).toContain('Nothing in the brain matches');
  });

  it('overview summarizes the project compactly', async () => {
    const { text } = await call('overview');
    expect(text).toMatch(/^shop \(indexed: worktree\)/);
    expect(text).toContain('5 file');
    expect(text).toContain('Core modules: src/auth');
    expect(text).toContain('Concepts:\n  Authentication');
    expect(text).toContain('Flows:\n  Sign in');
  });

  it('search finds symbols by name and by AI summary, with reusable handles', async () => {
    const byName = await call('search', { query: 'session refresh' });
    expect(byName.text.split('\n')[0]).toBe('1. Session.refresh [method] src/auth/session.ts:2  id=src/auth/session.ts#Session.refresh');
    const bySummary = await call('search', { query: 'authenticates', types: ['symbol'] });
    expect(bySummary.text).toMatch(/^1\. login \[function\] src\/auth\/login\.ts:2  id=src\/auth\/login\.ts#login\n   Authenticates a user/);
    // The handle works as an id everywhere.
    const again = await call('explain', { id: 'src/auth/session.ts#Session.refresh' });
    expect(again.text).toMatch(/^Session\.refresh \[method\]/);
  });

  it('explain shows what a node uses and what uses it', async () => {
    const { text } = await call('explain', { id: 'src/auth/login.ts' });
    expect(text).toContain('src/auth/login.ts [file]');
    expect(text).toContain('in: src/auth');
    expect(text).toContain('imports (1): src/auth/session.ts');
    expect(text).toContain('imported by (1): src/api/routes.ts');
  });

  it('explain lists summary, calls, concepts and flows of a symbol', async () => {
    const { text } = await call('explain', { id: symbolId('src/auth/login.ts', 'login') });
    expect(text).toContain('Authenticates a user and opens a session.');
    // `new Session()` resolves, and so does `s.refresh()` through the local's type (`const s = new Session()`).
    expect(text).toContain('calls (2): Session, Session.refresh');
    expect(text).toContain('concepts: Authentication');
    expect(text).toContain('flows: Sign in');
  });

  it('answers "what depends on X?" with impact, nearest first', async () => {
    const { text } = await call('impact', { id: 'Session' });
    expect(text).toContain('may affect 3 node(s) in 3 file(s)');
    expect(text).toMatch(/depth 1: login \[function\][^\n]*\ndepth 2: handleLogin [^\n]*\ndepth 3: adminLogin /);
    const shallow = await call('impact', { id: 'Session', depth: 1 });
    expect(shallow.text).toContain('may affect 1 node(s)');
  });

  it('impact on a file follows importers', async () => {
    const { text } = await call('impact', { id: 'src/auth/login.ts' });
    expect(text).toMatch(/depth 1: src\/api\/routes\.ts \[file\][^\n]*\ndepth 2: src\/api\/admin\.ts \[file\]/);
  });

  it('path shows how two nodes are connected', async () => {
    const { text } = await call('path', { from: 'adminLogin', to: 'Session' });
    expect(text.split('\n').map((l) => l.replace(/ \[.*$/, ''))).toEqual([
      'adminLogin',
      '--calls--> handleLogin',
      '--calls--> login',
      '--calls--> Session',
    ]);
    const reverse = await call('path', { from: 'Session', to: 'adminLogin' });
    expect(reverse.text).toMatch(/^\(reverse direction\)/);
  });

  it('neighbors filters by direction and relationship', async () => {
    const { text } = await call('neighbors', { id: 'module:src/auth', direction: 'in', edgeTypes: ['depends_on'] });
    expect(text.split('\n').slice(1)).toEqual(['<-- depends_on src/api [module]']);
  });

  it('flow returns ordered steps', async () => {
    const { text } = await call('flow', { id: 'Sign in' });
    expect(text).toMatch(/^Sign in\n1\. handleLogin [^\n]*\n2\. login /);
    const notFlow = await call('flow', { id: 'Session' });
    expect(notFlow.isError).toBe(true);
  });

  it('source shows code with line numbers', async () => {
    const { text } = await call('source', { id: 'Session.refresh' });
    expect(text).toContain('src/auth/session.ts:2-2 of 4');
    expect(text).toContain('refresh() { return this.validate(); }');
  });

  it('returns candidates for ambiguous names and an error for unknown ones', async () => {
    const ambiguous = await call('explain', { id: 'login' });
    expect(ambiguous.text).toContain('matches several nodes');
    expect(ambiguous.text).toContain('src/auth/login.ts#login');
    expect(ambiguous.text).toContain('src/util/format.ts#login');
    const missing = await call('explain', { id: 'zzzz-nothing' });
    expect(missing.isError).toBe(true);
    expect(missing.text).toContain('Try `ask` or `search` first');
  });

  it('status reports freshness and sync settings', async () => {
    const { text } = await call('status');
    expect(text).toContain('0 stale');
    expect(text).toContain('auto-sync: off');
  });

  it('serves the notes as resources', async () => {
    const overview = await client.readResource({ uri: 'neuroplex://overview' });
    expect((overview.contents[0] as { text: string }).text).toContain('## At a glance');
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri)).toContain('neuroplex://notes/overview.md');
    const note = await client.readResource({ uri: 'neuroplex://notes/overview.md' });
    expect((note.contents[0] as { text: string }).text).toContain('# shop');
  });

  it('reloads automatically after a rescan', async () => {
    await put({ 'src/auth/logout.ts': `export function logout() {}\n` });
    await scanProject({ projectDir: project, brainDir: brain });
    const { text } = await call('explain', { id: 'logout' });
    expect(text).toMatch(/^logout \[function\] src\/auth\/logout\.ts/);
    // AI knowledge survived the rescan.
    const login = await call('explain', { id: symbolId('src/auth/login.ts', 'login') });
    expect(login.text).toContain('Authenticates a user and opens a session.');
  });
});
