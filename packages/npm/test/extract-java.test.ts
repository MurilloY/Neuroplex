import { describe, expect, it } from 'vitest';
import { extractSource } from '../src/scan/extract.js';

const extract = (source: string) => extractSource(source, 'java');

const java = (lines: string[]): string => lines.join('\n') + '\n';

const routesOf = async (source: string) =>
  (await extract(source)).symbols.filter((s) => s.kind === 'route').map((s) => [s.name, s.http]);

const callsOf = async (source: string) =>
  (await extract(source)).calls.map((c) => [c.caller, c.callee, c.object, c.objectType]);

describe('extractJava symbols', () => {
  it('reports types and methods with nesting, overloads and export rules', async () => {
    const { symbols } = await extract(
      java([
        'package com.acme.app;',
        '',
        'public class Session {',
        '  public Session() { }',
        '  public void refresh() { }',
        '  public void refresh(int n) { }',
        '  protected void load() { }',
        '  private void hidden() { }',
        '  void packagePrivate() { }',
        '  public static class Inner { public void go() { } }',
        '  class Secret { public void go() { } }',
        '}',
        'class Helper { public void run() { } }',
        'public record Point(int x, int y) { public int sum() { return x + y; } }',
        'public interface Repo { void save(); class Nested { } }',
        'public enum Color { RED, GREEN; public Color next() { return RED; } }',
        '@interface Audited { String value(); }',
      ]),
    );
    expect(symbols.map((s) => [s.name, s.kind, s.exported])).toEqual([
      ['Session', 'class', true],
      ['Session.refresh', 'method', true],
      ['Session.load', 'method', true],
      ['Session.hidden', 'method', false],
      ['Session.packagePrivate', 'method', false],
      ['Session.Inner', 'class', true],
      ['Session.Inner.go', 'method', true],
      ['Session.Secret', 'class', false],
      ['Session.Secret.go', 'method', false],
      ['Helper', 'class', true],
      ['Helper.run', 'method', true],
      ['Point', 'class', true],
      ['Point.sum', 'method', true],
      ['Repo', 'interface', true],
      ['Repo.save', 'method', true],
      ['Repo.Nested', 'class', true],
      ['Color', 'type', true],
      ['Color.next', 'method', true],
      ['Audited', 'interface', true],
    ]);
    expect(symbols.find((s) => s.name === 'Session.refresh')?.range).toEqual({ start: 5, end: 5 });
  });

  it('includes annotations in ranges and skips anonymous class members', async () => {
    const { symbols, calls } = await extract(
      java([
        '@Service',
        '@Transactional',
        'public class Worker {',
        '  @Override',
        '  public String toString() { return ""; }',
        '  public void start() {',
        '    new Thread(new Runnable() { public void run() { work(); } }).start();',
        '  }',
        '}',
      ]),
    );
    expect(symbols.map((s) => [s.name, s.range])).toEqual([
      ['Worker', { start: 1, end: 9 }],
      ['Worker.toString', { start: 4, end: 5 }],
      ['Worker.start', { start: 6, end: 8 }],
    ]);
    expect(calls.map((c) => [c.caller, c.callee])).toEqual([
      ['Worker.start', 'Thread'],
      ['Worker.start', 'Runnable'],
      ['Worker.start', 'work'],
    ]);
  });

  it('reports public static final literal constants with their value', async () => {
    const { symbols } = await extract(
      java([
        'public class Perms {',
        '  public static final String ADMIN = "perm.admin";',
        '  public static final int MAX = 10, MIN = 1;',
        '  public static final boolean ON = true;',
        '  public static final List<String> ALL = List.of();',
        '  private static final String SECRET = "x";',
        '  public final String notStatic = "y";',
        '  public static String mutable = "z";',
        '}',
        'public interface Keys { String TOKEN = "auth.token"; }',
      ]),
    );
    expect(symbols.filter((s) => s.kind === 'variable').map((s) => [s.name, s.doc, s.exported])).toEqual([
      ['Perms.ADMIN', '= "perm.admin"', true],
      ['Perms.MAX', '= 10', true],
      ['Perms.MIN', '= 1', true],
      ['Perms.ON', '= true', true],
      ['Keys.TOKEN', '= "auth.token"', true],
    ]);
  });
});

