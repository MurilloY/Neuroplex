import type { Graph } from '../graph/graph.js';
import { PROJECT_ID } from '../graph/ids.js';
import type { GraphNode } from '../graph/schema.js';

/**
 * Enrichment tasks (docs/ARCHITECTURE.md §4.3).
 *
 * Tasks are derived from the graph on every call: anything without an AI
 * summary, or whose summary is `stale`, needs work. There is no task state to
 * keep in sync, so enrichment can stop and resume at any time.
 *
 * Phases run in order, and `listTasks` only returns tasks from the earliest
 * phase that still has work:
 *   1. modules  - summarize modules, their files and important symbols
 *   2. project  - summarize the whole project from the module summaries
 *   3. concepts - identify business/domain concepts and their members
 *   4. flows    - describe end-to-end flows as ordered steps
 */

export const PHASES = ['modules', 'project', 'concepts', 'flows'] as const;
export type Phase = (typeof PHASES)[number];

export interface EnrichmentTask {
  id: string;
  phase: Phase;
  title: string;
  /** What the AI should do, in plain language. */
  instructions: string;
  /** Node IDs that should receive a summary in the result. */
  targets: string[];
  /** Graph facts the AI needs, so it only has to read the source for the rest. */
  context: Record<string, unknown>;
}

export interface TaskList {
  /** Phase the returned tasks belong to, or `null` when everything is done. */
  phase: Phase | null;
  tasks: EnrichmentTask[];
  /** Pending tasks per phase (including the returned ones). */
  pending: Record<Phase, number>;
  /** Where to read the source code from, if known on this machine. */
  sourcePath?: string;
  /** Result format accepted by `neuroplex write` / `submit_task`. */
  resultFormat: string;
  /** Language to write summaries, notes, concept and flow names in. */
  writeIn: string;
}

export interface TaskOptions {
  limit?: number;
  /** Force a phase even if earlier phases still have work (or it is already done). */
  phase?: Phase;
  sourcePath?: string;
  /** `enrich.language` from the config (default "auto"). */
  language?: string;
}

/** Files and symbols per module task, so each task fits comfortably in an AI context window. */
export const MAX_FILES_PER_TASK = 12;
export const MAX_SYMBOLS_PER_TASK = 60;

const needsSummary = (n: GraphNode | undefined): boolean => !!n && (!n.summary || n.stale);

export const RESULT_FORMAT = `JSON object, every key optional:
{
  "summaries": { "<node id>": "what it does and why it exists: symbols/files 1-2 sentences, modules 2-4, project 3-6" },
  "notes":     { "<node id>": "optional longer markdown for modules or key files" },
  "tags":      { "<node id>": ["short", "lowercase", "tags"] },
  "concepts":  [{ "name": "Authentication", "summary": "...", "members": ["<node id, path or unique name>", ...] }],
  "flows":     [{ "name": "Sign in", "summary": "...", "steps": ["<symbol id or unique name>", ...] }]
}
Use node IDs exactly as given in the task. Submit with \`neuroplex write <task-id> --file result.json\` (or stdin), or the \`submit_task\` MCP tool.`;

export function listTasks(graph: Graph, options: TaskOptions = {}): TaskList {
  const all: Record<Phase, EnrichmentTask[]> = {
    modules: moduleTasks(graph),
    project: projectTasks(graph),
    concepts: conceptTasks(graph, options.phase === 'concepts'),
    flows: flowTasks(graph, options.phase === 'flows'),
  };
  const pending = Object.fromEntries(PHASES.map((p) => [p, all[p].length])) as Record<Phase, number>;
  const phase = options.phase ?? PHASES.find((p) => all[p].length > 0) ?? null;
  const tasks = phase ? all[phase].slice(0, options.limit ?? 5) : [];
  const list: TaskList = { phase, tasks, pending, resultFormat: RESULT_FORMAT, writeIn: writeInstruction(options.language) };
  if (options.sourcePath) list.sourcePath = options.sourcePath;
  return list;
}

