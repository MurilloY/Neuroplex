import type { SymbolKind } from '../../graph/schema.js';
import { namedChildren, type SyntaxNode } from '../parser.js';
import type { ExtractedCall, FileExtraction, HttpEndpoint, RouteMount } from '../types.js';
import { joinPath } from './csharp.js';
import { ExtractionSink, lineOf, valueDoc } from './sink.js';

const SPRING_MAPPINGS = new Map([
  ['GetMapping', 'GET'],
  ['PostMapping', 'POST'],
  ['PutMapping', 'PUT'],
  ['PatchMapping', 'PATCH'],
  ['DeleteMapping', 'DELETE'],
  ['RequestMapping', 'ANY'],
]);
/** JAX-RS (`@GET` + `@Path`) on servers, Retrofit (`@GET("users")`) on clients. */
const VERB_ANNOTATIONS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
/** Ktor route builders and client calls. */
const VERBS = new Map([
  ['get', 'GET'],
  ['post', 'POST'],
  ['put', 'PUT'],
  ['patch', 'PATCH'],
  ['delete', 'DELETE'],
  ['head', 'HEAD'],
  ['options', 'OPTIONS'],
]);
/** Receiver types of functions that declare Ktor routes (`fun Route.userRoutes()`). */
const ROUTE_RECEIVERS = new Set(['Route', 'Routing', 'RoutingBuilder']);
/** RestTemplate methods that name their HTTP method; any receiver counts. */
const TEMPLATE_METHODS = new Map([
  ['getForObject', 'GET'],
  ['getForEntity', 'GET'],
  ['postForObject', 'POST'],
  ['postForEntity', 'POST'],
  ['postForLocation', 'POST'],
  ['patchForObject', 'PATCH'],
]);
const CLIENT_NAME = /client$/i;
const TEMPLATE_RECEIVER = /RestTemplate$|RestOperations$/i;
const LITERALS = new Set(['number_literal', 'float_literal', 'character_literal', 'string_literal', 'multiline_string_literal']);

/** Extracts symbols, imports, calls, heritage, HTTP routes and requests from a Kotlin tree. */
export function extractKotlin(root: SyntaxNode): FileExtraction {
  return new KotlinExtractor().run(root);
}

/** Where Ktor routes registered here live. */
interface RouteContext {
  prefix: string;
  /** The enclosing `fun Route.x()`: `prefix` is relative to where it is called. */
  mount?: string;
  /** `route("/x", HttpMethod.Get) { handle { } }`. */
  method?: string;
}

interface Context {
  /** Qualified name of the symbol owning calls here. */
  owner: string | undefined;
  /** Qualified name of the enclosing type. */
  type: string | undefined;
  typeExported: boolean;
  inInterface: boolean;
  /** Inside an object expression or enum entry body: its methods are not reported, their calls go to `owner`. */
  anonymous: boolean;
  /** Route prefix from a class-level `@RequestMapping` / `@Path`. */
  prefix: string;
  /** Declared types of names in scope, innermost first; `''` when unknown. */
  scopes: Map<string, string>[];
  /** Receiver type of the enclosing extension function (`this`). */
  receiver: string | undefined;
  routes: RouteContext | undefined;
}

/** A call with its trailing lambda: `route("/x") { }` is one call, not two. */
interface Call {
  fn: SyntaxNode;
  args: SyntaxNode[];
  typeArg: string | undefined;
  lambda: SyntaxNode | undefined;
}

interface Annotation {
  name: string;
  args: { key: string | undefined; value: SyntaxNode }[];
}

class KotlinExtractor {
  private readonly sink = new ExtractionSink();
  private readonly mounts: RouteMount[] = [];
  /** Ktor type-safe routes: `@Resource("/articles") class Articles` → path. */
  private readonly resources = new Map<string, string>();

  run(root: SyntaxNode): FileExtraction {
    this.collectResources(root, '');
    this.walk(root, {
      owner: undefined,
      type: undefined,
      typeExported: false,
      inInterface: false,
      anonymous: false,
      prefix: '',
      scopes: [],
      receiver: undefined,
      routes: undefined,
    });
    if (this.mounts.length) this.sink.out.mounts = this.mounts;
    return this.sink.out;
  }

