import type { SymbolKind } from '../../graph/schema.js';
import { lineRange, namedChildren, type SyntaxNode } from '../parser.js';
import { emptyExtraction, type FileExtraction, type HttpEndpoint } from '../types.js';

/** Route registration methods (gin/echo upper case, chi/fiber title case) and their HTTP method. */
const ROUTE_VERBS = new Map([
  ['GET', 'GET'],
  ['POST', 'POST'],
  ['PUT', 'PUT'],
  ['PATCH', 'PATCH'],
  ['DELETE', 'DELETE'],
  ['HEAD', 'HEAD'],
  ['OPTIONS', 'OPTIONS'],
  ['Get', 'GET'],
  ['Post', 'POST'],
  ['Put', 'PUT'],
  ['Patch', 'PATCH'],
  ['Delete', 'DELETE'],
  ['Head', 'HEAD'],
  ['Options', 'OPTIONS'],
  ['Any', 'ANY'],
  ['All', 'ANY'],
]);
/** net/http and chi registrations whose pattern may carry a method (`"GET /users/{id}"`). */
const MUX_METHODS = new Set(['HandleFunc', 'Handle']);
/** `gin.Handle("GET", "/x", h)`, chi `Method("GET", "/x", h)`: the method comes first. */
const METHOD_FIRST = new Set(['Handle', 'Method', 'MethodFunc']);
const HTTP_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'CONNECT', 'TRACE']);
/** `http.Get(url)`, `client.Post(url, ...)`: the URL is the first argument. */
const CLIENT_METHODS = new Map([
  ['Get', 'GET'],
  ['Head', 'HEAD'],
  ['Post', 'POST'],
  ['PostForm', 'POST'],
]);
/** resty `client.R().Get(url)`. */
const RESTY_METHODS = new Map([...CLIENT_METHODS, ['Put', 'PUT'], ['Patch', 'PATCH'], ['Delete', 'DELETE'], ['Options', 'OPTIONS']]);
const CLIENT_NAMES = new Set(['client', 'httpClient']);
/** Builtins and basic-type conversions are not worth an edge. */
const BUILTINS = new Set([
  'append', 'cap', 'clear', 'close', 'complex', 'copy', 'delete', 'imag', 'len', 'make', 'max', 'min', 'new',
  'panic', 'print', 'println', 'real', 'recover', 'string', 'bool', 'byte', 'rune', 'int', 'int8', 'int16',
  'int32', 'int64', 'uint', 'uint8', 'uint16', 'uint32', 'uint64', 'uintptr', 'float32', 'float64',
  'complex64', 'complex128', 'error', 'any',
]);
const LITERALS = new Set([
  'int_literal',
  'float_literal',
  'imaginary_literal',
  'rune_literal',
  'interpreted_string_literal',
  'raw_string_literal',
  'true',
  'false',
]);
/** Parents that continue a call chain up to its statement. */
const CHAIN_PARENTS = new Set(['call_expression', 'selector_expression', 'parenthesized_expression']);

/** Extracts symbols, imports, calls, heritage, HTTP routes and requests from a Go tree. */
export function extractGo(root: SyntaxNode): FileExtraction {
  return new GoExtractor().run(root);
}

interface Receiver {
  name: string;
  type: string;
}

interface Context {
  /** Qualified name of the symbol owning calls here. */
  owner: string | undefined;
  /** Receiver of the enclosing method, for `s.field.Call()`. */
  receiver: Receiver | undefined;
  /** Declared types of names in scope: the function's first, then the package's. */
  scopes: Map<string, string>[];
  /** Route prefixes of router variables (`api := r.Group("/api")`). */
  prefixes: Map<string, string>;
}

interface CallTarget {
  callee: string;
  object?: string;
  objectType?: string;
}

class GoExtractor {
  private readonly out = emptyExtraction();
  private readonly names = new Set<string>();
  private readonly seenCalls = new Set<string>();
  private readonly seenRequests = new Set<string>();
  /** Struct name → field name → field type, for `s.repo.Find()`. */
  private readonly fields = new Map<string, Map<string, string>>();
  /** Local name of the `net/http` import. */
  private httpName = 'http';

