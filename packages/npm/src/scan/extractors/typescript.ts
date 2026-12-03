import type { SymbolKind } from '../../graph/schema.js';
import { lineRange, namedChildren, type SyntaxNode } from '../parser.js';
import {
  emptyExtraction,
  type ExtractedImport,
  type FileExtraction,
  type HttpEndpoint,
  type ImportBinding,
  type LanguageId,
} from '../types.js';

type TsLanguage = Exclude<LanguageId, 'python'>;

const FUNCTION_DECLARATIONS = new Set(['function_declaration', 'generator_function_declaration', 'function_signature']);
const CLASS_DECLARATIONS = new Set(['class_declaration', 'abstract_class_declaration', 'class']);
const FUNCTION_VALUES = new Set(['arrow_function', 'function_expression', 'function', 'generator_function']);
const METHOD_MEMBERS = new Set(['method_definition', 'method_signature', 'abstract_method_signature']);
const FIELD_MEMBERS = new Set(['public_field_definition', 'field_definition']);
const JSX_TYPES = new Set(['jsx_element', 'jsx_self_closing_element', 'jsx_fragment']);
const DOTTED_NAME = /^[\w$]+(\.[\w$]+)*$/;
/**
 * A string naming server code by its dotted path, as web frameworks call it from the browser
 * (`frappe.call({ method: "app.module.func" })`). Linked to Python code when it resolves.
 */
const DOTTED_REF = /^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*){2,}$/;
const FILE_LIKE = /\.(?:js|jsx|ts|tsx|mjs|cjs|css|scss|less|py|json|html|vue|svg|png|jpg|md|txt|bundle)$/i;
const MAX_REFS = 400;
const MCP_REGISTRATIONS = new Map([
  ['registerTool', 'tool'],
  ['tool', 'tool'],
  ['registerResource', 'resource'],
  ['resource', 'resource'],
  ['registerPrompt', 'prompt'],
  ['prompt', 'prompt'],
]);
const HTTP_VERBS = new Set(['get', 'post', 'put', 'patch', 'delete', 'all', 'options', 'head']);
/** NestJS method decorators → HTTP method. */
const NEST_VERBS = new Map([
  ['Get', 'GET'],
  ['Post', 'POST'],
  ['Put', 'PUT'],
  ['Patch', 'PATCH'],
  ['Delete', 'DELETE'],
  ['Options', 'OPTIONS'],
  ['Head', 'HEAD'],
  ['All', 'ANY'],
]);
/** Methods of HTTP-client-looking receivers (`http.get(url)`, `this.api.post(url, body)`). */
const CLIENT_VERBS = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);
/** Receivers known to be HTTP clients: any literal first argument is a URL. */
const KNOWN_CLIENTS = new Set(['axios', 'ky', 'got', 'superagent']);
/** Receivers that register server routes (`router.get('/x', controller.list)`), never clients. */
const SERVER_RECEIVER = /^(app|server)$|[rR]outer$/;
/** Parents that continue a method chain (`a.b().c()`, `await a.b()`). */
const CHAIN_PARENTS = new Set(['call_expression', 'member_expression', 'await_expression', 'parenthesized_expression']);

/** Extracts symbols, imports, calls and heritage from a TypeScript/TSX/JavaScript tree. */
export function extractTypeScript(root: SyntaxNode, lang: TsLanguage): FileExtraction {
  return new TsExtractor(root, lang).run();
}

class TsExtractor {
  private readonly out = emptyExtraction();
  private readonly names = new Set<string>();
  /** Declaration node id → qualified name of the symbol whose calls it holds. */
  private readonly owners = new Map<number, string>();
  /** Names exported through a local `export { a, b as c }` or `export default a`. */
  private readonly clauseExports = new Set<string>();
  private readonly seenCalls = new Set<string>();
  private readonly seenRequests = new Set<string>();
  private readonly seenRefs = new Set<string>();
  /** Class members reported as `route` (NestJS handlers), exported with their class. */
  private readonly memberRoutes = new Set<string>();

  constructor(
    private readonly root: SyntaxNode,
    private readonly lang: TsLanguage,
  ) {}

  run(): FileExtraction {
    for (const stmt of namedChildren(this.root)) this.collectClauseExports(stmt);
    for (const stmt of namedChildren(this.root)) this.visitTopLevel(stmt);
    this.applyClauseExports();
    this.walk(this.root, undefined);
    return this.out;
  }

  // ---- symbols ----

  private visitTopLevel(stmt: SyntaxNode): void {
    if (stmt.type === 'export_statement') {
      this.visitExport(stmt);
    } else if (stmt.type === 'import_statement') {
      this.addImportStatement(stmt);
    } else if (stmt.type === 'ambient_declaration') {
      for (const inner of namedChildren(stmt)) this.visitDeclaration(inner, stmt, false);
    } else {
      this.visitDeclaration(stmt, stmt, false);
    }
  }

