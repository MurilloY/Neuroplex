import type { SymbolKind } from '../../graph/schema.js';
import { lineRange, namedChildren, type SyntaxNode } from '../parser.js';
import type { ExtractedCall, FileExtraction } from '../types.js';
import { joinPath } from './csharp.js';
import { ExtractionSink, lineOf, valueDoc } from './sink.js';

/**
 * C and C++ share one extractor (the C++ grammar reads C). Symbols are named without their
 * namespace (`DB.Get`, not `leveldb.DB.Get`), as in Java. Functions and members without a body
 * are reported as declarations; `declarations.ts` drops those defined in another file.
 */

const TYPE_SPECIFIERS = new Map<string, SymbolKind>([
  ['class_specifier', 'class'],
  ['struct_specifier', 'class'],
  ['union_specifier', 'class'],
  ['enum_specifier', 'type'],
]);
/** Wrappers that give access to the type they hold. */
const SMART_POINTERS = new Set(['unique_ptr', 'shared_ptr', 'weak_ptr', 'optional', 'scoped_refptr', 'intrusive_ptr']);
const MAKERS = new Set(['make_unique', 'make_shared']);
const LITERALS = new Set(['number_literal', 'string_literal', 'char_literal', 'raw_string_literal', 'true', 'false', 'concatenated_string']);
/** `svr.Get("/hi", handler)` (cpp-httplib) and Drogon's method constants. */
const VERBS = new Map([
  ['Get', 'GET'],
  ['Post', 'POST'],
  ['Put', 'PUT'],
  ['Patch', 'PATCH'],
  ['Delete', 'DELETE'],
  ['Head', 'HEAD'],
  ['Options', 'OPTIONS'],
]);
const CLIENT_RECEIVER = /^(cli|client|http_?client)_?$|(^|::)(SSL)?Client$/i;

/** Extracts symbols, includes, calls, heritage, HTTP routes and requests from a C or C++ tree. */
export function extractCpp(root: SyntaxNode, lang: 'c' | 'cpp', routes: MacroRoute[] = []): FileExtraction {
  return new CppExtractor(lang).run(root, routes);
}

// ---- macros ----

/** A Drogon route macro: `ADD_METHOD_TO(User::get, "/users/{1}", Get);`. */
export interface MacroRoute {
  macro: string;
  args: string[];
  line: number;
}