  private walk(node: SyntaxNode, ctx: Context): void {
    // ERROR nodes are walked: the declarations around a syntax the grammar misses are still valid.
    switch (node.type) {
      case 'modifiers':
      case 'user_type':
      case 'string_content':
        return;
      case 'package_header':
        this.sink.out.namespace = dotted(namedChildren(node)[0]);
        return;
      case 'import':
        this.addImport(node);
        return;
      case 'class_declaration':
      case 'object_declaration':
        this.visitType(node, ctx);
        return;
      case 'companion_object':
        // Members are called on the class itself: `User.of()`.
        if (ctx.type) ctx = { ...ctx, owner: ctx.type, inInterface: false };
        break;
      case 'type_alias': {
        const name = node.childForFieldName('type')?.text;
        if (name && !ctx.owner) this.sink.symbol(name, 'type', node, isExported(node));
        return;
      }
      case 'function_declaration':
        this.visitFunction(node, ctx);
        return;
      case 'property_declaration':
        this.visitProperty(node, ctx);
        return;
      case 'secondary_constructor':
        ctx = { ...ctx, scopes: [memberScope(node), ...ctx.scopes] };
        break;
      case 'object_literal':
        this.walkChildren(node, { ...ctx, anonymous: true, routes: undefined });
        return;
      case 'enum_entry':
        ctx = { ...ctx, anonymous: true };
        break;
      case 'call_expression':
        this.visitCall(node, ctx);
        return;
      case 'binary_expression':
        if (this.visitGenericCall(node, ctx)) return;
        break;
      case 'callable_reference':
        this.visitReference(node, ctx);
        return;
    }
    this.walkChildren(node, ctx);
  }

  private walkChildren(node: SyntaxNode, ctx: Context): void {
    for (const child of namedChildren(node)) this.walk(child, ctx);
  }

  // ---- symbols ----

  private visitType(node: SyntaxNode, ctx: Context): void {
    const id = identifierText(node.childForFieldName('name'));
    // A class inside a function is part of the function.
    if (!id || ctx.anonymous || (ctx.owner && ctx.owner !== ctx.type)) {
      this.walkChildren(node, { ...ctx, anonymous: true });
      return;
    }
    const name = ctx.type ? `${ctx.type}.${id}` : id;
    const isInterface = node.children.some((c) => c?.type === 'interface');
    const keywords = modifierKeywords(node);
    const kind: SymbolKind =
      isInterface || keywords.includes('annotation') ? 'interface' : keywords.includes('enum') ? 'type' : 'class';
    const exported = isExported(node) && (!ctx.type || ctx.typeExported);
    this.sink.symbol(name, kind, node, exported);
    this.addHeritage(name, node, isInterface);
    const fields = typeScope(node);
    for (const [field, type] of fields) if (type) this.sink.field(name, field, type);
    const mapping = [...annotations(node), ...looseAnnotations(node)].find((a) => a.name === 'RequestMapping' || a.name === 'Path');
    this.walkChildren(node, {
      owner: name,
      type: name,
      typeExported: exported,
      inInterface: isInterface,
      anonymous: false,
      prefix: mapping ? annotationPath(mapping) : '',
      scopes: [fields, ...ctx.scopes],
      receiver: undefined,
      routes: undefined,
    });
  }

  private visitFunction(node: SyntaxNode, ctx: Context): void {
    const nameNode = node.childForFieldName('name');
    // The type before the name, if any, is an extension receiver.
    const receiverNode = namedChildren(node).find(
      (c) => (c.type === 'user_type' || c.type === 'nullable_type') && nameNode && c.endIndex <= nameNode.startIndex,
    );
    let receiver = receiverNode ? typeName(receiverNode) : undefined;
    let id = identifierText(nameNode);
    // The grammar may read all of `String.slug` as the receiver, leaving the name empty.
    if (!id && receiver?.includes('.')) {
      id = last(receiver);
      receiver = receiver.slice(0, -id.length - 1);
    }
    const inner: Context = {
      ...ctx,
      scopes: [memberScope(node), ...ctx.scopes],
      receiver: receiver ?? ctx.receiver,
    };
    if (!id || ctx.anonymous || (ctx.owner && ctx.owner !== ctx.type)) {
      this.walkChildren(node, inner); // nested functions are not reported
      return;
    }
    const name = ctx.type ? `${ctx.type}.${id}` : id;
    const annots = annotations(node);
    const http = methodRoute(annots, ctx);
    const exported = isExported(node) && (!ctx.type || ctx.typeExported);
    this.sink.symbol(name, http ? 'route' : ctx.type ? 'method' : 'function', node, exported, {
      ...(http && { http }),
      ...(receiver && !ctx.type && { extension: true }),
    });
    this.addRetrofitRequest(name, annots, node, ctx);
    this.walkChildren(node, {
      ...inner,
      owner: name,
      routes: receiver && ROUTE_RECEIVERS.has(last(receiver)) ? { prefix: '', mount: id } : undefined,
    });
  }

