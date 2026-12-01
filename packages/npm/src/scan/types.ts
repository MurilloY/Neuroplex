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
export const LANGUAGE_IDS = ['typescript', 'tsx', 'javascript', 'python', 'markdown'] as const;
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
}

export const emptyExtraction = (): FileExtraction => ({
  symbols: [],
  imports: [],
  calls: [],
  heritage: [],
});
