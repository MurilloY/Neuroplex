import { extractPython } from './extractors/python.js';
import { extractTypeScript } from './extractors/typescript.js';
import { withTree } from './parser.js';
import type { FileExtraction, LanguageId } from './types.js';

/** Parses one file and extracts its symbols, imports, calls and heritage. */
export function extractSource(source: string, lang: LanguageId): Promise<FileExtraction> {
  return withTree(source, lang, (root) =>
    lang === 'python' ? extractPython(root) : extractTypeScript(root, lang),
  );
}