describe('extractJava imports', () => {
  it('reads single, wildcard and static imports', async () => {
    const { imports } = await extract(
      java([
        'package com.acme;',
        'import com.acme.model.Order;',
        'import java.util.*;',
        'import static org.junit.Assert.assertEquals;',
        'import static org.mockito.Mockito.*;',
        'class A { }',
      ]),
    );
    expect(imports).toEqual([
      { specifier: 'com.acme.model.Order', bindings: [{ local: 'Order', imported: 'Order' }], line: 2 },
      { specifier: 'java.util', bindings: [{ local: '*', imported: '*' }], line: 3 },
      { specifier: 'org.junit.Assert', bindings: [{ local: 'assertEquals', imported: 'assertEquals' }], line: 4 },
      { specifier: 'org.mockito.Mockito', bindings: [{ local: '*', imported: '*' }], line: 5 },
    ]);
  });
});

describe('extractJava heritage', () => {
  it('reports extends and implements without generics or packages', async () => {
    const { heritage } = await extract(
      java([
        'public class Repo extends BaseRepo<Order> implements Closeable, com.acme.Store<Order> { }',
        'interface Store<T> extends Reader<T>, Writer { }',
        'enum Kind implements Labeled { A }',
        'record P(int x) implements Comparable<P> { }',
      ]),
    );
    expect(heritage).toEqual([
      { symbol: 'Repo', relation: 'extends', target: 'BaseRepo' },
      { symbol: 'Repo', relation: 'implements', target: 'Closeable' },
      { symbol: 'Repo', relation: 'implements', target: 'Store' },
      { symbol: 'Store', relation: 'extends', target: 'Reader' },
      { symbol: 'Store', relation: 'extends', target: 'Writer' },
      { symbol: 'Kind', relation: 'implements', target: 'Labeled' },
      { symbol: 'P', relation: 'implements', target: 'Comparable' },
    ]);
  });
});

describe('extractJava calls', () => {
  it('reports receivers, constructors and skips super and complex chains', async () => {
    const calls = await callsOf(
      java([
        'public class Svc extends Base {',
        '  private int count = compute();',
        '  static { init(); }',
        '  public Svc() { super(); setup(); }',
        '  public void run() {',
        '    foo();',
        '    foo();',
        '    this.bar();',
        '    Utils.parse();',
        '    super.close();',
        '    a.b().c();',
        '    Map<String, Order> m = new HashMap<>();',
        '    list.forEach(x -> handle(x));',
        '  }',
        '}',
      ]),
    );
    expect(calls).toEqual([
      ['Svc', 'compute', undefined, undefined],
      ['Svc', 'init', undefined, undefined],
      ['Svc', 'setup', undefined, undefined],
      ['Svc.run', 'foo', undefined, undefined],
      ['Svc.run', 'bar', 'this', undefined],
      ['Svc.run', 'parse', 'Utils', undefined],
      ['Svc.run', 'b', 'a', undefined],
      ['Svc.run', 'HashMap', undefined, undefined],
      ['Svc.run', 'forEach', 'list', undefined],
      ['Svc.run', 'handle', undefined, undefined],
    ]);
  });

  it('infers objectType from fields, parameters, locals and for-each variables', async () => {
    const calls = await callsOf(
      java([
        'public class OrderService {',
        '  private final OrderRepository repository;',
        '  private final com.acme.Mailer mailer;',
        '  private List<Order>[] buckets;',
        '  public OrderService(OrderRepository repository, Mailer mailer) {',
        '    this.repository = repository;',
        '    repository.init();',
        '  }',
        '  public void process(Customer customer, List<Order> orders) {',
        '    this.repository.findAll();',
        '    mailer.send();',
        '    customer.notify();',
        '    orders.clear();',
        '    Invoice invoice = build();',
        '    invoice.close();',
        '    var tmp = build();',
        '    tmp.close();',
        '    for (Order order : orders) order.ship();',
        '    buckets.clone();',
        '  }',
        '}',
      ]),
    );
    expect(calls).toEqual([
      ['OrderService', 'init', 'repository', 'OrderRepository'],
      ['OrderService.process', 'findAll', 'repository', 'OrderRepository'],
      ['OrderService.process', 'send', 'mailer', 'Mailer'],
      ['OrderService.process', 'notify', 'customer', 'Customer'],
      ['OrderService.process', 'clear', 'orders', 'List'],
      ['OrderService.process', 'build', undefined, undefined],
      ['OrderService.process', 'close', 'invoice', 'Invoice'],
      ['OrderService.process', 'close', 'tmp', undefined],
      ['OrderService.process', 'ship', 'order', 'Order'],
      ['OrderService.process', 'clone', 'buckets', undefined],
    ]);
  });
});

