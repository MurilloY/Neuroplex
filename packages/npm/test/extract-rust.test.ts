import { describe, expect, it } from 'vitest';
import { extractSource } from '../src/scan/extract.js';

const extract = (source: string) => extractSource(source, 'rust');

const rs = (lines: string[]): string => lines.join('\n') + '\n';

const names = (symbols: Array<{ name: string }>): string[] => symbols.map((s) => s.name);

describe('extractRust symbols', () => {
  it('reports items with kinds, visibility and ranges that include attributes', async () => {
    const { symbols } = await extract(
      rs([
        'pub fn login() {}',
        'fn helper() {}',
        '#[derive(Debug, Clone)]',
        'pub struct Session<T> {',
        '    id: T,',
        '}',
        'union Raw { a: u8 }',
        'pub(crate) enum Role { Admin }',
        'type Id = u64;',
        'pub trait Store {}',
        'pub const MAX: u32 = 10;',
        'static NAME: &str = "app";',
        'const COMPUTED: u32 = compute();',
        'macro_rules! noisy { () => {} }',
      ]),
    );
    expect(symbols).toEqual([
      { name: 'login', kind: 'function', range: { start: 1, end: 1 }, exported: true },
      { name: 'helper', kind: 'function', range: { start: 2, end: 2 }, exported: false },
      { name: 'Session', kind: 'class', range: { start: 3, end: 6 }, exported: true },
      { name: 'Raw', kind: 'class', range: { start: 7, end: 7 }, exported: false },
      { name: 'Role', kind: 'type', range: { start: 8, end: 8 }, exported: true },
      { name: 'Id', kind: 'type', range: { start: 9, end: 9 }, exported: false },
      { name: 'Store', kind: 'interface', range: { start: 10, end: 10 }, exported: true },
      { name: 'MAX', kind: 'variable', range: { start: 11, end: 11 }, exported: true, doc: '= 10' },
      { name: 'NAME', kind: 'variable', range: { start: 12, end: 12 }, exported: false, doc: '= "app"' },
    ]);
  });

  it('names impl and trait methods after their type, with Rust export rules', async () => {
    const { symbols } = await extract(
      rs([
        'pub struct Repo;',
        'struct Hidden;',
        'impl<T> crate::db::Repo<T> {',
        '    pub fn new() -> Self { Repo }',
        '    fn internal(&self) {}',
        '}',
        'impl Display for Repo { fn fmt(&self) {} }',
        'impl Display for Hidden { fn fmt(&self) {} }',
        'pub trait Store {',
        '    fn load(&self);',
        '    #[inline]',
        '    fn save(&self) {}',
        '}',
      ]),
    );
    const byName = new Map(symbols.map((s) => [s.name, s]));
    expect(names(symbols)).toEqual([
      'Repo',
      'Hidden',
      'Repo.new',
      'Repo.internal',
      'Repo.fmt',
      'Hidden.fmt',
      'Store',
      'Store.load',
      'Store.save',
    ]);
    expect(byName.get('Repo.new')).toMatchObject({ kind: 'method', exported: true });
    expect(byName.get('Repo.internal')?.exported).toBe(false);
    expect(byName.get('Repo.fmt')?.exported).toBe(true);
    expect(byName.get('Hidden.fmt')?.exported).toBe(false);
    expect(byName.get('Store.load')).toMatchObject({ kind: 'method', exported: true });
    expect(byName.get('Store.save')?.range).toEqual({ start: 11, end: 12 });
  });

  it('prefixes items of inline modules with the module name', async () => {
    const { symbols } = await extract(
      rs(['mod util {', '    pub fn helper() {}', '    pub struct Cfg;', '    impl Cfg { pub fn get(&self) {} }', '}']),
    );
    expect(names(symbols)).toEqual(['util.helper', 'util.Cfg', 'util.Cfg.get']);
  });
});

describe('extractRust imports', () => {
  it('reports one import per name for every use form, and mod declarations', async () => {
    const { imports } = await extract(
      rs([
        'use crate::db::Pool;',
        'use std::io::{self, Read, prelude::Write as W};',
        'use a::b as c;',
        'use super::models::*;',
        'use serde;',
        'mod handlers;',
        'extern crate log;',
      ]),
    );
    expect(imports).toEqual([
      { specifier: 'crate::db', bindings: [{ local: 'Pool', imported: 'Pool' }], line: 1 },
      { specifier: 'std::io', bindings: [{ local: 'io', imported: '*' }], line: 2 },
      { specifier: 'std::io', bindings: [{ local: 'Read', imported: 'Read' }], line: 2 },
      { specifier: 'std::io::prelude', bindings: [{ local: 'W', imported: 'Write' }], line: 2 },
      { specifier: 'a', bindings: [{ local: 'c', imported: 'b' }], line: 3 },
      { specifier: 'super::models', bindings: [{ local: '*', imported: '*' }], line: 4 },
      { specifier: 'serde', bindings: [{ local: 'serde', imported: '*' }], line: 5 },
      { specifier: 'self::handlers', bindings: [{ local: 'handlers', imported: '*' }], line: 6 },
      { specifier: 'log', bindings: [{ local: 'log', imported: '*' }], line: 7 },
    ]);
  });
});

