import type { SymbolKind } from '../../graph/schema.js';
import { lineRange, namedChildren, type SyntaxNode } from '../parser.js';
import { emptyExtraction, type FileExtraction, type HttpEndpoint } from '../types.js';

const TYPE_KINDS = new Map<string, SymbolKind>([
  ['class_declaration', 'class'],
  ['record_declaration', 'class'],
  ['enum_declaration', 'type'],
  ['interface_declaration', 'interface'],
  ['annotation_type_declaration', 'interface'],
]);
const INTERFACE_TYPES = new Set(['interface_declaration', 'annotation_type_declaration']);
/** Members whose parameters and locals form one variable scope; their calls go to the type. */
const MEMBER_SCOPES = new Set(['constructor_declaration', 'compact_constructor_declaration', 'static_initializer']);
const SPRING_MAPPINGS = new Map([
  ['GetMapping', 'GET'],
  ['PostMapping', 'POST'],
  ['PutMapping', 'PUT'],
  ['PatchMapping', 'PATCH'],
  ['DeleteMapping', 'DELETE'],
  ['RequestMapping', 'ANY'],
]);
const JAXRS_VERBS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
/** RestTemplate methods that name their HTTP method; any receiver counts. */
const TEMPLATE_METHODS = new Map([
  ['getForObject', 'GET'],
  ['getForEntity', 'GET'],
  ['postForObject', 'POST'],
  ['postForEntity', 'POST'],
  ['postForLocation', 'POST'],
  ['patchForObject', 'PATCH'],
]);
/** Generic names (`map.put`, `list.delete`) that count only on a RestTemplate-like receiver. */
const AMBIGUOUS_TEMPLATE_METHODS = new Map([
  ['put', 'PUT'],
  ['delete', 'DELETE'],
  ['exchange', 'GET'],
]);
const TEMPLATE_TYPE = /RestTemplate$|RestOperations$/;
const TEMPLATE_NAME = /rest|template/i;
/** `webClient.get().uri(...)`, `restClient.post().uri(...)`. */
const CLIENT_VERBS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);
/** `HttpRequest.newBuilder(...).GET()`. */
const BUILDER_VERBS = new Set(['GET', 'POST', 'PUT', 'DELETE', 'HEAD']);

/** Extracts symbols, imports, calls, heritage, HTTP routes and requests from a Java tree. */
export function extractJava(root: SyntaxNode): FileExtraction {
  return new JavaExtractor().run(root);
}

/** Declared types of names in scope; `member` scopes hold parameters and locals, the rest fields. */
interface VarScope {
  member: boolean;
  types: Map<string, string>;
}

interface Context {
  /** Qualified name of the symbol owning calls here. */
  owner: string | undefined;
  /** Qualified name of the enclosing type. */
  type: string | undefined;
  typeExported: boolean;
  inInterface: boolean;
  /** Inside an anonymous class body: its methods are not reported, their calls go to `owner`. */
  anonymous: boolean;
  /** Route prefix from a class-level `@RequestMapping` / `@Path`. */
  prefix: string;
  scopes: VarScope[];
}

class JavaExtractor {
  private readonly out = emptyExtraction();
  private readonly names = new Set<string>();
  private readonly seenCalls = new Set<string>();

  run(root: SyntaxNode): FileExtraction {
    this.walk(root, {
      owner: undefined,
      type: undefined,
      typeExported: false,
      inInterface: false,
      anonymous: false,
      prefix: '',
      scopes: [],
    });
    return this.out;
  }

