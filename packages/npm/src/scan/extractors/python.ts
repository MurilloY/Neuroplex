import type { SymbolKind } from '../../graph/schema.js';
import { lineRange, namedChildren, type SyntaxNode } from '../parser.js';
import {
  emptyExtraction,
  type ExtractedImport,
  type FileExtraction,
  type HttpEndpoint,
  type ImportBinding,
} from '../types.js';

/** The class whose body is being visited; `null` at module level. */
interface Scope {
  name: string;
  exported: boolean;
}

interface Context {
  out: FileExtraction;
  /** Qualified names already reported (first occurrence wins). */
  names: Set<string>;
  /** Node ids of reported definitions, so call walks of a class body skip them. */
  reported: Set<number>;
  callKeys: Set<string>;
  /** Names listed in `__all__`, or null when the module does not define it. */
  all: Set<string> | null;
  /** Module-level router names → path prefix (`router = APIRouter(prefix='/api')`). */
  prefixes: Map<string, string>;
  /** Module-level router names → what its `dependencies=[Depends(f)]` inject into every route. */
  routerDependencies: Map<string, SyntaxNode[]>;
  requestKeys: Set<string>;
}

/** Statements whose blocks may hold definitions (conditional or guarded ones). */
const CONTAINERS = new Set([
  'if_statement',
  'elif_clause',
  'else_clause',
  'try_statement',
  'except_clause',
  'finally_clause',
  'with_statement',
  'block',
]);

const ROUTE_METHODS = new Set(['route', 'get', 'post', 'put', 'patch', 'delete']);
const REQUEST_VERBS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);
/** Modules whose verb functions always take a URL first. */
const HTTP_MODULES = new Set(['requests', 'httpx']);
/** Receivers that look like HTTP clients (`session.get`, `self.client.post`, `http.get`). */
const CLIENT_RECEIVER = /session|client|http/i;
/** Router constructors and their prefix keyword (FastAPI, Flask). */
const ROUTER_PREFIX_KEYWORDS = new Map([
  ['APIRouter', 'prefix'],
  ['Blueprint', 'url_prefix'],
]);
/** FastAPI markers whose argument the framework calls before the function: `Depends(get_db)`. */
const INJECTORS = new Set(['Depends', 'Security']);
const INTERFACE_BASES = new Set(['Protocol', 'ABC']);
const CONSTANT_NAME = /^_*[A-Z][A-Z0-9_]*$/;

/** Extracts symbols, imports, calls and heritage from a Python tree. */
export function extractPython(root: SyntaxNode): FileExtraction {
  const ctx: Context = {
    out: emptyExtraction(),
    names: new Set(),
    reported: new Set(),
    callKeys: new Set(),
    all: readDunderAll(root),
    prefixes: readRouterPrefixes(root),
    routerDependencies: readRouterDependencies(root),
    requestKeys: new Set(),
  };
  visitDefinitions(namedChildren(root), null, ctx);
  collectImports(root, ctx.out.imports);
  return ctx.out;
}

// ---------------------------------------------------------------------------
// Symbols, heritage and calls

function visitDefinitions(nodes: SyntaxNode[], scope: Scope | null, ctx: Context): void {
  for (const node of nodes) {
    if (CONTAINERS.has(node.type)) {
      visitDefinitions(namedChildren(node), scope, ctx);
    } else if (node.type === 'decorated_definition') {
      const def = node.childForFieldName('definition');
      if (def) visitDefinition(def, node, scope, ctx);
    } else if (node.type === 'function_definition' || node.type === 'class_definition') {
      visitDefinition(node, node, scope, ctx);
    } else if (node.type === 'expression_statement' && !scope) {
      visitConstant(node, ctx);
    } else if (node.type === 'type_alias_statement' && !scope) {
      visitTypeAlias(node, ctx);
    }
  }
}

