import { describe, expect, it } from 'vitest';
import { extractSource } from '../src/scan/extract.js';
import type { ExtractedSymbol } from '../src/scan/types.js';

const extract = (source: string) => extractSource(source, 'python');

const py = (lines: string[]): string => lines.join('\n') + '\n';

describe('extractPython symbols', () => {
  it('reports module functions, classes and methods, skipping dunders and nested functions', async () => {
    const { symbols } = await extract(
      py([
        'def login(user):',
        '    def helper():',
        '        pass',
        '    return helper()',
        '',
        'async def fetch():',
        '    pass',
        '',
        'class Session:',
        '    def __init__(self):',
        '        self.x = 1',
        '    def __repr__(self):',
        '        return ""',
        '    def refresh(self):',
        '        pass',
        '    async def close(self):',
        '        pass',
      ]),
    );
    expect(symbols).toEqual([
      { name: 'login', kind: 'function', range: { start: 1, end: 4 }, exported: true },
      { name: 'fetch', kind: 'function', range: { start: 6, end: 7 }, exported: true },
      { name: 'Session', kind: 'class', range: { start: 9, end: 17 }, exported: true },
      { name: 'Session.refresh', kind: 'method', range: { start: 14, end: 15 }, exported: true },
      { name: 'Session.close', kind: 'method', range: { start: 16, end: 17 }, exported: true },
    ]);
  });

  it('qualifies nested classes and their methods', async () => {
    const { symbols } = await extract(
      py(['class Outer:', '    class Inner:', '        def m(self):', '            pass', '    def n(self):', '        pass']),
    );
    expect(symbols.map((s) => [s.name, s.kind])).toEqual([
      ['Outer', 'class'],
      ['Outer.Inner', 'class'],
      ['Outer.Inner.m', 'method'],
      ['Outer.n', 'method'],
    ]);
  });

  it('unwraps decorators, includes them in the range and detects routes', async () => {
    const { symbols } = await extract(
      py([
        '@app.route("/")',
        'def index():',
        '    pass',
        '',
        '@router.post("/items")',
        'async def create():',
        '    pass',
        '',
        '@functools.lru_cache()',
        '@staticmethod',
        'def cached():',
        '    pass',
        '',
        '@get',
        'def bare():',
        '    pass',
        '',
        '@dataclass',
        'class Point:',
        '    @bp.delete("/p")',
        '    def remove(self):',
        '        pass',
        '    @property',
        '    def x(self):',
        '        pass',
      ]),
    );
    expect(symbols.map((s) => [s.name, s.kind, s.range.start, s.range.end])).toEqual([
      ['index', 'route', 1, 3],
      ['create', 'route', 5, 7],
      ['cached', 'function', 9, 12],
      ['bare', 'function', 14, 16],
      ['Point', 'class', 18, 25],
      ['Point.remove', 'route', 20, 22],
      ['Point.x', 'method', 23, 25],
    ]);
  });

  it('recognises every route verb', async () => {
    const verbs = ['route', 'get', 'post', 'put', 'patch', 'delete'];
    const source = verbs.map((v) => `@app.${v}("/")\ndef h_${v}():\n    pass\n`).join('');
    const { symbols } = await extract(source);
    expect(symbols.every((s) => s.kind === 'route')).toBe(true);
    expect(symbols).toHaveLength(verbs.length);
  });

  it('treats `.command` decorators (Typer, Click) as routes, but not a bare `@command`', async () => {
    const { symbols, calls } = await extract(
      py([
        '@app.command()',
        'def scan(path):',
        '    run_scan(path)',
        '',
        '@cli.command',
        'def serve():',
        '    pass',
        '',
        '@group.command("sync")',
        '@click.option("--force")',
        'def sync_cmd(force):',
        '    pass',
        '',
        '@command',
        'def plain():',
        '    pass',
      ]),
    );
    expect(symbols.map((s) => [s.name, s.kind])).toEqual([
      ['scan', 'route'],
      ['serve', 'route'],
      ['sync_cmd', 'route'],
      ['plain', 'function'],
    ]);
    expect(calls).toEqual([{ caller: 'scan', callee: 'run_scan', line: 3 }]);
  });

  it('reports Protocol and ABC subclasses as interfaces', async () => {
    const { symbols } = await extract(
      py([
        'class A(Protocol): ...',
        'class B(typing.Protocol): ...',
        'class C(ABC): ...',
        'class D(abc.ABC): ...',
        'class E(Protocol[T]): ...',
        'class F(Base): ...',
      ]),
    );
    expect(symbols.map((s) => [s.name, s.kind])).toEqual([
      ['A', 'interface'],
      ['B', 'interface'],
      ['C', 'interface'],
      ['D', 'interface'],
      ['E', 'interface'],
      ['F', 'class'],
    ]);
  });

  it('reports only UPPER_CASE module-level assignments as variables', async () => {
    const { symbols } = await extract(
      py([
        'MAX_RETRIES = 3',
        'TIMEOUT: float = 1.5',
        '_SECRET = "x"',
        'logger = get_logger()',
        'a, B = 1, 2',
        'class K:',
        '    LIMIT = 10',
        'def f():',
        '    LOCAL = 1',
      ]),
    );
    expect(symbols.map((s) => [s.name, s.kind, s.exported])).toEqual([
      ['MAX_RETRIES', 'variable', true],
      ['TIMEOUT', 'variable', true],
      ['_SECRET', 'variable', false],
      ['K', 'class', true],
      ['f', 'function', true],
    ]);
  });

  it('marks _private names as not exported', async () => {
    const { symbols } = await extract(
      py([
        'def _helper(): pass',
        'def public(): pass',
        'class _Hidden:',
        '    def visible(self): pass',
        'class Shown:',
        '    def _internal(self): pass',
        '    def api(self): pass',
      ]),
    );
    expect(Object.fromEntries(symbols.map((s) => [s.name, s.exported]))).toEqual({
      _helper: false,
      public: true,
      _Hidden: false,
      '_Hidden.visible': false,
      Shown: true,
      'Shown._internal': false,
      'Shown.api': true,
    });
  });

  it('restricts exports to __all__ when present', async () => {
    const { symbols } = await extract(
      py([
        '__all__ = ["listed", \'Model\']',
        'def listed(): pass',
        'def unlisted(): pass',
        'class Model:',
        '    def save(self): pass',
        'class Other:',
        '    def save(self): pass',
        'MAX = 1',
      ]),
    );
    expect(Object.fromEntries(symbols.map((s) => [s.name, s.exported]))).toEqual({
      listed: true,
      unlisted: false,
      Model: true,
      'Model.save': true,
      Other: false,
      'Other.save': false,
      MAX: false,
    });
  });

  it('keeps the first occurrence of a repeated name', async () => {
    const { symbols } = await extract(
      py(['try:', '    def load(): return 1', 'except ImportError:', '    def load(): return 2', 'if X:', '    def extra(): pass']),
    );
    expect(symbols.map((s) => [s.name, s.range.start])).toEqual([
      ['load', 2],
      ['extra', 6],
    ]);
  });
});

