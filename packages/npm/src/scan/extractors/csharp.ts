import type { SymbolKind } from '../../graph/schema.js';
import { lineRange, namedChildren, type SyntaxNode } from '../parser.js';
import { emptyExtraction, type FileExtraction, type HttpEndpoint, type RouteMount } from '../types.js';

const TYPE_KINDS = new Map<string, SymbolKind>([
  ['class_declaration', 'class'],
  ['record_declaration', 'class'],
  ['struct_declaration', 'class'],
  ['interface_declaration', 'interface'],
  ['enum_declaration', 'type'],
]);
/** Members whose parameters and locals form one variable scope; their calls go to the type. */
const MEMBER_SCOPES = new Set([
  'constructor_declaration',
  'destructor_declaration',
  'property_declaration',
  'indexer_declaration',
  'operator_declaration',
  'conversion_operator_declaration',
  'event_declaration',
]);
const VERB_ATTRIBUTES = new Map([
  ['HttpGet', 'GET'],
  ['HttpPost', 'POST'],
  ['HttpPut', 'PUT'],
  ['HttpPatch', 'PATCH'],
  ['HttpDelete', 'DELETE'],
  ['HttpHead', 'HEAD'],
  ['HttpOptions', 'OPTIONS'],
]);
const MINIMAL_API = new Map([
  ['MapGet', 'GET'],
  ['MapPost', 'POST'],
  ['MapPut', 'PUT'],
  ['MapPatch', 'PATCH'],
  ['MapDelete', 'DELETE'],
  ['MapMethods', 'ANY'],
]);
const CLIENT_METHODS = new Map([
  ['GetAsync', 'GET'],
  ['GetFromJsonAsync', 'GET'],
  ['GetStringAsync', 'GET'],
  ['GetStreamAsync', 'GET'],
  ['GetByteArrayAsync', 'GET'],
  ['PostAsync', 'POST'],
  ['PostAsJsonAsync', 'POST'],
  ['PutAsync', 'PUT'],
  ['PutAsJsonAsync', 'PUT'],
  ['PatchAsync', 'PATCH'],
  ['PatchAsJsonAsync', 'PATCH'],
  ['DeleteAsync', 'DELETE'],
  ['DeleteFromJsonAsync', 'DELETE'],
]);
const HANDLER_TYPES = new Set(['lambda_expression', 'anonymous_method_expression', 'identifier', 'member_access_expression']);
const STRING_TYPES = new Set([
  'string_literal',
  'verbatim_string_literal',
  'raw_string_literal',
  'interpolated_string_expression',
]);
/** Parents that continue a method chain (`app.MapGet(...).WithName(...)`, `await x.Y()`). */
const CHAIN_PARENTS = new Set([
  'invocation_expression',
  'member_access_expression',
  'await_expression',
  'parenthesized_expression',
]);
const INTERFACE_NAME = /^I[A-Z]/;
/** Route-group calls that return the same group (`app.MapGroup("/api").WithTags("api")`). */
const GROUP_PASSTHROUGH = new Set([
  'WithTags',
  'WithGroupName',
  'WithOpenApi',
  'WithMetadata',
  'WithDescription',
  'WithSummary',
  'RequireAuthorization',
  'AllowAnonymous',
  'RequireCors',
  'RequireRateLimiting',
  'DisableRateLimiting',
  'AddEndpointFilter',
  'DisableAntiforgery',
  'CacheOutput',
  'ExcludeFromDescription',
]);
/** Parameter types that routes can be registered on relative to the caller (a `WebApplication` is the root). */
const ROUTE_BUILDER = /(?:EndpointRouteBuilder|RouteGroupBuilder)$/;

/** Extracts symbols, imports, calls, heritage and HTTP routes from a C# tree. */
export function extractCSharp(root: SyntaxNode): FileExtraction {
  return new CSharpExtractor().run(root);
}

/** Declared types of names in scope; `member` scopes hold parameters and locals, the rest fields. */
interface VarScope {
  member: boolean;
  types: Map<string, string>;
}

interface Controller {
  /** Class name without the `Controller` suffix, for `[controller]`. */
  name: string;
  prefix: string;
}