/** Finds a task by ID across all phases (used by `write` to validate and scope results). */
export function findTask(graph: Graph, id: string): EnrichmentTask | undefined {
  for (const phase of PHASES) {
    const found = listTasks(graph, { phase, limit: Number.MAX_SAFE_INTEGER }).tasks.find((t) => t.id === id);
    if (found) return found;
  }
  return undefined;
}

// ── Phase 1: modules ──────────────────────────────────────────────────

function moduleTasks(graph: Graph): EnrichmentTask[] {
  const containers = [graph.getNode(PROJECT_ID), ...[...graph.nodes()].filter((n) => n.type === 'module')].filter(
    (n): n is GraphNode => !!n,
  );
  const withFiles: { node: GraphNode; files: GraphNode[]; centrality: number }[] = [];
  const parentsOnly: GraphNode[] = [];

  for (const node of containers) {
    const files = children(graph, node, 'file');
    if (files.length) {
      const centrality = graph.incoming(node.id, ['depends_on']).length * 10 + importers(graph, files);
      withFiles.push({ node, files, centrality });
    } else if (node.type === 'module') {
      parentsOnly.push(node);
    }
  }

  // Most depended-on modules first: their summaries help everything else.
  withFiles.sort((a, b) => b.centrality - a.centrality || compare(a.node.id, b.node.id));
  const tasks: EnrichmentTask[] = [];
  for (const { node, files } of withFiles) tasks.push(...moduleFileTasks(graph, node, files));

  // A module that also has submodules is summarized only after them: its files can be done
  // now, but the module itself waits until nothing below it is pending.
  const pathOf = (id: string) => graph.getNode(id)?.path ?? '';
  /** Folder a target lives in: the module's own path, or the folder of a file/symbol. */
  const folderOf = (id: string) => (id.startsWith('module:') ? pathOf(id) : pathOf(id).replace(/\/[^/]*$/, ''));
  for (let i = tasks.length - 1; i >= 0; i--) {
    const task = tasks[i]!;
    const mod = task.targets.find((id) => id.startsWith('module:'));
    if (!mod) continue;
    const prefix = `${pathOf(mod)}/`;
    // Only work in folders *below* the module counts, not other batches of its own files.
    const pendingBelow = tasks.some((other) => other !== task && other.targets.some((id) => folderOf(id).startsWith(prefix)));
    if (!pendingBelow) continue;
    task.targets = task.targets.filter((id) => id !== mod);
    if (!task.targets.length) tasks.splice(i, 1);
  }

  // Modules that only contain other modules come after their children, and only
  // once no task below them is pending, so their submodule summaries exist.
  const pendingPaths = tasks.map((t) => t.targets.map((id) => graph.getNode(id)?.path ?? '')).flat();
  const hasPendingBelow = (mod: GraphNode) =>
    pendingPaths.some((p) => p.startsWith(`${mod.path}/`)) ||
    parentsOnly.some((o) => o !== mod && o.path?.startsWith(`${mod.path}/`) && needsSummary(o));
  parentsOnly.sort((a, b) => depth(b) - depth(a) || compare(a.id, b.id));
  for (const node of parentsOnly) {
    if (!needsSummary(node) || hasPendingBelow(node)) continue;
    const subs = children(graph, node, 'module');
    tasks.push({
      id: node.id,
      phase: 'modules',
      title: `Summarize module ${node.path}`,
      instructions:
        `Summarize the module \`${node.path}\` from its submodules (their summaries are below; read the code if they are missing). ` +
        'Say what this part of the codebase is responsible for and how the submodules fit together.',
      targets: [node.id],
      context: { module: brief(node), submodules: subs.map(brief) },
    });
  }
  return tasks;
}

