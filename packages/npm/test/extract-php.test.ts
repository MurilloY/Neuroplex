import { describe, expect, it } from 'vitest';
import { extractSource } from '../src/scan/extract.js';

const extract = (source: string) => extractSource(source, 'php');

const php = (lines: string[]): string => ['<?php', ...lines].join('\n') + '\n';

const routesOf = async (source: string) =>
  (await extract(source)).symbols.filter((s) => s.kind === 'route').map((s) => [s.name, s.http]);

const callsOf = async (source: string) =>
  (await extract(source)).calls.map((c) => [c.caller, c.callee, c.object, c.objectType]);

describe('extractPhp symbols', () => {
  it('reports classes, traits, interfaces, enums, functions and methods with export rules', async () => {
    const { symbols } = await extract(
      php([
        'namespace App\\Services;',
        'final class Session extends Base {',
        '    public function __construct() { }',
        '    public function __toString(): string { return ""; }',
        '    public function refresh() { }',
        '    function implicit() { }',
        '    protected function shared() { }',
        '    private static function hidden() { function nested() {} }',
        '}',
        'trait Loggable { public function log() { } }',
        'interface Repo { public function save(); }',
        'enum Color: string { case Red = "r"; public function label() { } }',
        'abstract class Lazy { }',
        'function helper() { }',
      ]),
    );
    expect(symbols.map((s) => [s.name, s.kind, s.exported])).toEqual([
      ['Session', 'class', true],
      ['Session.refresh', 'method', true],
      ['Session.implicit', 'method', true],
      ['Session.shared', 'method', false],
      ['Session.hidden', 'method', false],
      ['Loggable', 'class', true],
      ['Loggable.log', 'method', true],
      ['Repo', 'interface', true],
      ['Repo.save', 'method', true],
      ['Color', 'type', true],
      ['Color.label', 'method', true],
      ['Lazy', 'class', true],
      ['helper', 'function', true],
    ]);
    expect(symbols.find((s) => s.name === 'Session')?.range).toEqual({ start: 3, end: 10 });
  });

  it('reports public class constants, top-level const and define with their values', async () => {
    const { symbols } = await extract(
      php([
        'define("APP_NAME", "neuro");',
        'const VERSION = 3;',
        'class Perm {',
        "    const READ = 'perm.read';",
        "    public const WRITE = 'perm.write', ADMIN = 'perm.admin';",
        '    private const SECRET = 1;',
        '    protected const INNER = 2;',
        '    const LIST = [1, 2];',
        '    public function f() { define("LATE", 1); }',
        '}',
      ]),
    );
    expect(symbols.filter((s) => s.kind === 'variable').map((s) => [s.name, s.doc])).toEqual([
      ['APP_NAME', '= "neuro"'],
      ['VERSION', '= 3'],
      ['Perm.READ', "= 'perm.read'"],
      ['Perm.WRITE', "= 'perm.write'"],
      ['Perm.ADMIN', "= 'perm.admin'"],
      ['Perm.LIST', undefined],
    ]);
  });

  it('attaches doc comments', async () => {
    const { symbols } = await extract(
      php(['/** Handles sessions. */', 'class Session {', '    /** Renews the token. */', '    public function refresh() {}', '}']),
    );
    expect(symbols.map((s) => s.doc)).toEqual(['Handles sessions.', 'Renews the token.']);
  });
});

describe('extractPhp imports', () => {
  it('reads use forms, aliases, groups and require/include', async () => {
    const { imports } = await extract(
      php([
        'namespace App\\Http;',
        'use App\\Models\\User;',
        'use \\App\\Models\\Post as Article;',
        'use App\\Models\\{Tag, Comment as Note};',
        'use function App\\Support\\format_money;',
        'use const App\\Support\\LIMIT;',
        "require_once 'bootstrap.php';",
        "include __DIR__ . '/helpers.php';",
        'require $dynamic;',
      ]),
    );
    expect(imports.map((i) => [i.specifier, i.bindings.map((b) => `${b.local}:${b.imported}`)])).toEqual([
      ['App\\Models\\User', ['User:User']],
      ['App\\Models\\Post', ['Article:Post']],
      ['App\\Models\\Tag', ['Tag:Tag']],
      ['App\\Models\\Comment', ['Note:Comment']],
      ['App\\Support\\format_money', ['format_money:format_money']],
      ['App\\Support\\LIMIT', ['LIMIT:LIMIT']],
      ['bootstrap.php', []],
      ['./helpers.php', []],
    ]);
  });

  it('does not treat trait use inside a class as an import', async () => {
    const { imports } = await extract(php(['class A { use HasFactory; }']));
    expect(imports).toEqual([]);
  });
});