  /**
   * Constants (`const val`, or a top-level `val` with a literal) become `variable` symbols whose
   * doc carries the value. A top-level `val` built by a lambda or an object expression (a DI
   * module, a comparator) is a symbol too, so the calls inside have an owner.
   */
  private visitProperty(node: SyntaxNode, ctx: Context): void {
    const topLevel = !ctx.owner;
    const declarator = namedChildren(node).find((c) => c.type === 'variable_declaration');
    const id = identifierText(declarator ? namedChildren(declarator)[0] : undefined);
    const value = propertyValue(node);
    if (id && value && (topLevel || ctx.owner === ctx.type) && !ctx.anonymous) {
      const constant = modifierKeywords(node).includes('const');
      const name = ctx.type ? `${ctx.type}.${id}` : id;
      const exported = isExported(node) && (!ctx.type || ctx.typeExported);
      if (isLiteral(value) && (constant || (topLevel && node.children.some((c) => c?.type === 'val')))) {
        if (exported) this.sink.symbol(name, 'variable', node, true, { doc: valueDoc(value.text) });
      } else if (topLevel && (value.type === 'object_literal' || (value.type === 'call_expression' && callOf(value).lambda))) {
        this.sink.symbol(name, 'variable', node, exported);
        ctx = { ...ctx, owner: name };
      }
    }
    this.walkChildren(node, ctx);
  }

  private addHeritage(symbol: string, node: SyntaxNode, isInterface: boolean): void {
    const list = namedChildren(node).find((c) => c.type === 'delegation_specifiers');
    for (const specifier of list ? namedChildren(list) : []) {
      let base = namedChildren(specifier)[0];
      // `Base(args)` calls a constructor, so it is the superclass; a bare name is an interface.
      const superclass = base?.type === 'constructor_invocation';
      if (superclass || base?.type === 'explicit_delegation') base = namedChildren(base!)[0];
      const target = base && typeName(base);
      if (target) this.sink.out.heritage.push({ symbol, relation: superclass || isInterface ? 'extends' : 'implements', target });
    }
  }

  // ---- imports ----

  private addImport(node: SyntaxNode): void {
    const [target, alias] = namedChildren(node);
    const specifier = dotted(target);
    if (!specifier) return;
    const imported = node.children.some((c) => c?.type === '*') ? '*' : last(specifier);
    const local = imported === '*' ? '*' : (identifierText(alias) ?? imported);
    this.sink.out.imports.push({ specifier, bindings: [{ local, imported }], line: lineOf(node) });
  }

  // ---- calls ----

  private visitCall(node: SyntaxNode, ctx: Context): void {
    const call = callOf(node);
    const target = this.targetOf(call.fn, ctx);
    if (target) this.addCall(ctx, target, node);
    this.addRequest(call, target, node, ctx);

    // The receiver may hold calls of its own: `users.find(1).toDto()`.
    if (call.fn.type === 'navigation_expression') this.walkChildren(call.fn, ctx);
    else if (call.fn.type !== 'identifier') this.walk(call.fn, ctx);
    const inner = this.routeScope(call, node, ctx);
    for (const arg of call.args) this.walk(arg, inner.args ?? ctx);
    if (call.lambda) this.walkLambda(call.lambda, inner.lambda ?? ctx);
  }

  /** The grammar reads `get<Articles> { }` as two comparisons. */
  private visitGenericCall(node: SyntaxNode, ctx: Context): boolean {
    const left = node.childForFieldName('left');
    const lambda = node.childForFieldName('right');
    if (left?.type !== 'binary_expression' || lambda?.type !== 'lambda_literal') return false;
    if (node.childForFieldName('operator')?.type !== '>' || left.childForFieldName('operator')?.type !== '<') return false;
    const fn = left.childForFieldName('left');
    if (fn?.type !== 'identifier' && fn?.type !== 'navigation_expression') return false;
    const call: Call = { fn, args: [], typeArg: left.childForFieldName('right')?.text, lambda };
    const target = this.targetOf(fn, ctx);
    if (target) this.addCall(ctx, target, node);
    this.walkLambda(lambda, this.routeScope(call, node, ctx).lambda ?? ctx);
    return true;
  }