describe('extractPython imports', () => {
  it('handles plain imports', async () => {
    const { imports } = await extract(py(['import os', 'import os.path', 'import numpy as np', 'import a, b as c']));
    expect(imports).toEqual([
      { specifier: 'os', bindings: [{ local: 'os', imported: '*' }], line: 1 },
      { specifier: 'os.path', bindings: [], line: 2 },
      { specifier: 'numpy', bindings: [{ local: 'np', imported: '*' }], line: 3 },
      { specifier: 'a', bindings: [{ local: 'a', imported: '*' }], line: 4 },
      { specifier: 'b', bindings: [{ local: 'c', imported: '*' }], line: 4 },
    ]);
  });

  it('handles from-imports, relative imports and wildcards', async () => {
    const { imports } = await extract(
      py([
        'from x.y import a, b as c',
        'from .models import User',
        'from .. import utils',
        'from . import x',
        'from ..core.db import (',
        '    Session,',
        ')',
        'from x import *',
      ]),
    );
    expect(imports).toEqual([
      {
        specifier: 'x.y',
        bindings: [
          { local: 'a', imported: 'a' },
          { local: 'c', imported: 'b' },
        ],
        line: 1,
      },
      { specifier: '.models', bindings: [{ local: 'User', imported: 'User' }], line: 2 },
      { specifier: '..', bindings: [{ local: 'utils', imported: 'utils' }], line: 3 },
      { specifier: '.', bindings: [{ local: 'x', imported: 'x' }], line: 4 },
      { specifier: '..core.db', bindings: [{ local: 'Session', imported: 'Session' }], line: 5 },
      { specifier: 'x', bindings: [{ local: '*', imported: '*' }], line: 8 },
    ]);
  });

  it('includes nested imports and marks TYPE_CHECKING ones as type-only', async () => {
    const { imports } = await extract(
      py([
        'from typing import TYPE_CHECKING',
        'if TYPE_CHECKING:',
        '    from .models import User',
        '    import typing_extensions',
        'else:',
        '    import runtime_dep',
        'if typing.TYPE_CHECKING:',
        '    import other',
        'def f():',
        '    import json',
      ]),
    );
    expect(imports.map((i) => [i.specifier, i.line, i.typeOnly ?? false])).toEqual([
      ['typing', 1, false],
      ['.models', 3, true],
      ['typing_extensions', 4, true],
      ['runtime_dep', 6, false],
      ['other', 8, true],
      ['json', 10, false],
    ]);
    expect(imports.some((i) => 'reexport' in i)).toBe(false);
    expect('typeOnly' in imports[0]!).toBe(false);
  });
});

