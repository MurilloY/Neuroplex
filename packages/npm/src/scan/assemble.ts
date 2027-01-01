import { posix } from 'node:path';
import { Graph } from '../graph/graph.js';
import { sha256 } from '../hash.js';
import { fileId, moduleId, packageId, parseId, PROJECT_ID, symbolId } from '../graph/ids.js';
import type { GraphNodeInput } from '../graph/schema.js';
import { mergeDeclarations } from './declarations.js';
import { linkFiles } from './file-links.js';
import { LinkedResolver } from './resolve-linked.js';
import { ImportResolver, type ImportTarget } from './resolve.js';
import { applyRouteMounts } from './route-mounts.js';
import { type CrossFileResolver, externalPackage, jvmPackages, NAMED_LANGUAGES, NamedResolver, projectRoots } from './resolve-named.js';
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

export { sha256 } from '../hash.js';

/** Language label stored on file nodes (`tsx` is still TypeScript). */
const LANGUAGE_LABEL: Record<LanguageId, string> = {
  typescript: 'typescript',
  tsx: 'typescript',
  javascript: 'javascript',
  python: 'python',
  csharp: 'csharp',
  java: 'java',
  go: 'go',
  rust: 'rust',
  php: 'php',
  kotlin: 'kotlin',
  ruby: 'ruby',
  c: 'c',
  cpp: 'cpp',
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
export function assembleGraph(scanned: readonly ScannedFile[], options: AssembleOptions): Graph {
  const links = linkFiles(scanned);
  const files = mergeDeclarations(applyRouteMounts(scanned), links);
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
  const roots = new Map<LanguageId, Set<string>>();
  for (const lang of NAMED_LANGUAGES) {
    roots.set(lang, projectRoots(files.filter((f) => f.language === lang).map((f) => f.path)));
  }
  roots.set('kotlin', jvmPackages(files));
  for (const scope of scopes.values()) {
    const { file } = scope;
    for (const imp of file.extraction.imports) {
      if (NAMED_LANGUAGES.has(file.language)) {
        // C#/Java/PHP namespaces, Go packages and Rust modules don't name files: the project's own
        // code is resolved through type and module references below; libraries become packages.
        // C/C++ includes, Ruby requires and Kotlin imports of a declaration do name a project file.
        const linked = links.get(file.path)?.get(imp.specifier);
        if (linked) {
          linkImport(graph, file.path, { kind: 'file', path: linked }, moduleDeps);
          continue;
        }
        const pkg = externalPackage(file.language, imp.specifier, roots.get(file.language)!);
        if (pkg) linkImport(graph, file.path, { kind: 'package', name: pkg }, moduleDeps);
        continue;
      }
      // A dotted reference from script code (`"app.module.func"`) names Python code on the server.
      const crossLanguage = imp.reference && file.language !== 'python';
      const resolved = resolver.resolve(file.path, crossLanguage ? 'python' : file.language, imp.specifier);
      // A dotted string that names no project file is just text, not a dependency on a package.
      const target = imp.reference && resolved?.kind !== 'file' ? undefined : resolved;
      if (target && !crossLanguage) linkImport(graph, file.path, target, moduleDeps);

      for (const b of imp.bindings) {
        let bindingTarget = target;
        let imported = b.imported;
        // Python `from pkg import submodule`: the name may be a module, not a symbol.
        if (file.language === 'python' && b.imported !== '*' && target) {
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
  const named = new Map<LanguageId, CrossFileResolver>();
  for (const lang of ['csharp', 'java', 'php', 'go', 'rust'] as const) named.set(lang, new NamedResolver(scopes.values(), lang));
  named.set('kotlin', new LinkedResolver(scopes.values(), ['kotlin', 'java'], links));
  named.set('ruby', new LinkedResolver(scopes.values(), ['ruby'], links));
  const cFamily = new LinkedResolver(scopes.values(), ['c', 'cpp'], links);
  named.set('c', cFamily).set('cpp', cFamily);
  /** These languages have no file imports: a reference to code in another file counts as one. */
  const reference = (fromPath: string, toId: string) => {
    const toPath = parseId(toId).key;
    if (toPath !== fromPath) linkImport(graph, fromPath, { kind: 'file', path: toPath }, moduleDeps);
  };

  // Heritage first: it tells which classes implement an interface (or trait).
  for (const scope of scopes.values()) {
    const path = scope.file.path;
    const resolver = named.get(scope.file.language);
    for (const h of scope.file.extraction.heritage) {
      if (!scope.symbols.has(h.symbol)) continue;
      const from = symbolId(path, h.symbol);
      const to = resolver ? resolver.type(h.target, scope, h.symbol) : lookup.resolveDotted(scope, h.target);
      if (!to || to === from) continue;
      graph.addEdge({ from, to, type: h.relation });
      if (resolver) {
        resolver.addImplementation(to, from);
        // Java and Kotlin classes implement each other's interfaces.
        if (scope.file.language === 'java') named.get('kotlin')!.addImplementation(to, from);
        if (scope.file.language === 'kotlin') named.get('java')!.addImplementation(to, from);
        reference(path, to);
      }
    }
  }

  // C++ members defined outside their class (`Status DB::Get() {}`): the class, often in a header, contains them too.
  for (const scope of scopes.values()) {
    if (scope.file.language !== 'cpp') continue;
    for (const name of scope.symbols) {
      const owner = name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : undefined;
      if (!owner || scope.symbols.has(owner)) continue;
      const type = cFamily.type(owner, scope);
      if (type && parseId(type).symbol === owner) graph.addEdge({ from: type, to: symbolId(scope.file.path, name), type: 'contains' });
    }
  }

  const injecting = new Set<string>();
  for (const { file } of scopes.values()) {
    for (const s of file.extraction.symbols) if (s.injects) injecting.add(symbolId(file.path, s.name));
  }

  for (const scope of scopes.values()) {
    const path = scope.file.path;
    for (const call of scope.file.extraction.calls) {
      // `''`: code outside any symbol (framework callbacks), owned by the file.
      const fileLevel = call.caller === '' && call.callee.startsWith('\0ref:');
      if (!fileLevel && !scope.symbols.has(call.caller)) continue;
      const from = fileLevel ? fileId(path) : symbolId(path, call.caller);
      const resolver = named.get(scope.file.language);
      const targets = resolver
        ? resolver.resolveCall(scope, call)
        : [
              // A typed receiver (`const s = new ChamadoService(); s.get()`) resolves through its class.
              (call.objectType && lookup.resolveDotted(scope, `${call.objectType}.${call.callee}`)) ||
                lookup.resolveCall(scope, call.caller, call.callee, call.object),
            ];
      for (const to of targets) {
        // `line` records where the first call happens, so callees can be listed in execution order.
        if (!to || to === from || graph.hasEdge(from, 'calls', to)) continue;
        if (call.alias && !injecting.has(to)) continue;
        graph.addEdge({ from, to, type: 'calls', props: { line: call.line } });
        if (resolver) reference(path, to);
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
  // Paths are aligned at the end. Either side may have extra leading segments:
  // the request can omit a client base URL (`/api`), and a route can be declared
  // without the prefix its router is mounted under (`/api/v1` added in main.py).
  const compared = Math.min(request.length, route.length);
  if (!compared) return -1;
  const reqTail = request.slice(request.length - compared);
  const routeTail = route.slice(route.length - compared);
  if (!reqTail.some((s) => s !== '*') || !routeTail.some((s) => s !== '*')) return -1; // nothing literal to anchor on
  let score = 0;
  for (let i = 0; i < compared; i++) {
    const r = reqTail[i]!;
    const t = routeTail[i]!;
    if (r === t) score += r === '*' ? 1 : 2;
    else if (t === '*') score += 1;
    else return -1;
  }
  const offset = Math.abs(route.length - request.length);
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
