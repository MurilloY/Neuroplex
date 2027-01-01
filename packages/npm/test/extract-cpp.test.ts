import { describe, expect, it } from 'vitest';
import { extractSource } from '../src/scan/extract.js';
import { prepareCpp } from '../src/scan/extractors/cpp.js';

const extract = (source: string) => extractSource(source, 'cpp');

const callsOf = async (source: string) =>
  (await extract(source)).calls.map((c) => [c.caller, c.callee, c.object, c.objectType, c.qualified]);

const symbolsOf = async (source: string) =>
  (await extract(source)).symbols.map((s) => [s.name, s.kind, s.exported, s.declaration ?? false]);

describe('extractCpp symbols', () => {
  it('reports types, members, declarations and definitions without their namespace', async () => {
    expect(
      await symbolsOf(`namespace db {
namespace { int hidden() { return 1; } }
class Store;
template <typename K>
class Store final : public Base, private ns::Other<K> {
 public:
  explicit Store(int n) : n_(n) {}
  ~Store() override;
  virtual bool Get(const K& key) const = 0;
  static Store* Open();
  bool operator==(const Store& o) const;
  Store(const Store&) = delete;
  struct Options { int size; };
  template <class U> void Put(U u) {}
 private:
  int n_;
  void Lock();
};
enum class Mode : int { Read };
using Alias = Store<int>;
int Count(int a);
}
bool db::Store::Exists() { return true; }
template <typename T> T Impl<T>::get() { return 1; }
static int local() { return 0; }
char* name(char* x) { return x; }
`),
    ).toEqual([
      ['hidden', 'function', false, false],
      ['Store', 'class', true, false],
      ['Store.Store', 'method', true, false],
      ['Store.~Store', 'method', true, true],
      ['Store.Get', 'method', true, true],
      ['Store.Open', 'method', true, true],
      ['Store.operator==', 'method', true, true],
      ['Store.Options', 'class', true, false],
      ['Store.Put', 'method', true, false],
      ['Store.Lock', 'method', false, true],
      ['Mode', 'type', true, false],
      ['Alias', 'type', true, false],
      ['Count', 'function', true, true],
      ['Store.Exists', 'method', true, false],
      ['Impl.get', 'method', true, false],
      ['local', 'function', false, false],
      ['name', 'function', true, false],
    ]);
  });

  it('reads plain C: typedefs, prototypes and constants', async () => {
    const { symbols } = await extractSource(
      `#ifndef API_H
#define API_H
#define API_MAX 16 /* slots */
#define API_CALL(x) x
#ifdef __cplusplus
extern "C" {
#endif
typedef struct reply { int type; } reply;
typedef struct { int fd; } conn;
typedef int (*callback)(int);
struct node { struct node *next; };
/* Opens a connection.
   Blocks. */
conn *api_open(const char *host);
static inline int api_ok(conn *c) { return c->fd >= 0; }
#ifdef __cplusplus
}
#endif
#endif
`,
      'c',
    );
    expect(symbols.map((s) => [s.name, s.kind, s.doc])).toEqual([
      ['API_MAX', 'variable', '= 16'],
      ['reply', 'class', undefined],
      ['conn', 'class', undefined],
      ['callback', 'type', undefined],
      ['node', 'class', undefined],
      ['api_open', 'function', 'Opens a connection. Blocks.'],
      ['api_ok', 'function', undefined],
    ]);
  });

  it('reads Doxygen comments and constants', async () => {
    const { symbols } = await extract(`/// \\brief Parses a URL.
/// \\param s the text
int parse(int s) { return s; }

//! Largest level.
constexpr int kMaxLevel = 7;
class A {
  /*! @brief Runs it. */
  void run();
  static const int kSize = 3;
};
`);
    const doc = (name: string) => symbols.find((s) => s.name === name)?.doc;
    expect(doc('parse')).toBe('Parses a URL.');
    expect(doc('kMaxLevel')).toBe('Largest level. = 7');
    expect(doc('A.run')).toBe('Runs it.');
  });

  it('reports includes, bases and field types', async () => {
    const { imports, heritage, fields } = await extract(`#include "db/store.h"
#include <vector>
class A : public Base, private ns::Other<int> { std::unique_ptr<Pool> pool_; Foo* foo_; int n_; };`);
    expect(imports.map((i) => i.specifier)).toEqual(['db/store.h', '<vector>']);
    expect(heritage.map((h) => [h.symbol, h.relation, h.target])).toEqual([
      ['A', 'extends', 'Base'],
      ['A', 'extends', 'ns::Other'],
    ]);
    expect(fields).toEqual({ A: { pool_: 'Pool', foo_: 'Foo' } });
  });
});

