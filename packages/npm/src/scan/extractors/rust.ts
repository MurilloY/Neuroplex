import type { SymbolKind } from '../../graph/schema.js';
import { lineRange, namedChildren, type SyntaxNode } from '../parser.js';
import {
  emptyExtraction,
  type ExtractedImport,
  type FileExtraction,
  type HttpEndpoint,
  type LineRange,
} from '../types.js';

interface Context {
  out: FileExtraction;
  /** Qualified names already reported (first occurrence wins). */
  names: Set<string>;
  callKeys: Set<string>;
  requestKeys: Set<string>;
  heritageKeys: Set<string>;
  /** Handler function name → path prefix from actix `web::scope("/p").service(handler)`. */
  scopes: Map<string, string>;
}

/** What a call walk knows about the enclosing function. */
interface CallScope {
  caller: string;
  /** Variable name → declared or inferred type. */
  vars: Map<string, string>;
  /** Type of `self` / `Self` (inside `impl T` or `trait T`). */
  selfType: string | undefined;
}

const ROUTE_VERBS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);
const REQUEST_VERBS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head']);
/** Axum / actix method routers: `get(h)`, `web::post().to(h)`, `any(h)`. */
const ROUTER_VERBS = new Set([...ROUTE_VERBS, 'any']);
/** Smart pointers and containers whose inner type is the interesting one. */
const WRAPPERS = new Set(['Arc', 'Rc', 'Box', 'Mutex', 'RwLock', 'RefCell', 'Cell', 'Weak', 'Option', 'Pin', 'Cow']);
const LITERALS = new Set([
  'integer_literal',
  'float_literal',
  'string_literal',
  'raw_string_literal',
  'char_literal',
  'boolean_literal',
  'negative_literal',
]);
const COMMENTS = new Set(['line_comment', 'block_comment']);
const TYPE_KINDS: Record<string, SymbolKind> = {
  struct_item: 'class',
  union_item: 'class',
  enum_item: 'type',
  type_item: 'type',
  trait_item: 'interface',
};
/** Associated functions that build a value of their type (`let x = T::new()`). */
const CONSTRUCTOR = /^(new|default|with_\w+|from\w*|builder)$/;
const PATH_KEYWORDS = new Set(['self', 'super', 'crate']);

/** Extracts symbols, imports, calls, heritage, HTTP routes and requests from a Rust tree. */
export function extractRust(root: SyntaxNode): FileExtraction {
  const ctx: Context = {
    out: emptyExtraction(),
    names: new Set(),
    callKeys: new Set(),
    requestKeys: new Set(),
    heritageKeys: new Set(),
    scopes: new Map(),
  };
  collectScopes(root, ctx.scopes);
  visitItems(namedChildren(root), '', ctx);
  collectImports(root, ctx.out.imports);
  return ctx.out;
}

// ---------------------------------------------------------------------------
// Items

/** Visits the items of a file or inline module; `prefix` is `''` or `module.`. */
function visitItems(nodes: SyntaxNode[], prefix: string, ctx: Context): void {
  const typeExports = new Map<string, boolean>();
  for (const node of nodes) {
    const name = node.childForFieldName('name')?.text;
    if (name && TYPE_KINDS[node.type]) typeExports.set(name, isPub(node));
  }

  let attrs: SyntaxNode[] = [];
  for (const node of nodes) {
    if (node.type === 'attribute_item') {
      attrs.push(node);
      continue;
    }
    if (COMMENTS.has(node.type)) continue;
    const range = rangeWithAttrs(node, attrs);
    const itemAttrs = attrs;
    attrs = [];
    if (node.type === 'ERROR') continue;
    visitItem(node, itemAttrs, range, prefix, typeExports, ctx);
  }
}