  private walkLambda(lambda: SyntaxNode, ctx: Context): void {
    const types = new Map<string, string>();
    const params = namedChildren(lambda).find((c) => c.type === 'lambda_parameters');
    for (const p of params ? descendants(params, 'variable_declaration') : []) addDeclared(types, p, undefined);
    this.walkChildren(lambda, types.size ? { ...ctx, scopes: [types, ...ctx.scopes] } : ctx);
  }

  private addCall(ctx: Context, target: Omit<ExtractedCall, 'caller' | 'line'>, node: SyntaxNode): void {
    if (ctx.owner) this.sink.call({ caller: ctx.owner, ...target, line: lineOf(node) });
  }

  /** `::handler`, `this::handler`, `Mapper::map`: a function passed around is used like a call. */
  private visitReference(node: SyntaxNode, ctx: Context): void {
    const parts = node.text.split('::');
    const [object, callee] = parts as [string, string];
    if (parts.length !== 2 || callee === 'class' || !/^\w+$/.test(callee)) return;
    if (!object) this.addCall(ctx, { callee }, node);
    else if (/^\w+$/.test(object)) this.addCall(ctx, this.withType({ callee, object }, ctx), node);
  }

  /** `foo()`, `obj.bar()`, `this.bar()`, `this.field.bar()`, `Type.call()`, `Type().call()`; undefined for other shapes. */
  private targetOf(fn: SyntaxNode, ctx: Context): Omit<ExtractedCall, 'caller' | 'line'> | undefined {
    if (fn.type === 'identifier') {
      const callee = unquote(fn.text);
      return lookup(ctx.scopes, callee) === undefined || /^[A-Z]/.test(callee) ? { callee } : undefined; // calling a lambda variable
    }
    if (fn.type !== 'navigation_expression') return undefined;
    const parts = namedChildren(fn);
    const callee = identifierText(parts.at(-1));
    if (!callee || parts.length !== 2) return undefined;
    const receiver = unwrap(parts[0]!);
    if (receiver.type === 'identifier') return this.withType({ callee, object: unquote(receiver.text) }, ctx);
    if (receiver.type === 'this_expression') {
      return { callee, object: 'this', ...(ctx.receiver && { objectType: ctx.receiver }) };
    }
    if (receiver.type === 'super_expression') return { callee, object: 'super' };
    if (receiver.type === 'navigation_expression') {
      const [head, field] = namedChildren(receiver);
      if (head?.type === 'this_expression' && field?.type === 'identifier') return this.withType({ callee, object: field.text }, ctx);
      // `Outer.Inner.call()`, `com.acme.Users.find()`
      const path = receiver.text;
      if (/^(\w+\.)+[A-Z]\w*$/.test(path)) return { callee, object: path };
    }
    if (receiver.type === 'call_expression') {
      const { fn: created } = callOf(receiver);
      if (created.type === 'identifier' && /^[A-Z]/.test(created.text)) return { callee, object: created.text };
    }
    return undefined;
  }

  private withType(target: { callee: string; object: string }, ctx: Context): Omit<ExtractedCall, 'caller' | 'line'> {
    const objectType = lookup(ctx.scopes, target.object);
    return { ...target, ...(objectType !== undefined && { objectType }) };
  }

  // ---- Ktor routes ----

