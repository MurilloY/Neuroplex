import { describe, expect, it } from 'vitest';
import { extractSource } from '../src/scan/extract.js';

const extract = (source: string) => extractSource(source, 'csharp');

const cs = (lines: string[]): string => lines.join('\n') + '\n';

const routesOf = async (source: string) =>
  (await extract(source)).symbols.filter((s) => s.kind === 'route').map((s) => [s.name, s.http]);

describe('extractCSharp symbols', () => {
  it('reports types and methods with nesting, overloads and export rules', async () => {
    const { symbols } = await extract(
      cs([
        'public class Session',
        '{',
        '    public Session() { }',
        '    public int Count { get; set; }',
        '    public void Refresh() { }',
        '    public void Refresh(int n) { }',
        '    internal void Load() { }',
        '    private void Hidden() { }',
        '    void Implicit() { }',
        '    protected internal void Shared() { int Local() => 1; }',
        '    public class Inner { public void Go() { } }',
        '    class Secret { public void Go() { } }',
        '}',
        'class Helper { public void Run() { } }',
        'public record Point(int X, int Y);',
        'public struct Pair { }',
        'public interface IRepo { Task Save(); void Drop(); }',
        'public enum Color { Red, Green }',
        'internal sealed class Lazy { }',
      ]),
    );
    expect(symbols.map((s) => [s.name, s.kind, s.exported])).toEqual([
      ['Session', 'class', true],
      ['Session.Refresh', 'method', true],
      ['Session.Load', 'method', true],
      ['Session.Hidden', 'method', false],
      ['Session.Implicit', 'method', false],
      ['Session.Shared', 'method', true],
      ['Session.Inner', 'class', true],
      ['Session.Inner.Go', 'method', true],
      ['Session.Secret', 'class', false],
      ['Session.Secret.Go', 'method', false],
      ['Helper', 'class', true],
      ['Helper.Run', 'method', true],
      ['Point', 'class', true],
      ['Pair', 'class', true],
      ['IRepo', 'interface', true],
      ['IRepo.Save', 'method', true],
      ['IRepo.Drop', 'method', true],
      ['Color', 'type', true],
      ['Lazy', 'class', true],
    ]);
    expect(symbols.find((s) => s.name === 'Session.Refresh')?.range).toEqual({ start: 5, end: 5 });
  });

  it('keeps namespaces out of names and includes attributes in ranges', async () => {
    const fileScoped = await extract(cs(['namespace App.Models;', '', '[Serializable]', 'public class User', '{', '}']));
    expect(fileScoped.symbols).toEqual([{ name: 'User', kind: 'class', range: { start: 3, end: 6 }, exported: true }]);

    const block = await extract(
      cs(['namespace App {', '  namespace Inner {', '    public class A { public void M() { } }', '  }', '}']),
    );
    expect(block.symbols.map((s) => s.name)).toEqual(['A', 'A.M']);
  });
});

