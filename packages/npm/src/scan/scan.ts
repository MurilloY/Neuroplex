import { realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename, join, relative, resolve } from 'node:path';
import {
  CONFIG_FILE,
  createConfig,
  loadConfig,
  writeConfig,
  type NeuroplexConfig,
} from '../config/config.js';
import { writeLocalState } from '../brain/local.js';
import type { Graph } from '../graph/graph.js';
import { readGraph, writeGraph } from '../graph/jsonl.js';
import { assembleGraph, type ScannedFile } from './assemble.js';
import { discoverFiles } from './discover.js';
import { extractSource } from './extract.js';
import { gitInfo } from './git.js';
import { mergeSemantic } from './merge.js';
import type { LanguageId } from './types.js';

export interface ScanOptions {
  /** Source project to scan. */
  projectDir: string;
  /** Brain directory to write. Created if missing. */
  brainDir: string;
  /** Called after each file is parsed. */
  onProgress?: (done: number, total: number, path: string) => void;
  /**
   * Remember `projectDir` as this machine's source checkout (default true).
   * Auto-sync scans a managed clone instead and passes false.
   */
  recordSource?: boolean;
}

export interface ScanResult {
  config: NeuroplexConfig;
  graph: Graph;
  files: number;
  filesByLanguage: Partial<Record<LanguageId, number>>;
  /** Files that could not be read or parsed. */
  failed: { path: string; error: string }[];
  /** Existing semantic data kept from the previous scan, and how much of it is now stale. */
  semantic: { kept: number; stale: number };
  /** The source working tree had uncommitted changes. */
  dirty: boolean;
  durationMs: number;
}

/**
 * Structural scan (docs/ARCHITECTURE.md §4.2): discovers source files, parses
 * them, assembles the graph, keeps semantic data from any previous scan, and
 * writes `graph/` and `neuroplex.json` into the brain.
 */
export async function scanProject(options: ScanOptions): Promise<ScanResult> {
  const started = Date.now();
  const projectDir = resolve(options.projectDir);
  const brainDir = resolve(options.brainDir);
  const git = await gitInfo(projectDir);

  const recordSource = options.recordSource ?? true;
  const config = await loadOrCreateConfig(brainDir, projectDir, git);
  if (config.repos) {
    throw new Error(
      'This is a multi-repo brain: rescan all its repositories with `neuroplex scan --brain <brain>`, or add one with `neuroplex repo add <path> --brain <brain>`.',
    );
  }
  const { scanned, failed, filesByLanguage } = await parseFiles(projectDir, config.scan, '', options.onProgress);

  const provenance = `scan@${git?.head?.slice(0, 7) ?? 'worktree'}`;
  const fresh = assembleGraph(scanned, { projectName: config.source.name, provenance });
  const previous = await readGraph(brainDir);
  const { graph, kept, stale } = mergeSemantic(previous, fresh);

  await writeGraph(brainDir, graph);
  const next: NeuroplexConfig = { ...config, source: { ...config.source } };
  if (git?.head) next.source.indexedCommit = git.head;
  else delete next.source.indexedCommit;
  if (recordSource) {
    const subdir = subdirOf(git, projectDir);
    if (subdir) next.source.subdir = subdir;
    else delete next.source.subdir;
  }
  const saved = await writeConfig(brainDir, next);
  if (recordSource) await writeLocalState(brainDir, { sourcePath: projectDir });

  return {
    config: saved,
    graph,
    files: scanned.length,
    filesByLanguage,
    failed,
    semantic: { kept, stale },
    dirty: git?.dirty ?? false,
    durationMs: Date.now() - started,
  };
}

export interface ParsedFiles {
  scanned: ScannedFile[];
  failed: ScanResult['failed'];
  filesByLanguage: ScanResult['filesByLanguage'];
}

/**
 * Discovers and parses the files of one project folder. `prefix` (e.g.
 * `backend/`) is prepended to every path, which is how multi-repo brains give
 * each repository its own top-level folder in the graph.
 */
export async function parseFiles(
  projectDir: string,
  scan: NeuroplexConfig['scan'],
  prefix = '',
  onProgress?: ScanOptions['onProgress'],
  into: ParsedFiles = { scanned: [], failed: [], filesByLanguage: {} },
): Promise<ParsedFiles> {
  const discovered = await discoverFiles(projectDir, scan);
  for (const [i, file] of discovered.entries()) {
    const path = `${prefix}${file.path}`;
    try {
      const source = await readFile(join(projectDir, file.path), 'utf8');
      const extraction = await extractSource(source, file.language);
      into.scanned.push({ path, language: file.language, source, extraction });
      into.filesByLanguage[file.language] = (into.filesByLanguage[file.language] ?? 0) + 1;
    } catch (err) {
      into.failed.push({ path, error: (err as Error).message });
    }
    onProgress?.(i + 1, discovered.length, path);
  }
  return into;
}

async function loadOrCreateConfig(
  brainDir: string,
  projectDir: string,
  git: Awaited<ReturnType<typeof gitInfo>>,
): Promise<NeuroplexConfig> {
  try {
    return await loadConfig(brainDir);
  } catch (err) {
    if (!(err as Error).message.startsWith(`No ${CONFIG_FILE}`)) throw err;
  }
  // Track the remote's default branch (usually main), not whatever feature branch is checked out.
  const source: NeuroplexConfig['source'] = {
    name: basename(projectDir),
    branch: git?.defaultBranch ?? git?.branch ?? 'main',
  };
  if (git?.remote) source.remote = git.remote;
  return createConfig({ source });
}

/** Project folder relative to its repository root, or undefined when it is the root. */
export function subdirOf(git: Awaited<ReturnType<typeof gitInfo>>, projectDir: string): string | undefined {
  if (!git) return undefined;
  // realpath expands Windows 8.3 short names (C:\Users\RUNNER~1), which git never returns.
  const real = (p: string): string => {
    try {
      return realpathSync.native(p);
    } catch {
      return resolve(p);
    }
  };
  const rel = relative(real(git.root), real(projectDir)).replace(/\\/g, '/');
  return rel && !rel.startsWith('..') ? rel : undefined;
}