  private visitExport(stmt: SyntaxNode): void {
    const source = stmt.childForFieldName('source');
    if (source) {
      this.addReexport(stmt, source);
      return;
    }
    const declaration = stmt.childForFieldName('declaration');
    if (declaration) {
      this.visitDeclaration(declaration, stmt, true);
      return;
    }
    // `export default <expr>`: anonymous functions/classes are named `default`.
    const value = stmt.childForFieldName('value');
    if (!value) return;
    if (FUNCTION_VALUES.has(value.type)) {
      this.addFunction('default', value, stmt, true);
    } else if (CLASS_DECLARATIONS.has(value.type)) {
      this.addClass(nameOf(value) ?? 'default', value, stmt, true);
    }
  }

  /** `range` covers `outer`, the full statement (including `export` when present). */
  private visitDeclaration(node: SyntaxNode, outer: SyntaxNode, exported: boolean): void {
    const name = nameOf(node);
    if (FUNCTION_DECLARATIONS.has(node.type)) {
      this.addFunction(name ?? 'default', node, outer, exported);
    } else if (CLASS_DECLARATIONS.has(node.type)) {
      this.addClass(name ?? 'default', node, outer, exported);
    } else if (node.type === 'interface_declaration' && name) {
      this.addSymbol(name, 'interface', outer, exported, node);
      this.addInterfaceHeritage(name, node);
    } else if ((node.type === 'type_alias_declaration' || node.type === 'enum_declaration') && name) {
      this.addSymbol(name, 'type', outer, exported, node);
    } else if (node.type === 'lexical_declaration' || node.type === 'variable_declaration') {
      for (const declarator of namedChildren(node)) {
        if (declarator.type === 'variable_declarator') this.visitDeclarator(declarator, outer, exported);
      }
    }
  }

  private visitDeclarator(declarator: SyntaxNode, outer: SyntaxNode, exported: boolean): void {
    const nameNode = declarator.childForFieldName('name');
    if (nameNode?.type !== 'identifier') return; // destructuring patterns are not symbols
    const value = declarator.childForFieldName('value');
    if (value && FUNCTION_VALUES.has(value.type)) {
      this.addFunction(nameNode.text, value, outer, exported);
    } else if (exported || this.clauseExports.has(nameNode.text)) {
      this.addSymbol(nameNode.text, 'variable', outer, exported, declarator);
    }
  }

  private addFunction(name: string, fn: SyntaxNode, outer: SyntaxNode, exported: boolean): void {
    this.addSymbol(name, this.isComponent(name, fn) ? 'component' : 'function', outer, exported, fn);
  }

  private addClass(name: string, node: SyntaxNode, outer: SyntaxNode, exported: boolean): void {
    this.addSymbol(name, 'class', outer, exported, node);
    this.addClassHeritage(name, node);
    const body = node.childForFieldName('body');
    if (!body) return;
    const prefix = controllerPrefix(classDecorators(node));
    for (const member of namedChildren(body)) {
      const memberName = member.childForFieldName('name') ?? member.childForFieldName('property');
      if (!memberName || memberName.text === 'constructor') continue;
      const value = member.childForFieldName('value');
      const isMethod =
        METHOD_MEMBERS.has(member.type) ||
        (FIELD_MEMBERS.has(member.type) && value !== null && FUNCTION_VALUES.has(value.type));
      if (!isMethod) continue;
      const qualified = `${name}.${memberName.text}`;
      const http = prefix === undefined ? undefined : nestEndpoint(prefix, memberDecorators(member));
      if (http) this.memberRoutes.add(qualified);
      this.addSymbol(qualified, http ? 'route' : 'method', member, exported, member, http);
    }
  }

  private addSymbol(
    name: string,
    kind: SymbolKind,
    rangeNode: SyntaxNode,
    exported: boolean,
    owner: SyntaxNode,
    http?: HttpEndpoint,
  ): void {
    // Calls inside a repeated declaration (e.g. an overload's implementation) still belong to `name`.
    this.owners.set(owner.id, name);
    if (this.names.has(name)) return;
    this.names.add(name);
    this.out.symbols.push({ name, kind, range: lineRange(rangeNode), exported, ...(http ? { http } : {}) });
  }

  private isComponent(name: string, fn: SyntaxNode): boolean {
    if (this.lang === 'typescript' || !/^[A-Z]/.test(name)) return false;
    const body = fn.childForFieldName('body');
    return body !== null && containsJsx(body);
  }

  // ---- exports ----

  private collectClauseExports(stmt: SyntaxNode): void {
    if (stmt.type !== 'export_statement' || stmt.childForFieldName('source')) return;
    const value = stmt.childForFieldName('value');
    if (value?.type === 'identifier') this.clauseExports.add(value.text);
    for (const clause of namedChildren(stmt)) {
      if (clause.type !== 'export_clause') continue;
      for (const spec of namedChildren(clause)) {
        const local = spec.childForFieldName('name');
        if (local) this.clauseExports.add(local.text);
      }
    }
  }

