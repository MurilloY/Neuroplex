import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Graph } from '../src/graph/graph.js';
import { symbolId } from '../src/graph/ids.js';
import { readGraph } from '../src/graph/jsonl.js';
import { impact } from '../src/query/queries.js';
import { addRepo, scanRepos } from '../src/scan/repos.js';

/**
 * One system: a Java (Spring), Go (gin), Rust (axum), PHP (Laravel), Kotlin (Ktor),
 * Ruby (Rails) and C++ (Crow) service, plus a TypeScript frontend calling all of them.
 */
const REPOS: Record<string, Record<string, string>> = {
  orders: {
    'src/main/java/com/shop/orders/OrderController.java': [
      'package com.shop.orders;',
      'import org.springframework.web.bind.annotation.*;',
      '@RestController',
      '@RequestMapping("/api/orders")',
      'public class OrderController {',
      '  private final OrderService service;',
      '  public OrderController(OrderService service) { this.service = service; }',
      '  @GetMapping("/{id}")',
      '  public Order get(@PathVariable long id) { return service.find(id); }',
      '}',
    ].join('\n'),
    'src/main/java/com/shop/orders/OrderService.java': [
      'package com.shop.orders;',
      'public interface OrderService { Order find(long id); }',
    ].join('\n'),
    'src/main/java/com/shop/orders/DefaultOrderService.java': [
      'package com.shop.orders;',
      'public class DefaultOrderService implements OrderService {',
      '  public Order find(long id) { return new Order(); }',
      '}',
    ].join('\n'),
    'src/main/java/com/shop/orders/Order.java': 'package com.shop.orders;\npublic class Order {}\n',
  },
  users: {
    'go.mod': 'module example.com/users\n',
    'main.go': [
      'package main',
      'import (',
      '  "github.com/gin-gonic/gin"',
      '  "example.com/users/store"',
      ')',
      'func main() {',
      '  r := gin.Default()',
      '  api := r.Group("/api")',
      '  api.GET("/users/:id", func(c *gin.Context) { store.Find(c.Param("id")) })',
      '}',
    ].join('\n'),
    'store/store.go': ['package store', 'func Find(id string) string {', '  return id', '}'].join('\n'),
  },
  stock: {
    'src/main.rs': [
      'use axum::{routing::get, Router};',
      'mod inventory;',
      'fn app() -> Router {',
      '    Router::new().route("/api/stock/:sku", get(stock_level))',
      '}',
      'async fn stock_level() -> String {',
      '    inventory::count()',
      '}',
    ].join('\n'),
    'src/inventory.rs': ['pub fn count() -> String {', '    String::new()', '}'].join('\n'),
  },
  billing: {
    'routes/api.php': [
      '<?php',
      'use App\\Http\\Controllers\\InvoiceController;',
      "Route::get('/api/invoices/{id}', [InvoiceController::class, 'show']);",
    ].join('\n'),
    'app/Http/Controllers/InvoiceController.php': [
      '<?php',
      'namespace App\\Http\\Controllers;',
      'use App\\Services\\InvoiceService;',
      'class InvoiceController {',
      '    public function __construct(private InvoiceService $invoices) {}',
      '    public function show(int $id) { return $this->invoices->find($id); }',
      '}',
    ].join('\n'),
    'app/Services/InvoiceService.php': [
      '<?php',
      'namespace App\\Services;',
      'class InvoiceService {',
      '    public function find(int $id) { return $id; }',
      '}',
    ].join('\n'),
  },
  mail: {
    'src/Mail.kt': [
      'package com.shop.mail',
      'fun Application.module(mailer: Mailer) {',
      '    routing {',
      '        route("/api") { post("/mails/{id}") { mailer.send() } }',
      '    }',
      '}',
      'class Mailer {',
      '    fun send() {}',
      '}',
    ].join('\n'),
  },
  reviews: {
    'config/routes.rb': "Rails.application.routes.draw do\n  scope '/api' do\n    resources :reviews, only: [:show]\n  end\nend\n",
    'app/controllers/reviews_controller.rb': 'class ReviewsController\n  def show; end\nend\n',
  },
  prices: {
    'main.cpp': '#include "price.h"\nint main() {\n  CROW_ROUTE(app, "/api/prices/<int>")([](int id) { return price(id); });\n}\n',
    'price.h': 'int price(int id);\n',
    'price.cpp': '#include "price.h"\nint price(int id) { return id; }\n',
  },
  web: {
    'src/api.ts': [
      "import axios from 'axios';",
      'export async function loadOrder(id: number) { return axios.get(`/api/orders/${id}`); }',
      'export async function loadUser(id: string) { return axios.get(`/api/users/${id}`); }',
      'export async function loadStock(sku: string) { return fetch(`/api/stock/${sku}`); }',
      'export async function sendMail(id: number) { return axios.post(`/api/mails/${id}`); }',
      'export async function loadReview(id: number) { return axios.get(`/api/reviews/${id}`); }',
      'export async function loadPrice(id: number) { return axios.get(`/api/prices/${id}`); }',
      'export async function loadInvoice(id: number) { return axios.get(`/api/invoices/${id}`); }',
    ].join('\n'),
  },
};

