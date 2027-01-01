import { namedChildren, type SyntaxNode } from '../parser.js';
import { joinPath } from './csharp.js';
import { args, nameList, option, pairs, stringValue, symbolOrString } from './ruby-values.js';
import { type ExtractionSink, lineOf } from './sink.js';

const VERBS = new Set(['get', 'post', 'put', 'patch', 'delete', 'options']);
/** `resources :photos`: action, methods, path suffix (`*` is the parameter). `update` answers PATCH and PUT. */
const RESOURCE_ACTIONS: [string, string[], string][] = [
  ['index', ['GET'], ''],
  ['create', ['POST'], ''],
  ['new', ['GET'], '/new'],
  ['edit', ['GET'], '/*/edit'],
  ['show', ['GET'], '/*'],
  ['update', ['PATCH', 'PUT'], '/*'],
  ['destroy', ['DELETE'], '/*'],
];

interface RouteScope {
  prefix: string;
  /** Controller namespace: `Admin::`. */
  module: string;
  /** Controller of the enclosing `resources`, `resource` or `controller` block, as in `admin/users`. */
  controller?: string;
  /** Paths of the enclosing resource, for `member`, `collection` and `on:`. */
  member?: string;
  collection?: string;
}

/**
 * Rails `config/routes.rb`: one route symbol per endpoint, named `GET /stories/:id`,
 * calling the controller action it is mapped to.
 */
export class RailsRoutes {
  constructor(private readonly sink: ExtractionSink) {}

  run(block: SyntaxNode): void {
    this.walk(block, { prefix: '', module: '' });
  }

  private walk(node: SyntaxNode, scope: RouteScope): void {
    for (const child of namedChildren(node)) {
      if (child.type === 'call') this.visit(child, scope);
      else this.walk(child, scope); // conditions, `each` blocks
    }
  }

  private visit(node: SyntaxNode, scope: RouteScope): void {
    const method = node.childForFieldName('method')?.text ?? '';
    const block = node.childForFieldName('block');
    const first = symbolOrString(args(node)[0]);
    const inner = (changes: Partial<RouteScope>): void => {
      if (block) this.walk(block, { ...scope, ...changes });
    };
    if (node.childForFieldName('receiver')) return inner({});

    if (VERBS.has(method)) return this.addVerb(node, [method.toUpperCase()], scope);
    switch (method) {
      case 'match': {
        const via = nameList(option(node, 'via')).map((v) => (v === 'all' ? 'ANY' : v.toUpperCase()));
        return this.addVerb(node, via.length ? via : ['ANY'], scope);
      }
      case 'root': {
        const to = stringValue(option(node, 'to')) ?? stringValue(args(node)[0]);
        return this.add(node, 'GET', scope.prefix, to, scope);
      }
      case 'resources':
      case 'resource':
        for (const arg of args(node)) {
          const name = symbolOrString(arg);
          if (name) this.addResource(node, name, method === 'resource', scope, block);
        }
        return;
      case 'member':
        return inner({ prefix: scope.member ?? scope.prefix });
      case 'collection':
        return inner({ prefix: scope.collection ?? scope.prefix });
      case 'namespace': {
        if (first === undefined) return;
        const module = stringValue(option(node, 'module')) ?? first;
        const { controller: _, ...outer } = scope;
        const path = option(node, 'path');
        if (block) {
          const prefix = joinPath(scope.prefix, (path && symbolOrString(path)) ?? first);
          this.walk(block, { ...outer, prefix, module: `${scope.module}${camelize(module)}::` });
        }
        return;
      }
      case 'scope': {
        const module = symbolOrString(option(node, 'module'));
        const controller = symbolOrString(option(node, 'controller'));
        const path = args(node).map(symbolOrString).filter(Boolean).join('/') || (symbolOrString(option(node, 'path')) ?? '');
        return inner({
          prefix: joinPath(scope.prefix, path),
          ...(module && { module: `${scope.module}${camelize(module)}::` }),
          ...(controller && { controller }),
        });
      }
      case 'controller':
        return inner(first ? { controller: first } : {});
      case 'concern': // declared once, used by name elsewhere
      case 'mount':
      case 'direct':
      case 'resolve':
        return;
      default:
        return inner({}); // constraints, defaults, authenticate...
    }
  }

