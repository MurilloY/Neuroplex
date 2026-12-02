import { describe, expect, it } from 'vitest';
import { extractSource } from '../src/scan/extract.js';

const extract = (source: string) => extractSource(source, 'go');

const go = (lines: string[]): string => ['package main', '', ...lines].join('\n') + '\n';

const routesOf = async (source: string) =>
  (await extract(source)).symbols.filter((s) => s.kind === 'route').map((s) => [s.name, s.http]);

const callsOf = async (source: string) =>
  (await extract(source)).calls.map((c) => {
    const { line: _line, ...rest } = c;
    return rest;
  });

describe('extractGo symbols', () => {
  it('reports functions, methods, types and export rules', async () => {
    const { symbols } = await extract(
      go([
        'func Run() {}',
        'func helper() {}',
        'func (s *Server) Handle() {}',
        'func (s Server) close() {}',
        'func (w *worker) Do() {}',
        'func (l List[T]) Len() int { return 0 }',
        'type Server struct { name string }',
        'type worker struct{}',
        'type List[T any] struct{}',
        'type Store interface { Save() error; drop() }',
        'type ID int',
        'type Alias = Server',
      ]),
    );
    expect(symbols.map((s) => [s.name, s.kind, s.exported])).toEqual([
      ['Run', 'function', true],
      ['helper', 'function', false],
      ['Server.Handle', 'method', true],
      ['Server.close', 'method', false],
      ['worker.Do', 'method', false],
      ['List.Len', 'method', true],
      ['Server', 'class', true],
      ['worker', 'class', false],
      ['List', 'class', true],
      ['Store', 'interface', true],
      ['Store.Save', 'method', true],
      ['Store.drop', 'method', false],
      ['ID', 'type', true],
      ['Alias', 'type', true],
    ]);
  });

  it('uses the declaration range, not the doc comment', async () => {
    const { symbols } = await extract(go(['// Run runs.', 'func Run() {', '  x()', '}']));
    expect(symbols[0]).toMatchObject({ name: 'Run', range: { start: 4, end: 6 }, doc: 'Run runs.' });
  });

  it('reports exported package-level constants and variables', async () => {
    const { symbols } = await extract(
      go([
        'const MaxSize = 10',
        'const (',
        '  Prefix = "/api"',
        '  internal = 1',
        '  A, B = 1, -2',
        '  Computed = MaxSize * 2',
        ')',
        'var Default Config',
        'var hidden = 3',
        'func f() { const Local = 1; var X = 2; _ = X }',
      ]),
    );
    expect(symbols.filter((s) => s.kind === 'variable').map((s) => [s.name, s.doc, s.range.start])).toEqual([
      ['MaxSize', '= 10', 3],
      ['Prefix', '= "/api"', 5],
      ['A', '= 1', 7],
      ['B', '= -2', 7],
      ['Computed', undefined, 8],
      ['Default', undefined, 10],
    ]);
  });
});

describe('extractGo imports', () => {
  it('binds the alias or the last path segment', async () => {
    const { imports } = await extract(
      go([
        'import "fmt"',
        'import (',
        '  h "net/http"',
        '  . "strings"',
        '  _ "github.com/lib/pq"',
        '  "github.com/go-chi/chi/v5"',
        '  "gopkg.in/yaml.v3"',
        '  "example.com/app/internal/store"',
        ')',
      ]),
    );
    expect(imports.map((i) => [i.specifier, i.bindings, i.line])).toEqual([
      ['fmt', [{ local: 'fmt', imported: '*' }], 3],
      ['net/http', [{ local: 'h', imported: '*' }], 5],
      ['strings', [{ local: '.', imported: '*' }], 6],
      ['github.com/lib/pq', [], 7],
      ['github.com/go-chi/chi/v5', [{ local: 'chi', imported: '*' }], 8],
      ['gopkg.in/yaml.v3', [{ local: 'yaml', imported: '*' }], 9],
      ['example.com/app/internal/store', [{ local: 'store', imported: '*' }], 10],
    ]);
  });
});