/** `outer` is the `decorated_definition` wrapping `def`, or `def` itself. */
function visitDefinition(def: SyntaxNode, outer: SyntaxNode, scope: Scope | null, ctx: Context): void {
  const name = def.childForFieldName('name')?.text;
  if (!name) return;
  if (def.type === 'function_definition') {
    if (scope && isDunder(name)) return; // its calls are attributed to the class
    const route = routeOf(outer, ctx.prefixes);
    const kind: SymbolKind = route ? 'route' : scope ? 'method' : 'function';
    const symbol = addSymbol(def, outer, name, kind, scope, ctx, route?.http);
    if (!symbol) return;
    if (route) recordRouteDependencies(outer, symbol.name, ctx);
    recordParameterDependencies(def, symbol.name, ctx);
    const body = def.childForFieldName('body');
    if (body) walkCalls(body, symbol.name, ctx);
    return;
  }

  const bases = baseNames(def);
  const isInterface = bases.some((b) => INTERFACE_BASES.has(lastSegment(b)));
  const symbol = addSymbol(def, outer, name, isInterface ? 'interface' : 'class', scope, ctx);
  if (!symbol) return;
  for (const target of bases) {
    ctx.out.heritage.push({ symbol: symbol.name, relation: 'extends', target });
  }
  const body = def.childForFieldName('body');
  if (!body) return;
  visitDefinitions(namedChildren(body), symbol, ctx);
  walkCalls(body, symbol.name, ctx); // class-level code and unreported (dunder) methods
}

/** Literal tables that configure an app (Frappe hooks, Django settings, Celery schedules). */
const CONFIG_VALUES = new Set(['dictionary', 'list', 'tuple', 'set']);
/** `"pkg.module.function"`: three or more dotted identifiers, not a file name. */
const DOTTED_REF = /^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*){2,}$/;
const FILE_LIKE = /\.(?:js|css|scss|py|json|html|svg|png|jpg|md|txt|bundle)$/i;
const MAX_REFS = 400;

/**
 * Module-level `UPPER_CASE = ...` (optionally annotated), and lowercase names bound to a literal
 * dict/list/tuple/set: configuration tables such as `scheduler_events = {...}` or `MIDDLEWARE = [...]`.
 * The dotted strings inside a table (`"app.module.func"`) are how such tables point at code, so
 * each becomes a reference from the table to that function (resolved like an import).
 */
function visitConstant(statement: SyntaxNode, ctx: Context): void {
  const assignment = namedChildren(statement)[0];
  if (assignment?.type !== 'assignment') return;
  const left = assignment.childForFieldName('left');
  if (left?.type !== 'identifier') return;
  const right = assignment.childForFieldName('right');
  const table = right && CONFIG_VALUES.has(right.type) && !isDunder(left.text) ? right : null;
  const injected = right && isAnnotated(right) ? injectedBy(right) : [];
  if (!CONSTANT_NAME.test(left.text) && !table && !injected.length) return;
  const symbol = addSymbol(statement, statement, left.text, 'variable', null, ctx);
  if (symbol) recordAlias(symbol.name, injected, ctx);
  if (symbol && table) referenceDottedStrings(table, symbol.name, ctx);
}

// ---------------------------------------------------------------------------
// Dependency injection (FastAPI)

/** `type SessionDep = Annotated[Session, Depends(get_db)]` (Python 3.12). */
function visitTypeAlias(statement: SyntaxNode, ctx: Context): void {
  const [left, right] = namedChildren(statement).map(unwrapType);
  if (left?.type !== 'identifier' || !right || !isAnnotated(right)) return;
  const injected = injectedBy(right);
  if (!injected.length) return;
  const symbol = addSymbol(statement, statement, left.text, 'variable', null, ctx);
  if (symbol) recordAlias(symbol.name, injected, ctx);
}

/** `SessionDep = Annotated[Session, Depends(get_db)]`: using the alias in a signature runs `get_db`. */
function recordAlias(name: string, injected: SyntaxNode[], ctx: Context): void {
  if (!injected.length) return;
  const symbol = ctx.out.symbols.find((s) => s.name === name);
  if (symbol) symbol.injects = true;
  for (const target of injected) recordTarget(target, name, target.startPosition.row + 1, ctx);
}

/**
 * What a signature injects: `db = Depends(get_db)`, `db: Annotated[Session, Depends(get_db)]`, and
 * annotations that may name an alias of the latter (kept by the assembler only when they do).
 */