describe('macros', () => {
  it('blanks the macros that hide declarations, keeping every position', async () => {
    const source = `LIB_BEGIN_NAMESPACE
class LIB_EXPORT Status {
 public:
  LIB_API static Status OK();
  int n GUARDED_BY(mu_);
  int* const p GUARDED_BY(mu);
  void Run() EXCLUSIVE_LOCKS_REQUIRED(mu_);
};
LIB_INLINE int f() { return LIB_VALUE; }
#if __has_include(<version>)
const int MAX_SIZE = 3;
#endif
LIB_END_NAMESPACE
`.replaceAll('\n', '\r\n');
    const { text } = prepareCpp(source);
    expect(text.length).toBe(source.length);
    expect(text.split('\r\n').length).toBe(source.split('\r\n').length);
    expect(text).toContain('return LIB_VALUE;');
    const { symbols } = await extract(source);
    expect(symbols.map((s) => [s.name, s.range.start])).toEqual([
      ['Status', 2],
      ['Status.OK', 4],
      ['Status.Run', 7],
      ['f', 9],
      ['MAX_SIZE', 11],
    ]);
  });

  it('names macro-defined tests after their arguments', async () => {
    const { symbols } = await extract('TEST_F(DBTest, Empty) { Put(); }\nTEST_F(DBTest, Full) { Put(); }\n');
    expect(symbols.map((s) => s.name)).toEqual(['DBTest.Empty', 'DBTest.Full']);
  });
});

describe('extractCpp calls', () => {
  it('types receivers and marks qualified calls', async () => {
    expect(
      await callsOf(`void DB::Run(const Options& o, Cache* cache) {
  MutexLock lock(&mu_);
  auto p = std::make_unique<Pool>(1);
  auto q = new Job();
  p->Start();
  q->Go();
  cache->Clear();
  impl_->Write();
  this->Close();
  Helper<int>(2);
  util::Hash(1);
  Status::OK();
  o.env->Skip();
}`),
    ).toEqual([
      ['DB.Run', 'MutexLock', undefined, undefined, undefined],
      ['DB.Run', 'make_unique', 'std', undefined, true],
      ['DB.Run', 'Job', undefined, undefined, undefined],
      ['DB.Run', 'Start', 'p', 'Pool', undefined],
      ['DB.Run', 'Go', 'q', 'Job', undefined],
      ['DB.Run', 'Clear', 'cache', 'Cache', undefined],
      ['DB.Run', 'Write', 'impl_', undefined, undefined],
      ['DB.Run', 'Close', 'this', undefined, undefined],
      ['DB.Run', 'Helper', undefined, undefined, undefined],
      ['DB.Run', 'Hash', 'util', undefined, true],
      ['DB.Run', 'OK', 'Status', undefined, true],
    ]);
  });
});

describe('extractCpp routes and requests', () => {
  it('reads Crow, cpp-httplib and Drogon', async () => {
    const { symbols, calls, requests } = await extract(`namespace api {
class User : public drogon::HttpController<User> {
 public:
  METHOD_LIST_BEGIN
  METHOD_ADD(User::get, "/{id}", Get);
  ADD_METHOD_TO(User::create, "/users?x={1}", Post, "AuthFilter");
  METHOD_LIST_END
  void get();
  void create();
};
}
int main() {
  CROW_ROUTE(app, "/items/<int>")([](int id) { return show(id); });
  CROW_ROUTE(app, "/items").methods("POST"_method)(create_item);
  svr.Get("/hi", [](const Request& r, Response& s) { hello(); });
  app().registerHandler("/p/{id}", [](int a) { page(); }, {Get, Post});
  httplib::Client cli("http://acme.com");
  cli.Get("/stock/" + sku);
  map.Get("/not-a-request");
}`);
    expect(symbols.filter((s) => s.kind === 'route').map((s) => s.name)).toEqual([
      'GET /items/<int>',
      'POST /items',
      'GET /hi',
      'GET /p/{id}',
      'POST /p/{id}',
      'GET /api/User/{id}',
      'POST /users',
    ]);
    const from = (caller: string) => calls.filter((c) => c.caller === caller).map((c) => c.callee);
    expect(from('GET /items/<int>')).toEqual(['show']);
    expect(from('POST /items')).toEqual(['create_item']);
    expect(from('GET /hi')).toEqual(['hello']);
    expect(from('GET /p/{id}')).toEqual(['page']);
    expect(from('GET /api/User/{id}')).toEqual(['get']);
    expect(requests.map((r) => [r.caller, r.method, r.url])).toEqual([['main', 'GET', '/stock/{}']]);
  });
});
