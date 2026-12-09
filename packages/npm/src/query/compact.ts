import { indexedVersion } from '../config/config.js';
import { graphStats } from '../brain/stats.js';
import type { Graph } from '../graph/graph.js';
import type { EdgeType, GraphNode } from '../graph/schema.js';
import type { Brain } from './brain.js';
import {
  explain,
  findPath,
  flowSteps,
  impact,
  neighbors,
  projectNode,
  ref,
  type EdgeGroup,
  type NodeRef,
} from './queries.js';
import { tokenize } from './search.js';
import { readNodeSource } from './source.js';

/**
 * Compact text renderings of brain queries, shared by the CLI and the MCP
 * server. Text instead of JSON keeps assistant context small: no repeated keys,
 * short handles (`path#Symbol`) that every tool accepts back, and capped lists.
 */

const short = (text: string, max: number): string => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** `crud.py#authenticate`-style handle every tool accepts as an `id`. */
export function handle(n: Pick<NodeRef, 'id' | 'type' | 'path' | 'name'>): string {
  if (n.type === 'symbol') return n.id.slice('symbol:'.length);
  if (n.type === 'file' || n.type === 'module') return n.path ?? n.name;
  return n.id;
}

/** `authenticate [function] backend/app/crud.py:45 (stale)`. */
export function label(r: NodeRef): string {
  const kind = r.kind ?? r.type;
  if (r.type === 'symbol') return `${r.name} [${kind}] ${r.path}${r.lines ? `:${r.lines.split('-')[0]}` : ''}${r.stale ? ' (stale)' : ''}`;
  if (r.type === 'file' || r.type === 'module') return `${r.path ?? r.name} [${kind}]${r.stale ? ' (stale)' : ''}`;
  return `${r.name} [${kind}]${r.stale ? ' (stale)' : ''}`;
}

const knowledge = (r: NodeRef): string | undefined => r.summary ?? r.doc;

/** A node with its summary (or code doc) on the next line. */
export function line(r: NodeRef, indent = '  ', max = 160): string {
  const text = knowledge(r);
  return `${indent}${label(r)}${text ? `\n${indent}  ${short(text, max)}` : ''}`;
}

const names = (nodes: NodeRef[], max = 6): string =>
  nodes.slice(0, max).map((n) => (n.type === 'symbol' ? n.name : n.path ?? n.name)).join(', ') +
  (nodes.length > max ? `, +${nodes.length - max}` : '');

/** Like `names`, with tests left out and only counted: in a big repository they crowd out the real callers. */
const namesNoTests = (nodes: NodeRef[], max = 6): string => {
  const real = nodes.filter((n) => !isTestRef(n));
  const tests = nodes.length - real.length;
  if (!real.length) return `${tests} test(s)`;
  return names(real, max) + (tests ? ` (+${tests} test${tests > 1 ? 's' : ''})` : '');
};

export function freshness(brain: Brain): string {
  const v = brain.config.repos ? indexedVersion(brain.config) : brain.config.source.indexedCommit?.slice(0, 7);
  return `indexed: ${v ?? 'worktree'}`;
}

// ── overview ─────────────────────────────────────────────────────────

export function overviewText(brain: Brain): string {
  const stats = graphStats(brain.graph, 8);
  const project = projectNode(brain.graph);
  const of = (type: string) => [...brain.graph.nodes()].filter((n) => n.type === type).map(ref);
  const out = [`${brain.config.source.name} (${freshness(brain)})`];
  if (project?.summary) out.push(project.summary);
  out.push(`${Object.entries(stats.nodes).map(([t, n]) => `${n} ${t}`).join(', ')}; ${stats.totalEdges} edges${stats.stale ? `; ${stats.stale} stale` : ''}`);
  const langs = Object.entries(stats.languages).map(([l, n]) => `${l} ${n}`).join(', ');
  if (langs) out.push(`Languages: ${langs}`);
  if (stats.coreModules.length) out.push(`Core modules: ${stats.coreModules.map((r) => `${r.node.path} (${r.count})`).join(', ')}`);
  if (stats.hotSymbols.length) out.push(`Most used: ${stats.hotSymbols.map((r) => `${r.node.name} (${r.count})`).join(', ')}`);
  const concepts = of('concept');
  if (concepts.length) out.push('', 'Concepts:', ...concepts.map((c) => `  ${c.name}${c.summary ? `: ${short(c.summary, 110)}` : ''}`));
  const flows = of('flow');
  if (flows.length) out.push('', 'Flows:', ...flows.map((f) => `  ${f.name}${f.summary ? `: ${short(f.summary, 110)}` : ''}`));
  out.push('', 'Tip: `ask` answers most questions in one call.');
  return out.join('\n');
}