  private applyClauseExports(): void {
    const exportedClasses = new Set<string>();
    for (const symbol of this.out.symbols) {
      if (symbol.name.includes('.')) continue;
      if (this.clauseExports.has(symbol.name)) symbol.exported = true;
      if (symbol.kind === 'class' && symbol.exported) exportedClasses.add(symbol.name);
    }
    for (const symbol of this.out.symbols) {
      const owner = symbol.name.split('.')[0] ?? '';
      const isMember = symbol.kind === 'method' || this.memberRoutes.has(symbol.name);
      if (isMember && exportedClasses.has(owner)) symbol.exported = true;
    }
  }

  // ---- imports ----

  private addImportStatement(stmt: SyntaxNode): void {
    const source = stmt.childForFieldName('source');
    const bindings: ImportBinding[] = [];
    const typeFlags: boolean[] = [];
    let specifier = source ? stringContent(source) : undefined;

    for (const child of namedChildren(stmt)) {
      if (child.type === 'import_require_clause') {
        // `import x = require('m')`
        const local = namedChildren(child).find((c) => c.type === 'identifier');
        const req = child.childForFieldName('source');
        if (req) specifier = stringContent(req);
        if (local) bindings.push({ local: local.text, imported: '*' });
      }
      if (child.type !== 'import_clause') continue;
      for (const part of namedChildren(child)) {
        if (part.type === 'identifier') {
          bindings.push({ local: part.text, imported: 'default' });
          typeFlags.push(false);
        } else if (part.type === 'namespace_import') {
          const local = namedChildren(part)[0];
          if (local) bindings.push({ local: local.text, imported: '*' });
          typeFlags.push(false);
        } else if (part.type === 'named_imports') {
          for (const spec of namedChildren(part)) {
            const binding = specifierBinding(spec, 'name', 'alias');
            if (!binding) continue;
            bindings.push({ local: binding.alias, imported: binding.name });
            typeFlags.push(hasTypeKeyword(spec));
          }
        }
      }
    }
    if (specifier === undefined) return;
    const typeOnly = hasTypeKeyword(stmt) || (typeFlags.length > 0 && typeFlags.every(Boolean));
    this.pushImport({ specifier, bindings, line: line(stmt), ...(typeOnly ? { typeOnly } : {}) });
  }

  private addReexport(stmt: SyntaxNode, source: SyntaxNode): void {
    const bindings: ImportBinding[] = [];
    const typeFlags: boolean[] = [];
    for (const child of namedChildren(stmt)) {
      if (child.type === 'namespace_export') {
        // `export * as ns from 'm'`
        const local = namedChildren(child)[0];
        if (local) bindings.push({ local: local.text, imported: '*' });
        typeFlags.push(false);
      }
      if (child.type !== 'export_clause') continue;
      for (const spec of namedChildren(child)) {
        const binding = specifierBinding(spec, 'name', 'alias');
        if (!binding) continue;
        bindings.push({ local: binding.alias, imported: binding.name });
        typeFlags.push(hasTypeKeyword(spec));
      }
    }
    const typeOnly = hasTypeKeyword(stmt) || (typeFlags.length > 0 && typeFlags.every(Boolean));
    this.pushImport({
      specifier: stringContent(source),
      bindings,
      line: line(stmt),
      ...(typeOnly ? { typeOnly } : {}),
      reexport: true,
    });
  }

  /** `require('m')` and `import('m')` with a string literal argument, anywhere in the file. */
  private addDynamicImport(call: SyntaxNode): boolean {
    const fn = call.childForFieldName('function');
    const isRequire = fn?.type === 'identifier' && fn.text === 'require';
    if (!isRequire && fn?.type !== 'import') return false;
    const arg = call.childForFieldName('arguments');
    const literal = arg ? namedChildren(arg)[0] : undefined;
    if (literal?.type !== 'string') return isRequire;

    const declarator = call.parent;
    const bindings =
      isRequire && declarator?.type === 'variable_declarator' && declarator.childForFieldName('value')?.id === call.id
        ? requireBindings(declarator.childForFieldName('name'))
        : [];
    const stmt = isRequire && declarator?.type === 'variable_declarator' ? (declarator.parent ?? call) : call;
    this.pushImport({ specifier: stringContent(literal), bindings, line: line(stmt) });
    return true;
  }

  private pushImport(entry: ExtractedImport): void {
    this.out.imports.push(entry);
  }

  // ---- calls ----

  private walk(node: SyntaxNode, caller: string | undefined, scopes: TypeScope[] = []): void {
    const owner = this.owners.get(node.id) ?? caller;
    const inner = enterScope(node, scopes);
    if (node.type === 'call_expression') {
      this.addRouteHandler(node);
      const isImport = this.addDynamicImport(node);
      if (!isImport && owner) {
        this.addCall(owner, unwrapAwait(node.childForFieldName('function')), node, inner);
        this.addRequest(owner, node);
      }
    } else if (node.type === 'new_expression' && owner) {
      this.addCall(owner, node.childForFieldName('constructor'), node, inner);
    } else if (node.type === 'string') {
      this.addDottedReference(owner ?? '', node);
    }
    for (const child of namedChildren(node)) this.walk(child, owner, inner);
  }

  /**
   * Anonymous entry-point callbacks (CLI commands, MCP tools, HTTP routes) become
   * `route` symbols that own the calls made inside the callback.
   */
  private addRouteHandler(call: SyntaxNode): void {
    const route = routeOf(call);
    if (!route) return;
    this.addSymbol(this.uniqueName(route.name), 'route', statementOf(call), false, route.handler, route.http);
  }

