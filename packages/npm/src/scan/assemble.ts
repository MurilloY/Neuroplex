import { createHash } from 'node:crypto';
import { posix } from 'node:path';
import { Graph } from '../graph/graph.js';
import { fileId, moduleId, packageId, parseId, PROJECT_ID, symbolId } from '../graph/ids.js';
import type { GraphNodeInput } from '../graph/schema.js';
import { ImportResolver, type ImportTarget } from './resolve.js';
import type { FileExtraction, LanguageId } from './types.js';

/** One parsed source file, ready to be turned into graph nodes. */
export interface ScannedFile {
  path: string;
  language: LanguageId;
  source: string;
  extraction: FileExtraction;
}

export interface AssembleOptions {
  projectName: string;
  /** Recorded in `provenance.structural`, e.g. `scan@a1b2c3d`. */
  provenance: string;
}

export const sha256 = (text: string): string =>
  `sha256:${createHash('sha256').update(text).digest('hex')}`;

/** Language label stored on file nodes (`tsx` is still TypeScript). */
const LANGUAGE_LABEL: Record<LanguageId, string> = {
  typescript: 'typescript',
  tsx: 'typescript',
  javascript: 'javascript',
  python: 'python',
  csharp: 'csharp',
  markdown: 'markdown',
};

interface Binding {
  target: ImportTarget;
  /** Exported name in the target, or `*` for the whole module. */
  imported: string;
}

interface FileScope {
  file: ScannedFile;
  symbols: Set<string>;
  bindings: Map<string, Binding>;
  /** `export … from` targets: `names` maps exported name → original name; undefined for `export *`. */
  reexports: { path: string; names?: Map<string, string> }[];
}

/**
 * Turns parsed files into the structural graph: project → modules → files →
 * symbols, plus imports, packages, module dependencies, calls and heritage.
 */