describe('extractRust calls', () => {
  it('records plain, path, method and struct-literal calls, skipping macros and complex receivers', async () => {
    const { calls } = await extract(
      rs([
        'fn run() {',
        '    foo();',
        '    foo();',
        '    db::connect();',
        '    self::local();',
        '    let v = Vec::<u8>::new();',
        '    x.method();',
        '    a.b.c();',
        '    make().then();',
        '    println!("{}", hidden());',
        '    let p = Point { x: 1 };',
        '    let f = |y| inside_closure(y);',
        '}',
      ]),
    );
    expect(calls.map(({ callee, object }) => (object ? `${object}.${callee}` : callee))).toEqual([
      'foo',
      'db.connect',
      'local',
      'Vec.new',
      'x.method',
      'make',
      'Point',
      'inside_closure',
    ]);
    expect(calls.every((c) => c.caller === 'run')).toBe(true);
    expect(calls[0]?.line).toBe(2);
  });

  it('infers object types from self, let bindings, constructors and parameters', async () => {
    const { calls } = await extract(
      rs([
        'struct Service;',
        'impl Service {',
        '    pub fn handle(&self, repo: &mut Repo, shared: Arc<Mutex<Cache>>, boxed: Box<dyn Store>) {',
        '        self.validate();',
        '        Self::build();',
        '        repo.save();',
        '        shared.lock();',
        '        boxed.load();',
        '        let client: Client = make();',
        '        client.send();',
        '        let pool = Pool::new()?;',
        '        pool.get();',
        '        let cfg = Config { debug: true };',
        '        cfg.read();',
        '        let d = Defaults::default();',
        '        d.apply();',
        '        let n = count();',
        '        n.go();',
        '    }',
        '}',
      ]),
    );
    const typed = Object.fromEntries(calls.filter((c) => c.object).map((c) => [`${c.object}.${c.callee}`, c.objectType]));
    expect(typed).toEqual({
      'self.validate': 'Service',
      'Self.build': 'Service',
      'repo.save': 'Repo',
      'shared.lock': 'Cache',
      'boxed.load': 'Store',
      'client.send': 'Client',
      'Pool.new': undefined,
      'pool.get': 'Pool',
      'cfg.read': 'Config',
      'Defaults.default': undefined,
      'd.apply': 'Defaults',
      'n.go': undefined,
    });
    expect(calls.find((c) => c.callee === 'go')).not.toHaveProperty('objectType');
    expect(calls.every((c) => c.caller === 'Service.handle')).toBe(true);
  });
});

describe('extractRust heritage', () => {
  it('reports impl Trait for Type once per pair, and supertraits', async () => {
    const { heritage } = await extract(
      rs([
        'struct User;',
        'impl fmt::Display for User { fn fmt(&self) {} }',
        'impl<T> From<T> for User { fn from(t: T) -> Self { User } }',
        'impl From<T> for User { fn from(t: T) -> Self { User } }',
        'trait Entity: Clone + Serialize<Json> {}',
      ]),
    );
    expect(heritage).toEqual([
      { symbol: 'User', relation: 'implements', target: 'fmt.Display' },
      { symbol: 'User', relation: 'implements', target: 'From' },
      { symbol: 'Entity', relation: 'extends', target: 'Clone' },
      { symbol: 'Entity', relation: 'extends', target: 'Serialize' },
    ]);
  });
});

