import { namedChildren, type SyntaxNode } from '../parser.js';
import type { FileExtraction } from '../types.js';
import { joinPath } from './csharp.js';
import { RailsRoutes } from './ruby-routes.js';
import { args, option, requestUrl, stringValue, symbolOrString } from './ruby-values.js';
import { ExtractionSink, lineOf, valueDoc } from './sink.js';

const VERBS = new Map([
  ['get', 'GET'],
  ['post', 'POST'],
  ['put', 'PUT'],
  ['patch', 'PATCH'],
  ['delete', 'DELETE'],
  ['head', 'HEAD'],
  ['options', 'OPTIONS'],
]);
/** Class methods that return an instance of the class: they type the variable they are assigned to. */
const INSTANCE_METHODS = new Set([
  'new', 'find', 'find_by', 'find_by!', 'find_or_create_by', 'find_or_create_by!', 'find_or_initialize_by',
  'create', 'create!', 'build', 'first', 'first!', 'last', 'last!', 'take',
]);
/** Background jobs are enqueued by a class method that runs the instance's `perform`. */
const ENQUEUE = new Set(['perform_later', 'perform_now', 'perform_async', 'perform_in', 'perform_at']);
/** Class-level hooks naming methods: `before_action :authenticate`, `validate :title_is_short`. */
const CALLBACKS = /^(before|after|around)_\w+$|^validate$/;
const MIXINS = new Set(['include', 'extend', 'prepend']);
const VISIBILITY = new Set(['private', 'protected', 'public']);
/** HTTP client libraries called on their module: `Faraday.get(url)`. */
const HTTP_MODULES = new Set(['Faraday', 'HTTParty', 'RestClient', 'HTTP', 'Excon', 'Typhoeus', 'HTTPX']);
const HTTP_CLIENT_NAME = /^@?(conn|connection|http|http_client|client|faraday)$/;
const NET_HTTP = new Map([
  ['get', 'GET'],
  ['get_response', 'GET'],
  ['post', 'POST'],
  ['post_form', 'POST'],
]);
const LITERALS = new Set(['integer', 'float', 'simple_symbol', 'true', 'false', 'rational', 'complex']);

/** Extracts symbols, requires, calls, heritage, HTTP routes and requests from a Ruby tree. */
export function extractRuby(root: SyntaxNode): FileExtraction {
  return new RubyExtractor().run(root);
}

/** Routes declared by blocks in a class or file (Sinatra, Grape). */
interface BlockRoutes {
  prefix: string;
  /** Grape paths may be symbols, and its groups are named by resource. */
  grape: boolean;
}

interface Context {
  /** Qualified name of the symbol owning calls here. */
  owner: string | undefined;
  /** Qualified name of the enclosing class or module. */
  type: string | undefined;
  /** Inside a method body. */
  method: string | undefined;
  /** Types of locals and parameters; `''` when unknown. */
  locals: Map<string, string>;
  /** Types of instance variables (`@user`) and associations (`belongs_to :user`) of the class. */
  fields: Map<string, string>;
  /** Default visibility at this point of a class body, shared by its statements. */
  visibility: { private: boolean };
  routes: BlockRoutes;
}

class RubyExtractor {
  private readonly sink = new ExtractionSink();

  run(root: SyntaxNode): FileExtraction {
    this.walk(root, {
      owner: undefined,
      type: undefined,
      method: undefined,
      locals: localsOf(root),
      fields: new Map(),
      visibility: { private: false },
      routes: { prefix: '', grape: false },
    });
    return this.sink.out;
  }

