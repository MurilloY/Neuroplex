import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { safeSegment, VAULT_DIR, writeObsidianVault } from '../src/brain/obsidian.js';
import { createConfig } from '../src/config/config.js';
import type { Graph } from '../src/graph/graph.js';
import { fileId, flowId, moduleId, symbolId } from '../src/graph/ids.js';
import { sampleGraph } from './fixtures.js';

let brain: string;
const config = createConfig({ source: { name: 'sample-app' } });

beforeEach(async () => {
  brain = await mkdtemp(join(tmpdir(), 'neuroplex-vault-'));
  await put('notes/modules/src/auth.md', '# auth\n\nThe auth module owns **sessions**.\n\n## Details\n\nTokens live 1h.\n');
  await put('neuroplex.json', '{"keep":"me"}\n');
});

afterEach(async () => {
  await rm(brain, { recursive: true, force: true });
});

async function put(path: string, content: string): Promise<void> {
  await mkdir(dirname(join(brain, path)), { recursive: true });
  await writeFile(join(brain, path), content);
}

const read = (path: string) => readFile(join(brain, VAULT_DIR, path), 'utf8');

function graph(): Graph {
  const g = sampleGraph();
  g.updateNode(moduleId('src/auth'), { note: 'notes/modules/src/auth.md' });
  const login = fileId('src/auth/login.ts');
  const helper = symbolId('src/auth/login.ts', 'helper');
  g.addNode({ id: helper, type: 'symbol', kind: 'function', name: 'helper', path: 'src/auth/login.ts', range: { start: 22, end: 30 } });
  g.addEdge({ from: login, to: helper, type: 'contains' });
  g.addEdge({ from: symbolId('src/auth/login.ts', 'login'), to: helper, type: 'calls', props: { line: 5 } });
  g.updateNode(symbolId('src/auth/login.ts', 'login'), { range: { start: 3, end: 20 } });
  // Called later in the body than `helper`, so it must be listed after it.
  g.addEdge({ from: symbolId('src/auth/login.ts', 'login'), to: symbolId('src/auth/session.ts', 'Session'), type: 'calls', props: { line: 9 } });

  const tools = fileId('src/mcp/tools.ts');
  const explain = symbolId('src/mcp/tools.ts', 'tool:explain');
  g.addNode({ id: tools, type: 'file', name: 'tools.ts', path: 'src/mcp/tools.ts' });
  g.addNode({ id: explain, type: 'symbol', kind: 'variable', name: 'tool:explain', path: 'src/mcp/tools.ts', summary: 'The explain tool.', range: { start: 1, end: 9 } });
  g.addEdge({ from: tools, to: explain, type: 'contains' });

  const queue = fileId('src/queue.ts');
  const queueClass = symbolId('src/queue.ts', 'Queue');
  const drain = symbolId('src/queue.ts', 'Queue.#drain');
  g.addNode({ id: queue, type: 'file', name: 'queue.ts', path: 'src/queue.ts' });
  g.addNode({ id: queueClass, type: 'symbol', kind: 'class', name: 'Queue', path: 'src/queue.ts', range: { start: 1, end: 40 } });
  g.addNode({ id: drain, type: 'symbol', kind: 'method', name: 'Queue.#drain', path: 'src/queue.ts', summary: 'Drains.', range: { start: 10, end: 20 } });
  g.addEdge({ from: queue, to: queueClass, type: 'contains' });
  g.addEdge({ from: queueClass, to: drain, type: 'contains' });

  // Steps added out of order: the note must follow props.order.
  g.addEdge({ from: symbolId('src/auth/session.ts', 'BaseSession'), to: flowId('Sign in'), type: 'step_of', props: { order: 3 } });
  g.addEdge({ from: symbolId('src/auth/session.ts', 'Session'), to: flowId('Sign in'), type: 'step_of', props: { order: 2 } });
  return g;
}

async function listAll(dir: string, prefix = ''): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await listAll(join(dir, e.name), rel)));
    else out.push(rel);
  }
  return out.sort();
}

