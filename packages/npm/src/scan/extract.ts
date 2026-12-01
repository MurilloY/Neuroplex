import { attachDocs } from './docs.js';
import { extractCSharp } from './extractors/csharp.js';
import { extractPython } from './extractors/python.js';
import { extractTypeScript } from './extractors/typescript.js';
import { withTree } from './parser.js';
import { emptyExtraction, type FileExtraction, type LanguageId } from './types.js';

/** Parses one file and extracts its symbols, imports, calls, heritage, HTTP data and docs. */
export async function extractSource(source: string, lang: LanguageId): Promise<FileExtraction> {
  // Documents have no symbols; their title, intro and sections become the file's doc.
  if (lang === 'markdown') return attachDocs(source, emptyExtraction(), lang);
  const extraction = await withTree(source, lang, (root) => {
    if (lang === 'python') return extractPython(root);
    if (lang === 'csharp') return extractCSharp(root);
    return extractTypeScript(root, lang);
  });
  return attachDocs(source, extraction, lang);
}