function visitItem(
  node: SyntaxNode,
  attrs: SyntaxNode[],
  range: LineRange,
  prefix: string,
  typeExports: Map<string, boolean>,
  ctx: Context,
): void {
  const name = node.childForFieldName('name')?.text;
  const typeKind = TYPE_KINDS[node.type];
  if (node.type === 'function_item' && name) {
    const http = routeOf(attrs, name, ctx.scopes);
    const qualified = addSymbol(`${prefix}${name}`, http ? 'route' : 'function', range, isPub(node), ctx, http);
    walkFunction(node, qualified, undefined, ctx);
  } else if (typeKind && name) {
    addSymbol(`${prefix}${name}`, typeKind, range, isPub(node), ctx);
    if (node.type === 'trait_item') visitTrait(node, `${prefix}${name}`, isPub(node), ctx);
  } else if (node.type === 'impl_item') {
    visitImpl(node, prefix, typeExports, ctx);
  } else if ((node.type === 'const_item' || node.type === 'static_item') && name) {
    const value = node.childForFieldName('value');
    if (!value || !LITERALS.has(value.type)) return;
    const text = value.text.length > 120 ? `${value.text.slice(0, 117)}...` : value.text;
    const qualified = `${prefix}${name}`;
    if (ctx.names.has(qualified)) return;
    ctx.names.add(qualified);
    ctx.out.symbols.push({ name: qualified, kind: 'variable', range, exported: isPub(node), doc: `= ${text}` });
  } else if (node.type === 'mod_item' && name) {
    const body = node.childForFieldName('body');
    if (body) visitItems(namedChildren(body), `${prefix}${name}.`, ctx);
  }
}

/** `trait A: B + C { fn x(&self); fn y() {} }`. */
function visitTrait(node: SyntaxNode, trait: string, exported: boolean, ctx: Context): void {
  const bounds = node.childForFieldName('bounds');
  for (const bound of bounds ? namedChildren(bounds) : []) {
    const target = typeName(bound);
    if (target) addHeritage(trait, 'extends', target, ctx);
  }
  const body = node.childForFieldName('body');
  if (!body) return;
  forEachMember(body, (member, range) => {
    const name = member.childForFieldName('name')?.text;
    if (!name || (member.type !== 'function_item' && member.type !== 'function_signature_item')) return;
    const qualified = addSymbol(`${trait}.${name}`, 'method', range, exported, ctx);
    if (member.type === 'function_item') walkFunction(member, qualified, lastSegment(trait), ctx);
  });
}

/** `impl Type { .. }` and `impl Trait for Type { .. }`. */
function visitImpl(node: SyntaxNode, prefix: string, typeExports: Map<string, boolean>, ctx: Context): void {
  const typeNode = node.childForFieldName('type');
  const type = typeNode ? baseTypeName(typeNode) : undefined;
  if (!type) return;
  const owner = `${prefix}${type}`;
  const traitNode = node.childForFieldName('trait');
  const trait = traitNode ? typeName(traitNode) : undefined;
  if (trait) addHeritage(owner, 'implements', trait, ctx);
  const typeExported = typeExports.get(type) ?? true;
  const body = node.childForFieldName('body');
  if (!body) return;
  forEachMember(body, (member, range) => {
    const name = member.childForFieldName('name')?.text;
    if (member.type !== 'function_item' || !name) return;
    const exported = trait ? typeExported : isPub(member);
    const qualified = addSymbol(`${owner}.${name}`, 'method', range, exported, ctx);
    walkFunction(member, qualified, type, ctx);
  });
}

/** Calls `fn` for each member of a declaration list, with its range including attributes. */
function forEachMember(body: SyntaxNode, fn: (member: SyntaxNode, range: LineRange) => void): void {
  let attrs: SyntaxNode[] = [];
  for (const member of namedChildren(body)) {
    if (member.type === 'attribute_item') {
      attrs.push(member);
      continue;
    }
    if (COMMENTS.has(member.type)) continue;
    const range = rangeWithAttrs(member, attrs);
    attrs = [];
    if (member.type !== 'ERROR') fn(member, range);
  }
}

/**
 * Reports a symbol and returns its qualified name. A repeated name (e.g. `fmt` from two
 * trait impls) keeps the first symbol, and the later body's calls are attributed to it.
 */
function addSymbol(
  name: string,
  kind: SymbolKind,
  range: LineRange,
  exported: boolean,
  ctx: Context,
  http?: HttpEndpoint,
): string {
  if (ctx.names.has(name)) return name;
  ctx.names.add(name);
  ctx.out.symbols.push({ name, kind, range, exported, ...(http ? { http } : {}) });
  return name;
}

function addHeritage(symbol: string, relation: 'extends' | 'implements', target: string, ctx: Context): void {
  const key = `${symbol}\0${relation}\0${target}`;
  if (ctx.heritageKeys.has(key)) return;
  ctx.heritageKeys.add(key);
  ctx.out.heritage.push({ symbol, relation, target });
}