function recordParameterDependencies(def: SyntaxNode, caller: string, ctx: Context): void {
  const params = def.childForFieldName('parameters');
  if (!params) return;
  for (const param of namedChildren(params)) {
    const type = param.childForFieldName('type');
    const value = param.childForFieldName('value');
    const line = param.startPosition.row + 1;
    for (const target of [...(type ? injectedBy(type) : []), ...(value ? injectedBy(value, type ?? undefined) : [])]) {
      recordTarget(target, caller, line, ctx);
    }
    if (type) for (const name of typeNames(type)) recordTarget(name, caller, line, ctx, true);
  }
}

/** `@router.get('/', dependencies=[Depends(f)])`, and the same on the router itself. */
function recordRouteDependencies(outer: SyntaxNode, caller: string, ctx: Context): void {
  for (const decorator of namedChildren(outer)) {
    const call = decorator.type === 'decorator' ? namedChildren(decorator)[0] : undefined;
    if (call?.type !== 'call') continue;
    const line = call.startPosition.row + 1;
    const receiver = call.childForFieldName('function')?.childForFieldName('object')?.text ?? '';
    const args = call.childForFieldName('arguments');
    const own = args ? keywordArgument(args, 'dependencies') : undefined;
    for (const target of [...(ctx.routerDependencies.get(receiver) ?? []), ...(own ? injectedBy(own) : [])]) {
      recordTarget(target, caller, line, ctx);
    }
  }
}

/** Module-level `router = APIRouter(dependencies=[Depends(f)])` (or `FastAPI(...)`). */
function readRouterDependencies(root: SyntaxNode): Map<string, SyntaxNode[]> {
  const found = new Map<string, SyntaxNode[]>();
  for (const statement of namedChildren(root)) {
    const assignment = statement.type === 'expression_statement' ? namedChildren(statement)[0] : undefined;
    if (assignment?.type !== 'assignment') continue;
    const left = assignment.childForFieldName('left');
    const right = assignment.childForFieldName('right');
    const args = right?.type === 'call' ? right.childForFieldName('arguments') : null;
    const dependencies = args ? keywordArgument(args, 'dependencies') : undefined;
    const targets = dependencies ? injectedBy(dependencies) : [];
    if (left?.type === 'identifier' && targets.length) found.set(left.text, targets);
  }
  return found;
}

/**
 * Names passed to `Depends(...)`/`Security(...)` under `node`. `Depends(Checker('admin'))` gives
 * `Checker`; `Depends()` gives the annotated type, which is then the dependency.
 */
function injectedBy(node: SyntaxNode, annotated?: SyntaxNode): SyntaxNode[] {
  const type = isAnnotated(node) ? annotatedType(node) : annotated;
  if (node.type !== 'call' || !INJECTORS.has(lastSegment(node.childForFieldName('function')?.text ?? ''))) {
    return namedChildren(node).flatMap((child) => injectedBy(child, type));
  }
  const args = node.childForFieldName('arguments');
  if (!args) return [];
  const positional = namedChildren(args).find((a) => a.type !== 'keyword_argument' && a.type !== 'comment');
  const given = positional ?? keywordArgument(args, 'dependency');
  const target = given?.type === 'call' ? given.childForFieldName('function') : (given ?? (type && unwrapType(type)));
  return target ? [target] : [];
}

/** `Annotated[...]`, which the grammar reads as a subscript in code and as a generic type in annotations. */
function isAnnotated(node: SyntaxNode): boolean {
  const inner = unwrapType(node);
  if (inner.type !== 'subscript' && inner.type !== 'generic_type') return false;
  return lastSegment(namedChildren(inner)[0]?.text ?? '') === 'Annotated';
}

/** `Session` in `Annotated[Session, ...]`. */
function annotatedType(node: SyntaxNode): SyntaxNode | undefined {
  const second = namedChildren(unwrapType(node))[1];
  return second?.type === 'type_parameter' ? namedChildren(second)[0] : second;
}

/** The expression inside a `type` node. */
function unwrapType(node: SyntaxNode): SyntaxNode {
  const inner = node.type === 'type' ? namedChildren(node)[0] : undefined;
  return inner ? unwrapType(inner) : node;
}