  /**
   * A dotted string (`"app.module.func"`) that may name code in another language. Reported like an
   * import plus a call; the assembler keeps it only when it resolves. Code outside any symbol
   * (callbacks passed to a framework) reports `''` as its caller: the file itself.
   */
  private addDottedReference(caller: string, node: SyntaxNode): void {
    if (this.seenRefs.size >= MAX_REFS) return;
    const value = stringContent(node);
    if (!DOTTED_REF.test(value) || FILE_LIKE.test(value)) return;
    const key = `${caller}\0${value}`;
    if (this.seenRefs.has(key)) return;
    this.seenRefs.add(key);
    const dot = value.lastIndexOf('.');
    const local = `\0ref:${value}`; // cannot clash with a real name
    this.pushImport({ specifier: value.slice(0, dot), bindings: [{ local, imported: value.slice(dot + 1) }], line: line(node), reference: true });
    this.out.calls.push({ caller, callee: local, line: line(node) });
  }

  private addRequest(caller: string, call: SyntaxNode): void {
    const request = requestOf(call);
    if (!request) return;
    const key = `${caller}\0${request.method}\0${request.url}`;
    if (this.seenRequests.has(key)) return;
    this.seenRequests.add(key);
    this.out.requests.push({ caller, ...request, line: line(call) });
  }

  /** `name`, or `name (2)`, `name (3)`... when already taken in this file. */
  private uniqueName(name: string): string {
    if (!this.names.has(name)) return name;
    let n = 2;
    while (this.names.has(`${name} (${n})`)) n++;
    return `${name} (${n})`;
  }

  private addCall(caller: string, target: SyntaxNode | null, node: SyntaxNode, scopes: TypeScope[]): void {
    if (!target) return;
    let callee: string;
    let object: string | undefined;
    let objectType: string | undefined;
    if (target.type === 'identifier') {
      callee = target.text;
    } else if (target.type === 'member_expression') {
      const receiver = target.childForFieldName('object');
      const property = target.childForFieldName('property');
      if (!receiver || !property) return;
      const field = thisField(receiver);
      if (receiver.type === 'identifier') {
        object = receiver.text;
        objectType = lookupType(scopes, object, false);
      } else if (receiver.type === 'this') {
        object = 'this';
      } else if (field) {
        // `this.svc.find()` is reported as a call on `svc`, typed from the class fields.
        object = field;
        objectType = lookupType(scopes, field, true);
      } else {
        return; // a.b.c(), f().g()...
      }
      callee = property.text;
    } else {
      return; // super(), arr[0]()...
    }
    const key = `${caller}\0${callee}\0${object ?? ''}`;
    if (this.seenCalls.has(key)) return;
    this.seenCalls.add(key);
    this.out.calls.push({
      caller,
      callee,
      ...(object !== undefined ? { object } : {}),
      ...(objectType !== undefined ? { objectType } : {}),
      line: line(node),
    });
  }

  // ---- heritage ----

  private addClassHeritage(symbol: string, node: SyntaxNode): void {
    const heritage = namedChildren(node).find((c) => c.type === 'class_heritage');
    if (!heritage) return;
    for (const clause of namedChildren(heritage)) {
      if (clause.type === 'extends_clause') {
        for (const value of namedChildren(clause)) this.addHeritage(symbol, 'extends', value);
      } else if (clause.type === 'implements_clause') {
        for (const type of namedChildren(clause)) this.addHeritage(symbol, 'implements', type);
      } else {
        // JavaScript grammar: `class_heritage` holds the base expression directly.
        this.addHeritage(symbol, 'extends', clause);
      }
    }
  }

  private addInterfaceHeritage(symbol: string, node: SyntaxNode): void {
    const clause = namedChildren(node).find((c) => c.type === 'extends_type_clause');
    if (!clause) return;
    for (const type of namedChildren(clause)) this.addHeritage(symbol, 'extends', type);
  }

  private addHeritage(symbol: string, relation: 'extends' | 'implements', node: SyntaxNode): void {
    const target = heritageTarget(node);
    if (target) this.out.heritage.push({ symbol, relation, target });
  }
}

// ---- helpers ----

function nameOf(node: SyntaxNode): string | undefined {
  return node.childForFieldName('name')?.text;
}

function line(node: SyntaxNode): number {
  return node.startPosition.row + 1;
}

/** Text of a string literal without its quotes. */
function stringContent(node: SyntaxNode): string {
  return node.text.slice(1, -1);
}

/** True when `node` has an anonymous `type` keyword child (`import type`, `type a` specifiers). */
function hasTypeKeyword(node: SyntaxNode): boolean {
  return hasKeyword(node, 'type');
}

function specifierBinding(
  spec: SyntaxNode,
  nameField: string,
  aliasField: string,
): { name: string; alias: string } | undefined {
  const name = spec.childForFieldName(nameField)?.text;
  if (!name) return undefined;
  return { name, alias: spec.childForFieldName(aliasField)?.text ?? name };
}