describe('extractPhp calls', () => {
  it('reports call shapes with receivers and declared types', async () => {
    const calls = await callsOf(
      php([
        'use App\\Repositories\\UserRepository;',
        'class UserService extends BaseService {',
        '    private \\App\\Mail\\Mailer $mailer;',
        '    /** @var Cache */',
        '    protected $cache;',
        '    public function __construct(private ?UserRepository $repo, Logger $logger) {',
        '        $logger->info("x");',
        '        parent::__construct();',
        '    }',
        '    public function register(Request $request, int $n) {',
        '        $user = new \\App\\Models\\User();',
        '        $user->save();',
        '        $this->repo->find($request->id);',
        '        $this->repo?->store($user);',
        '        $this->mailer->send();',
        '        $this->cache->forget();',
        '        $request->validate();',
        '        $this->notify();',
        '        static::boot();',
        '        self::boot();',
        '        parent::register();',
        '        Str::slug("x");',
        '        \\App\\Support\\format_money(1);',
        '        format_money(2);',
        '        $a->b->c();',
        '        $fn = fn ($x) => strtoupper($x);',
        '        array_map(function (Item $item) { return $item->total(); }, []);',
        '        /** @var Order $order */',
        '        $order->ship();',
        '    }',
        '}',
      ]),
    );
    expect(calls).toEqual([
      ['UserService', 'info', 'logger', 'Logger'],
      ['UserService.register', 'User', undefined, undefined],
      ['UserService.register', 'save', 'user', 'User'],
      ['UserService.register', 'find', 'repo', 'UserRepository'],
      ['UserService.register', 'store', 'repo', 'UserRepository'],
      ['UserService.register', 'send', 'mailer', 'Mailer'],
      ['UserService.register', 'forget', 'cache', 'Cache'],
      ['UserService.register', 'validate', 'request', 'Request'],
      ['UserService.register', 'notify', 'this', undefined],
      ['UserService.register', 'boot', 'self', 'UserService'],
      ['UserService.register', 'register', 'parent', 'BaseService'],
      ['UserService.register', 'slug', 'Str', undefined],
      ['UserService.register', 'format_money', undefined, undefined],
      ['UserService.register', 'strtoupper', undefined, undefined],
      ['UserService.register', 'array_map', undefined, undefined],
      ['UserService.register', 'total', 'item', 'Item'],
      ['UserService.register', 'ship', 'order', 'Order'],
    ]);
  });

  it('keeps $this->x (property) and $x (local) types apart', async () => {
    const calls = await callsOf(
      php([
        'class A {',
        '    private Repo $repo;',
        '    public function f() { $repo = new Other(); $repo->go(); $this->repo->go(); }',
        '}',
      ]),
    );
    expect(calls).toEqual([
      ['A.f', 'Other', undefined, undefined],
      ['A.f', 'go', 'repo', 'Other'],
    ]);
  });

  it('skips top-level calls and keeps anonymous class calls with the enclosing symbol', async () => {
    const calls = await callsOf(
      php(['boot();', 'function make() {', '    return new class extends Base { public function run() { work(); } };', '}']),
    );
    expect(calls).toEqual([['make', 'work', undefined, undefined]]);
  });
});

describe('extractPhp heritage', () => {
  it('reports extends, implements, traits and interface extension', async () => {
    const { heritage } = await extract(
      php([
        'class User extends \\Illuminate\\Database\\Eloquent\\Model implements Authenticatable, \\JsonSerializable {',
        '    use HasFactory, Notifiable;',
        '}',
        'interface Repo extends Reader, Writer { }',
        'trait Audited { use Timestamps; }',
        'enum Suit: string implements HasLabel { }',
      ]),
    );
    expect(heritage.map((h) => [h.symbol, h.relation, h.target])).toEqual([
      ['User', 'extends', 'Model'],
      ['User', 'implements', 'Authenticatable'],
      ['User', 'implements', 'JsonSerializable'],
      ['User', 'extends', 'HasFactory'],
      ['User', 'extends', 'Notifiable'],
      ['Repo', 'extends', 'Reader'],
      ['Repo', 'extends', 'Writer'],
      ['Audited', 'extends', 'Timestamps'],
      ['Suit', 'implements', 'HasLabel'],
    ]);
  });
});

