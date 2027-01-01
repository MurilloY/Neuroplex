import type { FileExtraction, LanguageId } from './types.js';

/**
 * Documentation already written in the code, attached to symbols and files as
 * the structural `doc` field: C# XML comments (`/// <summary>`), JSDoc/TSDoc,
 * KDoc, Doxygen, `//` and `#` comment blocks right above a declaration, Python docstrings, and
 * for Markdown files their title, opening paragraph and section headings.
 *
 * This makes a freshly scanned brain searchable by meaning before any AI
 * enrichment. It is text-based (no grammar needed) and deliberately conservative.
 */

export const MAX_DOC = 300;
export const MAX_FILE_DOC = 600;

/** Fills `doc` on symbols (and `fileDoc`) from the source text. */
export function attachDocs(source: string, extraction: FileExtraction, lang: LanguageId): FileExtraction {
  if (lang === 'markdown') {
    const doc = markdownDoc(source);
    if (doc) extraction.fileDoc = doc;
    return extraction;
  }
  const lines = docLines(source.split(/\r?\n/), lang);
  for (const symbol of extraction.symbols) {
    const doc =
      (lang === 'python' ? pythonDocstring(lines, symbol.range.start, symbol.range.end) : undefined) ??
      commentAbove(lines, symbol.range.start, lang) ??
      leadingComment(lines, symbol.range.start, symbol.range.end, lang);
    // An extractor may already have set a doc (e.g. a constant's value): keep it after the comment.
    if (doc) symbol.doc = symbol.doc ? `${doc} ${symbol.doc}` : doc;
  }
  const header = fileHeaderComment(lines, lang);
  if (header) extraction.fileDoc = header;
  return extraction;
}

/** Languages whose comments start with `#`. */
const HASH_COMMENTS: ReadonlySet<LanguageId> = new Set(['python', 'ruby']);