interface Context {
  /** Qualified name of the symbol owning calls here. */
  owner: string | undefined;
  /** Qualified name of the enclosing type. */
  type: string | undefined;
  typeExported: boolean;
  inInterface: boolean;
  controller: Controller | undefined;
  scopes: VarScope[];
  /** The enclosing method takes a route builder as its first parameter: routes on it are relative to where it is called. */
  mount: { method: string; param: string } | undefined;
}

/** A route group expression: its prefix, and the method whose route-builder parameter it starts from. */
interface Group {
  prefix: string;
  mount?: string;
}

class CSharpExtractor {
  private readonly out = emptyExtraction();
  private readonly names = new Set<string>();
  private readonly seenCalls = new Set<string>();
  /** `var api = app.MapGroup("/api")` → `api` → `/api`. */
  private readonly groups = new Map<string, Group>();
  private readonly mounts: RouteMount[] = [];

  run(root: SyntaxNode): FileExtraction {
    this.walk(root, {
      owner: undefined,
      type: undefined,
      typeExported: false,
      inInterface: false,
      controller: undefined,
      scopes: [],
      mount: undefined,
    });
    if (this.mounts.length) this.out.mounts = this.mounts;
    return this.out;
  }

  private walk(node: SyntaxNode, ctx: Context): void {
    switch (node.type) {
      case 'ERROR':
      case 'attribute_list':
        return;
      case 'using_directive':
        this.addUsing(node);
        return;
      case 'method_declaration':
        this.visitMethod(node, ctx);
        return;
      case 'field_declaration':
        this.visitConstants(node, ctx);
        break;
      case 'invocation_expression':
        this.visitInvocation(node, ctx);
        return;
      case 'object_creation_expression':
        this.visitCreation(node, ctx);
        break;
      case 'variable_declarator':
        this.trackGroup(node, ctx);
        break;
      default:
        if (TYPE_KINDS.has(node.type)) {
          this.visitType(node, ctx);
          return;
        }
        if (MEMBER_SCOPES.has(node.type)) ctx = withScope(ctx, memberScope(node));
    }
    this.walkChildren(node, ctx);
  }

  private walkChildren(node: SyntaxNode, ctx: Context): void {
    for (const child of namedChildren(node)) this.walk(child, ctx);
  }

  // ---- symbols ----

  private visitType(node: SyntaxNode, ctx: Context): void {
    const id = node.childForFieldName('name')?.text;
    const kind = TYPE_KINDS.get(node.type);
    if (!id || !kind) {
      this.walkChildren(node, ctx);
      return;
    }
    const name = ctx.type ? `${ctx.type}.${id}` : id;
    // Top-level types default to `internal`; nested ones to `private` (public inside interfaces).
    const exported = ctx.type
      ? ctx.typeExported && isAccessible(node, ctx.inInterface)
      : isAccessible(node, true);
    this.addSymbol(name, kind, node, exported);
    this.addHeritage(name, node);
    const prefix = attributes(node).find((a) => a.name === 'Route' || a.name === 'RoutePrefix')?.template;
    this.walkChildren(node, {
      owner: name,
      type: name,
      typeExported: exported,
      inInterface: node.type === 'interface_declaration',
      controller: { name: id.replace(/Controller$/, ''), prefix: prefix ?? '' },
      scopes: [{ member: false, types: typeScope(node) }, ...ctx.scopes],
      mount: undefined,
    });
  }

  private visitMethod(node: SyntaxNode, ctx: Context): void {
    const id = node.childForFieldName('name')?.text;
    if (!id || !ctx.type) {
      this.walkChildren(node, ctx);
      return;
    }
    const name = `${ctx.type}.${id}`;
    const exported = ctx.typeExported && isAccessible(node, ctx.inInterface);
    const http = ctx.controller ? actionRoute(node, id, ctx.controller) : undefined;
    this.addSymbol(name, http ? 'route' : 'method', node, exported, http);
    const builder = routeBuilderParam(node);
    this.walkChildren(node, {
      ...withScope(ctx, memberScope(node)),
      owner: name,
      mount: builder ? { method: id, param: builder } : undefined,
    });
  }