  run(root: SyntaxNode): FileExtraction {
    const pkgScope = new Map<string, string>();
    for (const decl of namedChildren(root)) {
      if (decl.type === 'type_declaration') this.collectFields(decl);
      if (decl.type === 'var_declaration') collectScope(decl, pkgScope);
      if (decl.type === 'import_declaration') this.findHttpImport(decl);
    }
    const ctx: Context = { owner: undefined, receiver: undefined, scopes: [pkgScope], prefixes: new Map() };
    for (const child of namedChildren(root)) this.walk(child, ctx);
    return this.out;
  }

  private walk(node: SyntaxNode, ctx: Context): void {
    switch (node.type) {
      case 'ERROR':
        return;
      case 'import_declaration':
        this.addImports(node);
        return;
      case 'function_declaration':
      case 'method_declaration':
        this.visitFunction(node, ctx);
        return;
      case 'type_declaration':
        this.visitTypes(node);
        return;
      case 'const_declaration':
      case 'var_declaration':
        if (!ctx.owner) this.visitValues(node);
        break;
      case 'call_expression':
        this.visitCall(node, ctx);
        return;
      case 'type_conversion_expression':
        this.visitConversion(node, ctx);
        break;
      case 'composite_literal':
        this.visitComposite(node, ctx);
        break;
      case 'short_var_declaration':
      case 'var_spec':
      case 'assignment_statement':
        this.trackGroups(node, ctx);
        break;
    }
    this.walkChildren(node, ctx);
  }

  private walkChildren(node: SyntaxNode, ctx: Context): void {
    for (const child of namedChildren(node)) this.walk(child, ctx);
  }

  // ---- symbols ----

  private visitFunction(node: SyntaxNode, ctx: Context): void {
    const id = node.childForFieldName('name')?.text;
    const body = node.childForFieldName('body');
    if (!id) return;
    const receiver = node.type === 'method_declaration' ? receiverOf(node) : undefined;
    if (node.type === 'method_declaration' && !receiver) return;
    const name = receiver ? `${receiver.type}.${id}` : id;
    const exported = isExported(id) && (!receiver || isExported(receiver.type));
    this.addSymbol(name, receiver ? 'method' : 'function', node, exported);
    if (!body) return;
    const scope = new Map<string, string>();
    if (receiver?.name) scope.set(receiver.name, receiver.type);
    collectScope(node, scope);
    const inner: Context = {
      owner: name,
      receiver: receiver?.name ? receiver : undefined,
      scopes: [scope, ...ctx.scopes],
      prefixes: new Map(ctx.prefixes),
    };
    this.walk(body, inner);
  }

  private visitTypes(decl: SyntaxNode): void {
    const specs = namedChildren(decl).filter((c) => c.type === 'type_spec' || c.type === 'type_alias');
    const grouped = isGrouped(decl);
    for (const spec of specs) {
      const name = spec.childForFieldName('name')?.text;
      const type = spec.childForFieldName('type');
      if (!name || !type) continue;
      const kind: SymbolKind =
        spec.type === 'type_alias'
          ? 'type'
          : type.type === 'struct_type'
            ? 'class'
            : type.type === 'interface_type'
              ? 'interface'
              : 'type';
      const exported = isExported(name);
      this.addSymbol(name, kind, grouped ? spec : decl, exported);
      if (kind === 'class') this.addEmbedding(name, type);
      if (kind === 'interface') this.visitInterface(name, type, exported);
    }
  }

  /** Interface embedding → `extends`; method elements → `method` symbols. */
  private visitInterface(name: string, type: SyntaxNode, exported: boolean): void {
    for (const elem of namedChildren(type)) {
      if (elem.type === 'method_elem') {
        const id = elem.childForFieldName('name')?.text;
        if (id) this.addSymbol(`${name}.${id}`, 'method', elem, exported && isExported(id));
      } else if (elem.type === 'type_elem') {
        const parts = namedChildren(elem);
        const target = parts.length === 1 && parts[0] ? writtenType(parts[0]) : undefined;
        if (target) this.out.heritage.push({ symbol: name, relation: 'extends', target });
      }
    }
  }

