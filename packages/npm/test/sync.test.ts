import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { brainStatus } from '../src/brain/status.js';
import { ConfigError, loadConfig } from '../src/config/config.js';
import { getConfigValue, setConfigValue } from '../src/config/edit.js';
import { symbolId } from '../src/graph/ids.js';
import { readGraph, writeGraph } from '../src/graph/jsonl.js';
import { scanProject } from '../src/scan/scan.js';
import { acquireLock, readSyncState, startAutoSync, SyncBusyError, syncOnce } from '../src/sync/sync.js';

// Commits in tests must not depend on the machine's git identity.
Object.assign(process.env, {
  GIT_AUTHOR_NAME: 'Neuroplex Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Neuroplex Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
});

let root: string;
let work: string; // the developer's checkout
let origin: string; // the "GitHub" remote (bare repository)
let brain: string;

const run = (cwd: string, ...args: string[]) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true }).trim();

async function put(files: Record<string, string>): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(work, path)), { recursive: true });
    await writeFile(join(work, path), content);
  }
}

async function commitAndPush(message: string): Promise<string> {
  run(work, 'add', '-A');
  run(work, 'commit', '-q', '-m', message);
  run(work, 'push', '-q', 'origin', 'main');
  return run(work, 'rev-parse', 'HEAD');
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'neuroplex-sync-'));
  work = join(root, 'shop');
  origin = join(root, 'origin.git');
  brain = join(root, 'shop-brain');
  await mkdir(work);
  run(root, 'init', '-q', '--bare', '-b', 'main', origin);
  run(work, 'init', '-q', '-b', 'main');
  run(work, 'remote', 'add', 'origin', origin);
  await put({
    'src/greet.ts': 'export function greet(name: string) {\n  const text = `hi ${name}`;\n  console.log(text);\n  return text;\n}\n',
    'src/main.ts': "import { greet } from './greet.js';\nexport function main() {\n  return greet('x');\n}\n",
  });
  await commitAndPush('initial');
  run(work, 'remote', 'set-head', 'origin', 'main');
  await scanProject({ projectDir: work, brainDir: brain });
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('config from git', () => {
  it('tracks the remote default branch even from a feature branch', async () => {
    await rm(brain, { recursive: true, force: true });
    run(work, 'switch', '-q', '-c', 'feature/x');
    await scanProject({ projectDir: work, brainDir: brain });
    expect((await loadConfig(brain)).source).toMatchObject({ branch: 'main', remote: origin });
  });

  it('records the project folder inside a larger repository', async () => {
    const sub = join(root, 'sub-brain');
    await scanProject({ projectDir: join(work, 'src'), brainDir: sub });
    expect((await loadConfig(sub)).source.subdir).toBe('src');
  });
});

describe('config set / get', () => {
  it('turns auto-sync on and validates the result', async () => {
    await setConfigValue(brain, 'sync.autoSync', 'true');
    await setConfigValue(brain, 'sync.intervalMinutes', '15');
    expect(await getConfigValue(brain, 'sync')).toMatchObject({ autoSync: true, intervalMinutes: 15 });
    await expect(setConfigValue(brain, 'sync.intervalMinutes', '0')).rejects.toThrow(ConfigError);
    await expect(setConfigValue(brain, 'source.indexedCommit', 'abc1234')).rejects.toThrow(/cannot be set/);
  });

  it('refuses auto-sync without a remote', async () => {
    await setConfigValue(brain, 'source.remote', '""').catch(() => undefined);
    const noRemote = join(root, 'plain-brain');
    await mkdir(join(root, 'plain'));
    await writeFile(join(root, 'plain', 'a.ts'), 'export const a = 1;\n');
    await scanProject({ projectDir: join(root, 'plain'), brainDir: noRemote });
    await expect(setConfigValue(noRemote, 'sync.autoSync', 'true')).rejects.toThrow(/source.remote is required/);
  });
});