describe('extractPython calls', () => {
  it('reports plain, member and constructor calls with their receivers', async () => {
    const { calls } = await extract(
      py([
        'class Repo:',
        '    def save(self):',
        '        foo()',
        '        utils.parse(x)',
        '        self.flush()',
        '        user = User()',
        '    @classmethod',
        '    def make(cls):',
        '        return cls.create()',
      ]),
    );
    expect(calls).toEqual([
      { caller: 'Repo.save', callee: 'foo', line: 3 },
      { caller: 'Repo.save', callee: 'parse', object: 'utils', line: 4 },
      { caller: 'Repo.save', callee: 'flush', object: 'self', line: 5 },
      { caller: 'Repo.save', callee: 'User', line: 6 },
      { caller: 'Repo.make', callee: 'create', object: 'cls', line: 9 },
    ]);
  });

  it('skips complex receivers, super(), module-level calls, decorators and defaults', async () => {
    const { calls } = await extract(
      py([
        'setup()',
        'X = compute()',
        '@register(make_key())',
        'def f(a=default()):',
        '    a.b.c()',
        '    g().h()',
        '    items[0]()',
        '    super().m()',
        '    super()',
        '    ok()',
      ]),
    );
    // `g().h()` skips `.h` but the inner `g()` is a real call.
    expect(calls).toEqual([
      { caller: 'f', callee: 'g', line: 6 },
      { caller: 'f', callee: 'ok', line: 10 },
    ]);
  });

  it('attributes calls in nested functions, lambdas and dunders to the enclosing symbol', async () => {
    const { calls } = await extract(
      py([
        'def outer():',
        '    def inner():',
        '        deep()',
        '    key = lambda v: norm(v)',
        'class Svc:',
        '    def __init__(self):',
        '        self.connect()',
        '    def run(self):',
        '        pass',
      ]),
    );
    expect(calls).toEqual([
      { caller: 'outer', callee: 'deep', line: 3 },
      { caller: 'outer', callee: 'norm', line: 4 },
      { caller: 'Svc', callee: 'connect', object: 'self', line: 7 },
    ]);
  });

  it('deduplicates identical calls, keeping the first line', async () => {
    const { calls } = await extract(
      py(['def f():', '    log()', '    log()', '    obj.log()', '    obj.log()', 'def g():', '    log()']),
    );
    expect(calls).toEqual([
      { caller: 'f', callee: 'log', line: 2 },
      { caller: 'f', callee: 'log', object: 'obj', line: 4 },
      { caller: 'g', callee: 'log', line: 7 },
    ]);
  });
});

