import type { SymbolKind } from '../../graph/schema.js';
import { lineRange, namedChildren, type SyntaxNode } from '../parser.js';
import { emptyExtraction, type FileExtraction, type HttpEndpoint } from '../types.js';

const TYPE_KINDS = new Map<string, SymbolKind>([
  ['class_declaration', 'class'],
  ['trait_declaration', 'class'],
  ['interface_declaration', 'interface'],
  ['enum_declaration', 'type'],
]);
const CALL_TYPES = new Set([
  'function_call_expression',
  'member_call_expression',
  'nullsafe_member_call_expression',
  'scoped_call_expression',
]);
const MEMBER_CALLS = new Set(['member_call_expression', 'nullsafe_member_call_expression']);
const MEMBER_ACCESS = new Set(['member_access_expression', 'nullsafe_member_access_expression']);
const CLOSURES = new Set(['anonymous_function', 'arrow_function']);
const REQUIRES = new Set(['require_expression', 'require_once_expression', 'include_expression', 'include_once_expression']);
/** Parents that continue a call chain (`Route::get(...)->name('x')`). */
const CHAIN_PARENTS = new Set([...CALL_TYPES, ...MEMBER_ACCESS, 'parenthesized_expression']);
/** Laravel `Route::verb(...)`. */
const ROUTE_VERBS = new Map([
  ['get', 'GET'],
  ['post', 'POST'],
  ['put', 'PUT'],
  ['patch', 'PATCH'],
  ['delete', 'DELETE'],
  ['options', 'OPTIONS'],
  ['any', 'ANY'],
]);
/** `Route::resource('photos', PhotoController::class)`: action, method, path suffix (`*` is the parameter). */
const RESOURCE_ACTIONS: [string, string, string][] = [
  ['index', 'GET', ''],
  ['create', 'GET', '/create'],
  ['store', 'POST', ''],
  ['show', 'GET', '/*'],
  ['edit', 'GET', '/*/edit'],
  ['update', 'PUT', '/*'],
  ['destroy', 'DELETE', '/*'],
];
const API_RESOURCE_SKIP = new Set(['create', 'edit']);
/** Client methods of the Laravel `Http` facade and Guzzle. */
const CLIENT_VERBS = new Map([
  ['get', 'GET'],
  ['post', 'POST'],
  ['put', 'PUT'],
  ['patch', 'PATCH'],
  ['delete', 'DELETE'],
  ['head', 'HEAD'],
  ['options', 'OPTIONS'],
]);
const CLIENT_RECEIVER = /^(client|http|\w*Client)$/i;
const CLIENT_TYPES = new Set(['Client', 'ClientInterface', 'GuzzleClient']);
const MAGIC = /^__[a-zA-Z]/;

/** Extracts symbols, imports, calls, heritage, HTTP routes and requests from a PHP tree. */
export function extractPhp(root: SyntaxNode): FileExtraction {
  return new PhpExtractor().run(root);
}

/** Declared types of variables; `member` scopes hold parameters and locals, the rest properties. */
interface VarScope {
  member: boolean;
  types: Map<string, string>;
}

interface Context {
  /** Qualified name of the symbol owning calls here. */
  owner: string | undefined;
  /** Name of the enclosing class, trait, interface or enum. */
  type: string | undefined;
  /** Base class of the enclosing class (`parent::`). */
  parent: string | undefined;
  /** Symfony class-level `#[Route('/api')]` prefix. */
  routePrefix: string;
  /** Laravel `Route::prefix('api')->group(...)` prefix. */
  groupPrefix: string;
  scopes: VarScope[];
}

interface CallTarget {
  callee: string;
  object?: string;
  objectType?: string;
}

class PhpExtractor {
  private readonly out = emptyExtraction();
  private readonly names = new Set<string>();
  private readonly seenCalls = new Set<string>();

  run(root: SyntaxNode): FileExtraction {
    this.walk(root, {
      owner: undefined,
      type: undefined,
      parent: undefined,
      routePrefix: '',
      groupPrefix: '',
      scopes: [],
    });
    return this.out;
  }

