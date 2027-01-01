import type { GraphNode, NodeType } from '../graph/schema.js';

/**
 * Full-text search over graph nodes, kept in memory (no native SQLite needed).
 *
 * BM25 per field over an inverted index, with prefix expansion through a
 * sorted term list, a coordination factor for multi-term queries, and
 * bonuses for exact name / path matches.
 */

export interface SearchOptions {
  /** Restrict results to these node types. */
  types?: readonly NodeType[];
  /** Maximum number of hits (default 20). */
  limit?: number;
}

export interface SearchHit {
  id: string;
  score: number;
}

// English + Portuguese stopwords (accent-folded, lowercase); single characters are dropped anyway.
const STOPWORDS = new Set([
  'the', 'an', 'of', 'in', 'to', 'for', 'and', 'or', 'is', 'where', 'what', 'how', 'which', 'does', 'do',
  'os', 'as', 'de', 'da', 'em', 'para', 'onde', 'como', 'que', 'qual',
]);

/** Field order: name, path, tags, summary, kind/type words. */
const FIELD_WEIGHTS = [3, 1.5, 2, 1, 0.5] as const;
const FIELD_COUNT = FIELD_WEIGHTS.length;
const K1 = 1.2;
const B = 0.75;
const PREFIX_FACTOR = 0.5;
const MIN_PREFIX_LEN = 3;
const MAX_PREFIX_EXPANSIONS = 256;
const DEFAULT_LIMIT = 20;
// Per-field tfs are packed into one int (5 fields x 6 bits); BM25 saturates long before 63.
const TF_BITS = 6;
const TF_MAX = (1 << TF_BITS) - 1;

const NON_ASCII = /[^\x00-\x7f]/;

const isUpper = (c: number): boolean => c >= 65 && c <= 90;
const isLower = (c: number): boolean => c >= 97 && c <= 122;
const isDigit = (c: number): boolean => c >= 48 && c <= 57;

const stripMarks = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '');

/** Accent folding: `autenticação` -> `autenticacao`. */
export function foldAccents(text: string): string {
  return NON_ASCII.test(text) ? stripMarks(text) : text;
}

/** Light suffix stripping so plurals and simple verb forms share a stem. */
export function stem(token: string): string {
  const lastChar = token.charCodeAt(token.length - 1);
  // Every rule below needs a word ending in s, g, d or e.
  if (lastChar !== 115 && lastChar !== 103 && lastChar !== 100 && lastChar !== 101) return token;
  for (let i = 0; i < token.length; i++) if (!isLower(token.charCodeAt(i))) return token;
  let t = token;
  if (t.length > 4 && t.endsWith('ies')) t = `${t.slice(0, -3)}y`;
  else if (/(?:ss|x|z|ch|sh)es$/.test(t)) t = t.slice(0, -2);
  else if (t.length > 3 && t.endsWith('s') && !/(?:ss|us|is)$/.test(t)) t = t.slice(0, -1);

  if (t.length >= 7 && t.endsWith('ing')) t = t.slice(0, -3);
  else if (t.length >= 6 && t.endsWith('ed')) t = t.slice(0, -2);

  if (t.length >= 4 && t.endsWith('e')) t = t.slice(0, -1);
  return t;
}

function pushToken(raw: string, out: string[]): void {
  // Every stopword is at most 5 chars; skip the Set lookup for longer words.
  if (raw.length >= 2 && (raw.length > 5 || !STOPWORDS.has(raw))) out.push(stem(raw));
}

