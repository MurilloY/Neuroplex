import { describe, expect, it } from 'vitest';
import { extractSource } from '../src/scan/extract.js';
import type { FileExtraction } from '../src/scan/types.js';

type Lang = 'typescript' | 'tsx' | 'javascript';

const extract = (source: string, lang: Lang = 'typescript'): Promise<FileExtraction> =>
  extractSource(source, lang);

const kinds = (result: FileExtraction): Record<string, string> =>
  Object.fromEntries(result.symbols.map((s) => [s.name, s.kind]));

const exportedNames = (result: FileExtraction): string[] =>
  result.symbols.filter((s) => s.exported).map((s) => s.name);

describe('extractTypeScript: symbols', () => {
  it('reports declarations with their kinds', async () => {
    const result = await extract(
      [
        'function a() {}',
        'function* gen() {}',
        'class C {}',
        'abstract class D {}',
        'interface I {}',
        'type T = string;',
        'enum E { X }',
        'const arrow = () => 1;',
        'let fexpr = function () {};',
      ].join('\n'),
    );
    expect(kinds(result)).toEqual({
      a: 'function',
      gen: 'function',
      C: 'class',
      D: 'class',
      I: 'interface',
      T: 'type',
      E: 'type',
      arrow: 'function',
      fexpr: 'function',
    });
  });

  it('reports plain variables only when exported', async () => {
    const result = await extract('const hidden = 1;\nexport const shown = 2;\nvar viaClause = 3;\nexport { viaClause };');
    expect(kinds(result)).toEqual({ shown: 'variable', viaClause: 'variable' });
    expect(exportedNames(result)).toEqual(['shown', 'viaClause']);
  });

  it('skips nested functions and locals', async () => {
    const result = await extract('function outer() {\n  const x = 1;\n  function inner() {}\n  const f = () => x;\n}');
    expect(result.symbols.map((s) => s.name)).toEqual(['outer']);
  });

  it('reports class methods, abstract signatures and arrow fields, but not constructors or plain fields', async () => {
    const result = await extract(
      [
        'abstract class Repo {',
        '  count = 0;',
        '  constructor() {}',
        '  abstract find(): void;',
        '  save() {}',
        '  handle = () => this.save();',
        '  static make = function () {};',
        '}',
      ].join('\n'),
    );
    expect(kinds(result)).toEqual({
      Repo: 'class',
      'Repo.find': 'method',
      'Repo.save': 'method',
      'Repo.handle': 'method',
      'Repo.make': 'method',
    });
    expect(result.symbols.find((s) => s.name === 'Repo.save')?.range).toEqual({ start: 5, end: 5 });
  });

  it('marks exports from export statements, default exports and export clauses', async () => {
    const result = await extract(
      [
        'export function a() {}',
        'export default class Main { run() {} }',
        'function b() {}',
        'function c() {}',
        'class Local { go() {} }',
        'function d() {}',
        'export { b, c as renamed, Local };',
      ].join('\n'),
    );
    expect(exportedNames(result)).toEqual(['a', 'Main', 'Main.run', 'b', 'c', 'Local', 'Local.go']);
    expect(result.symbols.find((s) => s.name === 'd')?.exported).toBe(false);
  });

  it('marks a name exported via `export default name`', async () => {
    const result = await extract('function helper() {}\nexport default helper;');
    expect(result.symbols).toEqual([
      { name: 'helper', kind: 'function', range: { start: 1, end: 1 }, exported: true },
    ]);
  });

  it('names anonymous default exports `default`', async () => {
    const fn = await extract('export default function () {}');
    expect(fn.symbols).toEqual([{ name: 'default', kind: 'function', range: { start: 1, end: 1 }, exported: true }]);

    const cls = await extract('export default class {\n  run() {}\n}');
    expect(kinds(cls)).toEqual({ default: 'class', 'default.run': 'method' });
    expect(exportedNames(cls)).toEqual(['default', 'default.run']);

    const arrow = await extract('export default () => 1;');
    expect(kinds(arrow)).toEqual({ default: 'function' });
  });

  it('includes the export keyword line and the whole body in the range', async () => {
    const result = await extract('\nexport function a(\n  x: number,\n) {\n  return x;\n}\n');
    expect(result.symbols[0]?.range).toEqual({ start: 2, end: 6 });
  });

  it('keeps the first symbol when a name repeats (overloads)', async () => {
    const result = await extract(
      [
        'function f(a: string): void;',
        'function f(a: number): void;',
        'function f(a: unknown) { log(a); }',
        'class K {',
        '  m(): void;',
        '  m(a?: number) { this.run(); }',
        '}',
      ].join('\n'),
    );
    expect(result.symbols.map((s) => [s.name, s.range.start])).toEqual([
      ['f', 1],
      ['K', 4],
      ['K.m', 5],
    ]);
    // Calls in the implementation still belong to the kept symbol.
    expect(result.calls.map((c) => c.caller)).toEqual(['f', 'K.m']);
  });

  it('reports ambient declarations', async () => {
    const result = await extract('declare function ext(): void;\ndeclare class Ext {}');
    expect(kinds(result)).toEqual({ ext: 'function', Ext: 'class' });
  });
});

