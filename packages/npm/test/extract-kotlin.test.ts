import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { extractSource } from '../src/scan/extract.js';

const extract = (source: string) => extractSource(source, 'kotlin');

const routesOf = async (source: string) =>
  (await extract(source)).symbols.filter((s) => s.kind === 'route').map((s) => [s.name, s.http]);

const callsOf = async (source: string) =>
  (await extract(source)).calls.map((c) => [c.caller, c.callee, c.object, c.objectType]);

const requestsOf = async (source: string) =>
  (await extract(source)).requests.map((r) => [r.caller, r.method, r.url]);

describe('the Kotlin grammar', () => {
  it('is the file published by the grammar project (@tree-sitter-grammars/tree-sitter-kotlin 1.1.0)', () => {
    const path = createRequire(import.meta.url).resolve('@binclusive/tree-sitter-kotlin-wasm/tree-sitter-kotlin.wasm');
    expect(createHash('sha256').update(readFileSync(path)).digest('hex')).toBe(
      '7009d69453bc8735e438b2818a633efb21c88f99782769abba60dffedfab73f7',
    );
  });
});

describe('extractKotlin symbols', () => {
  it('reports types, functions and members with their visibility', async () => {
    const { symbols, namespace } = await extract(`package com.acme.app

class Session(private val repo: Repo) {
    fun refresh() {}
    private fun hidden() {}
    internal fun shared() {}
    companion object {
        fun of(): Session = Session(Repo())
    }
    class Inner { fun go() {} }
}
data class Point(val x: Int)
interface Repo { fun save() }
fun interface Handler { fun handle() }
enum class Color {
    RED {
        override fun next() = GREEN
    },
    GREEN;
    open fun next() = RED
}
object Registry { fun add() {} }
annotation class Audited
typealias Callback = (Int) -> Unit
fun top() { fun nested() {} }
fun String.slug(): String = this
private class Secret { fun go() {} }
`);
    expect(namespace).toBe('com.acme.app');
    expect(symbols.map((s) => [s.name, s.kind, s.exported])).toEqual([
      ['Session', 'class', true],
      ['Session.refresh', 'method', true],
      ['Session.hidden', 'method', false],
      ['Session.shared', 'method', true],
      ['Session.of', 'method', true],
      ['Session.Inner', 'class', true],
      ['Session.Inner.go', 'method', true],
      ['Point', 'class', true],
      ['Repo', 'interface', true],
      ['Repo.save', 'method', true],
      ['Handler', 'interface', true],
      ['Handler.handle', 'method', true],
      ['Color', 'type', true],
      ['Color.next', 'method', true],
      ['Registry', 'class', true],
      ['Registry.add', 'method', true],
      ['Audited', 'interface', true],
      ['Callback', 'type', true],
      ['top', 'function', true],
      ['slug', 'function', true],
      ['Secret', 'class', false],
      ['Secret.go', 'method', false],
    ]);
    expect(symbols.find((s) => s.name === 'slug')?.extension).toBe(true);
  });

  it('reads KDoc and reports constants with their value', async () => {
    const { symbols } = await extract(`/** Signs users in. @param id ignored */
class Auth {
    /**
     * Checks a token.
     * @return true when valid
     */
    fun check() = true
    companion object {
        const val ROLE = "admin"
        private const val SECRET = "x"
    }
}
const val LIMIT = 50
val DEFAULT_NAME = "guest"
val computed = compute()
`);
    const doc = (name: string) => symbols.find((s) => s.name === name)?.doc;
    expect(doc('Auth.check')).toBe('Checks a token.');
    expect(doc('Auth.ROLE')).toBe('= "admin"');
    expect(doc('LIMIT')).toBe('= 50');
    expect(doc('DEFAULT_NAME')).toBe('= "guest"');
    expect(symbols.map((s) => s.name)).not.toContain('Auth.SECRET');
    expect(symbols.map((s) => s.name)).not.toContain('computed');
  });

  it('reports imports and heritage', async () => {
    const { imports, heritage } = await extract(`import org.acme.Foo
import org.acme.Bar as Baz
import org.util.*
class A<T>(x: Int) : Base<T>(x), Iface, Lazy by x
interface B : Iface
object C : Iface
`);
    expect(imports).toEqual([
      { specifier: 'org.acme.Foo', bindings: [{ local: 'Foo', imported: 'Foo' }], line: 1 },
      { specifier: 'org.acme.Bar', bindings: [{ local: 'Baz', imported: 'Bar' }], line: 2 },
      { specifier: 'org.util', bindings: [{ local: '*', imported: '*' }], line: 3 },
    ]);
    expect(heritage).toEqual([
      { symbol: 'A', relation: 'extends', target: 'Base' },
      { symbol: 'A', relation: 'implements', target: 'Iface' },
      { symbol: 'A', relation: 'implements', target: 'Lazy' },
      { symbol: 'B', relation: 'extends', target: 'Iface' },
      { symbol: 'C', relation: 'implements', target: 'Iface' },
    ]);
  });
});