  private walk(node: SyntaxNode, ctx: Context): void {
    // ERROR nodes are walked: tree-sitter often wraps whole valid declarations in one (e.g. the root).
    switch (node.type) {
      case 'comment':
      case 'text':
      case 'attribute_list':
        return;
      case 'namespace_use_declaration':
        this.addUse(node);
        return;
      case 'method_declaration':
        this.visitMethod(node, ctx);
        return;
      case 'function_definition':
        this.visitFunction(node, ctx);
        return;
      case 'const_declaration':
        this.visitConstants(node, ctx);
        return;
      case 'anonymous_class':
        // Its methods belong to no named type: keep their calls with the enclosing symbol.
        this.walkChildren(node, { ...ctx, type: undefined });
        return;
      case 'object_creation_expression':
        this.visitCreation(node, ctx);
        break;
      default:
        if (TYPE_KINDS.has(node.type)) {
          this.visitType(node, ctx);
          return;
        }
        if (REQUIRES.has(node.type)) this.addRequire(node);
        if (CALL_TYPES.has(node.type)) {
          this.visitCall(node, ctx);
          return;
        }
        if (CLOSURES.has(node.type)) ctx = withScope(ctx, memberScope(node));
    }
    this.walkChildren(node, ctx);
  }

  private walkChildren(node: SyntaxNode, ctx: Context): void {
    for (const child of namedChildren(node)) this.walk(child, ctx);
  }

  // ---- symbols ----

  private visitType(node: SyntaxNode, ctx: Context): void {
    const name = node.childForFieldName('name')?.text;
    const kind = TYPE_KINDS.get(node.type);
    if (!name || !kind) {
      this.walkChildren(node, ctx);
      return;
    }
    this.addSymbol(name, kind, node, true);
    const parent = this.addHeritage(name, node);
    const prefix = routeAttribute(node)?.path ?? '';
    this.walkChildren(node, {
      owner: name,
      type: name,
      parent,
      routePrefix: prefix,
      groupPrefix: ctx.groupPrefix,
      scopes: [{ member: false, types: typeScope(node) }],
    });
  }

  private visitMethod(node: SyntaxNode, ctx: Context): void {
    const id = node.childForFieldName('name')?.text;
    const scoped = withScope(ctx, memberScope(node));
    if (!id || !ctx.type || MAGIC.test(id)) {
      // Constructors and other magic methods: their calls go to the type.
      this.walkChildren(node, scoped);
      return;
    }
    const name = `${ctx.type}.${id}`;
    const route = routeAttribute(node);
    const http: HttpEndpoint | undefined = route
      ? { method: route.method, path: joinPath(ctx.routePrefix, route.path) }
      : undefined;
    this.addSymbol(name, http ? 'route' : 'method', node, isPublic(node), http);
    this.walkChildren(node, { ...scoped, owner: name });
  }

  private visitFunction(node: SyntaxNode, ctx: Context): void {
    const name = node.childForFieldName('name')?.text;
    const scoped = withScope(ctx, memberScope(node));
    if (!name || ctx.owner) {
      this.walkChildren(node, scoped); // nested functions are not reported
      return;
    }
    this.addSymbol(name, 'function', node, true);
    this.walkChildren(node, { ...scoped, owner: name });
  }

  /** Public class constants and top-level `const` become `variable` symbols whose doc carries the value. */
  private visitConstants(node: SyntaxNode, ctx: Context): void {
    if (ctx.owner !== ctx.type || !isPublic(node)) return;
    for (const element of namedChildren(node)) {
      if (element.type !== 'const_element') continue;
      const [id, value] = namedChildren(element);
      if (id?.type !== 'name') continue;
      this.addVariable(ctx.type ? `${ctx.type}.${id.text}` : id.text, node, value);
    }
  }

  /** `define('NAME', 'value')` at top level. */
  private visitDefine(node: SyntaxNode, ctx: Context): void {
    if (ctx.owner || ctx.type) return;
    const [nameArg, value] = callArgs(node);
    const name = nameArg ? stringValue(nameArg) : undefined;
    if (name && /^\w+$/.test(name)) this.addVariable(name, statementOf(node), value);
  }