describe('extractTypeScript: React components', () => {
  const source = [
    'export function Button() { return <button>ok</button>; }',
    'const Card = () => <div><Button /></div>;',
    'const Empty = () => <></>;',
    'function helper() { return <span />; }',
    'function Plain() { return 1; }',
  ].join('\n');

  for (const lang of ['tsx', 'javascript'] as const) {
    it(`detects uppercase functions returning JSX in ${lang}`, async () => {
      const result = await extract(source, lang);
      expect(kinds(result)).toEqual({
        Button: 'component',
        Card: 'component',
        Empty: 'component',
        helper: 'function',
        Plain: 'function',
      });
      expect(result.calls).toEqual([]);
    });
  }

  it('never reports components in plain typescript', async () => {
    const result = await extract('function Button() { return render(); }');
    expect(kinds(result)).toEqual({ Button: 'function' });
  });
});

describe('extractTypeScript: imports', () => {
  it('reads ES import forms', async () => {
    const result = await extract(
      [
        "import x from 'm';",
        "import { a, b as c } from './util.js';",
        "import * as ns from 'node:fs';",
        "import 'side-effect';",
        "import Def, * as All from '@scope/pkg/sub';",
      ].join('\n'),
    );
    expect(result.imports).toEqual([
      { specifier: 'm', bindings: [{ local: 'x', imported: 'default' }], line: 1 },
      {
        specifier: './util.js',
        bindings: [
          { local: 'a', imported: 'a' },
          { local: 'c', imported: 'b' },
        ],
        line: 2,
      },
      { specifier: 'node:fs', bindings: [{ local: 'ns', imported: '*' }], line: 3 },
      { specifier: 'side-effect', bindings: [], line: 4 },
      {
        specifier: '@scope/pkg/sub',
        bindings: [
          { local: 'Def', imported: 'default' },
          { local: 'All', imported: '*' },
        ],
        line: 5,
      },
    ]);
  });

  it('flags type-only imports', async () => {
    const result = await extract(
      [
        "import type { A } from 'a';",
        "import { type B, type C } from 'b';",
        "import { type D, e } from 'd';",
        "import type Def from 'def';",
      ].join('\n'),
    );
    expect(result.imports.map((i) => [i.specifier, i.typeOnly ?? false])).toEqual([
      ['a', true],
      ['b', true],
      ['d', false],
      ['def', true],
    ]);
    expect(result.imports[2]).not.toHaveProperty('typeOnly');
  });

  it('reads re-exports', async () => {
    const result = await extract(
      [
        "export { a, b as c } from './m';",
        "export * from './all';",
        "export * as ns from './ns';",
        "export type { T } from './types';",
      ].join('\n'),
    );
    expect(result.imports).toEqual([
      {
        specifier: './m',
        bindings: [
          { local: 'a', imported: 'a' },
          { local: 'c', imported: 'b' },
        ],
        line: 1,
        reexport: true,
      },
      { specifier: './all', bindings: [], line: 2, reexport: true },
      { specifier: './ns', bindings: [{ local: 'ns', imported: '*' }], line: 3, reexport: true },
      { specifier: './types', bindings: [{ local: 'T', imported: 'T' }], line: 4, typeOnly: true, reexport: true },
    ]);
    expect(result.symbols).toEqual([]);
  });

  it('reads CommonJS require and dynamic import', async () => {
    const result = await extract(
      [
        "const x = require('m');",
        "const { a, b: c } = require('n');",
        "require('side');",
        'async function load() {',
        "  const mod = await import('./lazy.js');",
        '  return require(name);',
        '}',
      ].join('\n'),
      'javascript',
    );
    expect(result.imports).toEqual([
      { specifier: 'm', bindings: [{ local: 'x', imported: '*' }], line: 1 },
      {
        specifier: 'n',
        bindings: [
          { local: 'a', imported: 'a' },
          { local: 'c', imported: 'b' },
        ],
        line: 2,
      },
      { specifier: 'side', bindings: [], line: 3 },
      { specifier: './lazy.js', bindings: [], line: 5 },
    ]);
    // require/import are imports, not calls.
    expect(result.calls).toEqual([]);
  });

  it('reads `import x = require()` in TypeScript', async () => {
    const result = await extract("import fs = require('fs');");
    expect(result.imports).toEqual([{ specifier: 'fs', bindings: [{ local: 'fs', imported: '*' }], line: 1 }]);
  });
});

