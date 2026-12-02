import { indexedVersion } from '../config/config.js';
import { askText } from './compact.js';
import { graphStats } from '../brain/stats.js';
import type { GraphNode } from '../graph/schema.js';
import { Brain } from './brain.js';
import { readNodeSource } from './source.js';
import {
  explain,
  findPath,
  impact,
  neighbors,
  projectNode,
  ref,
  resolveRef,
  type EdgeGroup,
  type NodeRef,
} from './queries.js';

/**
 * Terminal versions of the MCP read tools, so a brain can be explored without
 * an AI: `neuroplex overview | search | explain | impact | path | neighbors`.
 * Each returns plain text, or JSON with `--json` (same shape as the MCP tool).
 */

export interface QueryOutput {
  text: string;
  json: unknown;
}

/** Thrown when a reference matches nothing or several nodes. */
export class QueryRefError extends Error {
  override name = 'QueryRefError';
}

function node(brain: Brain, input: string): GraphNode {
  const resolved = resolveRef(brain.graph, brain.search, input);
  if ('node' in resolved) return resolved.node;
  if ('candidates' in resolved) {
    const list = resolved.candidates.map((c) => `  ${c.id}${c.summary ? `  ${short(c.summary)}` : ''}`).join('\n');
    throw new QueryRefError(`"${input}" matches several nodes; use one of these IDs:\n${list}`);
  }
  throw new QueryRefError(`No node found for "${input}". Try \`neuroplex search ${input}\`.`);
}

const short = (text: string, max = 100): string => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function label(r: NodeRef): string {
  const where = r.type === 'symbol' && r.path ? ` (${r.path}${r.lines ? `:${r.lines.split('-')[0]}` : ''})` : '';
  const kind = r.kind ?? r.type;
  return `${r.type === 'symbol' ? r.name : r.path ?? r.name} [${kind}]${where}${r.stale ? ' (stale)' : ''}`;
}

/** A node and its AI summary, or the documentation found in its code when it has no summary yet. */
const line = (r: NodeRef, indent = '  '): string => {
  const text = r.summary ?? r.doc;
  return `${indent}${label(r)}${text ? `\n${indent}    ${short(text, 160)}` : ''}`;
};

export async function overviewQuery(brainDir: string): Promise<QueryOutput> {
  const brain = await Brain.load(brainDir);
  const stats = graphStats(brain.graph);
  const project = projectNode(brain.graph);
  const concepts = [...brain.graph.nodes()].filter((n) => n.type === 'concept').map(ref);
  const flows = [...brain.graph.nodes()].filter((n) => n.type === 'flow').map(ref);
  const out: string[] = [`${brain.config.source.name} @ ${brain.config.repos ? indexedVersion(brain.config) ?? 'not scanned' : brain.config.source.indexedCommit?.slice(0, 7) ?? 'worktree'}`];
  if (project?.summary) out.push('', project.summary);
  out.push('', `Nodes: ${Object.entries(stats.nodes).map(([t, n]) => `${n} ${t}`).join(', ')}; ${stats.totalEdges} edges; ${stats.stale} stale`);
  if (stats.coreModules.length) {
    out.push('', 'Core modules:', ...stats.coreModules.slice(0, 8).map((r) => `  ${r.node.path} (${r.count} dependents)`));
  }
  if (concepts.length) out.push('', 'Concepts:', ...concepts.map((c) => line(c)));
  if (flows.length) out.push('', 'Flows:', ...flows.map((f) => line(f)));
  return {
    text: out.join('\n'),
    json: { project: brain.config.source.name, summary: project?.summary ?? null, stats, concepts, flows },
  };
}

export async function searchQuery(brainDir: string, query: string, limit = 10): Promise<QueryOutput> {
  const brain = await Brain.load(brainDir);
  const results = brain.search.search(query, { limit }).map((h) => ({ ...ref(brain.graph.getNode(h.id)!), score: h.score }));
  const text = results.length
    ? results.map((r, i) => `${String(i + 1).padStart(2)}. ${line(r, '').replace(/\n/g, '\n    ')}\n    ${r.id}`).join('\n')
    : `No results for "${query}".`;
  return { text, json: { query, results } };
}