describe('extractGo calls', () => {
  it('reports plain, package and member calls with object types', async () => {
    const calls = await callsOf(
      go([
        'var cache = NewCache()',
        'func (s *Server) Handle(svc *UserService, repo store.Repo, n int) {',
        '  helper(len(x))',
        '  fmt.Println("x")',
        '  s.log()',
        '  svc.Find()',
        '  repo.Save()',
        '  var u User',
        '  u.Validate()',
        '  p := &Payload{}',
        '  p.Encode()',
        '  q := models.Query{}',
        '  q.Run()',
        '  c, err := NewClient(1)',
        '  c.Send()',
        '  d := pkg.NewDecoder()',
        '  d.Decode()',
        '  cache.Get()',
        '  Map[int](xs)',
        '  helper()',
        '  s.db.Query()',
        '  a.b.c()',
        '  func() { inner() }()',
        '  _ = err',
        '}',
        'type Server struct { db *sql.DB }',
      ]),
    );
    expect(calls).toEqual([
      { caller: 'Server.Handle', callee: 'helper' },
      { caller: 'Server.Handle', callee: 'Println', object: 'fmt' },
      { caller: 'Server.Handle', callee: 'log', object: 's', objectType: 'Server' },
      { caller: 'Server.Handle', callee: 'Find', object: 'svc', objectType: 'UserService' },
      { caller: 'Server.Handle', callee: 'Save', object: 'repo', objectType: 'Repo' },
      { caller: 'Server.Handle', callee: 'Validate', object: 'u', objectType: 'User' },
      { caller: 'Server.Handle', callee: 'Payload' },
      { caller: 'Server.Handle', callee: 'Encode', object: 'p', objectType: 'Payload' },
      { caller: 'Server.Handle', callee: 'Query', object: 'models' },
      { caller: 'Server.Handle', callee: 'Run', object: 'q', objectType: 'Query' },
      { caller: 'Server.Handle', callee: 'NewClient' },
      { caller: 'Server.Handle', callee: 'Send', object: 'c', objectType: 'Client' },
      { caller: 'Server.Handle', callee: 'NewDecoder', object: 'pkg' },
      { caller: 'Server.Handle', callee: 'Decode', object: 'd', objectType: 'Decoder' },
      { caller: 'Server.Handle', callee: 'Get', object: 'cache', objectType: 'Cache' },
      { caller: 'Server.Handle', callee: 'Map' },
      { caller: 'Server.Handle', callee: 'Query', object: 'db', objectType: 'DB' },
      { caller: 'Server.Handle', callee: 'inner' },
    ]);
  });

  it('skips calls at package level', async () => {
    expect(await callsOf(go(['var x = compute()', 'var y = T{}']))).toEqual([]);
  });
});

describe('extractGo heritage', () => {
  it('reports struct and interface embedding as extends', async () => {
    const { heritage } = await extract(
      go([
        'type Admin struct {',
        '  User',
        '  *Logger',
        '  sync.Mutex',
        '  Box[int]',
        '  name string',
        '}',
        'type ReadCloser interface {',
        '  io.Reader',
        '  Closer',
        '  Close() error',
        '}',
        'type Number interface { ~int | ~float64 }',
      ]),
    );
    expect(heritage.map((h) => [h.symbol, h.relation, h.target])).toEqual([
      ['Admin', 'extends', 'User'],
      ['Admin', 'extends', 'Logger'],
      ['Admin', 'extends', 'sync.Mutex'],
      ['Admin', 'extends', 'Box'],
      ['ReadCloser', 'extends', 'io.Reader'],
      ['ReadCloser', 'extends', 'Closer'],
    ]);
  });
});

