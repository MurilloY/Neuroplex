import { createHash } from 'node:crypto';
import { posix } from 'node:path';
import { Graph } from '../graph/graph.js';
import { fileId, moduleId, packageId, PROJECT_ID, symbolId } from '../graph/ids.js';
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
  for (const scope of scopes.values()) {
    const { file } = scope;
    for (const imp of file.extraction.imports) {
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
  for (const [key, count] of moduleDeps) {
    const [from, to] = key.split('\u0000') as [string, string];
    graph.addEdge({ from, to, type: 'depends_on', props: { imports: count } });
  }

  // ── Calls and heritage ───────────────────────────────────────────────
  const lookup = new SymbolLookup(scopes);
  for (const scope of scopes.values()) {
    const path = scope.file.path;
    for (const call of scope.file.extraction.calls) {
      if (!scope.symbols.has(call.caller)) continue;
      const from = symbolId(path, call.caller);
      const to = lookup.resolveCall(scope, call.caller, call.callee, call.object);
      // `line` records where the first call happens, so callees can be listed in execution order.
      if (to && to !== from && !graph.hasEdge(from, 'calls', to)) {
        graph.addEdge({ from, to, type: 'calls', props: { line: call.line } });
      }
    }
    for (const h of scope.file.extraction.heritage) {
      if (!scope.symbols.has(h.symbol)) continue;
      const from = symbolId(path, h.symbol);
      const to = lookup.resolveDotted(scope, h.target);
      if (to && to !== from) graph.addEdge({ from, to, type: h.relation });
    }
  }

  return graph;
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
