import { attachDocs } from './docs.js';
import { extractCpp, prepareCpp } from './extractors/cpp.js';
import { extractCSharp } from './extractors/csharp.js';
import { extractGo } from './extractors/go.js';
import { extractJava } from './extractors/java.js';
import { extractKotlin } from './extractors/kotlin.js';
import { extractPhp } from './extractors/php.js';
import { extractRuby } from './extractors/ruby.js';
import { extractRust } from './extractors/rust.js';
import { extractPython } from './extractors/python.js';
import { extractTypeScript } from './extractors/typescript.js';
import { withTree } from './parser.js';
import { emptyExtraction, type FileExtraction, type LanguageId } from './types.js';

/** Parses one file and extracts its symbols, imports, calls, heritage, HTTP data and docs. */
export async function extractSource(source: string, lang: LanguageId): Promise<FileExtraction> {
  // Documents have no symbols; their title, intro and sections become the file's doc.
  if (lang === 'markdown') return attachDocs(source, emptyExtraction(), lang);
  if (lang === 'c' || lang === 'cpp') {
    const prepared = prepareCpp(source);
    const extraction = await withTree(prepared.text, lang, (root) => extractCpp(root, lang, prepared.routes));
    return attachDocs(source, extraction, lang);
  }
  const extraction = await withTree(source, lang, (root) => {
    if (lang === 'python') return extractPython(root);
    if (lang === 'csharp') return extractCSharp(root);
    if (lang === 'java') return extractJava(root);
    if (lang === 'go') return extractGo(root);
    if (lang === 'rust') return extractRust(root);
    if (lang === 'php') return extractPhp(root);
    if (lang === 'kotlin') return extractKotlin(root);
    if (lang === 'ruby') return extractRuby(root);
    return extractTypeScript(root, lang);
  });
  return attachDocs(source, extraction, lang);
}