describe('extractTypeScript: calls', () => {
  it('reads plain, member, this and new calls with their callers', async () => {
    const result = await extract(
      [
        'class Session {',
        '  refresh() {',
        '    this.save();',
        '    api.post();',
        '    const u = new User();',
        '    const v = new models.Token();',
        '  }',
        '}',
        'function login() {',
        '  validate();',
        '  items.forEach((i) => check(i));',
        '}',
        'setup();',
      ].join('\n'),
    );
    expect(result.calls).toEqual([
      { caller: 'Session.refresh', callee: 'save', object: 'this', line: 3 },
      { caller: 'Session.refresh', callee: 'post', object: 'api', line: 4 },
      { caller: 'Session.refresh', callee: 'User', line: 5 },
      { caller: 'Session.refresh', callee: 'Token', object: 'models', line: 6 },
      { caller: 'login', callee: 'validate', line: 10 },
      { caller: 'login', callee: 'forEach', object: 'items', line: 11 },
      { caller: 'login', callee: 'check', line: 11 },
    ]);
  });

  it('skips complex receivers and super()', async () => {
    const result = await extract(
      [
        'class A extends B {',
        '  constructor() { super(); }',
        '  run() {',
        '    a.b.c();',
        '    f().g();',
        '    arr[0]();',
        '    super.run();',
        '    ok();',
        '  }',
        '}',
      ].join('\n'),
    );
    // `f().g()` drops `g` but keeps the inner plain call `f()`.
    expect(result.calls).toEqual([
      { caller: 'A.run', callee: 'f', line: 5 },
      { caller: 'A.run', callee: 'ok', line: 8 },
    ]);
  });

  it('deduplicates identical calls, keeping the first line', async () => {
    const result = await extract('function f() {\n  g();\n  g();\n  o.g();\n  o.g();\n  this.g();\n}');
    expect(result.calls).toEqual([
      { caller: 'f', callee: 'g', line: 2 },
      { caller: 'f', callee: 'g', object: 'o', line: 4 },
      { caller: 'f', callee: 'g', object: 'this', line: 6 },
    ]);
  });

  it('attributes calls in arrow fields and exported variable initializers', async () => {
    const result = await extract(
      'class C {\n  h = () => run();\n}\nexport const router = createRouter();\nconst local = boot();',
    );
    expect(result.calls).toEqual([
      { caller: 'C.h', callee: 'run', line: 2 },
      { caller: 'router', callee: 'createRouter', line: 4 },
    ]);
  });
});

