import { execFile } from 'node:child_process';
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { createConfig } from '../config/config.js';
import type { Graph } from '../graph/graph.js';
import { parseId, symbolId } from '../graph/ids.js';
import type { GraphNode } from '../graph/schema.js';
import { impact } from '../query/queries.js';
import { assembleGraph, type ScannedFile } from '../scan/assemble.js';
import { discoverFiles } from '../scan/discover.js';
import { extractSource } from '../scan/extract.js';
import { git } from '../scan/git.js';
import { applyRouteMounts } from '../scan/route-mounts.js';
import { subdirOf } from '../scan/scan.js';
import type { ExtractedSymbol } from '../scan/types.js';

const exec = promisify(execFile);

/** A function, class, route… named in a report. */
export interface DiffRef {
  /** `symbol:` ID without the prefix: `app/deps.py#get_db`. */
  id: string;
  name: string;
  kind: string;
  path: string;
  line: number;
  /** `GET /users/{id}`, for HTTP routes. */
  http?: string;
}

export interface ChangedRef extends DiffRef {
  /** How many symbols outside the change it reaches. */
  reaches: number;
}

export interface RemovedRef extends DiffRef {
  /** Code that used it before, did not change, and no longer finds it. */
  stillUsedBy: DiffRef[];
}

export interface AffectedRef extends DiffRef {
  /** Steps from the nearest changed symbol. */
  depth: number;
  test: boolean;
}

export interface DiffReport {
  /** Commit compared against. */
  base: string;
  changed: ChangedRef[];
  removed: RemovedRef[];
  added: number;
  /** Code outside the change that depends on it, nearest first. */
  affected: AffectedRef[];
  files: number;
}

export interface DiffOptions {
  projectDir: string;
  /** Branch or commit to compare the working tree against. */
  base: string;
  /** Levels of dependents to follow (default 3). */
  depth?: number;
}

const TEST_PATH = /(?:^|\/)(?:tests?|specs?|__tests__|e2e)\/|(?:^|\/)test_[^/]+$|[._-](?:test|spec)s?\.[^/.]+$|[a-z0-9]Tests?\.[^/.]+$|_(?:test|spec)\.[^/.]+$/;

/**
 * What the changes in the working tree, committed or not, can affect. Both versions are parsed
 * in memory and compared symbol by symbol; nothing in the project or its `.git` is written.
 */
export async function diffImpact(options: DiffOptions): Promise<DiffReport> {
  const projectDir = resolve(options.projectDir);
  const root = await git(projectDir, 'rev-parse', '--show-toplevel');
  if (!root) throw new Error(`${projectDir} is not inside a git repository.`);
  const base = await baseCommit(projectDir, options.base);
  const subdir = subdirOf({ root, dirty: false }, projectDir) ?? '';

  const [before, after, renames] = await Promise.all([
    scanCommit(root, base, subdir),
    parse(projectDir),
    renamedFiles(projectDir, base),
  ]);
  return compare(new Version(before), new Version(after), renames, base, options.depth ?? 3);
}