  /** Contexts for the lambda and arguments of a call, when it declares or groups routes. */
  private routeScope(call: Call, node: SyntaxNode, ctx: Context): { lambda?: Context; args?: Context } {
    const callee = call.fn.type === 'identifier' ? call.fn.text : last(call.fn.text);
    const routes = ctx.routes;
    if (callee === 'routing' && call.lambda) return { lambda: { ...ctx, routes: { prefix: '' } } };
    if (!routes || call.fn.type !== 'identifier') return {};

    const path = call.args[0] ? stringValue(call.args[0]) : undefined;
    if (callee === 'route' && call.lambda) {
      const method = call.args.map((a) => a.text.match(/^HttpMethod\.(\w+)$/)?.[1]).find(Boolean);
      const nested = { ...routes, prefix: joinPath(routes.prefix, path ?? ''), ...(method && { method: method.toUpperCase() }) };
      return { lambda: { ...ctx, routes: nested } };
    }
    const method = VERBS.get(callee) ?? (callee === 'handle' ? routes.method : undefined);
    const resource = call.typeArg ? this.resources.get(call.typeArg) : undefined;
    const handler = call.lambda ?? call.args[1];
    if (method && handler) {
      const template = path ?? resource;
      // A path that is not a literal, or a resource class from another file: the route is unknown.
      if (template === undefined && (call.args.length || (call.typeArg && !BODY_VERBS.has(method)))) return {};
      const full = joinPath(routes.prefix, template ?? '');
      const name = this.sink.uniqueName(`${method} ${full}`);
      this.sink.symbol(name, 'route', node, true, { http: { method, path: full, ...(routes.mount && { mount: routes.mount }) } });
      const inner = { ...ctx, owner: name, routes: undefined };
      if (!call.lambda && handler.type === 'identifier') this.addCall(inner, { callee: handler.text }, node);
      return { lambda: inner, args: inner };
    }
    if (!call.lambda) this.addMount(callee, routes);
    return {};
  }

  /** `route("/api") { userRoutes() }`: the routes `Route.userRoutes` declares live under `/api`. */
  private addMount(method: string, routes: RouteContext): void {
    const mount: RouteMount = { method, prefix: joinPath(routes.prefix, ''), ...(routes.mount && { from: routes.mount }) };
    if (!this.mounts.some((m) => m.method === method && m.prefix === mount.prefix && m.from === mount.from)) {
      this.mounts.push(mount);
    }
  }

  /** `@Resource("/articles") class Articles { @Resource("{id}") class Id(val parent: Articles) }`. */
  private collectResources(node: SyntaxNode, outer: string): void {
    for (const child of namedChildren(node)) {
      if (child.type === 'class_body') this.collectResources(child, outer);
      if (child.type !== 'class_declaration' && child.type !== 'object_declaration') continue;
      const id = identifierText(child.childForFieldName('name'));
      if (!id) continue;
      const name = outer ? `${outer}.${id}` : id;
      const annotation = [...annotations(child), ...looseAnnotations(child)].find((a) => a.name === 'Resource' || a.name === 'Location');
      if (annotation) {
        const parent = this.resources.get(typeScope(child).get('parent') ?? '') ?? '';
        this.resources.set(name, joinPath(parent, annotationPath(annotation)));
      }
      this.collectResources(child, name);
    }
  }

  // ---- requests ----

  private addRequest(call: Call, target: Omit<ExtractedCall, 'caller' | 'line'> | undefined, node: SyntaxNode, ctx: Context): void {
    if (!ctx.owner || call.fn.type !== 'navigation_expression') return;
    const [receiver, member] = [namedChildren(call.fn)[0], identifierText(namedChildren(call.fn).at(-1))];
    const url = call.args[0] ? urlValue(call.args[0]) : undefined;
    if (!member || !receiver || url === undefined) return;
    const receiverType = target?.objectType || target?.object || '';
    let method: string | undefined;
    if (VERBS.has(member) && (CLIENT_NAME.test(receiverType) || CLIENT_NAME.test(target?.object ?? ''))) {
      method = VERBS.get(member); // ktor `client.get("url")`
    } else if (member === 'request' && CLIENT_NAME.test(receiverType)) {
      method = call.lambda?.text.match(/method\s*=\s*HttpMethod\.(\w+)/)?.[1]?.toUpperCase() ?? 'GET';
    } else if (TEMPLATE_METHODS.has(member)) {
      method = TEMPLATE_METHODS.get(member);
    } else if (member === 'exchange' && TEMPLATE_RECEIVER.test(receiverType)) {
      method = call.args[1]?.text.match(/^(?:HttpMethod\.)?([A-Z]+)$/)?.[1] ?? 'GET';
    } else if (member === 'uri' && receiver.type === 'call_expression') {
      // WebClient / RestClient: `client.get().uri("url")`
      const verb = callOf(receiver).fn;
      method = verb.type === 'navigation_expression' ? VERBS.get(last(verb.text)) : undefined;
    } else if (member === 'url' && /^(okhttp3\.)?Request\.Builder\(\)/.test(receiver.text)) {
      method = builderMethod(node);
    }
    if (method) this.sink.out.requests.push({ caller: ctx.owner, method, url, line: lineOf(node) });
  }