export function assembleGraph(files: readonly ScannedFile[], options: AssembleOptions): Graph {
  const graph = new Graph();
  const resolver = new ImportResolver(files.map((f) => f.path));
  const scopes = new Map<string, FileScope>();
  const structural = { structural: options.provenance };

  graph.addNode({ id: PROJECT_ID, type: 'project', name: options.projectName, provenance: structural });

  // ── Modules (directories) and files ──────────────────────────────────
  const moduleHashes = new Map<string, string[]>();
  for (const file of files) {
    const hash = sha256(file.source);
    const dir = posix.dirname(file.path);
    const parent = ensureModule(graph, dir, structural);
    for (let d = dir; d !== '.'; d = posix.dirname(d)) {
      const list = moduleHashes.get(d) ?? [];
      list.push(hash);
      moduleHashes.set(d, list);
    }
    graph.addNode({
      id: fileId(file.path),
      type: 'file',
      name: posix.basename(file.path),
      path: file.path,
      language: LANGUAGE_LABEL[file.language],
      hash,
      ...(file.extraction.fileDoc && { doc: file.extraction.fileDoc }),
      provenance: structural,
    });
    graph.addEdge({ from: parent, to: fileId(file.path), type: 'contains' });
  }
  for (const [dir, hashes] of moduleHashes) {
    graph.updateNode(moduleId(dir), { hash: sha256(hashes.sort().join('\n')) });
  }

  // ── Symbols ──────────────────────────────────────────────────────────
  for (const file of files) {
    const lines = file.source.split(/\r?\n/);
    const names = new Set<string>();
    for (const sym of file.extraction.symbols) {
      if (names.has(sym.name)) continue;
      names.add(sym.name);
      const node: GraphNodeInput = {
        id: symbolId(file.path, sym.name),
        type: 'symbol',
        kind: sym.kind,
        name: sym.name,
        path: file.path,
        range: sym.range,
        hash: sha256(lines.slice(sym.range.start - 1, sym.range.end).join('\n')),
        provenance: structural,
      };
      if (sym.exported) node.tags = ['exported'];
      if (sym.doc) node.doc = sym.doc;
      graph.addNode(node);
      // Members hang off their class; top-level symbols off their file.
      const owner = sym.name.includes('.') ? sym.name.slice(0, sym.name.lastIndexOf('.')) : undefined;
      const parent = owner && names.has(owner) ? symbolId(file.path, owner) : fileId(file.path);
      graph.addEdge({ from: parent, to: node.id, type: 'contains' });
    }
    scopes.set(file.path, { file, symbols: names, bindings: new Map(), reexports: [] });
  }

  // ── Imports, packages and module dependencies ────────────────────────
  const moduleDeps = new Map<string, number>();
  const csharpRoots = csharpProjectRoots(files);
  for (const scope of scopes.values()) {
    const { file } = scope;
    for (const imp of file.extraction.imports) {
      if (file.language === 'csharp') {
        // `using Company.App.Services;` names a namespace, not a file: project namespaces are
        // resolved through type references below; others become packages (`Microsoft.EntityFrameworkCore`).
        const pkg = csharpPackage(imp.specifier, csharpRoots);
        if (pkg) linkImport(graph, file.path, { kind: 'package', name: pkg }, moduleDeps);
        continue;
      }
      const target = resolver.resolve(file.path, file.language, imp.specifier);
      if (target) linkImport(graph, file.path, target, moduleDeps);

      for (const b of imp.bindings) {
        let bindingTarget = target;
        let imported = b.imported;
        // Python `from pkg import submodule`: the name may be a module, not a symbol.
        if (file.language === 'python' && b.imported !== '*') {
          const sep = imp.specifier.endsWith('.') ? '' : '.';
          const sub = resolver.resolve(file.path, 'python', `${imp.specifier}${sep}${b.imported}`);
          if (sub?.kind === 'file') {
            bindingTarget = sub;
            imported = '*';
            linkImport(graph, file.path, sub, moduleDeps);
          }
        }
        if (!bindingTarget) continue;
        if (imp.reexport && bindingTarget.kind === 'file') continue; // handled below
        scope.bindings.set(b.local, { target: bindingTarget, imported });
      }

      if (imp.reexport && target?.kind === 'file') {
        scope.reexports.push(
          imp.bindings.length === 0
            ? { path: target.path }
            : { path: target.path, names: new Map(imp.bindings.map((b) => [b.local, b.imported])) },
        );
      }
    }
  }
  // ── Calls and heritage ───────────────────────────────────────────────
  const lookup = new SymbolLookup(scopes);
  const csharp = new CSharpTypes(scopes);
  /** C# has no file imports: a reference to a type in another file counts as one. */
  const reference = (fromPath: string, toId: string) => {
    const toPath = parseId(toId).key;
    if (toPath !== fromPath) linkImport(graph, fromPath, { kind: 'file', path: toPath }, moduleDeps);
  };

  // Heritage first: C# needs it to find the classes implementing an interface.
  for (const scope of scopes.values()) {
    const path = scope.file.path;
    for (const h of scope.file.extraction.heritage) {
      if (!scope.symbols.has(h.symbol)) continue;
      const from = symbolId(path, h.symbol);
      const to = scope.file.language === 'csharp' ? csharp.type(h.target) : lookup.resolveDotted(scope, h.target);
      if (!to || to === from) continue;
      graph.addEdge({ from, to, type: h.relation });
      if (scope.file.language === 'csharp') {
        csharp.addImplementation(to, from);
        reference(path, to);
      }
    }
  }

  for (const scope of scopes.values()) {
    const path = scope.file.path;
    for (const call of scope.file.extraction.calls) {
      if (!scope.symbols.has(call.caller)) continue;
      const from = symbolId(path, call.caller);
      const targets =
        scope.file.language === 'csharp'
          ? csharp.resolveCall(scope, call)
          : [
              // A typed receiver (`const s = new ChamadoService(); s.get()`) resolves through its class.
              (call.objectType && lookup.resolveDotted(scope, `${call.objectType}.${call.callee}`)) ||
                lookup.resolveCall(scope, call.caller, call.callee, call.object),
            ];
      for (const to of targets) {
        // `line` records where the first call happens, so callees can be listed in execution order.
        if (!to || to === from || graph.hasEdge(from, 'calls', to)) continue;
        graph.addEdge({ from, to, type: 'calls', props: { line: call.line } });
        if (scope.file.language === 'csharp') reference(path, to);
      }
    }
  }

  // ── HTTP: client requests → the routes that serve them (across repositories) ──
  const httpDeps = linkHttp(graph, scopes);

  // ── Module dependencies (imports, C# type references and HTTP calls) ──
  const deps = new Map<string, Record<string, number>>();
  for (const [key, count] of moduleDeps) deps.set(key, { imports: count });
  for (const [key, count] of httpDeps) deps.set(key, { ...deps.get(key), requests: count });
  for (const [key, props] of deps) {
    const [from, to] = key.split('\u0000') as [string, string];
    graph.addEdge({ from, to, type: 'depends_on', props });
  }

  return graph;
}