const ROUTES = new Set(['ADD_METHOD_TO', 'METHOD_ADD', 'PATH_ADD']);
/** Statement macros of class bodies: Drogon, Qt and Unreal. Only Drogon's `ROUTES` are read. */
const MEMBER_MACRO =
  /\b(ADD_METHOD_TO|METHOD_ADD|PATH_ADD|ADD_METHOD_VIA_REGEX|WS_PATH_ADD|WS_ADD_PATH_VIA_REGEX|Q_[A-Z_]+|GENERATED_(?:\w+_)?BODY|UPROPERTY|UFUNCTION|UCLASS|USTRUCT|UENUM)\s*\(((?:[^()"]|"(?:[^"\\]|\\.)*"|\([^()]*\))*)\)\s*;?/g;
/**
 * Macros the grammar cannot expand and that hide the code around them. Each pattern captures what
 * precedes the macro and the macro itself.
 */
const MACROS = [
  // A macro alone on its line: `FMT_BEGIN_NAMESPACE`, `Q_OBJECT`, `METHOD_LIST_BEGIN`.
  /^([ \t]*)([A-Z][A-Z0-9]*_[A-Z0-9_]+|Q_OBJECT)(?=[ \t]*$)/gm,
  // `FMT_PRAGMA_CLANG(diagnostic push)`
  /^([ \t]*)([A-Z][A-Z0-9_]*(?:PRAGMA|WARNING|DIAGNOSTIC)[A-Z0-9_]*\([^()\n]*\))(?=[ \t]*$)/gm,
  // Export macros in a type header: `class LEVELDB_EXPORT Status {`.
  /(\b(?:class|struct|union)[ \t]+)([A-Z][A-Z0-9_]{2,}(?:\([^()\n]*\))?)(?=[ \t]+(?!final\b)\w+[\w:<>, \t]*(?:[{:]|$))/gm,
  // Before a declaration: `FMT_API void f();`, `static FMT_INLINE auto g() -> int`.
  /^([ \t]*(?:(?:static|inline|extern|virtual|explicit|constexpr|friend|template[ \t]*<[^>\n]*>)[ \t]+)*)((?:[A-Z][A-Z0-9]*_[A-Z0-9_]+(?:\([^()\n]*\))?[ \t]+)+)(?=[A-Za-z_~][\w:]*(?:<[^;\n]*>)?[ \t]*(?:[*&]+[ \t]*|[ \t])[\w*&~:]|~?\w+\(.*[;{:,]?[ \t]*$|(?:class|struct|enum|template|using)\b)/gm,
  // After a declarator: `Mutex mu_ GUARDED_BY(x);`, `void f() const EXCLUSIVE_LOCKS_REQUIRED(mu_);`.
  /((?:\)|\bconst)\s+|(?:\w_|\])\s+(?=\w+\())([A-Z][A-Z0-9]*_[A-Z0-9_]+(?:\([^()]*\))?)(?=\s*[;{=])/g,
];
/** `#ifdef __cplusplus extern "C" { #endif` and its closing brace leave each branch unbalanced. */
const EXTERN_C = /^[ \t]*#[ \t]*if(?:def[ \t]+__cplusplus|[ \t]+defined[ \t]*\(?[ \t]*__cplusplus\)?)[^\n]*\n\s*(?:extern[ \t]+"C"\s*\{|\})[^\n]*\n[ \t]*#[ \t]*endif[^\n]*$/gm;

/** `: #if X  a_(1), #endif  b_(2)`: a condition opening a constructor's initializer list. */
const INITIALIZER_IF = /(\)\s*:[ \t]*\n)([ \t]*#[ \t]*if[^\n]*)((?:\n(?![ \t]*#)[^\n]*)+\n)([ \t]*#[ \t]*endif[^\n]*)/g;
/** `#if __has_include(<version>)`, `#if HAS_CPP_ATTRIBUTE(clang::x)`: conditions the grammar cannot read. */
const FEATURE_TEST = /(?<=^[ \t]*#[ \t]*(?:el)?if\b.*)\b\w+[ \t]*\([ \t]*(?:<[^<>\n]*>|"[^"\n]*"|\w+::\w+)[ \t]*\)/g;

/** Replaces text by spaces, keeping line breaks, so every position stays the same. */
const blank = (text: string): string => text.replace(/[^\n]/g, ' ');

/** Reads route macros and blanks the macros that break parsing. Lines and columns do not move. */
export function prepareCpp(source: string): { text: string; routes: MacroRoute[] } {
  const routes: MacroRoute[] = [];
  const unix = source.replace(/\r/g, ' '); // same length, and `$` matches at line ends
  let text = unix
    .replace(EXTERN_C, blank)
    .replace(INITIALIZER_IF, (_, before: string, open: string, body: string, close: string) => before + blank(open) + body + blank(close));
  text = text.replace(MEMBER_MACRO, (match, macro: string, list: string, offset: number) => {
    const lineStart = unix.lastIndexOf('\n', offset) + 1;
    if (/^\s*(#|\/\/|\*)/.test(unix.slice(lineStart, offset))) return match;
    if (ROUTES.has(macro)) routes.push({ macro, args: splitArgs(list), line: unix.slice(0, offset).split('\n').length });
    return blank(match);
  });
  // Preprocessor directives (with their continuation lines) keep their macros.
  const parts = text.split(/(^[ \t]*#(?:[^\n]*\\[ \t]*\n)*[^\n]*)/m);
  text = parts
    .map((part, i) => {
      if (i % 2) return part.replace(FEATURE_TEST, (test) => '1'.padEnd(test.length));
      for (const pattern of MACROS) part = part.replace(pattern, (_, before: string, hidden: string) => before + blank(hidden));
      return part;
    })
    .join('')
    .replace(/ (?=\n)/g, (space, at: number) => (source[at] === '\r' ? '\r' : space));
  return { text, routes };
}

function splitArgs(list: string): string[] {
  return (list.match(/(?:[^,"()]|"(?:[^"\\]|\\.)*"|\([^()]*\))+/g) ?? []).map((a) => a.trim()).filter(Boolean);
}

// ---- extraction ----

interface Context {
  /** Qualified name of the symbol owning calls here. */
  owner: string | undefined;
  /** Qualified name of the enclosing type. */
  type: string | undefined;
  /** Names of the enclosing namespaces. */
  namespaces: string[];
  /** False in an anonymous namespace or a private section. */
  exported: boolean;
  /** Declared types of names in scope, innermost first; `''` when unknown. */
  scopes: Map<string, string>[];
}

type Target = Omit<ExtractedCall, 'caller' | 'line'>;

class CppExtractor {
  private readonly sink = new ExtractionSink();
  /** Namespaces declared or used in the file, to tell `ns::f` from `Type::f`. */
  private readonly namespaces = new Set<string>();
  /** Namespaces around each type, for Drogon's default paths. */
  private readonly typeNamespaces = new Map<string, string[]>();

  constructor(private readonly lang: 'c' | 'cpp') {}

  run(root: SyntaxNode, routes: MacroRoute[]): FileExtraction {
    this.collectNamespaces(root);
    this.walk(root, { owner: undefined, type: undefined, namespaces: [], exported: true, scopes: [] });
    for (const route of routes) this.addMacroRoute(route);
    return this.sink.out;
  }

  private collectNamespaces(node: SyntaxNode): void {
    for (const child of namedChildren(node)) {
      if (child.type === 'namespace_definition' || child.type === 'namespace_alias_definition') {
        for (const name of namespaceNames(child)) this.namespaces.add(name);
      } else if (child.type === 'using_declaration' && child.text.startsWith('using namespace')) {
        for (const name of child.text.replace(/^using namespace\s+|;$/g, '').split('::')) this.namespaces.add(name.trim());
      }
      if (/^(namespace_definition|declaration_list|preproc_\w+|linkage_specification|ERROR)$/.test(child.type)) {
        this.collectNamespaces(child);
      }
    }
  }

  private walk(node: SyntaxNode, ctx: Context): void {
    // ERROR nodes are walked: they hold valid declarations around a macro the grammar cannot read.
    switch (node.type) {
      case 'comment':
      case 'friend_declaration':
      case 'template_parameter_list':
        return;
      case 'preproc_include':
        this.addInclude(node);
        return;
      case 'preproc_def':
        this.visitDefine(node);
        return;
      case 'namespace_definition': {
        const names = namespaceNames(node);
        ctx = { ...ctx, namespaces: [...ctx.namespaces, ...names], exported: ctx.exported && names.length > 0 };
        break;
      }
      case 'function_definition':
        this.visitFunction(node, ctx);
        return;
      case 'field_declaration_list':
        this.visitMembers(node, ctx);
        return;
      case 'field_declaration':
      case 'declaration':
        this.visitDeclaration(node, ctx);
        return;
      case 'alias_declaration':
        if (!ctx.owner || ctx.owner === ctx.type) this.addType(node.childForFieldName('name')?.text, 'type', node, ctx);
        return;
      case 'type_definition':
        this.visitTypedef(node, ctx);
        return;
      case 'call_expression':
        this.visitCall(node, ctx);
        return;
      case 'new_expression':
      case 'compound_literal_expression': {
        const type = node.childForFieldName('type');
        this.addConstruction(type && typeName(type), node, ctx);
        break;
      }
      case 'lambda_expression':
        ctx = { ...ctx, scopes: [localScope(node), ...ctx.scopes] };
        break;
      default:
        if (TYPE_SPECIFIERS.has(node.type) && node.childForFieldName('body')) {
          this.visitType(node, ctx);
          return;
        }
    }
    this.walkChildren(node, ctx);
  }

  private walkChildren(node: SyntaxNode, ctx: Context): void {
    for (const child of namedChildren(node)) this.walk(child, ctx);
  }

  // ---- symbols ----

  private addType(id: string | undefined, kind: SymbolKind, node: SyntaxNode, ctx: Context): string | undefined {
    if (!id) return undefined;
    const name = ctx.type ? `${ctx.type}.${id}` : id;
    this.sink.symbol(name, kind, templateOf(node), ctx.exported);
    if (!this.typeNamespaces.has(name)) this.typeNamespaces.set(name, ctx.namespaces);
    return name;
  }

  /** A class, struct, union or enum with a body. `alias` names an anonymous one (`typedef struct { } Point;`). */
  private visitType(node: SyntaxNode, ctx: Context, alias?: string): void {
    const kind = TYPE_SPECIFIERS.get(node.type)!;
    const body = node.childForFieldName('body')!;
    const nameNode = node.childForFieldName('name');
    const id = nameNode ? this.withoutNamespaces(segments(nameNode)).join('.') : alias;
    // A type inside a function is part of the function.
    if (!id || (ctx.owner && ctx.owner !== ctx.type)) {
      if (kind !== 'type') this.walkChildren(body, ctx);
      return;
    }
    const name = this.addType(id, kind, node, ctx)!;
    if (kind === 'type') return;
    const bases = namedChildren(node).find((c) => c.type === 'base_class_clause');
    for (const base of bases ? namedChildren(bases) : []) {
      const target = typeName(base);
      if (target) this.sink.out.heritage.push({ symbol: name, relation: 'extends', target });
    }
    const fields = fieldTypes(body);
    for (const [field, type] of fields) if (type) this.sink.field(name, field, type);
    this.walk(body, { ...ctx, owner: name, type: name, scopes: [fields, ...ctx.scopes] });
  }

  /** Members in order, following `public:` / `private:` sections. */
  private visitMembers(body: SyntaxNode, ctx: Context): void {
    let visible = body.parent?.type !== 'class_specifier';
    const visit = (node: SyntaxNode): void => {
      for (const child of namedChildren(node)) {
        if (child.type === 'access_specifier') visible = child.text !== 'private';
        else if (/^(preproc_(if|ifdef|else|elif)|ERROR)$/.test(child.type)) visit(child);
        else this.walk(child, { ...ctx, exported: ctx.exported && visible });
      }
    };
    visit(body);
  }

  private visitTypedef(node: SyntaxNode, ctx: Context): void {
    const specifier = node.childForFieldName('type');
    const declarator = node.childForFieldName('declarator');
    const alias = declarator ? declaredName(declarator)?.text : undefined;
    if (ctx.owner && ctx.owner !== ctx.type) return;
    if (specifier && TYPE_SPECIFIERS.has(specifier.type) && specifier.childForFieldName('body')) {
      this.visitType(specifier, ctx, declarator?.type === 'type_identifier' ? alias : undefined);
    }
    // `typedef struct redisReply redisReply;` only repeats a name declared elsewhere.
    if (specifier?.childForFieldName('name')?.text !== alias) this.addType(alias, 'type', node, ctx);
  }

  private visitFunction(node: SyntaxNode, ctx: Context): void {
    const declarator = functionDeclarator(node.childForFieldName('declarator'));
    const name = declarator && (testName(node, declarator) ?? this.functionName(declarator, ctx));
    const inner = { ...ctx, scopes: [localScope(node), ...ctx.scopes] };
    if (!name || (ctx.owner && ctx.owner !== ctx.type)) {
      this.walkChildren(node, inner);
      return;
    }
    const body = node.childForFieldName('body');
    if (!body && namedChildren(node).some((c) => /^(delete|default)_method_clause$/.test(c.type))) return;
    this.addFunction(name, node, ctx, {});
    for (const child of namedChildren(node)) {
      if (child.type === 'field_initializer_list' || child.id === body?.id || child.type === 'try_statement') {
        this.walk(child, { ...inner, owner: name });
      }
    }
  }

  private addFunction(name: string, node: SyntaxNode, ctx: Context, extra: { declaration?: boolean }): void {
    const isStatic = namedChildren(node).some((c) => c.type === 'storage_class_specifier' && c.text === 'static');
    const isInline = namedChildren(node).some((c) => c.type === 'storage_class_specifier' && c.text === 'inline');
    // A `static` function is private to its file, unless it is a header's `static inline`.
    const exported = ctx.exported && (name.includes('.') || !isStatic || isInline);
    this.sink.symbol(name, name.includes('.') ? 'method' : 'function', templateOf(node), exported, extra);
  }

  /** `Get` in class `DB`, or `leveldb::DB::Get` → `DB.Get`; `leveldb::Open` → `Open`. */
  private functionName(declarator: SyntaxNode, ctx: Context): string | undefined {
    const nameNode = declarator.type === 'operator_cast' ? declarator : declarator.childForFieldName('declarator');
    if (!nameNode) return undefined;
    const path = this.withoutNamespaces(segments(nameNode));
    if (!path.length || path.some((p) => !p)) return undefined;
    return [...(ctx.type ? [ctx.type] : []), ...path].join('.');
  }

  private withoutNamespaces(path: string[]): string[] {
    let from = 0;
    while (from < path.length - 1 && this.namespaces.has(path[from]!)) from++;
    return path.slice(from);
  }

  /** Prototypes, members, constants, and locals built by a constructor. */
  private visitDeclaration(node: SyntaxNode, ctx: Context): void {
    const inBody = ctx.owner !== undefined && ctx.owner !== ctx.type;
    const type = node.childForFieldName('type');
    const declarators = node.children.filter((c, i): c is SyntaxNode => c !== null && node.fieldNameForChild(i) === 'declarator');
    for (const declarator of declarators) {
      const fn = inBody ? undefined : functionDeclarator(declarator);
      if (fn) {
        const name = this.functionName(fn, ctx);
        const macro = ctx.type && MEMBER_ATTRIBUTE.test(fn.text); // `int n GUARDED_BY(mu);`
        if (name && !macro) this.addFunction(name, node, ctx, { declaration: true });
      } else if (inBody) {
        const value = declarator.childForFieldName('value');
        const constructed = declarator.type === 'identifier' || value?.type === 'argument_list' || value?.type === 'initializer_list';
        if (type && constructed && this.lang === 'cpp') this.addConstruction(typeName(type), node, ctx);
      } else this.addConstant(declarator, node, ctx);
    }
    // Nested types, default values and initializers.
    if (declarators.length === 0 || inBody || !declarators.some(functionDeclarator)) this.walkChildren(node, ctx);
  }

  /** `constexpr` / `const` with a literal value becomes a `variable` symbol whose doc carries the value. */
  private addConstant(declarator: SyntaxNode, node: SyntaxNode, ctx: Context): void {
    const value = declarator.childForFieldName('value') ?? node.childForFieldName('default_value');
    const id = declaredName(declarator)?.text;
    const constant = namedChildren(node).some((c) => c.type === 'type_qualifier' && /^const(expr|init)?$/.test(c.text));
    if (!id || !value || !constant || !isLiteral(value) || !ctx.exported) return;
    const name = ctx.type ? `${ctx.type}.${id}` : id;
    this.sink.symbol(name, 'variable', node, true, { doc: valueDoc(value.text) });
  }

  /** `#define MAX_LEVEL 7`: object-like macros with a literal value. */
  private visitDefine(node: SyntaxNode): void {
    const name = node.childForFieldName('name')?.text;
    const value = node.childForFieldName('value')?.text.replace(/\/[/*].*$/s, '').trim();
    if (!name || !value || !/^\(*\s*(-?\d[\w.']*|"([^"\\]|\\.)*"|'\S+')\s*\)*$/.test(value)) return;
    const { start } = lineRange(node);
    this.sink.symbol(name, 'variable', node, true, { doc: valueDoc(value), range: { start, end: start } });
  }

  // ---- includes ----

  private addInclude(node: SyntaxNode): void {
    const path = node.childForFieldName('path');
    if (path?.type !== 'string_literal' && path?.type !== 'system_lib_string') return; // `#include MACRO`
    const specifier = path.type === 'string_literal' ? path.text.slice(1, -1) : path.text;
    if (specifier) this.sink.out.imports.push({ specifier, bindings: [], line: lineOf(node) });
  }

  // ---- calls ----

  private visitCall(node: SyntaxNode, ctx: Context): void {
    const fn = node.childForFieldName('function');
    const target = fn ? callTarget(fn, ctx) : undefined;
    if (target) this.addCall(ctx, target, node);
    const inner = this.addRoute(node, fn, ctx) ?? ctx;
    if (fn && inner === ctx) this.addRequest(node, target, ctx);
    if (fn) this.walkChildren(fn, ctx);
    if (fn?.type === 'call_expression') this.visitCall(fn, ctx);
    const list = node.childForFieldName('arguments');
    if (list) this.walkChildren(list, inner);
  }

  private addCall(ctx: Context, target: Target, node: SyntaxNode): void {
    if (ctx.owner) this.sink.call({ caller: ctx.owner, ...target, line: lineOf(node) });
  }

  private addConstruction(type: string | null | undefined, node: SyntaxNode, ctx: Context): void {
    if (!type) return;
    const parts = type.split('::');
    const callee = parts.pop()!;
    this.addCall(ctx, parts.length ? { callee: type } : { callee }, node);
  }

  // ---- routes and requests ----

  /** Crow, Drogon's `registerHandler` and cpp-httplib. Returns the context of the handler. */
  private addRoute(node: SyntaxNode, fn: SyntaxNode | null, ctx: Context): Context | undefined {
    const list = callArgs(node);
    let path: string | undefined;
    let methods: string[] = [];
    const member = fn?.type === 'field_expression' ? fn.childForFieldName('field')?.text : undefined;
    if (member === 'registerHandler') {
      path = stringValue(list[0]);
      methods = (list.find((a) => a.type === 'initializer_list')?.text.match(/\b[A-Z][a-z]+\b/g) ?? []).flatMap((m) => VERBS.get(m) ?? []);
      if (!methods.length) methods = ['ANY'];
    } else if (member && VERBS.has(member) && list.length === 2 && list[1]!.type === 'lambda_expression') {
      path = stringValue(list[0]);
      methods = [VERBS.get(member)!];
    } else if (fn?.type === 'call_expression') {
      // `CROW_ROUTE(app, "/x")(handler)`, `CROW_ROUTE(app, "/x").methods("POST"_method)(handler)`
      const macro = fn.text.match(/^CROW_(?:BP_)?ROUTE\s*\(\s*[\w.]+\s*,\s*"([^"]*)"\s*\)/);
      if (!macro) return undefined;
      path = macro[1];
      methods = [...fn.text.slice(macro[0].length).matchAll(/"([A-Za-z]+)"_method|HTTPMethod::(\w+)/g)].map((m) => (m[1] ?? m[2])!.toUpperCase());
      if (!methods.length) methods = ['GET'];
    }
    if (!path?.startsWith('/')) return undefined;
    // One handler can serve several methods: it is attached to the first, the others are routes too.
    let owner: string | undefined;
    for (const method of methods) {
      const name = this.addRouteSymbol(method, path, node);
      owner ??= name;
    }
    const inner = { ...ctx, owner };
    for (const arg of list) {
      const handler = arg.text.match(/^&?((?:\w+::)*\w+)$/)?.[1];
      if (handler && arg.type !== 'number_literal') this.addCall(inner, scoped(handler), node);
    }
    return inner;
  }

  private addRouteSymbol(method: string, path: string, node: SyntaxNode): string {
    const full = joinPath('', path.split('?')[0]!);
    const name = this.sink.uniqueName(`${method} ${full}`);
    this.sink.symbol(name, 'route', node, true, { http: { method, path: full } });
    return name;
  }

  /** Drogon controllers: the macros name the handler, so the route calls it. */
  private addMacroRoute(route: MacroRoute): void {
    const args = [...route.args];
    const handler = route.macro === 'PATH_ADD' ? undefined : args.shift()?.replace(/^&/, '');
    const template = args.shift()?.match(/^"(.*)"$/)?.[1];
    if (template === undefined) return;
    const enclosing = this.sink.out.symbols.filter((s) => s.kind === 'class' && s.range.start <= route.line && s.range.end >= route.line);
    const type = enclosing.at(-1)?.name;
    let path = template;
    if (route.macro === 'METHOD_ADD' && type) {
      // METHOD_ADD paths are relative to the class: `/api/v1/User/...`
      path = `${[...(this.typeNamespaces.get(type) ?? []), ...type.split('.')].join('/')}/${template}`;
    }
    const methods = args.flatMap((a) => VERBS.get(a.replace(/^.*::/, '')) ?? []);
    for (const method of methods.length ? methods : ['ANY']) {
      const full = joinPath('', path.split('?')[0]!);
      const name = this.sink.uniqueName(`${method} ${full}`);
      this.sink.out.symbols.push({
        name,
        kind: 'route',
        range: { start: route.line, end: route.line },
        exported: true,
        http: { method, path: full },
      });
      const callee = handler?.split('::').at(-1) ?? 'asyncHandleHttpRequest';
      const object = handler?.includes('::') ? handler.slice(0, handler.lastIndexOf('::')) : type?.replaceAll('.', '::');
      if (object) this.sink.call({ caller: name, callee, object, qualified: true, line: route.line });
    }
  }

  /** cpp-httplib: `cli.Get("/users")`, `client.Post("/users", body, "application/json")`. */
  private addRequest(node: SyntaxNode, target: Target | undefined, ctx: Context): void {
    const method = target && VERBS.get(target.callee);
    if (!method || !ctx.owner || !target.object || target.qualified) return;
    if (!CLIENT_RECEIVER.test(target.objectType || target.object)) return;
    const url = urlValue(callArgs(node)[0]);
    if (url !== undefined) this.sink.out.requests.push({ caller: ctx.owner, method, url, line: lineOf(node) });
  }
}

// ---- helpers ----

/** What is left of `int n GUARDED_BY(mu);` when the macro was read as a method. */
const MEMBER_ATTRIBUTE = /^[A-Z][A-Z0-9]*_[A-Z0-9_]+\(\w+\)$/;
const MACRO_NAME = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/;

/**
 * A function written with a macro, mostly tests: `TEST_F(DBTest, Empty) { }` → `DBTest.Empty`, so
 * its calls see the fixture's members; others keep their arguments (`DROGON_TEST(Cookies)`).
 */
function testName(node: SyntaxNode, declarator: SyntaxNode): string | undefined {
  const macro = declarator.childForFieldName('declarator')?.text ?? '';
  const params = declarator.childForFieldName('parameters')?.text.slice(1, -1).trim();
  if (node.childForFieldName('type') || !params || !MACRO_NAME.test(macro) || !/^\w+(\s*,\s*\w+)*$/.test(params)) return undefined;
  const parts = params.split(/\s*,\s*/);
  return macro.includes('TEST') && parts.length === 2 ? parts.join('.') : `${macro}(${parts.join(', ')})`;
}

function namespaceNames(node: SyntaxNode): string[] {
  const name = node.childForFieldName('name');
  return name ? name.text.replace(/\binline\b/g, '').split('::').map((n) => n.trim()).filter(Boolean) : [];
}

/** The `template <...>` declaration around a node: it belongs to the symbol's range. */
function templateOf(node: SyntaxNode): SyntaxNode {
  let current = node;
  while (current.parent?.type === 'template_declaration') current = current.parent;
  return current;
}

/** Parts of a qualified name without template arguments: `ns::Impl<T>::x` → `ns`, `Impl`, `x`. */
function segments(node: SyntaxNode): string[] {
  switch (node.type) {
    case 'qualified_identifier': {
      const scope = node.childForFieldName('scope');
      const name = node.childForFieldName('name');
      return [...(scope ? segments(scope) : []), ...(name ? segments(name) : [])];
    }
    case 'template_type':
    case 'template_function':
    case 'template_method': {
      const name = node.childForFieldName('name');
      return name ? segments(name) : [];
    }
    case 'operator_cast':
      return [`operator ${node.childForFieldName('type')?.text ?? ''}`.trim()];
    case 'operator_name':
    case 'destructor_name':
      return [node.text.replace(/\s+/g, '')];
    default:
      return /^\w+$/.test(node.text) ? [node.text] : [];
  }
}

/** The function a declarator declares, through pointers and references; undefined for variables and function pointers. */
function functionDeclarator(node: SyntaxNode | null): SyntaxNode | undefined {
  let current = node;
  while (current) {
    if (current.type === 'operator_cast') return current;
    if (current.type === 'qualified_identifier') {
      const name: SyntaxNode | null = current.childForFieldName('name'); // `Foo::operator bool()`
      return name?.type === 'operator_cast' ? name : undefined;
    }
    if (current.type === 'function_declarator') {
      return current.childForFieldName('declarator')?.type === 'parenthesized_declarator' ? undefined : current;
    }
    if (!/^(pointer|reference|attributed)_declarator$/.test(current.type)) return undefined;
    current = current.childForFieldName('declarator') ?? namedChildren(current)[0] ?? null;
  }
  return undefined;
}

/** The identifier a declarator introduces. */
function declaredName(node: SyntaxNode): SyntaxNode | undefined {
  if (/^(identifier|field_identifier|type_identifier)$/.test(node.type)) return node;
  const inner = node.childForFieldName('declarator') ?? namedChildren(node).find((c) => /declarator$|identifier$/.test(c.type));
  return inner ? declaredName(inner) : undefined;
}

/** Type as written, without template arguments (`ns::Foo`); smart pointers give the type they hold. */
function typeName(node: SyntaxNode): string | undefined {
  switch (node.type) {
    case 'type_identifier':
      return node.text;
    case 'struct_specifier':
    case 'class_specifier':
    case 'union_specifier':
      return node.childForFieldName('name')?.text;
    case 'type_descriptor': {
      const type = node.childForFieldName('type');
      return type ? typeName(type) : undefined;
    }
    case 'template_type':
    case 'qualified_identifier': {
      const path = segments(node);
      if (SMART_POINTERS.has(path.at(-1) ?? '')) return templateArgument(node);
      return path[0] === 'std' || !path.length ? undefined : path.join('::');
    }
    default:
      return undefined;
  }
}

/** First template argument of `unique_ptr<Foo>` / `make_unique<Foo>`. */
function templateArgument(node: SyntaxNode): string | undefined {
  let current: SyntaxNode | null = node;
  while (current?.type === 'qualified_identifier') current = current.childForFieldName('name');
  const list = current?.childForFieldName('arguments');
  const first = list ? namedChildren(list)[0] : undefined;
  return first && typeName(first);
}

/** Type of `auto x = new Foo(...)`, `make_unique<Foo>(...)`, `Foo{...}`, `static_cast<Foo*>(...)`. */
function valueType(value: SyntaxNode | null): string | undefined {
  if (value?.type === 'new_expression' || value?.type === 'compound_literal_expression') {
    const type = value.childForFieldName('type');
    return type ? typeName(type) : undefined;
  }
  if (value?.type !== 'call_expression') return undefined;
  const fn = value.childForFieldName('function');
  const name = fn && segments(fn).at(-1);
  return name && (MAKERS.has(name) || /_cast$/.test(name)) ? templateArgument(fn) : undefined;
}

function addDeclared(types: Map<string, string>, node: SyntaxNode): void {
  const typeNode = node.childForFieldName('type');
  const declared = typeNode ? typeName(typeNode) : undefined;
  node.children.forEach((child, i) => {
    if (!child || node.fieldNameForChild(i) !== 'declarator') return;
    const name = declaredName(child)?.text;
    if (name && !types.has(name)) types.set(name, declared ?? valueType(child.childForFieldName('value')) ?? '');
  });
}

function fieldTypes(body: SyntaxNode): Map<string, string> {
  const types = new Map<string, string>();
  const visit = (node: SyntaxNode): void => {
    for (const member of namedChildren(node)) {
      if (/^preproc_/.test(member.type)) visit(member);
      if (member.type === 'field_declaration' && !functionDeclarator(member.childForFieldName('declarator'))) addDeclared(types, member);
    }
  };
  visit(body);
  return types;
}

/** Parameters and locals anywhere inside a function or lambda. */
function localScope(node: SyntaxNode): Map<string, string> {
  const types = new Map<string, string>();
  const visit = (n: SyntaxNode): void => {
    if (/^(optional_)?parameter_declaration$/.test(n.type) || n.type === 'declaration' || n.type === 'for_range_loop') addDeclared(types, n);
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

/** `Type::member` / `ns::f` written as a value. */
function scoped(path: string): Target {
  const at = path.lastIndexOf('::');
  return at === -1 ? { callee: path } : { callee: path.slice(at + 2), object: path.slice(0, at), qualified: true };
}

/** `f()`, `ns::f()`, `Type::f()`, `obj.f()`, `ptr->f()`, `this->f()`, `this->field->f()`; undefined for other shapes. */
function callTarget(fn: SyntaxNode, ctx: Context): Target | undefined {
  if (fn.type === 'identifier') return lookup(ctx.scopes, fn.text) === undefined ? { callee: fn.text } : undefined; // calling a variable
  if (fn.type === 'template_function') {
    const callee = segments(fn).at(-1);
    return callee ? { callee } : undefined;
  }
  if (fn.type === 'qualified_identifier') {
    const path = segments(fn);
    return path.length ? scoped(path.join('::')) : undefined;
  }
  if (fn.type !== 'field_expression') return undefined;
  const field = fn.childForFieldName('field');
  const callee = field ? segments(field).at(-1) : undefined;
  const receiver = fn.childForFieldName('argument');
  if (!callee || !receiver) return undefined;
  if (receiver.type === 'this') return { callee, object: 'this' };
  let object: string | undefined;
  if (receiver.type === 'identifier') object = receiver.text;
  else if (receiver.type === 'field_expression' && receiver.childForFieldName('argument')?.type === 'this') {
    object = receiver.childForFieldName('field')?.text;
  }
  if (!object) return undefined;
  const objectType = lookup(ctx.scopes, object);
  return { callee, object, ...(objectType !== undefined && { objectType }) };
}

function callArgs(call: SyntaxNode): SyntaxNode[] {
  const list = call.childForFieldName('arguments');
  return list ? namedChildren(list).filter((c) => c.type !== 'comment') : [];
}

function isLiteral(node: SyntaxNode): boolean {
  if (node.type === 'unary_expression') return /^-\s*[\d.]/.test(node.text);
  return LITERALS.has(node.type);
}

function stringValue(node: SyntaxNode | undefined): string | undefined {
  return node?.type === 'string_literal' ? node.text.replace(/^[^"]*"|"$/g, '') : undefined;
}

/** A string, or a `"/users/" + id` concatenation starting with one. */
function urlValue(node: SyntaxNode | undefined): string | undefined {
  if (node?.type === 'binary_expression' && node.childForFieldName('operator')?.type === '+') {
    const head = urlValue(node.childForFieldName('left') ?? undefined);
    return head === undefined ? undefined : head + (stringValue(node.childForFieldName('right') ?? undefined) ?? '{}');
  }
  if (node?.type === 'call_expression' && /^(std::)?string$/.test(node.childForFieldName('function')?.text ?? '')) {
    return stringValue(callArgs(node)[0]);
  }
  return stringValue(node);
}
