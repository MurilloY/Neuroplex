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
const SNIPPET_LINES = 30;
/** Declarations whose code rarely answers a question (their summary does). */
const DATA_KINDS = new Set(['type', 'interface', 'variable', 'constant', 'enum']);

/** Dependents of a node, two levels deep, for impact-style questions. */
function dependents(graph: Graph, node: GraphNode): string | undefined {
  const r = impact(graph, node, 2, 12);
  if (!r.total) return undefined;
  return `affects: ${r.affected.map((a) => `${a.type === 'symbol' ? a.name : a.path ?? a.name}${a.via === 'requests' ? ' (HTTP)' : ''}`).join(', ')}${r.truncated ? ', …' : ''}`;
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
  const words = new Set(question.match(/[A-Za-z_$][\w$.]*/g)?.filter((w) => w.length > 2) ?? []);
  const named = [...g.nodes()].filter(
    (n) => n.type === 'symbol' && (words.has(n.name) || words.has(n.name.split('.').pop()!)),
  );
  const found = brain.search.search(question, { limit: 12 }).map((h) => g.getNode(h.id)!);
  const hits = [...new Map([...named.slice(0, 4), ...found].map((n) => [n.id, n])).values()];
  if (!hits.length) return `Nothing in the brain matches "${question}". Try different words, or search the code.`;

  const out: string[] = [`(${freshness(brain)})`];
  // Flows and concepts are searched on their own so code nodes cannot crowd them out.
  const semantic = brain.search
    .search(question, { limit: 2, types: ['flow', 'concept'] })
    .map((h) => g.getNode(h.id)!);
  const code = hits.filter((n) => n.type !== 'concept' && n.type !== 'flow' && n.type !== 'project').slice(0, 6);

  for (const f of semantic) {
    if (f.type === 'flow') out.push('', `FLOW ${flowText(brain, f)}`);
    else {
      const members = g.incoming(f.id, ['implements_concept']).map((e) => ref(g.getNode(e.from)!));
      out.push('', `CONCEPT ${f.name}${f.summary ? `: ${f.summary}` : ''}`, `  where: ${members.slice(0, 8).map((m) => handle(m)).join(', ')}`);
    }
  }

  out.push('', 'RELEVANT CODE');
  for (const n of code) {
    const r = ref(n);
    const e = explain(g, n);
    out.push(`- ${label(r)}  id=${handle(r)}`);
    const k = knowledge(r);
    if (k) out.push(`  ${short(k, 220)}`);
    const rel = [
      ...(['calls', 'requests', 'imports', 'extends', 'implements'] as const).map((t) => (e.uses[t]?.total ? `${EDGE_LABEL[t]![0]}: ${names(e.uses[t]!.nodes, 5)}` : '')),
      ...(['calls', 'requests', 'imports'] as const).map((t) => (e.usedBy[t]?.total ? `${EDGE_LABEL[t]![1]}: ${names(e.usedBy[t]!.nodes, 5)}` : '')),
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

  // The code of the two most relevant symbols, so the answer rarely needs a file read.
  const isTest = (n: GraphNode) => /(^|\/)(tests?|__tests__|spec)\/|[._-](test|spec)\.|(^|\/)test_/.test(n.path ?? '');
  const symbols = [...code.filter((n) => !isTest(n)), ...code.filter(isTest)].filter((n) => n.type === 'symbol' && !DATA_KINDS.has(n.kind ?? ''))
    .slice(0, 4);
  let shown = 0;
  for (const s of symbols) {
    if (shown === 2) break;
    try {
      const span = (s.range?.end ?? 0) - (s.range?.start ?? 0) + 1;
      const end = (s.range?.start ?? 1) + Math.min(span, SNIPPET_LINES) - 1;
      const text = await sourceText(brain, s, s.range?.start, end);
      out.push('', `CODE ${text}${span > SNIPPET_LINES ? '\n… (truncated)' : ''}`);
      shown++;
    } catch {
      // no local copy of the code: the summaries above still answer most questions
    }
  }

  const text = out.join('\n');
  return text.length > ASK_BUDGET ? `${text.slice(0, ASK_BUDGET)}\n… (truncated; use explain/source for more)` : text;
}