/** ASCII fast path of the word splitter (same rules as the Unicode regexes below, much faster). */
function tokenizeAscii(s: string, out: string[]): void {
  let start = -1;
  for (let i = 0; i <= s.length; i++) {
    const c = i < s.length ? s.charCodeAt(i) : 0;
    if (!isUpper(c) && !isLower(c) && !isDigit(c)) {
      if (start >= 0 && i - start >= 2) pushToken(s.slice(start, i).toLowerCase(), out);
      start = -1;
    } else if (start < 0) {
      start = i;
    } else if (isUpper(c) && (!isUpper(s.charCodeAt(i - 1)) || isLower(s.charCodeAt(i + 1)))) {
      // camelCase boundary (fooBar) or end of an acronym (XMLParser)
      if (i - start >= 2) pushToken(s.slice(start, i).toLowerCase(), out);
      start = i;
    }
  }
}

function tokenizeUnicode(s: string, out: string[]): void {
  const words = stripMarks(s)
    .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u);
  for (const word of words) pushToken(word, out);
}

/** Tokenizer shared by documents and queries. */
export function tokenize(text: string): string[] {
  const out: string[] = [];
  if (NON_ASCII.test(text)) tokenizeUnicode(text, out);
  else tokenizeAscii(text, out);
  return out;
}

const kindTokenCache = new Map<string, string[]>();

function kindTokens(node: GraphNode): string[] {
  const key = node.kind ? `${node.type} ${node.kind}` : node.type;
  let tokens = kindTokenCache.get(key);
  if (!tokens) kindTokenCache.set(key, (tokens = tokenize(key)));
  return tokens;
}

const normalizeExact = (text: string): string => foldAccents(text).trim().toLowerCase();

const normalizePath = (text: string): string =>
  normalizeExact(text).replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');

function fieldTokens(node: GraphNode): string[][] {
  return [
    tokenize(node.name),
    node.path ? tokenize(node.path) : [],
    (node.tags ?? []).flatMap(tokenize),
    tokenize([node.summary, node.doc].filter(Boolean).join(' ')),
    kindTokens(node),
  ];
}

/** Where a term's entries are in the index's flat arrays. */
interface Postings {
  start: number;
  end: number;
}

/** Score desc, then id asc. */
const compareHits = (a: SearchHit, b: SearchHit): number =>
  b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Keeps `top` sorted and at most `k` long; avoids sorting every candidate. */
function insertTopK(top: SearchHit[], hit: SearchHit, k: number): void {
  const last = top[top.length - 1];
  if (top.length >= k && last && compareHits(hit, last) >= 0) return;
  let lo = 0;
  let hi = top.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (compareHits(top[mid] as SearchHit, hit) <= 0) lo = mid + 1;
    else hi = mid;
  }
  top.splice(lo, 0, hit);
  if (top.length > k) top.pop();
}

function addTo(map: Map<string, number[]>, key: string, doc: number): void {
  const list = map.get(key);
  if (list) list.push(doc);
  else map.set(key, [doc]);
}

/** A typed array that doubles when full. */
class GrowingArray {
  values = new Uint32Array(3 * 1024);
  length = 0;

  push(a: number, b: number, c: number): void {
    if (this.length + 3 > this.values.length) {
      const bigger = new Uint32Array(this.values.length * 2);
      bigger.set(this.values);
      this.values = bigger;
    }
    this.values[this.length++] = a;
    this.values[this.length++] = b;
    this.values[this.length++] = c;
  }
}

export class SearchIndex {
  private readonly ids: string[] = [];
  private readonly types: NodeType[] = [];
  private readonly postings = new Map<string, Postings>();
  /** Every term's documents, one term after the other: two flat arrays take a fraction of two arrays per term. */
  private readonly docs: Uint32Array;
  /** Per-field term frequencies of each entry in `docs`, TF_BITS bits per field. */
  private readonly tfs: Uint32Array;
  /** Sorted index terms, for prefix lookups. */
  private readonly terms: string[];
  /** Precomputed BM25 length normalization, K1 * (1 - B + B * len / avgLen), per doc and field. */
  private readonly norms: Float64Array;
  private readonly byName = new Map<string, number[]>();
  private readonly byLastSegment = new Map<string, number[]>();
  private readonly byPath = new Map<string, number[]>();

