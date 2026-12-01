import { Graph } from '../graph/graph.js';
import type { EdgeType, GraphNode, NodeType } from '../graph/schema.js';

/** Node and edge types produced by the AI (enrichment), never by the scanner. */
const SEMANTIC_NODE_TYPES: ReadonlySet<NodeType> = new Set(['concept', 'flow']);
const SEMANTIC_EDGE_TYPES: ReadonlySet<EdgeType> = new Set(['implements_concept', 'step_of', 'related_to']);

/** Tags the scanner manages; every other tag came from enrichment. */
const STRUCTURAL_TAGS: ReadonlySet<string> = new Set(['exported']);

const hasSemantic = (node: GraphNode): boolean =>
  node.summary !== undefined ||
  node.note !== undefined ||
  node.provenance?.semantic !== undefined ||
  (node.tags ?? []).some((t) => !STRUCTURAL_TAGS.has(t));

/**
 * Combines a fresh structural graph with the previous brain:
 *
 * - structural nodes and edges always come from `fresh`;
 * - semantic fields (summary, note, extra tags, semantic provenance) carry over
 *   to nodes that still exist, and are flagged `stale` when the node's hash changed;
 * - concept/flow nodes and semantic edges are kept when their endpoints still exist.
 */
export function mergeSemantic(previous: Graph, fresh: Graph): { graph: Graph; kept: number; stale: number } {
  const graph = Graph.fromRecords(fresh.nodes(), fresh.edges());
  let kept = 0;
  let stale = 0;

  for (const old of previous.nodes()) {
    if (SEMANTIC_NODE_TYPES.has(old.type)) {
      graph.upsertNode(old);
      kept++;
      continue;
    }
    const current = graph.getNode(old.id);
    if (!current || !hasSemantic(old)) continue;

    const changed = old.hash !== undefined && old.hash !== current.hash;
    const isStale = old.stale || changed;
    const tags = [...new Set([...(current.tags ?? []), ...(old.tags ?? []).filter((t) => !STRUCTURAL_TAGS.has(t))])];
    const patch: Partial<GraphNode> = { stale: isStale };
    if (old.summary !== undefined) patch.summary = old.summary;
    if (old.note !== undefined) patch.note = old.note;
    if (tags.length) patch.tags = tags;
    if (old.provenance?.semantic !== undefined) {
      patch.provenance = { ...current.provenance, semantic: old.provenance.semantic };
    }
    graph.updateNode(old.id, patch);
    kept++;
    if (isStale) stale++;
  }

  for (const edge of previous.edges()) {
    if (SEMANTIC_EDGE_TYPES.has(edge.type) && graph.hasNode(edge.from) && graph.hasNode(edge.to)) {
      graph.addEdge(edge);
    }
  }
  return { graph, kept, stale };
}