describe('extractCSharp ASP.NET routes', () => {
  it('combines controller and action templates with tokens', async () => {
    const routes = await routesOf(
      cs([
        '[ApiController]',
        '[Route("api/[controller]")]',
        'public class OrdersController : ControllerBase',
        '{',
        '    [HttpGet]',
        '    public IActionResult List() => Ok();',
        '    [HttpGet("{id:int}", Name = "GetOrder")]',
        '    public IActionResult Get(int id) => Ok();',
        '    [HttpPost]',
        '    [Route("bulk/")]',
        '    public IActionResult Bulk() => Ok();',
        '    [HttpPutAttribute("[action]/{id}")]',
        '    public IActionResult Rename(int id) => Ok();',
        '    [HttpDelete("/absolute/{id}")]',
        '    public IActionResult Remove(int id) => Ok();',
        '    [Microsoft.AspNetCore.Mvc.HttpPatch("~/tilde")]',
        '    public IActionResult Tilde() => Ok();',
        '    [Route("any")]',
        '    public IActionResult Anything() => Ok();',
        '    [HttpHead] public void H() { }',
        '    [HttpOptions("opts")] public void O() { }',
        '    public void NotAnAction() { }',
        '}',
        '[RoutePrefix("legacy")]',
        'public class OldController { [HttpGet("")] public void Index() { } }',
        'public class RootController { [HttpGet] public void Home() { } }',
      ]),
    );
    expect(routes).toEqual([
      ['OrdersController.List', { method: 'GET', path: '/api/Orders' }],
      ['OrdersController.Get', { method: 'GET', path: '/api/Orders/{id:int}' }],
      ['OrdersController.Bulk', { method: 'POST', path: '/api/Orders/bulk' }],
      ['OrdersController.Rename', { method: 'PUT', path: '/api/Orders/Rename/{id}' }],
      ['OrdersController.Remove', { method: 'DELETE', path: '/absolute/{id}' }],
      ['OrdersController.Tilde', { method: 'PATCH', path: '/tilde' }],
      ['OrdersController.Anything', { method: 'ANY', path: '/api/Orders/any' }],
      ['OrdersController.H', { method: 'HEAD', path: '/api/Orders' }],
      ['OrdersController.O', { method: 'OPTIONS', path: '/api/Orders/opts' }],
      ['OldController.Index', { method: 'GET', path: '/legacy' }],
      ['RootController.Home', { method: 'GET', path: '/' }],
    ]);
  });

  it('reads a real-looking authentication controller', async () => {
    const { symbols, calls } = await extract(
      cs([
        'using Microsoft.AspNetCore.Authorization;',
        'using Microsoft.AspNetCore.Mvc;',
        'using SistemaHelpDeskAPI.Services.Interfaces;',
        '',
        'namespace SistemaHelpDeskAPI.Controllers;',
        '',
        '[ApiController]',
        '[Route("api/autenticacao")]',
        'public class AutenticacaoController : ControllerBase',
        '{',
        '    private readonly IUsuarioService _service;',
        '',
        '    public AutenticacaoController(IUsuarioService service)',
        '    {',
        '        _service = service;',
        '    }',
        '',
        '    [HttpPost("login")]',
        '    public async Task<IActionResult> Login([FromBody] LoginDTO dto)',
        '    {',
        '        var resultado = await _service.LoginAsync(dto);',
        '        return Ok(resultado);',
        '    }',
        '',
        '    [HttpPost("revalidar-login/{tokenAtualizacao}")]',
        '    public async Task<IActionResult> TokenAtualizacao(string tokenAtualizacao)',
        '    {',
        '        return Ok(await _service.RevalidarAsync(tokenAtualizacao));',
        '    }',
        '',
        '    [Authorize]',
        '    [HttpGet("sessao")]',
        '    public IActionResult ObterSessao() => Ok(User.Identity);',
        '}',
      ]),
    );
    expect(symbols).toEqual([
      { name: 'AutenticacaoController', kind: 'class', range: { start: 7, end: 34 }, exported: true },
      {
        name: 'AutenticacaoController.Login',
        kind: 'route',
        range: { start: 18, end: 23 },
        exported: true,
        http: { method: 'POST', path: '/api/autenticacao/login' },
      },
      {
        name: 'AutenticacaoController.TokenAtualizacao',
        kind: 'route',
        range: { start: 25, end: 29 },
        exported: true,
        http: { method: 'POST', path: '/api/autenticacao/revalidar-login/{tokenAtualizacao}' },
      },
      {
        name: 'AutenticacaoController.ObterSessao',
        kind: 'route',
        range: { start: 31, end: 33 },
        exported: true,
        http: { method: 'GET', path: '/api/autenticacao/sessao' },
      },
    ]);
    expect(calls).toContainEqual({
      caller: 'AutenticacaoController.Login',
      callee: 'LoginAsync',
      object: '_service',
      objectType: 'IUsuarioService',
      line: 21,
    });
  });

  it('synthesizes minimal API routes that own their lambda calls', async () => {
    const { symbols, calls } = await extract(
      cs([
        'var app = builder.Build();',
        'app.MapGet("/health", () => Results.Ok());',
        'app.MapGet("/health", () => Check());',
        'app.MapPost("/orders", async (IOrderService svc, Order o) => await svc.Create(o)).WithName("create");',
        'app.MapDelete("/orders/{id}", Handlers.Delete);',
        'app.MapMethods("/m", new[] { "GET", "HEAD" }, () => "ok");',
        'var api = app.MapGroup("/api");',
        'var v1 = api.MapGroup("v1");',
        'v1.MapPut("/items/{id}", UpdateItem);',
        'app.MapGroup("/x").MapPatch("y", () => 1);',
        'app.MapGet(path, () => 1);',
      ]),
    );
    expect(symbols.map((s) => [s.name, s.http, s.exported, s.range.start])).toEqual([
      ['GET /health', { method: 'GET', path: '/health' }, false, 2],
      ['GET /health (2)', { method: 'GET', path: '/health' }, false, 3],
      ['POST /orders', { method: 'POST', path: '/orders' }, false, 4],
      ['DELETE /orders/{id}', { method: 'DELETE', path: '/orders/{id}' }, false, 5],
      ['ANY /m', { method: 'ANY', path: '/m' }, false, 6],
      ['PUT /api/v1/items/{id}', { method: 'PUT', path: '/api/v1/items/{id}' }, false, 9],
      ['PATCH /x/y', { method: 'PATCH', path: '/x/y' }, false, 10],
    ]);
    expect(calls).toEqual([
      { caller: 'GET /health', callee: 'Ok', object: 'Results', line: 2 },
      { caller: 'GET /health (2)', callee: 'Check', line: 3 },
      { caller: 'POST /orders', callee: 'Create', object: 'svc', objectType: 'IOrderService', line: 4 },
      { caller: 'DELETE /orders/{id}', callee: 'Delete', object: 'Handlers', line: 5 },
      { caller: 'PUT /api/v1/items/{id}', callee: 'UpdateItem', line: 9 },
    ]);
  });

  it('marks routes registered on a route-builder parameter and reports groups handed to methods', async () => {
    const { symbols, calls, mounts } = await extract(
      cs([
        'public static class OrderEndpoints',
        '{',
        '    public static void MapOrders(this IEndpointRouteBuilder app)',
        '    {',
        '        app.MapGet("/orders", (IOrderService svc) => svc.List());',
        '        var items = app.MapGroup("/items").WithTags("items");',
        '        items.MapPost("", CreateItem);',
        '        items.MapAdmin();',
        '    }',
        '    public static void MapAdmin(this RouteGroupBuilder g) => g.MapDelete("/{id}", Remove);',
        '    public static void Plain(string app) { other.MapGet("/health", () => 1); }',
        '}',
        'public static class Program',
        '{',
        '    public static void Main(WebApplication app)',
        '    {',
        '        var api = app.MapGroup("/api").RequireAuthorization();',
        '        api.MapOrders();',
        '        OrderEndpoints.MapReports(api.MapGroup("v1"));',
        '        api.WithOpenApi();',
        '    }',
        '}',
      ]),
    );
    expect(symbols.filter((s) => s.kind === 'route').map((s) => [s.name, s.http])).toEqual([
      ['GET /orders', { method: 'GET', path: '/orders', mount: 'MapOrders' }],
      ['POST /items', { method: 'POST', path: '/items', mount: 'MapOrders' }],
      ['DELETE /{id}', { method: 'DELETE', path: '/{id}', mount: 'MapAdmin' }],
      ['GET /health', { method: 'GET', path: '/health' }],
    ]);
    expect(mounts).toEqual([
      { method: 'MapAdmin', prefix: '/items', from: 'MapOrders' },
      { method: 'MapOrders', prefix: '/api' },
      { method: 'MapReports', prefix: '/api/v1' },
    ]);
    expect(calls).toContainEqual({ caller: 'POST /items', callee: 'CreateItem', object: 'OrderEndpoints', line: 7 });
    expect(calls).toContainEqual({ caller: 'GET /orders', callee: 'List', object: 'svc', objectType: 'IOrderService', line: 5 });
  });
});