// ── search ───────────────────────────────────────────────────────────

export function searchText(brain: Brain, query: string, limit = 8, types?: GraphNode['type'][]): string {
  const hits = brain.search.search(query, { limit, ...(types && { types }) });
  if (!hits.length) return `No results for "${query}".`;
  return hits
    .map((h, i) => {
      const r = ref(brain.graph.getNode(h.id)!);
      return `${i + 1}. ${label(r)}  id=${handle(r)}${knowledge(r) ? `\n   ${short(knowledge(r)!, 150)}` : ''}`;
    })
    .join('\n');
}

// ── explain ──────────────────────────────────────────────────────────

const EDGE_LABEL: Partial<Record<EdgeType, [outgoing: string, incoming: string]>> = {
  imports: ['imports', 'imported by'],
  calls: ['calls', 'called by'],
  requests: ['HTTP requests', 'requested over HTTP by'],
  depends_on: ['depends on', 'depended on by'],
  extends: ['extends', 'extended by'],
  implements: ['implements', 'implemented by'],
  implements_concept: ['concept', 'members'],
};

function groupLine(title: string, g: EdgeGroup | undefined): string | undefined {
  if (!g?.total) return undefined;
  return `${title} (${g.total}): ${names(g.nodes, 8)}`;
}

export function explainText(brain: Brain, node: GraphNode): string {
  const e = explain(brain.graph, node);
  const out = [label(e.node)];
  if (e.node.summary) out.push(e.node.summary);
  else if (e.node.doc) out.push(`doc: ${e.node.doc}`);
  if (e.parent) out.push(`in: ${handle(e.parent)}`);
  const lines = [
    groupLine('contains', e.children),
    ...Object.entries(e.uses).map(([t, g]) => groupLine(EDGE_LABEL[t as EdgeType]?.[0] ?? t, g)),
    ...Object.entries(e.usedBy).map(([t, g]) => groupLine(EDGE_LABEL[t as EdgeType]?.[1] ?? t, g)),
    e.concepts?.length ? `concepts: ${e.concepts.map((c) => c.name).join(', ')}` : undefined,
    e.flows?.length ? `flows: ${e.flows.map((f) => f.name).join(', ')}` : undefined,
  ].filter((l): l is string => !!l);
  out.push(...lines);
  if (e.node.note) out.push(`note: ${e.node.note}`);
  return out.join('\n');
}

// ── impact / path / neighbors / flow ─────────────────────────────────

export function impactText(brain: Brain, node: GraphNode, depth = 3, limit = 60): string {
  const r = impact(brain.graph, node, depth, limit);
  if (!r.total) return `Nothing in the graph depends on ${label(r.target)}.`;
  const out = [`Changing ${label(r.target)} may affect ${r.total} node(s) in ${r.files} file(s):`];
  for (let d = 1; d <= depth; d++) {
    const level = r.affected.filter((a) => a.depth === d);
    if (level.length) out.push(`depth ${d}: ${level.map((a) => `${label(a)} (via ${a.via})`).join('; ')}`);
  }
  if (r.truncated) out.push(`(first ${r.affected.length} shown)`);
  return out.join('\n');
}

export function pathText(brain: Brain, from: GraphNode, to: GraphNode): string {
  const r = findPath(brain.graph, from, to);
  if (!r.found) return `No dependency path between ${handle(ref(from))} and ${handle(ref(to))}.`;
  const steps = r.steps.map((s, i) => `${i === 0 ? '' : `--${s.edge}--> `}${label(s.node)}`);
  return `${r.direction === 'reverse' ? '(reverse direction) ' : ''}${steps.join('\n')}`;
}

export function neighborsText(brain: Brain, node: GraphNode, depth = 1, limit = 40, edgeTypes?: EdgeType[], direction?: 'in' | 'out' | 'both'): string {
  const r = neighbors(brain.graph, node, { depth, limit, ...(edgeTypes && { edgeTypes }), ...(direction && { direction }) });
  const out = [`Around ${label(r.node)}:`];
  for (const n of r.neighbors) out.push(`${n.direction === 'out' ? '-->' : '<--'} ${n.edge} ${label(n)}`);
  if (r.truncated) out.push(`… ${r.total - r.neighbors.length} more`);
  return out.join('\n');
}