  private addVariable(name: string, node: SyntaxNode, value: SyntaxNode | undefined): void {
    if (this.names.has(name)) return;
    this.names.add(name);
    const literal = value && isLiteral(value) ? value.text : undefined;
    this.out.symbols.push({
      name,
      kind: 'variable',
      range: lineRange(node),
      exported: true,
      ...(literal !== undefined && { doc: `= ${literal.length > 120 ? `${literal.slice(0, 117)}...` : literal}` }),
    });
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

  /** `use A\B;`, `use A\B as C;`, `use A\{B, C as D};`, `use function A\f;`, `use const A\X;`. */
  private addUse(node: SyntaxNode): void {
    const group = node.childForFieldName('body');
    const prefix = group ? namedChildren(node).find((c) => c.type === 'namespace_name')?.text : undefined;
    const clauses = namedChildren(group ?? node).filter((c) => c.type === 'namespace_use_clause');
    for (const clause of clauses) {
      const alias = clause.childForFieldName('alias');
      const target = namedChildren(clause).find((c) => c.type === 'qualified_name' || c.type === 'name');
      if (!target) continue;
      const specifier = trimSlash(prefix ? `${prefix}\\${target.text}` : target.text);
      const imported = lastSegment(specifier);
      this.out.imports.push({
        specifier,
        bindings: [{ local: alias?.text ?? imported, imported }],
        line: line(node),
      });
    }
  }

  /** `require 'x.php'`, `include_once __DIR__ . '/x.php'` (→ `./x.php`). */
  private addRequire(node: SyntaxNode): void {
    const arg = namedChildren(node)[0];
    const specifier = arg ? requirePath(arg) : undefined;
    if (specifier) this.out.imports.push({ specifier, bindings: [], line: line(node) });
  }

  // ---- calls, routes and requests ----

  private visitCall(node: SyntaxNode, ctx: Context): void {
    const target = callTarget(node, ctx);
    if (target) this.addCall(ctx, target, node);
    if (node.type === 'function_call_expression' && target?.callee === 'define') this.visitDefine(node, ctx);
    this.addRequestOf(node, ctx, target);

    const route = this.addLaravelRoute(node, ctx);
    const group = route ? undefined : groupOf(node);
    for (const child of namedChildren(node)) {
      if (child.type !== 'arguments') {
        this.walk(child, ctx);
        continue;
      }
      for (const arg of namedChildren(child)) {
        const value = argValue(arg);
        if (route && value?.id === route.handler.id) {
          this.walk(value, { ...ctx, owner: route.name });
        } else if (group && value?.id === group.closure.id) {
          this.walk(value, { ...ctx, groupPrefix: joinPath(ctx.groupPrefix, group.prefix) });
        } else {
          this.walk(arg, ctx);
        }
      }
    }
  }

  private visitCreation(node: SyntaxNode, ctx: Context): void {
    const type = namedChildren(node)[0];
    const callee = type ? typeName(type) : undefined;
    if (callee && callee !== 'self' && callee !== 'static') this.addCall(ctx, { callee }, node);
  }

  private addCall(ctx: Context, target: CallTarget, node: SyntaxNode, owner = ctx.owner): void {
    if (!owner || MAGIC.test(target.callee)) return;
    const key = `${owner}\0${target.callee}\0${target.object ?? ''}`;
    if (this.seenCalls.has(key)) return;
    this.seenCalls.add(key);
    this.out.calls.push({
      caller: owner,
      callee: target.callee,
      ...(target.object !== undefined ? { object: target.object } : {}),
      ...(target.objectType !== undefined ? { objectType: target.objectType } : {}),
      line: line(node),
    });
  }

  /** Laravel `Http::get(url)` / `Http::withToken(t)->post(url)`, Guzzle `$client->get(url)`, `file_get_contents('http…')`. */
  private addRequestOf(node: SyntaxNode, ctx: Context, target: CallTarget | undefined): void {
    const callee = (target?.callee ?? node.childForFieldName('name')?.text ?? '').toLowerCase();
    if (!ctx.owner || !callee) return;
    const args = callArgs(node);
    let method: string | undefined;
    let urlArg: SyntaxNode | undefined = args[0];
    if (node.type === 'function_call_expression') {
      if (callee !== 'file_get_contents') return;
      method = 'GET';
    } else if (rootScope(node) === 'Http') {
      method = CLIENT_VERBS.get(callee);
      if (callee === 'send') [method, urlArg] = [args[0] && stringValue(args[0])?.toUpperCase(), args[1]];
    } else if (target && MEMBER_CALLS.has(node.type) && isClient(target)) {
      const verb = callee.replace(/async$/, '');
      method = CLIENT_VERBS.get(verb);
      if (verb === 'request') [method, urlArg] = [args[0] && stringValue(args[0])?.toUpperCase(), args[1]];
    }
    const url = urlArg ? urlValue(urlArg) : undefined;
    if (!method || url === undefined) return;
    if (node.type === 'function_call_expression' && !/^https?:\/\//.test(url)) return;
    this.out.requests.push({ caller: ctx.owner, method, url, line: line(node) });
  }

  /** `Route::get('/x', handler)` and friends → `GET /x` route symbols; returns the handler owning its calls. */
  private addLaravelRoute(node: SyntaxNode, ctx: Context): { name: string; handler: SyntaxNode } | undefined {
    if (node.type !== 'scoped_call_expression' || scopeName(node) !== 'Route') return undefined;
    const verb = node.childForFieldName('name')?.text.toLowerCase() ?? '';
    const args = callArgs(node);
    if (verb === 'resource' || verb === 'apiresource') {
      this.addResource(node, ctx, args, verb === 'apiresource');
      return undefined;
    }
    let method = ROUTE_VERBS.get(verb);
    let rest = args;
    if (verb === 'match') {
      const first = args[0] && namedChildren(args[0]).map((e) => namedChildren(e)[0]).find((v) => v !== undefined);
      method = (first && stringValue(first)?.toUpperCase()) || 'ANY';
      rest = args.slice(1);
    }
    const [templateArg, handler] = rest;
    const template = templateArg ? stringValue(templateArg) : undefined;
    if (!method || template === undefined) return undefined;
    const path = joinPath(ctx.groupPrefix, template);
    const name = this.uniqueName(`${method} ${path}`);
    this.addSymbol(name, 'route', statementOf(node), false, { method, path });
    if (!handler) return undefined;
    const target = handlerTarget(handler);
    if (target) this.addCall(ctx, target, handler, name);
    return CLOSURES.has(handler.type) ? { name, handler } : undefined;
  }

  private addResource(node: SyntaxNode, ctx: Context, args: SyntaxNode[], api: boolean): void {
    const resource = args[0] ? stringValue(args[0]) : undefined;
    const controller = args[1] ? handlerTarget(args[1])?.callee : undefined;
    if (!resource || !controller) return;
    const parts = resource.split('.').filter(Boolean);
    const last = parts.pop() ?? '';
    const base = joinPath(ctx.groupPrefix, [...parts.map((p) => `${p}/{${singular(p)}}`), last].join('/'));
    for (const [action, method, suffix] of RESOURCE_ACTIONS) {
      if (api && API_RESOURCE_SKIP.has(action)) continue;
      const path = joinPath(base, suffix.replace('*', `{${singular(last)}}`));
      const name = this.uniqueName(`${method} ${path}`);
      this.addSymbol(name, 'route', statementOf(node), false, { method, path });
      this.addCall(ctx, { callee: action, object: controller }, node, name);
    }
  }

  // ---- heritage ----

  /** Records `extends`, `implements` and trait `use`; returns the base class. */
  private addHeritage(symbol: string, node: SyntaxNode): string | undefined {
    let base: string | undefined;
    const add = (relation: 'extends' | 'implements', list: SyntaxNode): void => {
      for (const child of namedChildren(list)) {
        const target = typeName(child);
        if (!target) continue;
        this.out.heritage.push({ symbol, relation, target });
        if (relation === 'extends' && list.type === 'base_clause') base ??= target;
      }
    };
    for (const child of namedChildren(node)) {
      if (child.type === 'base_clause') add('extends', child);
      else if (child.type === 'class_interface_clause') add('implements', child);
    }
    const body = node.childForFieldName('body');
    for (const member of body ? namedChildren(body) : []) {
      if (member.type === 'use_declaration') add('extends', member);
    }
    return node.type === 'interface_declaration' ? undefined : base;
  }
}

// ---- helpers ----

function line(node: SyntaxNode): number {
  return node.startPosition.row + 1;
}

function withScope(ctx: Context, types: Map<string, string>): Context {
  return { ...ctx, scopes: [{ member: true, types }, ...ctx.scopes] };
}

function trimSlash(name: string): string {
  return name.replace(/^\\/, '');
}

function lastSegment(name: string): string {
  return name.slice(name.lastIndexOf('\\') + 1);
}

/** Methods and constants are public unless marked `private` or `protected`. */
function isPublic(node: SyntaxNode): boolean {
  const visibility = namedChildren(node).find((c) => c.type === 'visibility_modifier')?.text;
  return visibility !== 'private' && visibility !== 'protected';
}

function isLiteral(node: SyntaxNode): boolean {
  if (node.type === 'string' || node.type === 'integer' || node.type === 'float' || node.type === 'boolean') {
    return true;
  }
  return node.type === 'encapsed_string' && namedChildren(node).every((c) => c.type === 'string_content');
}

/** Simple type name: namespaces, nullability and leading `\` dropped; undefined for primitives and unions. */
function typeName(node: SyntaxNode): string | undefined {
  switch (node.type) {
    case 'name':
      return node.text;
    case 'qualified_name':
      return lastSegment(node.text);
    case 'named_type':
    case 'optional_type': {
      const inner = namedChildren(node)[0];
      return inner ? typeName(inner) : undefined;
    }
    default:
      return undefined;
  }
}

function addTyped(types: Map<string, string>, typeNode: SyntaxNode | null, nameNode: SyntaxNode | null): void {
  const name = variableName(nameNode);
  if (!typeNode || !name || types.has(name)) return;
  const type = typeName(typeNode);
  if (type) types.set(name, type);
}

/** `$repo` → `repo`. */
function variableName(node: SyntaxNode | null | undefined): string | undefined {
  if (node?.type !== 'variable_name') return undefined;
  return namedChildren(node)[0]?.text;
}

/** `@var Foo $x` (or `@var Foo` with `fallback`) in a doc comment. */
function addDocVar(types: Map<string, string>, comment: SyntaxNode, fallback?: string): void {
  const match = /@var\s+\??\\?([\w\\]+)(?:\s+\$(\w+))?/.exec(comment.text);
  const type = match?.[1] ? lastSegment(match[1]) : undefined;
  const name = match?.[2] ?? fallback;
  if (type && name && !types.has(name) && /^[A-Z]/.test(type)) types.set(name, type);
}

/** Typed properties (`private Repo $repo;`, `@var Repo`) and constructor-promoted parameters of a type. */
function typeScope(node: SyntaxNode): Map<string, string> {
  const types = new Map<string, string>();
  const body = node.childForFieldName('body');
  let previous: SyntaxNode | undefined;
  for (const member of body ? namedChildren(body) : []) {
    if (member.type === 'property_declaration') {
      const type = member.childForFieldName('type');
      for (const element of namedChildren(member)) {
        if (element.type !== 'property_element') continue;
        const nameNode = element.childForFieldName('name') ?? namedChildren(element)[0] ?? null;
        addTyped(types, type, nameNode);
        if (!type && previous?.type === 'comment') addDocVar(types, previous, variableName(nameNode));
      }
    } else if (member.type === 'method_declaration' && member.childForFieldName('name')?.text === '__construct') {
      const params = member.childForFieldName('parameters');
      for (const param of params ? namedChildren(params) : []) {
        if (param.type === 'property_promotion_parameter') {
          addTyped(types, param.childForFieldName('type'), param.childForFieldName('name'));
        }
      }
    }
    previous = member;
  }
  return types;
}

/** Typed parameters, `$x = new Foo()` locals and `@var Foo $x` comments anywhere inside a function. */
function memberScope(node: SyntaxNode): Map<string, string> {
  const types = new Map<string, string>();
  const visit = (n: SyntaxNode): void => {
    if (n.type.endsWith('_parameter')) {
      addTyped(types, n.childForFieldName('type'), n.childForFieldName('name'));
    } else if (n.type === 'assignment_expression') {
      const right = n.childForFieldName('right');
      const created = right?.type === 'object_creation_expression' ? namedChildren(right)[0] : undefined;
      const name = variableName(n.childForFieldName('left'));
      const type = created ? typeName(created) : undefined;
      if (name && type && type !== 'self' && type !== 'static' && !types.has(name)) types.set(name, type);
    } else if (n.type === 'comment') {
      addDocVar(types, n);
    }
    for (const child of namedChildren(n)) visit(child);
  };
  visit(node);
  return types;
}

/** Declared type of `name`: locals and parameters for `$x`, properties for `$this->x`. */
function lookupType(scopes: VarScope[], name: string, property: boolean): string | undefined {
  for (const scope of scopes) {
    if (scope.member === property) continue;
    const type = scope.types.get(name);
    if (type) return type;
  }
  return undefined;
}

/** `foo()`, `$x->foo()`, `$this->foo()`, `$this->x->foo()`, `Foo::bar()`, `self::bar()`; undefined otherwise. */
function callTarget(node: SyntaxNode, ctx: Context): CallTarget | undefined {
  if (node.type === 'function_call_expression') {
    const fn = node.childForFieldName('function');
    const callee = fn ? typeName(fn) : undefined;
    return callee ? { callee } : undefined;
  }
  const nameNode = node.childForFieldName('name');
  if (nameNode?.type !== 'name') return undefined;
  const callee = nameNode.text;
  if (node.type === 'scoped_call_expression') {
    const scope = node.childForFieldName('scope');
    if (scope?.type === 'relative_scope') {
      const parent = scope.text.toLowerCase() === 'parent';
      const type = parent ? ctx.parent : ctx.type;
      return { callee, object: parent ? 'parent' : 'self', ...(type ? { objectType: type } : {}) };
    }
    const object = scope ? typeName(scope) : undefined;
    return object ? { callee, object } : undefined;
  }
  const receiver = node.childForFieldName('object');
  const variable = variableName(receiver);
  if (variable === 'this') return { callee, object: 'this' };
  if (variable) return withType({ callee, object: variable }, lookupType(ctx.scopes, variable, false));
  if (receiver && MEMBER_ACCESS.has(receiver.type) && variableName(receiver.childForFieldName('object')) === 'this') {
    const property = receiver.childForFieldName('name');
    if (property?.type === 'name') {
      return withType({ callee, object: property.text }, lookupType(ctx.scopes, property.text, true));
    }
  }
  return undefined; // $a->b->c(), f()->g(), $$x()...
}

function withType(target: CallTarget, type: string | undefined): CallTarget {
  return type ? { ...target, objectType: type } : target;
}

/** Guzzle-like receivers: `$client`, `$this->http`, or anything typed `Client`. */
function isClient(target: CallTarget): boolean {
  if (target.objectType) return CLIENT_TYPES.has(target.objectType) || /Client$/.test(target.objectType);
  return target.object !== undefined && target.object !== 'this' && CLIENT_RECEIVER.test(target.object);
}

/** Class name of a `Foo::bar()` scope (namespace dropped). */
function scopeName(node: SyntaxNode): string | undefined {
  const scope = node.childForFieldName('scope');
  return scope ? typeName(scope) : undefined;
}

/** Scope class at the root of a call chain: `Http` in `Http::withToken($t)->get(...)`. */
function rootScope(node: SyntaxNode): string | undefined {
  let current: SyntaxNode | null = node;
  while (current && MEMBER_CALLS.has(current.type)) current = current.childForFieldName('object');
  return current?.type === 'scoped_call_expression' ? scopeName(current) : undefined;
}

/**
 * `Route::prefix('api')->group(fn)` or `Route::group(['prefix' => 'api'], fn)`:
 * the closure and the prefix its routes get.
 */
function groupOf(node: SyntaxNode): { closure: SyntaxNode; prefix: string } | undefined {
  if (node.childForFieldName('name')?.text !== 'group') return undefined;
  const args = callArgs(node);
  const closure = args.at(-1);
  if (!closure || !CLOSURES.has(closure.type)) return undefined;
  if (node.type === 'scoped_call_expression') {
    if (scopeName(node) !== 'Route') return undefined;
    return { closure, prefix: (args[0] && arrayOption(args[0], 'prefix')) ?? '' };
  }
  if (rootScope(node) !== 'Route') return undefined;
  const prefixes: string[] = [];
  let current: SyntaxNode | null = node.childForFieldName('object');
  while (current && CALL_TYPES.has(current.type)) {
    if (current.childForFieldName('name')?.text === 'prefix') {
      const first = callArgs(current)[0];
      const value = first ? stringValue(first) : undefined;
      if (value !== undefined) prefixes.unshift(value);
    }
    current = current.type === 'scoped_call_expression' ? null : current.childForFieldName('object');
  }
  return { closure, prefix: prefixes.join('/') };
}

/** `'prefix' => 'api'` in an array literal. */
function arrayOption(array: SyntaxNode, key: string): string | undefined {
  if (array.type !== 'array_creation_expression') return undefined;
  for (const element of namedChildren(array)) {
    const [k, v] = namedChildren(element);
    if (k && v && stringValue(k) === key) return stringValue(v);
  }
  return undefined;
}

/** Controller call of a route handler: `[Foo::class, 'show']`, `'Foo@show'`, invokable `Foo::class`. */
function handlerTarget(handler: SyntaxNode): CallTarget | undefined {
  if (handler.type === 'array_creation_expression') {
    const [cls, method] = namedChildren(handler).map((e) => namedChildren(e)[0]);
    const object = cls ? classConstant(cls) : undefined;
    const callee = method ? stringValue(method) : undefined;
    return object && callee ? { callee, object } : undefined;
  }
  const cls = classConstant(handler);
  if (cls) return { callee: cls };
  const text = stringValue(handler);
  const match = text ? /^([\w\\]+)@(\w+)$/.exec(text) : null;
  return match?.[1] && match[2] ? { callee: match[2], object: lastSegment(match[1]) } : undefined;
}

/** `Foo::class` → `Foo`. */
function classConstant(node: SyntaxNode): string | undefined {
  if (node.type !== 'class_constant_access_expression') return undefined;
  const [cls, member] = namedChildren(node);
  return cls && member?.text === 'class' ? typeName(cls) : undefined;
}

function singular(word: string): string {
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  return word.replace(/s$/, '');
}

function argValue(arg: SyntaxNode): SyntaxNode | undefined {
  return namedChildren(arg).at(-1); // skips `name:` labels
}

function callArgs(call: SyntaxNode): SyntaxNode[] {
  const list = call.childForFieldName('arguments');
  if (!list) return [];
  return namedChildren(list)
    .filter((a) => a.type === 'argument')
    .map(argValue)
    .filter((v): v is SyntaxNode => v !== undefined);
}

/** Content of a string without interpolation; undefined otherwise. */
function stringValue(node: SyntaxNode): string | undefined {
  if (node.type !== 'string' && node.type !== 'encapsed_string') return undefined;
  const parts = namedChildren(node);
  if (!parts.every((c) => c.type === 'string_content' || c.type === 'escape_sequence')) return undefined;
  return parts.map((c) => c.text).join('');
}

/** A URL as written: interpolations and concatenated expressions become `{}`; undefined without any literal. */
function urlValue(node: SyntaxNode): string | undefined {
  let literal = false;
  const visit = (n: SyntaxNode): string => {
    if (n.type === 'string' || n.type === 'encapsed_string' || n.type === 'heredoc') {
      literal = true;
      const parts = n.type === 'heredoc' ? namedChildren(n.childForFieldName('value') ?? n) : namedChildren(n);
      return parts
        .map((c) => (c.type === 'string_content' || c.type === 'escape_sequence' ? c.text : '{}'))
        .join('');
    }
    if (n.type === 'binary_expression' && n.child(1)?.type === '.') {
      const left = n.childForFieldName('left');
      const right = n.childForFieldName('right');
      return `${left ? visit(left) : ''}${right ? visit(right) : ''}`;
    }
    if (n.type === 'parenthesized_expression') {
      const inner = namedChildren(n)[0];
      return inner ? visit(inner) : '{}';
    }
    return '{}';
  };
  const url = visit(node);
  return literal ? url : undefined;
}

/** `'x.php'` as written; `__DIR__ . '/x.php'` → `./x.php`. */
function requirePath(node: SyntaxNode): string | undefined {
  const literal = stringValue(node);
  if (literal !== undefined) return literal || undefined;
  if (node.type === 'parenthesized_expression') {
    const inner = namedChildren(node)[0];
    return inner ? requirePath(inner) : undefined;
  }
  if (node.type !== 'binary_expression') return undefined;
  const left = node.childForFieldName('left');
  const right = node.childForFieldName('right');
  const rest = right ? stringValue(right) : undefined;
  if (left?.text !== '__DIR__' || !rest) return undefined;
  return `./${rest.replace(/^\/+/, '')}`;
}

/** The statement holding a call chain, or the call itself when it is not a statement. */
function statementOf(call: SyntaxNode): SyntaxNode {
  let top = call;
  while (top.parent && CHAIN_PARENTS.has(top.parent.type)) top = top.parent;
  return top.parent?.type === 'expression_statement' ? top.parent : call;
}

/** Joins route segments: leading `/`, collapsed slashes, no trailing slash (root stays `/`). */
function joinPath(prefix: string, template: string): string {
  const path = `/${prefix}/${template}`.replace(/\/+/g, '/');
  return path.length > 1 ? path.replace(/\/$/, '') : path;
}

// ---- Symfony routing ----

/** `#[Route('/x', methods: ['GET'])]` or a `@Route("/x", methods={"GET"})` doc comment on a class or method. */
function routeAttribute(node: SyntaxNode): HttpEndpoint | undefined {
  for (const list of namedChildren(node)) {
    if (list.type !== 'attribute_list') continue;
    for (const group of namedChildren(list)) {
      for (const attr of namedChildren(group)) {
        if (attr.type !== 'attribute') continue;
        const nameNode = namedChildren(attr)[0];
        if (!nameNode || typeName(nameNode) !== 'Route') continue;
        return attributeRoute(attr);
      }
    }
  }
  const comment = node.previousNamedSibling;
  return comment?.type === 'comment' ? annotationRoute(comment.text) : undefined;
}

function attributeRoute(attr: SyntaxNode): HttpEndpoint {
  const params = attr.childForFieldName('parameters');
  let path = '';
  let method = 'ANY';
  for (const arg of params ? namedChildren(params) : []) {
    if (arg.type !== 'argument') continue;
    const label = arg.childForFieldName('name')?.text;
    const value = argValue(arg);
    if (!value) continue;
    if (label === undefined || label === 'path') {
      path = stringValue(value) ?? path;
    } else if (label === 'methods') {
      const first = value.type === 'array_creation_expression' ? namedChildren(namedChildren(value)[0] ?? value)[0] : value;
      method = (first && stringValue(first)?.toUpperCase()) || method;
    }
  }
  return { method, path };
}

function annotationRoute(comment: string): HttpEndpoint | undefined {
  const match = /@Route\(\s*(?:path\s*=\s*)?"([^"]*)"([^)]*)\)/.exec(comment);
  if (!match) return undefined;
  const method = /methods\s*=\s*\{\s*"(\w+)"/.exec(match[2] ?? '')?.[1]?.toUpperCase() ?? 'ANY';
  return { method, path: match[1] ?? '' };
}