  private walk(node: SyntaxNode, ctx: Context): void {
    switch (node.type) {
      case 'comment':
        return;
      case 'class':
      case 'module':
        this.visitType(node, ctx);
        return;
      case 'singleton_class':
        this.walkChildren(node, { ...ctx, visibility: { private: false } });
        return;
      case 'method':
      case 'singleton_method':
        this.visitMethod(node, ctx);
        return;
      case 'assignment':
        if (this.visitAssignment(node, ctx)) return;
        break;
      case 'call':
        this.visitCall(node, ctx);
        return;
      case 'identifier':
        this.visitIdentifier(node, ctx);
        return;
      case 'super':
        if (ctx.method) this.addCall(ctx, { callee: ctx.method, object: 'super' }, node);
        return;
      case 'method_parameters':
      case 'block_parameters':
      case 'lambda_parameters':
        // Only default values hold code.
        for (const p of namedChildren(node)) {
          const value = p.childForFieldName('value');
          if (value) this.walk(value, ctx);
        }
        return;
    }
    this.walkChildren(node, ctx);
  }

  private walkChildren(node: SyntaxNode, ctx: Context): void {
    for (const child of namedChildren(node)) this.walk(child, ctx);
  }

  // ---- symbols ----

  private visitType(node: SyntaxNode, ctx: Context): void {
    const written = constantName(node.childForFieldName('name'));
    const body = node.childForFieldName('body');
    if (!written) return;
    const name = ctx.type ? `${ctx.type}.${written}` : written;
    const superclass = node.childForFieldName('superclass');
    const base = superclass ? namedChildren(superclass)[0] : undefined;
    this.declareType(name, node, base, body, ctx);
  }

  private declareType(
    name: string,
    node: SyntaxNode,
    base: SyntaxNode | undefined,
    body: SyntaxNode | null,
    ctx: Context,
  ): void {
    this.sink.symbol(name, 'class', node, true);
    const target = base && constantPath(base);
    if (target) this.sink.out.heritage.push({ symbol: name, relation: 'extends', target });
    if (!body) return;
    const fields = fieldTypes(body);
    for (const [field, type] of fields) if (type) this.sink.field(name, field, type);
    this.walk(body, {
      owner: name,
      type: name,
      method: undefined,
      locals: new Map(),
      fields,
      visibility: { private: false },
      routes: { prefix: '', grape: /^(::)?Grape::API\b/.test(base?.text ?? '') },
    });
  }

  private visitMethod(node: SyntaxNode, ctx: Context, exported = !ctx.visibility.private): void {
    const id = node.childForFieldName('name')?.text;
    const inner: Context = { ...ctx, method: id, locals: localsOf(node) };
    // Methods defined inside a method or a block of a method belong to it; `initialize` to its class.
    if (!id || ctx.method || (id === 'initialize' && ctx.type)) {
      this.walkBody(node, inner);
      return;
    }
    const name = ctx.type ? `${ctx.type}.${id}` : id;
    const visible = exported || node.type === 'singleton_method';
    this.sink.symbol(name, ctx.type ? 'method' : 'function', node, visible);
    this.walkBody(node, { ...inner, owner: name });
  }

  private walkBody(node: SyntaxNode, ctx: Context): void {
    const parameters = node.childForFieldName('parameters');
    if (parameters) this.walk(parameters, ctx);
    const body = node.childForFieldName('body');
    if (body) this.walk(body, ctx);
  }

  /** Constants, and classes built by a call: `Point = Struct.new(:x) do ... end`. */
  private visitAssignment(node: SyntaxNode, ctx: Context): boolean {
    const left = node.childForFieldName('left');
    const right = node.childForFieldName('right');
    if (!left || !right) return false;
    if (left.type === 'constant' && !ctx.method) {
      const name = ctx.type ? `${ctx.type}.${left.text}` : left.text;
      const receiver = right.childForFieldName('receiver')?.text;
      if (right.type === 'call' && /^(Struct|Class|Data)$/.test(receiver ?? '')) {
        const block = right.childForFieldName('block');
        const base = receiver === 'Class' ? args(right)[0] : undefined;
        this.declareType(name, node, base, block?.childForFieldName('body') ?? null, ctx);
        return true;
      }
      const value = right.type === 'call' && /\.freeze$/.test(right.text) ? right.childForFieldName('receiver')! : right;
      this.sink.symbol(name, 'variable', node, true, isLiteral(value) ? { doc: valueDoc(value.text) } : {});
    }
    // The left side is a definition, not a call, unless it is `object.attribute = value`.
    if (left.type !== 'identifier' && left.type !== 'constant') this.walk(left, ctx);
    this.walk(right, ctx);
    return true;
  }