export function flowText(brain: Brain, flow: GraphNode): string {
  const r = flowSteps(brain.graph, flow);
  const out = [`${flow.name}${flow.summary ? `: ${flow.summary}` : ''}`];
  for (const s of r.steps) out.push(`${s.step}. ${label(s)}${knowledge(s) ? ` — ${short(knowledge(s)!, 120)}` : ''}`);
  return out.join('\n');
}

export async function sourceText(brain: Brain, node: GraphNode, start?: number, end?: number): Promise<string> {
  const r = await readNodeSource(brain, node, { ...(start && { start }), ...(end && { end }) });
  const head = `${r.path}:${r.from}-${r.to} of ${r.totalLines}${r.truncated ? ` (more: start=${r.to + 1})` : ''}`;
  return [head, r.warning ? `! ${r.warning}` : '', r.code].filter(Boolean).join('\n');
}

// ── ask: one call that is usually enough to answer ───────────────────

export const ASK_BUDGET = 9000; // characters (~2.3k tokens)
/**
 * Most of the budget a question's code may take. The code is what holds the details (a lookup
 * table, a constant), so it is placed before anything else is cut: long summaries and flows
 * used to fill the budget and push the code out.
 */
const CODE_RESERVE = 4500;
const SNIPPET_LINES = 30;
const CONSTANT_LINES = 14;
/** Declarations whose code rarely answers a question (their summary does). */
const DATA_KINDS = new Set(['type', 'interface', 'variable', 'constant', 'enum']);

/** Dependents of a node, two levels deep, for impact-style questions. */
function dependents(graph: Graph, node: GraphNode): string | undefined {
  const r = impact(graph, node, 2, 60);
  const real = r.affected.filter((a) => !isTestRef(a));
  const tests = r.affected.length - real.length;
  if (!real.length) return tests ? `affects: ${tests}${r.truncated ? '+' : ''} test(s) only` : undefined;
  return `affects: ${real.slice(0, 12).map((a) => `${a.type === 'symbol' ? a.name : a.path ?? a.name}${a.via === 'requests' ? ' (HTTP)' : ''}`).join(', ')}${real.length > 12 || r.truncated ? ', …' : ''}${tests ? ` (+${tests} test${tests > 1 ? 's' : ''})` : ''}`;
}

const isTestRef = (n: { path?: string | undefined; name: string }): boolean =>
  /(^|\/)(tests?|__tests__|spec)\/|[._-](test|spec)\.|(^|\/)test_/.test(n.path ?? '') || /^(test_|Test[A-Z])/.test(n.name);
const isTest = (n: GraphNode): boolean => isTestRef(n);

/**
 * How a symbol is reached: chains of callers walked up to where nothing in the code calls them
 * (a framework hook, a route, a scheduler or config table). Answers "what triggers this" without
 * a series of `explain` calls. Config tables (`scheduler_events`, `doc_events`) come first.
 */
function entryChains(graph: Graph, node: GraphNode, max = 3, maxDepth = 6): string[] {
  const parent = new Map<string, string>([[node.id, '']]);
  let frontier = [node.id];
  const roots: { id: string; depth: number }[] = [];
  for (let depth = 1; depth <= maxDepth && frontier.length; depth++) {
    const next: string[] = [];
    for (const id of frontier) {
      const callers = graph
        .incoming(id, ['calls', 'requests'])
        .map((e) => graph.getNode(e.from)!)
        .filter((c) => c && !isTest(c) && c.type === 'symbol');
      if (!callers.length && id !== node.id) roots.push({ id, depth: depth - 1 });
      for (const c of callers) {
        if (parent.has(c.id)) continue;
        parent.set(c.id, id);
        next.push(c.id);
      }
    }
    frontier = next.slice(0, 200);
  }
  const isConfig = (id: string) => DATA_KINDS.has(graph.getNode(id)?.kind ?? '');
  roots.sort((a, b) => Number(isConfig(b.id)) - Number(isConfig(a.id)) || a.depth - b.depth);
  return roots.slice(0, max).map(({ id }) => {
    const chain: string[] = [];
    for (let at = id; at; at = parent.get(at)!) {
      const n = graph.getNode(at)!;
      chain.push(n.type === 'symbol' ? (isConfig(at) ? `${n.name} (${n.path})` : n.name) : n.path ?? n.name);
    }
    return chain.join(' → ');
  });
}