  /** Retrofit: `@GET("users/{id}") suspend fun user(...)` in an interface is a request. */
  private addRetrofitRequest(caller: string, annots: Annotation[], node: SyntaxNode, ctx: Context): void {
    if (!ctx.inInterface) return;
    for (const a of annots) {
      const verb = VERB_ANNOTATIONS.has(a.name) ? a.name : a.name === 'HTTP' ? stringValue(argument(a, ['method'], false)) : undefined;
      const path = stringValue(argument(a, ['value', 'path'], a.name !== 'HTTP'));
      if (!verb || path === undefined) continue;
      this.sink.out.requests.push({ caller, method: verb.toUpperCase(), url: path.replace(/\{[^}]*\}/g, '{}'), line: lineOf(node) });
    }
  }
}

// ---- helpers ----

/** Ktor `post<Body>("/x")` types the request body; `get<Resource>` always names the route. */
const BODY_VERBS = new Set(['POST', 'PUT', 'PATCH']);

const last = (name: string): string => name.slice(name.lastIndexOf('.') + 1);
const unquote = (text: string): string => text.replace(/^`|`$/g, '');

function identifierText(node: SyntaxNode | null | undefined): string | undefined {
  return node?.type === 'identifier' ? unquote(node.text) : undefined;
}

/** `(x)` and `x!!` → `x`. */
function unwrap(node: SyntaxNode): SyntaxNode {
  const wrapped = node.type === 'parenthesized_expression' || (node.type === 'unary_expression' && node.text.endsWith('!!'));
  const inner = wrapped ? namedChildren(node)[0] : undefined;
  return inner ? unwrap(inner) : node;
}

function dotted(node: SyntaxNode | undefined): string {
  if (!node) return '';
  const parts = namedChildren(node).filter((c) => c.type === 'identifier');
  return (parts.length ? parts : [node]).map((p) => unquote(p.text)).join('.');
}

function descendants(node: SyntaxNode, type: string): SyntaxNode[] {
  return namedChildren(node).flatMap((c) => (c.type === type ? [c] : descendants(c, type)));
}

/** Splits a call into function, arguments and trailing lambda. */
function callOf(node: SyntaxNode): Call {
  const children = namedChildren(node);
  const suffix = children.find((c) => c.type === 'annotated_lambda');
  const lambda = suffix && namedChildren(suffix).find((c) => c.type === 'lambda_literal');
  let fn = children[0]!;
  let parts = children;
  // With a trailing lambda, the arguments sit in a nested call: `(route("/x")) { }`.
  if (lambda && fn.type === 'call_expression' && !children.some((c) => c.type === 'value_arguments') && !callOf(fn).lambda) {
    parts = namedChildren(fn);
    fn = parts[0]!;
  }
  const args = parts.find((c) => c.type === 'value_arguments');
  const typeArgs = parts.find((c) => c.type === 'type_arguments');
  return {
    fn,
    args: args ? namedChildren(args).flatMap((a) => namedChildren(a).slice(-1)) : [],
    typeArg: typeArgs ? typeArgs.text.slice(1, -1) : undefined,
    lambda,
  };
}

function modifierKeywords(node: SyntaxNode): string[] {
  const mods = namedChildren(node).find((c) => c.type === 'modifiers');
  return mods ? namedChildren(mods).filter((c) => c.type !== 'annotation').map((c) => c.text) : [];
}

/** Kotlin declarations are public by default; `internal` ones are still visible to the project. */
const isExported = (node: SyntaxNode): boolean => !modifierKeywords(node).includes('private');

/** Type name without generics or nullability, with its qualification (`Outer.Inner`). */
function typeName(node: SyntaxNode): string | undefined {
  if (node.type === 'nullable_type' || node.type === 'parenthesized_type' || node.type === 'non_nullable_type') {
    const inner = namedChildren(node)[0];
    return inner && typeName(inner);
  }
  return node.type === 'user_type' ? dotted(node) || undefined : undefined;
}

/** Initializer of a property, if any. */
function propertyValue(node: SyntaxNode): SyntaxNode | undefined {
  const at = node.children.findIndex((c) => c?.type === '=');
  return at === -1 ? undefined : (node.children[at + 1] ?? undefined);
}

