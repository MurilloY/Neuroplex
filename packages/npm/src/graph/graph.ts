import { parseId } from './ids.js';
import {
  GraphEdgeSchema,
  GraphNodeSchema,
  type EdgeType,
  type GraphEdge,
  type GraphEdgeInput,
  type GraphNode,
  type GraphNodeInput,
} from './schema.js';

/** Unique key of an edge: there is at most one edge of a given type between two nodes. */
export function edgeKey(edge: Pick<GraphEdge, 'from' | 'type' | 'to'>): string {
  return `${edge.from}\u0000${edge.type}\u0000${edge.to}`;
}

export class GraphError extends Error {
  override name = 'GraphError';
}

/**
 * In-memory knowledge graph with adjacency indexes.
 *
 * Kept small, because a hosted brain has to fit in a Cloudflare Worker: an edge refers to the
 * very ID strings of its nodes, and repeated paths and provenances are stored once.
 *
 * Invariants:
 * - every node passes `GraphNodeSchema` and its ID prefix matches its `type`;
 * - every edge passes `GraphEdgeSchema` and both endpoints exist;
 * - removing a node removes all of its edges.
 */
export class Graph {
  readonly #nodes = new Map<string, GraphNode>();
  /** Insertion order, which decides ties in rankings. */
  readonly #edges = new Set<GraphEdge>();
  readonly #out = new Map<string, GraphEdge[]>();
  readonly #in = new Map<string, GraphEdge[]>();
  readonly #strings = new Map<string, string>();
  readonly #provenances = new Map<string, NonNullable<GraphNode['provenance']>>();

  /** Builds a graph from records, validating everything. */
  static fromRecords(nodes: Iterable<GraphNodeInput>, edges: Iterable<GraphEdgeInput>): Graph {
    const graph = new Graph();
    for (const node of nodes) graph.addNode(node);
    for (const edge of edges) graph.addEdge(edge);
    return graph;
  }

  get nodeCount(): number {
    return this.#nodes.size;
  }

  get edgeCount(): number {
    return this.#edges.size;
  }

  // ── Nodes ──────────────────────────────────────────────────────────────

  hasNode(id: string): boolean {
    return this.#nodes.has(id);
  }

  getNode(id: string): GraphNode | undefined {
    return this.#nodes.get(id);
  }

  /** Adds a new node. Throws if a node with the same ID already exists. */
  addNode(input: GraphNodeInput): GraphNode {
    return this.addParsedNode(parseNode(input));
  }