  /**
   * Public constants (`const`, or `static readonly` with a literal value) become
   * `variable` symbols whose doc carries the value, so catalogs such as
   * permission codes, route names or settings keys are searchable.
   */
  private visitConstants(node: SyntaxNode, ctx: Context): void {
    if (!ctx.type) return;
    const modifiers = namedChildren(node)
      .filter((c) => c.type === 'modifier')
      .map((c) => c.text);
    const constant = modifiers.includes('const') || (modifiers.includes('static') && modifiers.includes('readonly'));
    if (!constant || !(ctx.typeExported && isAccessible(node, ctx.inInterface))) return;
    const declaration = namedChildren(node).find((c) => c.type === 'variable_declaration');
    for (const declarator of declaration ? namedChildren(declaration) : []) {
      if (declarator.type !== 'variable_declarator') continue;
      const id = declarator.childForFieldName('name')?.text ?? namedChildren(declarator)[0]?.text;
      const value = namedChildren(declarator).find((c) => /literal$/.test(c.type) && c.type !== 'null_literal');
      // `static readonly` only counts with a literal value (not lists, services or computed values).
      if (!id || (!modifiers.includes('const') && !value)) continue;
      const name = `${ctx.type}.${id}`;
      if (this.names.has(name)) continue;
      this.names.add(name);
      this.out.symbols.push({
        name,
        kind: 'variable',
        range: lineRange(node),
        exported: true,
        ...(value && { doc: `= ${value.text.length > 120 ? `${value.text.slice(0, 117)}...` : value.text}` }),
      });
    }
  }

  private addSymbol(name: string, kind: SymbolKind, node: SyntaxNode, exported: boolean, http?: HttpEndpoint): void {
    if (this.names.has(name)) return;
    this.names.add(name);
    this.out.symbols.push({ name, kind, range: lineRange(node), exported, ...(http ? { http } : {}) });
  }

  /** `name`, or `name (2)`, `name (3)`... when already taken in this file. */
  private uniqueName(name: string): string {
    if (!this.names.has(name)) return name;
    let n = 2;
    while (this.names.has(`${name} (${n})`)) n++;
    return `${name} (${n})`;
  }

  // ---- imports ----

  private addUsing(node: SyntaxNode): void {
    if (node.childForFieldName('name')) return; // `using A = B;` aliases
    const target = namedChildren(node).find((c) => c.type === 'qualified_name' || c.type === 'identifier');
    if (target) this.out.imports.push({ specifier: target.text, bindings: [], line: line(node) });
  }

  // ---- calls, minimal APIs and requests ----

  private visitInvocation(node: SyntaxNode, ctx: Context): void {
    const fn = node.childForFieldName('function');
    const target = fn ? callTarget(fn) : undefined;
    if (target && ctx.owner) this.addCall(ctx, target, node);

    // Any receiver counts for client calls (`_factory.CreateClient().GetAsync(...)`).
    const member = fn ? memberName(fn) : undefined;
    const method = member ? CLIENT_METHODS.get(member) : undefined;
    const url = method ? firstStringArg(node) : undefined;
    if (method && url !== undefined) this.addRequest(ctx, method, url, node);

    const handler = this.addMinimalRoute(node, fn, member, ctx);
    if (handler) this.addHandlerCall(handler, ctx);
    else if (fn) this.addMount(node, fn, ctx);
    for (const child of namedChildren(node)) {
      if (child.type !== 'argument_list') {
        this.walk(child, ctx);
        continue;
      }
      for (const arg of namedChildren(child)) {
        const value = argValue(arg);
        if (handler && value?.id === handler.node.id) {
          this.walk(value, { ...withScope(ctx, memberScope(value)), owner: handler.name });
        } else {
          this.walk(arg, ctx);
        }
      }
    }
  }

  private visitCreation(node: SyntaxNode, ctx: Context): void {
    const type = node.childForFieldName('type');
    const callee = type ? typeName(type) : undefined;
    if (!callee || !ctx.owner) return;
    this.addCall(ctx, { callee }, node);
    if (callee !== 'HttpRequestMessage') return;
    // `new HttpRequestMessage(HttpMethod.Post, "url")`
    const [methodArg, urlArg] = callArgs(node);
    const url = urlArg ? stringValue(urlArg) : undefined;
    if (url !== undefined) this.addRequest(ctx, methodArg ? requestMethod(methodArg) : 'GET', url, node);
  }

