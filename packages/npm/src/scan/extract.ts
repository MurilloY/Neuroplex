import { extractPython } from './extractors/python.js';
import { extractTypeScript } from './extractors/typescript.js';
import { withTree } from './parser.js';
import { emptyExtraction, type FileExtraction, type LanguageId } from './types.js';

/** Parses one file and extracts its symbols, imports, calls and heritage. */
export async function extractSource(source: string, lang: LanguageId): Promise<FileExtraction> {
  if (lang === 'markdown') return emptyExtraction(); // documents are file nodes only
  return withTree(source, lang, (root) =>
    lang === 'python' ? extractPython(root) : extractTypeScript(root, lang),
  );
}
