import type { SymbolKind } from '../../graph/schema.js';
import { lineRange, namedChildren, type SyntaxNode } from '../parser.js';
import {
  emptyExtraction,
  type ExtractedImport,
  type FileExtraction,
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
const MCP_REGISTRATIONS = new Map([
  ['registerTool', 'tool'],
  ['tool', 'tool'],
  ['registerResource', 'resource'],
  ['resource', 'resource'],
  ['registerPrompt', 'prompt'],
  ['prompt', 'prompt'],
]);
const HTTP_VERBS = new Set(['get', 'post', 'put', 'patch', 'delete', 'all', 'options', 'head']);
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
    for (const member of namedChildren(body)) {
      const memberName = member.childForFieldName('name') ?? member.childForFieldName('property');
      if (!memberName || memberName.text === 'constructor') continue;
      const value = member.childForFieldName('value');
      const isMethod =
        METHOD_MEMBERS.has(member.type) ||
        (FIELD_MEMBERS.has(member.type) && value !== null && FUNCTION_VALUES.has(value.type));
      if (isMethod) this.addSymbol(`${name}.${memberName.text}`, 'method', member, exported, member);
    }
  }

  private addSymbol(
    name: string,
    kind: SymbolKind,
    rangeNode: SyntaxNode,
    exported: boolean,
    owner: SyntaxNode,
  ): void {
    // Calls inside a repeated declaration (e.g. an overload's implementation) still belong to `name`.
    this.owners.set(owner.id, name);
    if (this.names.has(name)) return;
    this.names.add(name);
    this.out.symbols.push({ name, kind, range: lineRange(rangeNode), exported });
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
      if (symbol.kind === 'method' && exportedClasses.has(owner)) symbol.exported = true;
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

  private walk(node: SyntaxNode, caller: string | undefined): void {
    const owner = this.owners.get(node.id) ?? caller;
    if (node.type === 'call_expression') {
      this.addRouteHandler(node);
      const isImport = this.addDynamicImport(node);
      if (!isImport && owner) this.addCall(owner, node.childForFieldName('function'), node);
    } else if (node.type === 'new_expression' && owner) {
      this.addCall(owner, node.childForFieldName('constructor'), node);
    }
    for (const child of namedChildren(node)) this.walk(child, owner);
  }

  /**
   * Anonymous entry-point callbacks (CLI commands, MCP tools, HTTP routes) become
   * `route` symbols that own the calls made inside the callback.
   */
  private addRouteHandler(call: SyntaxNode): void {
    const route = routeOf(call);
    if (!route) return;
    this.addSymbol(this.uniqueName(route.name), 'route', statementOf(call), false, route.handler);
  }

  /** `name`, or `name (2)`, `name (3)`... when already taken in this file. */
  private uniqueName(name: string): string {
    if (!this.names.has(name)) return name;
    let n = 2;
    while (this.names.has(`${name} (${n})`)) n++;
    return `${name} (${n})`;
  }

  private addCall(caller: string, target: SyntaxNode | null, node: SyntaxNode): void {
    if (!target) return;
    let callee: string;
    let object: string | undefined;
    if (target.type === 'identifier') {
      callee = target.text;
    } else if (target.type === 'member_expression') {
      const receiver = target.childForFieldName('object');
      const property = target.childForFieldName('property');
      if (!receiver || !property || (receiver.type !== 'identifier' && receiver.type !== 'this')) return;
      callee = property.text;
      object = receiver.text;
    } else {
      return; // super(), f().g(), arr[0]()...
    }
    const key = `${caller}\0${callee}\0${object ?? ''}`;
    if (this.seenCalls.has(key)) return;
    this.seenCalls.add(key);
    this.out.calls.push({ caller, callee, ...(object !== undefined ? { object } : {}), line: line(node) });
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
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child && !child.isNamed && child.type === 'type') return true;
  }
  return false;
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
    return { name: `${method.toUpperCase()} ${first}`, handler };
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