function moduleFileTasks(graph: Graph, mod: GraphNode, files: GraphNode[]): EnrichmentTask[] {
  const isRoot = mod.type === 'project';
  const label = isRoot ? 'project root' : `module ${mod.path}`;
  const subs = isRoot ? [] : children(graph, mod, 'module');
  const batches: GraphNode[][] = [];
  let batch: GraphNode[] = [];
  let symbols = 0;
  for (const file of [...files].sort((a, b) => compare(a.id, b.id))) {
    const count = keySymbols(graph, file).length;
    if (batch.length && (batch.length >= MAX_FILES_PER_TASK || symbols + count > MAX_SYMBOLS_PER_TASK)) {
      batches.push(batch);
      batch = [];
      symbols = 0;
    }
    batch.push(file);
    symbols += count;
  }
  if (batch.length) batches.push(batch);

  const tasks: EnrichmentTask[] = [];
  batches.forEach((group, i) => {
    const fileTargets = group.filter(needsSummary).map((f) => f.id);
    const symbolNodes = group.flatMap((f) => keySymbols(graph, f));
    const symbolTargets = symbolNodes.filter(needsSummary).map((s) => s.id);
    // The module itself is summarized in its last batch, once its files are understood.
    const moduleTarget = !isRoot && i === batches.length - 1 && needsSummary(mod) ? [mod.id] : [];
    const targets = [...moduleTarget, ...fileTargets, ...symbolTargets];
    if (!targets.length) return;

    const base = isRoot ? 'files:.' : mod.id;
    tasks.push({
      id: batches.length > 1 ? `${base}@${i + 1}` : base,
      phase: 'modules',
      title: `Summarize ${label}` + (batches.length > 1 ? ` (part ${i + 1}/${batches.length})` : ''),
      instructions:
        `Read the files listed below (paths are relative to the source project) and write a summary for every node in \`targets\`. ` +
        'Files: what the file is for and its main responsibilities. Symbols: what it does, important inputs/outputs or side effects, and anything surprising. ' +
        'Name where behaviour is decided, by exact identifier: the lookup tables, constants, settings and functions that hold the rules ("the handler is picked from `HANDLERS` by event type"), so a reader knows which code to open. Do not restate code a reader can see in a few lines. ' +
        (moduleTarget.length
          ? `Module: the role of \`${mod.path}\` in the project and how its files${subs.length ? ' and submodules' : ''} work together; add a short markdown note for it under "notes". `
          : '') +
        (batches.length > 1 ? 'This module is split into parts; the module itself is summarized in the last part. ' : '') +
        'Nodes marked stale already have an old summary: check it against the current code and rewrite it.',
      targets,
      context: {
        ...(isRoot ? {} : { module: brief(mod), dependsOn: related(graph, mod, 'out'), usedBy: related(graph, mod, 'in') }),
        ...(moduleTarget.length && subs.length ? { submodules: subs.map(brief) } : {}),
        files: group.map((f) => ({
          ...brief(f),
          symbols: keySymbols(graph, f).map((s) => ({
            id: s.id,
            ...(s.kind && { kind: s.kind }),
            ...(s.range && { lines: `${s.range.start}-${s.range.end}` }),
            ...(s.summary && { summary: s.summary }),
            ...(s.stale && { stale: true }),
          })),
          otherSymbols: otherSymbols(graph, f),
        })),
      },
    });
  });
  return tasks;
}

/** Symbols this short are self-explanatory (a constant, a type alias, a getter). */
const TRIVIAL_LINES = 3;
/** Functions this long deserve a summary even when private. */
const SUBSTANTIAL_LINES = 15;

/**
 * Symbols worth a summary: classes, interfaces, routes and components; and
 * functions/methods/types that are exported, called from several places,
 * orchestrate other calls, or are long. Tiny symbols are left to the file summary.
 */
function keySymbols(graph: Graph, file: GraphNode): GraphNode[] {
  return symbolsIn(graph, file).filter((s) => {
    if (['class', 'interface', 'route', 'component'].includes(s.kind ?? '')) return true;
    const lines = s.range ? s.range.end - s.range.start + 1 : 0;
    if (lines <= TRIVIAL_LINES) return false;
    return (
      s.tags?.includes('exported') ||
      graph.incoming(s.id, ['calls']).length >= 2 ||
      graph.outgoing(s.id, ['calls']).length >= 3 ||
      lines >= SUBSTANTIAL_LINES
    );
  });
}

