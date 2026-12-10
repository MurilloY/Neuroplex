import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';
import { readLocalState } from '../brain/local.js';
import type { GraphNode } from '../graph/schema.js';
import { sha256 } from '../scan/assemble.js';
import { CACHE_DIR } from '../sync/sync.js';
import type { Brain } from './brain.js';

/**
 * Reads the source code behind a node, so an assistant working in one
 * repository can see code from another repository of the same brain (or a
 * shared brain can show code without any local checkout).
 *
 * Read-only, and confined to the brain's repositories: this machine's
 * checkouts (`neuroplex scan` / `repo add`) or the auto-sync clones.
 * Files that commonly hold secrets are refused.
 */

export const MAX_SOURCE_LINES = 400;
/** Key and env files, and data files named after secrets (`secrets.json`, `passwords.txt`). */
const SENSITIVE = /^\.env(\..*)?$|\.pem$|\.key$|\.pfx$|\.p12$|^id_(rsa|ed25519|ecdsa)|^(secrets?|credentials?)\.\w+$/i;
const SECRET_WORDS = /secret|credential|password/i;
/** Code files may be named after what they handle (`recover-password.tsx`, `ClientSecretForm.cs`). */
const CODE = /\.(ts|tsx|js|jsx|mjs|cjs|py|cs|java|go|rs|php|rb|kt|swift|md)$/i;
export const isSensitive = (name: string): boolean => SENSITIVE.test(name) || (SECRET_WORDS.test(name) && !CODE.test(name));

export interface SourceResult {
  id: string;
  path: string;
  /** First and last line returned (1-based, inclusive). */
  from: number;
  to: number;
  totalLines: number;
  truncated: boolean;
  /** The lines, each prefixed with its number. */
  code: string;
  /** Where it was read from: this machine's checkout, an auto-sync clone, or the code stored with a pushed brain. */
  origin: 'checkout' | 'sync-clone' | 'stored';
  /** Set when the file changed since the brain was built. */
  warning?: string;
}

export class SourceError extends Error {
  override name = 'SourceError';
}

export interface SourceOptions {
  start?: number;
  end?: number;
  maxLines?: number;
}

export async function readNodeSource(brain: Brain, node: GraphNode, options: SourceOptions = {}): Promise<SourceResult> {
  if (!node.path || (node.type !== 'file' && node.type !== 'symbol')) {
    throw new SourceError(`"${node.id}" is a ${node.type}; source is available for files and symbols (use explain to list its files).`);
  }
  if (isSensitive(basename(node.path))) throw new SourceError(`Refusing to show ${node.path}: it may contain secrets.`);

  const { text, origin } = await readText(brain, node.path);
  const lines = text.split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop();

  const max = Math.min(options.maxLines ?? MAX_SOURCE_LINES, MAX_SOURCE_LINES);
  const rangeStart = options.start ?? (node.type === 'symbol' ? node.range?.start : undefined) ?? 1;
  const rangeEnd = options.end ?? (node.type === 'symbol' ? node.range?.end : undefined) ?? lines.length;
  const from = Math.max(1, Math.min(rangeStart, lines.length || 1));
  const wanted = Math.max(from, Math.min(rangeEnd, lines.length));
  const to = Math.min(wanted, from + max - 1);
  const width = String(to).length;
  const code = lines
    .slice(from - 1, to)
    .map((l, i) => `${String(from + i).padStart(width)}  ${l}`)
    .join('\n');

  const result: SourceResult = {
    id: node.id,
    path: node.path,
    from,
    to,
    totalLines: lines.length,
    truncated: to < wanted,
    code,
    origin,
  };
  // The graph's hash is of the file (or of the symbol's lines): compare to spot drift.
  const fileNode = node.type === 'file' ? node : brain.graph.getNode(`file:${node.path}`);
  if (fileNode?.hash && fileNode.hash !== sha256(text)) {
    result.warning = 'The file changed since the brain was built: line numbers and relationships may be off. Run `neuroplex update` (or wait for auto-sync).';
  }
  return result;
}

async function readText(brain: Brain, graphPath: string): Promise<{ text: string; origin: SourceResult['origin'] }> {
  if (brain.inMemory) {
    const text = brain.storedSource(graphPath);
    if (text === undefined) {
      throw new SourceError(
        `This brain was shared without its source code, so ${graphPath} cannot be shown. Its owner can include the code with \`neuroplex push --with-source\`.`,
      );
    }
    return { text, origin: 'stored' };
  }
  const { file, origin } = await findSourceFile(brain, graphPath);
  return { text: await readFile(file, 'utf8'), origin };
}

/** Finds the file on disk for a graph path, trying this machine's checkout first, then the auto-sync clone. */
export async function findSourceFile(brain: Brain, graphPath: string): Promise<{ file: string; origin: 'checkout' | 'sync-clone' }> {
  const local = await readLocalState(brain.dir);
  const cache = join(brain.dir, CACHE_DIR);
  const candidates: { base: string; rel: string; origin: 'checkout' | 'sync-clone' }[] = [];

  const repos = brain.config.repos;
  if (repos) {
    const [name, ...rest] = graphPath.split('/');
    const repo = repos.find((r) => r.name === name);
    if (!repo) throw new SourceError(`"${graphPath}" is not in any repository of this brain.`);
    const rel = rest.join('/');
    const checkout = local.repoPaths?.[repo.name];
    if (checkout) candidates.push({ base: checkout, rel, origin: 'checkout' });
    candidates.push({ base: repo.subdir ? join(cache, repo.name, repo.subdir) : join(cache, repo.name), rel, origin: 'sync-clone' });
  } else {
    if (local.sourcePath) candidates.push({ base: local.sourcePath, rel: graphPath, origin: 'checkout' });
    const subdir = brain.config.source.subdir;
    candidates.push({ base: subdir ? join(cache, subdir) : cache, rel: graphPath, origin: 'sync-clone' });
  }

  for (const c of candidates) {
    const base = resolve(c.base);
    const file = resolve(base, c.rel);
    const inside = relative(base, file);
    if (!inside || inside.startsWith('..') || isAbsolute(inside)) continue; // never leave the repository
    if (existsSync(file)) return { file, origin: c.origin };
  }
  throw new SourceError(
    `No copy of ${graphPath} on this machine. Run \`neuroplex repo add\`/\`scan\` with a local checkout, or enable auto-sync so the brain keeps its own clone.`,
  );
}
