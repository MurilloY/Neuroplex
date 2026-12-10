import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { graphStats } from '../brain/stats.js';
// Status (git, sync) and enrichment only work on a brain on disk: they are imported when
// first used, so `neuroplex/serve` never loads the scanner (it cannot run in a Worker).
import { listTasks, PHASES, RESULT_FORMAT } from '../enrich/tasks.js';
import { EDGE_TYPES, NODE_TYPES } from '../graph/schema.js';
import { Brain } from '../query/brain.js';
import {
  askText,
  explainText,
  flowText,
  freshness,
  handle as handle_,
  impactText,
  label,
  neighborsText,
  overviewText,
  pathText,
  searchText,
  sourceText,
} from '../query/compact.js';
import { SourceError } from '../query/source.js';
import { resolveRef, type NodeRef } from '../query/queries.js';
import { VERSION } from '../version.js';

export const SERVER_INSTRUCTIONS = `Neuroplex is a knowledge graph ("brain") of this codebase: modules, files, symbols, HTTP routes, concepts and flows, with AI summaries and their relationships (imports, calls, HTTP requests, extends, implements).

Start with \`ask\`: one call maps the relevant code with summaries, callers, callees, entry points, dependents, matching flows and the key code. Before answering, check that you cover what triggers the code, the functions that do the work and what they write; use \`explain\`, \`impact\`, \`path\` or \`source\` on the nodes \`ask\` named for anything it does not show, and fall back to grep or file reads only for details the brain does not show. Don't re-read code the brain already showed you. Summaries are a map, not the code: confirm details such as conditions, lookup tables and constants in the code before you state them.

Nodes are referred to by handles like \`app/crud.py#authenticate\` or a file path; every tool accepts them, plus plain symbol names. Nodes marked (stale) have summaries that may be outdated.`;

/**
 * Holds the current brain and reloads it when its files change on disk. One
 * handle can be shared by many servers (e.g. one per HTTP request); concurrent
 * callers share a single in-flight refresh.
 */
export class BrainHandle {
  private pending: Promise<Brain> | undefined;

  constructor(private brain: Brain) {}

  static async load(brainDir: string): Promise<BrainHandle> {
    return new BrainHandle(await Brain.load(brainDir));
  }

  /** A handle on a brain held in memory (see `Brain.fromFiles`); it never reloads. */
  static of(brain: Brain): BrainHandle {
    return new BrainHandle(brain);
  }

  get dir(): string {
    return this.brain.dir;
  }

  /** The brain as last loaded, without checking the disk. */
  get current(): Brain {
    return this.brain;
  }

  async get(): Promise<Brain> {
    this.pending ??= this.brain
      .refresh()
      .then((brain) => (this.brain = brain))
      .finally(() => (this.pending = undefined));
    return this.pending;
  }
}

export interface ServerOptions {
  /** Also offer the enrichment tools (`pending_tasks`, `submit_task`). Off by default: they cost context on every request. */
  enrich?: boolean;
  /** Never offer `submit_task`, even with `enrich` (e.g. on a shared team server). */
  readOnly?: boolean;
}

const text = (value: string): CallToolResult => ({ content: [{ type: 'text', text: value }] });

const json = (value: unknown): CallToolResult => text(JSON.stringify(value));

const error = (message: string): CallToolResult => ({
  content: [{ type: 'text', text: message }],
  isError: true,
});

const nodeInput = z.string().min(1).describe('Handle, file/module path or symbol name.');
/** Models sometimes name the argument `query`; accept it rather than fail a turn. */
const alias = z.string().min(1).optional();
const missing = (name: string): CallToolResult => error(`Pass \`${name}\`.`);

type Node = NonNullable<ReturnType<Brain['graph']['getNode']>>;

/**
 * Creates the Neuroplex MCP server for a brain directory, or for a loaded
 * handle shared between servers. The caller connects a transport (stdio for
 * `neuroplex serve`, Streamable HTTP in `http.ts`, in-memory in tests).
 *
 * Responses are compact text, not JSON: an assistant re-reads every tool
 * result on each later turn, so their size is paid many times over.
 */