function requireBindings(pattern: SyntaxNode | null): ImportBinding[] {
  if (pattern?.type === 'identifier') return [{ local: pattern.text, imported: '*' }];
  if (pattern?.type !== 'object_pattern') return [];
  const bindings: ImportBinding[] = [];
  for (const prop of namedChildren(pattern)) {
    if (prop.type === 'shorthand_property_identifier_pattern') {
      bindings.push({ local: prop.text, imported: prop.text });
    } else if (prop.type === 'pair_pattern') {
      const key = prop.childForFieldName('key');
      const value = prop.childForFieldName('value');
      if (key && value?.type === 'identifier') bindings.push({ local: value.text, imported: key.text });
    }
  }
  return bindings;
}

interface Route {
  name: string;
  handler: SyntaxNode;
  http?: HttpEndpoint;
}

/** Recognises `x.command('n').action(fn)`, `x.registerTool('n', ..., fn)`, `app.get('/p', ..., fn)`... */
function routeOf(call: SyntaxNode): Route | undefined {
  const fn = call.childForFieldName('function');
  if (fn?.type !== 'member_expression') return undefined;
  const method = fn.childForFieldName('property')?.text;
  const receiver = fn.childForFieldName('object');
  const args = callArguments(call);
  // The last function argument is the handler; earlier ones are middleware.
  const handler = args.findLast((arg) => FUNCTION_VALUES.has(arg.type));
  if (!method || !receiver || !handler) return undefined;

  if (method === 'action') {
    const command = commandInChain(receiver);
    return command ? { name: `command:${command}`, handler } : undefined;
  }
  const first = args[0] ? literalText(args[0]) : undefined;
  if (!first) return undefined;
  if (method === 'command') {
    const word = firstWord(first);
    return word ? { name: `command:${word}`, handler } : undefined;
  }
  const mcpKind = MCP_REGISTRATIONS.get(method);
  if (mcpKind) return { name: `${mcpKind}:${first}`, handler };
  if (HTTP_VERBS.has(method) && receiver.type === 'identifier' && first.startsWith('/')) {
    const verb = method === 'all' ? 'ANY' : method.toUpperCase();
    return { name: `${method.toUpperCase()} ${first}`, handler, http: { method: verb, path: first } };
  }
  return undefined;
}

/** First word of the nearest `.command('<literal>')` call in a method chain. */
function commandInChain(node: SyntaxNode): string | undefined {
  let current: SyntaxNode | null = node;
  while (current?.type === 'call_expression') {
    const fn: SyntaxNode | null = current.childForFieldName('function');
    if (fn?.type !== 'member_expression') return undefined;
    if (fn.childForFieldName('property')?.text === 'command') {
      const arg = callArguments(current)[0];
      const literal = arg ? literalText(arg) : undefined;
      return literal === undefined ? undefined : firstWord(literal);
    }
    current = fn.childForFieldName('object');
  }
  return undefined;
}

function callArguments(call: SyntaxNode): SyntaxNode[] {
  const args = call.childForFieldName('arguments');
  return args?.type === 'arguments' ? namedChildren(args).filter((a) => a.type !== 'comment') : [];
}

/** Content of a string literal or substitution-free template literal; undefined otherwise. */
function literalText(node: SyntaxNode): string | undefined {
  if (node.type === 'string') return stringContent(node);
  if (node.type !== 'template_string') return undefined;
  if (namedChildren(node).some((c) => c.type === 'template_substitution')) return undefined;
  return stringContent(node);
}

function firstWord(text: string): string | undefined {
  return text.trim().split(/\s+/)[0] || undefined;
}

/** The statement holding a call chain, or the call itself when it is not a statement. */
function statementOf(call: SyntaxNode): SyntaxNode {
  let top = call;
  while (top.parent && CHAIN_PARENTS.has(top.parent.type)) top = top.parent;
  return top.parent?.type === 'expression_statement' ? top.parent : call;
}

function containsJsx(node: SyntaxNode): boolean {
  if (JSX_TYPES.has(node.type)) return true;
  return namedChildren(node).some(containsJsx);
}

/** Base name as written (`B`, `ns.B`), generic arguments dropped; undefined for other expressions. */
function heritageTarget(node: SyntaxNode): string | undefined {
  if (node.type === 'type_arguments') return undefined;
  const base = node.type === 'generic_type' ? node.childForFieldName('name') : node;
  if (!base) return undefined;
  const readable = ['identifier', 'type_identifier', 'member_expression', 'nested_type_identifier'];
  if (!readable.includes(base.type) || !DOTTED_NAME.test(base.text)) return undefined;
  return base.text;
}

// ---- NestJS controllers ----

/** Decorators of a class, including those written before `export`. */
function classDecorators(node: SyntaxNode): SyntaxNode[] {
  const outer = node.parent?.type === 'export_statement' ? namedChildren(node.parent) : [];
  return [...outer, ...namedChildren(node)].filter((c) => c.type === 'decorator');
}

/**
 * Decorators of a class member: its children in the JavaScript grammar, the
 * preceding siblings in the class body in the TypeScript grammar.
 */