  /** Embedded struct fields (`Base`, `*Other`, `pkg.T`) → `extends`. */
  private addEmbedding(name: string, struct: SyntaxNode): void {
    for (const field of fieldDeclarations(struct)) {
      if (field.childForFieldName('name')) continue;
      const type = field.childForFieldName('type');
      const target = type ? writtenType(type) : undefined;
      if (target) this.out.heritage.push({ symbol: name, relation: 'extends', target });
    }
  }

  /** Exported package-level `const`/`var` names; constants with a literal value carry it as doc. */
  private visitValues(decl: SyntaxNode): void {
    const grouped = isGrouped(decl);
    for (const spec of namedChildren(decl)) {
      if (spec.type !== 'const_spec' && spec.type !== 'var_spec') continue;
      const values = exprList(spec.childForFieldName('value'));
      namedChildren(spec)
        .filter((c) => c.type === 'identifier')
        .forEach((id, i) => {
          if (!isExported(id.text) || this.names.has(id.text)) return;
          const value = spec.type === 'const_spec' ? values[i] : undefined;
          const literal = value && isLiteral(value) ? value.text : undefined;
          this.names.add(id.text);
          this.out.symbols.push({
            name: id.text,
            kind: 'variable',
            range: lineRange(grouped ? spec : decl),
            exported: true,
            ...(literal !== undefined && { doc: `= ${literal.length > 120 ? `${literal.slice(0, 117)}...` : literal}` }),
          });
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

  private collectFields(decl: SyntaxNode): void {
    for (const spec of namedChildren(decl)) {
      const name = spec.childForFieldName('name')?.text;
      const type = spec.childForFieldName('type');
      if (spec.type !== 'type_spec' || !name || type?.type !== 'struct_type') continue;
      const types = new Map<string, string>();
      for (const field of fieldDeclarations(type)) {
        const fieldType = field.childForFieldName('type');
        const simple = fieldType ? typeName(fieldType) : undefined;
        if (!simple) continue;
        const ids = namedChildren(field).filter((c) => c.type === 'field_identifier');
        for (const id of ids) types.set(id.text, simple);
        if (ids.length === 0) types.set(simple, simple); // embedded: `s.Base.X()`
      }
      this.fields.set(name, types);
    }
  }

  // ---- imports ----

  private addImports(decl: SyntaxNode): void {
    for (const spec of importSpecs(decl)) {
      const specifier = importPath(spec);
      if (specifier === undefined) continue;
      const alias = spec.childForFieldName('name');
      const local = alias ? (alias.type === 'dot' ? '.' : alias.text) : packageName(specifier);
      const bindings = alias?.type === 'blank_identifier' || !local ? [] : [{ local, imported: '*' }];
      this.out.imports.push({ specifier, bindings, line: line(spec) });
    }
  }

  private findHttpImport(decl: SyntaxNode): void {
    for (const spec of importSpecs(decl)) {
      const alias = spec.childForFieldName('name');
      if (importPath(spec) === 'net/http' && alias?.type === 'package_identifier') this.httpName = alias.text;
    }
  }

  // ---- calls, routes and requests ----

  private visitCall(node: SyntaxNode, ctx: Context): void {
    const fn = node.childForFieldName('function');
    const args = callArgs(node);
    const target = fn ? this.callTarget(fn, ctx) : undefined;
    if (target && !(target.object === undefined && BUILTINS.has(target.callee))) this.addCall(ctx.owner, target, node);
    const request = fn ? this.visitRequest(fn, args, ctx, node) : false;

    // Arguments that get their own context: route handlers and router closures.
    const special = new Map<number, Context>();
    const route = fn && !request ? this.addRoute(fn, args, ctx, node) : undefined;
    if (route) {
      const handlerCtx: Context = { ...ctx, owner: route.name, prefixes: new Map(ctx.prefixes) };
      special.set(route.handler.id, handlerCtx);
      const ref = this.handlerReference(route.handler, ctx);
      if (ref) this.addCall(route.name, ref, route.handler);
    } else if (fn?.type === 'selector_expression') {
      this.routerClosure(fn, args, ctx, special);
    }

    if (fn) this.walk(fn, ctx);
    for (const arg of args) this.walk(arg, special.get(arg.id) ?? ctx);
  }

  /** `Gen[int](x)` parses as a conversion to a generic type: a call to `Gen`. */
  private visitConversion(node: SyntaxNode, ctx: Context): void {
    const type = node.childForFieldName('type');
    if (type?.type !== 'generic_type') return;
    const target = typeTarget(type);
    if (target) this.addCall(ctx.owner, target, node);
  }

  /** `T{}` / `&T{}` / `pkg.T{}` instantiate `T`. */
  private visitComposite(node: SyntaxNode, ctx: Context): void {
    const type = node.childForFieldName('type');
    const target = type ? typeTarget(type) : undefined;
    if (target) this.addCall(ctx.owner, target, node);
  }

  private callTarget(fn: SyntaxNode, ctx: Context): CallTarget | undefined {
    if (fn.type === 'identifier') return { callee: fn.text };
    if (fn.type === 'index_expression' || fn.type === 'generic_type') {
      const inner = fn.childForFieldName('operand') ?? fn.childForFieldName('type');
      return inner ? this.callTarget(inner, ctx) : undefined;
    }
    if (fn.type === 'qualified_type') return typeTarget(fn);
    if (fn.type !== 'selector_expression') return undefined;
    const callee = fn.childForFieldName('field')?.text;
    const operand = fn.childForFieldName('operand');
    if (!callee || !operand) return undefined;
    if (operand.type === 'identifier') {
      const objectType = lookupType(ctx.scopes, operand.text);
      return { callee, object: operand.text, ...(objectType !== undefined && { objectType }) };
    }
    // `s.repo.Find()` inside a method on `s`: the receiver's field is the object.
    const inner = operand.type === 'selector_expression' ? operand.childForFieldName('operand') : null;
    const field = operand.childForFieldName('field')?.text;
    if (inner?.type === 'identifier' && ctx.receiver && inner.text === ctx.receiver.name && field) {
      const objectType = this.fields.get(ctx.receiver.type)?.get(field);
      return { callee, object: field, ...(objectType !== undefined && { objectType }) };
    }
    return undefined;
  }

  private addCall(caller: string | undefined, target: CallTarget, node: SyntaxNode): void {
    if (!caller) return;
    const key = `${caller}\0${target.callee}\0${target.object ?? ''}`;
    if (this.seenCalls.has(key)) return;
    this.seenCalls.add(key);
    this.out.calls.push({ caller, ...target, line: line(node) });
  }

  /** `r.GET("/x", h)`, `mux.HandleFunc("GET /x", h)`... → a route symbol owning the handler. */
  private addRoute(
    fn: SyntaxNode,
    args: SyntaxNode[],
    ctx: Context,
    call: SyntaxNode,
  ): { name: string; handler: SyntaxNode } | undefined {
    if (fn.type !== 'selector_expression' || args.length < 2) return undefined;
    const member = fn.childForFieldName('field')?.text ?? '';
    const receiver = fn.childForFieldName('operand');
    const handler = args.at(-1);
    if (!receiver || !handler || this.isClient(receiver, ctx)) return undefined;
    const first = args[0] ? stringValue(args[0]) : undefined;
    const second = args[1] ? stringValue(args[1]) : undefined;
    let endpoint: HttpEndpoint | undefined;
    if (METHOD_FIRST.has(member) && first && HTTP_METHODS.has(first) && second !== undefined && args.length >= 3) {
      endpoint = { method: first, path: second };
    } else if (MUX_METHODS.has(member) && first !== undefined) {
      const match = /^([A-Z]+)\s+(\S+)$/.exec(first);
      endpoint = match?.[1] && match[2] ? { method: match[1], path: match[2] } : { method: 'ANY', path: first };
    } else if (ROUTE_VERBS.has(member) && first !== undefined) {
      endpoint = { method: ROUTE_VERBS.get(member) ?? 'ANY', path: first };
    }
    if (!endpoint || (endpoint.path !== '' && !endpoint.path.startsWith('/'))) return undefined;
    const path = joinPath(this.prefixOf(receiver, ctx), endpoint.path);
    const name = this.uniqueName(`${endpoint.method} ${path}`);
    this.addSymbol(name, 'route', statementOf(call), false, { method: endpoint.method, path });
    return { name, handler };
  }

  /** A named handler (`h`, `s.handle`, `http.HandlerFunc(h)`): the route calls it. */
  private handlerReference(handler: SyntaxNode, ctx: Context): CallTarget | undefined {
    if (handler.type === 'identifier' || handler.type === 'selector_expression') return this.callTarget(handler, ctx);
    if (handler.type !== 'call_expression') return undefined;
    const fn = handler.childForFieldName('function');
    const args = callArgs(handler);
    if (fn?.type === 'selector_expression' && fn.childForFieldName('field')?.text === 'HandlerFunc' && args[0]) {
      return this.handlerReference(args[0], ctx);
    }
    return undefined;
  }

  /** `r.Route("/api", func(r chi.Router) {...})`, `r.Group(func(r chi.Router) {...})`: the closure's router gets the prefix. */
  private routerClosure(fn: SyntaxNode, args: SyntaxNode[], ctx: Context, special: Map<number, Context>): void {
    const member = fn.childForFieldName('field')?.text;
    const receiver = fn.childForFieldName('operand');
    const closure = args.find((a) => a.type === 'func_literal');
    if ((member !== 'Route' && member !== 'Group') || !receiver || !closure) return;
    const first = args[0] ? stringValue(args[0]) : undefined;
    const prefix = joinPath(this.prefixOf(receiver, ctx), first ?? '');
    const param = firstParamName(closure);
    if (!param) return;
    const prefixes = new Map(ctx.prefixes);
    prefixes.set(param, prefix);
    special.set(closure.id, { ...ctx, prefixes });
  }

  /** `api := r.Group("/api")` → `api` routes start with `/api`. */
  private trackGroups(node: SyntaxNode, ctx: Context): void {
    const left = node.type === 'var_spec' ? namedChildren(node).filter((c) => c.type === 'identifier') : exprList(node.childForFieldName('left'));
    const right = exprList(node.childForFieldName(node.type === 'var_spec' ? 'value' : 'right'));
    left.forEach((id, i) => {
      const value = right[i];
      if (id.type !== 'identifier' || value?.type !== 'call_expression') return;
      const prefix = this.groupPrefix(value, ctx);
      if (prefix !== undefined) ctx.prefixes.set(id.text, prefix);
    });
  }

  /** Prefix of a router expression: a tracked variable or a `x.Group("/p")` call. */
  private prefixOf(node: SyntaxNode, ctx: Context): string {
    if (node.type === 'identifier') return ctx.prefixes.get(node.text) ?? '';
    return node.type === 'call_expression' ? (this.groupPrefix(node, ctx) ?? '') : '';
  }

  private groupPrefix(call: SyntaxNode, ctx: Context): string | undefined {
    const fn = call.childForFieldName('function');
    const receiver = fn?.childForFieldName('operand');
    const first = callArgs(call)[0];
    const prefix = first ? stringValue(first) : undefined;
    if (fn?.type !== 'selector_expression' || fn.childForFieldName('field')?.text !== 'Group') return undefined;
    if (!receiver || prefix === undefined) return undefined;
    return joinPath(this.prefixOf(receiver, ctx), prefix);
  }

  /** Reports an outgoing request; true when the call is a client call (even without a literal URL). */
  private visitRequest(fn: SyntaxNode, args: SyntaxNode[], ctx: Context, call: SyntaxNode): boolean {
    if (fn.type !== 'selector_expression') return false;
    const member = fn.childForFieldName('field')?.text ?? '';
    const receiver = fn.childForFieldName('operand');
    if (!receiver) return false;
    let method: string | undefined;
    let urlArg: SyntaxNode | undefined;
    if (receiver.type === 'identifier' && receiver.text === this.httpName && member.startsWith('NewRequest')) {
      const offset = member === 'NewRequestWithContext' ? 1 : 0;
      const methodArg = args[offset];
      method = methodArg ? requestMethod(methodArg) : 'GET';
      urlArg = args[offset + 1];
    } else if (CLIENT_METHODS.has(member) && (isPackage(receiver, this.httpName) || this.isClient(receiver, ctx))) {
      method = CLIENT_METHODS.get(member);
      urlArg = args[0];
    } else if (RESTY_METHODS.has(member) && isRestyRequest(receiver)) {
      method = RESTY_METHODS.get(member);
      urlArg = args[0];
    }
    if (!method) return false;
    const url = urlArg ? urlText(urlArg) : undefined;
    const key = `${ctx.owner}\0${method}\0${url}`;
    if (url === undefined || !ctx.owner || this.seenRequests.has(key)) return true;
    this.seenRequests.add(key);
    this.out.requests.push({ caller: ctx.owner, method, url, line: line(call) });
    return true;
  }

  /** `*http.Client` values, `http.DefaultClient`, and receivers named `client`/`httpClient`. */
  private isClient(receiver: SyntaxNode, ctx: Context): boolean {
    if (receiver.type === 'selector_expression') {
      return isPackage(receiver.childForFieldName('operand'), this.httpName) && receiver.childForFieldName('field')?.text === 'DefaultClient';
    }
    if (receiver.type !== 'identifier') return false;
    return CLIENT_NAMES.has(receiver.text) || lookupType(ctx.scopes, receiver.text) === 'Client';
  }
}

// ---- helpers ----

function line(node: SyntaxNode): number {
  return node.startPosition.row + 1;
}

function isExported(name: string): boolean {
  return /^\p{Lu}/u.test(name);
}

/** `const ( ... )` / `type ( ... )`: ranges then cover one spec, not the whole block. */
function isGrouped(decl: SyntaxNode): boolean {
  return decl.children.some((c) => c?.type === '(');
}

function isLiteral(node: SyntaxNode): boolean {
  if (LITERALS.has(node.type)) return true;
  const operand = node.type === 'unary_expression' ? node.childForFieldName('operand') : null;
  return operand !== null && /^(int|float|imaginary)_literal$/.test(operand.type);
}

function receiverOf(method: SyntaxNode): Receiver | undefined {
  const param = namedChildren(method.childForFieldName('receiver') ?? method).find(
    (c) => c.type === 'parameter_declaration',
  );
  const type = param?.childForFieldName('type');
  const name = type ? typeName(type) : undefined;
  if (!name) return undefined;
  return { name: param?.childForFieldName('name')?.text ?? '', type: name };
}

/** Simple type name: pointers, packages and type arguments dropped (`*pkg.T[int]` → `T`). */
function typeName(node: SyntaxNode): string | undefined {
  switch (node.type) {
    case 'type_identifier':
    case 'identifier':
      return node.text;
    case 'pointer_type':
    case 'parenthesized_type': {
      const inner = namedChildren(node)[0];
      return inner ? typeName(inner) : undefined;
    }
    case 'qualified_type':
      return node.childForFieldName('name')?.text;
    case 'generic_type': {
      const inner = node.childForFieldName('type');
      return inner ? typeName(inner) : undefined;
    }
    default:
      return undefined;
  }
}

/** Type as written for heritage, type arguments and pointers dropped: `Base`, `pkg.T`. */
function writtenType(node: SyntaxNode): string | undefined {
  if (node.type === 'qualified_type') return node.text.replace(/\s+/g, '');
  if (node.type === 'pointer_type' || node.type === 'generic_type') {
    const inner = node.childForFieldName('type') ?? namedChildren(node)[0];
    return inner ? writtenType(inner) : undefined;
  }
  return node.type === 'type_identifier' ? node.text : undefined;
}

/** Callee of an instantiation or generic call: `T`, or `T` on object `pkg` for `pkg.T`. */
function typeTarget(type: SyntaxNode): CallTarget | undefined {
  if (type.type === 'type_identifier') return { callee: type.text };
  if (type.type === 'generic_type') {
    const inner = type.childForFieldName('type');
    return inner ? typeTarget(inner) : undefined;
  }
  if (type.type === 'qualified_type') {
    const callee = type.childForFieldName('name')?.text;
    const object = type.childForFieldName('package')?.text;
    return callee && object ? { callee, object } : undefined;
  }
  return undefined;
}

function fieldDeclarations(struct: SyntaxNode): SyntaxNode[] {
  const list = namedChildren(struct).find((c) => c.type === 'field_declaration_list');
  return list ? namedChildren(list).filter((c) => c.type === 'field_declaration') : [];
}

function exprList(node: SyntaxNode | null): SyntaxNode[] {
  if (!node) return [];
  return node.type === 'expression_list' ? namedChildren(node) : [node];
}

/** Type of a value expression: `T{}`, `&T{}`, `NewT(...)`, `pkg.NewT(...)`. */
function valueType(node: SyntaxNode): string | undefined {
  if (node.type === 'composite_literal') {
    const type = node.childForFieldName('type');
    return type ? typeName(type) : undefined;
  }
  if (node.type === 'unary_expression') {
    const operand = node.childForFieldName('operand');
    return operand ? valueType(operand) : undefined;
  }
  if (node.type !== 'call_expression') return undefined;
  const fn = node.childForFieldName('function');
  const name = fn?.type === 'selector_expression' ? fn.childForFieldName('field')?.text : fn?.text;
  const match = name ? /^New(\p{Lu}\w*)$/u.exec(name) : null;
  return match?.[1];
}

/** Parameters, `var` and `:=` declarations anywhere inside `node` (func literals included). */
function collectScope(node: SyntaxNode, types: Map<string, string>): void {
  const set = (name: string, type: string | undefined): void => {
    if (type && name !== '_' && !types.has(name)) types.set(name, type);
  };
  const visit = (n: SyntaxNode): void => {
    if (n.type === 'ERROR') return;
    if (
      n.type === 'parameter_declaration' ||
      n.type === 'variadic_parameter_declaration' ||
      n.type === 'var_spec'
    ) {
      const typeNode = n.childForFieldName('type');
      const declared = typeNode && n.type !== 'variadic_parameter_declaration' ? typeName(typeNode) : undefined;
      const values = exprList(n.childForFieldName('value'));
      namedChildren(n)
        .filter((c) => c.type === 'identifier')
        .forEach((id, i) => {
          const value = values[i];
          set(id.text, declared ?? (value ? valueType(value) : undefined));
        });
    } else if (n.type === 'short_var_declaration') {
      const left = exprList(n.childForFieldName('left'));
      const right = exprList(n.childForFieldName('right'));
      left.forEach((id, i) => {
        // `x, err := NewX()`: one call, several results; the first is the value.
        const value = right.length === 1 ? (i === 0 ? right[0] : undefined) : right[i];
        if (id.type === 'identifier' && value) set(id.text, valueType(value));
      });
    }
    for (const child of namedChildren(n)) visit(child);
  };
  visit(node);
}

function lookupType(scopes: Map<string, string>[], name: string): string | undefined {
  for (const scope of scopes) {
    const type = scope.get(name);
    if (type) return type;
  }
  return undefined;
}

function importSpecs(decl: SyntaxNode): SyntaxNode[] {
  const list = namedChildren(decl).find((c) => c.type === 'import_spec_list');
  return namedChildren(list ?? decl).filter((c) => c.type === 'import_spec');
}

function importPath(spec: SyntaxNode): string | undefined {
  const path = spec.childForFieldName('path');
  return path ? stringValue(path) : undefined;
}

/** Package name implied by an import path: last segment, skipping `/v2` and `.v3` version suffixes. */
function packageName(path: string): string {
  const segments = path.split('/').filter(Boolean);
  let last = segments.at(-1) ?? path;
  if (/^v\d+$/.test(last) && segments.length > 1) last = segments.at(-2) ?? last;
  return last.replace(/\.v\d+$/, '');
}

function callArgs(call: SyntaxNode): SyntaxNode[] {
  const list = call.childForFieldName('arguments');
  return list ? namedChildren(list) : [];
}

function firstParamName(fn: SyntaxNode): string | undefined {
  const params = fn.childForFieldName('parameters');
  const first = params ? namedChildren(params).find((c) => c.type === 'parameter_declaration') : undefined;
  return first?.childForFieldName('name')?.text;
}

function isPackage(node: SyntaxNode | null, name: string): boolean {
  return node?.type === 'identifier' && node.text === name;
}

/** Receiver chain containing `.R()` (resty: `client.R().SetBody(b).Post(url)`). */
function isRestyRequest(node: SyntaxNode): boolean {
  let current: SyntaxNode | null = node;
  while (current?.type === 'call_expression') {
    const fn = current.childForFieldName('function');
    if (fn?.type !== 'selector_expression') return false;
    if (fn.childForFieldName('field')?.text === 'R') return true;
    current = fn.childForFieldName('operand');
  }
  return false;
}

/** Content of a string literal; undefined for anything else. */
function stringValue(node: SyntaxNode): string | undefined {
  if (node.type !== 'interpreted_string_literal' && node.type !== 'raw_string_literal') return undefined;
  return node.text.slice(1, -1);
}

/** `"GET"` or `http.MethodPost` → uppercase method; `GET` otherwise. */
function requestMethod(node: SyntaxNode): string {
  const literal = stringValue(node);
  if (literal) return literal.toUpperCase();
  const field = node.type === 'selector_expression' ? node.childForFieldName('field')?.text : undefined;
  return field?.startsWith('Method') && field.length > 6 ? field.slice(6).toUpperCase() : 'GET';
}

/** URL with dynamic parts as `{}`: literals, `"/a/" + id`, `fmt.Sprintf("/u/%d", id)`. */
function urlText(node: SyntaxNode): string | undefined {
  const parts: string[] = [];
  const state = { literal: false };
  const visit = (n: SyntaxNode): void => {
    const value = stringValue(n);
    if (value !== undefined) {
      state.literal = true;
      parts.push(value);
    } else if (n.type === 'binary_expression' && n.childForFieldName('operator')?.text === '+') {
      const left = n.childForFieldName('left');
      const right = n.childForFieldName('right');
      if (left) visit(left);
      if (right) visit(right);
    } else if (n.type === 'parenthesized_expression' && namedChildren(n)[0]) {
      visit(namedChildren(n)[0] as SyntaxNode);
    } else {
      const format = sprintfFormat(n);
      if (format !== undefined) state.literal = true;
      if (parts.at(-1) !== '{}' || format !== undefined) parts.push(format ?? '{}');
    }
  };
  visit(node);
  return state.literal ? parts.join('') : undefined;
}

/** `fmt.Sprintf("/users/%d", id)` → `/users/{}`. */
function sprintfFormat(node: SyntaxNode): string | undefined {
  if (node.type !== 'call_expression') return undefined;
  const fn = node.childForFieldName('function');
  if (fn?.type !== 'selector_expression' || fn.childForFieldName('field')?.text !== 'Sprintf') return undefined;
  const first = callArgs(node)[0];
  const format = first ? stringValue(first) : undefined;
  return format?.replace(/%(%|[-+# 0-9.*[\]]*[a-zA-Z])/g, (_match, verb: string) => (verb === '%' ? '%' : '{}'));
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