/** Names an annotation mentions: `deps.SessionDep | None` → `deps.SessionDep`. */
function typeNames(node: SyntaxNode): SyntaxNode[] {
  if (node.type === 'identifier' || node.type === 'attribute') return [node];
  if (node.type === 'call') return [];
  return namedChildren(node).flatMap(typeNames);
}

function referenceDottedStrings(node: SyntaxNode, caller: string, ctx: Context, seen = new Set<string>()): void {
  if (seen.size >= MAX_REFS) return;
  if (node.type === 'string') {
    const value = stringValue(node);
    if (!value || !DOTTED_REF.test(value) || FILE_LIKE.test(value) || seen.has(value)) return;
    seen.add(value);
    const dot = value.lastIndexOf('.');
    const local = `\0ref:${value}`; // cannot clash with a real name
    const line = node.startPosition.row + 1;
    ctx.out.imports.push({ specifier: value.slice(0, dot), bindings: [{ local, imported: value.slice(dot + 1) }], line, reference: true });
    ctx.out.calls.push({ caller, callee: local, line });
    return;
  }
  for (const child of namedChildren(node)) referenceDottedStrings(child, caller, ctx, seen);
}

/** Reports a symbol unless its qualified name was already seen. Returns its scope for members. */
function addSymbol(
  def: SyntaxNode,
  outer: SyntaxNode,
  name: string,
  kind: SymbolKind,
  scope: Scope | null,
  ctx: Context,
  http?: HttpEndpoint,
): Scope | null {
  const qualified = scope ? `${scope.name}.${name}` : name;
  if (ctx.names.has(qualified)) return null;
  ctx.names.add(qualified);
  ctx.reported.add(def.id);
  const exported = isExported(name, scope, ctx);
  ctx.out.symbols.push({ name: qualified, kind, range: lineRange(outer), exported, ...(http ? { http } : {}) });
  return { name: qualified, exported };
}

function isExported(name: string, scope: Scope | null, ctx: Context): boolean {
  if (scope) return scope.exported && !name.startsWith('_');
  return ctx.all ? ctx.all.has(name) : !name.startsWith('_');
}

const isDunder = (name: string): boolean => name.length > 4 && name.startsWith('__') && name.endsWith('__');

const lastSegment = (dotted: string): string => dotted.slice(dotted.lastIndexOf('.') + 1);

interface Route {
  http?: HttpEndpoint;
}

/**
 * Routes are functions decorated with `@x.route(...)`, `@x.get(...)` and the other
 * HTTP-verb decorators (with an endpoint), or CLI commands (`@app.command()`,
 * `@cli.command`, `@click.command("name")`, without one). Null for other functions.
 */
function routeOf(outer: SyntaxNode, prefixes: Map<string, string>): Route | null {
  if (outer.type !== 'decorated_definition') return null;
  let route: Route | null = null;
  for (const decorator of namedChildren(outer)) {
    if (decorator.type !== 'decorator') continue;
    const expr = namedChildren(decorator)[0];
    const fn = expr?.type === 'call' ? expr.childForFieldName('function') : expr;
    const method = fn?.type === 'attribute' ? fn.childForFieldName('attribute')?.text : undefined;
    if (method === 'command') {
      route ??= {};
    } else if (expr?.type === 'call' && method !== undefined && ROUTE_METHODS.has(method)) {
      const receiver = fn?.childForFieldName('object');
      const prefix = receiver?.type === 'identifier' ? (prefixes.get(receiver.text) ?? '') : '';
      const http = endpointOf(expr, method, prefix);
      return http ? { http } : {};
    }
  }
  return route;
}

/** `@app.route('/p', methods=['POST'])` → POST /p; `@router.get('/p')` → GET <prefix>/p. */
function endpointOf(call: SyntaxNode, method: string, prefix: string): HttpEndpoint | undefined {
  const args = call.childForFieldName('arguments');
  if (!args) return undefined;
  const positional = namedChildren(args).find((a) => a.type !== 'keyword_argument' && a.type !== 'comment');
  const pathNode = positional ?? keywordArgument(args, 'path') ?? keywordArgument(args, 'rule');
  const path = pathNode ? stringValue(pathNode) : null;
  if (path === null) return undefined;

  let verb = method.toUpperCase();
  if (method === 'route') {
    const methods = keywordArgument(args, 'methods');
    const firstMethod = methods ? namedChildren(methods)[0] : undefined;
    verb = (firstMethod ? stringValue(firstMethod) : null)?.toUpperCase() ?? 'GET';
  }
  const joined = `/${prefix}/${path}`.replace(/\/{2,}/g, '/');
  return { method: verb, path: joined.length > 1 && path === '' ? joined.replace(/\/$/, '') : joined };
}