function memberDecorators(member: SyntaxNode): SyntaxNode[] {
  const result = namedChildren(member).filter((c) => c.type === 'decorator');
  for (let prev = member.previousNamedSibling; prev?.type === 'decorator'; prev = prev.previousNamedSibling) {
    result.push(prev);
  }
  return result;
}

/** Name and arguments of `@Name(...)` or `@Name`. */
function decoratorCall(decorator: SyntaxNode): { name: string; args: SyntaxNode[] } | undefined {
  const expr = namedChildren(decorator)[0];
  if (expr?.type === 'identifier') return { name: expr.text, args: [] };
  if (expr?.type !== 'call_expression') return undefined;
  const fn = expr.childForFieldName('function');
  return fn?.type === 'identifier' ? { name: fn.text, args: callArguments(expr) } : undefined;
}

/** Path of `@Controller('users')`, `@Controller({ path: 'users' })` or `@Controller()` (''); undefined without one. */
function controllerPrefix(decorators: SyntaxNode[]): string | undefined {
  for (const decorator of decorators) {
    const call = decoratorCall(decorator);
    if (call?.name === 'Controller') return decoratorPath(call.args[0]);
  }
  return undefined;
}

function nestEndpoint(prefix: string, decorators: SyntaxNode[]): HttpEndpoint | undefined {
  for (const decorator of decorators) {
    const call = decoratorCall(decorator);
    const method = call ? NEST_VERBS.get(call.name) : undefined;
    if (call && method) return { method, path: joinPaths(prefix, decoratorPath(call.args[0])) };
  }
  return undefined;
}

/** A decorator path argument: a literal, the first entry of an array, or an object's `path`. */
function decoratorPath(arg: SyntaxNode | undefined): string {
  if (!arg) return '';
  if (arg.type === 'array') return decoratorPath(namedChildren(arg)[0]);
  if (arg.type === 'object') return decoratorPath(objectProperty(arg, 'path'));
  return literalText(arg) ?? '';
}

/** `/` + parts joined with `/`, repeated and trailing slashes removed. */
function joinPaths(...parts: string[]): string {
  const joined = `/${parts.join('/')}`.replace(/\/{2,}/g, '/');
  return joined.length > 1 ? joined.replace(/\/$/, '') : joined;
}

// ---- outgoing HTTP requests ----

interface Request {
  method: string;
  url: string;
}

/**
 * Recognises `fetch(url, opts)`, `axios(...)`, `axios.get(url)`, `$.ajax({...})` and
 * `<client>.get(url, ...)` / `this.<client>.get(url, ...)` with a URL-like first argument.
 * Calls with a function argument are route registrations, not requests.
 */
function requestOf(call: SyntaxNode): Request | undefined {
  const fn = unwrapAwait(call.childForFieldName('function'));
  const args = callArguments(call);
  const [first, second] = args;
  if (!fn || !first || args.some((a) => FUNCTION_VALUES.has(a.type))) return undefined;

  if (fn.type === 'identifier') {
    if (fn.text === 'axios' && first.type === 'object') return configRequest(first);
    if (fn.text === 'fetch' || fn.text === 'axios') return withUrl(urlText(first), optionMethod(second, 'method'));
    // `__request(OpenAPI, { method: 'GET', url: '/api/v1/items/' })` (openapi-typescript-codegen) and similar.
    const config = args.find((a) => a.type === 'object' && objectProperty(a, 'url') && objectProperty(a, 'method'));
    const request = config ? configRequest(config) : undefined;
    return request && isUrlLike(request.url) ? request : undefined;
  }
  if (fn.type !== 'member_expression') return undefined;
  const method = fn.childForFieldName('property')?.text;
  // Generated OpenAPI clients (hey-api, openapi-typescript-codegen, orval…):
  // `(options.client ?? client).post({ url: '/api/v1/items', ... })` on any receiver,
  // and `__request(OpenAPI, { method: 'GET', url })` style calls with a URL-like `url`.
  if (method && CLIENT_VERBS.has(method) && first.type === 'object') {
    const urlNode = objectProperty(first, 'url');
    const url = urlNode ? urlText(urlNode) : undefined;
    if (url !== undefined && isUrlLike(url)) return { method: method.toUpperCase(), url };
  }
  const receiver = clientName(fn.childForFieldName('object'));
  if (!method || receiver === undefined) return undefined;

  if (receiver === 'axios' && method === 'request') return configRequest(first);
  if (receiver === '$' && method === 'ajax') return configRequest(first);
  if (!CLIENT_VERBS.has(method) || SERVER_RECEIVER.test(receiver)) return undefined;
  const url = urlText(first);
  if (url === undefined || (!KNOWN_CLIENTS.has(receiver) && !isUrlLike(url))) return undefined;
  return { method: method.toUpperCase(), url };
}

/** `http` for receivers `http` and `this.http`; undefined for other receivers. */
function clientName(receiver: SyntaxNode | null): string | undefined {
  if (receiver?.type === 'identifier') return receiver.text;
  if (receiver?.type !== 'member_expression' || receiver.childForFieldName('object')?.type !== 'this') return undefined;
  return receiver.childForFieldName('property')?.text;
}