function group(title: string, g: EdgeGroup | undefined, out: string[]): void {
  if (!g) return;
  out.push(`${title} (${g.total}):`, ...g.nodes.map((n) => line(n)));
  if (g.total > g.nodes.length) out.push(`  … and ${g.total - g.nodes.length} more`);
}

export async function explainQuery(brainDir: string, input: string): Promise<QueryOutput> {
  const brain = await Brain.load(brainDir);
  const target = node(brain, input);
  const e = explain(brain.graph, target);
  const out = [label(e.node), e.node.id];
  if (e.node.summary) out.push('', e.node.summary);
  if (e.parent) out.push('', `Part of: ${label(e.parent)}`);
  out.push('');
  group('Contains', e.children, out);
  for (const [type, g] of Object.entries(e.uses)) group(`Uses / ${type}`, g, out);
  for (const [type, g] of Object.entries(e.usedBy)) group(`Used by / ${type}`, g, out);
  if (e.concepts?.length) out.push('Concepts:', ...e.concepts.map((c) => line(c)));
  if (e.flows?.length) out.push('Flows:', ...e.flows.map((f) => line(f)));
  if (e.node.note) out.push('', `Note: ${e.node.note}`);
  return { text: out.join('\n').replace(/\n{3,}/g, '\n\n'), json: e };
}

export async function impactQuery(brainDir: string, input: string, depth = 3): Promise<QueryOutput> {
  const brain = await Brain.load(brainDir);
  const result = impact(brain.graph, node(brain, input), depth, 100);
  const out = [`Changing ${label(result.target)} may affect ${result.total} node(s) in ${result.files} file(s):`];
  for (let d = 1; d <= depth; d++) {
    const level = result.affected.filter((a) => a.depth === d);
    if (level.length) out.push('', `Depth ${d}:`, ...level.map((a) => `  ${label(a)}  (via ${a.via})`));
  }
  if (!result.total) out.push('  nothing in the graph depends on it.');
  if (result.truncated) out.push('', `(showing the first ${result.affected.length})`);
  return { text: out.join('\n'), json: result };
}

export async function pathQuery(brainDir: string, from: string, to: string): Promise<QueryOutput> {
  const brain = await Brain.load(brainDir);
  const result = findPath(brain.graph, node(brain, from), node(brain, to));
  if (!result.found) return { text: `No dependency path between "${from}" and "${to}".`, json: result };
  const steps = result.steps.map((s, i) => `${i === 0 ? '  ' : `  --${s.edge}--> `}${label(s.node)}`);
  const head = result.direction === 'reverse' ? `"${to}" reaches "${from}" (reverse direction):` : `"${from}" reaches "${to}":`;
  return { text: [head, ...steps].join('\n'), json: result };
}

export async function neighborsQuery(brainDir: string, input: string, depth = 1): Promise<QueryOutput> {
  const brain = await Brain.load(brainDir);
  const result = neighbors(brain.graph, node(brain, input), { depth, limit: 50 });
  const out = [`Around ${label(result.node)}:`];
  for (const n of result.neighbors) out.push(`  ${n.direction === 'out' ? '-->' : '<--'} ${n.edge}  ${label(n)}`);
  if (result.truncated) out.push(`  … ${result.total - result.neighbors.length} more`);
  return { text: out.join('\n'), json: result };
}

export async function sourceQuery(brainDir: string, input: string, start?: number, end?: number): Promise<QueryOutput> {
  const brain = await Brain.load(brainDir);
  const target = node(brain, input);
  const result = await readNodeSource(brain, target, { ...(start && { start }), ...(end && { end }) });
  const head = `${result.path}:${result.from}-${result.to} of ${result.totalLines} (${result.origin})`;
  const tail = result.truncated ? `\n… (more lines: use --start ${result.to + 1})` : '';
  return { text: [head, result.warning ? `! ${result.warning}` : '', result.code].filter(Boolean).join('\n') + tail, json: result };
}

/** One call that usually answers a question: relevant code, relationships, flows and key code. */
export async function askQuery(brainDir: string, question: string): Promise<QueryOutput> {
  const text = await askText(await Brain.load(brainDir), question);
  return { text, json: { question, answer: text } };
}
