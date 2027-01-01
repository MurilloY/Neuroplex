import { readFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { CONFIG_FILE } from '../config/config.js';
import { EDGES_FILE, GRAPH_DIR, NODES_FILE } from '../graph/jsonl.js';
import { Brain, STORED_SOURCE_DIR } from '../query/brain.js';
import { findSourceFile, isSensitive } from '../query/source.js';
import { VERSION } from '../version.js';
import { BUNDLE_FORMAT, BUNDLE_VERSION, type BrainBundle } from './bundle.js';

/** Files larger than this are left out of `--with-source` (generated code, data dumps). */
export const MAX_SOURCE_FILE_BYTES = 1024 * 1024;
/** Total code a bundle may carry with `--with-source`: Neuroplex Cloud takes brains of up to 60 MB (on Team), graph included. */
export const MAX_SOURCE_TOTAL_BYTES = 35 * 1024 * 1024;

export interface PackOptions {
  /** Include the code of every file in the graph, so `source` and `ask` can show it. */
  withSource?: boolean;
}

export interface PackResult {
  /** The gzipped bundle, ready to upload. */
  gzip: Buffer;
  /** Size of the bundle before compression. */
  rawBytes: number;
  files: number;
  notes: number;
  sourceFiles: number;
  /** Files left out of `--with-source`, and why. */
  skipped: { path: string; reason: string }[];
  brain: Brain;
}

/** Packs a brain folder into a bundle for Neuroplex Cloud. */
export async function packBrain(brainDir: string, options: PackOptions = {}): Promise<PackResult> {
  const dir = resolve(brainDir);
  const brain = await Brain.load(dir);
  const files: Record<string, string> = {};

  for (const path of [CONFIG_FILE, `${GRAPH_DIR}/${NODES_FILE}`, `${GRAPH_DIR}/${EDGES_FILE}`]) {
    files[path] = await readFile(join(dir, path), 'utf8').catch(() => '');
  }
  const notes = await brain.listNotes();
  for (const note of notes) {
    const text = await brain.readNote(`notes/${note}`);
    if (text !== undefined) files[`notes/${note}`] = text;
  }

  const skipped: PackResult['skipped'] = [];
  let sourceFiles = 0;
  if (options.withSource) {
    let total = 0;
    const paths = [...brain.graph.nodes()].filter((n) => n.type === 'file' && n.path).map((n) => n.path!).sort();
    for (const path of paths) {
      if (isSensitive(basename(path))) {
        skipped.push({ path, reason: 'may contain secrets' });
        continue;
      }
      const found = await findSourceFile(brain, path).catch(() => undefined);
      if (!found) {
        skipped.push({ path, reason: 'no copy on this machine' });
        continue;
      }
      const bytes = await readFile(found.file);
      if (bytes.length > MAX_SOURCE_FILE_BYTES) {
        skipped.push({ path, reason: 'larger than 1 MB' });
        continue;
      }
      if (bytes.includes(0)) {
        skipped.push({ path, reason: 'binary' });
        continue;
      }
      if (total + bytes.length > MAX_SOURCE_TOTAL_BYTES) {
        skipped.push({ path, reason: 'over the 35 MB limit for code' });
        continue;
      }
      total += bytes.length;
      files[`${STORED_SOURCE_DIR}/${path}`] = bytes.toString('utf8');
      sourceFiles++;
    }
  }

  const bundle: BrainBundle = {
    format: BUNDLE_FORMAT,
    version: BUNDLE_VERSION,
    neuroplex: VERSION,
    createdAt: new Date().toISOString(),
    files,
  };
  const json = Buffer.from(JSON.stringify(bundle), 'utf8');
  return {
    gzip: gzipSync(json, { level: 9 }),
    rawBytes: json.length,
    files: Object.keys(files).length,
    notes: notes.length,
    sourceFiles,
    skipped,
    brain,
  };
}
