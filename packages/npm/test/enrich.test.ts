import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildBrain } from '../src/brain/build.js';
import { brainStatus } from '../src/brain/status.js';
import { brainTasks, EnrichmentError, MAX_FILES_PER_TASK, writeResult } from '../src/enrich/index.js';
import { conceptId, fileId, flowId, moduleId, symbolId } from '../src/graph/ids.js';
import { readGraph } from '../src/graph/jsonl.js';
import { scanProject } from '../src/scan/scan.js';

let root: string;
let project: string;
let brain: string;

async function put(files: Record<string, string>): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(project, path)), { recursive: true });
    await writeFile(join(project, path), content);
  }
}

/** Function bodies span several lines on purpose: symbols of 3 lines or less are trivial. */
const fn = (head: string, ...body: string[]) => [`${head} {`, ...body.map((l) => `  ${l}`), '}'].join('\n');

const FILES = {
  'src/auth/session.ts': [
    'export class Session {',
    fn('  refresh()', '  const ok = this.check();', "  if (!ok) throw new Error('expired');", '  return ok;'),
    fn('  check()', '  const now = Date.now();', '  const limit = now + 1;', '  return now < limit;'),
    '}',
  ].join('\n'),
  'src/auth/login.ts': [
    "import { Session } from './session.js';",
    fn('export function login()', 'const session = new Session();', 'console.log(session);', 'return session;'),
  ].join('\n'),
  'src/api/routes.ts': [
    "import { login } from '../auth/login.js';",
    "import { audit } from '../util/log.js';",
    fn('export function handleLogin()', 'audit();', 'const s = login();', 'return s;'),
  ].join('\n'),
  'src/util/log.ts': [
    fn('export function audit()', 'const at = new Date();', 'console.log(at);', 'return at;'),
    fn('function internal()', 'const x = 1;', 'const y = 2;', 'return x + y;'),
  ].join('\n'),
  'main.ts': `import { handleLogin } from './src/api/routes.js';\nhandleLogin();\n`,
};

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'neuroplex-enrich-'));
  project = join(root, 'shop');
  brain = join(root, 'shop-brain');
  await put(FILES);
  await scanProject({ projectDir: project, brainDir: brain });
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

/** Summarizes every target until the current phase is done, like an AI would. */
async function completePhase(): Promise<void> {
  const start = (await brainTasks(brain)).phase;
  for (let list = await brainTasks(brain, { limit: 100 }); list.phase === start && list.tasks.length; ) {
    for (const t of list.tasks) {
      await writeResult(brain, { summaries: Object.fromEntries(t.targets.map((id) => [id, `About ${id}.`])) }, t.id);
    }
    list = await brainTasks(brain, { limit: 100 });
  }
}