/** Relationships that tie code together (not containment). */
const LINKS: EdgeType[] = ['calls', 'imports', 'extends', 'implements', 'requests'];
/** Weight of a summary's match with the question in `ask`'s ranking (0.4 was best offline; 0.8 favoured summaries over names). */
const SUMMARY_W = 0.4;

/**
 * Words of a prose question that name no code: "how do I add a job that runs every day" is about
 * scheduling, not about every `add_*`/`make_*`/`run_*` function. Kept when written as code (`make_entry`).
 */
const PROSE_NOISE = new Set(
  ('add adds added adding make makes made making new run runs running get gets set sets use uses used using ' +
    'change changes changed changing happen happens work works need needs want would should could can will ' +
    'does did done end ends way ways step steps part parts thing things code codebase erpnext project app ' +
    'when who why there their them they this that these those its it with from into onto by on at be are was ' +
    'were has have had i me my you your we our explain tell show find found some any all every also just').split(' '),
);
/** Everyday words for things code names differently. */
const SYNONYMS: Record<string, string> = {
  job: 'scheduler cron queue task',
  jobs: 'scheduler cron queue task',
  background: 'scheduler queue enqueue',
  daily: 'daily cron scheduler',
  day: 'daily cron',
  hourly: 'hourly cron scheduler',
  inherit: 'extends subclass',
  inherits: 'extends subclass',
  permission: 'permission role',
  permissions: 'permission role',
  hook: 'hooks',
  hooks: 'hooks',
};

export function proseToQuery(question: string): string {
  const words = question.split(/\s+/);
  if (words.length < 5) return question; // keywords, not prose
  const out: string[] = [];
  for (const raw of words) {
    const w = raw.replace(/^[^\w$`]+|[^\w$`]+$/g, '');
    const lower = w.toLowerCase();
    if (/[_.$`]|[a-z][A-Z]/.test(w)) out.push(w.replace(/`/g, ''));
    else if (!PROSE_NOISE.has(lower)) out.push(w);
    if (SYNONYMS[lower]) out.push(SYNONYMS[lower]);
  }
  return out.join(' ');
}

/**
 * The code most relevant to a question, ranked with the graph and not by text alone.
 * In a big repository text search alone surfaces tests and incidental name matches, so:
 * - candidates are the top text hits plus the neighbours of the best ones whose names share the question's words;
 * - a candidate gains from how much of the question its name covers and from its links to other candidates
 *   (the code that answers a question is usually a connected cluster);
 * - tests are pushed down.
 */
export function rankForQuestion(brain: Brain, question: string, limit = 12): GraphNode[] {
  const g = brain.graph;
  const query = proseToQuery(question);
  const q = new Set(tokenize(query));
  if (!q.size) return [];
  // A wide pool: in a big repository long test names that repeat the question's words crowd the top.
  const wide = brain.search.search(query, { limit: 200 });
  const pool = [
    ...wide.filter((h) => !isTest(g.getNode(h.id)!)).slice(0, 40),
    ...wide.filter((h) => isTest(g.getNode(h.id)!)).slice(0, 10),
  ];
  if (!pool.length) return [];
  const top = Math.max(...pool.map((h) => h.score));
  const text = new Map(pool.map((h) => [h.id, h.score / top]));
  /** Share of the question's words that appear in a node's name. */
  const nameCover = (n: GraphNode) => tokenize(n.name).filter((t, i, all) => q.has(t) && all.indexOf(t) === i).length / q.size;
  /** Share of the question's words in a node's summary: what enrichment adds to ranking. */
  const summaryCover = (n: GraphNode) => (n.summary ? new Set(tokenize(n.summary).filter((t) => q.has(t))).size / q.size : 0);

  // Graph expansion: neighbours of the best text hits that share words with the question.
  for (const h of pool.slice(0, 8)) {
    for (const e of [...g.outgoing(h.id, LINKS), ...g.incoming(h.id, LINKS)]) {
      const other = g.getNode(e.from === h.id ? e.to : e.from);
      if (!other || text.has(other.id) || other.type === 'package') continue;
      const cover = nameCover(other);
      if (cover > 0) text.set(other.id, 0.25 + cover);
    }
  }

  const ids = new Set(text.keys());
  const scored = [...text].map(([id, t]) => {
    const n = g.getNode(id)!;
    const linked = new Set(
      [...g.outgoing(id, LINKS).map((e) => e.to), ...g.incoming(id, LINKS).map((e) => e.from)].filter((x) => x !== id && ids.has(x)),
    ).size;
    let s = t + 0.6 * nameCover(n) + SUMMARY_W * summaryCover(n) + 0.12 * Math.min(linked, 5);
    if (isTest(n)) s *= 0.35;
    return { n, s };
  });
  return diverse(scored.sort((a, b) => b.s - a.s).map((x) => x.n), limit);
}

