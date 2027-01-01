import type { SymbolKind } from '../graph/schema.js';

/**
 * Contract between language extractors and the graph assembler.
 *
 * Extractors are pure: they read one parsed file and report what they see,
 * using names exactly as written in the source. They never resolve imports
 * or touch the graph; `assemble.ts` does all cross-file resolution.
 */

/**
 * Languages Neuroplex reads. Every one except `markdown` is parsed with a
 * tree-sitter grammar; markdown files become file nodes (for docs such as the
 * README) without symbols.
 */
export const LANGUAGE_IDS = ['typescript', 'tsx', 'javascript', 'python', 'csharp', 'java', 'go', 'rust', 'php', 'kotlin', 'ruby', 'c', 'cpp', 'markdown'] as const;
export type LanguageId = (typeof LANGUAGE_IDS)[number];
/** Languages with a tree-sitter grammar. */
export type ParsedLanguage = Exclude<LanguageId, 'markdown'>;

/** A 1-based, inclusive line range. */
export interface LineRange {
  start: number;
  end: number;
}

export interface ExtractedSymbol {
  /**
   * Qualified name inside the file, unique per file:
   * `login`, `Session`, `Session.refresh`. Nested functions are not reported.
   */
  name: string;
  kind: SymbolKind;
  range: LineRange;
  /** True when visible to other files (TS/JS `export`; Python: not `_`-prefixed at module level). */
  exported: boolean;
  /** Documentation written in the code (doc comment or docstring), cleaned and shortened. Filled by `docs.ts`. */
  doc?: string;
  /**
   * For HTTP endpoints (kind `route`): the method and the full path as declared,
   * e.g. `{ method: 'GET', path: '/api/chamados/{id}' }`. Method is uppercase, or `ANY`.
   * The path starts with `/`; parameters are kept as written (`:id`, `{id}`, `<int:id>`),
   * and the assembler normalizes them.
   */
  http?: HttpEndpoint;
  /**
   * C/C++: a prototype or a member declared without a body. When another file defines it,
   * `declarations.ts` drops this symbol so the definition is the only one.
   */
  declaration?: boolean;
  /** C/C++: headers declaring this definition. Set by `declarations.ts`; including one of them makes the symbol visible. */
  declaredIn?: string[];
  /** Kotlin: an extension function (`fun User.toDto()`), callable on any receiver. */
  extension?: boolean;
  /** Python: an alias carrying a FastAPI dependency (`SessionDep = Annotated[Session, Depends(get_db)]`). */
  injects?: boolean;
}

export interface HttpEndpoint {
  method: string;
  path: string;
  /**
   * C# minimal APIs: the route is registered on the route-builder parameter of this
   * method (`static void MapOrders(this IEndpointRouteBuilder g) { g.MapGet(...) }`),
   * so `path` is relative to wherever that method is called. The assembler prefixes
   * it using the file extractions' `mounts`.
   */
  mount?: string;
}

/**
 * C# minimal APIs: a route group handed to a method, as in `api.MapOrders()` or
 * `MapOrders(api)` with `var api = app.MapGroup("/api")`. Routes that method
 * registers on its route-builder parameter live under `prefix`.
 */
export interface RouteMount {
  /** Simple name of the called method: `MapOrders`. */
  method: string;
  /** Group prefix at the call: `/api`. */
  prefix: string;
  /** Set when the group itself comes from this method's route-builder parameter, so `prefix` is relative to its mount. */
  from?: string;
}

/**
 * An outgoing HTTP request made by client code, e.g. `fetch('/api/x')`,
 * `axios.get(`/users/${id}`)`, `http.post('/login', body)`, `requests.get(f"{BASE}/items")`.
 * Only literal or template URLs are reported.
 */
export interface ExtractedRequest {
  /** Qualified name of the enclosing symbol, as for calls. */
  caller: string;
  /** Uppercase HTTP method (`GET` when it can't be told). */
  method: string;
  /**
   * URL as written, with interpolations replaced by `{}`: `/users/${id}?x=1` → `/users/{}?x=1`,
   * `${API_URL}/users` → `{}/users`. The assembler strips hosts, query strings and leading placeholders.
   */
  url: string;
  line: number;
}

/** One name brought into scope by an import. */
export interface ImportBinding {
  /** Name used inside this file. */
  local: string;
  /**
   * Name in the target module:
   * - an exported name (`foo` in `import { foo as bar }`, `from x import foo`);
   * - `default` for default imports;
   * - `*` for namespace/module imports (`import * as x`, `import x` in Python).
   */
  imported: string;
}

export interface ExtractedImport {
  /**
   * Module specifier exactly as written:
   * TS/JS: `./util.js`, `../a`, `react`, `@scope/pkg/sub`, `node:fs`;
   * Python: `os.path`, `.models`, `..core.db`, `.` (for `from . import x`).
   */
  specifier: string;
  bindings: ImportBinding[];
  line: number;
  /** `import type …` / `export type … from` (TS only). */
  typeOnly?: boolean;
  /** `export … from '…'` re-exports (TS/JS only). */
  reexport?: boolean;
  /** Not an import statement: a dotted string naming code (`"app.module.func"` in a config table). Only links when it resolves to a project file. */
  reference?: boolean;
}

export interface ExtractedCall {
  /** Qualified name of the enclosing symbol (`login`, `Session.refresh`). Calls at module top level are skipped. */
  caller: string;
  /** Called name: `foo` in `foo()`, `bar` in `obj.bar()`, `Foo` in `new Foo()`. */
  callee: string;
  /**
   * Receiver for member calls, as written, only when it is a plain identifier,
   * `this` or `self`: `this.save()` → `this`, `utils.parse()` → `utils`.
   * Omitted for plain calls; calls on complex receivers (`a.b.c()`, `f().g()`) are skipped.
   */
  object?: string;
  /**
   * Declared type of `object` when the extractor knows it, without generics or nullability:
   * C# `private readonly IChamadoService _service;` → calls on `_service` get `objectType: 'IChamadoService'`.
   * Kotlin, Ruby and C++: `''` for a local of unknown type, which must not be confused with a field of the same name.
   */
  objectType?: string;
  /** C++: `object` is a scope (`ns::f()`, `Type::f()`), not a variable. */
  qualified?: boolean;
  /** Python: a name in a parameter annotation, which runs code only when it is an alias with `injects`; dropped otherwise. */
  alias?: boolean;
  line: number;
}

export interface ExtractedHeritage {
  /** Qualified name of the class or interface declaring the relationship. */
  symbol: string;
  relation: 'extends' | 'implements';
  /** Base name as written, possibly dotted: `Base`, `models.Model`. Generic arguments are dropped. */
  target: string;
}

export interface FileExtraction {
  symbols: ExtractedSymbol[];
  imports: ExtractedImport[];
  calls: ExtractedCall[];
  heritage: ExtractedHeritage[];
  /** Outgoing HTTP requests (client code). */
  requests: ExtractedRequest[];
  /** Route groups handed to other methods (C# minimal APIs). */
  mounts?: RouteMount[];
  /** Package declared by the file (Kotlin), which need not match its folder. */
  namespace?: string;
  /**
   * Declared types of fields, by qualified type name and field name (Kotlin, Ruby, C++). They type
   * receivers used in another file: a C++ member declared in the header, an inherited property.
   */
  fields?: Record<string, Record<string, string>>;
  /** File-level documentation: a Markdown file's title, intro and sections, or a header comment/module docstring. */
  fileDoc?: string;
}

export const emptyExtraction = (): FileExtraction => ({
  symbols: [],
  imports: [],
  calls: [],
  heritage: [],
  requests: [],
});
