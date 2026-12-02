import type { Graph } from '../graph/graph.js';
import { fileId, moduleId, normalizePath, PROJECT_ID } from '../graph/ids.js';
import type { EdgeType, GraphEdge, GraphNode, NodeType } from '../graph/schema.js';
import type { SearchIndex } from './search.js';

/**
 * Read-only queries behind the MCP tools (docs/ARCHITECTURE.md §8.1).
 * Every function takes the graph and returns plain JSON-serializable data.
 */

/** Compact node view used in every response, to keep payloads small. */
export interface NodeRef {
  id: string;
  type: NodeType;
  name: string;
  kind?: string;
  path?: string;
  /** `start-end` lines, for symbols. */
  lines?: string;
  summary?: string;
  /** Documentation from the code itself, shown when there is no AI summary yet. */
  doc?: string;
  tags?: string[];
  /** Present (true) only when AI-written data may be outdated. */
  stale?: true;
}

export function ref(node: GraphNode): NodeRef {
  const r: NodeRef = { id: node.id, type: node.type, name: node.name };
  if (node.kind) r.kind = node.kind;
  if (node.path) r.path = node.path;
  if (node.range) r.lines = `${node.range.start}-${node.range.end}`;
  if (node.summary) r.summary = node.summary;
  else if (node.doc) r.doc = node.doc;
  if (node.tags?.length) r.tags = node.tags;
  if (node.stale) r.stale = true;
  return r;
}

// ── Resolving what the caller means ───────────────────────────────────

export type Resolved = { node: GraphNode } | { candidates: NodeRef[] } | { notFound: true };

/**
 * Accepts a node ID, a file/module path, or a (qualified) symbol name, so the
 * AI does not need to know exact IDs. Ambiguous names return candidates.
 */
export function resolveRef(graph: Graph, search: SearchIndex, input: string): Resolved {
  const q = input.trim();
  const direct = graph.getNode(q);
  if (direct) return { node: direct };
  // Compact handles (`app/crud.py#authenticate`) drop the `symbol:` prefix.
  const symbol = q.includes('#') ? graph.getNode(`symbol:${q}`) : undefined;
  if (symbol) return { node: symbol };

  for (const make of [fileId, moduleId]) {
    try {
      const node = graph.getNode(make(normalizePath(q)));
      if (node) return { node };
    } catch {
      // not a valid path
    }
  }

  const exact: GraphNode[] = [];
  const lastSegment: GraphNode[] = [];
  const lower = q.toLowerCase();
  const insensitive: GraphNode[] = [];
  for (const node of graph.nodes()) {
    if (node.type === 'project') continue;
    if (node.name === q) exact.push(node);
    else if (node.name.endsWith(`.${q}`)) lastSegment.push(node);
    else if (node.name.toLowerCase() === lower) insensitive.push(node);
  }
  for (const group of [exact, lastSegment, insensitive]) {
    if (group.length === 1) return { node: group[0]! };
    if (group.length > 1) return { candidates: sortById(group).slice(0, 15).map(ref) };
  }

  const hits = search.search(q, { limit: 8 });
  if (hits.length) return { candidates: hits.map((h) => ref(graph.getNode(h.id)!)) };
  return { notFound: true };
}

// ── explain ───────────────────────────────────────────────────────────

const DEPENDENCY_EDGES: readonly EdgeType[] = ['imports', 'calls', 'requests', 'depends_on', 'extends', 'implements'];
const LIST_LIMIT = 25;

export interface EdgeGroup {
  total: number;
  nodes: NodeRef[];
}

export interface Explanation {
  node: NodeRef & { note?: string; hash?: string };
  parent?: NodeRef;
  children?: EdgeGroup;
  /** What this node uses, by relationship. */
  uses: Partial<Record<EdgeType, EdgeGroup>>;
  /** What uses this node, by relationship. */
  usedBy: Partial<Record<EdgeType, EdgeGroup>>;
  concepts?: NodeRef[];
  flows?: NodeRef[];
}