  // ---- calls ----

  /** A bare name is a call without arguments unless it is a local variable. */
  private visitIdentifier(node: SyntaxNode, ctx: Context): void {
    if (VISIBILITY.has(node.text) && !ctx.method) {
      ctx.visibility.private = node.text === 'private';
      return;
    }
    if (!ctx.locals.has(node.text)) this.addCall(ctx, { callee: node.text }, node);
  }

  private visitCall(node: SyntaxNode, ctx: Context): void {
    const receiver = node.childForFieldName('receiver');
    const method = node.childForFieldName('method')?.text;
    const block = node.childForFieldName('block');
    if (!method) {
      this.walkChildren(node, ctx); // `callable.(x)`
      return;
    }
    if (method === 'draw' && block && /\broutes$/.test(receiver?.text ?? '')) {
      new RailsRoutes(this.sink).run(block);
      return;
    }
    if (!receiver && !ctx.method) {
      if (this.visitDeclaration(node, method, ctx)) return;
      const scoped = this.blockRoute(node, method, block, ctx);
      if (scoped && block) {
        for (const child of namedChildren(block)) this.walk(child, scoped);
        return;
      }
    }
    this.addRequest(node, receiver, method, ctx);
    this.addTarget(node, receiver, method, ctx);

    if (receiver && receiver.type !== 'identifier') this.walk(receiver, ctx);
    else if (receiver) this.visitIdentifier(receiver, ctx);
    for (const child of namedChildren(node)) {
      if (child.type === 'argument_list' || child.id === block?.id) this.walkChildren(child, ctx);
    }
  }

  /** Class-level statements that declare something. Returns true when nothing is left to walk. */
  private visitDeclaration(node: SyntaxNode, method: string, ctx: Context): boolean {
    const list = args(node);
    const names = list.map(symbolOrString).filter((n): n is string => n !== undefined);
    if (method === 'require' || method === 'require_relative' || method === 'load') {
      const target = stringValue(list[0]);
      if (!target || target.includes('{}')) return false;
      const relative = method === 'require_relative' && !target.startsWith('.');
      this.sink.out.imports.push({ specifier: relative ? `./${target}` : target, bindings: [], line: lineOf(node) });
      return true;
    }
    if (!ctx.type) return false;
    if (MIXINS.has(method)) {
      for (const module of list) {
        const target = constantPath(module);
        if (target) this.sink.out.heritage.push({ symbol: ctx.type, relation: 'implements', target });
      }
      return true;
    }
    if (VISIBILITY.has(method) || method === 'private_class_method' || method === 'module_function') {
      const hidden = method.startsWith('private');
      for (const arg of list) if (arg.type === 'method' || arg.type === 'singleton_method') this.visitMethod(arg, ctx, !hidden);
      for (const symbol of hidden ? this.sink.out.symbols : []) {
        if (names.some((n) => symbol.name === `${ctx.type}.${n}`)) symbol.exported = false;
      }
      return true;
    }
    if (method === 'define_method' || method === 'scope') {
      // `scope :recent, -> { ... }` defines a class method.
      const name = names[0] && `${ctx.type}.${names[0]}`;
      if (!name) return false;
      this.sink.symbol(name, 'method', node, true);
      const inner = { ...ctx, owner: name, method: names[0], locals: localsOf(node) };
      for (const arg of list.slice(1)) this.walk(arg, inner);
      const block = node.childForFieldName('block');
      if (block) this.walkChildren(block, inner);
      return true;
    }
    if (CALLBACKS.test(method)) for (const callee of names) this.addCall(ctx, { callee, object: 'self' }, node);
    return false;
  }

