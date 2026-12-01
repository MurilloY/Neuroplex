import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { z } from 'zod';
import { loadConfig } from '../config/config.js';
import type { Graph } from '../graph/graph.js';
import { conceptId, flowId, parseId, PROJECT_ID } from '../graph/ids.js';
import { readGraph, writeGraph } from '../graph/jsonl.js';
import type { GraphNode } from '../graph/schema.js';
import { resolveRef } from '../query/queries.js';
import { SearchIndex } from '../query/search.js';
import { findTask } from './tasks.js';

/** What the AI submits for a task (see `RESULT_FORMAT` in tasks.ts). */
export const EnrichmentResultSchema = z.object({
  summaries: z.record(z.string(), z.string().trim().min(1).max(2000)).default({}),
  notes: z.record(z.string(), z.string().trim().min(1)).default({}),
  tags: z.record(z.string(), z.array(z.string().trim().min(1).max(40)).max(10)).default({}),
  concepts: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        summary: z.string().trim().min(1).max(2000),
        members: z.array(z.string().min(1)).max(50).default([]),
      }),
    )
    .optional(),
  flows: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        summary: z.string().trim().min(1).max(2000),
        steps: z.array(z.string().min(1)).min(1).max(30),
      }),
    )
    .optional(),
});
export type EnrichmentResult = z.output<typeof EnrichmentResultSchema>;
export type EnrichmentResultInput = z.input<typeof EnrichmentResultSchema>;

export interface WriteReport {
  task?: string;
  summaries: number;
  notes: number;
  tags: number;
  concepts: number;
  flows: number;
  /** Targets of the task that still have no summary. */
  missing: string[];
  /** Problems that were skipped instead of failing the whole write. */
  warnings: string[];
}

export class EnrichmentError extends Error {
  override name = 'EnrichmentError';
}