// ── C# ───────────────────────────────────────────────────────────────

/** Top-level folders and project names in C# paths, used to tell project namespaces from packages. */
function csharpProjectRoots(files: readonly ScannedFile[]): Set<string> {
  const roots = new Set<string>();
  for (const f of files) {
    if (f.language !== 'csharp') continue;
    for (const segment of posix.dirname(f.path).split('/')) roots.add(segment.toLowerCase());
  }
  return roots;
}

/** `Microsoft.EntityFrameworkCore.Query` → `Microsoft.EntityFrameworkCore`; project namespaces → undefined. */
function csharpPackage(namespace: string, projectRoots: Set<string>): string | undefined {
  const parts = namespace.split('.');
  if (projectRoots.has(parts[0]!.toLowerCase())) return undefined;
  return parts.slice(0, 2).join('.');
}

/**
 * C# resolves names through namespaces rather than file imports, so types are
 * looked up by name across all C# files (ambiguous names are skipped), and calls
 * on dependency-injected fields use their declared type (`objectType`). Calls to
 * an interface method also reach the implementing classes' methods.
 */
class CSharpTypes {
  /** Type name (and `Outer.Inner`) → symbol IDs declaring it. */
  readonly #types = new Map<string, string[]>();
  /** Interface/base type ID → implementing/derived class IDs. */
  readonly #implementations = new Map<string, string[]>();
  readonly #symbols = new Map<string, Set<string>>();

  constructor(scopes: Map<string, FileScope>) {
    for (const scope of scopes.values()) {
      if (scope.file.language !== 'csharp') continue;
      this.#symbols.set(scope.file.path, scope.symbols);
      for (const s of scope.file.extraction.symbols) {
        if (!['class', 'interface', 'type'].includes(s.kind)) continue;
        const id = symbolId(scope.file.path, s.name);
        for (const key of new Set([s.name, s.name.slice(s.name.lastIndexOf('.') + 1)])) {
          const list = this.#types.get(key) ?? [];
          list.push(id);
          this.#types.set(key, list);
        }
      }
    }
  }

  /** Symbol ID of the type called `name` (generics and namespaces dropped), if unambiguous. */
  type(name: string): string | undefined {
    const clean = name.replace(/<.*$/, '').replace(/\?$/, '');
    const short = clean.slice(clean.lastIndexOf('.') + 1);
    const found = this.#types.get(clean) ?? this.#types.get(short);
    return found?.length === 1 ? found[0] : undefined;
  }

  addImplementation(base: string, derived: string): void {
    const list = this.#implementations.get(base) ?? [];
    if (!list.includes(derived)) list.push(derived);
    this.#implementations.set(base, list);
  }

