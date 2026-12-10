import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Machine-specific state in `<brain>/.neuroplex/local.json` (git-ignored), so the
 * committed `neuroplex.json` stays portable across machines and teammates.
 */

export const LOCAL_DIR = '.neuroplex';
/** Auto-sync clones of the brain's repositories. */
export const CACHE_DIR = join(LOCAL_DIR, 'cache');
export const LOCAL_FILE = 'local.json';

export interface LocalState {
  /** Absolute path of the source project on this machine. */
  sourcePath?: string;
  /** Multi-repo brains: absolute path of each repository's checkout on this machine, by repo name. */
  repoPaths?: Record<string, string>;
}

export async function readLocalState(brainDir: string): Promise<LocalState> {
  try {
    return JSON.parse(await readFile(join(brainDir, LOCAL_DIR, LOCAL_FILE), 'utf8')) as LocalState;
  } catch {
    return {};
  }
}

export async function writeLocalState(brainDir: string, patch: LocalState): Promise<LocalState> {
  const next = { ...(await readLocalState(brainDir)), ...patch };
  await mkdir(join(brainDir, LOCAL_DIR), { recursive: true });
  await writeFile(join(brainDir, LOCAL_DIR, LOCAL_FILE), JSON.stringify(next, null, 2) + '\n', 'utf8');
  return next;
}