function otherSymbols(graph: Graph, file: GraphNode): string[] {
  const key = new Set(keySymbols(graph, file).map((s) => s.id));
  return symbolsIn(graph, file)
    .filter((s) => !key.has(s.id))
    .map((s) => s.name);
}

function symbolsIn(graph: Graph, file: GraphNode): GraphNode[] {
  const out: GraphNode[] = [];
  const visit = (id: string) => {
    for (const e of graph.outgoing(id, ['contains'])) {
      const n = graph.getNode(e.to);
      if (n?.type !== 'symbol' || n.path !== file.path) continue; // C++ classes also contain members defined in other files
      out.push(n);
      visit(n.id);
    }
  };
  visit(file.id);
  return out.sort((a, b) => (a.range?.start ?? 0) - (b.range?.start ?? 0));
}

// ── Phase 2: project ──────────────────────────────────────────────────

function projectTasks(graph: Graph): EnrichmentTask[] {
  const project = graph.getNode(PROJECT_ID);
  if (!project || !needsSummary(project)) return [];
  const modules = [...graph.nodes()].filter((n) => n.type === 'module');
  const top = modules.filter((m) => graph.incoming(m.id, ['contains'])[0]?.from === PROJECT_ID);
  const packages = [...graph.nodes()]
    .filter((n) => n.type === 'package')
    .map((p) => ({ name: p.name, importers: graph.incoming(p.id, ['imports']).length }))
    .sort((a, b) => b.importers - a.importers)
    .slice(0, 15);
  return [
    {
      id: 'project',
      phase: 'project',
      title: 'Summarize the project',
      instructions:
        'Write a summary of the whole project (3-6 sentences): what it is, who uses it, its main parts and how they fit together. ' +
        'Base it on the module summaries below; read the README or entry points if needed. Also add a markdown note for "project" with a short architecture overview.',
      targets: [PROJECT_ID],
      context: { topModules: top.map(brief), allModules: modules.map(brief), externalPackages: packages },
    },
  ];
}

// ── Phase 3: concepts ─────────────────────────────────────────────────

function conceptTasks(graph: Graph, force: boolean): EnrichmentTask[] {
  const existing = [...graph.nodes()].filter((n) => n.type === 'concept');
  if (existing.length && !force) return [];
  return [
    {
      id: 'concepts',
      phase: 'concepts',
      title: 'Identify domain concepts',
      instructions:
        'Identify the 5-15 most important business or domain concepts in this project (e.g. "Authentication", "Billing", "Knowledge graph"), not technical layers. ' +
        'For each, write a 1-3 sentence summary and list its members (most important first, at most 15): module or file IDs from the context below, or symbols by ID, path or unique name. ' +
        'Submitting "concepts" for this task replaces all existing concepts.',
      targets: [],
      context: {
        project: brief(graph.getNode(PROJECT_ID)),
        modules: [...graph.nodes()].filter((n) => n.type === 'module' || (n.type === 'file' && n.summary)).map(brief),
        keySymbols: [...graph.nodes()]
          .filter((n) => n.type === 'symbol' && n.summary && (n.tags?.includes('exported') || n.kind === 'class'))
          .slice(0, 150)
          .map((n) => ({ id: n.id, summary: n.summary })),
        existingConcepts: existing.map(brief),
      },
    },
  ];
}

// ── Phase 4: flows ────────────────────────────────────────────────────

/**
 * Likely entry points: routes, and exported top-level functions that nothing in
 * the project calls but that call several things. Methods are left out: calls on
 * local variables (`obj.method()`) are not resolved, so methods often look uncalled.
 */
function entryPoints(graph: Graph): GraphNode[] {
  const isTest = (path?: string) => !!path && /(^|\/)(tests?|__tests__|spec)\/|\.(test|spec)\.|(^|\/)test_/.test(path);
  return [...graph.nodes()]
    .filter((n) => n.type === 'symbol' && !isTest(n.path))
    .filter(
      (n) =>
        n.kind === 'route' ||
        (n.kind === 'function' &&
          n.tags?.includes('exported') &&
          graph.incoming(n.id, ['calls']).length === 0 &&
          graph.outgoing(n.id, ['calls']).length >= 2),
    )
    .sort((a, b) => graph.outgoing(b.id, ['calls']).length - graph.outgoing(a.id, ['calls']).length || compare(a.id, b.id))
    .slice(0, 25);
}

