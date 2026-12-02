import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type * as TreeSitter from '@vscode/tree-sitter-wasm';
import type { ParsedLanguage } from './types.js';

/**
 * Loads tree-sitter (WASM, no native build) and the grammars for each language.
 * Grammars come pre-built from `@vscode/tree-sitter-wasm`, which also ships the
 * matching runtime, so ABI versions always agree.
 */

export type SyntaxNode = TreeSitter.Node;
export type SyntaxTree = TreeSitter.Tree;

const require = createRequire(import.meta.url);
const ts = require('@vscode/tree-sitter-wasm') as typeof TreeSitter;
const WASM_DIR = dirname(require.resolve('@vscode/tree-sitter-wasm'));

const GRAMMAR_FILES: Record<ParsedLanguage, string> = {
  typescript: 'tree-sitter-typescript.wasm',
  tsx: 'tree-sitter-tsx.wasm',
  javascript: 'tree-sitter-javascript.wasm',
  python: 'tree-sitter-python.wasm',
  csharp: 'tree-sitter-c-sharp.wasm',
  java: 'tree-sitter-java.wasm',
  go: 'tree-sitter-go.wasm',
  rust: 'tree-sitter-rust.wasm',
  php: 'tree-sitter-php.wasm',
};

let initPromise: Promise<void> | undefined;
const parsers = new Map<ParsedLanguage, Promise<TreeSitter.Parser>>();

function init(): Promise<void> {
  initPromise ??= ts.Parser.init({ locateFile: (file: string) => join(WASM_DIR, file) });
  return initPromise;
}

/** Returns a cached parser for `lang`. */
export function getParser(lang: ParsedLanguage): Promise<TreeSitter.Parser> {
  let parser = parsers.get(lang);
  if (!parser) {
    parser = (async () => {
      await init();
      const language = await ts.Language.load(join(WASM_DIR, GRAMMAR_FILES[lang]));
      const p = new ts.Parser();
      p.setLanguage(language);
      return p;
    })();
    parsers.set(lang, parser);
  }
  return parser;
}

/**
 * Parses `source` and passes the tree to `fn`, freeing the tree afterwards
 * (WASM memory is not garbage-collected).
 */
export async function withTree<T>(
  source: string,
  lang: ParsedLanguage,
  fn: (root: SyntaxNode, tree: SyntaxTree) => T,
): Promise<T> {
  const parser = await getParser(lang);
  const tree = parser.parse(source);
  if (!tree) throw new Error(`tree-sitter failed to parse ${lang} source`);
  try {
    return fn(tree.rootNode, tree);
  } finally {
    tree.delete();
  }
}

/** Non-null named children of a node (the typings allow nulls). */
export function namedChildren(node: SyntaxNode): SyntaxNode[] {
  return node.namedChildren.filter((c): c is SyntaxNode => c !== null);
}

/** 1-based inclusive line range of a node. */
export function lineRange(node: SyntaxNode): { start: number; end: number } {
  return { start: node.startPosition.row + 1, end: node.endPosition.row + 1 };
}