export async function createServer(brain: string | BrainHandle, options: ServerOptions = {}): Promise<McpServer> {
  const handle = typeof brain === 'string' ? await BrainHandle.load(brain) : brain;
  if (options.enrich && handle.current.inMemory) {
    throw new Error('Enrichment needs a brain on disk; a brain held in memory is read-only.');
  }
  const server = new McpServer(
    { name: 'neuroplex', version: VERSION },
    { instructions: SERVER_INSTRUCTIONS },
  );

  /** Runs a tool against the current brain; strings become text results. */
  const tool = (fn: (brain: Brain) => Promise<unknown> | unknown) => async (): Promise<CallToolResult> => {
    try {
      const result = await fn(await handle.get());
      if (typeof result === 'string') return text(result);
      if (result && typeof result === 'object' && 'isError' in result) return result as CallToolResult;
      return json(result);
    } catch (err) {
      if (err instanceof SourceError) return error(err.message);
      return error(`Neuroplex error: ${(err as Error).message}`);
    }
  };

  /** Resolves a node argument, or explains what matched instead. */
  const withNode = (brain: Brain, input: string | undefined, fn: (node: Node) => unknown) => {
    if (!input) return missing('id');
    const resolved = resolveRef(brain.graph, brain.search, input);
    if ('node' in resolved) return fn(resolved.node);
    if ('candidates' in resolved) {
      return `"${input}" matches several nodes; call again with one of these:\n${resolved.candidates.map((c) => `  ${handle_(c)}  ${label(c)}`).join('\n')}`;
    }
    return error(`No node found for "${input}". Try \`ask\` or \`search\` first.`);
  };

  const readOnlyHint = { readOnlyHint: true };

  server.registerTool(
    'ask',
    {
      title: 'Ask the brain',
      description:
        'Best first call. Given a question or keywords, returns the relevant code with summaries, callers/callees, HTTP links, dependents, matching flows/concepts, and the key code. Usually enough to answer.',
      inputSchema: {
        question: z.string().min(1).optional().describe('The question, or keywords such as "delete item permissions".'),
        query: alias,
      },
      annotations: readOnlyHint,
    },
    async ({ question, query }) => {
      const q = question ?? query;
      return q ? tool((brain) => askText(brain, q))() : missing('question');
    },
  );

  server.registerTool(
    'overview',
    {
      title: 'Project overview',
      description: 'Project summary, size, languages, core modules, concepts and flows.',
      annotations: readOnlyHint,
    },
    async () => tool((brain) => overviewText(brain))(),
  );

  server.registerTool(
    'search',
    {
      title: 'Search the brain',
      description: 'Find nodes by name, path or meaning.',
      inputSchema: {
        query: z.string().min(1),
        types: z.array(z.enum(NODE_TYPES)).optional(),
        limit: z.number().int().min(1).max(50).optional().describe('Default 8.'),
      },
      annotations: readOnlyHint,
    },
    async ({ query, types, limit }) => tool((brain) => searchText(brain, query, limit ?? 8, types))(),
  );

  server.registerTool(
    'explain',
    {
      title: 'Explain a node',
      description: 'A node with its summary, parent, children, what it uses and what uses it, concepts and flows.',
      inputSchema: { id: nodeInput.optional(), query: alias },
      annotations: readOnlyHint,
    },
    async ({ id, query }) =>
      tool(async (brain) =>
        withNode(brain, id ?? query, async (node) => {
          const base = explainText(brain, node);
          const note = node.note ? await brain.readNote(node.note) : undefined;
          return note ? `${base}\n\n${note.length > 1500 ? `${note.slice(0, 1500)}…` : note}` : base;
        }),
      )(),
  );

  server.registerTool(
    'impact',
    {
      title: 'Impact of a change',
      description: 'What may break if this node changes: its transitive callers, importers, HTTP clients and dependents.',
      inputSchema: {
        id: nodeInput.optional(),
        query: alias,
        depth: z.number().int().min(1).max(10).optional().describe('Default 3.'),
      },
      annotations: readOnlyHint,
    },
    async ({ id, query, depth }) => tool((brain) => withNode(brain, id ?? query, (node) => impactText(brain, node, depth ?? 3)))(),
  );

  server.registerTool(
    'path',
    {
      title: 'Path between two nodes',
      description: 'The chain of calls/imports/HTTP requests connecting two nodes.',
      inputSchema: { from: nodeInput, to: nodeInput },
      annotations: readOnlyHint,
    },
    async ({ from, to }) =>
      tool((brain) => withNode(brain, from, (a) => withNode(brain, to, (b) => pathText(brain, a, b))))(),
  );

  server.registerTool(
    'neighbors',
    {
      title: 'Neighbors of a node',
      description: 'Nodes directly connected to a node, optionally by relationship and direction.',
      inputSchema: {
        id: nodeInput.optional(),
        query: alias,
        direction: z.enum(['out', 'in', 'both']).optional(),
        edgeTypes: z.array(z.enum(EDGE_TYPES)).optional(),
        depth: z.number().int().min(1).max(5).optional(),
      },
      annotations: readOnlyHint,
    },
    async ({ id, query, direction, edgeTypes, depth }) =>
      tool((brain) => withNode(brain, id ?? query, (node) => neighborsText(brain, node, depth ?? 1, 40, edgeTypes, direction)))(),
  );

  server.registerTool(
    'flow',
    {
      title: 'Steps of a flow',
      description: 'The ordered steps of an end-to-end flow.',
      inputSchema: { id: nodeInput.optional(), query: alias },
      annotations: readOnlyHint,
    },
    async ({ id, query }) =>
      tool((brain) =>
        withNode(brain, id ?? query, (node) =>
          node.type === 'flow' ? flowText(brain, node) : error(`"${node.id}" is a ${node.type}, not a flow.`),
        ),
      )(),
  );

  server.registerTool(
    'source',
    {
      title: 'Read source code',
      description: "Code of a file or symbol with line numbers, from the brain's copy of the repositories (works for repositories not in your workspace).",
      inputSchema: {
        id: nodeInput.optional(),
        query: alias,
        start: z.number().int().min(1).optional(),
        end: z.number().int().min(1).optional().describe('At most 400 lines are returned.'),
      },
      annotations: readOnlyHint,
    },
    async ({ id, query, start, end }) => tool((brain) => withNode(brain, id ?? query, (node) => sourceText(brain, node, start, end)))(),
  );

  server.registerTool(
    'status',
    {
      title: 'Brain freshness',
      description: 'Indexed commit, how far behind the source it is, stale nodes and auto-sync settings.',
      annotations: readOnlyHint,
    },
    async () =>
      tool(async (brain) => {
        const pending = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);
        if (brain.inMemory) {
          // A pushed brain: no checkout or auto-sync to report, only what the graph says.
          const stats = graphStats(brain.graph);
          return [
            `${brain.config.source.name} (${freshness(brain)})`,
            `${stats.totalNodes} nodes, ${stats.totalEdges} edges, ${stats.summarized} summarized, ${stats.stale} stale, ${pending(listTasks(brain.graph, { limit: 0 }).pending)} pending tasks`,
          ].join('\n');
        }
        const { brainStatus } = await import('../brain/status.js');
        const s = await brainStatus(brain.dir);
        return [
          `${s.config.source.name} (${freshness(brain)}${s.source.head ? `, source at ${s.source.head.slice(0, 7)}` : ''}${s.source.behind !== undefined ? `, ${s.source.behind} commit(s) behind` : ''})`,
          `${s.stats.totalNodes} nodes, ${s.stats.totalEdges} edges, ${s.stats.summarized} summarized, ${s.stats.stale} stale, ${pending(s.pendingTasks)} pending tasks`,
          `auto-sync: ${s.config.sync.autoSync ? `on (${s.config.source.branch}, every ${s.config.sync.intervalMinutes} min)` : 'off'}`,
        ].join('\n');
      })(),
  );

  if (options.enrich) {
    server.registerTool(
      'pending_tasks',
      {
        title: 'Pending enrichment tasks',
        description:
          'AI enrichment work the brain still needs (missing or stale summaries, concepts, flows), with the context and instructions for each task. Do a task by reading the code, then call `submit_task`.',
        inputSchema: {
          limit: z.number().int().min(1).max(50).optional().describe('Maximum tasks (default 3).'),
          phase: z.enum(PHASES).optional().describe('Force a phase: modules, project, concepts or flows.'),
        },
        annotations: readOnlyHint,
      },
      async ({ limit, phase }) =>
        tool(async (brain) => (await import('../enrich/index.js')).brainTasks(brain.dir, { limit: limit ?? 3, ...(phase && { phase }) }))(),
    );

    if (!options.readOnly) server.registerTool(
      'submit_task',
      {
        title: 'Submit an enrichment result',
        description:
          'Write AI knowledge into the brain: summaries, notes and tags for existing nodes, and concepts or flows. Use node IDs exactly as given by `pending_tasks`.',
        inputSchema: {
          taskId: z.string().min(1).optional().describe('ID of the task this result answers.'),
          result: z
            .object({
              summaries: z.record(z.string(), z.string()).optional(),
              notes: z.record(z.string(), z.string()).optional(),
              tags: z.record(z.string(), z.array(z.string())).optional(),
              concepts: z
                .array(z.object({ name: z.string(), summary: z.string(), members: z.array(z.string()).optional() }))
                .optional(),
              flows: z.array(z.object({ name: z.string(), summary: z.string(), steps: z.array(z.string()) })).optional(),
            })
            .describe(RESULT_FORMAT),
        },
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      },
      async ({ taskId, result }) => tool(async (brain) => (await import('../enrich/index.js')).writeResult(brain.dir, result, taskId))(),
    );
  }

  // ── Resources: the notes ─────────────────────────────────────────────
  server.registerResource(
    'overview',
    'neuroplex://overview',
    { title: 'Project overview', description: 'The overview note (notes/overview.md).', mimeType: 'text/markdown' },
    async (uri) => {
      const brain = await handle.get();
      const text = (await brain.readNote('notes/overview.md')) ?? '# Overview\n\nRun `neuroplex build` to generate it.\n';
      return { contents: [{ uri: uri.href, mimeType: 'text/markdown', text }] };
    },
  );

  server.registerResource(
    'notes',
    new ResourceTemplate('neuroplex://notes/{+path}', {
      list: async () => {
        const brain = await handle.get();
        const files = await brain.listNotes();
        return {
          resources: files.map((f) => ({ uri: `neuroplex://notes/${f}`, name: f, mimeType: 'text/markdown' })),
        };
      },
    }),
    { title: 'Brain notes', description: 'Human-readable notes about modules, concepts and flows.', mimeType: 'text/markdown' },
    async (uri, { path }) => {
      const brain = await handle.get();
      const text = await brain.readNote(`notes/${String(path)}`);
      if (text === undefined) throw new Error(`Note not found: ${String(path)}`);
      return { contents: [{ uri: uri.href, mimeType: 'text/markdown', text }] };
    },
  );

  return server;
}

export type { NodeRef };