  resolveCall(scope: FileScope, call: FileExtraction['calls'][number]): string[] {
    const path = scope.file.path;
    const owner = call.caller.includes('.') ? call.caller.slice(0, call.caller.lastIndexOf('.')) : call.caller;

    if (call.object === undefined) {
      // A method of the same class, else a constructor (`new Foo()` reports `Foo`).
      if (scope.symbols.has(`${owner}.${call.callee}`)) return [symbolId(path, `${owner}.${call.callee}`)];
      const type = this.type(call.callee);
      return type ? [type] : [];
    }
    if (call.object === 'this') {
      return scope.symbols.has(`${owner}.${call.callee}`) ? [symbolId(path, `${owner}.${call.callee}`)] : [];
    }
    // A typed receiver (injected service, parameter, local), or a static call `Type.Method()`.
    const type = (call.objectType && this.type(call.objectType)) || this.type(call.object);
    if (!type) return [];
    const targets = [this.#member(type, call.callee)];
    for (const impl of this.#implementations.get(type) ?? []) targets.push(this.#member(impl, call.callee));
    return targets.filter((t): t is string => t !== undefined);
  }

  #member(typeId: string, member: string): string | undefined {
    const { key: path, symbol } = parseId(typeId);
    const name = `${symbol}.${member}`;
    return this.#symbols.get(path)?.has(name) ? symbolId(path, name) : undefined;
  }
}

// ── HTTP ─────────────────────────────────────────────────────────────

interface Endpoint {
  id: string;
  method: string;
  segments: string[];
}

/** Path segments with parameters as `*`: `/api/chamados/{id:int}` → `['api', 'chamados', '*']`. */
export function routeSegments(path: string): string[] {
  return path
    .split('?')[0]!
    .split('/')
    .filter(Boolean)
    .map((s) => (/^\{.*\}$|^:|^<.*>$|^\*/.test(s) ? '*' : s.toLowerCase()));
}

/**
 * Request URL → path segments: drops scheme/host and leading base-URL placeholders
 * (`{}/users` from `${API_URL}/users`) and the query string; an interpolated
 * segment becomes `*`, and a trailing interpolation glued to text (`chamados{}`, a
 * query builder) is dropped.
 */
export function requestSegments(url: string): string[] {
  let path = url.split('?')[0]!.split('#')[0]!.replace(/^[a-z]+:\/\/[^/]*/i, '');
  path = path.replace(/^(\{\})+/, '');
  return path
    .split('/')
    .filter(Boolean)
    .map((s) => (s === '{}' ? '*' : s.replace(/\{\}$/, '').toLowerCase()))
    .filter((s) => s !== '');
}

/**
 * How well a request matches a route (higher is better), or -1. The request may
 * omit a prefix of the route (a client base URL such as `/api`). A request
 * placeholder matches only a route parameter; a route parameter matches anything.
 */
export function matchScore(request: string[], route: string[]): number {
  if (!request.some((s) => s !== '*') || request.length > route.length) return -1;
  const offset = route.length - request.length;
  let score = 0;
  for (let i = 0; i < request.length; i++) {
    const r = request[i]!;
    const t = route[offset + i]!;
    if (r === t) score += r === '*' ? 1 : 2;
    else if (t === '*') score += 1;
    else return -1;
  }
  return score * 10 - offset; // prefer full-length matches
}

function linkHttp(graph: Graph, scopes: Map<string, FileScope>): Map<string, number> {
  const endpoints: Endpoint[] = [];
  for (const scope of scopes.values()) {
    for (const s of scope.file.extraction.symbols) {
      if (s.http && scope.symbols.has(s.name)) {
        endpoints.push({ id: symbolId(scope.file.path, s.name), method: s.http.method.toUpperCase(), segments: routeSegments(s.http.path) });
      }
    }
  }
  const deps = new Map<string, number>();
  if (!endpoints.length) return deps;

  for (const scope of scopes.values()) {
    for (const req of scope.file.extraction.requests ?? []) {
      if (!scope.symbols.has(req.caller)) continue;
      const segments = requestSegments(req.url);
      const method = req.method.toUpperCase();
      let best = -1;
      let matches: Endpoint[] = [];
      for (const e of endpoints) {
        if (e.method !== method && e.method !== 'ANY') continue;
        const score = matchScore(segments, e.segments);
        if (score > best) [best, matches] = [score, [e]];
        else if (score === best && score >= 0) matches.push(e);
      }
      if (best < 0 || matches.length > 3) continue; // no match, or too ambiguous to be useful
      const from = symbolId(scope.file.path, req.caller);
      for (const e of matches) {
        if (e.id === from || graph.hasEdge(from, 'requests', e.id)) continue;
        graph.addEdge({ from, to: e.id, type: 'requests', props: { method, url: `/${segments.join('/')}`, line: req.line } });
        const fromDir = posix.dirname(scope.file.path);
        const toDir = posix.dirname(parseId(e.id).key);
        if (fromDir !== '.' && toDir !== '.' && fromDir !== toDir) {
          const key = `${moduleId(fromDir)}\u0000${moduleId(toDir)}`;
          deps.set(key, (deps.get(key) ?? 0) + 1);
        }
      }
    }
  }
  return deps;
}

function ensureModule(graph: Graph, dir: string, provenance: { structural: string }): string {
  if (dir === '.') return PROJECT_ID;
  const id = moduleId(dir);
  if (graph.hasNode(id)) return id;
  const parent = ensureModule(graph, posix.dirname(dir), provenance);
  graph.addNode({ id, type: 'module', name: posix.basename(dir), path: dir, provenance });
  graph.addEdge({ from: parent, to: id, type: 'contains' });
  return id;
}

function linkImport(
  graph: Graph,
  fromPath: string,
  target: ImportTarget,
  moduleDeps: Map<string, number>,
): void {
  const from = fileId(fromPath);
  if (target.kind === 'package') {
    const id = packageId(target.name);
    if (!graph.hasNode(id)) graph.addNode({ id, type: 'package', name: target.name });
    graph.addEdge({ from, to: id, type: 'imports' });
    return;
  }
  const to = fileId(target.path);
  if (to === from || graph.hasEdge(from, 'imports', to)) return;
  graph.addEdge({ from, to, type: 'imports' });

  const fromDir = posix.dirname(fromPath);
  const toDir = posix.dirname(target.path);
  if (fromDir !== '.' && toDir !== '.' && fromDir !== toDir) {
    const key = `${moduleId(fromDir)}\u0000${moduleId(toDir)}`;
    moduleDeps.set(key, (moduleDeps.get(key) ?? 0) + 1);
  }
}

/** Resolves names used in a file to symbol IDs, following imports and re-exports. */
class SymbolLookup {
  constructor(private readonly scopes: Map<string, FileScope>) {}