describe('extractTypeScript: anonymous entry points', () => {
  const routes = (result: FileExtraction): [string, number, number][] =>
    result.symbols.filter((s) => s.kind === 'route').map((s) => [s.name, s.range.start, s.range.end]);

  it('reports commander `.command().action()` chains with options in between', async () => {
    const result = await extract(
      [
        'program',
        "  .command('scan [path]')",
        "  .description('Scan a project')",
        "  .option('--force')",
        '  .action(async (project, opts) => {',
        '    await scanProject(project, opts);',
        '  });',
        "program.command('serve').action(function () { serve(); });",
      ].join('\n'),
    );
    expect(routes(result)).toEqual([
      ['command:scan', 1, 7],
      ['command:serve', 8, 8],
    ]);
    expect(result.symbols.every((s) => !s.exported)).toBe(true);
    expect(result.calls).toEqual([
      { caller: 'command:scan', callee: 'scanProject', line: 6 },
      { caller: 'command:serve', callee: 'serve', line: 8 },
    ]);
  });

  it('reports yargs-style `.command(name, ..., handler)`', async () => {
    const result = await extract(
      "yargs.command('build <dir>', 'Build it', (y) => y.option('x'), (argv) => { build(argv.dir); }).parse();",
    );
    expect(routes(result)).toEqual([['command:build', 1, 1]]);
    expect(result.calls).toEqual([{ caller: 'command:build', callee: 'build', line: 1 }]);
  });

  it('reports MCP tools, resources and prompts', async () => {
    const result = await extract(
      [
        "server.registerTool('explain', { description: 'x' }, async ({ id }) => explain(id));",
        "server.tool('search', schema, async (args) => search(args));",
        "server.registerResource('graph', 'neuroplex://graph', {}, async () => loadGraph());",
        "server.resource('file', template, async () => readFile());",
        "server.registerPrompt('review', {}, () => buildPrompt());",
        "server.prompt('summary', () => summarize());",
      ].join('\n'),
    );
    expect(routes(result).map(([name]) => name)).toEqual([
      'tool:explain',
      'tool:search',
      'resource:graph',
      'resource:file',
      'prompt:review',
      'prompt:summary',
    ]);
    expect(result.calls.map((c) => [c.caller, c.callee])).toEqual([
      ['tool:explain', 'explain'],
      ['tool:search', 'search'],
      ['resource:graph', 'loadGraph'],
      ['resource:file', 'readFile'],
      ['prompt:review', 'buildPrompt'],
      ['prompt:summary', 'summarize'],
    ]);
  });

  it('reports HTTP routes, using the last function argument as the handler', async () => {
    const result = await extract(
      [
        "app.get('/users/:id', auth, async (req, res) => { res.json(await findUser(req.params.id)); });",
        "router.post('/login', (req, res, next) => next(), (req, res) => { login(req.body); });",
        "app.all('/health', () => ok());",
        "app.delete('/items', function remove() { purge(); });",
        "app.get('users', () => notARoute());",
        "cache.get('/key', () => compute());",
        "this.app.get('/nested', () => skipped());",
      ].join('\n'),
    );
    expect(routes(result).map(([name]) => name)).toEqual([
      'GET /users/:id',
      'POST /login',
      'ALL /health',
      'DELETE /items',
      'GET /key',
    ]);
    expect(result.calls).toEqual([
      { caller: 'GET /users/:id', callee: 'json', object: 'res', line: 1 },
      { caller: 'GET /users/:id', callee: 'findUser', line: 1 },
      { caller: 'POST /login', callee: 'login', line: 2 },
      { caller: 'ALL /health', callee: 'ok', line: 3 },
      { caller: 'DELETE /items', callee: 'purge', line: 4 },
      { caller: 'GET /key', callee: 'compute', line: 6 },
    ]);
  });

  it('suffixes repeated route names in order of appearance', async () => {
    const result = await extract(
      ["app.get('/x', () => a());", "app.get('/x', () => b());", "app.get('/x', () => c());"].join('\n'),
    );
    expect(routes(result).map(([name]) => name)).toEqual(['GET /x', 'GET /x (2)', 'GET /x (3)']);
    expect(result.calls.map((c) => c.caller)).toEqual(['GET /x', 'GET /x (2)', 'GET /x (3)']);
  });

  it('splits calls between an enclosing function and the handlers it registers', async () => {
    const result = await extract(
      [
        'export function createServer() {',
        '  const server = new McpServer();',
        "  server.registerTool('explain', {}, async ({ id }) => {",
        '    const node = lookup(id);',
        '    const fmt = () => render(node);',
        '    return fmt();',
        '  });',
        '  return server;',
        '}',
      ].join('\n'),
    );
    expect(kinds(result)).toEqual({ createServer: 'function', 'tool:explain': 'route' });
    expect(routes(result)).toEqual([['tool:explain', 3, 7]]);
    expect(result.calls).toEqual([
      { caller: 'createServer', callee: 'McpServer', line: 2 },
      { caller: 'createServer', callee: 'registerTool', object: 'server', objectType: 'McpServer', line: 3 },
      { caller: 'tool:explain', callee: 'lookup', line: 4 },
      { caller: 'tool:explain', callee: 'render', line: 5 },
      { caller: 'tool:explain', callee: 'fmt', line: 6 },
    ]);
  });

  it('accepts substitution-free template literals and skips non-literal names', async () => {
    const result = await extract(
      [
        'server.tool(`search`, async () => a());',
        'server.tool(`tool-${name}`, async () => b());',
        'server.tool(name, async () => c());',
        'program.command(cmd).action(() => d());',
        "app.get(prefix + '/x', () => e());",
        "server.tool('nohandler', schema, handler);",
      ].join('\n'),
    );
    expect(routes(result).map(([name]) => name)).toEqual(['tool:search']);
    expect(result.calls).toEqual([{ caller: 'tool:search', callee: 'a', line: 1 }]);
  });
});