/** Parses raw input (string or object) into a validated result. */
export function parseResult(raw: unknown): EnrichmentResult {
  let value = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch (err) {
      throw new EnrichmentError(`Result is not valid JSON: ${(err as Error).message}`);
    }
  }
  const parsed = EnrichmentResultSchema.safeParse(value);
  if (!parsed.success) throw new EnrichmentError(`Invalid result:\n${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

/**
 * Applies an AI result to the brain: summaries, notes and tags on existing
 * nodes, plus concepts and flows. Unknown node IDs become warnings rather than
 * errors, so one typo does not throw away a whole batch of work.
 */
export async function writeResult(brainDir: string, raw: unknown, taskId?: string): Promise<WriteReport> {
  const dir = resolve(brainDir);
  const result = parseResult(raw);
  const [config, graph] = await Promise.all([loadConfig(dir), readGraph(dir)]);
  // A task that is already complete no longer appears in the list; the write is still accepted.
  const task = taskId ? findTask(graph, taskId) : undefined;
  const provenance = `ai@${config.source.indexedCommit?.slice(0, 7) ?? 'worktree'}`;
  const report: WriteReport = { summaries: 0, notes: 0, tags: 0, concepts: 0, flows: 0, missing: [], warnings: [] };
  if (taskId) report.task = taskId;
  const search = new SearchIndex(graph.nodes());
  const lookup = (ref: string): GraphNode | undefined => {
    const found = resolveRef(graph, search, ref);
    return 'node' in found ? found.node : undefined;
  };
  const markWritten = (node: GraphNode, patch: Partial<GraphNode>): void => {
    graph.updateNode(node.id, {
      ...patch,
      stale: false,
      provenance: { ...node.provenance, semantic: provenance },
    });
  };

  for (const [id, summary] of Object.entries(result.summaries)) {
    const node = graph.getNode(id);
    if (!node) {
      report.warnings.push(`summaries: unknown node "${id}" (use IDs exactly as given in the task)`);
      continue;
    }
    markWritten(node, { summary });
    report.summaries++;
  }

  for (const [id, tags] of Object.entries(result.tags)) {
    const node = graph.getNode(id);
    if (!node) {
      report.warnings.push(`tags: unknown node "${id}"`);
      continue;
    }
    const merged = [...new Set([...(node.tags ?? []), ...tags.map((t) => t.toLowerCase())])];
    graph.updateNode(id, { tags: merged });
    report.tags++;
  }

  const notes: [string, string][] = [];
  for (const [id, markdown] of Object.entries(result.notes)) {
    const node = graph.getNode(id);
    if (!node) {
      report.warnings.push(`notes: unknown node "${id}"`);
      continue;
    }
    const path = notePath(node);
    graph.updateNode(id, { note: path });
    notes.push([path, markdown.endsWith('\n') ? markdown : `${markdown}\n`]);
    report.notes++;
  }

  const removedNotes: string[] = [];
  if (result.concepts) {
    if (taskId === 'concepts') removedNotes.push(...removeAll(graph, 'concept'));
    for (const c of result.concepts) {
      const id = conceptId(c.name);
      const members = resolveAll(c.members, lookup, `concept "${c.name}"`, report.warnings);
      graph.upsertNode({
        id,
        type: 'concept',
        name: c.name,
        summary: c.summary,
        note: notePathFor('concept', id),
        provenance: { semantic: provenance },
      });
      for (const m of members) graph.addEdge({ from: m.id, to: id, type: 'implements_concept' });
      notes.push([notePathFor('concept', id), conceptNote(c.name, c.summary, members)]);
      report.concepts++;
    }
  }

  if (result.flows) {
    if (taskId === 'flows') removedNotes.push(...removeAll(graph, 'flow'));
    for (const f of result.flows) {
      const id = flowId(f.name);
      const steps = resolveAll(f.steps, lookup, `flow "${f.name}"`, report.warnings);
      if (!steps.length) {
        report.warnings.push(`flow "${f.name}": no valid steps, skipped`);
        continue;
      }
      graph.upsertNode({
        id,
        type: 'flow',
        name: f.name,
        summary: f.summary,
        note: notePathFor('flow', id),
        provenance: { semantic: provenance },
      });
      for (const e of graph.incoming(id, ['step_of'])) graph.removeEdge(e.from, 'step_of', id);
      steps.forEach((s, i) => graph.addEdge({ from: s.id, to: id, type: 'step_of', props: { order: i + 1 } }));
      notes.push([notePathFor('flow', id), flowNote(f.name, f.summary, steps)]);
      report.flows++;
    }
  }

  if (task) report.missing = task.targets.filter((id) => !graph.getNode(id)?.summary);

  await writeGraph(dir, graph);
  for (const path of removedNotes) {
    if (!notes.some(([p]) => p === path)) await rm(join(dir, path), { force: true });
  }
  for (const [path, content] of notes) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), content, 'utf8');
  }
  return report;
}

function resolveAll(
  refs: string[],
  lookup: (ref: string) => GraphNode | undefined,
  where: string,
  warnings: string[],
): GraphNode[] {
  const out: GraphNode[] = [];
  for (const r of refs) {
    const node = lookup(r);
    if (!node) warnings.push(`${where}: could not resolve "${r}"`);
    else if (!out.some((n) => n.id === node.id)) out.push(node);
  }
  return out;
}

/** Removes every node of a semantic type and returns their note paths. */
function removeAll(graph: Graph, type: 'concept' | 'flow'): string[] {
  const doomed = [...graph.nodes()].filter((n) => n.type === type);
  for (const n of doomed) graph.removeNode(n.id);
  return doomed.map((n) => n.note).filter((p): p is string => !!p);
}

// ── Notes ─────────────────────────────────────────────────────────────

/** Where a node's note lives, e.g. `notes/modules/src/auth.md`. */
export function notePath(node: GraphNode): string {
  if (node.id === PROJECT_ID) return 'notes/project.md';
  return notePathFor(node.type, node.id);
}

function notePathFor(type: GraphNode['type'], id: string): string {
  const parsed = parseId(id);
  const safe = (s: string) => s.replace(/[<>:"|?*#]/g, '_');
  switch (type) {
    case 'module':
      return `notes/modules/${safe(parsed.key)}.md`;
    case 'file':
      return `notes/files/${safe(parsed.key)}.md`;
    case 'symbol':
      return `notes/symbols/${safe(parsed.key)}/${safe(parsed.symbol ?? 'symbol')}.md`;
    case 'package':
      return `notes/packages/${safe(parsed.key)}.md`;
    case 'concept':
      return `notes/concepts/${parsed.key}.md`;
    case 'flow':
      return `notes/flows/${parsed.key}.md`;
    default:
      return 'notes/project.md';
  }
}

const label = (n: GraphNode): string => (n.type === 'symbol' ? `\`${n.name}\` (${n.path})` : `\`${n.path ?? n.name}\``);

function conceptNote(name: string, summary: string, members: GraphNode[]): string {
  const lines = [`# ${name}`, '', summary, ''];
  if (members.length) {
    lines.push('## Where it lives', '');
    for (const m of members) lines.push(`- ${label(m)}${m.summary ? `: ${m.summary}` : ''}`);
    lines.push('');
  }
  return lines.join('\n');
}

function flowNote(name: string, summary: string, steps: GraphNode[]): string {
  const lines = [`# ${name}`, '', summary, '', '## Steps', ''];
  steps.forEach((s, i) => lines.push(`${i + 1}. ${label(s)}${s.summary ? `: ${s.summary}` : ''}`));
  lines.push('');
  return lines.join('\n');
}