/**
 * At most `perOwner` members of one class (or symbols of one file) among the results: a question
 * with several parts ("where are they created, how are they posted, how are they valued") lost its
 * later parts to a dozen methods of the one class that matched best.
 */
function diverse(ranked: GraphNode[], limit: number, perOwner = 3): GraphNode[] {
  const owner = (n: GraphNode) => (n.type === 'symbol' ? `${n.path}#${n.name.includes('.') ? n.name.split('.')[0] : ''}` : n.id);
  const count = new Map<string, number>();
  const picked: GraphNode[] = [];
  const rest: GraphNode[] = [];
  for (const n of ranked) {
    const k = owner(n);
    const c = count.get(k) ?? 0;
    if (c < perOwner) {
      count.set(k, c + 1);
      picked.push(n);
    } else rest.push(n);
    if (picked.length === limit) break;
  }
  return [...picked, ...rest].slice(0, limit);
}

/**
 * The parts of a question with several ("where are they created, how are they posted, and how is
 * their valuation computed?"), each searched on its own so one part cannot take every result.
 */
export function questionParts(question: string): string[] {
  const parts = question
    .split(/[,;:?]\s*(?:and\s+)?|\s+and\s+(?=(?:how|where|which|what|who|when|why)\b)/i)
    .map((p) => p.trim())
    .filter((p) => tokenize(proseToQuery(p)).length >= 2);
  return parts.length > 1 ? parts : [];
}

/**
 * Symbols the question names: identifiers (`read_items`, `Session.refresh`) and multi-word names
 * written as prose ("Sales Invoice" -> `SalesInvoice`). Plain words ("stock") do not count, and a
 * name shared by many symbols (`on_submit`) keeps only those whose path or class the question mentions.
 */
function namedInQuestion(brain: Brain, question: string): GraphNode[] {
  const codeLike = (w: string) => /[_.$]|[a-z][A-Z]/.test(w);
  const words = new Set(question.match(/[A-Za-z_$][\w$.]*/g)?.filter((w) => w.length > 2) ?? []);
  // `pkg.module.func` names `func` (and `Class.method` its method); the path picks among same-named ones.
  for (const w of [...words]) {
    const parts = w.replace(/\.$/, '').split('.');
    if (parts.length < 2) continue;
    words.add(parts.at(-1)!);
    if (parts.length >= 2) words.add(parts.slice(-2).join('.'));
  }
  // "Stock Entry" / "Sales Order Item" -> StockEntry / SalesOrderItem
  const caps = question.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+/g) ?? [];
  for (const phrase of caps) {
    const parts = phrase.split(/\s+/);
    for (let i = 0; i < parts.length; i++) for (let j = i + 2; j <= parts.length; j++) words.add(parts.slice(i, j).join(''));
  }
  const byWord = new Map<string, GraphNode[]>();
  for (const n of brain.graph.nodes()) {
    if (n.type !== 'symbol') continue;
    const last = n.name.split('.').pop()!;
    // A single capitalised word ("Session") names a class; in prose ("Entries", "How") it names nothing else.
    const word =
      words.has(n.name) && (codeLike(n.name) || (/^[A-Z]/.test(n.name) && n.kind === 'class'))
        ? n.name
        : codeLike(last) && words.has(last)
          ? last
          : undefined;
    if (!word) continue;
    const list = byWord.get(word) ?? [];
    list.push(n);
    byWord.set(word, list);
  }
  const q = new Set(tokenize(question));
  const overlap = (n: GraphNode) => tokenize(`${n.name} ${n.path ?? ''}`).filter((t) => q.has(t)).length;
  const out: GraphNode[] = [];
  for (const list of byWord.values()) {
    const ranked = list.filter((n) => !isTest(n)).sort((a, b) => overlap(b) - overlap(a));
    // A unique name is what the question means; a common one only where the context agrees.
    out.push(...(ranked.length <= 3 ? ranked : ranked.filter((n) => overlap(n) > overlap(ranked[ranked.length - 1]!)).slice(0, 2)));
  }
  return out;
}