const isPub = (node: SyntaxNode): boolean => namedChildren(node).some((c) => c.type === 'visibility_modifier');

function rangeWithAttrs(node: SyntaxNode, attrs: SyntaxNode[]): LineRange {
  const range = lineRange(node);
  const first = attrs[0];
  return first ? { start: first.startPosition.row + 1, end: range.end } : range;
}

const lastSegment = (path: string): string => path.slice(path.lastIndexOf('.') + 1);

/** Type name as written, generics dropped, `::` as `.`: `fmt::Display<T>` → `fmt.Display`. */
function typeName(node: SyntaxNode): string | undefined {
  if (node.type === 'generic_type') {
    const inner = node.childForFieldName('type');
    return inner ? typeName(inner) : undefined;
  }
  if (node.type === 'type_identifier' || node.type === 'identifier') return node.text;
  if (node.type === 'scoped_type_identifier' || node.type === 'scoped_identifier') {
    return node.text.replace(/\s+/g, '').replace(/::/g, '.').replace(/^\./, '');
  }
  return undefined;
}

/** Last segment of a type, generics and path dropped: `crate::m::S<T>` → `S`. */
function baseTypeName(node: SyntaxNode): string | undefined {
  const name = typeName(node);
  return name ? lastSegment(name) : undefined;
}

/**
 * The user type behind references and wrappers: `&mut T`, `Arc<Mutex<T>>`, `Box<dyn T>` → `T`.
 * Primitives give undefined; `Self` gives `selfType`.
 */
function innerType(node: SyntaxNode | null, selfType: string | undefined): string | undefined {
  if (!node) return undefined;
  switch (node.type) {
    case 'reference_type':
    case 'pointer_type':
      return innerType(node.childForFieldName('type'), selfType);
    case 'dynamic_type':
    case 'abstract_type':
      return innerType(node.childForFieldName('trait'), selfType);
    case 'generic_type': {
      const base = baseTypeName(node);
      const typeArgs = node.childForFieldName('type_arguments');
      const firstArg = (typeArgs ? namedChildren(typeArgs) : []).find((c) => c.type !== 'lifetime' && !COMMENTS.has(c.type));
      if (base && WRAPPERS.has(base) && firstArg) return innerType(firstArg, selfType);
      return base;
    }
    case 'type_identifier':
    case 'scoped_type_identifier': {
      const base = baseTypeName(node);
      return base === 'Self' ? selfType : base;
    }
    default:
      return undefined;
  }
}

// ---------------------------------------------------------------------------
// HTTP routes declared with attributes (actix-web, Rocket)

/** `#[get("/p")]`, `#[route("/p", method = "POST")]` → endpoint; null otherwise. */
function routeOf(attrs: SyntaxNode[], fnName: string, scopes: Map<string, string>): HttpEndpoint | undefined {
  for (const item of attrs) {
    const attr = namedChildren(item).find((c) => c.type === 'attribute');
    const head = attr ? namedChildren(attr)[0] : undefined;
    const name = head ? lastSegment(typeName(head) ?? '') : '';
    const args = attr?.childForFieldName('arguments');
    if (!args || (name !== 'route' && !ROUTE_VERBS.has(name))) continue;
    const tokens = namedChildren(args);
    const pathNode = tokens.find((t) => t.type === 'string_literal');
    const path = pathNode ? stringContent(pathNode) : undefined;
    if (path === undefined) continue;
    let method = name.toUpperCase();
    if (name === 'route') {
      const at = tokens.findIndex((t, i) => t.text === 'method' && tokens[i + 1]?.type === 'string_literal');
      const methodNode = at >= 0 ? tokens[at + 1] : undefined;
      method = methodNode ? (stringContent(methodNode) ?? 'ANY').toUpperCase() : 'ANY';
    }
    return { method, path: joinPath(scopes.get(fnName) ?? '', path) };
  }
  return undefined;
}

function joinPath(prefix: string, path: string): string {
  const joined = `/${prefix}/${path}`.replace(/\/{2,}/g, '/');
  return joined.length > 1 && path === '' ? joined.replace(/\/$/, '') : joined;
}

/**
 * actix `web::scope("/api").service(handler)` (scopes may nest through `.service(web::scope(..))`):
 * records handler name → full scope prefix.
 */