describe('tasks', () => {
  it('starts with module tasks, most depended-on first, with source context', async () => {
    const list = await brainTasks(brain, { limit: 10 });
    expect(list.phase).toBe('modules');
    expect(list.sourcePath).toBe(project);
    expect(list.pending).toEqual({ modules: 4, project: 1, concepts: 1, flows: 1 });
    // src/auth and src/util are each depended on by one module (ties break by ID), src/api
    // is imported by main.ts, and nothing uses the root files. `src`, which only holds
    // submodules, waits until they are summarized.
    expect(list.tasks.map((t) => t.id)).toEqual(['module:src/auth', 'module:src/util', 'module:src/api', 'files:.']);
    expect(list.resultFormat).toContain('"summaries"');

    const auth = list.tasks[0]!;
    expect(auth.targets).toEqual([
      moduleId('src/auth'),
      fileId('src/auth/login.ts'),
      fileId('src/auth/session.ts'),
      symbolId('src/auth/login.ts', 'login'),
      symbolId('src/auth/session.ts', 'Session'),
      symbolId('src/auth/session.ts', 'Session.refresh'),
      symbolId('src/auth/session.ts', 'Session.check'),
    ]);
    expect(auth.context).toMatchObject({ usedBy: [moduleId('src/api')] });
  });

  it('skips trivial symbols but asks for substantial private ones', async () => {
    await put({
      'src/util/extra.ts': [
        'export const LIMIT = 3;',
        fn('function orchestrate()', 'step1();', 'step2();', 'step3();'),
        fn('function step1()', 'const a = 1;', 'const b = 2;', 'return a + b;'),
        fn('function step2()', 'const a = 1;', 'const b = 2;', 'return a + b;'),
        fn('function step3()', 'const a = 1;', 'const b = 2;', 'return a + b;'),
      ].join('\n'),
    });
    await scanProject({ projectDir: project, brainDir: brain });
    const util = (await brainTasks(brain, { limit: 10 })).tasks.find((t) => t.id === 'module:src/util')!;
    // `orchestrate` calls 3 others: a key symbol even though it is private; the 1-line constant is not.
    expect(util.targets).toContain(symbolId('src/util/extra.ts', 'orchestrate'));
    expect(util.targets).not.toContain(symbolId('src/util/extra.ts', 'LIMIT'));
  });

  it('skips unexported, uncalled helpers but lists them for context', async () => {
    const { tasks } = await brainTasks(brain, { limit: 10 });
    const util = tasks.find((t) => t.id === 'module:src/util')!;
    expect(util.targets).not.toContain(symbolId('src/util/log.ts', 'internal'));
    const files = util.context.files as { otherSymbols: string[] }[];
    expect(files[0]!.otherSymbols).toEqual(['internal']);
  });

  it('respects the limit and lets a phase be forced', async () => {
    expect((await brainTasks(brain, { limit: 1 })).tasks).toHaveLength(1);
    const flows = await brainTasks(brain, { phase: 'flows' });
    expect(flows.phase).toBe('flows');
    expect(flows.tasks[0]!.id).toBe('flows');
  });

  it('holds a module that has its own files until its submodules are summarized', async () => {
    await put({ 'src/api/v2/orders.ts': fn('export function listOrders()', 'const a = 1;', 'const b = 2;', 'return a + b;') });
    await scanProject({ projectDir: project, brainDir: brain });
    const api = () => brainTasks(brain, { limit: 100 }).then((l) => l.tasks.find((t) => t.id === 'module:src/api'));
    // src/api's files are offered now, but the module itself waits for src/api/v2.
    expect((await api())?.targets).not.toContain(moduleId('src/api'));
    const v2 = (await brainTasks(brain, { limit: 100 })).tasks.find((t) => t.id === 'module:src/api/v2')!;
    await writeResult(brain, { summaries: Object.fromEntries(v2.targets.map((id) => [id, 'Done.'])) }, v2.id);
    expect((await api())?.targets).toContain(moduleId('src/api'));
  });

  it('splits big modules into batches', async () => {
    const many = Object.fromEntries(
      Array.from({ length: MAX_FILES_PER_TASK + 3 }, (_, i) => [`src/big/f${String(i).padStart(2, '0')}.ts`, `export function f${i}() {}\n`]),
    );
    await put(many);
    await scanProject({ projectDir: project, brainDir: brain });
    const ids = (await brainTasks(brain, { limit: 100 })).tasks.map((t) => t.id);
    expect(ids).toContain('module:src/big@1');
    expect(ids).toContain('module:src/big@2');
    const last = (await brainTasks(brain, { limit: 100 })).tasks.find((t) => t.id === 'module:src/big@2')!;
    expect(last.targets[0]).toBe(moduleId('src/big')); // the module is summarized with its last batch
  });

  it('moves through the phases until everything is done', async () => {
    await completePhase();
    expect((await brainTasks(brain)).phase).toBe('project');
    await completePhase();

    const concepts = await brainTasks(brain);
    expect(concepts.phase).toBe('concepts');
    await writeResult(
      brain,
      { concepts: [{ name: 'Authentication', summary: 'Who the user is.', members: ['module:src/auth', 'login'] }] },
      'concepts',
    );

    const flows = await brainTasks(brain);
    expect(flows.phase).toBe('flows');
    const entry = (flows.tasks[0]!.context.entryPoints as { id: string }[]).map((e) => e.id);
    expect(entry).toContain(symbolId('src/api/routes.ts', 'handleLogin'));
    await writeResult(
      brain,
      { flows: [{ name: 'Sign in', summary: 'A user signs in.', steps: ['handleLogin', symbolId('src/auth/login.ts', 'login'), 'Session'] }] },
      'flows',
    );

    const done = await brainTasks(brain);
    expect(done.phase).toBeNull();
    expect(done.pending).toEqual({ modules: 0, project: 0, concepts: 0, flows: 0 });
    expect((await brainStatus(brain)).pendingTasks.flows).toBe(0);
  });
});