/** Records a `variable_declaration` / parameter: its declared type, or the class its initializer creates. */
function addDeclared(types: Map<string, string>, node: SyntaxNode, value: SyntaxNode | undefined): void {
  const children = namedChildren(node);
  const name = identifierText(children.find((c) => c.type === 'identifier'));
  if (!name) return;
  const declared = children.map(typeName).find(Boolean);
  const created = value?.type === 'call_expression' ? callOf(value).fn : undefined;
  const type = declared ?? (created?.type === 'identifier' && /^[A-Z]/.test(created.text) ? created.text : '');
  if (!types.get(name)) types.set(name, type);
}

function addProperty(types: Map<string, string>, node: SyntaxNode): void {
  for (const v of descendantsUntil(node, 'variable_declaration')) addDeclared(types, v, propertyValue(node));
}

/** Names declared by a property itself, including destructuring. */
function descendantsUntil(node: SyntaxNode, type: string): SyntaxNode[] {
  return namedChildren(node).flatMap((c) =>
    c.type === type ? [c] : c.type === 'multi_variable_declaration' ? descendantsUntil(c, type) : [],
  );
}

/** Constructor properties, constructor parameters (visible in initializers) and properties of a type. */
function typeScope(node: SyntaxNode): Map<string, string> {
  const types = new Map<string, string>();
  const constructor = namedChildren(node).find((c) => c.type === 'primary_constructor');
  for (const p of constructor ? descendants(constructor, 'class_parameter') : []) addDeclared(types, p, undefined);
  const visit = (body: SyntaxNode | undefined): void => {
    for (const member of body ? namedChildren(body) : []) {
      if (member.type === 'property_declaration') addProperty(types, member);
      if (member.type === 'companion_object') visit(namedChildren(member).find((c) => c.type === 'class_body'));
    }
  };
  visit(namedChildren(node).find((c) => c.type === 'class_body' || c.type === 'enum_class_body'));
  return types;
}

/** Parameters and locals anywhere inside a function. */
function memberScope(node: SyntaxNode): Map<string, string> {
  const types = new Map<string, string>();
  const visit = (n: SyntaxNode): void => {
    if (n.type === 'class_body') return; // object expressions have their own members
    if (n.type === 'parameter') addDeclared(types, n, undefined);
    else if (n.type === 'property_declaration') addProperty(types, n);
    else if (n.type === 'for_statement' || n.type === 'catch_block') {
      const variable = namedChildren(n).find((c) => c.type === 'variable_declaration');
      addDeclared(types, variable ?? n, undefined);
    }
    for (const child of namedChildren(n)) visit(child);
  };
  visit(node);
  return types;
}

function lookup(scopes: Map<string, string>[], name: string): string | undefined {
  for (const scope of scopes) {
    const type = scope.get(name);
    if (type !== undefined) return type;
  }
  return undefined;
}

function isLiteral(node: SyntaxNode): boolean {
  if (node.text === 'true' || node.text === 'false') return true;
  if (node.type === 'unary_expression') return /^-[\d.]/.test(node.text);
  return LITERALS.has(node.type) && !namedChildren(node).some((c) => c.type === 'interpolation');
}

/** String content with templates (`$id`, `${user.id}`) as `{}`. */
function stringValue(node: SyntaxNode | undefined): string | undefined {
  if (node?.type !== 'string_literal' && node?.type !== 'multiline_string_literal') return undefined;
  const quote = node.text.startsWith('"""') ? 3 : 1;
  let text = '';
  let from = node.startIndex + quote;
  const raw = (start: number, end: number): string => node.text.slice(start - node.startIndex, end - node.startIndex);
  for (const child of namedChildren(node)) {
    if (child.type !== 'interpolation') continue;
    text += `${raw(from, child.startIndex)}{}`;
    from = child.endIndex;
  }
  text += raw(from, node.endIndex - quote);
  return text.replace(/(?<!\\)\$[A-Za-z_]\w*/g, '{}').replace(/\\\$/g, '$');
}

/** A string, or a concatenation starting with one (other parts become `{}`). */
function urlValue(node: SyntaxNode): string | undefined {
  if (node.type !== 'binary_expression') return stringValue(node);
  const left = node.childForFieldName('left');
  const right = node.childForFieldName('right');
  const head = left && node.childForFieldName('operator')?.type === '+' ? urlValue(left) : undefined;
  return head === undefined ? undefined : head + ((right && stringValue(right)) ?? '{}');
}