export function explain(graph: Graph, node: GraphNode): Explanation {
  const out: Explanation = { node: { ...ref(node) }, uses: {}, usedBy: {} };
  if (node.note) out.node.note = node.note;

  const parent = graph.incoming(node.id, ['contains'])[0];
  if (parent) out.parent = ref(graph.getNode(parent.from)!);
  const children = graph.outgoing(node.id, ['contains']).map((e) => graph.getNode(e.to)!);
  if (children.length) out.children = group(children);

  for (const type of DEPENDENCY_EDGES) {
    const uses = graph.outgoing(node.id, [type]).map((e) => graph.getNode(e.to)!);
    if (uses.length) out.uses[type] = group(uses);
    const usedBy = graph.incoming(node.id, [type]).map((e) => graph.getNode(e.from)!);
    if (usedBy.length) out.usedBy[type] = group(usedBy);
  }

  const concepts = graph.outgoing(node.id, ['implements_concept']).map((e) => graph.getNode(e.to)!);
  if (concepts.length) out.concepts = concepts.map(ref);
  const flows = graph.outgoing(node.id, ['step_of']).map((e) => graph.getNode(e.to)!);
  if (flows.length) out.flows = flows.map(ref);
  if (node.type === 'concept') {
    const members = graph.incoming(node.id, ['implements_concept', 'related_to']).map((e) => graph.getNode(e.from)!);
    if (members.length) out.usedBy.implements_concept = group(members);
  }
  return out;
}

function group(nodes: GraphNode[]): EdgeGroup {
  return { total: nodes.length, nodes: sortById(nodes).slice(0, LIST_LIMIT).map(ref) };
}

// ── impact ────────────────────────────────────────────────────────────

/** Reverse relationships followed to find what a change can break, per node type. */
const IMPACT_EDGES: Record<NodeType, readonly EdgeType[]> = {
  symbol: ['calls', 'requests', 'extends', 'implements'],
  file: ['imports'],
  module: ['depends_on'],
  package: ['imports'],
  project: [],
  concept: ['implements_concept'],
  flow: ['step_of'],
};

export interface ImpactEntry extends NodeRef {
  depth: number;
  /** Relationship through which this node depends on the previous level. */
  via: EdgeType;
}

export interface Impact {
  target: NodeRef;
  /** Affected nodes, nearest first. */
  affected: ImpactEntry[];
  total: number;
  truncated: boolean;
  /** Distinct files containing affected nodes. */
  files: number;
}

export function impact(graph: Graph, node: GraphNode, maxDepth = 3, limit = 100): Impact {
  // Changing a class can break callers of any of its members, so start from them too.
  const members =
    node.type === 'symbol'
      ? graph.outgoing(node.id, ['contains']).map((e) => graph.getNode(e.to)!)
      : [];
  const seen = new Set([node.id, ...members.map((m) => m.id)]);
  const affected: ImpactEntry[] = [];
  let frontier = [node, ...members];
  for (let depth = 1; depth <= maxDepth && frontier.length; depth++) {
    const next: GraphNode[] = [];
    for (const current of frontier) {
      for (const edge of graph.incoming(current.id, IMPACT_EDGES[current.type])) {
        if (seen.has(edge.from)) continue;
        seen.add(edge.from);
        const dependent = graph.getNode(edge.from)!;
        affected.push({ ...ref(dependent), depth, via: edge.type });
        next.push(dependent);
      }
    }
    frontier = next;
  }
  affected.sort((a, b) => a.depth - b.depth || (a.id < b.id ? -1 : 1));
  const files = new Set(affected.map((a) => a.path).filter(Boolean));
  return {
    target: ref(node),
    affected: affected.slice(0, limit),
    total: affected.length,
    truncated: affected.length > limit,
    files: files.size,
  };
}

// ── path ──────────────────────────────────────────────────────────────

const PATH_EDGES: readonly EdgeType[] = ['calls', 'requests', 'imports', 'depends_on', 'extends', 'implements', 'contains'];

export interface PathStep {
  node: NodeRef;
  /** Relationship from the previous step to this one (absent on the first step). */
  edge?: EdgeType;
}

