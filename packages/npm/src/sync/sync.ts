import { mkdir, open, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { buildBrain } from '../brain/build.js';
import { LOCAL_DIR } from '../brain/local.js';
import { ConfigError, loadConfig } from '../config/config.js';
import { git } from '../scan/git.js';
import { scanRepos } from '../scan/repos.js';
import { scanProject } from '../scan/scan.js';

/**
 * Auto-sync (docs/ARCHITECTURE.md §9): keeps a brain in step with the tracked
 * branch of the source repository.
 *
 * - Works on a managed clone in `<brain>/.neuroplex/cache`, never on the user's
 *   working tree.
 * - Updates the structural graph; AI knowledge on changed code is flagged stale
 *   (Neuroplex never calls an LLM by itself).
 * - One writer at a time, through `<brain>/.neuroplex/sync.lock`.
 */

export const CACHE_DIR = join(LOCAL_DIR, 'cache');
export const LOCK_FILE = join(LOCAL_DIR, 'sync.lock');
export const STATE_FILE = join(LOCAL_DIR, 'sync.json');
/** A lock older than this is assumed to belong to a crashed process. */
export const STALE_LOCK_MS = 30 * 60 * 1000;

export interface SyncResult {
  /** The tracked branch had new commits and the brain was updated. */
  changed: boolean;
  from?: string;
  to?: string;
  /** Nodes whose AI knowledge became stale in this sync. */
  stale?: number;
  /** Commit created in the brain repository. */
  commit?: string;
  pushed?: boolean;
  /** Something worth telling the user that did not fail the sync (e.g. push failed). */
  note?: string;
}

export interface SyncState {
  lastCheck?: string;
  lastChange?: string;
  lastCommit?: string;
  lastError?: string;
}

export class SyncError extends Error {
  override name = 'SyncError';
}

export class SyncBusyError extends SyncError {
  override name = 'SyncBusyError';
}

/**
 * Fetches the tracked branch and, if it moved, rescans the brain from it,
 * rebuilds the brain files and commits/pushes them according to the config.
 */
export async function syncOnce(brainDir: string, log: (msg: string) => void = () => {}): Promise<SyncResult> {
  const dir = resolve(brainDir);
  const config = await loadConfig(dir);
  const cache = join(dir, CACHE_DIR);
  // One target for a single-repo brain, one per repository otherwise (each with its own clone).
  const targets = config.repos
    ? config.repos.map((r) => ({ name: r.name, remote: r.remote, branch: r.branch, subdir: r.subdir, from: r.indexedCommit, cache: join(cache, r.name) }))
    : [{ name: '', remote: config.source.remote, branch: config.source.branch, subdir: config.source.subdir, from: config.source.indexedCommit, cache }];
  for (const t of targets) {
    if (!t.remote) {
      throw new ConfigError(
        t.name
          ? `Auto-sync needs a remote for repository "${t.name}" (neuroplex repo add with a checkout that has an origin remote).`
          : 'Auto-sync needs source.remote in neuroplex.json (neuroplex config set source.remote <url>)',
      );
    }
  }

  const release = await acquireLock(dir);
  const state: SyncState = { ...(await readSyncState(dir)), lastCheck: new Date().toISOString() };
  try {
    const heads = new Map<string, string>();
    for (const t of targets) heads.set(t.name, await fetchBranch(t.cache, t.remote!, t.branch));
    const moved = targets.filter((t) => heads.get(t.name) !== t.from);
    const label = (t: (typeof targets)[number]) => (t.name ? `${t.name}@` : '') + heads.get(t.name)!.slice(0, 7);
    const head = targets.map(label).join(', ');
    if (!moved.length) {
      delete state.lastError;
      return { changed: false, to: config.repos ? head : heads.get('')! };
    }

    for (const t of moved) log(`syncing ${t.name ? `${t.name} ` : ''}${t.branch} ${t.from?.slice(0, 7) ?? '(none)'} -> ${heads.get(t.name)!.slice(0, 7)}`);
    const dirs: Record<string, string> = {};
    for (const t of targets) {
      await mustGit(t.cache, 'checkout', '--force', '--detach', heads.get(t.name)!);
      await mustGit(t.cache, 'clean', '-fdx');
      dirs[t.name] = t.subdir ? join(t.cache, t.subdir) : t.cache;
    }
    const scan = config.repos
      ? await scanRepos({ brainDir: dir, dirs, recordSource: false })
      : await scanProject({ projectDir: dirs['']!, brainDir: dir, recordSource: false });
    const build = await buildBrain({ brainDir: dir, git: config.sync.autoCommit });

    const to = config.repos ? head : heads.get('')!;
    const from = config.repos ? undefined : targets[0]!.from;
    const result: SyncResult = { changed: true, to, stale: scan.semantic.stale };
    if (from) result.from = from;
    if (build.commit) result.commit = build.commit;
    if (config.sync.autoCommit && build.gitNote && build.gitNote !== 'nothing to commit') result.note = `commit: ${build.gitNote}`;
    if (config.sync.autoPush && build.commit) {
      const pushed = (await git(dir, 'push')) !== undefined;
      result.pushed = pushed;
      if (!pushed) result.note = 'push failed (does the brain repository have an upstream remote?)';
    }
    state.lastChange = new Date().toISOString();
    state.lastCommit = to;
    delete state.lastError;
    log(`synced to ${config.repos ? head : to.slice(0, 7)}: ${scan.graph.nodeCount} nodes, ${scan.semantic.stale} stale`);
    return result;
  } catch (err) {
    state.lastError = (err as Error).message;
    throw err;
  } finally {
    await writeSyncState(dir, state).catch(() => undefined);
    await release();
  }
}

/** Clones (first time) or fetches `branch` into the managed cache and returns its head commit. */
async function fetchBranch(cache: string, remote: string, branch: string): Promise<string> {
  const isRepo = (await git(cache, 'rev-parse', '--is-inside-work-tree')) === 'true';
  const root = isRepo ? await git(cache, 'rev-parse', '--show-toplevel') : undefined;
  if (!isRepo || !root || resolve(root) !== resolve(cache)) {
    await rm(cache, { recursive: true, force: true });
    await mkdir(cache, { recursive: true });
    await mustGit(cache, 'init', '-q');
    await mustGit(cache, 'remote', 'add', 'origin', remote);
  } else {
    await git(cache, 'remote', 'set-url', 'origin', remote);
  }
  await mustGit(cache, 'fetch', '--quiet', '--depth', '1', 'origin', `refs/heads/${branch}`);
  const head = await git(cache, 'rev-parse', 'FETCH_HEAD');
  if (!head) throw new SyncError(`Could not read the head of ${branch} from ${remote}`);
  return head;
}

async function mustGit(dir: string, ...args: string[]): Promise<string> {
  const out = await git(dir, ...args);
  if (out === undefined) throw new SyncError(`git ${args.join(' ')} failed in ${dir}`);
  return out;
}

// ── Lock ─────────────────────────────────────────────────────────────

/** Takes the sync lock or throws `SyncBusyError`. Returns the release function. */
export async function acquireLock(brainDir: string): Promise<() => Promise<void>> {
  const path = join(brainDir, LOCK_FILE);
  await mkdir(join(brainDir, LOCAL_DIR), { recursive: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const handle = await open(path, 'wx');
      await handle.writeFile(JSON.stringify({ pid: process.pid, since: new Date().toISOString() }));
      await handle.close();
      return () => rm(path, { force: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
      const age = Date.now() - ((await stat(path).catch(() => undefined))?.mtimeMs ?? Date.now());
      if (age < STALE_LOCK_MS) throw new SyncBusyError('Another sync is already running for this brain');
      await rm(path, { force: true }); // left behind by a crashed process
    }
  }
  throw new SyncBusyError('Could not take the sync lock');
}

// ── State ────────────────────────────────────────────────────────────

export async function readSyncState(brainDir: string): Promise<SyncState> {
  try {
    return JSON.parse(await readFile(join(brainDir, STATE_FILE), 'utf8')) as SyncState;
  } catch {
    return {};
  }
}

async function writeSyncState(brainDir: string, state: SyncState): Promise<void> {
  await mkdir(join(brainDir, LOCAL_DIR), { recursive: true });
  await writeFile(join(brainDir, STATE_FILE), JSON.stringify(state, null, 2) + '\n', 'utf8');
}

// ── Loop ─────────────────────────────────────────────────────────────

export interface AutoSync {
  stop(): void;
}

/**
 * Runs `syncOnce` now and then every `sync.intervalMinutes` (re-read from the
 * config each time). Errors back off exponentially up to one hour; the MCP
 * server keeps serving the last good brain meanwhile.
 */
export function startAutoSync(brainDir: string, log: (msg: string) => void): AutoSync {
  let timer: NodeJS.Timeout | undefined;
  let stopped = false;
  let failures = 0;

  const schedule = (ms: number) => {
    if (stopped) return;
    timer = setTimeout(run, ms);
    timer.unref(); // never keep the process alive just for syncing
  };

  const run = async () => {
    let interval = 5;
    try {
      const config = await loadConfig(brainDir);
      interval = config.sync.intervalMinutes;
      if (!config.sync.autoSync) {
        log('auto-sync disabled in neuroplex.json; stopping');
        return;
      }
      await syncOnce(brainDir, log);
      failures = 0;
    } catch (err) {
      if (err instanceof SyncBusyError) {
        log('another sync is running; will try again later');
      } else {
        failures++;
        log(`sync failed (${(err as Error).message}); retrying with backoff`);
      }
    }
    const backoff = Math.min(60, interval * 2 ** failures);
    schedule(backoff * 60 * 1000);
  };

  schedule(0);
  return {
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
  };
}
