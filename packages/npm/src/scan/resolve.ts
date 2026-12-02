import { posix } from 'node:path';
import type { LanguageId } from './types.js';

/**
 * Resolves import specifiers to project files or external packages.
 *
 * Resolution is static and heuristic (no tsconfig `paths`, no Python
 * `sys.path` manipulation). Anything that can't be matched to a project
 * file is treated as an external package; unresolvable relative imports
 * are dropped.
 */

export type ImportTarget =
  | { kind: 'file'; path: string }
  | { kind: 'package'; name: string };

const TS_EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];
/** NodeNext-style `./x.js` imports that point at `./x.ts` sources. */
const JS_TO_TS: Record<string, string[]> = {
  '.js': ['.ts', '.tsx'],
  '.jsx': ['.tsx'],
  '.mjs': ['.mts'],
  '.cjs': ['.cts'],
};
/** Common aliases (`@/x`, `~/x`) usually point at `src/`. */
const ALIAS_ROOTS = ['src', ''];

export class ImportResolver {
  readonly #files: ReadonlySet<string>;
  /** Directories that contain an `__init__.py`. */
  readonly #pyPackages = new Set<string>();

  constructor(files: Iterable<string>) {
    this.#files = new Set(files);
    for (const f of this.#files) {
      if (f === '__init__.py' || f.endsWith('/__init__.py')) {
        this.#pyPackages.add(posix.dirname(f));
      }
    }
  }

  resolve(fromPath: string, language: LanguageId, specifier: string): ImportTarget | undefined {
    return language === 'python'
      ? this.#resolvePython(fromPath, specifier)
      : this.#resolveScript(fromPath, specifier);
  }

  // ── TypeScript / JavaScript ────────────────────────────────────────────

  #resolveScript(fromPath: string, spec: string): ImportTarget | undefined {
    if (spec.startsWith('.')) {
      const path = this.#scriptFile(posix.join(posix.dirname(fromPath), spec));
      return path ? { kind: 'file', path } : undefined;
    }
    if (spec.startsWith('@/') || spec.startsWith('~/')) {
      // In a monorepo (`frontend/src/...`) the alias points at the importing app's own `src/`.
      const src = fromPath.lastIndexOf('/src/');
      const roots = src >= 0 ? [fromPath.slice(0, src + 4), ...ALIAS_ROOTS] : ALIAS_ROOTS;
      for (const root of roots) {
        const path = this.#scriptFile(posix.join(root, spec.slice(2)));
        if (path) return { kind: 'file', path };
      }
      return undefined;
    }
    if (spec.startsWith('/') || /^[a-z]+:\/\//i.test(spec)) return undefined;
    return { kind: 'package', name: packageName(spec) };
  }

  #scriptFile(base: string): string | undefined {
    const b = posix.normalize(base);
    if (b.startsWith('..')) return undefined;
    const ext = posix.extname(b);
    const candidates: string[] = [b];
    for (const ts of JS_TO_TS[ext] ?? []) candidates.push(b.slice(0, -ext.length) + ts);
    for (const e of TS_EXTENSIONS) candidates.push(b + e);
    for (const e of TS_EXTENSIONS) candidates.push(`${b}/index${e}`);
    return candidates.find((c) => this.#files.has(c));
  }

  // ── Python ─────────────────────────────────────────────────────────────

  #resolvePython(fromPath: string, spec: string): ImportTarget | undefined {
    const dots = spec.length - spec.replace(/^\.+/, '').length;
    const rest = spec.slice(dots);

    if (dots > 0) {
      // `.` is the package containing this file; each extra dot goes one level up.
      let base = posix.dirname(fromPath);
      for (let i = 1; i < dots; i++) base = base === '.' ? '..' : posix.dirname(base);
      if (base.startsWith('..')) return undefined;
      const path = this.#pythonModule(base === '.' ? '' : base, rest);
      return path ? { kind: 'file', path } : undefined;
    }

    const path = this.#pythonAbsolute(rest);
    if (path) return { kind: 'file', path };
    return { kind: 'package', name: rest.split('.')[0]! };
  }

  /** `a.b` → `a/b.py`, `a/b/__init__.py` (or `.pyi`), relative to `root`. */
  #pythonModule(root: string, dotted: string): string | undefined {
    const rel = dotted ? dotted.split('.').join('/') : '';
    const base = root && rel ? `${root}/${rel}` : root || rel;
    const candidates = base
      ? [`${base}.py`, `${base}.pyi`, `${base}/__init__.py`, `${base}/__init__.pyi`]
      : ['__init__.py'];
    return candidates.find((c) => this.#files.has(c));
  }

  /**
   * Absolute imports are tried against every source root: the project root
   * and any directory that is not itself a package (e.g. `src/`, `backend/`).
   * The shortest match wins.
   */
  #pythonAbsolute(dotted: string): string | undefined {
    const direct = this.#pythonModule('', dotted);
    if (direct) return direct;

    const first = dotted.split('.')[0]!;
    let best: string | undefined;
    for (const pkg of this.#pyPackages) {
      // A top-level package named `first` that lives under a source root.
      if (posix.basename(pkg) !== first) continue;
      const root = posix.dirname(pkg);
      if (root === '.' || this.#pyPackages.has(root)) continue;
      const path = this.#pythonModule(root, dotted);
      if (path && (!best || path.length < best.length)) best = path;
    }
    if (best) return best;

    // Single-file modules next to each other in a non-package directory (scripts).
    for (const f of this.#files) {
      if (!f.endsWith(`/${dotted.split('.').join('/')}.py`)) continue;
      const root = f.slice(0, -(dotted.length + 3) - 1);
      if (!this.#pyPackages.has(root) && (!best || f.length < best.length)) best = f;
    }
    return best;
  }
}

/** `react-dom/client` → `react-dom`, `@scope/pkg/sub` → `@scope/pkg`, `node:fs/promises` → `node:fs`. */
export function packageName(spec: string): string {
  const parts = spec.split('/');
  if (spec.startsWith('@') && parts.length > 1) return `${parts[0]}/${parts[1]}`;
  return parts[0]!;
}
