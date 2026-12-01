import { basename, resolve } from 'node:path';
import { readLocalState, writeLocalState } from '../brain/local.js';
import {
  CONFIG_FILE,
  ConfigError,
  createConfig,
  loadConfig,
  writeConfig,
  type NeuroplexConfig,
} from '../config/config.js';
import { Graph } from '../graph/graph.js';
import { fileId, moduleId, parseId, symbolId } from '../graph/ids.js';
import { readGraph, writeGraph } from '../graph/jsonl.js';
import type { GraphNode } from '../graph/schema.js';
import { assembleGraph } from './assemble.js';
import { gitInfo } from './git.js';
import { mergeSemantic } from './merge.js';
import { parseFiles, subdirOf, type ParsedFiles, type ScanOptions, type ScanResult } from './scan.js';

/**
 * Multi-repo brains: one graph for a whole system (backend + frontend + workers).
 * Each repository becomes a top-level folder named after it, so `file:backend/src/x.cs`
 * and `file:frontend/src/x.ts` live side by side, and links between them
 * (shared packages, HTTP calls to routes) cross repository boundaries.
 */

export type Repo = NonNullable<NeuroplexConfig['repos']>[number];

const repoName = (path: string): string =>
  basename(resolve(path))
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^[^A-Za-z0-9]+/, '') || 'repo';

export interface AddRepoResult {
  config: NeuroplexConfig;
  repo: Repo;
  /** A single-repo brain was converted, keeping its knowledge under the old project's folder. */
  converted?: string;
}

/**
 * Adds a repository to a brain, creating the brain if needed. A single-repo
 * brain is converted first: its project becomes the first repository and every
 * node ID gets that repository's folder prefix, so AI knowledge is kept.
 */
export async function addRepo(
  brainDir: string,
  repoPath: string,
  options: { name?: string; systemName?: string } = {},
): Promise<AddRepoResult> {
  const dir = resolve(brainDir);
  const path = resolve(repoPath);
  let config = await loadOrCreateMulti(dir, options.systemName);
  const local = await readLocalState(dir);
  let converted: string | undefined;

  if (!config.repos) {
    // Convert a single-repo brain: its project becomes the first repository.
    converted = repoName(local.sourcePath ?? config.source.name);
    const first: Repo = { name: converted, branch: config.source.branch };
    if (config.source.remote) first.remote = config.source.remote;
    if (config.source.subdir) first.subdir = config.source.subdir;
    if (config.source.indexedCommit) first.indexedCommit = config.source.indexedCommit;
    const graph = await readGraph(dir);
    await writeGraph(dir, prefixGraph(graph, converted));
    config = { ...config, source: { name: config.source.name, branch: config.source.branch }, repos: [first] };
    if (local.sourcePath) await writeLocalState(dir, { repoPaths: { ...local.repoPaths, [converted]: local.sourcePath } });
  }

  const repos = config.repos ?? [];
  const name = options.name ?? repoName(path);
  if (repos.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
    throw new ConfigError(`A repository named "${name}" is already in this brain; pass --name to choose another.`);
  }
  const git = await gitInfo(path);
  const repo: Repo = { name, branch: git?.defaultBranch ?? git?.branch ?? 'main' };
  if (git?.remote) repo.remote = git.remote;
  const subdir = subdirOf(git, path);
  if (subdir) repo.subdir = subdir;

  const saved = await writeConfig(dir, { ...config, repos: [...repos, repo] });
  const fresh = await readLocalState(dir);
  await writeLocalState(dir, { repoPaths: { ...fresh.repoPaths, [name]: path } });
  return { config: saved, repo: saved.repos!.find((r) => r.name === name)!, ...(converted && { converted }) };
}

/** Removes a repository from a multi-repo brain (its nodes disappear on the next scan). */
export async function removeRepo(brainDir: string, name: string): Promise<NeuroplexConfig> {
  const dir = resolve(brainDir);
  const config = await loadConfig(dir);
  const repos = config.repos ?? [];
  if (!repos.some((r) => r.name === name)) throw new ConfigError(`No repository named "${name}" in this brain.`);
  const local = await readLocalState(dir);
  const { [name]: _removed, ...repoPaths } = local.repoPaths ?? {};
  await writeLocalState(dir, { repoPaths });
  return writeConfig(dir, { ...config, repos: repos.filter((r) => r.name !== name) });
}