function collectScopes(node: SyntaxNode, scopes: Map<string, string>): void {
  if (node.type === 'ERROR') return;
  if (node.type === 'call_expression' && node.parent?.type !== 'field_expression') {
    const links = chainLinks(node);
    const root = links[0];
    if (root?.name === 'scope') {
      const pathArg = root.args[0];
      const path = pathArg ? stringContent(pathArg) : undefined;
      if (path !== undefined) registerScope(links, path, scopes);
    }
  }
  for (const child of namedChildren(node)) collectScopes(child, scopes);
}

function registerScope(links: ChainLink[], prefix: string, scopes: Map<string, string>): void {
  for (const link of links) {
    if (link.name !== 'service') continue;
    for (const arg of link.args) {
      if (arg.type === 'identifier' || arg.type === 'scoped_identifier') {
        const handler = lastSegment(typeName(arg) ?? '');
        if (handler && !scopes.has(handler)) scopes.set(handler, prefix);
      } else if (arg.type === 'call_expression') {
        const inner = chainLinks(arg);
        const innerPath = inner[0]?.name === 'scope' && inner[0].args[0] ? stringContent(inner[0].args[0]) : undefined;
        if (innerPath !== undefined) registerScope(inner, joinPath(prefix, innerPath), scopes);
      }
    }
  }
}

interface ChainLink {
  /** Method or function name of this call. */
  name: string;
  args: SyntaxNode[];
  call: SyntaxNode;
}

/** A call chain from its root: `a::b(x).c(y).d()` → [b(x), c(y), d()]. Empty if not a chain of calls. */
function chainLinks(call: SyntaxNode): ChainLink[] {
  const links: ChainLink[] = [];
  let node: SyntaxNode | null = call;
  while (node?.type === 'call_expression') {
    const fn: SyntaxNode | null = node.childForFieldName('function');
    const argsNode = node.childForFieldName('arguments');
    const args = argsNode ? namedChildren(argsNode).filter((a) => !COMMENTS.has(a.type)) : [];
    if (fn?.type === 'field_expression') {
      links.unshift({ name: fn.childForFieldName('field')?.text ?? '', args, call: node });
      node = fn.childForFieldName('value');
    } else {
      const name = fn ? lastSegment(typeName(fn) ?? '') : '';
      links.unshift({ name, args, call: node });
      node = null;
    }
  }
  return links;
}

/**
 * Method routers: `get(h).post(c)` (axum), `web::get().to(h)` (actix) → [[GET, h], [POST, c]].
 */
function methodHandlers(router: SyntaxNode): Array<[string, SyntaxNode]> {
  const result: Array<[string, SyntaxNode]> = [];
  let pending: string | undefined;
  for (const link of chainLinks(router)) {
    const handler = link.args[0];
    if (ROUTER_VERBS.has(link.name)) {
      const method = link.name === 'any' ? 'ANY' : link.name.toUpperCase();
      if (handler) result.push([method, handler]);
      else pending = method;
    } else if (link.name === 'to' && pending && handler) {
      result.push([pending, handler]);
      pending = undefined;
    }
  }
  return result;
}

/** `.route("/p", get(h).post(c))`: one route symbol per method, each calling its handler. */
function recordRouterRoute(call: SyntaxNode, prefix: string, scope: CallScope, ctx: Context): void {
  const fn = call.childForFieldName('function');
  if (fn?.type !== 'field_expression' || fn.childForFieldName('field')?.text !== 'route') return;
  const argsNode = call.childForFieldName('arguments');
  const args = argsNode ? namedChildren(argsNode).filter((a) => !COMMENTS.has(a.type)) : [];
  const [pathNode, router] = args;
  const path = pathNode ? stringContent(pathNode) : undefined;
  if (path === undefined || router?.type !== 'call_expression' || !argsNode) return;
  const range = lineRange(argsNode);
  for (const [method, handler] of methodHandlers(router)) {
    const http = { method, path: joinPath(prefix, path) };
    const base = `${method} ${http.path}`;
    let name = base;
    for (let n = 2; ctx.names.has(name); n++) name = `${base} (${n})`;
    addSymbol(name, 'route', range, false, ctx, http);
    const target = callTarget(handler, { ...scope, caller: name });
    if (target) pushCall(name, target.callee, target.object, undefined, handler, ctx);
  }
}