describe('extractPython heritage', () => {
  it('reports bases as written, dropping subscripts and keyword arguments', async () => {
    const { heritage } = await extract(
      py(['class A(B, mod.C, Generic[T], metaclass=M):', '    pass', 'class Outer:', '    class Inner(Base): pass']),
    );
    expect(heritage).toEqual([
      { symbol: 'A', relation: 'extends', target: 'B' },
      { symbol: 'A', relation: 'extends', target: 'mod.C' },
      { symbol: 'A', relation: 'extends', target: 'Generic' },
      { symbol: 'Outer.Inner', relation: 'extends', target: 'Base' },
    ]);
  });
});

describe('extractPython robustness', () => {
  it('returns the valid parts of a file with syntax errors', async () => {
    const result = await extract(
      py([
        'import os',
        '',
        'def good():',
        '    helper()',
        '',
        'def broken(:',
        '    pass',
        '',
        'class Fine:',
        '    def ok(self):',
        '        pass',
      ]),
    );
    const names = result.symbols.map((s) => s.name);
    expect(names).toContain('good');
    expect(names).toContain('Fine');
    expect(names).toContain('Fine.ok');
    expect(result.imports).toEqual([{ specifier: 'os', bindings: [{ local: 'os', imported: '*' }], line: 1 }]);
    expect(result.calls).toContainEqual({ caller: 'good', callee: 'helper', line: 4 });
  });

  it('handles an empty file', async () => {
    expect(await extract('')).toEqual({ symbols: [], imports: [], calls: [], heritage: [], requests: [] });
  });
});

describe('extractPython HTTP endpoints', () => {
  const endpoints = (symbols: ExtractedSymbol[]): [string, string, string][] =>
    symbols.flatMap((s): [string, string, string][] => (s.http ? [[s.name, s.http.method, s.http.path]] : []));

  it('reads Flask routes, taking the first entry of `methods`', async () => {
    const { symbols } = await extract(
      py([
        '@app.route("/items/<int:id>", methods=["put", "PATCH"])',
        'def update(id):',
        '    pass',
        '@app.route("/")',
        'def index():',
        '    pass',
        '@bp.get("/x")',
        'def x():',
        '    pass',
        '@app.command()',
        'def cli():',
        '    pass',
      ]),
    );
    expect(endpoints(symbols)).toEqual([
      ['update', 'PUT', '/items/<int:id>'],
      ['index', 'GET', '/'],
      ['x', 'GET', '/x'],
    ]);
    const cli = symbols.find((s) => s.name === 'cli');
    expect(cli?.kind).toBe('route');
    expect(cli).not.toHaveProperty('http');
  });

  it('reads FastAPI routes, applying an APIRouter or Blueprint prefix', async () => {
    const { symbols } = await extract(
      py([
        'router = APIRouter(prefix="/api/items", tags=["items"])',
        'bp = flask.Blueprint("b", __name__, url_prefix="/b")',
        '@router.get("/{item_id}")',
        'async def read(item_id: int):',
        '    pass',
        '@router.post("")',
        'async def create():',
        '    pass',
        '@bp.delete("/z")',
        'def z():',
        '    pass',
        '@app.get(path="/plain")',
        'def plain():',
        '    pass',
      ]),
    );
    expect(endpoints(symbols)).toEqual([
      ['read', 'GET', '/api/items/{item_id}'],
      ['create', 'POST', '/api/items'],
      ['z', 'DELETE', '/b/z'],
      ['plain', 'GET', '/plain'],
    ]);
  });
});