export interface RepoScanOptions extends Pick<ScanOptions, 'onProgress' | 'recordSource'> {
  brainDir: string;
  /** Folder to scan for each repository; defaults to this machine's checkouts (`repo add`). */
  dirs?: Record<string, string>;
}

/** Scans every repository of a multi-repo brain into one graph. */
export async function scanRepos(options: RepoScanOptions): Promise<ScanResult> {
  const started = Date.now();
  const dir = resolve(options.brainDir);
  const config = await loadConfig(dir);
  if (!config.repos?.length) throw new ConfigError('This brain has no repositories; add one with `neuroplex repo add <path>`.');
  const local = await readLocalState(dir);

  const parsed: ParsedFiles = { scanned: [], failed: [], filesByLanguage: {} };
  const repos: Repo[] = [];
  let dirty = false;
  for (const repo of config.repos) {
    const path = options.dirs?.[repo.name] ?? local.repoPaths?.[repo.name];
    if (!path) {
      throw new ConfigError(
        `This machine doesn't know where "${repo.name}" is checked out; run \`neuroplex repo add <path> --name ${repo.name} --brain <brain>\` again.`,
      );
    }
    await parseFiles(resolve(path), config.scan, `${repo.name}/`, options.onProgress, parsed);
    const git = await gitInfo(resolve(path));
    const next: Repo = { ...repo };
    if (git?.head) next.indexedCommit = git.head;
    else delete next.indexedCommit;
    dirty ||= git?.dirty ?? false;
    repos.push(next);
  }

  const fresh = assembleGraph(parsed.scanned, { projectName: config.source.name, provenance: 'scan@repos' });
  const previous = await readGraph(dir);
  const { graph, kept, stale } = mergeSemantic(previous, fresh);
  await writeGraph(dir, graph);
  const saved = await writeConfig(dir, { ...config, repos });

  return {
    config: saved,
    graph,
    files: parsed.scanned.length,
    filesByLanguage: parsed.filesByLanguage,
    failed: parsed.failed,
    semantic: { kept, stale },
    dirty,
    durationMs: Date.now() - started,
  };
}

/** True when the brain covers several repositories. */
export async function isMultiRepo(brainDir: string): Promise<boolean> {
  try {
    return Boolean((await loadConfig(resolve(brainDir))).repos);
  } catch {
    return false;
  }
}

async function loadOrCreateMulti(dir: string, systemName?: string): Promise<NeuroplexConfig> {
  try {
    return await loadConfig(dir);
  } catch (err) {
    if (!(err as Error).message.startsWith(`No ${CONFIG_FILE}`)) throw err;
  }
  const name = systemName ?? (basename(dir).replace(/-brain$/i, '') || 'system');
  return { ...createConfig({ source: { name } }), repos: [] };
}

// ── Converting IDs when a single-repo brain becomes multi-repo ───────

function prefixId(id: string, prefix: string): string {
  const parsed = parseId(id);
  switch (parsed.type) {
    case 'module':
      return moduleId(`${prefix}/${parsed.key}`);
    case 'file':
      return fileId(`${prefix}/${parsed.key}`);
    case 'symbol':
      return symbolId(`${prefix}/${parsed.key}`, parsed.symbol!);
    default:
      return id; // project, packages, concepts and flows are shared by the whole system
  }
}

/** Moves every module/file/symbol under `<prefix>/`, keeping all fields and edges. */
export function prefixGraph(graph: Graph, prefix: string): Graph {
  const nodes: GraphNode[] = [...graph.nodes()].map((n) => {
    const id = prefixId(n.id, prefix);
    return id === n.id ? n : { ...n, id, ...(n.path !== undefined && { path: `${prefix}/${n.path}` }) };
  });
  const edges = [...graph.edges()].map((e) => ({ ...e, from: prefixId(e.from, prefix), to: prefixId(e.to, prefix) }));
  return Graph.fromRecords(nodes, edges);
}