  private addCall(ctx: Context, target: CallTarget, node: SyntaxNode): void {
    const caller = ctx.owner;
    if (!caller) return;
    const key = `${caller}\0${target.callee}\0${target.object ?? ''}`;
    if (this.seenCalls.has(key)) return;
    this.seenCalls.add(key);
    const objectType =
      target.object !== undefined && target.object !== 'this'
        ? lookupType(ctx.scopes, target.object, target.viaThis === true)
        : undefined;
    this.out.calls.push({
      caller,
      callee: target.callee,
      ...(target.object !== undefined ? { object: target.object } : {}),
      ...(objectType !== undefined ? { objectType } : {}),
      line: line(node),
    });
  }

  private addRequest(ctx: Context, method: string, url: string, node: SyntaxNode): void {
    if (ctx.owner) this.out.requests.push({ caller: ctx.owner, method, url, line: line(node) });
  }

  /** `app.MapGet("/x", handler)` → a `GET /x` route symbol; returns the handler that owns its calls. */
  private addMinimalRoute(
    node: SyntaxNode,
    fn: SyntaxNode | null,
    callee: string | undefined,
    ctx: Context,
  ): { name: string; node: SyntaxNode } | undefined {
    const method = callee ? MINIMAL_API.get(callee) : undefined;
    const receiver = memberReceiver(fn);
    const args = callArgs(node);
    const template = args[0] ? stringValue(args[0]) : undefined;
    const handler = args.at(-1);
    if (!method || !receiver || template === undefined || args.length < 2 || !handler) return undefined;
    if (!HANDLER_TYPES.has(handler.type)) return undefined;
    const group = this.groupOf(receiver, ctx);
    const path = joinPath(group?.prefix ?? '', template);
    const name = this.uniqueName(`${method} ${path}`);
    this.addSymbol(name, 'route', statementOf(node), false, { method, path, ...(group?.mount && { mount: group.mount }) });
    return { name, node: handler };
  }

  /** A method-group handler (`MapDelete("/x", Handlers.Delete)`) is called by its route. */
  private addHandlerCall(handler: { name: string; node: SyntaxNode }, ctx: Context): void {
    if (handler.node.type !== 'identifier' && handler.node.type !== 'member_access_expression') return;
    const target = callTarget(handler.node);
    if (!target) return;
    // A bare method name is a method of the enclosing type; the route itself sits outside it.
    const type = ctx.type?.split('.').at(-1);
    if (target.object === undefined && type) target.object = type;
    this.addCall({ ...ctx, owner: handler.name }, target, handler.node);
  }

  /** `api.MapOrders()` or `MapOrders(api)` with `api` a route group: routes `MapOrders` registers live under it. */
  private addMount(node: SyntaxNode, fn: SyntaxNode, ctx: Context): void {
    const callee = fn.type === 'identifier' ? fn.text : (memberName(fn) ?? callTarget(fn)?.callee);
    if (!callee || callee === 'MapGroup' || MINIMAL_API.has(callee) || GROUP_PASSTHROUGH.has(callee)) return;
    const receiver = memberReceiver(fn);
    const first = callArgs(node)[0];
    const group = (receiver && this.groupOf(receiver, ctx)) ?? (first && this.groupOf(first, ctx));
    if (!group) return;
    const mount: RouteMount = { method: callee, prefix: joinPath(group.prefix, '') };
    if (group.mount) mount.from = group.mount;
    if (!this.mounts.some((m) => m.method === mount.method && m.prefix === mount.prefix && m.from === mount.from)) {
      this.mounts.push(mount);
    }
  }

  private trackGroup(declarator: SyntaxNode, ctx: Context): void {
    const name = declarator.childForFieldName('name')?.text;
    const value = namedChildren(declarator).at(-1);
    if (!name || value?.type !== 'invocation_expression') return;
    const group = this.groupOf(value, ctx);
    if (group) this.groups.set(name, group);
  }

  /**
   * The route group an expression stands for: a tracked `MapGroup` variable, the
   * enclosing method's route-builder parameter, or a `x.MapGroup("/p")` call.
   */
  private groupOf(node: SyntaxNode, ctx: Context): Group | undefined {
    if (node.type === 'identifier') {
      if (ctx.mount?.param === node.text) return { prefix: '', mount: ctx.mount.method };
      return this.groups.get(node.text);
    }
    if (node.type !== 'invocation_expression') return undefined;
    const fn = node.childForFieldName('function');
    if (fn?.type !== 'member_access_expression') return undefined;
    const member = fn.childForFieldName('name')?.text;
    const receiver = fn.childForFieldName('expression');
    if (member && receiver && GROUP_PASSTHROUGH.has(member)) return this.groupOf(receiver, ctx);
    if (member !== 'MapGroup') return undefined;
    const first = callArgs(node)[0];
    const prefix = first ? stringValue(first) : undefined;
    if (prefix === undefined || !receiver) return undefined;
    const base = this.groupOf(receiver, ctx);
    return { prefix: joinPath(base?.prefix ?? '', prefix), ...(base?.mount && { mount: base.mount }) };
  }