  constructor(nodes: Iterable<GraphNode>) {
    const lengths: number[] = [];
    const totals = new Array<number>(FIELD_COUNT).fill(0);
    // Entries in document order: term number, document and frequencies. Grouped by term below.
    const entries = new GrowingArray();
    const termIds = new Map<string, number>();
    const sizes: number[] = [];

    for (const node of nodes) {
      const doc = this.ids.length;
      this.ids.push(node.id);
      this.types.push(node.type);
      this.indexExact(node, doc);

      const counts = new Map<string, number>(); // term -> packed per-field tfs
      const fields = fieldTokens(node);
      for (let field = 0; field < FIELD_COUNT; field++) {
        const tokens = fields[field] ?? [];
        lengths.push(tokens.length);
        totals[field] = (totals[field] ?? 0) + tokens.length;
        const shift = field * TF_BITS;
        for (const token of tokens) {
          const packed = counts.get(token) ?? 0;
          if (((packed >>> shift) & TF_MAX) < TF_MAX) counts.set(token, packed + (1 << shift));
        }
      }
      for (const [term, packed] of counts) {
        let id = termIds.get(term);
        if (id === undefined) termIds.set(term, (id = sizes.push(0) - 1));
        sizes[id]!++;
        entries.push(id, doc, packed);
      }
    }

    const next = new Uint32Array(sizes.length);
    let at = 0;
    for (const [term, id] of termIds) {
      next[id] = at;
      this.postings.set(term, { start: at, end: (at += sizes[id]!) });
    }
    this.docs = new Uint32Array(at);
    this.tfs = new Uint32Array(at);
    for (let i = 0; i < entries.length; i += 3) {
      const slot = next[entries.values[i]!]!++;
      this.docs[slot] = entries.values[i + 1]!;
      this.tfs[slot] = entries.values[i + 2]!;
    }

    const n = this.ids.length;
    const avg = totals.map((t) => (n > 0 && t > 0 ? t / n : 1));
    this.norms = new Float64Array(lengths.length);
    for (let i = 0; i < lengths.length; i++) {
      this.norms[i] = K1 * (1 - B + (B * (lengths[i] ?? 0)) / (avg[i % FIELD_COUNT] ?? 1));
    }
    this.terms = [...this.postings.keys()].sort();
  }

  search(query: string, options: SearchOptions = {}): SearchHit[] {
    const terms = [...new Set(tokenize(query))];
    const limit = options.limit ?? DEFAULT_LIMIT;
    if (terms.length === 0 || limit <= 0) return [];
    const allowed = options.types && options.types.length > 0 ? new Set(options.types) : null;
    const accepts = (doc: number): boolean => !allowed || allowed.has(this.types[doc] as NodeType);

    const n = this.ids.length;
    const totals = new Float64Array(n);
    const matched = new Uint16Array(n);
    const best = new Float64Array(n);
    const candidates: number[] = [];
    for (const term of terms) {
      const lists: [Postings, number][] = [];
      const exact = this.postings.get(term);
      if (exact) lists.push([exact, 1]);
      if (term.length >= MIN_PREFIX_LEN) {
        for (const expansion of this.prefixTerms(term)) {
          const p = this.postings.get(expansion);
          if (p && expansion !== term) lists.push([p, PREFIX_FACTOR]);
        }
      }
      // One idf per query term (df = docs matched by the term or any expansion),
      // so a rare expansion cannot outrank an exact hit in the same field.
      const idf = this.idf(lists);
      // Keep only the best match per doc for this term, so many prefix
      // expansions cannot inflate a single term's contribution.
      const touched: number[] = [];
      for (const [p, factor] of lists) this.scorePostings(p, idf * factor, best, touched, accepts);
      for (const doc of touched) {
        if (matched[doc] === 0) candidates.push(doc);
        totals[doc] = (totals[doc] ?? 0) + (best[doc] ?? 0);
        matched[doc] = (matched[doc] ?? 0) + 1;
        best[doc] = 0;
      }
    }

    const scores = new Map<number, number>();
    let maxBase = 0;
    for (const doc of candidates) {
      const coord = ((matched[doc] ?? 0) / terms.length) ** 2;
      const base = (totals[doc] ?? 0) * coord;
      scores.set(doc, base);
      if (base > maxBase) maxBase = base;
    }

    // Exact matches are lifted above every non-bonus hit by a multiple of the top base score.
    const tiers = this.exactTiers(query, accepts);
    for (const doc of tiers.keys()) if (!scores.has(doc)) scores.set(doc, 0);
    const top: SearchHit[] = [];
    for (const [doc, base] of scores) {
      const score = base + (tiers.get(doc) ?? 0) * (maxBase + 1);
      if (score > 0) insertTopK(top, { id: this.ids[doc] as string, score }, limit);
    }
    return top;
  }