function callTree(graph: Graph, node: GraphNode, depth: number, seen = new Set<string>()): unknown {
  seen.add(node.id);
  const calls =
    depth > 0
      ? graph
          .outgoing(node.id, ['calls'])
          // Order of first call in the source, which is close to execution order.
          .sort((a, b) => Number(a.props?.line ?? Infinity) - Number(b.props?.line ?? Infinity))
          .map((e) => graph.getNode(e.to)!)
          .filter((c) => !seen.has(c.id))
          .slice(0, 8)
          .map((c) => callTree(graph, c, depth - 1, seen))
      : [];
  return calls.length ? { id: node.id, calls } : { id: node.id };
}

function flowTasks(graph: Graph, force: boolean): EnrichmentTask[] {
  const existing = [...graph.nodes()].filter((n) => n.type === 'flow');
  if (existing.length && !force) return [];
  return [
    {
      id: 'flows',
      phase: 'flows',
      title: 'Describe end-to-end flows',
      instructions:
        'Describe the 3-10 most important end-to-end flows (e.g. "Sign in", "Checkout", "Scan a project"): what triggers them and what happens. ' +
        'For each, write a 1-3 sentence summary and list its steps as symbol IDs in execution order (3-12 steps). ' +
        'The entry points below (CLI commands `command:*`, HTTP routes, MCP tools `tool:*`, and exported functions nothing calls) are a heuristic starting point. ' +
        'Their call trees list callees in source order, which is close to but not always execution order, and they miss calls made on local variables (`obj.method()`). ' +
        'Read the code to confirm the steps and their order. Submitting "flows" for this task replaces all existing flows.',
      targets: [],
      context: {
        project: brief(graph.getNode(PROJECT_ID)),
        entryPoints: entryPoints(graph).map((n) => ({ ...brief(n), callTree: callTree(graph, n, 3) })),
        existingFlows: existing.map(brief),
      },
    },
  ];
}

// ── helpers ───────────────────────────────────────────────────────────

/** Compact node description for task context. */
function brief(node: GraphNode | undefined): Record<string, unknown> {
  if (!node) return {};
  const b: Record<string, unknown> = { id: node.id, name: node.name };
  if (node.kind) b.kind = node.kind;
  if (node.path && node.type !== 'symbol') b.path = node.path;
  if (node.range) b.lines = `${node.range.start}-${node.range.end}`;
  if (node.tags?.includes('exported')) b.exported = true;
  if (node.summary) b.summary = node.summary;
  if (node.doc) b.doc = node.doc;
  if (node.stale) b.stale = true;
  return b;
}

function children(graph: Graph, node: GraphNode, type: GraphNode['type']): GraphNode[] {
  return graph
    .outgoing(node.id, ['contains'])
    .map((e) => graph.getNode(e.to)!)
    .filter((n) => n.type === type);
}

function related(graph: Graph, mod: GraphNode, dir: 'in' | 'out'): string[] {
  const edges = dir === 'out' ? graph.outgoing(mod.id, ['depends_on']) : graph.incoming(mod.id, ['depends_on']);
  return edges.map((e) => (dir === 'out' ? e.to : e.from)).sort();
}

function importers(graph: Graph, files: GraphNode[]): number {
  return files.reduce((n, f) => n + graph.incoming(f.id, ['imports']).length, 0);
}

const depth = (n: GraphNode): number => (n.path ? n.path.split('/').length : 0);
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);


/** How to choose the language of AI-written text. */
export function writeInstruction(language = 'auto'): string {
  return language.toLowerCase() === 'auto'
    ? 'The main language of the project (its docs, comments and identifiers), e.g. Portuguese for a Brazilian project; English if unclear. Keep code identifiers as they are.'
    : `${language}. Keep code identifiers as they are.`;
}