describe('writeResult', () => {
  it('writes summaries, tags and notes with AI provenance', async () => {
    const report = await writeResult(
      brain,
      {
        summaries: { [moduleId('src/auth')]: 'Handles sign-in and sessions.' },
        tags: { [moduleId('src/auth')]: ['Auth', 'security'] },
        notes: { [moduleId('src/auth')]: '# Auth\n\nSessions live in memory.' },
      },
      'module:src/auth',
    );
    expect(report).toMatchObject({ summaries: 1, tags: 1, notes: 1, warnings: [] });
    expect(report.missing).toContain(fileId('src/auth/login.ts'));

    const node = (await readGraph(brain)).getNode(moduleId('src/auth'))!;
    expect(node).toMatchObject({
      summary: 'Handles sign-in and sessions.',
      tags: ['auth', 'security'],
      note: 'notes/modules/src/auth.md',
      stale: false,
      provenance: { semantic: 'ai@worktree' },
    });
    expect(await readFile(join(brain, 'notes/modules/src/auth.md'), 'utf8')).toBe('# Auth\n\nSessions live in memory.\n');
  });

  it('turns unknown IDs into warnings instead of failing', async () => {
    const report = await writeResult(brain, {
      summaries: { 'symbol:nope.ts#x': 'x', [fileId('main.ts')]: 'Entry point.' },
      concepts: [{ name: 'Ghost', summary: 's', members: ['does-not-exist'] }],
    });
    expect(report.summaries).toBe(1);
    expect(report.warnings).toEqual([
      'summaries: unknown node "symbol:nope.ts#x" (use IDs exactly as given in the task)',
      'concept "Ghost": could not resolve "does-not-exist"',
    ]);
  });

  it('rejects malformed results', async () => {
    await expect(writeResult(brain, '{ nope')).rejects.toThrow(EnrichmentError);
    await expect(writeResult(brain, { summaries: { a: '' } })).rejects.toThrow(/Invalid result/);
    await expect(writeResult(brain, { flows: [{ name: 'x', summary: 'y', steps: [] }] })).rejects.toThrow(EnrichmentError);
  });

  it('creates concepts and flows with notes, and the concepts task replaces the old set', async () => {
    await writeResult(brain, {
      concepts: [{ name: 'Old idea', summary: 'Gone soon.', members: [] }],
    });
    await writeResult(
      brain,
      { concepts: [{ name: 'Authentication', summary: 'Who the user is.', members: ['module:src/auth', 'Session'] }] },
      'concepts',
    );
    await writeResult(brain, { flows: [{ name: 'Sign in', summary: 'Signing in.', steps: ['handleLogin', 'login'] }] }, 'flows');

    const graph = await readGraph(brain);
    expect(graph.hasNode(conceptId('Old idea'))).toBe(false);
    expect(graph.hasEdge(moduleId('src/auth'), 'implements_concept', conceptId('Authentication'))).toBe(true);
    expect(graph.getEdge(symbolId('src/auth/login.ts', 'login'), 'step_of', flowId('Sign in'))?.props).toEqual({ order: 2 });

    await expect(readFile(join(brain, 'notes/concepts/old-idea.md'), 'utf8')).rejects.toThrow();
    expect(await readFile(join(brain, 'notes/concepts/authentication.md'), 'utf8')).toContain('## Where it lives');
    expect(await readFile(join(brain, 'notes/flows/sign-in.md'), 'utf8')).toContain('1. `handleLogin` (src/api/routes.ts)');
  });

  it('knowledge survives a rescan and changed code becomes a task again', async () => {
    await completePhase();
    await put({
      'src/util/log.ts': [
        fn('export function audit(msg?: string)', 'const at = new Date();', 'console.log(at, msg);', 'return at;'),
        fn('function internal()', 'const x = 1;', 'const y = 2;', 'return x + y;'),
      ].join('\n'),
    });
    await scanProject({ projectDir: project, brainDir: brain });

    const list = await brainTasks(brain);
    expect(list.phase).toBe('modules');
    // The parent module `src` is also stale, but it waits until src/util is done.
    expect(list.tasks.map((t) => t.id)).toEqual(['module:src/util']);
    expect(list.tasks[0]!.targets).toEqual([
      moduleId('src/util'),
      fileId('src/util/log.ts'),
      symbolId('src/util/log.ts', 'audit'),
    ]);
    // Unchanged knowledge is still there.
    expect((await readGraph(brain)).getNode(moduleId('src/auth'))?.summary).toBe('About module:src/auth.');
  });

  it('build lists concepts, flows and module summaries in the overview', async () => {
    await completePhase();
    await writeResult(brain, { concepts: [{ name: 'Authentication', summary: 'Who the user is.', members: ['login'] }] }, 'concepts');
    await buildBrain({ brainDir: brain });
    const overview = await readFile(join(brain, 'notes/overview.md'), 'utf8');
    expect(overview).toContain('- **[Authentication](concepts/authentication.md)**: Who the user is.');
    expect(overview).toContain('- `src/auth`: About module:src/auth.');
  });
});