// Real git clones, scans and brain commits: give slow machines and CI runners room.
describe('syncOnce', { timeout: 30_000 }, () => {
  it('does nothing when the tracked branch has not moved', async () => {
    const before = (await loadConfig(brain)).source.indexedCommit;
    const result = await syncOnce(brain);
    expect(result).toEqual({ changed: false, to: before });
    expect((await readSyncState(brain)).lastCheck).toBeDefined();
  });

  it('follows new commits, keeps AI knowledge, flags changes stale and commits the brain', async () => {
    const graph = await readGraph(brain);
    graph.updateNode(symbolId('src/greet.ts', 'greet'), { summary: 'Greets someone.' });
    graph.updateNode(symbolId('src/main.ts', 'main'), { summary: 'Entry point.' });
    await writeGraph(brain, graph);

    await put({
      'src/greet.ts': 'export function greet(name: string) {\n  const text = `hello ${name}`;\n  console.log(text);\n  return text;\n}\n',
      'src/bye.ts': 'export function bye() {\n  return 1;\n}\n',
    });
    const head = await commitAndPush('change greeting');

    const result = await syncOnce(brain);
    expect(result).toMatchObject({ changed: true, to: head, stale: 1 });
    expect(result.commit).toMatch(/^[0-9a-f]{40}$/);

    const after = await readGraph(brain);
    expect(after.getNode(symbolId('src/greet.ts', 'greet'))).toMatchObject({ summary: 'Greets someone.', stale: true });
    expect(after.getNode(symbolId('src/main.ts', 'main'))).toMatchObject({ summary: 'Entry point.', stale: false });
    expect(after.hasNode(symbolId('src/bye.ts', 'bye'))).toBe(true);

    expect((await loadConfig(brain)).source.indexedCommit).toBe(head);
    // The developer's checkout is still the brain's source on this machine.
    expect(JSON.parse(await readFile(join(brain, '.neuroplex/local.json'), 'utf8')).sourcePath).toBe(work);
    // The managed clone is not committed into the brain.
    expect(run(brain, 'ls-files')).not.toContain('.neuroplex');

    const status = await brainStatus(brain);
    expect(status.sync.lastCommit).toBe(head);
    expect(status.pendingTasks.modules).toBeGreaterThan(0);

    expect((await syncOnce(brain)).changed).toBe(false); // idempotent
  });

  it('only follows the tracked branch', async () => {
    run(work, 'switch', '-q', '-c', 'feature/y');
    await put({ 'src/wip.ts': 'export function wip() {\n  return 0;\n}\n' });
    run(work, 'add', '-A');
    run(work, 'commit', '-q', '-m', 'wip');
    run(work, 'push', '-q', 'origin', 'feature/y');
    expect((await syncOnce(brain)).changed).toBe(false);
  });

  it('allows a single sync at a time', async () => {
    const release = await acquireLock(brain);
    await expect(syncOnce(brain)).rejects.toThrow(SyncBusyError);
    await release();
    await expect(syncOnce(brain)).resolves.toMatchObject({ changed: false });
  });

  it('records errors, e.g. an unreachable remote', async () => {
    await setConfigValue(brain, 'source.remote', JSON.stringify(join(root, 'missing.git')));
    await expect(syncOnce(brain)).rejects.toThrow(/fetch/);
    expect((await readSyncState(brain)).lastError).toMatch(/fetch/);
  });
});

describe('startAutoSync', () => {
  it('syncs right away and can be stopped', async () => {
    await setConfigValue(brain, 'sync.autoSync', 'true');
    await put({ 'src/new.ts': 'export function added() {\n  return 2;\n}\n' });
    const head = await commitAndPush('add file');

    const logs: string[] = [];
    const sync = startAutoSync(brain, (m) => logs.push(m));
    try {
      // Wait for the whole sync (scan, build, commit), not just the config update.
      for (let i = 0; i < 150 && !logs.some((l) => l.startsWith('synced to')); i++) {
        await new Promise((r) => setTimeout(r, 100));
      }
    } finally {
      sync.stop();
    }
    expect((await loadConfig(brain)).source.indexedCommit).toBe(head);
    expect(logs.some((l) => l.startsWith('synced to'))).toBe(true);
  }, 20_000);
});