  private walk(node: SyntaxNode, ctx: Context): void {
    switch (node.type) {
      case 'ERROR':
      case 'modifiers':
      case 'package_declaration':
        return;
      case 'import_declaration':
        this.addImport(node);
        return;
      case 'method_declaration':
        this.visitMethod(node, ctx);
        return;
      case 'field_declaration':
      case 'constant_declaration':
        this.visitConstants(node, ctx);
        break;
      case 'method_invocation':
        this.visitInvocation(node, ctx);
        break;
      case 'object_creation_expression':
        this.visitCreation(node, ctx);
        break;
      case 'class_body':
        if (node.parent?.type === 'object_creation_expression' || node.parent?.type === 'enum_constant') {
          ctx = { ...ctx, anonymous: true };
        }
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
    // Top-level types are public or package-private: both visible to the codebase.
    const exported = ctx.type ? ctx.typeExported && isAccessible(node, ctx.inInterface) : true;
    this.addSymbol(name, kind, node, exported);
    this.addHeritage(name, node);
    this.walkChildren(node, {
      owner: name,
      type: name,
      typeExported: exported,
      inInterface: INTERFACE_TYPES.has(node.type),
      anonymous: false,
      prefix: classPrefix(node),
      scopes: [{ member: false, types: typeScope(node) }, ...ctx.scopes],
    });
  }

  private visitMethod(node: SyntaxNode, ctx: Context): void {
    const id = node.childForFieldName('name')?.text;
    if (!id || !ctx.type || ctx.anonymous) {
      this.walkChildren(node, withScope(ctx, memberScope(node)));
      return;
    }
    const name = `${ctx.type}.${id}`;
    const exported = ctx.typeExported && isAccessible(node, ctx.inInterface);
    const http = methodRoute(node, ctx.prefix);
    this.addSymbol(name, http ? 'route' : 'method', node, exported, http);
    this.walkChildren(node, { ...withScope(ctx, memberScope(node)), owner: name });
  }

  /**
   * Public constants (`public static final` with a literal value, or interface
   * fields) become `variable` symbols whose doc carries the value, so catalogs
   * such as permission codes or settings keys are searchable.
   */
  private visitConstants(node: SyntaxNode, ctx: Context): void {
    if (!ctx.type || ctx.anonymous) return;
    const mods = modifierKeywords(node);
    const constant = ctx.inInterface || (mods.includes('static') && mods.includes('final'));
    if (!constant || !ctx.typeExported || !(ctx.inInterface || mods.includes('public'))) return;
    for (const declarator of namedChildren(node)) {
      if (declarator.type !== 'variable_declarator') continue;
      const id = declarator.childForFieldName('name')?.text;
      const value = declarator.childForFieldName('value');
      if (!id || !value || !isLiteral(value)) continue;
      const name = `${ctx.type}.${id}`;
      if (this.names.has(name)) continue;
      this.names.add(name);
      this.out.symbols.push({
        name,
        kind: 'variable',
        range: lineRange(node),
        exported: true,
        doc: `= ${value.text.length > 120 ? `${value.text.slice(0, 117)}...` : value.text}`,
      });
    }
  }

  private addSymbol(name: string, kind: SymbolKind, node: SyntaxNode, exported: boolean, http?: HttpEndpoint): void {
    if (this.names.has(name)) return;
    this.names.add(name);
    this.out.symbols.push({ name, kind, range: lineRange(node), exported, ...(http ? { http } : {}) });
  }

  // ---- imports ----

  private addImport(node: SyntaxNode): void {
    const target = namedChildren(node).find((c) => c.type === 'scoped_identifier' || c.type === 'identifier');
    if (!target) return;
    const isStatic = node.children.some((c) => c?.type === 'static');
    const wildcard = namedChildren(node).some((c) => c.type === 'asterisk');
    if (wildcard) {
      this.out.imports.push({ specifier: target.text, bindings: [{ local: '*', imported: '*' }], line: line(node) });
      return;
    }
    const name = target.type === 'scoped_identifier' ? target.childForFieldName('name')?.text : target.text;
    const scope = target.type === 'scoped_identifier' ? target.childForFieldName('scope')?.text : undefined;
    if (!name) return;
    const specifier = isStatic && scope ? scope : target.text;
    this.out.imports.push({ specifier, bindings: [{ local: name, imported: name }], line: line(node) });
  }

  // ---- calls and requests ----

  private visitInvocation(node: SyntaxNode, ctx: Context): void {
    const target = callTarget(node);
    if (target) this.addCall(ctx, target, node);
    this.addTemplateRequest(node, ctx, target);
    this.addClientRequest(node, ctx);
  }

  private visitCreation(node: SyntaxNode, ctx: Context): void {
    const type = node.childForFieldName('type');
    const callee = type ? typeName(type) : undefined;
    if (callee) this.addCall(ctx, { callee }, node);
  }

  private addCall(ctx: Context, target: CallTarget, node: SyntaxNode): void {
    const caller = ctx.owner;
    if (!caller) return;
    const key = `${caller}\0${target.callee}\0${target.object ?? ''}`;
    if (this.seenCalls.has(key)) return;
    this.seenCalls.add(key);
    const objectType = receiverType(ctx, target);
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

  /** `restTemplate.getForObject("url", ...)`, `rest.exchange("url", HttpMethod.POST, ...)`. */
  private addTemplateRequest(node: SyntaxNode, ctx: Context, target: CallTarget | undefined): void {
    const member = node.childForFieldName('name')?.text;
    if (!member || !node.childForFieldName('object')) return;
    let method = TEMPLATE_METHODS.get(member);
    if (!method) {
      method = AMBIGUOUS_TEMPLATE_METHODS.get(member);
      if (!method || !target?.object || !isTemplateReceiver(ctx, target)) return;
    }
    const [urlArg, methodArg] = callArgs(node);
    const url = urlArg ? urlValue(urlArg) : undefined;
    if (url === undefined) return;
    if (member === 'exchange') method = methodArg ? httpMethodOf(methodArg) ?? 'GET' : 'GET';
    this.addRequest(ctx, method, url, node);
  }

  /** WebClient/RestClient `x.get().uri("url")` and `HttpRequest.newBuilder(URI.create("url")).POST(...)`. */
  private addClientRequest(node: SyntaxNode, ctx: Context): void {
    const member = node.childForFieldName('name')?.text;
    const receiver = node.childForFieldName('object');
    if (member === 'uri' && receiver?.type === 'method_invocation') {
      const url = firstUrl(node);
      if (url === undefined) return;
      const verb = receiver.childForFieldName('name')?.text;
      if (verb && CLIENT_VERBS.has(verb) && callArgs(receiver).length === 0) {
        this.addRequest(ctx, verb.toUpperCase(), url, node);
      } else if (chainHas(receiver, 'newBuilder')) {
        this.addRequest(ctx, builderMethod(node), url, node);
      }
    } else if (member === 'newBuilder' && receiver?.text === 'HttpRequest') {
      const url = firstUrl(node);
      if (url !== undefined) this.addRequest(ctx, builderMethod(node), url, node);
    }
  }

  // ---- heritage ----

  private addHeritage(symbol: string, node: SyntaxNode): void {
    for (const child of namedChildren(node)) {
      const relation =
        child.type === 'superclass' || child.type === 'extends_interfaces'
          ? 'extends'
          : child.type === 'super_interfaces'
            ? 'implements'
            : undefined;
      if (!relation) continue;
      for (const base of baseTypes(child)) {
        const target = typeName(base);
        if (target) this.out.heritage.push({ symbol, relation, target });
      }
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

function modifiersOf(node: SyntaxNode): SyntaxNode | undefined {
  return namedChildren(node).find((c) => c.type === 'modifiers');
}

/** Keyword modifiers (`public`, `static`, ...), annotations excluded. */
function modifierKeywords(node: SyntaxNode): string[] {
  const mods = modifiersOf(node);
  if (!mods) return [];
  return mods.children.filter((c): c is SyntaxNode => c !== null && !c.isNamed).map((c) => c.type);
}

/** Members need `public`/`protected` (`fallback` covers interface members, implicitly public). */
function isAccessible(node: SyntaxNode, fallback: boolean): boolean {
  const mods = modifierKeywords(node);
  if (mods.includes('public') || mods.includes('protected')) return true;
  if (mods.includes('private')) return false;
  return fallback;
}

function isLiteral(node: SyntaxNode): boolean {
  if (node.type === 'true' || node.type === 'false') return true;
  return /literal$/.test(node.type) && node.type !== 'null_literal';
}

/** Simple type name: generics and package qualification dropped; arrays and primitives give undefined. */
function typeName(node: SyntaxNode): string | undefined {
  switch (node.type) {
    case 'type_identifier':
    case 'identifier':
      return node.text === 'var' ? undefined : node.text;
    case 'generic_type': {
      const inner = namedChildren(node)[0];
      return inner ? typeName(inner) : undefined;
    }
    case 'scoped_type_identifier':
    case 'scoped_identifier': {
      const last = namedChildren(node).at(-1);
      return last ? typeName(last) : undefined;
    }
    default:
      return undefined;
  }
}

function baseTypes(clause: SyntaxNode): SyntaxNode[] {
  const list = namedChildren(clause).find((c) => c.type === 'type_list');
  return list ? namedChildren(list) : namedChildren(clause);
}

function addTyped(types: Map<string, string>, typeNode: SyntaxNode | null, nameNode: SyntaxNode | null): void {
  if (!typeNode || nameNode?.type !== 'identifier' || types.has(nameNode.text)) return;
  const type = typeName(typeNode);
  if (type) types.set(nameNode.text, type);
}

/** Variables of a field or local declaration (`Foo a, b;`); `var` gives no type. */
function addDeclaration(types: Map<string, string>, declaration: SyntaxNode): void {
  const type = declaration.childForFieldName('type');
  for (const declarator of namedChildren(declaration)) {
    if (declarator.type === 'variable_declarator') addTyped(types, type, declarator.childForFieldName('name'));
  }
}

/** Fields and record components of a type. */
function typeScope(node: SyntaxNode): Map<string, string> {
  const types = new Map<string, string>();
  const params = node.childForFieldName('parameters');
  for (const param of params ? namedChildren(params) : []) {
    if (param.type !== 'formal_parameter') continue;
    addTyped(types, param.childForFieldName('type'), param.childForFieldName('name'));
  }
  const body = node.childForFieldName('body');
  for (const member of body ? namedChildren(body) : []) {
    if (member.type === 'field_declaration' || member.type === 'constant_declaration') addDeclaration(types, member);
  }
  return types;
}

/** Parameters, explicitly typed locals, for-each variables and resources anywhere inside a member. */
function memberScope(node: SyntaxNode): Map<string, string> {
  const types = new Map<string, string>();
  const visit = (n: SyntaxNode): void => {
    if (n.type === 'class_body') return; // anonymous classes have their own members
    if (n.type === 'formal_parameter' || n.type === 'enhanced_for_statement' || n.type === 'resource') {
      addTyped(types, n.childForFieldName('type'), n.childForFieldName('name'));
    } else if (n.type === 'local_variable_declaration') {
      addDeclaration(types, n);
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

function receiverType(ctx: Context, target: CallTarget): string | undefined {
  if (target.object === undefined || target.object === 'this') return undefined;
  return lookupType(ctx.scopes, target.object, target.viaThis === true);
}

interface CallTarget {
  callee: string;
  object?: string;
  /** The receiver was written `this.x`. */
  viaThis?: boolean;
}

/** `foo()`, `obj.bar()`, `this.bar()`, `this.field.bar()`, `Type.call()`; undefined for other shapes. */
function callTarget(call: SyntaxNode): CallTarget | undefined {
  const callee = call.childForFieldName('name')?.text;
  if (!callee) return undefined;
  const receiver = call.childForFieldName('object');
  if (!receiver) return { callee };
  if (receiver.type === 'identifier' || receiver.type === 'this') return { callee, object: receiver.text };
  if (receiver.type === 'field_access' && receiver.childForFieldName('object')?.type === 'this') {
    const field = receiver.childForFieldName('field');
    if (field?.type === 'identifier') return { callee, object: field.text, viaThis: true };
  }
  return undefined; // super.x(), a.b.c(), f().g()...
}

/** RestTemplate-typed receiver, or an untyped one named like one (`restTemplate`, `rest`). */
function isTemplateReceiver(ctx: Context, target: CallTarget): boolean {
  const type = receiverType(ctx, target);
  if (type) return TEMPLATE_TYPE.test(type);
  return target.object !== undefined && TEMPLATE_NAME.test(target.object);
}

function callArgs(call: SyntaxNode): SyntaxNode[] {
  const list = call.childForFieldName('arguments');
  return list ? namedChildren(list) : [];
}

/** URL of the first argument: a string, a `"/a/" + id` concatenation, or `URI.create(...)` of one. */
function firstUrl(call: SyntaxNode): string | undefined {
  const first = callArgs(call)[0];
  if (!first) return undefined;
  if (first.type === 'method_invocation' && first.childForFieldName('name')?.text === 'create') {
    const inner = callArgs(first)[0];
    return inner ? urlValue(inner) : undefined;
  }
  return urlValue(first);
}

/** String literal content; concatenations starting with a literal get `{}` for other parts. */
function urlValue(node: SyntaxNode): string | undefined {
  if (node.type === 'string_literal') return stringValue(node);
  if (node.type !== 'binary_expression' || node.childForFieldName('operator')?.type !== '+') return undefined;
  const parts = concatParts(node);
  if (parts[0]?.type !== 'string_literal') return undefined;
  return parts.map((p) => (p.type === 'string_literal' ? (stringValue(p) ?? '{}') : '{}')).join('');
}

function concatParts(node: SyntaxNode): SyntaxNode[] {
  if (node.type !== 'binary_expression' || node.childForFieldName('operator')?.type !== '+') return [node];
  const left = node.childForFieldName('left');
  const right = node.childForFieldName('right');
  return [...(left ? concatParts(left) : []), ...(right ? concatParts(right) : [])];
}

function stringValue(node: SyntaxNode): string | undefined {
  return node.type === 'string_literal' ? node.text.slice(1, -1) : undefined;
}

/** `HttpMethod.POST` / `RequestMethod.POST` / statically imported `POST` → `POST`. */
function httpMethodOf(node: SyntaxNode): string | undefined {
  const name =
    node.type === 'field_access'
      ? node.childForFieldName('field')?.text
      : node.type === 'identifier'
        ? node.text
        : undefined;
  return name && /^[A-Z]+$/.test(name) ? name : undefined;
}

/** True when a method chain below `node` calls `name` (`HttpRequest.newBuilder().uri(...)`). */
function chainHas(node: SyntaxNode, name: string): boolean {
  let current: SyntaxNode | null = node;
  while (current?.type === 'method_invocation') {
    if (current.childForFieldName('name')?.text === name) return true;
    current = current.childForFieldName('object');
  }
  return false;
}

/** HTTP method from the builder chain above `node`: `.GET()`, `.POST(...)`, `.method("PATCH", ...)`. */
function builderMethod(node: SyntaxNode): string {
  let current = node;
  for (;;) {
    const parent = current.parent;
    if (parent?.type !== 'method_invocation' || parent.childForFieldName('object')?.id !== current.id) break;
    current = parent;
    const name = current.childForFieldName('name')?.text;
    if (name && BUILDER_VERBS.has(name)) return name;
    if (name === 'method') {
      const first = callArgs(current)[0];
      const verb = first ? stringValue(first) : undefined;
      if (verb) return verb.toUpperCase();
    }
  }
  return 'GET';
}

// ---- Spring and JAX-RS routes ----

interface Annotation {
  /** Simple name without package: `GetMapping`, `Path`. */
  name: string;
  node: SyntaxNode;
}

function annotations(node: SyntaxNode): Annotation[] {
  const mods = modifiersOf(node);
  const result: Annotation[] = [];
  for (const child of mods ? namedChildren(mods) : []) {
    if (child.type !== 'annotation' && child.type !== 'marker_annotation') continue;
    const nameNode = child.childForFieldName('name');
    const name = nameNode ? typeName(nameNode) : undefined;
    if (name) result.push({ name, node: child });
  }
  return result;
}

/** Value of an annotation argument: positional, or `key = value` for one of `keys`. */
function annotationArg(annotation: SyntaxNode, keys: string[], positional: boolean): SyntaxNode | undefined {
  const args = annotation.childForFieldName('arguments');
  for (const arg of args ? namedChildren(args) : []) {
    if (arg.type === 'element_value_pair') {
      const key = arg.childForFieldName('key')?.text;
      if (key && keys.includes(key)) return arg.childForFieldName('value') ?? undefined;
    } else if (positional) {
      return arg;
    }
  }
  return undefined;
}

/** First element of an array initializer, or the node itself. */
function firstValue(node: SyntaxNode | undefined): SyntaxNode | undefined {
  return node?.type === 'element_value_array_initializer' ? namedChildren(node)[0] : node;
}

/** Path of a mapping annotation (`"/x"`, `value = "/x"`, `path = {"/x", "/y"}`); `''` when absent. */
function annotationPath(annotation: SyntaxNode): string {
  const value = firstValue(annotationArg(annotation, ['value', 'path'], true));
  return (value && urlValue(value)) ?? '';
}

function classPrefix(node: SyntaxNode): string {
  const annotation = annotations(node).find((a) => a.name === 'RequestMapping' || a.name === 'Path');
  return annotation ? annotationPath(annotation.node) : '';
}

/** HTTP endpoint of a handler method from Spring `@XMapping` or JAX-RS `@GET` + `@Path`. */
function methodRoute(node: SyntaxNode, prefix: string): HttpEndpoint | undefined {
  const annots = annotations(node);
  const spring = annots.find((a) => SPRING_MAPPINGS.has(a.name));
  if (spring) {
    let method = SPRING_MAPPINGS.get(spring.name) ?? 'ANY';
    if (spring.name === 'RequestMapping') {
      const value = firstValue(annotationArg(spring.node, ['method'], false));
      method = (value && httpMethodOf(value)) ?? 'ANY';
    }
    return { method, path: joinPath(prefix, annotationPath(spring.node)) };
  }
  const verb = annots.find((a) => JAXRS_VERBS.has(a.name));
  if (!verb) return undefined;
  const path = annots.find((a) => a.name === 'Path');
  return { method: verb.name, path: joinPath(prefix, path ? annotationPath(path.node) : '') };
}

/** Joins route segments: leading `/`, collapsed slashes, no trailing slash (root stays `/`). */
function joinPath(prefix: string, template: string): string {
  const path = `/${prefix}/${template}`.replace(/\/+/g, '/');
  return path.length > 1 ? path.replace(/\/$/, '') : path;
}