// ---------------------------------------------------------------------------
// Calls and requests

function walkFunction(fn: SyntaxNode, caller: string, selfType: string | undefined, ctx: Context): void {
  const scope: CallScope = { caller, vars: new Map(), selfType };
  const params = fn.childForFieldName('parameters');
  for (const param of params ? namedChildren(params) : []) {
    if (param.type !== 'parameter') continue;
    const pattern = param.childForFieldName('pattern');
    const type = innerType(param.childForFieldName('type'), selfType);
    if (pattern?.type === 'identifier' && type) scope.vars.set(pattern.text, type);
  }
  const body = fn.childForFieldName('body');
  if (body) walkCalls(body, scope, '', ctx);
}

/** `routePrefix` is the path prefix from enclosing axum `.nest("/p", ...)` calls. */
function walkCalls(node: SyntaxNode, scope: CallScope, routePrefix: string, ctx: Context): void {
  if (node.type === 'ERROR' || (node.type === 'macro_invocation' && !isFormat(node))) return;
  if (node.type === 'let_declaration') recordLet(node, scope);
  if (node.type === 'struct_expression') recordStructLiteral(node, scope, ctx);
  if (node.type === 'call_expression') {
    recordCall(node, scope, ctx);
    recordRequest(node, scope.caller, ctx);
    const nested = nestPrefix(node);
    if (nested) {
      const fn = node.childForFieldName('function');
      if (fn) walkCalls(fn, scope, routePrefix, ctx);
      walkCalls(nested.router, scope, joinPath(routePrefix, nested.path), ctx);
      return;
    }
  }
  for (const child of namedChildren(node)) walkCalls(child, scope, routePrefix, ctx);
  // After the receiver chain, so a builder's routes are reported in source order.
  if (node.type === 'call_expression') recordRouterRoute(node, routePrefix, scope, ctx);
}

/** `.nest("/api", router)` → the prefix and the inline router expression. */
function nestPrefix(call: SyntaxNode): { path: string; router: SyntaxNode } | undefined {
  const fn = call.childForFieldName('function');
  if (fn?.type !== 'field_expression' || fn.childForFieldName('field')?.text !== 'nest') return undefined;
  const argsNode = call.childForFieldName('arguments');
  const [pathNode, router] = argsNode ? namedChildren(argsNode).filter((a) => !COMMENTS.has(a.type)) : [];
  const path = pathNode ? stringContent(pathNode) : undefined;
  return path !== undefined && router ? { path, router } : undefined;
}

const isFormat = (node: SyntaxNode): boolean => node.childForFieldName('macro')?.text === 'format';

/** `let x: T = ..`, `let x = T::new(..)`, `let x = T { .. }` → x: T. */
function recordLet(node: SyntaxNode, scope: CallScope): void {
  const pattern = node.childForFieldName('pattern');
  if (pattern?.type !== 'identifier') return;
  const declared = innerType(node.childForFieldName('type'), scope.selfType);
  const type = declared ?? inferredType(node.childForFieldName('value'), scope.selfType);
  if (type) scope.vars.set(pattern.text, type);
}

function inferredType(value: SyntaxNode | null, selfType: string | undefined): string | undefined {
  let node = value;
  while (node && (node.type === 'try_expression' || node.type === 'await_expression')) node = namedChildren(node)[0] ?? null;
  if (node?.type === 'struct_expression') return innerType(node.childForFieldName('name'), selfType);
  if (node?.type !== 'call_expression') return undefined;
  const fn = node.childForFieldName('function');
  if (fn?.type !== 'scoped_identifier' || !CONSTRUCTOR.test(fn.childForFieldName('name')?.text ?? '')) return undefined;
  const path = fn.childForFieldName('path');
  const type = path ? baseTypeName(path) : undefined;
  if (!type || !/^[A-Z]/.test(type)) return undefined;
  return type === 'Self' ? selfType : type;
}

interface CallTarget {
  callee: string;
  object?: string;
}