describe('extractTypeScript: heritage', () => {
  it('reads extends and implements, dropping generics', async () => {
    const result = await extract(
      [
        'class A extends B<T> implements I, J<X> {}',
        'class N extends ns.Base implements ns.I {}',
        'interface X extends Y, Z<Q> {}',
        'class M extends mixin(A) {}',
      ].join('\n'),
    );
    expect(result.heritage).toEqual([
      { symbol: 'A', relation: 'extends', target: 'B' },
      { symbol: 'A', relation: 'implements', target: 'I' },
      { symbol: 'A', relation: 'implements', target: 'J' },
      { symbol: 'N', relation: 'extends', target: 'ns.Base' },
      { symbol: 'N', relation: 'implements', target: 'ns.I' },
      { symbol: 'X', relation: 'extends', target: 'Y' },
      { symbol: 'X', relation: 'extends', target: 'Z' },
    ]);
  });

  for (const lang of ['javascript', 'tsx'] as const) {
    it(`reads class heritage in ${lang}`, async () => {
      const result = await extract('class A extends B {}\nclass C extends models.Model {}\nclass D extends mix(A) {}', lang);
      expect(result.heritage).toEqual([
        { symbol: 'A', relation: 'extends', target: 'B' },
        { symbol: 'C', relation: 'extends', target: 'models.Model' },
      ]);
    });
  }
});

describe('extractTypeScript: robustness', () => {
  it('returns the valid parts of a file with syntax errors', async () => {
    const result = await extract(
      [
        "import { a } from './a';",
        'export function ok() { return 1 +; }',
        'const = ;',
        'class X { y() { this.z(); } }',
        'export const w = 2;',
      ].join('\n'),
    );
    expect(result.imports).toHaveLength(1);
    expect(kinds(result)).toEqual({ ok: 'function', X: 'class', 'X.y': 'method', w: 'variable' });
    expect(result.calls).toEqual([{ caller: 'X.y', callee: 'z', object: 'this', line: 4 }]);
  });

  it('does not throw on garbage input', async () => {
    await expect(extract('}}} export class { ( import from ;', 'tsx')).resolves.toBeDefined();
    await expect(extract('', 'javascript')).resolves.toEqual({
      symbols: [],
      imports: [],
      calls: [],
      heritage: [],
      requests: [],
    });
  });
});

