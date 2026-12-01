import { indexedVersion } from '../config/config.js';
import { readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { brainStatus } from '../brain/status.js';
import { graphStats } from '../brain/stats.js';
import { brainTasks, PHASES, RESULT_FORMAT, writeResult } from '../enrich/index.js';
import { EDGE_TYPES, NODE_TYPES } from '../graph/schema.js';
import { Brain } from '../query/brain.js';
import { readNodeSource, SourceError } from '../query/source.js';
import {
  explain,
  findPath,
  flowSteps,
  impact,
  neighbors,
  projectNode,
  ref,
  resolveRef,
  type NodeRef,
} from '../query/queries.js';
import { VERSION } from '../version.js';

export const SERVER_INSTRUCTIONS = `Neuroplex is a knowledge graph ("brain") of a codebase: modules, files, symbols, external packages, and AI-written concepts and flows, connected by contains/imports/calls/depends_on/extends/implements relationships.

How to use it:
- Call \`overview\` first to learn the project's shape.
- Use \`search\` to find nodes by name, path or meaning, then \`explain\` for details and relationships.
- Before changing code, call \`impact\` to see what depends on it.
- Use \`path\` to see how two parts of the code are connected, and \`neighbors\` to explore around a node.
- Use \`source\` to read the code of any file or symbol in the brain, including repositories that are not open in your workspace.
- Tools accept node IDs (e.g. "symbol:src/auth/login.ts#login"), file or module paths, or symbol names.

Keeping it smart: \`pending_tasks\` lists missing or stale knowledge; when you have spare capacity and the user agrees, do a task by reading the code and record it with \`submit_task\`.

Freshness: every response includes \`indexedCommit\`, the source commit the brain reflects (one per repository for multi-repo brains, e.g. \`backend@d27b2cb, frontend@9ab657e\`). Nodes marked \`stale: true\` have AI-written summaries that may be outdated: verify against the source code before relying on them.`;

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
  /** Leave out the only writing tool (`submit_task`), e.g. on a shared team server. */
  readOnly?: boolean;
}

const json = (value: unknown): CallToolResult => ({
  content: [{ type: 'text', text: JSON.stringify(value) }],
});

const error = (message: string): CallToolResult => ({
  content: [{ type: 'text', text: message }],
  isError: true,
});

const nodeInput = z
  .string()
  .min(1)
  .describe('Node ID, file or module path, or symbol name (e.g. "src/auth/login.ts", "Session.refresh").');

/**
 * Creates the Neuroplex MCP server for a brain directory, or for a loaded
 * handle shared between servers. The caller connects a transport (stdio for
 * `neuroplex serve`, Streamable HTTP in `http.ts`, in-memory in tests).
 */
