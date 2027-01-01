import { posix } from 'node:path';
import type { FileExtraction, LanguageId } from './types.js';

/**
 * Imports that do name a project file, for languages otherwise resolved by name:
 * C/C++ `#include "x/y.h"`, Ruby `require` / `require_relative`, and Kotlin
 * `import pkg.Declaration` (matched on the package each file declares).
 */

/** File path → import specifier → path of the project file it refers to. */
export type FileLinks = Map<string, Map<string, string>>;

interface LinkableFile {
  path: string;
  language: LanguageId;
  extraction: FileExtraction;
}

export function linkFiles(files: readonly LinkableFile[]): FileLinks {
  const cFamily = new PathIndex(files.filter((f) => f.language === 'c' || f.language === 'cpp').map((f) => f.path));
  const ruby = new PathIndex(files.filter((f) => f.language === 'ruby').map((f) => f.path));
  const java = new PathIndex(files.filter((f) => f.language === 'java').map((f) => f.path));
  const declared = new Map<string, string[]>();
  for (const f of files) {
    if (f.language !== 'kotlin') continue;
    for (const s of f.extraction.symbols) {
      if (s.http || s.name.includes('.')) continue;
      const name = f.extraction.namespace ? `${f.extraction.namespace}.${s.name}` : s.name;
      declared.set(name, [...(declared.get(name) ?? []), f.path]);
    }
  }

  const resolve = (file: LinkableFile, specifier: string): string | undefined => {
    switch (file.language) {
      case 'c':
      case 'cpp':
        return includedFile(cFamily, file.path, specifier);
      case 'ruby':
        return requiredFile(ruby, file.path, specifier);
      case 'kotlin': {
        // `pkg.Type`, or `pkg.Type.Nested` / `pkg.Object.member`.
        const outer = specifier.slice(0, specifier.lastIndexOf('.'));
        const found = declared.get(specifier) ?? declared.get(outer);
        if (found) return nearest(file.path, found);
        return java.find(file.path, `${specifier.replaceAll('.', '/')}.java`);
      }
      default:
        return undefined;
    }
  };

  const links: FileLinks = new Map();
  for (const file of files) {
    for (const imp of file.extraction.imports) {
      const target = resolve(file, imp.specifier);
      if (!target || target === file.path) continue;
      const own = links.get(file.path) ?? new Map<string, string>();
      links.set(file.path, own.set(imp.specifier, target));
    }
  }
  return links;
}

/** Relative to the including file, else the file whose path ends with the include (`include/leveldb/db.h`). */
function includedFile(index: PathIndex, from: string, specifier: string): string | undefined {
  const system = specifier.startsWith('<');
  const target = specifier.replace(/^<|>$/g, '');
  if (!system) {
    const relative = posix.join(posix.dirname(from), target);
    if (index.has(relative)) return relative;
  } else if (!target.includes('/')) {
    return undefined; // `<string.h>` is the standard library even when the project has a file of that name
  }
  return index.find(from, posix.normalize(target).replace(/^(\.\.\/)+/, ''));
}

/** `./x` is `require_relative`; other names are looked up on the usual load paths. */
function requiredFile(index: PathIndex, from: string, specifier: string): string | undefined {
  const target = specifier.endsWith('.rb') ? specifier : `${specifier}.rb`;
  if (specifier.startsWith('.')) {
    const relative = posix.join(posix.dirname(from), target);
    return index.has(relative) ? relative : undefined;
  }
  return index.find(from, target, (path) => /(^|\/)(lib|test|spec|app\/\w+)\/$/.test(path.slice(0, -target.length)));
}

class PathIndex {
  readonly #paths: Set<string>;
  readonly #byName = new Map<string, string[]>();

  constructor(paths: string[]) {
    this.#paths = new Set(paths);
    for (const p of paths) {
      const name = posix.basename(p);
      this.#byName.set(name, [...(this.#byName.get(name) ?? []), p]);
    }
  }

  has(path: string): boolean {
    return this.#paths.has(path);
  }

  /** The file whose path is or ends with `suffix`; the one closest to `from` when several do. */
  find(from: string, suffix: string, accept: (path: string) => boolean = () => true): string | undefined {
    const named = this.#byName.get(posix.basename(suffix)) ?? [];
    return nearest(from, named.filter((p) => p === suffix || (p.endsWith(`/${suffix}`) && accept(p))));
  }
}

/** The path sharing the most leading folders with `from`, or undefined when there is no single best one. */
export function nearest(from: string, paths: readonly string[]): string | undefined {
  if (paths.length <= 1) return paths[0];
  const dirs = posix.dirname(from).split('/');
  const shared = (path: string): number => {
    const other = posix.dirname(path).split('/');
    let n = 0;
    while (n < dirs.length && dirs[n] === other[n]) n++;
    return n;
  };
  let best = -1;
  let found: string | undefined;
  for (const path of paths) {
    const score = shared(path);
    if (score > best) [best, found] = [score, path];
    else if (score === best) found = undefined;
  }
  return found;
}

/** Every file reachable from `from` through its links, `from` included. */
export class Reachability {
  readonly #cache = new Map<string, Set<string>>();

  constructor(private readonly links: FileLinks) {}

  from(path: string): Set<string> {
    let seen = this.#cache.get(path);
    if (seen) return seen;
    seen = new Set([path]);
    for (const p of seen) for (const next of this.links.get(p)?.values() ?? []) seen.add(next); // the set grows while iterated
    this.#cache.set(path, seen);
    return seen;
  }
}