describe('extractTypeScript: HTTP endpoints', () => {
  const endpoints = (result: FileExtraction): [string, string, string][] =>
    result.symbols.flatMap((s): [string, string, string][] => (s.http ? [[s.name, s.http.method, s.http.path]] : []));

  it('adds `http` to Express-style routes, mapping `all` to ANY', async () => {
    const result = await extract(
      [
        "app.get('/users/:id', (req, res) => res.json(1));",
        "router.all('/health', () => ok());",
        "program.command('serve').action(() => serve());",
        "server.registerTool('explain', {}, async () => explain());",
      ].join('\n'),
    );
    expect(endpoints(result)).toEqual([
      ['GET /users/:id', 'GET', '/users/:id'],
      ['ALL /health', 'ANY', '/health'],
    ]);
    expect(result.symbols.find((s) => s.name === 'command:serve')).not.toHaveProperty('http');
    expect(result.symbols.find((s) => s.name === 'tool:explain')).not.toHaveProperty('http');
  });

  it('reports NestJS controller handlers as routes with the controller prefix', async () => {
    const result = await extract(
      [
        "@Controller('users')",
        'export class UsersController {',
        '  constructor(private readonly service: UsersService) {}',
        "  @Get(':id')",
        '  findOne() { return this.service.find(); }',
        '  @Post()',
        '  @HttpCode(201)',
        '  create() {}',
        "  @Delete('/:id/')",
        '  remove() {}',
        '  @All()',
        '  any() {}',
        '  helper() {}',
        '}',
        '@Controller()',
        'class RootController {',
        '  @Get',
        '  index() {}',
        '}',
        'class NotAController {',
        "  @Get('x')",
        '  plain() {}',
        '}',
      ].join('\n'),
    );
    expect(endpoints(result)).toEqual([
      ['UsersController.findOne', 'GET', '/users/:id'],
      ['UsersController.create', 'POST', '/users'],
      ['UsersController.remove', 'DELETE', '/users/:id'],
      ['UsersController.any', 'ANY', '/users'],
      ['RootController.index', 'GET', '/'],
    ]);
    expect(kinds(result)).toMatchObject({
      'UsersController.findOne': 'route',
      'UsersController.helper': 'method',
      'NotAController.plain': 'method',
    });
    expect(exportedNames(result)).toContain('UsersController.findOne');
  });

  it('reads NestJS decorators in the JavaScript grammar too', async () => {
    const result = await extract("@Controller('a')\nclass A {\n  @Patch('b')\n  update() {}\n}", 'javascript');
    expect(endpoints(result)).toEqual([['A.update', 'PATCH', '/a/b']]);
  });

  it('exports controller routes through an export clause', async () => {
    const result = await extract("@Controller('a')\nclass A {\n  @Get()\n  list() {}\n}\nexport { A };");
    expect(exportedNames(result)).toEqual(['A', 'A.list']);
  });
});