  /** `get "/x", to: "users#show"`, `get "/x" => "users#show"`, `post :ban` inside a resource, `get "users/list"`. */
  private addVerb(node: SyntaxNode, methods: string[], scope: RouteScope): void {
    const on = symbolOrString(option(node, 'on'));
    const base =
      on === 'member'
        ? scope.member
        : on === 'collection'
          ? scope.collection
          : on === 'new'
            ? joinPath(scope.collection ?? '', 'new')
            : undefined;
    const prefix = base ?? scope.prefix;
    const add = (path: string, target: string | undefined): void => {
      for (const method of methods) this.add(node, method, joinPath(prefix, path), target, scope);
    };
    const arrow = pairs(node).find((p) => !p.symbol);
    if (arrow) return add(arrow.key, stringValue(arrow.value));

    const to = option(node, 'to');
    const action = symbolOrString(option(node, 'action'));
    const controller = symbolOrString(option(node, 'controller')) ?? scope.controller;
    for (const arg of args(node)) {
      const path = symbolOrString(arg);
      if (path === undefined) continue;
      let target: string | undefined;
      if (to) {
        const text = symbolOrString(to); // `redirect(...)` and Rack apps have no action
        target = text === undefined || text.includes('#') || !controller ? text : `${controller}#${text}`;
      } else if (action && controller) target = `${controller}#${action}`;
      else if (controller && /^\w+$/.test(path)) target = `${controller}#${path}`;
      else {
        const m = path.match(/^\/?([\w/]+)\/(\w+)$/); // "photos/recent"
        if (m) target = `${m[1]}#${m[2]}`;
      }
      add(path, target);
    }
  }

  private addResource(node: SyntaxNode, name: string, singular: boolean, scope: RouteScope, block: SyntaxNode | null): void {
    const path = symbolOrString(option(node, 'path')) ?? name;
    const module = symbolOrString(option(node, 'module'));
    const controller = symbolOrString(option(node, 'controller')) ?? (singular ? pluralize(name) : name);
    const param = symbolOrString(option(node, 'param')) ?? 'id';
    const inModule = module ? `${scope.module}${camelize(module)}::` : scope.module;
    const own: RouteScope = { prefix: scope.prefix, module: inModule, controller };

    const only = option(node, 'only');
    const except = nameList(option(node, 'except'));
    const kept = nameList(only);
    const collection = joinPath(scope.prefix, path);
    for (const [action, methods, suffix] of RESOURCE_ACTIONS) {
      if ((only && !kept.includes(action)) || except.includes(action) || (singular && action === 'index')) continue;
      const tail = suffix.replace('/*', singular ? '' : `/:${param}`);
      for (const method of methods) this.add(node, method, joinPath(collection, tail), `${controller}#${action}`, own);
    }
    if (!block) return;
    const member = singular ? collection : joinPath(collection, `:${param}`);
    const nested = singular ? collection : joinPath(collection, param === 'id' ? `:${singularize(name)}_id` : `:${singularize(name)}_${param}`);
    this.walk(block, { prefix: nested, module: inModule, controller, member, collection });
  }

  private add(node: SyntaxNode, method: string, path: string, target: string | undefined, scope: RouteScope): void {
    // Optional parts (`/page/:n(.:format)`) are left out.
    let clean = path;
    while (/\([^()]*\)/.test(clean)) clean = clean.replace(/\([^()]*\)/g, '');
    clean = joinPath('', clean);
    const name = this.sink.uniqueName(`${method} ${clean}`);
    this.sink.symbol(name, 'route', node, true, { http: { method, path: clean } });
    const symbol = this.sink.out.symbols.at(-1)!;
    // A resource with nested routes spans its whole block: point at its first line.
    if (node.childForFieldName('block')) symbol.range = { start: lineOf(node), end: lineOf(node) };
    const [controller, action] = (target ?? '').split('#');
    if (!controller || !action || target!.includes('{}')) return;
    const object = `${scope.module}${camelize(controller)}Controller`;
    this.sink.call({ caller: name, callee: action, object, line: lineOf(node) });
  }
}

/** `admin/user_groups` → `Admin::UserGroups`. */
function camelize(path: string): string {
  return path
    .replace(/^\//, '')
    .split('/')
    .map((part) => part.replace(/(^|_)([a-z\d])/g, (_, __, c: string) => c.toUpperCase()))
    .join('::');
}

function singularize(name: string): string {
  if (/(ss|us|is)$/.test(name)) return name;
  return name
    .replace(/ies$/, 'y')
    .replace(/(x|ch|sh|ss|s)es$/, '$1')
    .replace(/([^s])s$/, '$1');
}

function pluralize(name: string): string {
  if (/[^aeiou]y$/.test(name)) return name.replace(/y$/, 'ies');
  if (/(x|ch|sh|ss)$/.test(name)) return `${name}es`;
  return name.endsWith('s') ? name : `${name}s`;
}