function withUrl(url: string | undefined, method: string): Request | undefined {
  return url === undefined ? undefined : { method, url };
}

/** `{ url, method }` (axios) or `{ url, type }` (jQuery) config objects. */
function configRequest(config: SyntaxNode): Request | undefined {
  if (config.type !== 'object') return undefined;
  const urlNode = objectProperty(config, 'url');
  const method = optionMethod(config, objectProperty(config, 'method') ? 'method' : 'type');
  return withUrl(urlNode ? urlText(urlNode) : undefined, method);
}

/** Uppercased string value of `key` in an options object literal; `GET` otherwise. */
function optionMethod(options: SyntaxNode | undefined, key: string): string {
  const value = options?.type === 'object' ? objectProperty(options, key) : undefined;
  const text = value ? literalText(value) : undefined;
  return text ? text.toUpperCase() : 'GET';
}

/** Value of a `key: value` pair in an object literal. */
function objectProperty(object: SyntaxNode, key: string): SyntaxNode | undefined {
  for (const pair of namedChildren(object)) {
    if (pair.type !== 'pair') continue;
    const name = pair.childForFieldName('key');
    const text = name?.type === 'string' ? stringContent(name) : name?.text;
    if (text === key) return pair.childForFieldName('value') ?? undefined;
  }
  return undefined;
}

const isStringNode = (node: SyntaxNode): boolean => node.type === 'string' || node.type === 'template_string';

/**
 * URL of a string literal, a template literal (substitutions become `{}`) or a
 * concatenation starting with a literal (`'/a/' + id` → `/a/{}`); undefined otherwise.
 */
function urlText(node: SyntaxNode): string | undefined {
  if (node.type === 'string') return stringContent(node);
  if (node.type === 'template_string') return templateText(node);
  if (!isConcatenation(node)) return undefined;
  const parts = concatParts(node);
  if (!parts[0] || !isStringNode(parts[0])) return undefined;
  return parts.map((p) => (isStringNode(p) ? urlText(p) : '{}')).join('');
}

function isConcatenation(node: SyntaxNode): boolean {
  return node.type === 'binary_expression' && node.childForFieldName('operator')?.text === '+';
}

/** Operands of a `+` chain, left to right. */
function concatParts(node: SyntaxNode): SyntaxNode[] {
  if (!isConcatenation(node)) return [node];
  const left = node.childForFieldName('left');
  const right = node.childForFieldName('right');
  return left && right ? [...concatParts(left), ...concatParts(right)] : [node];
}

/** Template literal text as written, without backticks, each `${...}` replaced by `{}`. */
function templateText(node: SyntaxNode): string {
  let result = '';
  for (const part of node.children) {
    if (!part || part.type === '`') continue;
    result += part.type === 'template_substitution' ? '{}' : part.text;
  }
  return result;
}

/** Starts with `/`, `http(s)://`, or an interpolation followed by `/` (`${API}/users`). */
function isUrlLike(url: string): boolean {
  return /^(\/|https?:\/\/|\{\}\/)/.test(url);
}

// ---- receiver types ----

/**
 * Declared types of names visible at a point: a module, a function (parameters and
 * locals) or a class (fields, for `this.x`). `null` marks a name bound without a
 * knowable type, so it shadows outer bindings.
 */
interface TypeScope {
  fields: boolean;
  types: Map<string, string | null>;
}

/** Scopes inside `node`: `scopes` plus the one `node` opens, if any. */
function enterScope(node: SyntaxNode, scopes: TypeScope[]): TypeScope[] {
  if (node.type === 'program') {
    return [{ fields: false, types: collectBindings(node, new Map()) }, ...scopes];
  }
  if (CLASS_DECLARATIONS.has(node.type)) {
    const body = node.childForFieldName('body');
    return body ? [{ fields: true, types: fieldTypes(body) }, ...scopes] : scopes;
  }
  const isFunction = FUNCTION_VALUES.has(node.type) || FUNCTION_DECLARATIONS.has(node.type) || node.type === 'method_definition';
  if (!isFunction) return scopes;
  const types = new Map<string, string | null>();
  for (const param of parameters(node)) types.set(param.name, param.type ?? null);
  const body = node.childForFieldName('body');
  if (body) collectBindings(body, types);
  return [{ fields: false, types }, ...scopes];
}

/** Type of `name`: from the nearest class fields for `this.x`, else the nearest binding outside classes. */
function lookupType(scopes: TypeScope[], name: string, fieldsOnly: boolean): string | undefined {
  for (const scope of scopes) {
    if (scope.fields !== fieldsOnly) continue;
    if (fieldsOnly || scope.types.has(name)) return scope.types.get(name) ?? undefined;
  }
  return undefined;
}