export interface PathResult {
  found: boolean;
  /** `forward` when `from` reaches `to`; `reverse` when only `to` reaches `from`. */
  direction?: 'forward' | 'reverse';
  steps: PathStep[];
}

/** Shortest dependency path between two nodes (breadth-first, both directions tried). */
export function findPath(graph: Graph, from: GraphNode, to: GraphNode, maxDepth = 10): PathResult {
  const forward = bfs(graph, from.id, to.id, maxDepth);
  if (forward) return { found: true, direction: 'forward', steps: forward };
  const reverse = bfs(graph, to.id, from.id, maxDepth);
  if (reverse) return { found: true, direction: 'reverse', steps: reverse };
  return { found: false, steps: [] };
}

function bfs(graph: Graph, start: string, goal: string, maxDepth: number): PathStep[] | undefined {
  const prev = new Map<string, GraphEdge | null>([[start, null]]);
  let frontier = [start];
  for (let depth = 0; depth < maxDepth && frontier.length && !prev.has(goal); depth++) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const edge of graph.outgoing(id, PATH_EDGES)) {
        if (prev.has(edge.to)) continue;
        prev.set(edge.to, edge);
        next.push(edge.to);
      }
    }
    frontier = next;
  }
  if (!prev.has(goal)) return undefined;
  const steps: PathStep[] = [];
  for (let id: string | undefined = goal; id !== undefined; ) {
    const edge: GraphEdge | null | undefined = prev.get(id);
    const step: PathStep = { node: ref(graph.getNode(id)!) };
    if (edge) step.edge = edge.type;
    steps.unshift(step);
    id = edge ? edge.from : undefined;
  }
  return steps;
}

// ── neighbors ─────────────────────────────────────────────────────────

export interface NeighborOptions {
  direction?: 'out' | 'in' | 'both';
  edgeTypes?: readonly EdgeType[];
  depth?: number;
  limit?: number;
}

export interface Neighbor extends NodeRef {
  depth: number;
  edge: EdgeType;
  direction: 'out' | 'in';
}

export function neighbors(graph: Graph, node: GraphNode, options: NeighborOptions = {}) {
  const { direction = 'both', edgeTypes, depth = 1, limit = 50 } = options;
  const seen = new Set([node.id]);
  const found: Neighbor[] = [];
  let frontier = [node.id];
  for (let d = 1; d <= depth && frontier.length; d++) {
    const next: string[] = [];
    for (const id of frontier) {
      const edges: [GraphEdge, 'out' | 'in'][] = [];
      if (direction !== 'in') edges.push(...graph.outgoing(id, edgeTypes).map((e) => [e, 'out'] as [GraphEdge, 'out']));
      if (direction !== 'out') edges.push(...graph.incoming(id, edgeTypes).map((e) => [e, 'in'] as [GraphEdge, 'in']));
      for (const [edge, dir] of edges) {
        const other = dir === 'out' ? edge.to : edge.from;
        if (seen.has(other)) continue;
        seen.add(other);
        found.push({ ...ref(graph.getNode(other)!), depth: d, edge: edge.type, direction: dir });
        next.push(other);
      }
    }
    frontier = next;
  }
  found.sort((a, b) => a.depth - b.depth || (a.id < b.id ? -1 : 1));
  return { node: ref(node), neighbors: found.slice(0, limit), total: found.length, truncated: found.length > limit };
}

// ── flow ──────────────────────────────────────────────────────────────

export function flowSteps(graph: Graph, flow: GraphNode) {
  const steps = graph
    .incoming(flow.id, ['step_of'])
    .map((e) => ({ order: Number(e.props?.order ?? Number.MAX_SAFE_INTEGER), node: graph.getNode(e.from)! }))
    .sort((a, b) => a.order - b.order || (a.node.id < b.node.id ? -1 : 1));
  return { flow: ref(flow), steps: steps.map((s, i) => ({ step: i + 1, ...ref(s.node) })) };
}

// ── helpers ───────────────────────────────────────────────────────────

export function projectNode(graph: Graph): GraphNode | undefined {
  return graph.getNode(PROJECT_ID);
}

function sortById(nodes: GraphNode[]): GraphNode[] {
  return [...nodes].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