/** "What breaks / what is affected / who calls": the question wants every dependent, not a sample. */
const IMPACT_QUESTION = /\b(affect(?:s|ed)?|break(?:s)?|impact|depend(?:s|ents?)?|callers?|who calls|what calls|uses? it|signature)\b/i;

/**
 * Every dependent of a node, grouped by file: direct ones by name, the next level by file only.
 * Tests are counted but not listed. A list, not a sample: impact answers are judged on completeness.
 */
function dependentsByFile(graph: Graph, node: GraphNode, maxFiles = 45): string[] {
  const r = impact(graph, node, 2, 400);
  if (!r.total) return [];
  const direct = new Map<string, string[]>();
  const second = new Set<string>();
  let tests = 0;
  for (const a of r.affected) {
    if (isTestRef(a)) {
      tests++;
      continue;
    }
    const file = a.path ?? a.name;
    if (a.depth === 1) {
      const list = direct.get(file) ?? [];
      if (a.type === 'symbol') list.push(`${a.name}${a.via === 'requests' ? ' (HTTP)' : ''}`);
      direct.set(file, list);
    } else second.add(file);
  }
  for (const f of direct.keys()) second.delete(f);
  const lines = [...direct].slice(0, maxFiles).map(([file, syms]) => `- ${file}${syms.length ? `: ${[...new Set(syms)].join(', ')}` : ' (file-level code)'}`);
  if (direct.size > maxFiles) lines.push(`- … ${direct.size - maxFiles} more files`);
  const next = [...second];
  return [
    `DEPENDENTS of ${node.name}: ${direct.size} file(s) use it directly${tests ? `; ${tests} test(s) left out` : ''}${r.truncated ? ' (first 400 nodes)' : ''}`,
    ...lines,
    ...(next.length ? [`  next level (through those): ${next.slice(0, 20).join(', ')}${next.length > 20 ? `, +${next.length - 20}` : ''}`] : []),
  ];
}

/** The first sentence of a summary: in `ask` a summary is a pointer, and `explain` has the rest. */
export function firstSentence(text: string, max = 160): string {
  const m = /^.+?[.!?](?=\s|$)/s.exec(text.trim());
  return short((m?.[0] ?? text).replace(/\s+/g, ' '), max);
}

/** Two words match when equal or when they share a stem of 5+ letters ("reserved", "reservation"). */
const sameWord = (a: string, b: string): boolean => a === b || (a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5));

/** Words of flow and concept names that say what happens, not what it happens to (stemmed, like the question). */
const GENERIC_NAME_WORDS = new Set(
  tokenize('submit submits submitted submission create creates creation update updates updating cancel cancels save saves ' +
    'post posts posting process processing validate validation make new get set flow handle handling sync run ' +
    'entry entries document documents doc docs record records data the of and to on for in from with'),
);

/**
 * Whether a flow or concept is about what the question asks. The search matches them on any word,
 * so "Submit Purchase Invoice" came up for a question on Stock Entry through "submit". Most of the
 * distinctive words of the name must appear in the question.
 */
export function aboutQuestion(name: string, question: string): boolean {
  const q = tokenize(question);
  const words = [...new Set(tokenize(name))].filter((w) => !GENERIC_NAME_WORDS.has(w));
  if (!words.length) return false;
  const hit = words.filter((w) => q.some((t) => sameWord(w, t))).length;
  return hit / words.length >= 0.6;
}

/** A flow as steps, without each step's summary: the steps name the code, the code holds the detail. */
function flowBrief(brain: Brain, flow: GraphNode): string {
  const r = flowSteps(brain.graph, flow);
  const out = [`${flow.name}${flow.summary ? `: ${firstSentence(flow.summary, 200)}` : ''}`];
  for (const s of r.steps) out.push(`${s.step}. ${label(s)}`);
  return out.join('\n');
}

/**
 * Module-level constants and lookup tables near the code the question is about, whose names share
 * its words (`QI_INCOMING_PURPOSES` for a question on Stock Entry purposes). Their summary rarely
 * holds what an answer needs; their few lines do.
 */