  // ---- heritage ----

  private addHeritage(symbol: string, node: SyntaxNode): void {
    const bases = namedChildren(node).find((c) => c.type === 'base_list');
    if (!bases) return;
    for (const base of namedChildren(bases)) {
      const target = typeName(base);
      if (!target) continue;
      const relation =
        node.type !== 'interface_declaration' && INTERFACE_NAME.test(target) ? 'implements' : 'extends';
      this.out.heritage.push({ symbol, relation, target });
    }
  }
}

// ---- helpers ----

function line(node: SyntaxNode): number {
  return node.startPosition.row + 1;
}

function withScope(ctx: Context, types: Map<string, string>): Context {
  return { ...ctx, scopes: [{ member: true, types }, ...ctx.scopes] };
}

function modifiers(node: SyntaxNode): string[] {
  return namedChildren(node)
    .filter((c) => c.type === 'modifier')
    .map((c) => c.text);
}

/** `public`/`internal` → true; `private`/`protected` → false; no access modifier → `fallback`. */
function isAccessible(node: SyntaxNode, fallback: boolean): boolean {
  const mods = modifiers(node);
  if (mods.includes('public') || mods.includes('internal')) return true;
  if (mods.includes('private') || mods.includes('protected')) return false;
  return fallback;
}

/** Simple type name: generics, nullability and namespace qualification dropped. */
function typeName(node: SyntaxNode): string | undefined {
  switch (node.type) {
    case 'identifier':
    case 'predefined_type':
      return node.text;
    case 'generic_name':
      return namedChildren(node).find((c) => c.type === 'identifier')?.text;
    case 'qualified_name':
    case 'alias_qualified_name': {
      const name = node.childForFieldName('name');
      return name ? typeName(name) : undefined;
    }
    case 'nullable_type':
    case 'primary_constructor_base_type': {
      const inner = node.childForFieldName('type') ?? namedChildren(node)[0];
      return inner ? typeName(inner) : undefined;
    }
    default:
      return undefined;
  }
}

function addTyped(types: Map<string, string>, typeNode: SyntaxNode | null, nameNode: SyntaxNode | null): void {
  if (!typeNode || nameNode?.type !== 'identifier' || types.has(nameNode.text)) return;
  const type = typeName(typeNode);
  if (type) types.set(nameNode.text, type);
}

/** Variables declared in a variable_declaration (`Foo a, b;`); `var` gives no type. */
function addDeclaration(types: Map<string, string>, declaration: SyntaxNode): void {
  const type = declaration.childForFieldName('type');
  if (!type || type.type === 'implicit_type') return;
  for (const declarator of namedChildren(declaration)) {
    if (declarator.type === 'variable_declarator') addTyped(types, type, declarator.childForFieldName('name'));
  }
}

/** Fields, properties and primary-constructor parameters of a type. */
function typeScope(node: SyntaxNode): Map<string, string> {
  const types = new Map<string, string>();
  for (const param of namedChildren(namedChildren(node).find((c) => c.type === 'parameter_list') ?? node)) {
    if (param.type === 'parameter') addTyped(types, param.childForFieldName('type'), param.childForFieldName('name'));
  }
  const body = node.childForFieldName('body');
  for (const member of body ? namedChildren(body) : []) {
    if (member.type === 'property_declaration') {
      addTyped(types, member.childForFieldName('type'), member.childForFieldName('name'));
    } else if (member.type === 'field_declaration') {
      const declaration = namedChildren(member).find((c) => c.type === 'variable_declaration');
      if (declaration) addDeclaration(types, declaration);
    }
  }
  return types;
}