function keywordArgument(args: SyntaxNode, name: string): SyntaxNode | undefined {
  for (const arg of namedChildren(args)) {
    if (arg.type === 'keyword_argument' && arg.childForFieldName('name')?.text === name) {
      return arg.childForFieldName('value') ?? undefined;
    }
  }
  return undefined;
}

/** Module-level `name = APIRouter(prefix='/api')` / `Blueprint(..., url_prefix='/api')`. */
function readRouterPrefixes(root: SyntaxNode): Map<string, string> {
  const prefixes = new Map<string, string>();
  for (const statement of namedChildren(root)) {
    if (statement.type !== 'expression_statement') continue;
    const assignment = namedChildren(statement)[0];
    if (assignment?.type !== 'assignment') continue;
    const left = assignment.childForFieldName('left');
    const right = assignment.childForFieldName('right');
    if (left?.type !== 'identifier' || right?.type !== 'call') continue;
    const fn = right.childForFieldName('function');
    const keyword = fn ? ROUTER_PREFIX_KEYWORDS.get(lastSegment(fn.text)) : undefined;
    const args = right.childForFieldName('arguments');
    const value = keyword && args ? keywordArgument(args, keyword) : undefined;
    const prefix = value ? stringValue(value) : null;
    if (prefix) prefixes.set(left.text, prefix);
  }
  return prefixes;
}

/** Base classes as written, generic subscripts dropped, keyword arguments skipped. */
function baseNames(classDef: SyntaxNode): string[] {
  const args = classDef.childForFieldName('superclasses');
  if (!args) return [];
  const names: string[] = [];
  for (const arg of namedChildren(args)) {
    const base = arg.type === 'subscript' ? arg.childForFieldName('value') : arg;
    if (base && (base.type === 'identifier' || base.type === 'attribute')) names.push(base.text);
  }
  return names;
}

/**
 * Records calls under `node` for `caller`. Reported definitions are skipped (they
 * collect their own calls), and so are decorators, default arguments and bases
 * (except for what `Depends` injects in them).
 */
function walkCalls(node: SyntaxNode, caller: string, ctx: Context): void {
  if (node.type === 'ERROR' || ctx.reported.has(node.id)) return;
  if (node.type === 'decorated_definition') {
    const def = node.childForFieldName('definition');
    if (def) walkCalls(def, caller, ctx);
    return;
  }
  if (node.type === 'function_definition' || node.type === 'class_definition') {
    if (node.type === 'function_definition') recordParameterDependencies(node, caller, ctx);
    const body = node.childForFieldName('body');
    if (body) walkCalls(body, caller, ctx);
    return;
  }
  if (node.type === 'call') {
    recordCall(node, caller, ctx);
    recordRequest(node, caller, ctx);
  }
  for (const child of namedChildren(node)) walkCalls(child, caller, ctx);
}

/**
 * Outgoing HTTP calls: `requests.get(url)`, `httpx.post(url)`, `requests.request('POST', url)`,
 * and `<session|client|http>.get(url)` (also on `self.`) with a URL-like first argument.
 */