function constantsFor(graph: Graph, question: string, code: GraphNode[]): GraphNode[] {
  const q = tokenize(proseToQuery(question)).filter((t) => t.length >= 4);
  const paths = new Set(code.slice(0, 6).map((n) => n.path).filter(Boolean));
  const isConstant = (n: GraphNode) =>
    n.type === 'symbol' && n.kind === 'variable' && !n.name.includes('.') && !isTest(n);
  const score = (n: GraphNode) => tokenize(n.name).filter((w) => q.some((t) => sameWord(w, t))).length;
  const found = new Map<string, number>();
  for (const n of code) if (isConstant(n) && score(n)) found.set(n.id, score(n) + 1);
  for (const n of graph.nodes()) {
    if (!paths.has(n.path) || !isConstant(n) || found.has(n.id)) continue;
    const s = score(n);
    if (s) found.set(n.id, s);
  }
  return [...found].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => graph.getNode(id)!);
}

/** Cut text to a budget at a line boundary. */
function fit(text: string, budget: number, note: string): string {
  if (text.length <= budget) return text;
  const cut = text.lastIndexOf('\n', budget - note.length - 1);
  return `${text.slice(0, cut > 0 ? cut : budget - note.length - 1)}\n${note}`;
}

/**
 * Answers "where/how/what breaks" questions in one round trip: the most
 * relevant nodes with their summaries and relationships (including HTTP links
 * and two levels of dependents), matching concepts and flows with their steps,
 * and the code of the top symbols. Capped at ~2.3k tokens.
 */