  /** A call `object.callee()` (or `callee()`) made from `caller`. */
  resolveCall(scope: FileScope, caller: string, callee: string, object?: string): string | undefined {
    if (object === undefined) return this.resolveName(scope, callee);
    if (object === 'this' || object === 'self' || object === 'cls') {
      const owner = caller.includes('.') ? caller.slice(0, caller.lastIndexOf('.')) : '';
      const name = owner ? `${owner}.${callee}` : '';
      return name && scope.symbols.has(name) ? symbolId(scope.file.path, name) : undefined;
    }
    return this.resolveDotted(scope, `${object}.${callee}`);
  }

  /** `name` or `ns.name` / `Class.member` as written in `scope`. */
  resolveDotted(scope: FileScope, dotted: string): string | undefined {
    const dot = dotted.indexOf('.');
    if (dot === -1) return this.resolveName(scope, dotted);
    const head = dotted.slice(0, dot);
    const rest = dotted.slice(dot + 1);

    // Static member of a local class: `Foo.create()`.
    if (scope.symbols.has(dotted)) return symbolId(scope.file.path, dotted);

    const binding = scope.bindings.get(head);
    if (binding?.target.kind === 'file') {
      // Namespace import: `ns.fn()`.
      if (binding.imported === '*') return this.resolveExport(binding.target.path, rest);
      // Imported class: `Foo.create()`.
      const cls = this.resolveExport(binding.target.path, binding.imported);
      if (cls) return this.member(cls, rest);
    }
    return undefined;
  }

  resolveName(scope: FileScope, name: string): string | undefined {
    if (scope.symbols.has(name)) return symbolId(scope.file.path, name);
    const binding = scope.bindings.get(name);
    if (binding?.target.kind !== 'file' || binding.imported === '*') return undefined;
    return this.resolveExport(binding.target.path, binding.imported);
  }

  /** Symbol exported as `name` by `path`, following `export … from` chains. */
  resolveExport(path: string, name: string, seen = new Set<string>()): string | undefined {
    const key = `${path}\u0000${name}`;
    if (seen.has(key)) return undefined;
    seen.add(key);
    const scope = this.scopes.get(path);
    if (!scope) return undefined;
    if (scope.symbols.has(name)) return symbolId(path, name);

    // `from .x import y` in an `__init__.py`, or `import { y } from './x'; export { y }`.
    const binding = scope.bindings.get(name);
    if (binding?.target.kind === 'file' && binding.imported !== '*') {
      const found = this.resolveExport(binding.target.path, binding.imported, seen);
      if (found) return found;
    }
    for (const re of scope.reexports) {
      const original = re.names ? re.names.get(name) : name;
      if (original === undefined) continue;
      const found = this.resolveExport(re.path, original, seen);
      if (found) return found;
    }
    return undefined;
  }

  /** `symbol:path#Class` + `method` → `symbol:path#Class.method` if it exists. */
  private member(classId: string, member: string): string | undefined {
    const hash = classId.indexOf('#');
    const path = classId.slice('symbol:'.length, hash);
    const name = `${classId.slice(hash + 1)}.${member}`;
    return this.scopes.get(path)?.symbols.has(name) ? symbolId(path, name) : undefined;
  }
}
