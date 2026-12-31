import { Brain } from '../query/brain.js';

/**
 * A brain bundle: everything Neuroplex Cloud needs to answer for a brain, in one
 * JSON document (gzipped on the wire). Files are keyed by their path in the brain
 * folder, with `/` separators:
 *
 *   neuroplex.json, graph/nodes.jsonl, graph/edges.jsonl   always
 *   notes/**.md                                            the generated notes
 *   source/<graph path>                                    only with `push --with-source`
 *
 * Machine-specific state (`.neuroplex/`), the Obsidian vault and git data are never included.
 */

export const BUNDLE_FORMAT = 'neuroplex-bundle';
export const BUNDLE_VERSION = 1;

export interface BrainBundle {
  format: typeof BUNDLE_FORMAT;
  version: number;
  /** Version of the CLI that made it. */
  neuroplex: string;
  createdAt: string;
  files: Record<string, string>;
}

export class BundleError extends Error {
  override name = 'BundleError';
}

/** Paths a bundle may hold: relative, `/`-separated, never leaving the brain. */
const SAFE_PATH = /^(?!\/)(?!.*(^|\/)\.\.?(\/|$))[^\\\0]+$/;
const ALLOWED = /^(neuroplex\.json|graph\/(nodes|edges)\.jsonl|notes\/.+\.md|source\/.+)$/;

export function checkBundlePath(path: string): void {
  if (!SAFE_PATH.test(path) || !ALLOWED.test(path)) throw new BundleError(`Unexpected file in the bundle: ${path}`);
}

export function checkBundleVersion(version: unknown): void {
  if (version === BUNDLE_VERSION) return;
  throw new BundleError(`Unsupported bundle version ${String(version)}; this version of Neuroplex reads version ${BUNDLE_VERSION}.`);
}

/** Validates a bundle (the JSON text, already decompressed) and returns its files. */
export function parseBundle(json: string): Map<string, string> {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch (err) {
    throw new BundleError(`Not a brain bundle: ${(err as Error).message}`);
  }
  const bundle = value as Partial<BrainBundle> | null;
  if (!bundle || typeof bundle !== 'object' || bundle.format !== BUNDLE_FORMAT) throw new BundleError('Not a brain bundle.');
  checkBundleVersion(bundle.version);
  if (!bundle.files || typeof bundle.files !== 'object') throw new BundleError('The bundle has no files.');
  const files = new Map<string, string>();
  for (const [path, content] of Object.entries(bundle.files)) {
    checkBundlePath(path);
    if (typeof content !== 'string') throw new BundleError(`${path} is not text.`);
    files.set(path, content);
  }
  if (!files.has('neuroplex.json')) throw new BundleError('The bundle has no neuroplex.json.');
  return files;
}

/** Loads a brain from a bundle's JSON text, entirely in memory. `brainFromStream` needs far less memory for a large one. */
export function brainFromBundle(json: string, label = 'bundle'): Brain {
  return Brain.fromFiles(parseBundle(json), label);
}