describe('extractPython outgoing requests', () => {
  it('reports requests/httpx calls, f-strings and concatenations, skipping module level', async () => {
    const { requests } = await extract(
      py([
        'def sync(id):',
        '    requests.get(f"{BASE}/items/{id}", timeout=5)',
        '    requests.request("post", "/items")',
        '    httpx.delete("/items/" + str(id))',
        '    requests.put(url="https://x.io/a")',
        '    requests.get(f"{BASE}/items/{id}")',
        '    requests.get(url)',
        'requests.get("/top-level")',
      ]),
    );
    expect(requests).toEqual([
      { caller: 'sync', method: 'GET', url: '{}/items/{}', line: 2 },
      { caller: 'sync', method: 'POST', url: '/items', line: 3 },
      { caller: 'sync', method: 'DELETE', url: '/items/{}', line: 4 },
      { caller: 'sync', method: 'PUT', url: 'https://x.io/a', line: 5 },
    ]);
  });

  it('reports session/client/http receivers only with URL-like arguments', async () => {
    const { requests } = await extract(
      py([
        'class Api:',
        '    def load(self, session, cache):',
        '        session.get("/a")',
        '        self.client.post(f"{self.base}/b")',
        '        async_http.patch("http://h/c")',
        '        session.get("key")',
        '        cache.get("/d")',
        '        config.get("/e")',
      ]),
    );
    expect(requests.map((r) => [r.caller, r.method, r.url])).toEqual([
      ['Api.load', 'GET', '/a'],
      ['Api.load', 'POST', '{}/b'],
      ['Api.load', 'PATCH', 'http://h/c'],
    ]);
  });
});

describe('extractPython FastAPI dependencies', () => {
  const pairs = async (lines: string[]) =>
    (await extract(py(lines))).calls.filter((c) => !c.alias).map((c) => `${c.caller} > ${c.object ? `${c.object}.` : ''}${c.callee}`);

  it('links a signature to what Depends and Security inject', async () => {
    expect(
      await pairs([
        'def a(db: Session = Depends(get_db)): ...',
        'def b(db: Annotated[Session, Depends(get_db)]): ...',
        'def c(user=Security(auth.current_user, scopes=["me"])): ...',
        'def d(_=fastapi.Depends(RoleChecker("admin"))): ...',
        'def e(page: Pagination = Depends()): ...',
        'def f(page: Annotated[Pagination, Depends()]): ...',
        'def g(x=Depends(dependency=get_x, use_cache=False)): ...',
        'def h(x: int = Query(default=1), y=other(get_db)): ...',
        'class Service:',
        '    def __init__(self, db: Session = Depends(get_db)): ...',
      ]),
    ).toEqual([
      'a > get_db',
      'b > get_db',
      'c > auth.current_user',
      'd > RoleChecker',
      'e > Pagination',
      'f > Pagination',
      'g > get_x',
      'Service > get_db',
    ]);
  });

  it('links routes to the dependencies of their decorator and router', async () => {
    expect(
      await pairs([
        'router = APIRouter(prefix="/a", dependencies=[Depends(check_key)])',
        '@router.get("/", dependencies=[Depends(superuser)])',
        'def read(): ...',
        '@other.get("/")',
        'def free(): ...',
      ]),
    ).toEqual(['read > check_key', 'read > superuser']);
  });

  it('reports aliases that carry a dependency, and only those', async () => {
    const { symbols, calls } = await extract(
      py([
        'SessionDep = Annotated[Session, Depends(get_db)]',
        'type UserDep = Annotated[User, Depends(get_user)]',
        'Name = Annotated[str, Field(max_length=3)]',
        'Ids = list[int]',
        'def read(db: SessionDep, user: deps.UserDep | None): ...',
      ]),
    );
    expect(symbols.map((s) => [s.name, s.injects])).toEqual([
      ['SessionDep', true],
      ['UserDep', true],
      ['read', undefined],
    ]);
    expect(calls).toEqual([
      { caller: 'SessionDep', callee: 'get_db', line: 1 },
      { caller: 'UserDep', callee: 'get_user', line: 2 },
      { caller: 'read', callee: 'SessionDep', alias: true, line: 5 },
      { caller: 'read', callee: 'UserDep', object: 'deps', alias: true, line: 5 },
    ]);
  });
});