describe('extractGo routes', () => {
  it('reads net/http registrations, including Go 1.22 method patterns', async () => {
    const source = go([
      'func main() {',
      '  mux := http.NewServeMux()',
      '  http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) { ping() })',
      '  mux.HandleFunc("GET /users/{id}", func(w http.ResponseWriter, r *http.Request) { getUser() })',
      '  mux.Handle("/static/", files)',
      '  mux.HandleFunc("POST /users", h.Create)',
      '  mux.HandleFunc("/health", other)',
      '}',
    ]);
    expect(await routesOf(source)).toEqual([
      ['ANY /health', { method: 'ANY', path: '/health' }],
      ['GET /users/{id}', { method: 'GET', path: '/users/{id}' }],
      ['ANY /static', { method: 'ANY', path: '/static' }],
      ['POST /users', { method: 'POST', path: '/users' }],
      ['ANY /health (2)', { method: 'ANY', path: '/health' }],
    ]);
    const { symbols, calls } = await extract(source);
    expect(symbols.find((s) => s.name === 'GET /users/{id}')).toMatchObject({ exported: false, range: { start: 6, end: 6 } });
    const callsBy = (caller: string) => calls.filter((c) => c.caller === caller).map((c) => [c.callee, c.object]);
    expect(callsBy('ANY /health')).toEqual([['ping', undefined]]);
    expect(callsBy('GET /users/{id}')).toEqual([['getUser', undefined]]);
    expect(callsBy('ANY /static')).toEqual([['files', undefined]]);
    expect(callsBy('POST /users')).toEqual([['Create', 'h']]);
    expect(callsBy('main').map((c) => c[0])).not.toContain('ping');
  });

  it('attributes named method handlers with the receiver type', async () => {
    const { calls } = await extract(
      go([
        'func (a *API) Routes(r *gin.Engine) {',
        '  r.GET("/items", a.listItems)',
        '  r.POST("/items", http.HandlerFunc(createItem))',
        '}',
      ]),
    );
    expect(calls.filter((c) => c.caller.includes('/items'))).toMatchObject([
      { caller: 'GET /items', callee: 'listItems', object: 'a', objectType: 'API' },
      { caller: 'POST /items', callee: 'createItem' },
      { caller: 'POST /items', callee: 'HandlerFunc', object: 'http' },
    ]);
  });

  it('prefixes gin groups and keeps middleware out of the handler', async () => {
    const source = go([
      'func setup() {',
      '  r := gin.Default()',
      '  api := r.Group("/api")',
      '  v1 := api.Group("/v1")',
      '  {',
      '    v1.GET("/users", auth, func(c *gin.Context) { c.JSON(200, list()) })',
      '    v1.Any("/echo", echoHandler)',
      '  }',
      '  api.DELETE("", wipe)',
      '  r.Handle("PATCH", "/raw", raw)',
      '  r.Group("/admin").PUT("/cfg", put)',
      '}',
    ]);
    expect(await routesOf(source)).toEqual([
      ['GET /api/v1/users', { method: 'GET', path: '/api/v1/users' }],
      ['ANY /api/v1/echo', { method: 'ANY', path: '/api/v1/echo' }],
      ['DELETE /api', { method: 'DELETE', path: '/api' }],
      ['PATCH /raw', { method: 'PATCH', path: '/raw' }],
      ['PUT /admin/cfg', { method: 'PUT', path: '/admin/cfg' }],
    ]);
    const { calls } = await extract(source);
    expect(calls.filter((c) => c.caller === 'GET /api/v1/users').map((c) => [c.callee, c.objectType])).toEqual([
      ['JSON', 'Context'],
      ['list', undefined],
    ]);
  });

  it('reads echo and fiber routes', async () => {
    expect(
      await routesOf(
        go([
          'func main() {',
          '  e := echo.New()',
          '  g := e.Group("/api")',
          '  g.POST("/login", login)',
          '  e.GET("/", home)',
          '  app := fiber.New()',
          '  app.Get("/ping", func(c *fiber.Ctx) error { return nil })',
          '  app.All("/any", h)',
          '}',
        ]),
      ),
    ).toEqual([
      ['POST /api/login', { method: 'POST', path: '/api/login' }],
      ['GET /', { method: 'GET', path: '/' }],
      ['GET /ping', { method: 'GET', path: '/ping' }],
      ['ANY /any', { method: 'ANY', path: '/any' }],
    ]);
  });

  it('nests chi Route and Group prefixes', async () => {
    const source = go([
      'func router() http.Handler {',
      '  r := chi.NewRouter()',
      '  r.Get("/", index)',
      '  r.Route("/api", func(r chi.Router) {',
      '    r.Use(mw)',
      '    r.Route("/users", func(r chi.Router) {',
      '      r.Get("/{id}", func(w http.ResponseWriter, req *http.Request) { load() })',
      '      r.Method("PUT", "/{id}", update)',
      '    })',
      '    r.Group(func(r chi.Router) { r.Post("/upload", upload) })',
      '  })',
      '  r.Post("/after", after)',
      '  return r',
      '}',
    ]);
    expect(await routesOf(source)).toEqual([
      ['GET /', { method: 'GET', path: '/' }],
      ['GET /api/users/{id}', { method: 'GET', path: '/api/users/{id}' }],
      ['PUT /api/users/{id}', { method: 'PUT', path: '/api/users/{id}' }],
      ['POST /api/upload', { method: 'POST', path: '/api/upload' }],
      ['POST /after', { method: 'POST', path: '/after' }],
    ]);
    const { calls } = await extract(source);
    expect(calls.filter((c) => c.callee === 'load').map((c) => c.caller)).toEqual(['GET /api/users/{id}']);
    expect(calls.filter((c) => c.callee === 'Use').map((c) => c.caller)).toEqual(['router']);
  });

  it('ignores non-literal paths', async () => {
    expect(await routesOf(go(['func main() {', '  r.GET(path, h)', '  r.GET(base+"/x", h)', '}']))).toEqual([]);
  });
});

