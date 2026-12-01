import { readFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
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

  const config = await loadOrCreateConfig(brainDir, projectDir, git);
  const discovered = await discoverFiles(projectDir, config.scan);

  const scanned: ScannedFile[] = [];
  const failed: ScanResult['failed'] = [];
  const filesByLanguage: ScanResult['filesByLanguage'] = {};
  for (const [i, file] of discovered.entries()) {
    try {
      const source = await readFile(join(projectDir, file.path), 'utf8');
      const extraction = await extractSource(source, file.language);
      scanned.push({ ...file, source, extraction });
      filesByLanguage[file.language] = (filesByLanguage[file.language] ?? 0) + 1;
    } catch (err) {
      failed.push({ path: file.path, error: (err as Error).message });
    }
    options.onProgress?.(i + 1, discovered.length, file.path);
  }

  const provenance = `scan@${git?.head?.slice(0, 7) ?? 'worktree'}`;
  const fresh = assembleGraph(scanned, { projectName: config.source.name, provenance });
  const previous = await readGraph(brainDir);
  const { graph, kept, stale } = mergeSemantic(previous, fresh);

  await writeGraph(brainDir, graph);
  const next: NeuroplexConfig = { ...config, source: { ...config.source } };
  if (git?.head) next.source.indexedCommit = git.head;
  else delete next.source.indexedCommit;
  const saved = await writeConfig(brainDir, next);
  await writeLocalState(brainDir, { sourcePath: projectDir });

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
  const source: NeuroplexConfig['source'] = { name: basename(projectDir), branch: git?.branch ?? 'main' };
  if (git?.remote) source.remote = git.remote;
  return createConfig({ source });
}