describe('extractPhp Laravel routes', () => {
  const routes = php([
    'use App\\Http\\Controllers\\UserController;',
    "Route::get('/users/{id}', [UserController::class, 'show'])->name('users.show');",
    "Route::post('/users', 'App\\Http\\Controllers\\UserController@store');",
    "Route::put('/users/{id}', [\\App\\Http\\Controllers\\UserController::class, 'update']);",
    "Route::delete('/users/{id}', [UserController::class, 'destroy']);",
    "Route::any('/ping', fn () => pong());",
    "Route::match(['put', 'patch'], '/profile', function () {",
    '    $svc = new ProfileService();',
    '    return $svc->update();',
    '});',
    "Route::get('/users/{id}', [UserController::class, 'other']);",
    "Route::patch('/invoke', InvokeController::class);",
    "Route::prefix('api')->middleware('auth')->group(function () {",
    "    Route::prefix('v1')->group(function () {",
    "        Route::get('/orders', [OrderController::class, 'index']);",
    '    });',
    "    Route::get('status', [StatusController::class, 'show']);",
    '});',
    "Route::group(['prefix' => 'admin'], function () {",
    "    Route::get('/', [AdminController::class, 'home']);",
    '});',
    "Route::get('/after', [X::class, 'y']);",
  ]);

  it('synthesizes route symbols with prefixes and duplicates', async () => {
    expect(await routesOf(routes)).toEqual([
      ['GET /users/{id}', { method: 'GET', path: '/users/{id}' }],
      ['POST /users', { method: 'POST', path: '/users' }],
      ['PUT /users/{id}', { method: 'PUT', path: '/users/{id}' }],
      ['DELETE /users/{id}', { method: 'DELETE', path: '/users/{id}' }],
      ['ANY /ping', { method: 'ANY', path: '/ping' }],
      ['PUT /profile', { method: 'PUT', path: '/profile' }],
      ['GET /users/{id} (2)', { method: 'GET', path: '/users/{id}' }],
      ['PATCH /invoke', { method: 'PATCH', path: '/invoke' }],
      ['GET /api/v1/orders', { method: 'GET', path: '/api/v1/orders' }],
      ['GET /api/status', { method: 'GET', path: '/api/status' }],
      ['GET /admin', { method: 'GET', path: '/admin' }],
      ['GET /after', { method: 'GET', path: '/after' }],
    ]);
    const { symbols } = await extract(routes);
    expect(symbols.every((s) => !s.exported)).toBe(true);
    expect(symbols.find((s) => s.name === 'PUT /profile')?.range).toEqual({ start: 8, end: 11 });
  });

  it('links routes to controller methods and closure calls', async () => {
    expect(await callsOf(routes)).toEqual([
      ['GET /users/{id}', 'show', 'UserController', undefined],
      ['POST /users', 'store', 'UserController', undefined],
      ['PUT /users/{id}', 'update', 'UserController', undefined],
      ['DELETE /users/{id}', 'destroy', 'UserController', undefined],
      ['ANY /ping', 'pong', undefined, undefined],
      ['PUT /profile', 'ProfileService', undefined, undefined],
      ['PUT /profile', 'update', 'svc', 'ProfileService'],
      ['GET /users/{id} (2)', 'other', 'UserController', undefined],
      ['PATCH /invoke', 'InvokeController', undefined, undefined],
      ['GET /api/v1/orders', 'index', 'OrderController', undefined],
      ['GET /api/status', 'show', 'StatusController', undefined],
      ['GET /admin', 'home', 'AdminController', undefined],
      ['GET /after', 'y', 'X', undefined],
    ]);
  });

  it('expands resource routes', async () => {
    const source = php(["Route::resource('photos', PhotoController::class);", "Route::apiResource('categories', CategoryController::class);"]);
    expect((await routesOf(source)).map(([name]) => name)).toEqual([
      'GET /photos',
      'GET /photos/create',
      'POST /photos',
      'GET /photos/{photo}',
      'GET /photos/{photo}/edit',
      'PUT /photos/{photo}',
      'DELETE /photos/{photo}',
      'GET /categories',
      'POST /categories',
      'GET /categories/{category}',
      'PUT /categories/{category}',
      'DELETE /categories/{category}',
    ]);
    const calls = await callsOf(source);
    expect(calls[3]).toEqual(['GET /photos/{photo}', 'show', 'PhotoController', undefined]);
    expect(calls).toHaveLength(12);
  });
});