function recordRequest(call: SyntaxNode, caller: string, ctx: Context): void {
  const fn = call.childForFieldName('function');
  const args = call.childForFieldName('arguments');
  if (fn?.type !== 'attribute' || args?.type !== 'argument_list') return;
  const verb = fn.childForFieldName('attribute')?.text ?? '';
  const receiver = clientName(fn.childForFieldName('object'));
  if (receiver === undefined) return;
  const isModule = HTTP_MODULES.has(receiver);
  if (!isModule && !CLIENT_RECEIVER.test(receiver)) return;

  const positional = namedChildren(args).filter((a) => a.type !== 'keyword_argument' && a.type !== 'comment');
  let method: string | null;
  let urlNode: SyntaxNode | undefined;
  if (verb === 'request') {
    const methodNode = positional[0] ?? keywordArgument(args, 'method');
    method = methodNode ? stringValue(methodNode) : null;
    urlNode = positional[1] ?? keywordArgument(args, 'url');
  } else if (REQUEST_VERBS.has(verb)) {
    method = verb;
    urlNode = positional[0] ?? keywordArgument(args, 'url');
  } else {
    return;
  }
  const url = urlNode ? urlValue(urlNode) : null;
  if (url === null || method === null || (!isModule && !isUrlLike(url))) return;

  const request = { caller, method: method.toUpperCase(), url, line: call.startPosition.row + 1 };
  const key = `${caller}\0${request.method}\0${url}`;
  if (ctx.requestKeys.has(key)) return;
  ctx.requestKeys.add(key);
  ctx.out.requests.push(request);
}

/** `session` for receivers `session` and `self.session`; undefined otherwise. */
function clientName(receiver: SyntaxNode | null): string | undefined {
  if (receiver?.type === 'identifier') return receiver.text;
  if (receiver?.type !== 'attribute' || receiver.childForFieldName('object')?.text !== 'self') return undefined;
  return receiver.childForFieldName('attribute')?.text;
}

/**
 * URL of a string or f-string (interpolations become `{}`), or of a `+` concatenation
 * starting with a string (`'/a/' + id` → `/a/{}`); null otherwise.
 */
function urlValue(node: SyntaxNode): string | null {
  if (node.type === 'string') {
    return namedChildren(node)
      .filter((c) => c.type !== 'string_start' && c.type !== 'string_end')
      .map((c) => (c.type === 'interpolation' ? '{}' : c.text))
      .join('');
  }
  if (!isConcatenation(node)) return null;
  const parts = concatParts(node);
  if (parts[0]?.type !== 'string') return null;
  return parts.map((p) => (p.type === 'string' ? urlValue(p) : '{}')).join('');
}

function isConcatenation(node: SyntaxNode): boolean {
  return node.type === 'binary_operator' && node.childForFieldName('operator')?.text === '+';
}

function concatParts(node: SyntaxNode): SyntaxNode[] {
  if (!isConcatenation(node)) return [node];
  const left = node.childForFieldName('left');
  const right = node.childForFieldName('right');
  return left && right ? [...concatParts(left), ...concatParts(right)] : [node];
}

/** Starts with `/`, `http(s)://`, or an interpolation followed by `/` (`f"{BASE}/items"`). */
function isUrlLike(url: string): boolean {
  return /^(\/|https?:\/\/|\{\}\/)/.test(url);
}

function recordCall(call: SyntaxNode, caller: string, ctx: Context): void {
  const fn = call.childForFieldName('function');
  if (fn) recordTarget(fn, caller, call.startPosition.row + 1, ctx);
}

/** Records that `caller` runs `fn` (`f` or `obj.f`). `alias`: only if it names a dependency alias. */
function recordTarget(fn: SyntaxNode, caller: string, line: number, ctx: Context, alias = false): void {
  let callee: string | undefined;
  let object: string | undefined;
  if (fn.type === 'identifier') {
    callee = fn.text;
  } else if (fn.type === 'attribute') {
    const receiver = fn.childForFieldName('object');
    if (receiver?.type !== 'identifier') return; // a.b.c(), f().g(), super().m()
    callee = fn.childForFieldName('attribute')?.text;
    object = receiver.text;
  }
  if (!callee || callee === 'super') return;

  const key = `${caller}\0${callee}\0${object ?? ''}${alias ? '\0alias' : ''}`;
  if (ctx.callKeys.has(key)) return;
  ctx.callKeys.add(key);
  ctx.out.calls.push({ caller, callee, ...(object && { object }), ...(alias && { alias }), line });
}