  /** `addNode` for a record that already went through `GraphNodeSchema` (a line of `nodes.jsonl`). */
  addParsedNode(node: GraphNode): GraphNode {
    checkNode(node);
    if (this.#nodes.has(node.id)) throw new GraphError(`Node "${node.id}" already exists`);
    this.#nodes.set(node.id, this.#compact(node));
    return node;
  }

  /** Adds a node or fully replaces an existing one (edges are kept). */
  upsertNode(input: GraphNodeInput): GraphNode {
    const node = checkNode(parseNode(input));
    this.#nodes.set(node.id, this.#compact(node));
    return node;
  }

  /** Merges `patch` into an existing node. `id` and `type` cannot change. */
  updateNode(id: string, patch: Partial<Omit<GraphNodeInput, 'id' | 'type'>>): GraphNode {
    const current = this.#nodes.get(id);
    if (!current) throw new GraphError(`Node "${id}" does not exist`);
    const node = checkNode(parseNode({ ...current, ...patch, id: current.id, type: current.type }));
    this.#nodes.set(id, this.#compact(node));
    return node;
  }

  /** Removes a node and every edge touching it. Returns false if it did not exist. */
  removeNode(id: string): boolean {
    if (!this.#nodes.has(id)) return false;
    for (const edge of [...(this.#out.get(id) ?? []), ...(this.#in.get(id) ?? [])]) this.#deleteEdge(edge);
    this.#out.delete(id);
    this.#in.delete(id);
    this.#nodes.delete(id);
    return true;
  }

  nodes(): IterableIterator<GraphNode> {
    return this.#nodes.values();
  }

  // ── Edges ──────────────────────────────────────────────────────────────

  hasEdge(from: string, type: EdgeType, to: string): boolean {
    return this.getEdge(from, type, to) !== undefined;
  }

  getEdge(from: string, type: EdgeType, to: string): GraphEdge | undefined {
    // Look through the shorter list: a hub on one end is rarely a hub on the other.
    const out = this.#out.get(from);
    const into = this.#in.get(to);
    if (!out || !into) return undefined;
    return out.length <= into.length ? out.find((e) => e.to === to && e.type === type) : into.find((e) => e.from === from && e.type === type);
  }

  /** Adds an edge, or replaces its `props` if the same edge already exists. */
  addEdge(input: GraphEdgeInput): GraphEdge {
    const parsed = GraphEdgeSchema.safeParse(input);
    if (!parsed.success) {
      throw new GraphError(`Invalid edge ${describeEdge(input)}: ${parsed.error.message}`);
    }
    return this.addParsedEdge(parsed.data);
  }

  /** `addEdge` for a record that already went through `GraphEdgeSchema` (a line of `edges.jsonl`). */
  addParsedEdge(edge: GraphEdge): GraphEdge {
    const [from, to] = [edge.from, edge.to].map((end) => {
      const node = this.#nodes.get(end);
      if (!node) throw new GraphError(`Edge ${describeEdge(edge)} references missing node "${end}"`);
      return node.id;
    }) as [string, string];
    edge.from = from;
    edge.to = to;
    const existing = this.getEdge(from, edge.type, to);
    if (existing) {
      if (edge.props) existing.props = edge.props;
      else delete existing.props;
      return existing;
    }
    this.#edges.add(edge);
    index(this.#out, from, edge);
    index(this.#in, to, edge);
    return edge;
  }

  removeEdge(from: string, type: EdgeType, to: string): boolean {
    const edge = this.getEdge(from, type, to);
    return edge !== undefined && this.#deleteEdge(edge);
  }

  edges(): IterableIterator<GraphEdge> {
    return this.#edges.values();
  }

  /** Edges leaving `id`, optionally filtered by type. */
  outgoing(id: string, types?: readonly EdgeType[]): GraphEdge[] {
    return this.#collect(this.#out.get(id), types);
  }

  /** Edges arriving at `id`, optionally filtered by type. */
  incoming(id: string, types?: readonly EdgeType[]): GraphEdge[] {
    return this.#collect(this.#in.get(id), types);
  }

  // ── Internals ──────────────────────────────────────────────────────────

  #collect(edges: GraphEdge[] | undefined, types?: readonly EdgeType[]): GraphEdge[] {
    if (!edges) return [];
    return types ? edges.filter((e) => types.includes(e.type)) : [...edges];
  }

  #deleteEdge(edge: GraphEdge): boolean {
    if (!this.#edges.delete(edge)) return false;
    for (const list of [this.#out.get(edge.from), this.#in.get(edge.to)]) {
      const at = list?.indexOf(edge) ?? -1;
      if (at >= 0) list!.splice(at, 1);
    }
    return true;
  }

  /** Shares the strings and provenances that many nodes repeat. */
  #compact(node: GraphNode): GraphNode {
    if (node.path) node.path = this.#share(node.path);
    if (node.language) node.language = this.#share(node.language);
    if (node.provenance) {
      const key = `${node.provenance.structural ?? ''}\n${node.provenance.semantic ?? ''}`;
      const shared = this.#provenances.get(key);
      if (shared) node.provenance = shared;
      else this.#provenances.set(key, node.provenance);
    }
    return node;
  }

  #share(text: string): string {
    const shared = this.#strings.get(text);
    if (shared !== undefined) return shared;
    this.#strings.set(text, text);
    return text;
  }
}

function parseNode(input: GraphNodeInput): GraphNode {
  const parsed = GraphNodeSchema.safeParse(input);
  if (!parsed.success) {
    throw new GraphError(`Invalid node "${String(input?.id)}": ${parsed.error.message}`);
  }
  return parsed.data;
}

function checkNode(node: GraphNode): GraphNode {
  let idType: string;
  try {
    idType = parseId(node.id).type;
  } catch (err) {
    throw new GraphError((err as Error).message);
  }
  if (idType !== node.type) {
    throw new GraphError(`Node "${node.id}" has type "${node.type}" but its ID is a "${idType}" ID`);
  }
  if (node.kind !== undefined && node.type !== 'symbol') {
    throw new GraphError(`Node "${node.id}": only symbol nodes can have a "kind"`);
  }
  return node;
}

function index(map: Map<string, GraphEdge[]>, id: string, edge: GraphEdge): void {
  const list = map.get(id);
  if (list) list.push(edge);
  else map.set(id, [edge]);
}

function describeEdge(edge: Partial<GraphEdgeInput>): string {
  return `${String(edge?.from)} -[${String(edge?.type)}]-> ${String(edge?.to)}`;
}