  private addTarget(node: SyntaxNode, receiver: SyntaxNode | null, method: string, ctx: Context): void {
    if (!receiver) {
      if (!ctx.locals.has(method)) this.addCall(ctx, { callee: method }, node);
      return;
    }
    if (receiver.type === 'self' || receiver.text === 'self.class') {
      this.addCall(ctx, { callee: method, object: 'self' }, node);
      return;
    }
    const type = constantPath(receiver);
    if (type) {
      if (method === 'new') this.addCall(ctx, { callee: type }, node);
      else this.addCall(ctx, { callee: ENQUEUE.has(method) ? 'perform' : method, object: type }, node);
      return;
    }
    if (receiver.type === 'call') {
      const created = instanceType(receiver); // `Notifier.new(user).deliver`
      if (created) this.addCall(ctx, { callee: method, object: created }, node);
      return;
    }
    if (receiver.type !== 'identifier' && receiver.type !== 'instance_variable') return;
    const object = receiver.text;
    const objectType = ctx.locals.get(object) ?? ctx.fields.get(object);
    this.addCall(ctx, { callee: method, object, ...(objectType !== undefined && { objectType }) }, node);
  }

  private addCall(ctx: Context, target: { callee: string; object?: string; objectType?: string }, node: SyntaxNode): void {
    if (ctx.owner) this.sink.call({ caller: ctx.owner, ...target, line: lineOf(node) });
  }

  // ---- Sinatra and Grape ----