describe('extractCSharp imports', () => {
  it('reports using directives, skipping aliases', async () => {
    const { imports } = await extract(
      cs([
        'using System;',
        'global using System.Text.Json;',
        'using static System.Math;',
        'using Json = System.Text.Json.JsonSerializer;',
        'namespace A { using App.Services; }',
      ]),
    );
    expect(imports).toEqual([
      { specifier: 'System', bindings: [], line: 1 },
      { specifier: 'System.Text.Json', bindings: [], line: 2 },
      { specifier: 'System.Math', bindings: [], line: 3 },
      { specifier: 'App.Services', bindings: [], line: 5 },
    ]);
  });
});

describe('extractCSharp calls', () => {
  it('reports call shapes, deduplicates and attributes constructors to the type', async () => {
    const { calls } = await extract(
      cs([
        'public class Worker : Base',
        '{',
        '    private readonly List<int> _items = Build();',
        '    public Worker() { Init(); }',
        '    public async Task Run(Logger log)',
        '    {',
        '        Foo();',
        '        Foo();',
        '        this.Bar();',
        '        Util.Static();',
        '        var x = new List<int>();',
        '        new Models.Order();',
        '        await log.WriteAsync();',
        '        log?.Flush();',
        '        base.Run();',
        '        a.b.C();',
        '        F().G();',
        '        Generic<int>();',
        '        _items.ForEach(i => Handle(i));',
        '        void Local() { Inner(); }',
        '    }',
        '}',
      ]),
    );
    expect(calls).toEqual([
      { caller: 'Worker', callee: 'Build', line: 3 },
      { caller: 'Worker', callee: 'Init', line: 4 },
      { caller: 'Worker.Run', callee: 'Foo', line: 7 },
      { caller: 'Worker.Run', callee: 'Bar', object: 'this', line: 9 },
      { caller: 'Worker.Run', callee: 'Static', object: 'Util', line: 10 },
      { caller: 'Worker.Run', callee: 'List', line: 11 },
      { caller: 'Worker.Run', callee: 'Order', line: 12 },
      { caller: 'Worker.Run', callee: 'WriteAsync', object: 'log', objectType: 'Logger', line: 13 },
      { caller: 'Worker.Run', callee: 'Flush', object: 'log', objectType: 'Logger', line: 14 },
      { caller: 'Worker.Run', callee: 'F', line: 17 },
      { caller: 'Worker.Run', callee: 'Generic', line: 18 },
      { caller: 'Worker.Run', callee: 'ForEach', object: '_items', objectType: 'List', line: 19 },
      { caller: 'Worker.Run', callee: 'Handle', line: 19 },
      { caller: 'Worker.Run', callee: 'Inner', line: 20 },
    ]);
  });

  it('resolves receiver types from fields, properties, parameters, primary constructors and locals', async () => {
    const { calls } = await extract(
      cs([
        'public class ChamadoController(IAuditService audit) : ControllerBase',
        '{',
        '    private readonly Services.IChamadoService? _chamadoService;',
        '    private ILogger<ChamadoController> Logger { get; }',
        '    public ChamadoController(IChamadoService chamadoService, IMapper mapper)',
        '    {',
        '        _chamadoService = chamadoService;',
        '        mapper.Configure();',
        '    }',
        '    public async Task Listar(IFilter filter)',
        '    {',
        '        await _chamadoService.Listar();',
        '        await this._chamadoService.Contar();',
        '        Logger.Info();',
        '        audit.Record();',
        '        filter.Apply();',
        '        Repository<User> repo = Create();',
        '        repo.Save();',
        '        var inferred = Create();',
        '        inferred.Save();',
        '        foreach (Item item in items) item.Touch();',
        '    }',
        '}',
      ]),
    );
    const typed = calls.map((c) => [c.callee, c.object, c.objectType]);
    expect(typed).toEqual([
      ['Configure', 'mapper', 'IMapper'],
      ['Listar', '_chamadoService', 'IChamadoService'],
      ['Contar', '_chamadoService', 'IChamadoService'],
      ['Info', 'Logger', 'ILogger'],
      ['Record', 'audit', 'IAuditService'],
      ['Apply', 'filter', 'IFilter'],
      ['Create', undefined, undefined],
      ['Save', 'repo', 'Repository'],
      ['Save', 'inferred', undefined],
      ['Touch', 'item', 'Item'],
    ]);
  });
});