let root: string;
let graph: Graph;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'neuroplex-poly-'));
  const brain = join(root, 'shop-brain');
  for (const [repo, files] of Object.entries(REPOS)) {
    for (const [path, content] of Object.entries(files)) {
      await mkdir(dirname(join(root, repo, path)), { recursive: true });
      await writeFile(join(root, repo, path), content);
    }
    await addRepo(brain, join(root, repo), { name: repo, systemName: 'Shop' });
  }
  const result = await scanRepos({ brainDir: brain });
  expect(result.failed).toEqual([]);
  expect(result.filesByLanguage).toMatchObject({ java: 4, go: 2, rust: 2, php: 3, kotlin: 1, ruby: 2, cpp: 3, typescript: 1 });
  graph = await readGraph(brain);
}, 60_000);

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

const requestTargets = (caller: string) => graph.outgoing(caller, ['requests']).map((e) => e.to);
const web = (fn: string) => symbolId('web/src/api.ts', fn);

describe('a polyglot system', () => {
  it('links the frontend to a route in every backend language', () => {
    expect(requestTargets(web('loadOrder'))).toEqual([
      symbolId('orders/src/main/java/com/shop/orders/OrderController.java', 'OrderController.get'),
    ]);
    expect(requestTargets(web('loadUser'))).toEqual([symbolId('users/main.go', 'GET /api/users/:id')]);
    expect(requestTargets(web('loadStock'))).toEqual([symbolId('stock/src/main.rs', 'GET /api/stock/:sku')]);
    expect(requestTargets(web('loadInvoice'))).toEqual([symbolId('billing/routes/api.php', 'GET /api/invoices/{id}')]);
    expect(requestTargets(web('sendMail'))).toEqual([symbolId('mail/src/Mail.kt', 'POST /api/mails/{id}')]);
    expect(requestTargets(web('loadReview'))).toEqual([symbolId('reviews/config/routes.rb', 'GET /api/reviews/:id')]);
    expect(requestTargets(web('loadPrice'))).toEqual([symbolId('prices/main.cpp', 'GET /api/prices/<int>')]);
  });

  it('resolves calls inside each language', () => {
    // Java: injected interface → implementation.
    const get = symbolId('orders/src/main/java/com/shop/orders/OrderController.java', 'OrderController.get');
    expect(graph.hasEdge(get, 'calls', symbolId('orders/src/main/java/com/shop/orders/DefaultOrderService.java', 'DefaultOrderService.find'))).toBe(true);
    // Go: package-qualified call into another folder.
    expect(graph.hasEdge(symbolId('users/main.go', 'GET /api/users/:id'), 'calls', symbolId('users/store/store.go', 'Find'))).toBe(true);
    // Rust: module-qualified call into another file.
    expect(graph.hasEdge(symbolId('stock/src/main.rs', 'stock_level'), 'calls', symbolId('stock/src/inventory.rs', 'count'))).toBe(true);
    // PHP: route → controller method → promoted-property service.
    const route = symbolId('billing/routes/api.php', 'GET /api/invoices/{id}');
    const show = symbolId('billing/app/Http/Controllers/InvoiceController.php', 'InvoiceController.show');
    expect(graph.hasEdge(route, 'calls', show)).toBe(true);
    expect(graph.hasEdge(show, 'calls', symbolId('billing/app/Services/InvoiceService.php', 'InvoiceService.find'))).toBe(true);
    // Kotlin: a Ktor handler calls a typed parameter.
    expect(graph.hasEdge(symbolId('mail/src/Mail.kt', 'POST /api/mails/{id}'), 'calls', symbolId('mail/src/Mail.kt', 'Mailer.send'))).toBe(true);
    // Ruby: Rails route → controller action.
    const review = symbolId('reviews/config/routes.rb', 'GET /api/reviews/:id');
    expect(graph.hasEdge(review, 'calls', symbolId('reviews/app/controllers/reviews_controller.rb', 'ReviewsController.show'))).toBe(true);
    // C++: declared in a header, defined in another file.
    expect(graph.hasEdge(symbolId('prices/main.cpp', 'GET /api/prices/<int>'), 'calls', symbolId('prices/price.cpp', 'price'))).toBe(true);
  });

  it('impact crosses from a backend service to the frontend', () => {
    const service = symbolId('billing/app/Services/InvoiceService.php', 'InvoiceService.find');
    const affected = impact(graph, graph.getNode(service)!, 4).affected.map((a) => a.id);
    expect(affected).toContain(web('loadInvoice'));
  });
});
