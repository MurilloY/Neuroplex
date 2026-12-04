/**
 * Hallucination check: every file path and code identifier an answer cites (in `code spans`, or a
 * bare path like erpnext/stock/utils.py) is looked up in the project checkout. A citation is
 * hallucinated when the file does not exist or the identifier appears nowhere in the code.
 * Shortened citations (`buying/.../services/status.py`, `..._for_inward`) are valid when some
 * real path or identifier fits them.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const TEXT = /\.(py|js|mjs|cjs|ts|tsx|jsx|vue|json|md|html|txt|csv|toml|yml|yaml|cfg|ini|sql|css|scss)$/i;
const EXT = 'py|js|mjs|cjs|ts|tsx|jsx|vue|json|md|html|txt|csv|toml|yml|yaml|css|scss';
const PATH = new RegExp(`(?:[\\w.-]+/)+[\\w.-]+\\.(?:${EXT})\\b|\\b[\\w-]+\\.(?:${EXT})\\b`, 'g');

/** Paths and identifiers of a checkout, built once. */
export function buildIndex(project) {
  const files = execFileSync('git', ['ls-files'], { cwd: project, maxBuffer: 1 << 28, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  const paths = new Set();
  for (const f of files) {
    const parts = f.split('/');
    // every suffix: "doctype/sales_invoice/sales_invoice.py" and "sales_invoice.py" both match
    for (let i = 0; i < parts.length; i++) paths.add(parts.slice(i).join('/'));
    // directories too ("erpnext/regional/")
    for (let i = 1; i < parts.length; i++) for (let j = 0; j < i; j++) paths.add(parts.slice(j, i).join('/'));
  }
  const words = new Set();
  for (const f of files) {
    if (!TEXT.test(f)) continue;
    let text;
    try {
      text = readFileSync(join(project, f), 'utf8');
    } catch {
      continue;
    }
    for (const w of text.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? []) words.add(w);
  }
  return { files, paths, words };
}

/** Looks like code, not an English word: has an underscore, inner capital or digit, or is called. */
const codeish = (w) => /_|[a-z][A-Z]|\d/.test(w) || /^[A-Z][a-z]+[A-Z]/.test(w);

export function checkCitations(answer, index) {
  const text = String(answer ?? '');
  const cited = new Map(); // citation -> ok
  const checkPath = (p) => {
    const clean = p.replace(/^\.?\//, '').replace(/\/$/, '');
    if (!/(^|\/)\.{3,}(\/|$)/.test(clean)) return index.paths.has(clean);
    // "a/.../b.py": one or more directories left out
    const pattern = clean
      .split('/')
      .map((s) => (/^\.{3,}$/.test(s) ? '(?:[^/]+/)*[^/]+' : s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
      .join('/');
    const re = new RegExp(`(^|/)${pattern}$`);
    return index.files.some((file) => re.test(file));
  };
  for (const p of text.match(PATH) ?? []) {
    if (/^https?:/.test(p) || p.includes('://')) continue;
    cited.set(`path:${p}`, checkPath(p));
  }
  for (const [, span] of text.matchAll(/`([^`\n]{2,160})`/g)) {
    if (PATH.test(span)) {
      PATH.lastIndex = 0;
      continue; // already counted as a path
    }
    PATH.lastIndex = 0;
    // `erpnext.setup.utils.get_exchange_rate`, `Foo.bar()`, `get_items(self)`: check each code-like part
    const head = span.split(/[\s(=:,[{]/)[0];
    if (/^(\.{3,}|…)\w/.test(head)) {
      // "..._for_inward": the visible end of a longer identifier
      const tail = head.replace(/^(\.{3,}|…)/, '').split('.')[0];
      if (tail.length > 3) cited.set(`name:${head}`, [...index.words].some((w) => w.endsWith(tail)));
      continue;
    }
    const parts = head.split('.').filter((w) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(w));
    const names = parts.filter((w) => codeish(w) && w.length > 3);
    if (!names.length) continue;
    cited.set(`name:${head}`, names.every((w) => index.words.has(w)));
  }
  const all = [...cited.entries()];
  return { citations: all.length, invalid: all.filter(([, ok]) => !ok).map(([c]) => c) };
}
