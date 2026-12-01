import type { NodeType } from './schema.js';

/**
 * Node IDs are human-readable and stable across scans:
 *
 *   project
 *   module:src/auth
 *   file:src/auth/login.ts
 *   symbol:src/auth/login.ts#login
 *   symbol:src/auth/session.ts#Session.refresh
 *   package:react                (external dependency)
 *   package:@scope/name
 *   concept:authentication
 *   flow:checkout
 *
 * Paths are always POSIX-style and relative to the project root.
 */

export const PROJECT_ID = 'project';

/** Normalizes a path to POSIX form, relative, without leading `./` or trailing `/`. */
export function normalizePath(path: string): string {
  let p = path.replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  while (p.startsWith('./')) p = p.slice(2);
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  if (p.startsWith('/') || /^[A-Za-z]:\//.test(p)) {
    throw new Error(`Graph paths must be relative to the project root, got "${path}"`);
  }
  if (p.split('/').includes('..')) {
    throw new Error(`Graph paths must not contain "..", got "${path}"`);
  }
  return p;
}

/** Lowercase, dash-separated slug for concept and flow IDs. */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug) throw new Error(`Cannot build a slug from "${name}"`);
  return slug;
}

export const moduleId = (path: string): string => `module:${normalizePath(path)}`;
export const fileId = (path: string): string => `file:${normalizePath(path)}`;
export function packageId(name: string): string {
  const n = name.trim();
  if (!n || /\s/.test(n)) throw new Error(`Invalid package name "${name}"`);
  return `package:${n}`;
}

export const conceptId = (name: string): string => `concept:${slugify(name)}`;
export const flowId = (name: string): string => `flow:${slugify(name)}`;

/**
 * The path ends at the first `#`; the name may contain `#` itself
 * (JS private members: `symbol:src/a.ts#Queue.#drain`).
 */
export function symbolId(path: string, qualifiedName: string): string {
  if (!qualifiedName) throw new Error('Symbol name must not be empty');
  if (path.includes('#')) throw new Error(`Symbol paths must not contain "#", got "${path}"`);
  return `symbol:${normalizePath(path)}#${qualifiedName}`;
}

export interface ParsedId {
  type: NodeType;
  /** Path for module/file/symbol IDs, package name, slug for concept/flow IDs, empty for the project. */
  key: string;
  /** Qualified symbol name, only for symbol IDs. */
  symbol?: string;
}

const PREFIXED_TYPES: ReadonlySet<string> = new Set([
  'module',
  'file',
  'symbol',
  'package',
  'concept',
  'flow',
]);

/** Parses a node ID back into its parts. Throws on malformed IDs. */
export function parseId(id: string): ParsedId {
  if (id === PROJECT_ID) return { type: 'project', key: '' };

  const colon = id.indexOf(':');
  const prefix = colon > 0 ? id.slice(0, colon) : '';
  const rest = colon > 0 ? id.slice(colon + 1) : '';
  if (!PREFIXED_TYPES.has(prefix) || !rest) {
    throw new Error(`Malformed node ID "${id}"`);
  }
  const type = prefix as Exclude<NodeType, 'project'>;

  if (type === 'symbol') {
    const hash = rest.indexOf('#');
    const path = hash > 0 ? rest.slice(0, hash) : '';
    const symbol = hash > 0 ? rest.slice(hash + 1) : '';
    if (!path || !symbol) throw new Error(`Malformed symbol ID "${id}"`);
    return { type, key: path, symbol };
  }
  return { type, key: rest };
}

/** True when `id` is well-formed and its prefix matches `type`. */
export function isValidId(id: string, type?: NodeType): boolean {
  try {
    const parsed = parseId(id);
    return type === undefined || parsed.type === type;
  } catch {
    return false;
  }
}