/** Parameters and explicitly typed locals anywhere inside a member, lambda or local function. */
function memberScope(node: SyntaxNode): Map<string, string> {
  const types = new Map<string, string>();
  const visit = (n: SyntaxNode): void => {
    if (n.type === 'parameter' || n.type === 'declaration_expression') {
      addTyped(types, n.childForFieldName('type'), n.childForFieldName('name'));
    } else if (n.type === 'variable_declaration') {
      addDeclaration(types, n);
    } else if (n.type === 'foreach_statement') {
      const type = n.childForFieldName('type');
      if (type?.type !== 'implicit_type') addTyped(types, type, n.childForFieldName('left'));
    }
    for (const child of namedChildren(n)) visit(child);
  };
  visit(node);
  return types;
}

/** Declared type of `name`: locals and parameters first, then fields (only fields for `this.x`). */
function lookupType(scopes: VarScope[], name: string, fieldsOnly: boolean): string | undefined {
  for (const scope of scopes) {
    if (fieldsOnly && scope.member) continue;
    const type = scope.types.get(name);
    if (type) return type;
  }
  return undefined;
}

interface CallTarget {
  callee: string;
  object?: string;
  /** The receiver was written `this.x`. */
  viaThis?: boolean;
}

/** `Foo()`, `obj.Bar()`, `this.Bar()`, `this._x.Bar()`, `obj?.Bar()`; undefined for other shapes. */
function callTarget(fn: SyntaxNode): CallTarget | undefined {
  if (fn.type === 'identifier') return fn.text === 'nameof' ? undefined : { callee: fn.text };
  if (fn.type === 'generic_name') return simpleCallee(fn);
  const receiver =
    fn.type === 'member_access_expression'
      ? fn.childForFieldName('expression')
      : fn.type === 'conditional_access_expression'
        ? fn.childForFieldName('condition')
        : null;
  const callee = memberName(fn);
  if (!callee || !receiver) return undefined;
  if (receiver.type === 'identifier' || receiver.type === 'this') return { callee, object: receiver.text };
  if (receiver.type === 'member_access_expression' && receiver.childForFieldName('expression')?.type === 'this') {
    const field = receiver.childForFieldName('name');
    if (field?.type === 'identifier') return { callee, object: field.text, viaThis: true };
  }
  return undefined; // base.M(), a.b.C(), F().G()...
}

/** Member name of `x.Name(...)` / `x?.Name(...)`, generic arguments dropped. */
function memberName(fn: SyntaxNode): string | undefined {
  const nameNode =
    fn.type === 'member_access_expression'
      ? fn.childForFieldName('name')
      : fn.type === 'conditional_access_expression'
        ? namedChildren(fn).find((c) => c.type === 'member_binding_expression')?.childForFieldName('name')
        : undefined;
  return nameNode ? simpleCallee(nameNode)?.callee : undefined;
}

function simpleCallee(node: SyntaxNode): CallTarget | undefined {
  const name = node.type === 'generic_name' ? namedChildren(node).find((c) => c.type === 'identifier') : node;
  return name?.type === 'identifier' ? { callee: name.text } : undefined;
}

/** Receiver of a member call (`app` in `app.MapGet(...)`). */
function memberReceiver(fn: SyntaxNode | null): SyntaxNode | undefined {
  if (fn?.type !== 'member_access_expression') return undefined;
  return fn.childForFieldName('expression') ?? undefined;
}

/** Expression of an `argument` node (skipping `name:` labels and `ref`/`out`). */
function argValue(arg: SyntaxNode): SyntaxNode | undefined {
  return namedChildren(arg).at(-1);
}

function callArgs(call: SyntaxNode): SyntaxNode[] {
  const list = call.childForFieldName('arguments') ?? namedChildren(call).find((c) => c.type === 'argument_list');
  if (!list) return [];
  return namedChildren(list)
    .filter((a) => a.type === 'argument')
    .map(argValue)
    .filter((v): v is SyntaxNode => v !== undefined);
}

function firstStringArg(call: SyntaxNode): string | undefined {
  const first = callArgs(call)[0];
  return first ? stringValue(first) : undefined;
}

/** Content of a string literal; interpolations become `{}`. Undefined for non-literals. */
function stringValue(node: SyntaxNode): string | undefined {
  if (!STRING_TYPES.has(node.type)) return undefined;
  if (node.type === 'string_literal') return node.text.slice(1, -1);
  if (node.type === 'verbatim_string_literal') return node.text.slice(2, -1);
  if (node.type === 'raw_string_literal') return node.text.replace(/^"+/, '').replace(/"+$/, '');
  let text = '';
  for (const child of node.children) {
    if (!child) continue;
    if (child.type === 'interpolation') text += '{}';
    else if (child.isNamed && child.type !== 'interpolation_start' && child.type !== 'interpolation_quote') {
      text += child.text;
    }
  }
  return text;
}