/** The point where this branch left `ref`, or `ref` itself when history is too shallow to tell. */
async function baseCommit(dir: string, ref: string): Promise<string> {
  // `--end-of-options`: a ref starting with `-` is never an option.
  const commit = await git(dir, 'rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{commit}`);
  if (!commit) throw new Error(`Unknown branch or commit "${ref}". Fetch it first, e.g. \`git fetch origin main\`.`);
  return (await git(dir, 'merge-base', commit, 'HEAD')) || commit;
}

/** Parses a commit from a temporary copy, made with its own index so the repository is left alone. */
async function scanCommit(root: string, commit: string, subdir: string): Promise<ScannedFile[]> {
  const temp = await realpath(await mkdtemp(join(tmpdir(), 'neuroplex-diff-')));
  try {
    const tree = join(temp, 'tree');
    const run = async (...args: string[]) =>
      (
        await exec('git', ['-C', root, ...args], {
          env: { ...process.env, GIT_INDEX_FILE: join(temp, 'index') },
          maxBuffer: 256 * 1024 * 1024,
          windowsHide: true,
        })
      ).stdout;
    await run('read-tree', commit);
    await run('checkout-index', '--all', '--quiet', `--prefix=${tree.replace(/\\/g, '/')}/`);
    const prefix = subdir ? `${subdir}/` : '';
    const files = (await run('ls-files', '-z')).split('\0').filter((f) => f && f.startsWith(prefix));
    return await parse(join(tree, subdir), files.map((f) => f.slice(prefix.length)));
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

async function parse(dir: string, candidates?: string[]): Promise<ScannedFile[]> {
  const { scan } = createConfig({ source: { name: basename(dir) || 'project' } });
  const files: ScannedFile[] = [];
  for (const { path, language } of await discoverFiles(dir, scan, candidates)) {
    try {
      const source = await readFile(join(dir, path), 'utf8');
      files.push({ path, language, source, extraction: await extractSource(source, language) });
    } catch {
      // An unreadable file has no symbols to compare.
    }
  }
  return files;
}

/** Renamed files, old path → new path. */
async function renamedFiles(dir: string, base: string): Promise<Map<string, string>> {
  const out = (await git(dir, 'diff', '--name-status', '--relative', '-M', '--diff-filter=R', '-z', base)) ?? '';
  const fields = out.split('\0');
  const renames = new Map<string, string>();
  for (let i = 0; i + 2 < fields.length; i += 3) renames.set(fields[i + 1]!, fields[i + 2]!);
  return renames;
}

/** One side of the comparison. */
class Version {
  readonly graph: Graph;
  /** Code of each symbol without that of its members, so editing a method does not mark its class. */
  readonly code = new Map<string, string>();
  readonly #http = new Map<string, string>();

  constructor(files: ScannedFile[]) {
    this.graph = assembleGraph(files, { projectName: 'diff', provenance: 'diff' });
    for (const file of applyRouteMounts(files)) {
      const lines = file.source.split(/\r?\n/);
      for (const symbol of file.extraction.symbols) {
        const id = symbolId(file.path, symbol.name);
        if (this.code.has(id) || !this.graph.hasNode(id)) continue;
        const http = symbol.http ? `${symbol.http.method} ${symbol.http.path}` : '';
        if (http) this.#http.set(id, http);
        this.code.set(id, `${http}\n${ownCode(lines, symbol, file.extraction.symbols)}`);
      }
    }
  }

  ref(node: GraphNode): DiffRef {
    const http = this.#http.get(node.id);
    return {
      id: node.id.replace(/^symbol:/, ''),
      name: node.name,
      kind: node.kind ?? node.type,
      path: node.path ?? '',
      line: node.range?.start ?? 1,
      ...(http && { http }),
    };
  }
}

function ownCode(lines: string[], symbol: ExtractedSymbol, all: ExtractedSymbol[]): string {
  const members = all.filter((s) => s.name.startsWith(`${symbol.name}.`));
  const own: string[] = [];
  for (let n = symbol.range.start; n <= symbol.range.end; n++) {
    const line = lines[n - 1]?.trimEnd();
    if (line && !members.some((m) => n >= m.range.start && n <= m.range.end)) own.push(line);
  }
  return own.join('\n');
}

function compare(before: Version, after: Version, renames: Map<string, string>, base: string, depth: number): DiffReport {
  const changedIds: string[] = [];
  const removedIds: string[] = [];
  const kept = new Set<string>();
  /** ID after the change of a symbol known by its ID before. */
  const current = (id: string): string => {
    const { key, symbol } = parseId(id);
    const moved = renames.get(key);
    return moved && symbol ? symbolId(moved, symbol) : id;
  };
  for (const [id, code] of before.code) {
    const now = after.code.get(current(id));
    if (now === undefined) removedIds.push(id);
    else {
      kept.add(current(id));
      if (now !== code) changedIds.push(current(id));
    }
  }

  // The same code under the same name in another file was moved, not removed.
  const added = [...after.code.keys()].filter((id) => !kept.has(id));
  const signature = (version: Version, id: string) => `${parseId(id).symbol}\0${version.code.get(id)}`;
  const arrived = new Set(added.map((id) => signature(after, id)));
  const gone = removedIds.filter((id) => !arrived.has(signature(before, id)));

  const inChange = new Set([...changedIds, ...added]);
  const affected = new Map<string, AffectedRef>();
  const changed = changedIds.map((id) => {
    const node = after.graph.getNode(id)!;
    const outside = impact(after.graph, node, depth, Number.POSITIVE_INFINITY).affected.filter((a) => a.type === 'symbol' && !inChange.has(a.id));
    for (const a of outside) {
      const known = affected.get(a.id);
      if (!known || a.depth < known.depth) {
        const ref = after.ref(after.graph.getNode(a.id)!);
        affected.set(a.id, { ...ref, depth: a.depth, test: TEST_PATH.test(ref.path) });
      }
    }
    return { ...after.ref(node), reaches: outside.length };
  });

  const removed = gone.map((id) => {
    const node = before.graph.getNode(id)!;
    const name = node.name.slice(node.name.lastIndexOf('.') + 1);
    const users = new Map<string, DiffRef>();
    for (const edge of before.graph.incoming(id, ['calls', 'extends', 'implements'])) {
      const userId = current(edge.from);
      const user = after.graph.getNode(userId);
      if (!user || inChange.has(userId)) continue;
      // Another definition with that name may have taken its place.
      const replaced = after.graph.outgoing(userId, [edge.type]).some((e) => {
        const target = after.graph.getNode(e.to)!.name;
        return target === name || target.endsWith(`.${name}`);
      });
      if (!replaced) users.set(userId, after.ref(user));
    }
    return { ...before.ref(node), stillUsedBy: [...users.values()].sort(byId) };
  });

  const reached = [...affected.values()].sort((a, b) => a.depth - b.depth || byId(a, b));
  return {
    base,
    changed: changed.sort((a, b) => b.reaches - a.reaches || byId(a, b)),
    removed: removed.sort((a, b) => b.stillUsedBy.length - a.stillUsedBy.length || byId(a, b)),
    added: added.length - (removedIds.length - gone.length),
    affected: reached,
    files: new Set(reached.map((a) => a.path)).size,
  };
}

const byId = (a: DiffRef, b: DiffRef): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