describe('extractTypeScript: outgoing requests', () => {
  const requests = (result: FileExtraction): [string, string, string][] =>
    result.requests.map((r) => [r.caller, r.method, r.url]);

  it('reports fetch with the method from its options, skipping top-level calls', async () => {
    const result = await extract(
      [
        'async function load(id) {',
        '  await fetch(`/api/items/${id}?full=1`);',
        "  await fetch('/api/items', { method: 'post', body });",
        '  await fetch(url);',
        '}',
        "fetch('/top-level');",
      ].join('\n'),
    );
    expect(result.requests).toEqual([
      { caller: 'load', method: 'GET', url: '/api/items/{}?full=1', line: 2 },
      { caller: 'load', method: 'POST', url: '/api/items', line: 3 },
    ]);
  });

  it('reports axios calls in all their forms, and other known clients', async () => {
    const result = await extract(
      [
        'function api() {',
        "  axios('/a');",
        "  axios({ url: '/b', method: 'put' });",
        '  axios.get(`${BASE}/c`);',
        "  axios.delete('d/' + id);",
        "  axios.request({ url: '/e', method: 'PATCH' });",
        "  ky.post('f');",
        "  $.ajax({ url: '/g', type: 'POST' });",
        '}',
      ].join('\n'),
    );
    expect(requests(result)).toEqual([
      ['api', 'GET', '/a'],
      ['api', 'PUT', '/b'],
      ['api', 'GET', '{}/c'],
      ['api', 'DELETE', 'd/{}'],
      ['api', 'PATCH', '/e'],
      ['api', 'POST', 'f'],
      ['api', 'POST', '/g'],
    ]);
  });

  it('reports HTTP-client-looking receivers with URL-like arguments (React service)', async () => {
    const result = await extract(
      [
        'export const chamadoService = {',
        '  list: (params) => http.get(`/chamados${this.buildQuery(params)}`),',
        '  get: async (id: number) => (await http.get<Chamado>(`/chamados/${id}`)).data,',
        "  create: (body) => api.post('/chamados', body),",
        "  remote: () => client.put('https://x.io/v1/' + id + '/done'),",
        '};',
        'export async function both() {',
        "  await http.get('/same');",
        "  await http.get('/same');",
        '}',
      ].join('\n'),
    );
    expect(requests(result)).toEqual([
      ['chamadoService', 'GET', '/chamados{}'],
      ['chamadoService', 'GET', '/chamados/{}'],
      ['chamadoService', 'POST', '/chamados'],
      ['chamadoService', 'PUT', 'https://x.io/v1/{}/done'],
      ['both', 'GET', '/same'],
    ]);
  });

  it('reports Angular `this.http` calls', async () => {
    const result = await extract(
      [
        'export class UsersService {',
        '  constructor(private http: HttpClient) {}',
        '  find(id: string) {',
        '    return this.http.get<User>(`${this.baseUrl}/users/${id}`);',
        '  }',
        "  save(u: User) { return this.http.post('/api/users', u); }",
        '}',
      ].join('\n'),
    );
    expect(result.requests).toEqual([
      { caller: 'UsersService.find', method: 'GET', url: '{}/users/{}', line: 4 },
      { caller: 'UsersService.save', method: 'POST', url: '/api/users', line: 6 },
    ]);
  });

  it('ignores maps, route registrations and non-URL strings', async () => {
    const result = await extract(
      [
        'function setup(map, cache) {',
        "  map.get('key');",
        "  cache.get('/looks/like/url', () => compute());",
        "  router.get('/users', controller.list);",
        "  app.post('/x', handler);",
        '  store.delete(id);',
        "  http.get('users');",
        '  http.get(`${id}`);',
        "  this.items.get('a/b');",
        '  fetch(buildUrl());',
        '}',
      ].join('\n'),
    );
    expect(result.requests).toEqual([]);
  });
});