  private indexExact(node: GraphNode, doc: number): void {
    const name = normalizeExact(node.name);
    addTo(this.byName, name, doc);
    if (node.type === 'symbol') {
      const dot = name.lastIndexOf('.');
      if (dot >= 0 && dot < name.length - 1) addTo(this.byLastSegment, name.slice(dot + 1), doc);
    }
    // Symbols share their file's path; only the file/module/etc. itself gets the path bonus.
    if (node.path && node.type !== 'symbol') addTo(this.byPath, normalizePath(node.path), doc);
  }

  private exactTiers(query: string, accepts: (doc: number) => boolean): Map<number, number> {
    const tiers = new Map<number, number>();
    const bump = (docs: Iterable<number>): void => {
      for (const doc of docs) if (accepts(doc)) tiers.set(doc, (tiers.get(doc) ?? 0) + 1);
    };
    const q = normalizeExact(query);
    bump(new Set([...(this.byName.get(q) ?? []), ...(this.byLastSegment.get(q) ?? [])]));
    bump(this.byPath.get(normalizePath(query)) ?? []);
    return tiers;
  }

  private idf(lists: [Postings, number][]): number {
    let df = lists[0] ? lists[0][0].end - lists[0][0].start : 0;
    if (lists.length > 1) {
      const seen = new Uint8Array(this.ids.length);
      df = 0;
      for (const [p] of lists) {
        for (let i = p.start; i < p.end; i++) {
          const doc = this.docs[i]!;
          if (seen[doc] === 0) {
            seen[doc] = 1;
            df++;
          }
        }
      }
    }
    return Math.log(1 + (this.ids.length - df + 0.5) / (df + 0.5));
  }

  private scorePostings(
    p: Postings,
    idf: number,
    best: Float64Array,
    touched: number[],
    accepts: (doc: number) => boolean,
  ): void {
    for (let i = p.start; i < p.end; i++) {
      const doc = this.docs[i] as number;
      if (!accepts(doc)) continue;
      const packed = this.tfs[i] as number;
      let s = 0;
      for (let f = 0; f < FIELD_COUNT; f++) {
        const tf = (packed >>> (f * TF_BITS)) & TF_MAX;
        if (tf > 0) s += (FIELD_WEIGHTS[f] as number) * ((tf * (K1 + 1)) / (tf + (this.norms[doc * FIELD_COUNT + f] as number)));
      }
      s *= idf;
      const prev = best[doc] as number;
      if (prev === 0) touched.push(doc);
      if (s > prev) best[doc] = s;
    }
  }

  private *prefixTerms(prefix: string): Generator<string> {
    let lo = 0;
    let hi = this.terms.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if ((this.terms[mid] as string) < prefix) lo = mid + 1;
      else hi = mid;
    }
    for (let i = lo; i < this.terms.length && i - lo < MAX_PREFIX_EXPANSIONS; i++) {
      const term = this.terms[i] as string;
      if (!term.startsWith(prefix)) return;
      yield term;
    }
  }
}