describe('extractJava routes', () => {
  it('reads a Spring @RestController with a class prefix and constructor injection', async () => {
    const source = java([
      'package com.acme.web;',
      '',
      'import org.springframework.web.bind.annotation.*;',
      '',
      '@RestController',
      '@RequestMapping("/api/orders")',
      'public class OrderController {',
      '  private final OrderService orderService;',
      '',
      '  public OrderController(OrderService orderService) {',
      '    this.orderService = orderService;',
      '  }',
      '',
      '  @GetMapping',
      '  public List<Order> list() { return orderService.findAll(); }',
      '',
      '  @GetMapping("/{id}")',
      '  public Order get(@PathVariable Long id) { return orderService.find(id); }',
      '',
      '  @PostMapping(value = "/")',
      '  public Order create(@RequestBody Order order) { return orderService.save(order); }',
      '',
      '  @PutMapping(path = {"/{id}", "/edit/{id}"})',
      '  public void update() { }',
      '',
      '  @PatchMapping("{id}/status")',
      '  public void status() { }',
      '',
      '  @DeleteMapping("/{id}")',
      '  public void delete() { }',
      '',
      '  @RequestMapping(value = "/search", method = RequestMethod.POST)',
      '  public void search() { }',
      '',
      '  @RequestMapping("/any")',
      '  public void any() { }',
      '',
      '  private void helper() { }',
      '}',
    ]);
    expect(await routesOf(source)).toEqual([
      ['OrderController.list', { method: 'GET', path: '/api/orders' }],
      ['OrderController.get', { method: 'GET', path: '/api/orders/{id}' }],
      ['OrderController.create', { method: 'POST', path: '/api/orders' }],
      ['OrderController.update', { method: 'PUT', path: '/api/orders/{id}' }],
      ['OrderController.status', { method: 'PATCH', path: '/api/orders/{id}/status' }],
      ['OrderController.delete', { method: 'DELETE', path: '/api/orders/{id}' }],
      ['OrderController.search', { method: 'POST', path: '/api/orders/search' }],
      ['OrderController.any', { method: 'ANY', path: '/api/orders/any' }],
    ]);
    const { calls, symbols } = await extract(source);
    expect(symbols.find((s) => s.name === 'OrderController.helper')?.kind).toBe('method');
    expect(calls).toContainEqual({
      caller: 'OrderController.get',
      callee: 'find',
      object: 'orderService',
      objectType: 'OrderService',
      line: 18,
    });
  });

  it('reads mappings without a class prefix and with qualified annotation names', async () => {
    expect(
      await routesOf(
        java([
          'class Health {',
          '  @org.springframework.web.bind.annotation.GetMapping("health/")',
          '  public String health() { return "ok"; }',
          '  @RequestMapping(path = "/multi", method = {RequestMethod.PUT, RequestMethod.POST})',
          '  public void multi() { }',
          '}',
        ]),
      ),
    ).toEqual([
      ['Health.health', { method: 'GET', path: '/health' }],
      ['Health.multi', { method: 'PUT', path: '/multi' }],
    ]);
  });

  it('reads JAX-RS resources', async () => {
    expect(
      await routesOf(
        java([
          '@Path("/users")',
          '@Produces(MediaType.APPLICATION_JSON)',
          'public class UserResource {',
          '  @GET',
          '  public List<User> list() { return null; }',
          '  @GET',
          '  @Path("{id}")',
          '  public User get(@PathParam("id") long id) { return null; }',
          '  @POST',
          '  public void create(User u) { }',
          '  @DELETE @Path("/{id}/")',
          '  public void remove() { }',
          '  @Path("sub")',
          '  public Sub locator() { return null; }',
          '}',
        ]),
      ),
    ).toEqual([
      ['UserResource.list', { method: 'GET', path: '/users' }],
      ['UserResource.get', { method: 'GET', path: '/users/{id}' }],
      ['UserResource.create', { method: 'POST', path: '/users' }],
      ['UserResource.remove', { method: 'DELETE', path: '/users/{id}' }],
    ]);
  });
});