/** `HttpMethod.Post` → `POST`; `new HttpMethod("PATCH")` → `PATCH`; otherwise `GET`. */
function requestMethod(node: SyntaxNode): string {
  if (node.type === 'member_access_expression') {
    return node.childForFieldName('name')?.text.toUpperCase() ?? 'GET';
  }
  if (node.type === 'object_creation_expression') {
    const first = callArgs(node)[0];
    const literal = first ? stringValue(first) : undefined;
    if (literal) return literal.toUpperCase();
  }
  return 'GET';
}

/** The statement holding a call chain, or the call itself when it is not a statement. */
function statementOf(call: SyntaxNode): SyntaxNode {
  let top = call;
  while (top.parent && CHAIN_PARENTS.has(top.parent.type)) top = top.parent;
  return top.parent?.type === 'expression_statement' ? top.parent : call;
}

// ---- ASP.NET attribute routing ----

interface Attribute {
  /** Simple name without namespace or `Attribute` suffix: `HttpGet`, `Route`. */
  name: string;
  /** First positional (or `template:`) string argument. */
  template?: string;
}

function attributes(node: SyntaxNode): Attribute[] {
  const result: Attribute[] = [];
  for (const list of namedChildren(node)) {
    if (list.type !== 'attribute_list') continue;
    for (const attr of namedChildren(list)) {
      const nameNode = attr.childForFieldName('name');
      const name = nameNode ? typeName(nameNode)?.replace(/Attribute$/, '') : undefined;
      if (!name) continue;
      const template = attributeTemplate(attr);
      result.push({ name, ...(template !== undefined ? { template } : {}) });
    }
  }
  return result;
}

function attributeTemplate(attr: SyntaxNode): string | undefined {
  const args = namedChildren(attr).find((c) => c.type === 'attribute_argument_list');
  for (const arg of args ? namedChildren(args) : []) {
    const parts = namedChildren(arg);
    const value = parts.at(-1);
    if (!value || value.type === 'assignment_expression') continue; // `Name = "x"`, `Order = 1`
    // `template: "x"` names its argument; other labels are not the template.
    if (parts.length > 1 && parts[0]?.text !== 'template') continue;
    return stringValue(value);
  }
  return undefined;
}

/** HTTP endpoint of a controller action from its `[HttpX]` / `[Route]` attributes. */
function actionRoute(node: SyntaxNode, action: string, controller: Controller): HttpEndpoint | undefined {
  const attrs = attributes(node);
  const verb = attrs.find((a) => VERB_ATTRIBUTES.has(a.name));
  const route = attrs.find((a) => a.name === 'Route');
  if (!verb && !route) return undefined;
  const method = verb ? (VERB_ATTRIBUTES.get(verb.name) ?? 'ANY') : 'ANY';
  const template = verb?.template ?? route?.template ?? '';
  const absolute = template.startsWith('/') || template.startsWith('~/');
  const raw = absolute ? template.replace(/^~/, '') : joinPath(controller.prefix, template);
  const path = raw.replace(/\[controller\]/gi, controller.name).replace(/\[action\]/gi, action);
  return { method, path: joinPath(path, '') };
}

/** Name of a method's first parameter when its type is a route builder (`this IEndpointRouteBuilder app`). */
function routeBuilderParam(method: SyntaxNode): string | undefined {
  const list = method.childForFieldName('parameters') ?? namedChildren(method).find((c) => c.type === 'parameter_list');
  const first = list ? namedChildren(list).find((c) => c.type === 'parameter') : undefined;
  const type = first?.childForFieldName('type');
  const name = first?.childForFieldName('name');
  const typeText = type ? typeName(type) : undefined;
  return typeText && ROUTE_BUILDER.test(typeText) && name?.type === 'identifier' ? name.text : undefined;
}

/** Joins route segments: leading `/`, collapsed slashes, no trailing slash (root stays `/`). */
export function joinPath(prefix: string, template: string): string {
  const path = `/${prefix}/${template}`.replace(/\/+/g, '/');
  return path.length > 1 ? path.replace(/\/$/, '') : path;
}