  /** `get '/hello' do ... end` in a Sinatra or Grape application, and their route groups. */
  private blockRoute(node: SyntaxNode, method: string, block: SyntaxNode | null, ctx: Context): Context | undefined {
    const { prefix, grape } = ctx.routes;
    const first = args(node)[0];
    const path = grape ? symbolOrString(first) : stringValue(first);
    const within = (segment: string): Context => ({ ...ctx, routes: { grape, prefix: joinPath(prefix, segment) } });
    if (grape && method === 'prefix' && path) ctx.routes = { grape, prefix: joinPath(prefix, path) };
    if (grape && method === 'version' && path && symbolOrString(option(node, 'using')) !== 'header') {
      ctx.routes = { grape, prefix: joinPath(prefix, path) };
    }
    if (!block) return undefined;
    if (method === 'namespace' && path !== undefined) return within(path);
    if (grape && /^(resources?|group|segment)$/.test(method)) return within(path ?? '');
    if (grape && method === 'route_param' && path) return within(`:${path}`);
    const verb = VERBS.get(method);
    if (!verb || (path === undefined ? !grape || first !== undefined : !grape && !/^[/*]/.test(path))) return undefined;
    const full = joinPath(prefix, path ?? '');
    const name = this.sink.uniqueName(`${verb} ${full}`);
    this.sink.symbol(name, 'route', node, true, { http: { method: verb, path: full } });
    return { ...ctx, owner: name, method: name, locals: localsOf(block) };
  }

  // ---- requests ----

  private addRequest(node: SyntaxNode, receiver: SyntaxNode | null, member: string, ctx: Context): void {
    if (!ctx.owner) return;
    const add = (method: string | undefined, url: string | undefined): void => {
      if (method && url !== undefined) this.sink.out.requests.push({ caller: ctx.owner!, method, url, line: lineOf(node) });
    };
    const url = requestUrl(args(node)[0]);
    const verb = VERBS.get(member);
    if (!receiver) {
      // Rails and rack-test specs: `get "/stories"` inside a test.
      if (verb && url?.startsWith('/') && !node.childForFieldName('block')) add(verb, url);
      return;
    }
    const name = constantPath(receiver);
    if (name) {
      if (HTTP_MODULES.has(name)) add(verb, url);
      else if (name === 'Net::HTTP') add(NET_HTTP.get(member), url);
      else if (member === 'new' && name.startsWith('Net::HTTP::')) add(name.slice('Net::HTTP::'.length).toUpperCase(), url);
      return;
    }
    const object = receiver.text;
    const type = ctx.locals.get(object) ?? ctx.fields.get(object) ?? '';
    // HTTParty mixed into a class: `self.class.get('/users')`.
    if (HTTP_MODULES.has(type.split('::')[0]!) || HTTP_CLIENT_NAME.test(object) || object === 'self.class') add(verb, url);
  }
}

// ---- helpers ----

/** `Foo::Bar` in a class header, as a symbol name: `Foo.Bar`. */
function constantName(node: SyntaxNode | null): string | undefined {
  const path = node ? constantPath(node) : undefined;
  return path?.replace(/^::/, '').replaceAll('::', '.');
}

/** A constant as written (`Foo`, `Foo::Bar`, `::Foo`), or undefined for other expressions. */
function constantPath(node: SyntaxNode): string | undefined {
  if (node.type !== 'constant' && node.type !== 'scope_resolution') return undefined;
  return /^(::)?[A-Z]\w*(::[A-Z]\w*)*$/.test(node.text) ? node.text : undefined;
}

/** Class of the instance an expression returns: `User.new`, `User.where(...).first`, `@user || User.new`. */
function instanceType(node: SyntaxNode | null): string | undefined {
  if (node?.type === 'binary') return instanceType(node.childForFieldName('left')) ?? instanceType(node.childForFieldName('right'));
  if (node?.type !== 'call' || !INSTANCE_METHODS.has(node.childForFieldName('method')?.text ?? '')) return undefined;
  let receiver = node.childForFieldName('receiver');
  if (node.childForFieldName('method')?.text !== 'new') {
    while (receiver?.type === 'call') receiver = receiver.childForFieldName('receiver');
  }
  return (receiver && constantPath(receiver)) ?? undefined;
}

/** Parameters and local variables anywhere inside a method, with the class of those assigned an instance. */
function localsOf(node: SyntaxNode): Map<string, string> {
  const locals = new Map<string, string>();
  const add = (n: SyntaxNode | null, type = ''): void => {
    if (n?.type === 'identifier' && !locals.get(n.text)) locals.set(n.text, type);
    else if (n?.type === 'left_assignment_list' || n?.type === 'destructured_left_assignment') namedChildren(n).forEach((c) => add(c));
  };
  const visit = (n: SyntaxNode): void => {
    if (n.type === 'class' || n.type === 'module' || (n !== node && n.type === 'method')) return;
    if (n.type === 'assignment' || n.type === 'operator_assignment') {
      add(n.childForFieldName('left'), instanceType(n.childForFieldName('right')));
    } else if (/_parameters$/.test(n.type)) {
      for (const p of namedChildren(n)) {
        if (p.type === 'destructured_parameter') namedChildren(p).forEach((c) => add(c));
        else add(p.childForFieldName('name') ?? p);
      }
    } else if (n.type === 'for') add(n.childForFieldName('pattern'));
    else if (n.type === 'exception_variable') add(namedChildren(n)[0] ?? null);
    for (const child of namedChildren(n)) visit(child);
  };
  visit(node);
  return locals;
}

/** Instance variables assigned an instance anywhere in a class, and its `belongs_to` / `has_one` associations. */
function fieldTypes(body: SyntaxNode): Map<string, string> {
  const fields = new Map<string, string>();
  const visit = (n: SyntaxNode): void => {
    if (n.type === 'class' || n.type === 'module') return;
    if (n.type === 'assignment' || n.type === 'operator_assignment') {
      const left = n.childForFieldName('left');
      if (left?.type === 'instance_variable') {
        const type = instanceType(n.childForFieldName('right')) ?? '';
        const known = fields.get(left.text);
        // Assigned instances of different classes: unknown.
        fields.set(left.text, known && type && known !== type ? '' : type || known || '');
      }
    } else if (n.type === 'call' && /^(belongs_to|has_one)$/.test(n.childForFieldName('method')?.text ?? '')) {
      const name = symbolOrString(args(n)[0]);
      if (name && option(n, 'polymorphic')?.text !== 'true') fields.set(name, stringValue(option(n, 'class_name')) ?? camelize(name));
    }
    for (const child of namedChildren(n)) visit(child);
  };
  visit(body);
  return fields;
}

const camelize = (name: string): string => name.replace(/(^|_)([a-z])/g, (_, __, c: string) => c.toUpperCase());

function isLiteral(node: SyntaxNode): boolean {
  return LITERALS.has(node.type) || (node.type === 'string' && !stringValue(node)?.includes('{}'));
}
