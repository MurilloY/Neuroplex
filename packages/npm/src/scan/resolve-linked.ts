import { posix } from 'node:path';
import { parseId, symbolId } from '../graph/ids.js';
import { type FileLinks, nearest, Reachability } from './file-links.js';
import type { CrossFileResolver, NamedScope } from './resolve-named.js';
import type { ExtractedCall, ExtractedSymbol, LanguageId } from './types.js';

/**
 * Cross-file resolution for Kotlin, Ruby and C/C++. Like `NamedResolver`, names are looked up
 * across the files of the language family, but only where the language could see them:
 *
 * - Kotlin: same package, or imported (Java types count too);
 * - C/C++: declared in the file itself or in a file it includes, directly or not;
 * - Ruby: constants resolve lexically (`A::B::X`, `A::X`, `X`), as autoloading makes every file visible.
 *
 * Inherited members are followed up the hierarchy, and a call on a type also reaches overrides
 * (those in tests only from tests: production code does not call a test double).
 */

const TYPE_KINDS = new Set(['class', 'interface', 'type']);

const TEST_PATH = /(^|[/_-])(\w*[a-z]Test|tests?|specs?|testing)([/_.-]|$)|Tests?\.\w+$/;

interface Declared {
  path: string;
  symbol: ExtractedSymbol;
}

export class LinkedResolver implements CrossFileResolver {
  readonly #languages: ReadonlySet<LanguageId>;
  readonly #scopes = new Map<string, NamedScope>();
  /** Last segment of a type name → types. */
  readonly #types = new Map<string, Declared[]>();
  readonly #functions = new Map<string, Declared[]>();
  /** `Type.member` → declarations; several files can add members to one type. */
  readonly #members = new Map<string, Declared[]>();
  readonly #typeNames = new Map<string, Set<string>>();
  /** Type ID → IDs of its supertypes, and the reverse. */
  readonly #bases = new Map<string, string[]>();
  readonly #derived = new Map<string, string[]>();
  readonly #reach: Reachability;