export async function createServer(brain: string | BrainHandle, options: ServerOptions = {}): Promise<McpServer> {
  const handle = typeof brain === 'string' ? await BrainHandle.load(brain) : brain;
  const server = new McpServer(
    { name: 'neuroplex', version: VERSION },
    { instructions: SERVER_INSTRUCTIONS },
  );

  /** Runs a tool against the current brain, adding `indexedCommit` to the response. */
  const tool = (fn: (brain: Brain) => Promise<unknown> | unknown) => async (): Promise<CallToolResult> => {
    try {
      const brain = await handle.get();
      const result = await fn(brain);
      if (result && typeof result === 'object' && 'isError' in result) return result as CallToolResult;
      return json({ indexedCommit: indexedVersion(brain.config), ...(result as object) });
    } catch (err) {
      return error(`Neuroplex error: ${(err as Error).message}`);
    }
  };

  /** Resolves a node argument, or returns a helpful error with candidates. */
  const withNode = (brain: Brain, input: string, fn: (node: NonNullable<ReturnType<Brain['graph']['getNode']>>) => unknown) => {
    const resolved = resolveRef(brain.graph, brain.search, input);
    if ('node' in resolved) return fn(resolved.node);
    if ('candidates' in resolved) {
      return {
        ambiguous: true,
        message: `"${input}" matches several nodes; call again with one of these IDs.`,
        candidates: resolved.candidates,
      };
    }
    return error(`No node found for "${input}". Try \`search\` first.`);
  };

  server.registerTool(
    'overview',
    {
      title: 'Project overview',
      description: 'The best first call: project summary, size, languages, core modules, most-used symbols, external packages, concepts and flows.',
      annotations: { readOnlyHint: true },
    },
    async () =>
      tool(async (brain) => {
        const stats = graphStats(brain.graph);
        const project = projectNode(brain.graph);
        const only = (type: string) => [...brain.graph.nodes()].filter((n) => n.type === type).map(ref);
        const top = (list: { node: Parameters<typeof ref>[0]; count: number }[]) =>
          list.map((r) => ({ ...ref(r.node), count: r.count }));
        return {
          project: { name: brain.config.source.name, ...(project?.summary && { summary: project.summary }) },
          source: brain.config.source,
          counts: stats.nodes,
          edges: stats.totalEdges,
          languages: stats.languages,
          staleNodes: stats.stale,
          coreModules: top(stats.coreModules),
          mostUsedSymbols: top(stats.hotSymbols),
          externalPackages: top(stats.topPackages),
          concepts: only('concept'),
          flows: only('flow'),
        };
      })(),
  );

  server.registerTool(
    'search',
    {
      title: 'Search the brain',
      description: 'Full-text search over node names, paths, tags and AI summaries. Returns the best matches.',
      inputSchema: {
        query: z.string().min(1).describe('Words to look for, e.g. "user authentication" or "parseConfig".'),
        types: z.array(z.enum(NODE_TYPES)).optional().describe('Only return these node types.'),
        limit: z.number().int().min(1).max(100).optional().describe('Maximum results (default 20).'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ query, types, limit }) =>
      tool((brain) => {
        const hits = brain.search.search(query, { ...(types && { types }), limit: limit ?? 20 });
        return { query, results: hits.map((h) => ({ ...ref(brain.graph.getNode(h.id)!), score: round(h.score) })) };
      })(),
  );

  server.registerTool(
    'get_node',
    {
      title: 'Get a node',
      description: 'One node with all its fields, including the path of its note if it has one.',
      inputSchema: { id: nodeInput },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => tool((brain) => withNode(brain, id, (node) => ({ node })))(),
  );

  server.registerTool(
    'explain',
    {
      title: 'Explain a node',
      description:
        'Everything about a node in one call: summary, parent, children, what it uses and what uses it (imports, calls, depends_on, extends, implements), concepts and flows.',
      inputSchema: { id: nodeInput },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) =>
      tool(async (brain) =>
        withNode(brain, id, async (node) => {
          const result = explain(brain.graph, node);
          const note = node.note ? await brain.readNote(node.note) : undefined;
          return note ? { ...result, noteContent: note } : result;
        }),
      )(),
  );

  server.registerTool(
    'impact',
    {
      title: 'Impact of a change',
      description:
        'What may break if this node changes: everything that transitively calls, imports, extends or depends on it, nearest first. Use before editing code.',
      inputSchema: {
        id: nodeInput,
        depth: z.number().int().min(1).max(10).optional().describe('How many levels to follow (default 3).'),
        limit: z.number().int().min(1).max(500).optional().describe('Maximum nodes returned (default 100).'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ id, depth, limit }) =>
      tool((brain) => withNode(brain, id, (node) => impact(brain.graph, node, depth ?? 3, limit ?? 100)))(),
  );

  server.registerTool(
    'path',
    {
      title: 'Path between two nodes',
      description: 'The shortest chain of calls/imports/dependencies connecting two nodes, showing how one reaches the other.',
      inputSchema: { from: nodeInput, to: nodeInput },
      annotations: { readOnlyHint: true },
    },
    async ({ from, to }) =>
      tool((brain) =>
        withNode(brain, from, (a) => withNode(brain, to, (b) => findPath(brain.graph, a, b))),
      )(),
  );

  server.registerTool(
    'neighbors',
    {
      title: 'Neighbors of a node',
      description: 'Nodes connected to a node, optionally filtered by relationship and direction, up to a given depth.',
      inputSchema: {
        id: nodeInput,
        direction: z.enum(['out', 'in', 'both']).optional().describe('out = what it points to, in = what points to it (default both).'),
        edgeTypes: z.array(z.enum(EDGE_TYPES)).optional().describe('Only follow these relationships.'),
        depth: z.number().int().min(1).max(5).optional().describe('Levels to follow (default 1).'),
        limit: z.number().int().min(1).max(500).optional().describe('Maximum nodes returned (default 50).'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ id, direction, edgeTypes, depth, limit }) =>
      tool((brain) =>
        withNode(brain, id, (node) =>
          neighbors(brain.graph, node, {
            ...(direction && { direction }),
            ...(edgeTypes && { edgeTypes }),
            ...(depth && { depth }),
            ...(limit && { limit }),
          }),
        ),
      )(),
  );

  server.registerTool(
    'flow',
    {
      title: 'Steps of a flow',
      description: 'The ordered steps (symbols) of an end-to-end flow written during AI enrichment.',
      inputSchema: { id: nodeInput },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) =>
      tool((brain) =>
        withNode(brain, id, (node) =>
          node.type === 'flow' ? flowSteps(brain.graph, node) : error(`"${node.id}" is a ${node.type}, not a flow.`),
        ),
      )(),
  );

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
      annotations: { readOnlyHint: true },
    },
    async ({ limit, phase }) =>
      tool((brain) => brainTasks(brain.dir, { limit: limit ?? 3, ...(phase && { phase }) }))(),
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
    async ({ taskId, result }) => tool((brain) => writeResult(brain.dir, result, taskId))(),
  );

  server.registerTool(
    'source',
    {
      title: 'Read source code',
      description:
        "The code behind a file or symbol, with line numbers, read from the brain's own copy of the repositories. Use it to see code from another repository of the system (e.g. the frontend while working in the backend). Defaults to the symbol's lines, or the first 400 lines of a file.",
      inputSchema: {
        id: nodeInput,
        start: z.number().int().min(1).optional().describe('First line (1-based).'),
        end: z.number().int().min(1).optional().describe('Last line (inclusive; at most 400 lines are returned).'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ id, start, end }) =>
      tool((brain) =>
        withNode(brain, id, async (node) => {
          try {
            return await readNodeSource(brain, node, { ...(start && { start }), ...(end && { end }) });
          } catch (err) {
            if (err instanceof SourceError) return error(err.message);
            throw err;
          }
        }),
      )(),
  );

  server.registerTool(
    'status',
    {
      title: 'Brain freshness',
      description: 'Indexed commit and branch, how far behind the local source checkout it is, stale nodes, and auto-sync settings.',
      annotations: { readOnlyHint: true },
    },
    async () =>
      tool(async (brain) => {
        const s = await brainStatus(brain.dir);
        return {
          source: s.config.source,
          ...(s.source.head && { sourceHead: s.source.head }),
          ...(s.source.behind !== undefined && { commitsBehind: s.source.behind }),
          nodes: s.stats.totalNodes,
          edges: s.stats.totalEdges,
          summarized: s.stats.summarized,
          stale: s.stats.stale,
          pendingTasks: s.pendingTasks,
          sync: { ...s.config.sync, ...s.sync },
        };
      })(),
  );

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
        const files = await listNotes(join(brain.dir, 'notes'));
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

async function listNotes(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => []);
  return entries
    .filter((e) => e.isFile() && e.name.endsWith('.md'))
    .map((e) => relative(dir, join(e.parentPath, e.name)).replace(/\\/g, '/'))
    .sort();
}

const round = (n: number): number => Math.round(n * 1000) / 1000;

export type { NodeRef };
