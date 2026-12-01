import { z } from 'zod';

/** Kinds of nodes in a Neuroplex graph. See docs/ARCHITECTURE.md §5.1. */
export const NODE_TYPES = ['project', 'module', 'file', 'symbol', 'package', 'concept', 'flow'] as const;
export type NodeType = (typeof NODE_TYPES)[number];

/** Kinds of code symbols a `symbol` node can represent. */
export const SYMBOL_KINDS = [
  'function',
  'class',
  'method',
  'interface',
  'type',
  'variable',
  'component',
  'route',
] as const;
export type SymbolKind = (typeof SYMBOL_KINDS)[number];

/** Kinds of relationships between nodes. See docs/ARCHITECTURE.md §5.2. */
export const EDGE_TYPES = [
  'contains',
  'imports',
  'calls',
  'extends',
  'implements',
  'depends_on',
  'requests',
  'implements_concept',
  'step_of',
  'related_to',
] as const;
export type EdgeType = (typeof EDGE_TYPES)[number];

const nonEmpty = z.string().min(1);

/** A 1-based, inclusive line range inside a file. */
export const LineRangeSchema = z
  .object({
    start: z.number().int().positive(),
    end: z.number().int().positive(),
  })
  .refine((r) => r.end >= r.start, { message: 'range.end must be >= range.start' });

/** Where a node's data came from, e.g. `scan@a1b2c3d` or `ai@a1b2c3d`. */
export const ProvenanceSchema = z.object({
  structural: nonEmpty.optional(),
  semantic: nonEmpty.optional(),
});

/**
 * A node record, one per line in `graph/nodes.jsonl`.
 *
 * Field order here is the serialization order on disk, so keep it stable.
 */
export const GraphNodeSchema = z.object({
  id: nonEmpty,
  type: z.enum(NODE_TYPES),
  name: nonEmpty,
  kind: z.enum(SYMBOL_KINDS).optional(),
  path: nonEmpty.optional(),
  language: nonEmpty.optional(),
  range: LineRangeSchema.optional(),
  summary: z.string().optional(),
  /** Documentation found in the code itself (doc comments, docstrings, Markdown intro). Structural: rewritten on every scan. */
  doc: z.string().optional(),
  tags: z.array(nonEmpty).optional(),
  hash: nonEmpty.optional(),
  provenance: ProvenanceSchema.optional(),
  stale: z.boolean().default(false),
  note: nonEmpty.optional(),
});
export type GraphNode = z.output<typeof GraphNodeSchema>;
export type GraphNodeInput = z.input<typeof GraphNodeSchema>;

const propValue = z.union([z.string(), z.number(), z.boolean()]);

/**
 * An edge record, one per line in `graph/edges.jsonl`.
 *
 * `props` carries edge-specific data, e.g. `{ order: 2 }` for `step_of`
 * or `{ reason: "..." }` for `related_to`.
 */
export const GraphEdgeSchema = z.object({
  from: nonEmpty,
  to: nonEmpty,
  type: z.enum(EDGE_TYPES),
  props: z.record(z.string(), propValue).optional(),
});
export type GraphEdge = z.output<typeof GraphEdgeSchema>;
export type GraphEdgeInput = z.input<typeof GraphEdgeSchema>;
