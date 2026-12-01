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
 * Invariants:
 * - every node passes `GraphNodeSchema` and its ID prefix matches its `type`;
 * - every edge passes `GraphEdgeSchema` and both endpoints exist;
 * - removing a node removes all of its edges.
 */
export class Graph {
  readonly #nodes = new Map<string, GraphNode>();
  readonly #edges = new Map<string, GraphEdge>();
  readonly #out = new Map<string, Set<string>>();
  readonly #in = new Map<string, Set<string>>();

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
    const node = validateNode(input);
    if (this.#nodes.has(node.id)) throw new GraphError(`Node "${node.id}" already exists`);
    this.#nodes.set(node.id, node);
    return node;
  }

  /** Adds a node or fully replaces an existing one (edges are kept). */
  upsertNode(input: GraphNodeInput): GraphNode {
    const node = validateNode(input);
    this.#nodes.set(node.id, node);
    return node;
  }

  /** Merges `patch` into an existing node. `id` and `type` cannot change. */
  updateNode(id: string, patch: Partial<Omit<GraphNodeInput, 'id' | 'type'>>): GraphNode {
    const current = this.#nodes.get(id);
    if (!current) throw new GraphError(`Node "${id}" does not exist`);
    const node = validateNode({ ...current, ...patch, id: current.id, type: current.type });
    this.#nodes.set(id, node);
    return node;
  }

  /** Removes a node and every edge touching it. Returns false if it did not exist. */
  removeNode(id: string): boolean {
    if (!this.#nodes.has(id)) return false;
    for (const key of [...(this.#out.get(id) ?? []), ...(this.#in.get(id) ?? [])]) {
      this.#deleteEdgeByKey(key);
    }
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
    return this.#edges.has(edgeKey({ from, type, to }));
  }

  getEdge(from: string, type: EdgeType, to: string): GraphEdge | undefined {
    return this.#edges.get(edgeKey({ from, type, to }));
  }

  /** Adds an edge, or replaces its `props` if the same edge already exists. */
  addEdge(input: GraphEdgeInput): GraphEdge {
    const parsed = GraphEdgeSchema.safeParse(input);
    if (!parsed.success) {
      throw new GraphError(`Invalid edge ${describeEdge(input)}: ${parsed.error.message}`);
    }
    const edge = parsed.data;
    for (const end of [edge.from, edge.to]) {
      if (!this.#nodes.has(end)) {
        throw new GraphError(`Edge ${describeEdge(edge)} references missing node "${end}"`);
      }
    }
    const key = edgeKey(edge);
    this.#edges.set(key, edge);
    index(this.#out, edge.from, key);
    index(this.#in, edge.to, key);
    return edge;
  }

  removeEdge(from: string, type: EdgeType, to: string): boolean {
    return this.#deleteEdgeByKey(edgeKey({ from, type, to }));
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

  #collect(keys: Set<string> | undefined, types?: readonly EdgeType[]): GraphEdge[] {
    if (!keys) return [];
    const result: GraphEdge[] = [];
    for (const key of keys) {
      const edge = this.#edges.get(key);
      if (edge && (!types || types.includes(edge.type))) result.push(edge);
    }
    return result;
  }

  #deleteEdgeByKey(key: string): boolean {
    const edge = this.#edges.get(key);
    if (!edge) return false;
    this.#edges.delete(key);
    this.#out.get(edge.from)?.delete(key);
    this.#in.get(edge.to)?.delete(key);
    return true;
  }
}

function validateNode(input: GraphNodeInput): GraphNode {
  const parsed = GraphNodeSchema.safeParse(input);
  if (!parsed.success) {
    throw new GraphError(`Invalid node "${String(input?.id)}": ${parsed.error.message}`);
  }
  const node = parsed.data;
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

function index(map: Map<string, Set<string>>, id: string, key: string): void {
  let set = map.get(id);
  if (!set) map.set(id, (set = new Set()));
  set.add(key);
}

function describeEdge(edge: Partial<GraphEdgeInput>): string {
  return `${String(edge?.from)} -[${String(edge?.type)}]-> ${String(edge?.to)}`;
}