/** HTTP method from an OkHttp builder chain: `.post(body)`, `.method("PATCH", body)`. */
function builderMethod(node: SyntaxNode): string {
  let top = node;
  while (top.parent?.type === 'navigation_expression' || top.parent?.type === 'call_expression') top = top.parent;
  const verb = top.text.match(/\.\s*(get|post|put|patch|delete|head)\s*\(/)?.[1];
  return verb?.toUpperCase() ?? top.text.match(/\.\s*method\s*\(\s*"(\w+)"/)?.[1]?.toUpperCase() ?? 'GET';
}

// ---- annotations ----

function annotations(node: SyntaxNode): Annotation[] {
  const mods = namedChildren(node).find((c) => c.type === 'modifiers');
  const result: Annotation[] = [];
  for (const child of mods ? namedChildren(mods) : []) {
    if (child.type !== 'annotation') continue;
    const target = namedChildren(child).find((c) => c.type === 'user_type' || c.type === 'constructor_invocation');
    const type = target?.type === 'constructor_invocation' ? namedChildren(target)[0] : target;
    const name = type && typeName(type);
    if (!name) continue;
    const list = target?.type === 'constructor_invocation' ? namedChildren(target)[1] : undefined;
    const args = (list ? namedChildren(list) : []).flatMap((arg) => {
      const parts = namedChildren(arg);
      const value = parts.at(-1);
      return value ? [{ key: parts.length > 1 ? parts[0]!.text : undefined, value }] : [];
    });
    result.push({ name: last(name), args });
  }
  return result;
}

/**
 * Annotations the grammar read as an expression above the class: `@RequestMapping("/api") class A`
 * is ambiguous to it, and which reading wins depends on the rest of the file.
 */
function looseAnnotations(node: SyntaxNode): Annotation[] {
  const result: Annotation[] = [];
  let current = node.previousNamedSibling;
  if (current?.type !== 'annotated_expression') return result;
  while (current?.type === 'annotated_expression') {
    const [annotation, value]: SyntaxNode[] = namedChildren(current);
    const type = annotation && namedChildren(annotation).find((c) => c.type === 'user_type');
    const name = type && typeName(type);
    const arg = value?.type === 'parenthesized_expression' ? namedChildren(value)[0] : undefined;
    if (name) result.push({ name: last(name), args: arg ? [{ key: undefined, value: arg }] : [] });
    current = value ?? null;
  }
  return result;
}

/** Value of an annotation argument: positional, or `key = value` for one of `keys`; first element of an array. */
function argument(annotation: Annotation, keys: string[], positional: boolean): SyntaxNode | undefined {
  const arg = annotation.args.find((a) => (a.key === undefined ? positional : keys.includes(a.key)));
  if (!arg) return undefined;
  if (arg.value.type === 'collection_literal') return namedChildren(arg.value)[0];
  if (arg.value.type === 'call_expression') return callOf(arg.value).args[0]; // arrayOf("/x")
  return arg.value;
}

const annotationPath = (annotation: Annotation): string => {
  const value = argument(annotation, ['value', 'path'], true);
  return (value && urlValue(value)) ?? '';
};

/** HTTP endpoint of a handler method from Spring `@XMapping` or JAX-RS `@GET` + `@Path`. */
function methodRoute(annots: Annotation[], ctx: Context): HttpEndpoint | undefined {
  if (!ctx.type) return undefined;
  const spring = annots.find((a) => SPRING_MAPPINGS.has(a.name));
  if (spring) {
    const verb = spring.name === 'RequestMapping' ? argument(spring, ['method'], false) : undefined;
    const method = verb ? last(verb.text) : SPRING_MAPPINGS.get(spring.name)!;
    return { method, path: joinPath(ctx.prefix, annotationPath(spring)) };
  }
  // With an argument, `@GET("users")` is Retrofit: a request, not a route.
  const verb = annots.find((a) => VERB_ANNOTATIONS.has(a.name) && !a.args.length);
  if (!verb) return undefined;
  const path = annots.find((a) => a.name === 'Path');
  return { method: verb.name, path: joinPath(ctx.prefix, path ? annotationPath(path) : '') };
}
