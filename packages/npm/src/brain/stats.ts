import type { Graph } from '../graph/graph.js';
import type { EdgeType, GraphNode, NodeType } from '../graph/schema.js';

export interface Ranked {
  node: GraphNode;
  count: number;
}

export interface GraphStats {
  nodes: Partial<Record<NodeType, number>>;
  edges: Partial<Record<EdgeType, number>>;
  totalNodes: number;
  totalEdges: number;
  stale: number;
  /** Nodes with an AI-written summary. */
  summarized: number;
  languages: Record<string, number>;
  /** Modules most depended on by other modules. */
  coreModules: Ranked[];
  /** External packages imported by the most files. */
  topPackages: Ranked[];
  /** Symbols called from the most places. */
  hotSymbols: Ranked[];
}

export function graphStats(graph: Graph, top = 10): GraphStats {
  const nodes: GraphStats['nodes'] = {};
  const edges: GraphStats['edges'] = {};
  const languages: Record<string, number> = {};
  let stale = 0;
  let summarized = 0;

  for (const n of graph.nodes()) {
    nodes[n.type] = (nodes[n.type] ?? 0) + 1;
    if (n.stale) stale++;
    if (n.summary) summarized++;
    if (n.type === 'file' && n.language) languages[n.language] = (languages[n.language] ?? 0) + 1;
  }
  for (const e of graph.edges()) edges[e.type] = (edges[e.type] ?? 0) + 1;

  const rank = (type: NodeType, edge: EdgeType): Ranked[] =>
    [...graph.nodes()]
      .filter((n) => n.type === type)
      .map((node) => ({ node, count: graph.incoming(node.id, [edge]).length }))
      .filter((r) => r.count > 0)
      .sort((a, b) => b.count - a.count || (a.node.id < b.node.id ? -1 : 1))
      .slice(0, top);

  return {
    nodes,
    edges,
    totalNodes: graph.nodeCount,
    totalEdges: graph.edgeCount,
    stale,
    summarized,
    languages,
    coreModules: rank('module', 'depends_on'),
    topPackages: rank('package', 'imports'),
    hotSymbols: rank('symbol', 'calls'),
  };
}