export async function askText(brain: Brain, question: string): Promise<string> {
  const g = brain.graph;
  // Identifiers named in the question (`read_items`, `Session.refresh`) come first.
  const named = namedInQuestion(brain, question);
  const found = rankForQuestion(brain, question, 12);
  // Each part of a multi-part question gets its best results near the top.
  const parts = questionParts(question).slice(0, 4).map((p) => rankForQuestion(brain, p, 3));
  const byPart = parts.length ? [0, 1, 2].flatMap((i) => parts.map((r) => r[i]).filter((n): n is GraphNode => !!n)) : [];
  const head = parts.length ? 4 : 12;
  const hits = [...new Map([...named.slice(0, 4), ...found.slice(0, head), ...byPart, ...found.slice(head)].map((n) => [n.id, n])).values()];
  if (!hits.length) return `Nothing in the brain matches "${question}". Try different words, or search the code.`;

  const out: string[] = [`(${freshness(brain)})`];
  // Flows and concepts are searched on their own so code nodes cannot crowd them out.
  // Only those about the question: one flow and one concept at most.
  const semantic = brain.search
    .search(question, { limit: 4, types: ['flow', 'concept'] })
    .map((h) => g.getNode(h.id)!)
    .filter((n) => aboutQuestion(n.name, question))
    .filter((n, i, all) => all.findIndex((m) => m.type === n.type) === i);
  const code = hits.filter((n) => n.type !== 'concept' && n.type !== 'flow' && n.type !== 'project').slice(0, 8);

  for (const f of semantic) {
    if (f.type === 'flow') out.push('', `FLOW ${flowBrief(brain, f)}`);
    else {
      const members = g.incoming(f.id, ['implements_concept']).map((e) => ref(g.getNode(e.from)!));
      out.push('', `CONCEPT ${f.name}${f.summary ? `: ${firstSentence(f.summary, 200)}` : ''}`, `  where: ${members.slice(0, 8).map((m) => handle(m)).join(', ')}`);
    }
  }

  // Impact questions: the full list of dependents of what the question names.
  if (IMPACT_QUESTION.test(question)) {
    for (const n of named.filter((x) => x.type === 'symbol').slice(0, 2)) {
      const lines = dependentsByFile(g, n);
      if (lines.length) out.push('', ...lines);
    }
  }

  out.push('', 'RELEVANT CODE');
  for (const n of code) {
    const r = ref(n);
    const e = explain(g, n);
    out.push(`- ${label(r)}  id=${handle(r)}`);
    const k = knowledge(r);
    if (k) out.push(`  ${firstSentence(k)}`);
    const rel = [
      ...(['calls', 'requests', 'imports', 'extends', 'implements'] as const).map((t) => (e.uses[t]?.total ? `${EDGE_LABEL[t]![0]}: ${names(e.uses[t]!.nodes, 5)}` : '')),
      ...(['calls', 'requests', 'imports'] as const).map((t) => (e.usedBy[t]?.total ? `${EDGE_LABEL[t]![1]}: ${namesNoTests(e.usedBy[t]!.nodes, 5)}` : '')),
      // subclasses and implementations: "what inherits from X" is answered right here
      ...(['extends', 'implements'] as const).map((t) => (e.usedBy[t]?.total ? `${EDGE_LABEL[t]![1]}: ${names(e.usedBy[t]!.nodes, 10)}` : '')),
    ].filter(Boolean);
    if (rel.length) out.push(`  ${rel.join(' | ')}`);
    // Members of classes and files: answers often hinge on a property past the code snippet.
    if (e.children?.total && n.type !== 'module') {
      out.push(`  members: ${e.children.nodes.slice(0, 14).map((c) => c.name.split('.').pop()).join(', ')}${e.children.total > 14 ? `, +${e.children.total - 14}` : ''}`);
    }
    if (n.type === 'symbol') {
      const dep = dependents(g, n);
      if (dep) out.push(`  ${dep}`);
    }
  }

  // How the top functions are triggered, walked up to their entry points.
  const chains = new Set<string>();
  for (const n of code.filter((c) => c.type === 'symbol' && !DATA_KINDS.has(c.kind ?? '') && c.kind !== 'class' && !isTest(c)).slice(0, 3)) {
    for (const c of entryChains(g, n)) if (c.includes(' → ')) chains.add(c);
  }
  if (chains.size) out.push('', 'ENTRY POINTS (caller → … → code above)', ...[...chains].slice(0, 6).map((c) => `- ${c}`));

  // The code of the two most relevant symbols, so the answer rarely needs a file read.
  // Functions before classes: a class's first lines are mostly field declarations.
  // What the question names comes first whatever its kind.
  const namedIds = new Set(named.map((n) => n.id));
  const order = (n: GraphNode) => (namedIds.has(n.id) ? -1 : isTest(n) ? 2 : n.kind === 'class' ? 1 : 0);
  // A big class is better told by its members line above than by its first 30 lines.
  const bigClass = (n: GraphNode) => n.kind === 'class' && (n.range?.end ?? 0) - (n.range?.start ?? 0) > SNIPPET_LINES * 2;
  const symbols = code
    .filter((n) => n.type === 'symbol' && !DATA_KINDS.has(n.kind ?? '') && !bigClass(n))
    .map((n, i) => ({ n, i }))
    .sort((a, b) => order(a.n) - order(b.n) || a.i - b.i)
    .map((x) => x.n)
    .slice(0, 4);
  const snippets: string[] = [];
  for (const s of symbols) {
    if (snippets.filter((s) => s.startsWith('CODE ')).length === 2) break;
    try {
      const span = (s.range?.end ?? 0) - (s.range?.start ?? 0) + 1;
      const end = (s.range?.start ?? 1) + Math.min(span, SNIPPET_LINES) - 1;
      const text = await sourceText(brain, s, s.range?.start, end);
      snippets.push('', `CODE ${text}${span > SNIPPET_LINES ? '\n… (truncated)' : ''}`);
    } catch {
      // no local copy of the code: the summaries above still answer most questions
    }
  }
  // Constants and lookup tables the question names, in full when short.
  for (const c of constantsFor(g, question, code)) {
    try {
      const span = (c.range?.end ?? 0) - (c.range?.start ?? 0) + 1;
      const end = (c.range?.start ?? 1) + Math.min(span, CONSTANT_LINES) - 1;
      const text = await sourceText(brain, c, c.range?.start, end);
      snippets.push('', `CONSTANT ${text}${span > CONSTANT_LINES ? '\n… (truncated)' : ''}`);
    } catch {
      // no local copy of the code
    }
  }

  // The code is kept; the map above it gives way when both do not fit.
  const mapText = out.join('\n');
  const codeText = fit(snippets.join('\n'), Math.max(CODE_RESERVE, ASK_BUDGET - mapText.length - 1), '… (truncated; use source for more)');
  const map = fit(mapText, ASK_BUDGET - codeText.length - 1, '… (truncated; use explain/source for more)');
  return codeText ? `${map}\n${codeText}` : map;
}