describe('extractTypeScript: receiver types', () => {
  const typed = (result: FileExtraction): [string, string, string | undefined][] =>
    result.calls.filter((c) => c.object !== undefined).map((c) => [c.callee, c.object ?? '', c.objectType]);

  it('types locals built with `new` and module-level instances', async () => {
    const result = await extract(
      [
        'export const chamadoService = new ChamadoService();',
        'function load() {',
        '  const service = new ns.ChamadoService<Foo>();',
        '  service.getChamados();',
        '  chamadoService.getStatus();',
        '}',
      ].join('\n'),
    );
    expect(typed(result)).toEqual([
      ['ChamadoService', 'ns', undefined],
      ['getChamados', 'service', 'ChamadoService'],
      ['getStatus', 'chamadoService', 'ChamadoService'],
    ]);
  });

  it('types React useMemo factories, but not useRef or useState', async () => {
    const result = await extract(
      [
        'function Page() {',
        '  const a = useMemo(() => new ChamadoService(), []);',
        '  const b = useRef(new ChamadoService());',
        '  const c = useState(() => new ChamadoService());',
        '  a.x(); b.x(); c.x();',
        '  return null;',
        '}',
      ].join('\n'),
      'tsx',
    );
    expect(typed(result)).toEqual([
      ['x', 'a', 'ChamadoService'],
      ['x', 'b', undefined],
      ['x', 'c', undefined],
    ]);
  });

  it('types annotated variables and parameters, stripping generics, null and namespaces', async () => {
    const result = await extract(
      [
        'function run(svc: ChamadoService, repo: db.Repo<User> | null, list: Foo[], plain) {',
        '  const s: Api | undefined = make();',
        '  svc.a(); repo.b(); list.c(); plain.d(); s.e();',
        '}',
        'const handler = (h: Handler) => h.f();',
      ].join('\n'),
    );
    expect(typed(result)).toEqual([
      ['a', 'svc', 'ChamadoService'],
      ['b', 'repo', 'Repo'],
      ['c', 'list', undefined],
      ['d', 'plain', undefined],
      ['e', 's', 'Api'],
      ['f', 'h', 'Handler'],
    ]);
  });

  it('types `this.<field>` calls from fields and constructor parameter properties', async () => {
    const result = await extract(
      [
        'export class UsersService {',
        '  private readonly repo: UsersRepo;',
        '  private cache = new Cache();',
        '  constructor(private http: HttpClient, readonly log: Logger, plain: Plain) {}',
        '  find() {',
        "    this.http.get('/users');",
        '    this.repo.all();',
        '    this.cache.clear();',
        '    this.log.info();',
        '    this.plain.x();',
        '    this.save();',
        '  }',
        '}',
      ].join('\n'),
    );
    expect(typed(result)).toEqual([
      ['get', 'http', 'HttpClient'],
      ['all', 'repo', 'UsersRepo'],
      ['clear', 'cache', 'Cache'],
      ['info', 'log', 'Logger'],
      ['x', 'plain', undefined],
      ['save', 'this', undefined],
    ]);
  });

  it('omits the type when an inner binding shadows the typed one', async () => {
    const result = await extract(
      [
        'const service = new ChamadoService();',
        'function a(service) { service.x(); }',
        'function b() { const service = build(); service.y(); }',
        'function c() { for (const service of all) service.z(); }',
        'function d() { unknown.w(); }',
      ].join('\n'),
    );
    expect(typed(result)).toEqual([
      ['x', 'service', undefined],
      ['y', 'service', undefined],
      ['z', 'service', undefined],
      ['w', 'unknown', undefined],
    ]);
  });
});

describe('generated OpenAPI clients', () => {
  it('reads the URL from the options object on any receiver', async () => {
    const r = await extractSource(
      [
        'export class ItemsService {',
        '  public static readItems(options: Options) {',
        "    return (options.client ?? client).get({ responseType: 'json', url: '/api/v1/items/', ...options });",
        '  }',
        '  public static deleteItem(options: Options) {',
        "    return (options.client ?? client).delete({ url: '/api/v1/items/{id}', ...options });",
        '  }',
        '}',
        'export function legacy() {',
        "  return __request(OpenAPI, { method: 'PUT', url: '/api/v1/users/me' });",
        '}',
        'export function notAUrl() {',
        "  return cache.get({ url: 'theme' });",
        '}',
      ].join('\n'),
      'typescript',
    );
    expect(r.requests.map((q) => [q.caller, q.method, q.url])).toEqual([
      ['ItemsService.readItems', 'GET', '/api/v1/items/'],
      ['ItemsService.deleteItem', 'DELETE', '/api/v1/items/{id}'],
      ['legacy', 'PUT', '/api/v1/users/me'],
    ]);
  });
});