describe('writeObsidianVault', () => {
  it('writes one note per node worth it, plus Home and the Obsidian config', async () => {
    const result = await writeObsidianVault(brain, graph(), config);
    const files = await listAll(join(brain, VAULT_DIR));
    expect(files).toEqual([
      '.obsidian/app.json',
      '.obsidian/graph.json',
      'Home.md',
      'concepts/authentication.md',
      'files/src/auth/login.ts.md',
      'files/src/auth/session.ts.md',
      'files/src/mcp/tools.ts.md',
      'files/src/queue.ts.md',
      'flows/sign-in.md',
      'modules/src/auth.md',
      'packages/jsonwebtoken.md',
      'symbols/src/auth/login.ts/login.md',
      'symbols/src/auth/session.ts/BaseSession.md',
      'symbols/src/auth/session.ts/Session.md',
      'symbols/src/mcp/tools.ts/tool_explain.md',
      'symbols/src/queue.ts/Queue._drain.md',
      'symbols/src/queue.ts/Queue.md',
    ]);
    expect(result).toEqual({ notes: 15, dir: join(brain, VAULT_DIR) });
  });

  it('writes frontmatter with id, type, kind, path, lines, tags, aliases and stale', async () => {
    await writeObsidianVault(brain, graph(), config);
    const login = await read('symbols/src/auth/login.ts/login.md');
    expect(login.startsWith('---\n')).toBe(true);
    expect(login).toContain('id: "symbol:src/auth/login.ts#login"\ntype: "symbol"\nkind: "function"\npath: "src/auth/login.ts"\nlines: "3-20"\n');
    expect(login).toContain('tags:\n  - "neuroplex/symbol"\n');
    expect(login).toContain('aliases:\n  - "login"\n');
    expect(login).not.toContain('stale:');

    const mod = await read('modules/src/auth.md');
    expect(mod).toContain('tags:\n  - "neuroplex/module"\n  - "core"\n  - "security"\n');

    const session = await read('symbols/src/auth/session.ts/Session.md');
    expect(session).toContain('stale: true\n---');
    expect(session).toContain('> [!warning] May be outdated');
    expect(login).not.toContain('[!warning]');
  });

  it('links files, symbols, modules, concepts and flows with wikilinks', async () => {
    await writeObsidianVault(brain, graph(), config);
    const file = await read('files/src/auth/login.ts.md');
    expect(file).toContain('[[symbols/src/auth/login.ts/login|login]] (function, L3-20)');
    expect(file).toContain('[[modules/src/auth|src/auth]]');
    expect(file).toContain('Imports: [[files/src/auth/session.ts.md|src/auth/session.ts]], [[packages/jsonwebtoken|jsonwebtoken]]');
    // Symbols without a note are listed as text, with their line range.
    expect(file).toContain('- `helper` (function, L22-30)');

    const fn = await read('symbols/src/auth/login.ts/login.md');
    expect(fn).toContain('[[files/src/auth/login.ts.md|src/auth/login.ts]]');
    expect(fn).toContain('Calls: `helper`, [[symbols/src/auth/session.ts/Session|Session]]');
    expect(fn).toContain('[[flows/sign-in|Sign in]] (step 1)');

    const mod = await read('modules/src/auth.md');
    expect(mod).toContain('[[files/src/auth/login.ts.md|src/auth/login.ts]]');
    expect(mod).toContain('### Concepts\n\n- [[concepts/authentication|Authentication]]');

    const concept = await read('concepts/authentication.md');
    expect(concept).toContain('### Members\n\n- [[modules/src/auth|src/auth]]');
    expect(concept).toContain('### Related\n\n- [[symbols/src/auth/session.ts/Session|Session]]: stores the session');

    const flow = await read('flows/sign-in.md');
    expect(flow).toContain(
      '### Steps\n\n1. [[symbols/src/auth/login.ts/login|login]]: Validates credentials and opens a session.\n' +
        '2. [[symbols/src/auth/session.ts/Session|Session]]\n3. [[symbols/src/auth/session.ts/BaseSession|BaseSession]]\n',
    );

    const pkg = await read('packages/jsonwebtoken.md');
    expect(pkg).toContain('Imported by: [[files/src/auth/login.ts.md|src/auth/login.ts]]');

    const home = await read('Home.md');
    expect(home).toContain('# sample-app');
    expect(home).toContain('A sample app.');
    expect(home).toContain('| Symbols | 7 |');
    expect(home).toContain('[[concepts/authentication|Authentication]]');
    expect(home).toContain('[[flows/sign-in|Sign in]]');
    expect(home).toContain('## Top modules\n\n- [[modules/src/auth|src/auth]]');
    expect(home).toContain('neuroplex build');
  });

  it('includes the AI note without its title, and skips missing notes silently', async () => {
    await writeObsidianVault(brain, graph(), config);
    const mod = await read('modules/src/auth.md');
    expect(mod).toContain('The auth module owns **sessions**.\n\n## Details\n\nTokens live 1h.');
    expect(mod.match(/^# /gm)).toHaveLength(1);
    // The concept's note file does not exist in this brain.
    expect(await read('concepts/authentication.md')).toContain('# Authentication');
  });

  it('sanitizes file names', async () => {
    await writeObsidianVault(brain, graph(), config);
    const explain = await read('symbols/src/mcp/tools.ts/tool_explain.md');
    expect(explain).toContain('# tool:explain');
    expect(explain).toContain('aliases:\n  - "tool:explain"');
    expect(await read('files/src/mcp/tools.ts.md')).toContain('[[symbols/src/mcp/tools.ts/tool_explain|tool:explain]]');
    expect(await read('symbols/src/queue.ts/Queue.md')).toContain('[[symbols/src/queue.ts/Queue._drain.md|Queue.#drain]] (method, L10-20)');

    expect(safeSegment('a<b>c:d"e|f?g*h#i^j[k]l\\m')).toBe('a_b_c_d_e_f_g_h_i_j_k_l_m');
    expect(safeSegment('.github')).toBe('_github');
    expect(safeSegment('CON')).toBe('_CON');
  });

  it('suffixes colliding paths deterministically', async () => {
    const g = graph();
    g.addNode({ id: symbolId('src/mcp/tools.ts', 'tool#explain'), type: 'symbol', kind: 'class', name: 'tool#explain', path: 'src/mcp/tools.ts' });
    await writeObsidianVault(brain, g, config);
    expect(await read('symbols/src/mcp/tools.ts/tool_explain (2).md')).toContain('id: "symbol:src/mcp/tools.ts#tool:explain"');
    expect(await read('symbols/src/mcp/tools.ts/tool_explain.md')).toContain('id: "symbol:src/mcp/tools.ts#tool#explain"');
  });

  it('writes graph color groups and app config', async () => {
    await writeObsidianVault(brain, graph(), config);
    const graphJson = JSON.parse(await read('.obsidian/graph.json')) as {
      colorGroups: { query: string; color: { a: number; rgb: number } }[];
      showTags: boolean;
      showAttachments: boolean;
    };
    expect(graphJson.showTags).toBe(false);
    expect(graphJson.showAttachments).toBe(false);
    const queries = graphJson.colorGroups.map((c) => c.query);
    for (const t of ['concept', 'flow', 'module', 'file', 'symbol', 'package']) {
      expect(queries).toContain(`tag:#neuroplex/${t}`);
    }
    const colors = graphJson.colorGroups.map((c) => c.color.rgb);
    expect(new Set(colors).size).toBe(colors.length);
    expect(graphJson.colorGroups.every((c) => c.color.a === 1 && Number.isInteger(c.color.rgb))).toBe(true);
    expect(JSON.parse(await read('.obsidian/app.json'))).toEqual({ alwaysUpdateLinks: true });
  });

  it('wipes removed notes on rerun and never touches files outside the vault', async () => {
    const g = graph();
    await writeObsidianVault(brain, g, config);
    await put('vault/scratch.md', 'user junk');
    g.removeNode(symbolId('src/auth/session.ts', 'BaseSession'));
    await writeObsidianVault(brain, g, config);

    const files = await listAll(join(brain, VAULT_DIR));
    expect(files).not.toContain('symbols/src/auth/session.ts/BaseSession.md');
    expect(files).not.toContain('scratch.md');
    expect(await readFile(join(brain, 'neuroplex.json'), 'utf8')).toBe('{"keep":"me"}\n');
    expect(await readFile(join(brain, 'notes/modules/src/auth.md'), 'utf8')).toContain('The auth module');
    expect(await listAll(brain)).toEqual(['neuroplex.json', 'notes/modules/src/auth.md', ...files.map((f) => `vault/${f}`)]);
  });

  it('is deterministic and uses LF line endings', async () => {
    await writeObsidianVault(brain, graph(), config);
    const first = await snapshot();
    await writeObsidianVault(brain, graph(), config);
    expect(await snapshot()).toEqual(first);
    expect([...first.values()].some((c) => c.includes('\r'))).toBe(false);
  });
});

async function snapshot(): Promise<Map<string, string>> {
  const dir = join(brain, VAULT_DIR);
  const map = new Map<string, string>();
  for (const f of await listAll(dir)) map.set(f, await readFile(join(dir, f), 'utf8'));
  return map;
}