describe('extractRust HTTP routes', () => {
  it('reads actix-web attribute routes, including route(method = ...) and scopes', async () => {
    const { symbols } = await extract(
      rs([
        '#[get("/users/{id}")]',
        'async fn get_user() {}',
        '#[actix_web::post("/users")]',
        'pub async fn create_user() {}',
        '#[route("/items", method = "PUT", method = "POST")]',
        'async fn items() {}',
        '#[delete("/{id}")]',
        'async fn remove() {}',
        'fn config(cfg: &mut ServiceConfig) {',
        '    cfg.service(web::scope("/api").service(web::scope("/v1").service(remove)));',
        '}',
      ]),
    );
    const routes = symbols.filter((s) => s.kind === 'route');
    expect(routes).toEqual([
      { name: 'get_user', kind: 'route', range: { start: 1, end: 2 }, exported: false, http: { method: 'GET', path: '/users/{id}' } },
      { name: 'create_user', kind: 'route', range: { start: 3, end: 4 }, exported: true, http: { method: 'POST', path: '/users' } },
      { name: 'items', kind: 'route', range: { start: 5, end: 6 }, exported: false, http: { method: 'PUT', path: '/items' } },
      { name: 'remove', kind: 'route', range: { start: 7, end: 8 }, exported: false, http: { method: 'DELETE', path: '/api/v1/{id}' } },
    ]);
  });

  it('reads Rocket attribute routes the same way', async () => {
    const { symbols } = await extract(
      rs(['#[get("/<id>")]', 'fn show(id: u32) {}', '#[post("/", data = "<form>")]', 'fn submit() {}']),
    );
    expect(symbols.map((s) => s.http)).toEqual([
      { method: 'GET', path: '/<id>' },
      { method: 'POST', path: '/' },
    ]);
  });

  it('synthesizes a route per method of axum routers, with nest prefixes and duplicates', async () => {
    const { symbols, calls } = await extract(
      rs([
        'pub fn app() -> Router {',
        '    Router::new()',
        '        .route("/users/:id", get(show).post(handlers::update))',
        '        .route("/users/:id", get(show_again))',
        '        .nest("/api", Router::new().route("/health", any(health)))',
        '}',
        'fn actix(cfg: &mut ServiceConfig) {',
        '    cfg.route("/ping", web::get().to(ping));',
        '}',
      ]),
    );
    const routes = symbols.filter((s) => s.kind === 'route');
    expect(routes).toEqual([
      { name: 'GET /users/:id', kind: 'route', range: { start: 3, end: 3 }, exported: false, http: { method: 'GET', path: '/users/:id' } },
      { name: 'POST /users/:id', kind: 'route', range: { start: 3, end: 3 }, exported: false, http: { method: 'POST', path: '/users/:id' } },
      { name: 'GET /users/:id (2)', kind: 'route', range: { start: 4, end: 4 }, exported: false, http: { method: 'GET', path: '/users/:id' } },
      { name: 'ANY /api/health', kind: 'route', range: { start: 5, end: 5 }, exported: false, http: { method: 'ANY', path: '/api/health' } },
      { name: 'GET /ping', kind: 'route', range: { start: 8, end: 8 }, exported: false, http: { method: 'GET', path: '/ping' } },
    ]);
    const routeCalls = calls.filter((c) => c.caller.includes(' '));
    expect(routeCalls).toEqual([
      { caller: 'GET /users/:id', callee: 'show', line: 3 },
      { caller: 'POST /users/:id', callee: 'update', object: 'handlers', line: 3 },
      { caller: 'GET /users/:id (2)', callee: 'show_again', line: 4 },
      { caller: 'ANY /api/health', callee: 'health', line: 5 },
      { caller: 'GET /ping', callee: 'ping', line: 8 },
    ]);
  });
});

describe('extractRust requests', () => {
  it('reads reqwest calls with literal and format! URLs', async () => {
    const { requests } = await extract(
      rs([
        'async fn sync(client: &Client, id: u32, base: &str) {',
        '    client.get("https://api.example.com/users").send().await;',
        '    client.post(format!("/users/{}", id)).send().await;',
        '    client.put(&format!("{base}/users/{id}/{{raw}}")).send().await;',
        '    client.patch("/p").send().await;',
        '    client.delete("/d").send().await;',
        '    reqwest::get("http://x/health").await;',
        '    client.request(Method::POST, "/rpc").send().await;',
        '    map.get("key");',
        '}',
      ]),
    );
    expect(requests).toEqual([
      { caller: 'sync', method: 'GET', url: 'https://api.example.com/users', line: 2 },
      { caller: 'sync', method: 'POST', url: '/users/{}', line: 3 },
      { caller: 'sync', method: 'PUT', url: '{}/users/{}/{raw}', line: 4 },
      { caller: 'sync', method: 'PATCH', url: '/p', line: 5 },
      { caller: 'sync', method: 'DELETE', url: '/d', line: 6 },
      { caller: 'sync', method: 'GET', url: 'http://x/health', line: 7 },
      { caller: 'sync', method: 'POST', url: '/rpc', line: 8 },
    ]);
  });
});

describe('extractRust robustness', () => {
  it('keeps going past syntax errors without throwing', async () => {
    const result = await extract(rs(['fn ok() { a(); }', 'fn broken( {', 'impl for {', 'pub struct Later;', 'use x::{;']));
    expect(names(result.symbols)).toContain('ok');
    expect(result.calls).toContainEqual({ caller: 'ok', callee: 'a', line: 1 });
  });

  it('handles an empty file', async () => {
    const result = await extract('');
    expect(result).toMatchObject({ symbols: [], imports: [], calls: [], heritage: [], requests: [] });
  });
});