/** Callee and receiver of a call's function node (or a handler reference); undefined when complex. */
function callTarget(fn: SyntaxNode, scope: CallScope): CallTarget | undefined {
  if (fn.type === 'generic_function') {
    const inner = fn.childForFieldName('function');
    return inner ? callTarget(inner, scope) : undefined;
  }
  if (fn.type === 'identifier') return { callee: fn.text };
  if (fn.type === 'scoped_identifier') {
    const callee = fn.childForFieldName('name')?.text;
    const path = fn.childForFieldName('path');
    if (!callee) return undefined;
    const object = path ? baseTypeName(path) : undefined;
    return object && !PATH_KEYWORDS.has(object) ? { callee, object } : { callee };
  }
  if (fn.type === 'field_expression') {
    const receiver = fn.childForFieldName('value');
    const callee = fn.childForFieldName('field')?.text;
    if (!callee || (receiver?.type !== 'identifier' && receiver?.type !== 'self')) return undefined;
    return { callee, object: receiver.text };
  }
  return undefined;
}

function recordCall(call: SyntaxNode, scope: CallScope, ctx: Context): void {
  const fn = call.childForFieldName('function');
  const target = fn ? callTarget(fn, scope) : undefined;
  if (!target) return;
  pushCall(scope.caller, target.callee, target.object, objectTypeOf(target.object, scope), call, ctx);
}

/** `Foo { .. }` counts as a call to `Foo` (`Self { .. }` to the impl type). */
function recordStructLiteral(node: SyntaxNode, scope: CallScope, ctx: Context): void {
  const nameNode = node.childForFieldName('name');
  const callee = nameNode ? innerType(nameNode, scope.selfType) : undefined;
  if (callee) pushCall(scope.caller, callee, undefined, undefined, node, ctx);
}

function objectTypeOf(object: string | undefined, scope: CallScope): string | undefined {
  if (object === 'self' || object === 'Self') return scope.selfType;
  return object === undefined ? undefined : scope.vars.get(object);
}

function pushCall(
  caller: string,
  callee: string,
  object: string | undefined,
  objectType: string | undefined,
  node: SyntaxNode,
  ctx: Context,
): void {
  const key = `${caller}\0${callee}\0${object ?? ''}`;
  if (ctx.callKeys.has(key)) return;
  ctx.callKeys.add(key);
  ctx.out.calls.push({
    caller,
    callee,
    ...(object !== undefined ? { object } : {}),
    ...(object !== undefined && objectType !== undefined ? { objectType } : {}),
    line: node.startPosition.row + 1,
  });
}

/**
 * reqwest requests: `client.get(url)` (and the other verbs), `reqwest::get(url)`,
 * `client.request(Method::POST, url)`, with a literal or `format!` URL.
 */
function recordRequest(call: SyntaxNode, caller: string, ctx: Context): void {
  const fn = call.childForFieldName('function');
  const argsNode = call.childForFieldName('arguments');
  if (!fn || !argsNode) return;
  const args = namedChildren(argsNode).filter((a) => !COMMENTS.has(a.type));
  let verb: string | undefined;
  if (fn.type === 'field_expression') {
    verb = fn.childForFieldName('field')?.text;
  } else if (fn.type === 'scoped_identifier' && fn.childForFieldName('path')?.text === 'reqwest') {
    verb = fn.childForFieldName('name')?.text;
  }
  if (!verb) return;

  let method: string | undefined;
  let urlNode: SyntaxNode | undefined;
  if (verb === 'request') {
    const methodNode = args[0];
    method = methodNode ? methodName(methodNode) : undefined;
    urlNode = args[1];
  } else if (REQUEST_VERBS.has(verb)) {
    method = verb.toUpperCase();
    urlNode = args[0];
  }
  const url = urlNode ? urlValue(urlNode) : undefined;
  if (!method || url === undefined || !/^(\/|https?:\/\/|\{\}\/)/.test(url)) return;

  const key = `${caller}\0${method}\0${url}`;
  if (ctx.requestKeys.has(key)) return;
  ctx.requestKeys.add(key);
  ctx.out.requests.push({ caller, method, url, line: call.startPosition.row + 1 });
}

/** `Method::POST`, `reqwest::Method::GET`, `"POST"`. */
function methodName(node: SyntaxNode): string | undefined {
  if (node.type === 'scoped_identifier') return node.childForFieldName('name')?.text.toUpperCase();
  return stringContent(node)?.toUpperCase();
}

