import { type FileLinks, Reachability } from './file-links.js';
import type { ExtractedSymbol, FileExtraction, LanguageId } from './types.js';

interface SourceFile {
  path: string;
  language: LanguageId;
  extraction: FileExtraction;
}

/**
 * C and C++ declare a function or member in a header and define it in a source file. Extractors
 * see one file at a time, so both are reported. This pass keeps one symbol: the definition wins,
 * takes the header's doc comment when it has none of its own, and remembers the declaring headers.
 *
 * A definition matches a declaration of the same qualified name when its file includes the header
 * (directly or not) or sits next to it with the same name. A declaration nobody defines (pure virtual, or
 * implemented elsewhere) stays.
 */
export function mergeDeclarations<T extends SourceFile>(files: readonly T[], links: FileLinks): T[] {
  const definitions = new Map<string, { path: string; symbol: ExtractedSymbol }[]>();
  let declarations = 0;
  for (const file of files) {
    if (file.language !== 'c' && file.language !== 'cpp') continue;
    for (const symbol of file.extraction.symbols) {
      if (symbol.kind !== 'function' && symbol.kind !== 'method') continue;
      if (symbol.declaration) declarations++;
      else definitions.set(symbol.name, [...(definitions.get(symbol.name) ?? []), { path: file.path, symbol }]);
    }
  }
  if (!declarations) return [...files];

  const reach = new Reachability(links);
  /** Definition → what its headers add. */
  const merged = new Map<ExtractedSymbol, { doc?: string; headers: string[]; exported: boolean }>();
  const dropped = new Set<ExtractedSymbol>();
  for (const file of files) {
    for (const symbol of file.extraction.symbols) {
      if (!symbol.declaration) continue;
      // A `static` function elsewhere is a namesake, not the definition.
      const others = (definitions.get(symbol.name) ?? []).filter(
        (def) => def.path !== file.path && (symbol.name.includes('.') || def.symbol.exported),
      );
      const including = others.filter((def) => reach.from(def.path).has(file.path));
      const sibling = (def: { path: string }): boolean => stem(def.path) === stem(file.path);
      for (const def of including.length ? including : others.filter(sibling)) {
        dropped.add(symbol);
        const extra = merged.get(def.symbol) ?? { headers: [], exported: false };
        extra.headers.push(file.path);
        extra.exported ||= symbol.exported;
        if (symbol.doc) extra.doc ??= symbol.doc;
        merged.set(def.symbol, extra);
      }
    }
  }
  if (!dropped.size) return [...files];

  return files.map((file) => {
    if (!file.extraction.symbols.some((s) => dropped.has(s) || merged.has(s))) return file;
    const symbols = file.extraction.symbols
      .filter((s) => !dropped.has(s))
      .map((s) => {
        const extra = merged.get(s);
        if (!extra) return s;
        const doc = s.doc ?? extra.doc;
        return { ...s, exported: extra.exported, declaredIn: extra.headers, ...(doc && { doc }) };
      });
    return { ...file, extraction: { ...file.extraction, symbols } };
  });
}

/** `src/db.h` and `src/db.cc` → `src/db`. */
const stem = (path: string): string => path.replace(/\.[^./]+$/, '');