/** Rewrites comment styles the rules below don't know into ones they do, line by line. */
function docLines(lines: string[], lang: LanguageId): string[] {
  // Ruby directives (`# frozen_string_literal: true`, `# rubocop:disable X`) are not documentation.
  if (lang === 'ruby') return lines.map((l) => l.replace(/^\s*#\s*(-\*-|(frozen_string_literal|encoding|typed|warn_indent|rubocop:\w+):?\s).*$|:nodoc:.*$/, ''));
  if (lang !== 'c' && lang !== 'cpp') return lines;
  let inBlock = false;
  return lines.map((line) => {
    let l = line;
    // Block comments without a leading `*` on each line.
    if (inBlock && !/^\s*\*/.test(l)) l = ` * ${l}`;
    if (/^\s*\/\*/.test(line)) inBlock = true;
    if (line.includes('*/')) inBlock = false;
    // Doxygen: `//!`, `/*!`, `///<`, and commands written `\brief` or `@brief`.
    return l
      .replace(/^(\s*)(\/\/[/!]|\/\*[*!])<?/, (_, indent: string, mark: string) => indent + (mark.startsWith('//') ? '///' : '/**'))
      .replace(/^(\s*(?:\/\/\/|\/\*\*|\*)\s*)[\\@](?:brief|details|short)\b\s*/, '$1')
      .replace(/^(\s*(?:\/\/\/|\/\*\*|\*)\s*)\\(?=[a-z]+\b)/, '$1@');
  });
}

// ── Comments above a declaration ─────────────────────────────────────

const COMMENT_LINE = /^\s*(\/\/\/?|\*\/?|\/\*\*?|#(?!region|endregion|if|else|elif|endif|pragma|define|nullable)(?!!))/;
const SKIPPABLE = /^\s*(\[.*\]|@[\w.]+(\(.*\))?)\s*$/; // C# attributes and decorators left out of the range

/** The comment block that ends right above `startLine` (1-based), or undefined. */
export function commentAbove(lines: string[], startLine: number, lang: LanguageId): string | undefined {
  let i = startLine - 2;
  while (i >= 0 && SKIPPABLE.test(lines[i]!)) i--;
  const block: string[] = [];
  for (; i >= 0; i--) {
    const line = lines[i]!;
    if (!COMMENT_LINE.test(line)) break;
    if (HASH_COMMENTS.has(lang) !== /^\s*#/.test(line)) break; // `#` is only a comment in Python and Ruby
    block.unshift(line);
  }
  return block.length ? clean(block.join('\n'), MAX_DOC) : undefined;
}

/**
 * A comment block at the start of a symbol's own range, for extractors whose
 * ranges include doc comments (Rust `///` before `#[attr]` and the item).
 */
function leadingComment(lines: string[], start: number, end: number, lang: LanguageId): string | undefined {
  if (HASH_COMMENTS.has(lang)) return undefined;
  const block: string[] = [];
  for (let i = start - 1; i < Math.min(end, lines.length); i++) {
    const line = lines[i]!;
    if (SKIPPABLE.test(line) || /^\s*#\[.*\]\s*$/.test(line)) continue;
    if (!COMMENT_LINE.test(line) || /^\s*#/.test(line)) break;
    block.push(line);
  }
  return block.length ? clean(block.join('\n'), MAX_DOC) : undefined;
}

/** A license/overview comment at the very top of a file (after imports are not considered). */
function fileHeaderComment(lines: string[], lang: LanguageId): string | undefined {
  let i = 0;
  while (i < lines.length && /^\s*(#!|$)/.test(lines[i]!)) i++;
  if (lang === 'python') {
    const doc = docstringAt(lines, i);
    if (doc) return clean(doc, MAX_FILE_DOC);
  }
  const block: string[] = [];
  for (; i < lines.length && COMMENT_LINE.test(lines[i]!); i++) {
    if (!HASH_COMMENTS.has(lang) && /^\s*#/.test(lines[i]!)) break;
    block.push(lines[i]!);
  }
  const text = block.length ? clean(block.join('\n'), MAX_FILE_DOC) : undefined;
  // Skip license boilerplate and tool directives.
  if (!text || /copyright|license|eslint|@ts-|prettier|auto-?generated/i.test(text)) return undefined;
  return text;
}

// ── Python docstrings ────────────────────────────────────────────────

function pythonDocstring(lines: string[], start: number, end: number): string | undefined {
  // Find the end of the `def`/`class` header (the line ending with ':'), then the docstring.
  let header = false;
  for (let i = start - 1; i < Math.min(end, lines.length); i++) {
    header ||= /^\s*(async\s+)?(def|class)\b/.test(lines[i]!);
    // The header ends at the first line (from `def`/`class` on) that ends with ':'.
    if (header && /:\s*(#.*)?$/.test(lines[i]!)) {
      let j = i + 1;
      while (j < lines.length && !lines[j]!.trim()) j++;
      const doc = docstringAt(lines, j);
      return doc ? clean(doc, MAX_DOC) : undefined;
    }
  }
  return undefined;
}

function docstringAt(lines: string[], i: number): string | undefined {
  const first = lines[i]?.trim();
  const m = first?.match(/^[rRuUbB]?("""|''')/);
  if (!first || !m) return undefined;
  const quote = m[1]!;
  const rest = first.slice(first.indexOf(quote) + 3);
  if (rest.includes(quote)) return rest.slice(0, rest.indexOf(quote));
  const parts = [rest];
  for (let j = i + 1; j < lines.length; j++) {
    const line = lines[j]!;
    if (line.includes(quote)) {
      parts.push(line.slice(0, line.indexOf(quote)));
      return parts.join('\n');
    }
    parts.push(line);
  }
  return undefined;
}

// ── Markdown ─────────────────────────────────────────────────────────

/** `Title — opening paragraph. Sections: A; B; C`. */
export function markdownDoc(source: string): string | undefined {
  const lines = source.replace(/^---\n[\s\S]*?\n---\n/, '').split(/\r?\n/);
  let title: string | undefined;
  const headings: string[] = [];
  let paragraph: string[] = [];
  let paragraphDone = false;
  let inCode = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      if (h[1] === '#' && !title) title = stripInline(h[2]!);
      else if (headings.length < 15) headings.push(stripInline(h[2]!));
      if (paragraph.length) paragraphDone = true;
      continue;
    }
    if (!paragraphDone) {
      if (!line || /^(<|!\[|\||>|[-*_]{3,}$)/.test(line)) {
        if (paragraph.length) paragraphDone = true;
        continue;
      }
      paragraph.push(line.replace(/^[-*+]\s+|^\d+\.\s+/, ''));
    }
  }
  const parts: string[] = [];
  const intro = paragraph.length ? clean(stripInline(paragraph.join(' ')), MAX_DOC) : undefined;
  if (title) parts.push(intro ? `${title} — ${intro}` : title);
  else if (intro) parts.push(intro);
  if (headings.length) parts.push(`Sections: ${headings.join('; ')}`);
  const doc = parts
    .reduce((text, part) => (text ? `${text}${/[.!?…]$/.test(text) ? '' : '.'} ${part}` : part), '')
    .slice(0, MAX_FILE_DOC)
    .trim();
  return doc || undefined;
}

const stripInline = (s: string): string =>
  s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]+/g, '')
    .trim();

// ── Cleaning ─────────────────────────────────────────────────────────

/** Removes comment markers and doc-comment markup, and keeps the first sentences up to `max` chars. */
export function clean(text: string, max: number): string | undefined {
  let t = text
    .split('\n')
    .map((l) => l.replace(/^\s*(\/\/\/?|\/\*\*?|\*\/|\*|#)\s?/, '').replace(/\*\/\s*$/, ''))
    .join('\n');
  // C# XML docs: keep <summary> when present, and turn references into plain names.
  const summary = t.match(/<summary>([\s\S]*?)<\/summary>/i);
  if (summary) t = summary[1]!;
  t = t
    .replace(/<(see|seealso|paramref|typeparamref)\s+(cref|name|langword)="([^"]+)"\s*\/>/gi, '$3')
    .replace(/<\/?[a-z][^>]*>/gi, ' ');
  // JSDoc/TSDoc: drop the tag section (@param, @returns…).
  t = t
    .split('\n')
    .filter((l) => !/^\s*@\w+/.test(l))
    .join(' ')
    .replace(/\{@link\s+([^}|\s]+)[^}]*\}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length < 3 || /^[-=*_#\s]+$/.test(t)) return undefined;
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sentence = cut.lastIndexOf('. ');
  return (sentence > max / 2 ? cut.slice(0, sentence + 1) : `${cut.trimEnd()}…`).trim();
}