describe('extractCSharp heritage', () => {
  it('splits base lists into extends and implements by the I-prefix rule', async () => {
    const { heritage } = await extract(
      cs([
        'public class A : Base<T>, IFoo, IBar<int>, System.IDisposable, Index { }',
        'public interface IX : IY, Ns.IZ<T> { }',
        'public record R(int V) : BaseRecord(V);',
        'public class Outer { class In : Other { } }',
      ]),
    );
    expect(heritage).toEqual([
      { symbol: 'A', relation: 'extends', target: 'Base' },
      { symbol: 'A', relation: 'implements', target: 'IFoo' },
      { symbol: 'A', relation: 'implements', target: 'IBar' },
      { symbol: 'A', relation: 'implements', target: 'IDisposable' },
      { symbol: 'A', relation: 'extends', target: 'Index' },
      { symbol: 'IX', relation: 'extends', target: 'IY' },
      { symbol: 'IX', relation: 'extends', target: 'IZ' },
      { symbol: 'R', relation: 'extends', target: 'BaseRecord' },
      { symbol: 'Outer.In', relation: 'extends', target: 'Other' },
    ]);
  });
});

describe('extractCSharp requests', () => {
  it('reports HttpClient calls with literal and interpolated URLs', async () => {
    const { requests } = await extract(
      cs([
        'public class ApiClient',
        '{',
        '    private readonly HttpClient _http;',
        '    public async Task Sync(int id)',
        '    {',
        '        await _http.GetAsync("api/chamados");',
        '        await _http.GetFromJsonAsync<List<Chamado>>($"api/chamados/{id}?full=true");',
        '        await _http.PostAsJsonAsync("/api/login", dto);',
        '        await _http.PutAsync(@"/api/x", body);',
        '        await _http.PatchAsync($"{BaseUrl}/items/{id}", body);',
        '        await _http.DeleteAsync($"api/x/{id}");',
        '        await _http.SendAsync(new HttpRequestMessage(HttpMethod.Post, "/api/send"));',
        '        await _http.GetAsync(url);',
        '    }',
        '}',
      ]),
    );
    expect(requests.map((r) => [r.caller, r.method, r.url, r.line])).toEqual([
      ['ApiClient.Sync', 'GET', 'api/chamados', 6],
      ['ApiClient.Sync', 'GET', 'api/chamados/{}?full=true', 7],
      ['ApiClient.Sync', 'POST', '/api/login', 8],
      ['ApiClient.Sync', 'PUT', '/api/x', 9],
      ['ApiClient.Sync', 'PATCH', '{}/items/{}', 10],
      ['ApiClient.Sync', 'DELETE', 'api/x/{}', 11],
      ['ApiClient.Sync', 'POST', '/api/send', 12],
    ]);
  });
});

describe('extractCSharp robustness', () => {
  it('does not throw on syntax errors and keeps what it can read', async () => {
    const result = await extract(cs(['public class Broken {', '  void M( { foo(); }', '  public void N() { bar(); }', '}}}']));
    expect(result.symbols.map((s) => s.name)).toContain('Broken.N');
    expect(result.calls).toContainEqual({ caller: 'Broken.N', callee: 'bar', line: 3 });
    await expect(extract('class { [[[ ;; }} using')).resolves.toBeDefined();
  });
});
