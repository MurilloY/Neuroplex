import { posix } from 'node:path';
import { symbolId, parseId } from '../graph/ids.js';
import type { ExtractedCall, FileExtraction, LanguageId } from './types.js';

/**
 * Cross-file resolution for languages that don't import files: C#, Java and PHP
 * (namespaces + types), Go (packages = folders) and Rust (modules).
 *
 * Types and functions are looked up by name across the files of the same
 * language (ambiguous names are skipped), typed receivers (`objectType`)
 * resolve through their type, interface/trait calls also reach implementations,
 * and package/module-qualified calls (`pkg.Func()`, `module::func()`) resolve
 * to files whose folder or file name matches.
 */

export const NAMED_LANGUAGES: ReadonlySet<LanguageId> = new Set(['csharp', 'java', 'php', 'go', 'rust']);

export interface NamedScope {
  file: { path: string; language: LanguageId; extraction: FileExtraction };
  symbols: Set<string>;
}

const TYPE_KINDS = new Set(['class', 'interface', 'type']);
const lastSegment = (name: string): string => name.split(/::|\\|\./).filter(Boolean).pop() ?? name;

/** `Repo<User>`, `*Server`, `&mut Pool`, `?Foo`, `\App\Models\User`, `db::Pool` → the bare type name. */
export function bareType(name: string): string {
  const noGenerics = name.replace(/[<[].*$/s, '');
  return lastSegment(noGenerics.replace(/^[&*?\s]+|mut\s+|dyn\s+|impl\s+/g, '').trim());
}

export class NamedResolver {
  readonly #types = new Map<string, string[]>();
  readonly #functions = new Map<string, string[]>();
  readonly #implementations = new Map<string, string[]>();
  readonly #symbols = new Map<string, Set<string>>();
  /** Folder → files (Go packages, Rust module folders). */
  readonly #dirs = new Map<string, string[]>();
  /** Per file: local import alias → import specifier (Go). */
  readonly #aliases = new Map<string, Map<string, string>>();

  constructor(
    scopes: Iterable<NamedScope>,
    readonly language: LanguageId,
  ) {
    for (const scope of scopes) {
      if (scope.file.language !== language) continue;
      const path = scope.file.path;
      this.#symbols.set(path, scope.symbols);
      const dir = posix.dirname(path);
      this.#dirs.set(dir, [...(this.#dirs.get(dir) ?? []), path]);
      const aliases = new Map<string, string>();
      for (const imp of scope.file.extraction.imports) {
        for (const b of imp.bindings) aliases.set(b.local, imp.specifier);
      }
      this.#aliases.set(path, aliases);
      for (const s of scope.file.extraction.symbols) {
        const id = symbolId(path, s.name);
        if (TYPE_KINDS.has(s.kind)) {
          for (const key of new Set([s.name, lastSegment(s.name)])) push(this.#types, key, id);
        } else if ((s.kind === 'function' || s.kind === 'variable') && !s.name.includes('.')) {
          push(this.#functions, s.name, id);
        }
      }
    }
  }

  /** Symbol ID of the type called `name`, if unambiguous. */
  type(name: string): string | undefined {
    const found = this.#types.get(bareType(name));
    return found?.length === 1 ? found[0] : undefined;
  }

  addImplementation(base: string, derived: string): void {
    const list = this.#implementations.get(base) ?? [];
    if (!list.includes(derived)) list.push(derived);
    this.#implementations.set(base, list);
  }

  resolveCall(scope: NamedScope, call: ExtractedCall): string[] {
    const path = scope.file.path;
    const owner = call.caller.includes('.') ? call.caller.slice(0, call.caller.lastIndexOf('.')) : call.caller;
    const local = (name: string) => (scope.symbols.has(name) ? symbolId(path, name) : undefined);

    if (call.object === undefined) {
      const found =
        local(`${owner}.${call.callee}`) ??
        local(call.callee) ??
        (this.language === 'go' ? this.#inFiles(this.#dirs.get(posix.dirname(path)) ?? [], call.callee) : undefined) ??
        this.type(call.callee) ??
        this.#uniqueFunction(call.callee);
      return found ? [found] : [];
    }
    if (call.object === 'this' || call.object === 'self') {
      const own = local(`${owner}.${call.callee}`);
      if (own) return [own];
      const type = this.type(owner); // Rust impl blocks and partial classes can live in other files
      return type ? this.#members(type, call.callee) : [];
    }
    // A typed receiver (injected service, parameter, local), or a static call `Type.method()`.
    const type = (call.objectType && this.type(call.objectType)) || this.type(call.object);
    if (type) return this.#members(type, call.callee);
    // A package (Go) or module (Rust/PHP namespace-less helpers): `pkg.Func()`, `module::func()`.
    const found = this.#inModule(path, call.object, call.callee);
    return found ? [found] : [];
  }

  /** `type` ID + member → that member, plus the same member on implementations/subclasses. */
  #members(typeId: string, member: string): string[] {
    const out = [this.#member(typeId, member)];
    for (const impl of this.#implementations.get(typeId) ?? []) out.push(this.#member(impl, member));
    return out.filter((t): t is string => t !== undefined);
  }

  #member(typeId: string, member: string): string | undefined {
    const { key: path, symbol } = parseId(typeId);
    const name = `${symbol}.${member}`;
    if (this.#symbols.get(path)?.has(name)) return symbolId(path, name);
    // Go methods and Rust impls may be declared in another file of the same folder.
    for (const sibling of this.#dirs.get(posix.dirname(path)) ?? []) {
      if (this.#symbols.get(sibling)?.has(name)) return symbolId(sibling, name);
    }
    return undefined;
  }

  #inFiles(files: string[], name: string): string | undefined {
    const hits = files.filter((f) => this.#symbols.get(f)?.has(name));
    return hits.length === 1 ? symbolId(hits[0]!, name) : undefined;
  }

  #uniqueFunction(name: string): string | undefined {
    const found = this.#functions.get(name);
    return found?.length === 1 ? found[0] : undefined;
  }

  /** Files of the package/module called `object`: folder name (Go, Rust `mod.rs`) or file stem (Rust). */
  #inModule(fromPath: string, object: string, callee: string): string | undefined {
    const spec = this.#aliases.get(fromPath)?.get(object);
    // Go import paths are split on `/` only (`example.com/users/store` → `store`, minus `/v2` suffixes);
    // Rust module paths on `::`.
    const name = spec
      ? (spec.includes('/') ? spec.split('/').filter((s) => !/^v\d+$/.test(s)).pop()! : lastSegment(spec))
      : object;
    const files: string[] = [];
    for (const [dir, list] of this.#dirs) {
      if (posix.basename(dir) === name) files.push(...list);
      else for (const f of list) if (posix.basename(f).replace(/\.[^.]+$/, '') === name) files.push(f);
    }
    return this.#inFiles(files, callee);
  }
}

function push(map: Map<string, string[]>, key: string, id: string): void {
  const list = map.get(key) ?? [];
  list.push(id);
  map.set(key, list);
}

// ── Imports → external packages ──────────────────────────────────────

/** Lowercase folder names in a language's file paths, used to tell project namespaces from libraries. */
export function projectRoots(paths: Iterable<string>): Set<string> {
  const roots = new Set<string>();
  for (const p of paths) for (const segment of posix.dirname(p).split('/')) roots.add(segment.toLowerCase());
  return roots;
}

/**
 * The external package an import refers to, or undefined for the project's own code:
 * C# `Microsoft.EntityFrameworkCore`, Java `org.springframework.web`, PHP `Illuminate\Support`,
 * Go `net/http` / `github.com/gin-gonic/gin`, Rust `tokio`.
 */
export function externalPackage(language: LanguageId, specifier: string, roots: Set<string>): string | undefined {
  switch (language) {
    case 'csharp': {
      const parts = specifier.split('.');
      return roots.has(parts[0]!.toLowerCase()) ? undefined : parts.slice(0, 2).join('.');
    }
    case 'java': {
      const parts = specifier.split('.');
      if (roots.has(parts[0]!.toLowerCase()) && roots.has((parts[1] ?? '').toLowerCase())) return undefined;
      return parts.slice(0, parts[0] === 'java' || parts[0] === 'javax' ? 2 : 3).join('.');
    }
    case 'php': {
      const parts = specifier.replace(/^\\/, '').split('\\');
      if (parts.length < 2 || roots.has(parts[0]!.toLowerCase())) return undefined;
      return parts.slice(0, 2).join('\\');
    }
    case 'go': {
      const parts = specifier.split('/');
      if (!parts[0]!.includes('.')) return specifier; // standard library: fmt, net/http
      if (roots.has(parts[parts.length - 1]!.toLowerCase()) && parts.length > 3) return undefined; // module-internal package
      return parts.slice(0, 3).join('/');
    }
    case 'rust': {
      const first = specifier.split('::')[0]!;
      if (['crate', 'self', 'super'].includes(first)) return undefined;
      return ['core', 'alloc'].includes(first) ? 'std' : first;
    }
    default:
      return undefined;
  }
}