  constructor(scopes: Iterable<NamedScope>, languages: readonly LanguageId[], links: FileLinks) {
    this.#languages = new Set(languages);
    this.#reach = new Reachability(links);
    for (const scope of scopes) {
      if (!this.#languages.has(scope.file.language)) continue;
      const path = scope.file.path;
      this.#scopes.set(path, scope);
      const typeNames = new Set<string>();
      this.#typeNames.set(path, typeNames);
      for (const symbol of scope.file.extraction.symbols) {
        const entry = { path, symbol };
        if (TYPE_KINDS.has(symbol.kind)) {
          typeNames.add(symbol.name);
          push(this.#types, last(symbol.name), entry);
        } else if (symbol.kind === 'function') push(this.#functions, symbol.name, entry);
        else if (symbol.kind !== 'variable' && symbol.name.includes('.')) push(this.#members, symbol.name, entry);
      }
    }
  }

  addImplementation(base: string, derived: string): void {
    push(this.#bases, derived, base);
    push(this.#derived, base, derived);
  }

  type(name: string, scope: NamedScope, owner = ''): string | undefined {
    const absolute = /^\s*::/.test(name);
    let written = name.replace(/<.*$/s, '').replace(/::/g, '.').replace(/^[\s.]+|[\s.?*&]+$/g, '');
    if (!written || written === 'std' || written.startsWith('std.')) return undefined;
    // `import a.Foo as Bar`: the name in the source is not the declared one.
    for (const imp of scope.file.language === 'kotlin' ? scope.file.extraction.imports : []) {
      const alias = imp.bindings.find((b) => b.local === written && b.imported !== b.local);
      if (alias) written = alias.imported;
    }
    const named = this.#types.get(last(written)) ?? [];
    if (!named.length) return undefined;
    const found =
      scope.file.language === 'ruby'
        ? this.#constant(named, written, scope, absolute ? '' : owner)
        : this.#visibleType(named, written, scope, owner);
    return found && symbolId(found.path, found.symbol.name);
  }

  resolveCall(scope: NamedScope, call: ExtractedCall): string[] {
    const owner = this.#ownerType(scope, call.caller);
    const one = (id: string | undefined): string[] => (id ? [id] : []);

    if (call.object === undefined) {
      // Members of the enclosing types (innermost first), then functions, then constructors.
      for (let name = owner; name; name = parentName(name)) {
        const type = this.type(name, scope);
        const member = type && this.#member(type, call.callee);
        if (member) return [member];
      }
      return one(this.#function(call.callee, scope) ?? this.type(call.callee, scope, owner));
    }

    const own = owner ? this.type(owner, scope) : undefined;
    if (call.object === 'this' || call.object === 'self') {
      const type = call.objectType ? this.type(call.objectType, scope, owner) : own;
      return one((type && this.#member(type, call.callee)) ?? this.#extension(call.callee, scope));
    }
    if (call.object === 'super') return one(own && this.#inherited(own, call.callee));

    if (call.qualified) {
      // `Type::member()` names one implementation; otherwise the scope is a namespace.
      const type = this.type(call.object, scope, owner);
      if (type) return one(this.#member(type, call.callee));
      return /^(::)?std\b/.test(call.object) ? [] : one(this.#function(call.callee, scope));
    }

    const typeName = call.objectType ?? (own && this.#fieldType(own, call.object));
    const type = typeName
      ? this.type(typeName, scope, owner)
      : call.objectType === undefined
        ? this.type(call.object, scope, owner) // static call: `Type.member()`
        : undefined;
    const targets = type ? this.#withOverrides(type, call.callee, scope) : [];
    return targets.length ? targets : one(this.#extension(call.callee, scope));
  }

  // ---- types ----

  /** Name of the type enclosing `caller`: itself, or the part before the member (`DB.Get` → `DB`). */
  #ownerType(scope: NamedScope, caller: string): string {
    if (this.#typeNames.get(scope.file.path)?.has(caller)) return caller;
    return /[ /]/.test(caller) ? '' : parentName(caller); // routes (`GET /v1.0/x`) have no owner
  }

  /** Ruby constant lookup: in each enclosing scope, then among the mixed-in and base types. */
  #constant(named: Declared[], written: string, scope: NamedScope, owner: string): Declared | undefined {
    for (let prefix = owner; ; prefix = parentName(prefix)) {
      const full = prefix ? `${prefix}.${written}` : written;
      const same = named.filter((t) => t.symbol.name === full);
      if (same.length) {
        // A reopened class: the file named after it is its home (`Sinatra::Base` → `base.rb`).
        const home = same.filter((t) => stem(t.path) === underscore(last(full)));
        const pool = home.length ? home : same;
        const path = nearest(scope.file.path, pool.map((t) => t.path));
        return pool.find((t) => t.path === path) ?? pool[0];
      }
      if (!prefix) return undefined;
    }
  }

  #visibleType(named: Declared[], written: string, scope: NamedScope, owner: string): Declared | undefined {
    const visible = named.filter((t) => this.#visible(t, scope, written));
    // A type nested in an enclosing one, then the name itself. Otherwise either side may carry more
    // qualification: a nested type (`Outer.Inner`) or a namespace (`leveldb::DB`).
    const nested: string[] = [];
    for (let prefix = owner; prefix; prefix = parentName(prefix)) nested.push(`${prefix}.${written}`);
    for (const full of [...nested, written]) {
      const exact = visible.filter((t) => t.symbol.name === full);
      if (exact.length) return this.#pick(exact, scope);
    }
    const partial = ({ symbol: { name } }: Declared): boolean => name.endsWith(`.${written}`) || written.endsWith(`.${name}`);
    return this.#pick(visible.filter(partial), scope);
  }

  /** Same file first, then the only candidate, then the closest one. */
  #pick(found: Declared[], scope: NamedScope): Declared | undefined {
    if (found.length <= 1) return found[0];
    const local = found.filter((d) => d.path === scope.file.path);
    if (local.length) return local.length === 1 ? local[0] : undefined;
    const path = nearest(scope.file.path, found.map((d) => d.path));
    return found.find((d) => d.path === path);
  }

  #visible(target: Declared, scope: NamedScope, written: string): boolean {
    const from = scope.file;
    if (target.path === from.path) return true;
    if (from.language === 'ruby') return this.#reach.from(from.path).has(target.path);
    if (from.language !== 'kotlin') {
      const reach = this.#reach.from(from.path);
      return [target.path, ...(target.symbol.declaredIn ?? [])].some((p) => reach.has(p));
    }
    const outer = target.symbol.name.split('.')[0]!;
    const inPackage = (pkg: string): boolean => {
      const file = this.#scopes.get(target.path)!.file;
      if (file.language === 'kotlin') return (file.extraction.namespace ?? '') === pkg;
      return pkg !== '' && `/${posix.dirname(file.path)}`.endsWith(`/${pkg.replaceAll('.', '/')}`);
    };
    if (inPackage(from.extraction.namespace ?? '')) return true;
    if (written.includes('.') && inPackage(written.slice(0, -outer.length - 1))) return true;
    return from.extraction.imports.some(({ specifier, bindings }) => {
      if (bindings[0]?.imported === '*') return inPackage(specifier) || specifier.endsWith(`.${outer}`);
      // `import pkg.Outer`, `import pkg.Outer.Inner`
      const segments = specifier.split('.');
      const at = segments.lastIndexOf(outer);
      return at !== -1 && inPackage(segments.slice(0, at).join('.'));
    });
  }

  #fieldType(typeId: string, field: string, seen = new Set<string>()): string | undefined {
    if (seen.has(typeId)) return undefined;
    seen.add(typeId);
    const { key: path, symbol } = parseId(typeId);
    const own = this.#scopes.get(path)?.file.extraction.fields?.[symbol!]?.[field];
    if (own) return own;
    for (const base of this.#bases.get(typeId) ?? []) {
      const found = this.#fieldType(base, field, seen);
      if (found) return found;
    }
    return undefined;
  }

  // ---- members and functions ----

  /** `Type` + member → the member, inherited if the type does not define it. */
  #member(typeId: string, member: string, seen = new Set<string>()): string | undefined {
    if (seen.has(typeId)) return undefined;
    seen.add(typeId);
    const { key: path, symbol } = parseId(typeId);
    const found = (this.#members.get(`${symbol}.${member}`) ?? []).filter((m) => this.#belongs(m, path));
    const own = found.find((m) => m.path === path) ?? found[0];
    return own ? symbolId(own.path, own.symbol.name) : this.#inherited(typeId, member, seen);
  }

  #inherited(typeId: string, member: string, seen = new Set<string>()): string | undefined {
    // The last mixin or base wins, as in Ruby.
    for (const base of [...(this.#bases.get(typeId) ?? [])].reverse()) {
      const found = this.#member(base, member, seen);
      if (found) return found;
    }
    return undefined;
  }

  /** Ruby reopens classes anywhere; a C++ member definition must see its class; Kotlin types live in one file. */
  #belongs(member: Declared, typePath: string): boolean {
    if (member.path === typePath || this.#languages.has('ruby')) return true;
    if (this.#languages.has('kotlin')) return false;
    return member.symbol.declaredIn?.includes(typePath) || this.#reach.from(member.path).has(typePath);
  }

  #withOverrides(typeId: string, member: string, scope: NamedScope): string[] {
    const fromTest = TEST_PATH.test(scope.file.path);
    const out = new Set<string>();
    const base = this.#member(typeId, member);
    if (base) out.add(base);
    const queue = [...(this.#derived.get(typeId) ?? [])];
    const seen = new Set(queue);
    for (const id of queue) {
      const { key: path, symbol } = parseId(id);
      const own = (this.#members.get(`${symbol}.${member}`) ?? []).find((m) => this.#belongs(m, path));
      if (own && (fromTest || !TEST_PATH.test(own.path))) out.add(symbolId(own.path, own.symbol.name));
      for (const next of this.#derived.get(id) ?? []) if (!seen.has(next)) seen.add(next), queue.push(next);
    }
    return [...out];
  }

  #function(name: string, scope: NamedScope): string | undefined {
    const candidates = (this.#functions.get(name) ?? []).filter(
      (f) => f.path === scope.file.path || (f.symbol.exported && this.#visible(f, scope, name)),
    );
    const found = this.#pick(candidates, scope);
    return found && symbolId(found.path, found.symbol.name);
  }

  /** Kotlin `value.toDto()`: an extension function in scope, whatever the receiver. */
  #extension(name: string, scope: NamedScope): string | undefined {
    if (scope.file.language !== 'kotlin' || !this.#functions.get(name)?.some((f) => f.symbol.extension)) return undefined;
    return this.#function(name, scope);
  }
}

const last = (name: string): string => name.slice(name.lastIndexOf('.') + 1);
const parentName = (name: string): string => (name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : '');
const stem = (path: string): string => posix.basename(path).replace(/\.[^.]+$/, '');
/** `HTTPClient` → `http_client`. */
const underscore = (name: string): string =>
  name.replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2').replace(/([a-z\d])([A-Z])/g, '$1_$2').toLowerCase();

function push<T>(map: Map<string, T[]>, key: string, value: T): void {
  const list = map.get(key);
  if (!list) map.set(key, [value]);
  else if (!list.includes(value)) list.push(value);
}