/** A string literal, or a `format!` with interpolations as `{}`; `&` references are unwrapped. */
function urlValue(node: SyntaxNode): string | undefined {
  if (node.type === 'reference_expression') {
    const value = node.childForFieldName('value');
    return value ? urlValue(value) : undefined;
  }
  if (node.type === 'macro_invocation' && isFormat(node)) {
    const tree = namedChildren(node).find((c) => c.type === 'token_tree');
    const template = tree ? namedChildren(tree)[0] : undefined;
    const text = template ? stringContent(template) : undefined;
    if (text === undefined) return undefined;
    return text
      .split(/(\{\{|\}\})/)
      .map((part) => (part === '{{' ? '{' : part === '}}' ? '}' : part.replace(/\{[^{}]*\}/g, '{}')))
      .join('');
  }
  return stringContent(node);
}

/** Content of a string or raw string literal, as written (escapes kept). */
function stringContent(node: SyntaxNode): string | undefined {
  if (node.type === 'string_literal') return node.text.replace(/^b?"/, '').replace(/"$/, '');
  if (node.type === 'raw_string_literal') return node.text.replace(/^b?r#*"/, '').replace(/"#*$/, '');
  return undefined;
}

// ---------------------------------------------------------------------------
// Imports

function collectImports(node: SyntaxNode, imports: ExtractedImport[]): void {
  if (node.type === 'ERROR') return;
  const line = node.startPosition.row + 1;
  if (node.type === 'use_declaration') {
    const argument = node.childForFieldName('argument');
    if (argument) useImports(argument, '', line, imports);
    return;
  }
  if (node.type === 'mod_item' && !node.childForFieldName('body')) {
    const name = node.childForFieldName('name')?.text;
    if (name) imports.push({ specifier: `self::${name}`, bindings: [{ local: name, imported: '*' }], line });
    return;
  }
  if (node.type === 'extern_crate_declaration') {
    const name = node.childForFieldName('name')?.text;
    const local = node.childForFieldName('alias')?.text ?? name;
    if (name && local) imports.push({ specifier: name, bindings: [{ local, imported: '*' }], line });
    return;
  }
  for (const child of namedChildren(node)) collectImports(child, imports);
}

const joinUse = (base: string, path: string): string => (base && path ? `${base}::${path}` : base || path);

const pathText = (node: SyntaxNode | null): string => (node ? node.text.replace(/\s+/g, '') : '');

/** One import per imported name of a `use` tree; `base` is the path of enclosing lists. */
function useImports(node: SyntaxNode, base: string, line: number, imports: ExtractedImport[]): void {
  const add = (specifier: string, local: string, imported: string): void => {
    if (specifier && local) imports.push({ specifier, bindings: [{ local, imported }], line });
  };
  switch (node.type) {
    case 'identifier':
    case 'crate':
    case 'super':
      // `use serde;` imports a whole crate; in a list (`{a, b}`) a name from `base`.
      if (base) add(base, node.text, node.text);
      else add(node.text, node.text, '*');
      return;
    case 'self':
      add(base, base.slice(base.lastIndexOf(':') + 1), '*');
      return;
    case 'scoped_identifier': {
      const name = node.childForFieldName('name')?.text ?? '';
      const specifier = joinUse(base, pathText(node.childForFieldName('path')));
      if (name === 'self') add(specifier, specifier.slice(specifier.lastIndexOf(':') + 1), '*');
      else add(specifier, name, name);
      return;
    }
    case 'use_as_clause': {
      const path = node.childForFieldName('path');
      const alias = node.childForFieldName('alias')?.text ?? '';
      if (!path) return;
      if (path.type === 'scoped_identifier') {
        const name = path.childForFieldName('name')?.text ?? '';
        const specifier = joinUse(base, pathText(path.childForFieldName('path')));
        add(specifier, alias, name === 'self' ? '*' : name);
      } else if (path.type === 'self') {
        add(base, alias, '*');
      } else if (base) {
        add(base, alias, path.text);
      } else {
        add(path.text, alias, '*');
      }
      return;
    }
    case 'use_wildcard': {
      const path = namedChildren(node)[0];
      add(joinUse(base, path ? pathText(path) : ''), '*', '*');
      return;
    }
    case 'scoped_use_list': {
      const list = node.childForFieldName('list');
      const specifier = joinUse(base, pathText(node.childForFieldName('path')));
      if (list) useImports(list, specifier, line, imports);
      return;
    }
    case 'use_list':
      for (const item of namedChildren(node)) useImports(item, base, line, imports);
      return;
    default:
      return;
  }
}