describe('extractJava requests', () => {
  it('reads RestTemplate calls', async () => {
    const { requests } = await extract(
      java([
        'public class Client {',
        '  private final RestTemplate http;',
        '  public void run(long id, Map<String, String> map) {',
        '    http.getForObject("/api/orders/" + id, Order.class);',
        '    restTemplate.getForEntity("http://svc/api/items", Item[].class);',
        '    http.postForObject("/api/orders", body, Order.class);',
        '    http.postForEntity("/api/orders/" + id + "/pay", null, Void.class);',
        '    http.put("/api/orders/" + id, body);',
        '    http.delete("/api/orders/" + id);',
        '    http.exchange("/api/orders/" + id, HttpMethod.PATCH, entity, Order.class);',
        '    restTemplate.exchange("/api/list", HttpMethod.GET, null, String.class);',
        '    map.put("key", "value");',
        '    http.getForObject(url, String.class);',
        '    http.getForObject(id + "/x", String.class);',
        '  }',
        '}',
      ]),
    );
    expect(requests.map((r) => [r.caller, r.method, r.url, r.line])).toEqual([
      ['Client.run', 'GET', '/api/orders/{}', 4],
      ['Client.run', 'GET', 'http://svc/api/items', 5],
      ['Client.run', 'POST', '/api/orders', 6],
      ['Client.run', 'POST', '/api/orders/{}/pay', 7],
      ['Client.run', 'PUT', '/api/orders/{}', 8],
      ['Client.run', 'DELETE', '/api/orders/{}', 9],
      ['Client.run', 'PATCH', '/api/orders/{}', 10],
      ['Client.run', 'GET', '/api/list', 11],
    ]);
  });

  it('reads WebClient, RestClient and java.net.http requests', async () => {
    const { requests } = await extract(
      java([
        'public class Gateway {',
        '  public void run(String id) {',
        '    webClient.get().uri("/api/users/" + id).retrieve().bodyToMono(User.class);',
        '    webClient.post().uri("/api/users").bodyValue(u).retrieve();',
        '    restClient.delete().uri("/api/users/{id}", id).retrieve();',
        '    HttpRequest a = HttpRequest.newBuilder(URI.create("https://x/api/ping")).GET().build();',
        '    HttpRequest b = HttpRequest.newBuilder().uri(URI.create("/api/items")).POST(body).build();',
        '    HttpRequest c = HttpRequest.newBuilder().uri(URI.create("/api/items/1")).method("PATCH", body).build();',
        '    webClient.get().uri(builder -> builder.path("/x").build());',
        '  }',
        '}',
      ]),
    );
    expect(requests.map((r) => [r.method, r.url, r.line])).toEqual([
      ['GET', '/api/users/{}', 3],
      ['POST', '/api/users', 4],
      ['DELETE', '/api/users/{id}', 5],
      ['GET', 'https://x/api/ping', 6],
      ['POST', '/api/items', 7],
      ['PATCH', '/api/items/1', 8],
    ]);
  });
});

describe('extractJava robustness', () => {
  it('survives syntax errors', async () => {
    const result = await extract(
      java([
        'public class Broken {',
        '  public void ok() { helper(); }',
        '  public void bad( { int x = ; }',
        '  @GetMapping("/x"',
        '}',
        'class Next { void go() { ok(); } }',
      ]),
    );
    expect(result.symbols.map((s) => s.name)).toContain('Broken.ok');
    expect(result.calls).toContainEqual({ caller: 'Broken.ok', callee: 'helper', line: 2 });
  });

  it('handles empty input', async () => {
    const result = await extract('');
    expect(result.symbols).toEqual([]);
    expect(result.calls).toEqual([]);
  });
});