describe('extractKotlin calls', () => {
  it('types receivers from constructor properties, parameters and locals', async () => {
    expect(
      await callsOf(`class A(private val users: UserService) {
    val cache = Cache(1)
    fun run(order: Order?, block: () -> Unit) {
        val job = Job()
        val other = compute()
        users.find(1)!!.touch()
        this.cache.clear()
        order?.cancel()
        job.start()
        other.stop()
        helper()
        this.helper()
        super.run()
        Registry.add()
        Mapper().map()
        block()
        a.b.c()
    }
}`),
    ).toEqual([
      ['A', 'Cache', undefined, undefined],
      ['A.run', 'Job', undefined, undefined],
      ['A.run', 'compute', undefined, undefined],
      ['A.run', 'find', 'users', 'UserService'],
      ['A.run', 'clear', 'cache', 'Cache'],
      ['A.run', 'cancel', 'order', 'Order'],
      ['A.run', 'start', 'job', 'Job'],
      ['A.run', 'stop', 'other', ''],
      ['A.run', 'helper', undefined, undefined],
      ['A.run', 'helper', 'this', undefined],
      ['A.run', 'run', 'super', undefined],
      ['A.run', 'add', 'Registry', undefined],
      ['A.run', 'map', 'Mapper', undefined],
      ['A.run', 'Mapper', undefined, undefined],
    ]);
  });

  it('follows lambdas, callable references and object expressions', async () => {
    expect(
      await callsOf(`fun run(items: List<Int>) {
    items.forEach(::print)
    items.map { convert(it) }
    val l = object : Listener { override fun on() { notify() } }
}`),
    ).toEqual([
      ['run', 'forEach', 'items', 'List'],
      ['run', 'print', undefined, undefined],
      ['run', 'map', 'items', 'List'],
      ['run', 'convert', undefined, undefined],
      ['run', 'notify', undefined, undefined],
    ]);
  });
});

describe('extractKotlin routes', () => {
  it('reads Spring and JAX-RS annotations with class prefixes', async () => {
    expect(
      await routesOf(`package com.acme

@RestController
@RequestMapping("/api/orders")
class OrderController(val service: OrderService) {
    @GetMapping("/{id}") fun get(id: Long) = service.find(id)
    @PostMapping fun create() {}
    @GetMapping(value = ["/a", "/b"]) fun first() {}
    @RequestMapping(path = ["/x"], method = [RequestMethod.PUT]) fun put() {}
    fun helper() {}
}
@Path("/pets")
class Pets { @GET @Path("{id}") fun one() {} }
`),
    ).toEqual([
      ['OrderController.get', { method: 'GET', path: '/api/orders/{id}' }],
      ['OrderController.create', { method: 'POST', path: '/api/orders' }],
      ['OrderController.first', { method: 'GET', path: '/api/orders/a' }],
      ['OrderController.put', { method: 'PUT', path: '/api/orders/x' }],
      ['Pets.one', { method: 'GET', path: '/pets/{id}' }],
    ]);
  });

  it('reads nested Ktor route blocks, type-safe resources and handlers', async () => {
    const source = `package com.acme

@Resource("/articles")
class Articles {
    @Resource("{id}")
    class Id(val parent: Articles = Articles(), val id: Long)
}
fun Application.module(service: Service) {
    routing {
        route("/api") {
            authenticate("jwt") {
                get("/users/{id}") { call.respond(service.find(1)) }
            }
            post<NewUser>("/users") { service.create(it) }
            route("/health", HttpMethod.Get) { handle { ping() } }
            get { index() }
            get(path()) { unknown() }
        }
        get<Articles.Id> { show() }
        delete("/old", ::remove)
    }
}`;
    expect(await routesOf(source)).toEqual([
      ['GET /api/users/{id}', { method: 'GET', path: '/api/users/{id}' }],
      ['POST /api/users', { method: 'POST', path: '/api/users' }],
      ['GET /api/health', { method: 'GET', path: '/api/health' }],
      ['GET /api', { method: 'GET', path: '/api' }],
      ['GET /articles/{id}', { method: 'GET', path: '/articles/{id}' }],
      ['DELETE /old', { method: 'DELETE', path: '/old' }],
    ]);
    const calls = await callsOf(source);
    expect(calls).toContainEqual(['GET /api/users/{id}', 'find', 'service', 'Service']);
    expect(calls).toContainEqual(['GET /api/health', 'ping', undefined, undefined]);
    expect(calls).toContainEqual(['GET /articles/{id}', 'show', undefined, undefined]);
    expect(calls).toContainEqual(['DELETE /old', 'remove', undefined, undefined]);
  });

  it('marks routes of `Route` extensions as relative to where they are mounted', async () => {
    const { symbols, mounts } = await extract(`fun Route.userRoutes() { get("/users") { } }
fun Application.module() { routing { route("/api") { userRoutes() } } }`);
    expect(symbols.find((s) => s.kind === 'route')?.http).toEqual({ method: 'GET', path: '/users', mount: 'userRoutes' });
    expect(mounts).toEqual([{ method: 'userRoutes', prefix: '/api' }]);
  });
});

describe('extractKotlin requests', () => {
  it('reads Retrofit, Ktor client, OkHttp and Spring clients', async () => {
    expect(
      await requestsOf(`interface Api {
    @GET("users/{id}") suspend fun user(@Path("id") id: Int): User
    @HTTP(method = "DELETE", path = "users/{id}", hasBody = true) fun remove()
}
class Client(private val client: HttpClient, private val rest: RestTemplate, private val web: WebClient) {
    suspend fun load(id: Int) = client.get("$BASE/orders/$id?x=\${a.b}")
    fun ok(body: RequestBody) = Request.Builder().url("https://acme.com/pay").post(body).build()
    fun spring() = rest.getForObject("/stock/" + sku, Stock::class.java)
    fun reactive() = web.put().uri("/prices").retrieve()
    fun map(m: Map<String, String>) = m.get("/not-a-request")
}`),
    ).toEqual([
      ['Api.user', 'GET', 'users/{}'],
      ['Api.remove', 'DELETE', 'users/{}'],
      ['Client.load', 'GET', '{}/orders/{}?x={}'],
      ['Client.ok', 'POST', 'https://acme.com/pay'],
      ['Client.spring', 'GET', '/stock/{}'],
      ['Client.reactive', 'PUT', '/prices'],
    ]);
  });
});