describe('extractPhp Symfony routes', () => {
  it('reads #[Route] attributes with the class prefix and docblock annotations', async () => {
    const source = php([
      'use Symfony\\Component\\Routing\\Attribute\\Route;',
      "#[Route('/api')]",
      'class BlogController extends AbstractController {',
      "    #[Route('/blog/{slug}', name: 'blog_show', methods: ['GET', 'HEAD'])]",
      '    public function show(string $slug) { return $this->render(); }',
      "    #[\\Symfony\\Component\\Routing\\Attribute\\Route(path: '/blog', methods: 'POST')]",
      '    public function create() { }',
      "    #[Route('/any')]",
      '    public function any() { }',
      '    /**',
      '     * @Route("/legacy/{id}", methods={"DELETE"})',
      '     */',
      '    public function legacy() { }',
      '    public function plain() { }',
      '}',
    ]);
    const { symbols } = await extract(source);
    expect(symbols.map((s) => [s.name, s.kind, s.http])).toEqual([
      ['BlogController', 'class', undefined],
      ['BlogController.show', 'route', { method: 'GET', path: '/api/blog/{slug}' }],
      ['BlogController.create', 'route', { method: 'POST', path: '/api/blog' }],
      ['BlogController.any', 'route', { method: 'ANY', path: '/api/any' }],
      ['BlogController.legacy', 'route', { method: 'DELETE', path: '/api/legacy/{id}' }],
      ['BlogController.plain', 'method', undefined],
    ]);
    expect(symbols[1]?.range).toEqual({ start: 5, end: 6 });
    expect(symbols[1]?.exported).toBe(true);
  });
});

describe('extractPhp requests', () => {
  it('reports Laravel Http and Guzzle requests with interpolated URLs', async () => {
    const { requests } = await extract(
      php([
        'use GuzzleHttp\\Client;',
        'class Api {',
        '    public function __construct(private Client $guzzle) { }',
        '    public function run($id, $user) {',
        "        Http::get('/api/users');",
        '        Http::withToken($t)->post("/api/users/{$id}/roles");',
        '        Http::acceptJson()->delete("/api/users/$id");',
        "        Http::send('PATCH', '/api/patch');",
        "        $client = new Client(['base_uri' => 'x']);",
        "        $client->get('/a/' . $id . '/b');",
        "        $client->request('POST', \"/items/{$user->id}\");",
        "        $this->guzzle->putAsync('/async');",
        "        $this->http->get('https://example.com/health');",
        "        $cache->get('key');",
        "        file_get_contents('https://example.com/feed');",
        "        file_get_contents('local.txt');",
        '        Http::get($url);',
        '    }',
        '}',
      ]),
    );
    expect(requests.map((r) => [r.caller, r.method, r.url])).toEqual([
      ['Api.run', 'GET', '/api/users'],
      ['Api.run', 'POST', '/api/users/{}/roles'],
      ['Api.run', 'DELETE', '/api/users/{}'],
      ['Api.run', 'PATCH', '/api/patch'],
      ['Api.run', 'GET', '/a/{}/b'],
      ['Api.run', 'POST', '/items/{}'],
      ['Api.run', 'PUT', '/async'],
      ['Api.run', 'GET', 'https://example.com/health'],
      ['Api.run', 'GET', 'https://example.com/feed'],
    ]);
    expect(requests[0]?.line).toBe(6);
  });
});

describe('extractPhp robustness', () => {
  it('reads PHP blocks in files mixed with HTML', async () => {
    const source = [
      '<html><body>',
      '<?php function header_title() { return strtoupper("x"); } ?>',
      '<h1><?= header_title() ?></h1>',
      '<?php class View { public function render() { helper(); } } ?>',
      '</body></html>',
    ].join('\n');
    const { symbols, calls } = await extract(source);
    expect(symbols.map((s) => s.name)).toEqual(['header_title', 'View', 'View.render']);
    expect(calls.map((c) => [c.caller, c.callee])).toEqual([
      ['header_title', 'strtoupper'],
      ['View.render', 'helper'],
    ]);
  });

  it('survives syntax errors', async () => {
    const source = php([
      'class Ok { public function fine() { go(); } }',
      'function broken( { $x->',
      'class { extends',
      'function after() { done(); }',
    ]);
    const result = await extract(source);
    expect(result.symbols.map((s) => s.name)).toEqual(expect.arrayContaining(['Ok', 'Ok.fine', 'after']));
    expect(result.calls.map((c) => c.callee)).toContain('go');
  });

  it('handles empty and non-PHP input', async () => {
    expect((await extract('')).symbols).toEqual([]);
    expect((await extract('just text, no php')).symbols).toEqual([]);
    expect((await extract('<?php')).calls).toEqual([]);
  });
});