/** String literals of a module-level `__all__ = [...]` (or `+=`), or null if absent. */
function readDunderAll(root: SyntaxNode): Set<string> | null {
  let names: Set<string> | null = null;
  for (const statement of namedChildren(root)) {
    if (statement.type !== 'expression_statement') continue;
    const assignment = namedChildren(statement)[0];
    if (assignment?.type !== 'assignment' && assignment?.type !== 'augmented_assignment') continue;
    if (assignment.childForFieldName('left')?.text !== '__all__') continue;
    const right = assignment.childForFieldName('right');
    if (right?.type !== 'list' && right?.type !== 'tuple') continue;
    names ??= new Set();
    for (const item of namedChildren(right)) {
      const value = stringValue(item);
      if (value !== null) names.add(value);
    }
  }
  return names;
}

/** Content of a plain string literal (no interpolation), else null. */
function stringValue(node: SyntaxNode): string | null {
  if (node.type !== 'string') return null;
  const parts = namedChildren(node).filter((c) => c.type !== 'string_start' && c.type !== 'string_end');
  if (parts.length === 0) return '';
  const [only] = parts;
  return parts.length === 1 && only?.type === 'string_content' ? only.text : null;
}

// ---------------------------------------------------------------------------
// Imports

function collectImports(node: SyntaxNode, imports: ExtractedImport[]): void {
  if (node.type === 'ERROR') return;
  if (node.type === 'import_statement') {
    imports.push(...plainImports(node));
    return;
  }
  if (node.type === 'import_from_statement') {
    const imp = fromImport(node);
    if (imp) imports.push(imp);
    return;
  }
  for (const child of namedChildren(node)) collectImports(child, imports);
}

/** `import a.b, c as d`: one import per name. */
function plainImports(statement: SyntaxNode): ExtractedImport[] {
  const line = statement.startPosition.row + 1;
  const typeOnly = isTypeCheckingOnly(statement);
  const result: ExtractedImport[] = [];
  for (const name of namedChildren(statement)) {
    let specifier: string | undefined;
    let bindings: ImportBinding[] = [];
    if (name.type === 'dotted_name') {
      specifier = name.text;
      // `import os.path` binds `os`, which is not the imported module itself.
      if (!specifier.includes('.')) bindings = [{ local: specifier, imported: '*' }];
    } else if (name.type === 'aliased_import') {
      specifier = name.childForFieldName('name')?.text;
      const alias = name.childForFieldName('alias')?.text;
      if (alias) bindings = [{ local: alias, imported: '*' }];
    }
    if (specifier) result.push(withTypeOnly({ specifier, bindings, line }, typeOnly));
  }
  return result;
}

/** `from x import a, b as c`, `from . import x`, `from x import *`. */
function fromImport(statement: SyntaxNode): ExtractedImport | null {
  const moduleNode = statement.childForFieldName('module_name');
  if (!moduleNode) return null;
  const bindings: ImportBinding[] = [];
  for (const child of namedChildren(statement)) {
    if (child.id === moduleNode.id) continue;
    if (child.type === 'dotted_name') {
      bindings.push({ local: child.text, imported: child.text });
    } else if (child.type === 'aliased_import') {
      const imported = child.childForFieldName('name')?.text;
      const local = child.childForFieldName('alias')?.text;
      if (imported && local) bindings.push({ local, imported });
    } else if (child.type === 'wildcard_import') {
      bindings.push({ local: '*', imported: '*' });
    }
  }
  const specifier = moduleNode.text.replace(/\s+/g, '');
  const line = statement.startPosition.row + 1;
  return withTypeOnly({ specifier, bindings, line }, isTypeCheckingOnly(statement));
}

function withTypeOnly(imp: ExtractedImport, typeOnly: boolean): ExtractedImport {
  return typeOnly ? { ...imp, typeOnly: true } : imp;
}

/** True when the node sits in the body of an `if TYPE_CHECKING:` (or `typing.TYPE_CHECKING`). */
function isTypeCheckingOnly(node: SyntaxNode): boolean {
  let child = node;
  for (let parent = node.parent; parent; child = parent, parent = parent.parent) {
    if (parent.type !== 'if_statement') continue;
    const condition = parent.childForFieldName('condition')?.text ?? '';
    const inBody = parent.childForFieldName('consequence')?.id === child.id;
    if (inBody && lastSegment(condition) === 'TYPE_CHECKING') return true;
  }
  return false;
}