describe('extractGo requests', () => {
  it('reports net/http, client and resty requests', async () => {
    const { requests, symbols } = await extract(
      go([
        'var shared = &http.Client{}',
        'func (c *Client) Fetch(ctx context.Context, id int, api *http.Client) {',
        '  http.Get("https://example.com/health")',
        '  http.Post("/users", "application/json", body)',
        '  http.NewRequest("DELETE", fmt.Sprintf("/users/%d/posts/%s", id, slug), nil)',
        '  http.NewRequestWithContext(ctx, http.MethodPut, "/items/" + key, nil)',
        '  api.Get(baseURL + "/a/" + id)',
        '  shared.PostForm(`/form`, vals)',
        '  client.Get("/named")',
        '  http.DefaultClient.Head("/head")',
        '  resty.New().R().SetBody(b).Patch("/r/" + id)',
        '  http.Get(url)',
        '  http.Get("/health")',
        '  http.Get("/health")',
        '}',
      ]),
    );
    expect(requests.map((r) => [r.caller, r.method, r.url])).toEqual([
      ['Client.Fetch', 'GET', 'https://example.com/health'],
      ['Client.Fetch', 'POST', '/users'],
      ['Client.Fetch', 'DELETE', '/users/{}/posts/{}'],
      ['Client.Fetch', 'PUT', '/items/{}'],
      ['Client.Fetch', 'GET', '{}/a/{}'],
      ['Client.Fetch', 'POST', '/form'],
      ['Client.Fetch', 'GET', '/named'],
      ['Client.Fetch', 'HEAD', '/head'],
      ['Client.Fetch', 'PATCH', '/r/{}'],
      ['Client.Fetch', 'GET', '/health'],
    ]);
    expect(symbols.filter((s) => s.kind === 'route')).toEqual([]);
  });

  it('honours an aliased net/http import and attributes requests in route handlers', async () => {
    const { requests } = await extract(
      go([
        'import nethttp "net/http"',
        'func main() {',
        '  r.GET("/proxy", func(c *gin.Context) { nethttp.Get("/upstream") })',
        '}',
      ]),
    );
    expect(requests.map((r) => [r.caller, r.method, r.url, r.line])).toEqual([['GET /proxy', 'GET', '/upstream', 5]]);
  });
});

describe('extractGo robustness', () => {
  it('survives syntax errors', async () => {
    const result = await extract(
      go(['func Broken() {', '  x := := 1', '  foo()', '}', 'func Ok() { bar() }', 'type T struct { a int ) }']),
    );
    expect(result.symbols.map((s) => s.name)).toEqual(['Broken', 'Ok', 'T']);
    expect(result.calls.map((c) => [c.caller, c.callee])).toEqual([
      ['Broken', 'foo'],
      ['Ok', 'bar'],
    ]);
    const mangled = await extract(go(['func broken( {', '  foo(', '}', 'type ( X', 'r.GET(']));
    expect(mangled).toBeDefined();
  });

  it('handles empty and garbage input', async () => {
    await expect(extract('')).resolves.toMatchObject({ symbols: [], calls: [] });
    await expect(extract('}}} func ((( "x" := ')).resolves.toBeDefined();
  });
});
