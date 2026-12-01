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
  return { isError: result.isError === true, text, data: result.isError ? undefined : JSON.parse(text) };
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
  it('advertises the tools and usage instructions', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(
      [
        'explain', 'flow', 'get_node', 'impact', 'neighbors', 'overview', 'path', 'pending_tasks', 'search', 'source', 'status',
        'submit_task',
      ].sort(),
    );
    const writers = tools.filter((t) => !t.annotations?.readOnlyHint).map((t) => t.name);
    expect(writers).toEqual(['submit_task']);
    expect(client.getInstructions()).toContain('Call `overview` first');
  });

  it('overview summarizes the project', async () => {
    const { data } = await call('overview');
    expect(data.project.name).toBe('shop');
    expect(data.counts).toMatchObject({ file: 5, concept: 1, flow: 1 });
    expect(data.coreModules.map((m: { id: string }) => m.id)).toContain('module:src/auth');
    expect(data.concepts).toEqual([{ id: 'concept:authentication', type: 'concept', name: 'Authentication' }]);
    expect(data).toHaveProperty('indexedCommit', null); // not a git repo
  });

  it('search finds symbols by name and by AI summary', async () => {
    const byName = await call('search', { query: 'session refresh' });
    expect(byName.data.results[0].id).toBe(symbolId('src/auth/session.ts', 'Session.refresh'));

    const bySummary = await call('search', { query: 'authenticates', types: ['symbol'] });
    expect(bySummary.data.results[0].id).toBe(symbolId('src/auth/login.ts', 'login'));
  });

  it('explain shows what a node uses and what uses it', async () => {
    const { data } = await call('explain', { id: 'src/auth/login.ts' });
    expect(data.node.id).toBe('file:src/auth/login.ts');
    expect(data.parent.id).toBe('module:src/auth');
    expect(data.uses.imports.nodes.map((n: { id: string }) => n.id)).toEqual(['file:src/auth/session.ts']);
    expect(data.usedBy.imports.nodes.map((n: { id: string }) => n.id)).toEqual(['file:src/api/routes.ts']);
  });

  it('explain lists concepts and flows of a symbol', async () => {
    const { data } = await call('explain', { id: symbolId('src/auth/login.ts', 'login') });
    expect(data.node.summary).toBe('Authenticates a user and opens a session.');
    // `new Session()` resolves, and so does `s.refresh()` through the local's type (`const s = new Session()`).
    expect(data.uses.calls.nodes.map((n: { id: string }) => n.id)).toEqual([
      symbolId('src/auth/session.ts', 'Session'),
      symbolId('src/auth/session.ts', 'Session.refresh'),
    ]);
    expect(data.concepts[0].id).toBe('concept:authentication');
    expect(data.flows[0].id).toBe(flowId('Sign in'));
  });

  it('answers "what depends on X?" with impact, nearest first', async () => {
    const { data } = await call('impact', { id: 'Session' });
    expect(data.target.id).toBe(symbolId('src/auth/session.ts', 'Session'));
    expect(data.affected.map((a: { id: string; depth: number }) => [a.id, a.depth])).toEqual([
      [symbolId('src/auth/login.ts', 'login'), 1],
      [symbolId('src/api/routes.ts', 'handleLogin'), 2],
      [symbolId('src/api/admin.ts', 'adminLogin'), 3],
    ]);
    expect(data.files).toBe(3);

    const shallow = await call('impact', { id: 'Session', depth: 1 });
    expect(shallow.data.total).toBe(1);
  });

  it('impact on a file follows importers', async () => {
    const { data } = await call('impact', { id: 'src/auth/login.ts' });
    expect(data.affected.map((a: { id: string }) => a.id)).toEqual(['file:src/api/routes.ts', 'file:src/api/admin.ts']);
  });

  it('path shows how two nodes are connected', async () => {
    const { data } = await call('path', { from: 'adminLogin', to: 'Session' });
    expect(data.found).toBe(true);
    expect(data.direction).toBe('forward');
    expect(data.steps.map((s: { node: { name: string }; edge?: string }) => [s.node.name, s.edge ?? null])).toEqual([
      ['adminLogin', null],
      ['handleLogin', 'calls'],
      ['login', 'calls'],
      ['Session', 'calls'],
    ]);
    const reverse = await call('path', { from: 'Session', to: 'adminLogin' });
    expect(reverse.data.direction).toBe('reverse');
  });

  it('neighbors filters by direction and relationship', async () => {
    const { data } = await call('neighbors', { id: 'module:src/auth', direction: 'in', edgeTypes: ['depends_on'] });
    expect(data.neighbors.map((n: { id: string }) => n.id)).toEqual(['module:src/api']);
  });

  it('flow returns ordered steps', async () => {
    const { data } = await call('flow', { id: 'Sign in' });
    expect(data.steps.map((s: { step: number; name: string }) => [s.step, s.name])).toEqual([
      [1, 'handleLogin'],
      [2, 'login'],
    ]);
    const notFlow = await call('flow', { id: 'Session' });
    expect(notFlow.isError).toBe(true);
  });

  it('returns candidates for ambiguous names and an error for unknown ones', async () => {
    const ambiguous = await call('explain', { id: 'login' });
    expect(ambiguous.data.ambiguous).toBe(true);
    expect(ambiguous.data.candidates.map((c: { id: string }) => c.id)).toEqual([
      symbolId('src/auth/login.ts', 'login'),
      symbolId('src/util/format.ts', 'login'),
    ]);
    const missing = await call('explain', { id: 'zzzz-nothing' });
    expect(missing.isError).toBe(true);
    expect(missing.text).toContain('Try `search` first');
  });

  it('status reports freshness and sync settings', async () => {
    const { data } = await call('status');
    expect(data.sync.autoSync).toBe(false);
    expect(data.stale).toBe(0);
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
    const { data } = await call('explain', { id: 'logout' });
    expect(data.node.id).toBe(symbolId('src/auth/logout.ts', 'logout'));
    // AI knowledge survived the rescan.
    const login = await call('get_node', { id: symbolId('src/auth/login.ts', 'login') });
    expect(login.data.node.summary).toBe('Authenticates a user and opens a session.');
  });
});