/** Variables declared under `node`, without entering nested functions or classes. */
function collectBindings(node: SyntaxNode, types: Map<string, string | null>): Map<string, string | null> {
  for (const child of namedChildren(node)) {
    if (FUNCTION_VALUES.has(child.type) || FUNCTION_DECLARATIONS.has(child.type) || CLASS_DECLARATIONS.has(child.type)) {
      continue;
    }
    if (child.type === 'variable_declarator') {
      const name = child.childForFieldName('name');
      if (name?.type === 'identifier') bind(types, name.text, declaredType(child));
    } else if (child.type === 'for_in_statement') {
      const left = child.childForFieldName('left');
      if (left?.type === 'identifier') bind(types, left.text, undefined);
    }
    collectBindings(child, types);
  }
  return types;
}

/** A name declared twice with different types has no knowable type. */
function bind(types: Map<string, string | null>, name: string, type: string | undefined): void {
  const previous = types.get(name);
  types.set(name, previous === undefined || previous === type ? (type ?? null) : null);
}

/** `const s: T = …`, `const s = new T()`, `const s = useMemo(() => new T(), [])`. */
function declaredType(node: SyntaxNode): string | undefined {
  const annotation = node.childForFieldName('type');
  if (annotation) return annotatedType(annotation);
  const value = node.childForFieldName('value');
  return value ? constructedType(value) ?? memoizedType(value) : undefined;
}

function constructedType(node: SyntaxNode): string | undefined {
  const inner = node.type === 'parenthesized_expression' ? namedChildren(node)[0] : node;
  if (inner?.type !== 'new_expression') return undefined;
  const ctor = inner.childForFieldName('constructor');
  return ctor ? simpleTypeName(ctor.text) : undefined;
}

function memoizedType(call: SyntaxNode): string | undefined {
  if (call.type !== 'call_expression' || call.childForFieldName('function')?.text !== 'useMemo') return undefined;
  const factory = callArguments(call)[0];
  const body = factory?.type === 'arrow_function' ? factory.childForFieldName('body') : null;
  return body ? constructedType(body) : undefined;
}

/** Field types of a class body, including TS parameter properties of its constructor. */
function fieldTypes(body: SyntaxNode): Map<string, string | null> {
  const types = new Map<string, string | null>();
  for (const member of namedChildren(body)) {
    if (FIELD_MEMBERS.has(member.type)) {
      const name = member.childForFieldName('name') ?? member.childForFieldName('property');
      if (name) bind(types, name.text, declaredType(member));
    } else if (member.type === 'method_definition' && nameOf(member) === 'constructor') {
      for (const param of parameters(member)) {
        if (param.property) bind(types, param.name, param.type);
      }
    }
  }
  return types;
}

interface Parameter {
  name: string;
  type?: string;
  /** TS parameter property (`constructor(private http: HttpClient)`). */
  property: boolean;
}

/** Simple identifier parameters of a function; destructured ones are skipped. */
function parameters(fn: SyntaxNode): Parameter[] {
  const params = fn.childForFieldName('parameters') ?? fn.childForFieldName('parameter');
  if (!params) return [];
  const list = params.type === 'formal_parameters' ? namedChildren(params) : [params];
  const result: Parameter[] = [];
  for (const param of list) {
    const pattern = param.childForFieldName('pattern') ?? param.childForFieldName('left') ?? param;
    if (pattern.type !== 'identifier') continue;
    const annotation = param.childForFieldName('type');
    const type = annotation ? annotatedType(annotation) : undefined;
    const property = namedChildren(param).some((c) => c.type === 'accessibility_modifier') || hasKeyword(param, 'readonly');
    result.push({ name: pattern.text, ...(type !== undefined ? { type } : {}), property });
  }
  return result;
}

/** `: ns.Repo<User> | null` → `Repo`; undefined for unions, arrays, literals... */
function annotatedType(annotation: SyntaxNode): string | undefined {
  const type = annotation.type === 'type_annotation' ? namedChildren(annotation)[0] : annotation;
  if (!type) return undefined;
  const members = type.text
    .split('|')
    .map((t) => t.trim())
    .filter((t) => t !== '' && t !== 'null' && t !== 'undefined');
  return members.length === 1 && members[0] ? simpleTypeName(members[0]) : undefined;
}

/** `ns.Repo<User>` → `Repo`; undefined when not a (dotted) type name. */
function simpleTypeName(text: string): string | undefined {
  const base = text.replace(/<[\s\S]*>$/, '').trim();
  if (!DOTTED_NAME.test(base)) return undefined;
  return base.slice(base.lastIndexOf('.') + 1);
}

/** `svc` for `this.svc`; undefined for other expressions. */
function thisField(node: SyntaxNode): string | undefined {
  if (node.type !== 'member_expression' || node.childForFieldName('object')?.type !== 'this') return undefined;
  const property = node.childForFieldName('property');
  return property?.type === 'property_identifier' ? property.text : undefined;
}

/** tree-sitter reads `await a.b<T>(x)` as a call of `await a.b`; returns `a.b`. */
function unwrapAwait(fn: SyntaxNode | null): SyntaxNode | null {
  return fn?.type === 'await_expression' ? (namedChildren(fn)[0] ?? null) : fn;
}

function hasKeyword(node: SyntaxNode, keyword: string): boolean {
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child && !child.isNamed && child.type === keyword) return true;
  }
  return false;
}
