import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Graph } from './graph.js';
import {
  GraphEdgeSchema,
  GraphNodeSchema,
  type GraphEdge,
  type GraphEdgeInput,
  type GraphNode,
  type GraphNodeInput,
} from './schema.js';

/**
 * On-disk format (docs/ARCHITECTURE.md §5.3–5.4):
 *
 *   <brain>/graph/nodes.jsonl   one node per line, sorted by id
 *   <brain>/graph/edges.jsonl   one edge per line, sorted by from, type, to
 *
 * Output is canonical: the same graph always produces byte-identical files
 * (fixed key order, sorted records, LF line endings), so brain diffs stay small.
 */

export const GRAPH_DIR = 'graph';
export const NODES_FILE = 'nodes.jsonl';
export const EDGES_FILE = 'edges.jsonl';

export class JsonlError extends Error {
  override name = 'JsonlError';
  constructor(
    message: string,
    readonly file: string,
    readonly line: number,
  ) {
    super(`${file}:${line}: ${message}`);
  }
}

/** Plain code-point comparison: locale-independent, so output is identical on every machine. */
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function canonicalNode(node: GraphNode): GraphNode {
  // Parsing re-creates the object in schema field order and drops unknown keys.
  return GraphNodeSchema.parse(node);
}

function canonicalEdge(edge: GraphEdge): GraphEdge {
  const parsed = GraphEdgeSchema.parse(edge);
  if (!parsed.props) return parsed;
  const props = Object.fromEntries(
    Object.entries(parsed.props).sort(([a], [b]) => compare(a, b)),
  );
  return { ...parsed, props };
}

export function serializeNodes(nodes: Iterable<GraphNode>): string {
  return [...nodes]
    .sort((a, b) => compare(a.id, b.id))
    .map((n) => JSON.stringify(canonicalNode(n)) + '\n')
    .join('');
}

export function serializeEdges(edges: Iterable<GraphEdge>): string {
  return [...edges]
    .sort((a, b) => compare(a.from, b.from) || compare(a.type, b.type) || compare(a.to, b.to))
    .map((e) => JSON.stringify(canonicalEdge(e)) + '\n')
    .join('');
}

function parseLines<T>(text: string, file: string, parse: (value: unknown) => T): T[] {
  const records: T[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trim();
    if (!line) continue;
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch (err) {
      throw new JsonlError(`invalid JSON (${(err as Error).message})`, file, i + 1);
    }
    try {
      records.push(parse(value));
    } catch (err) {
      throw new JsonlError((err as Error).message, file, i + 1);
    }
  }
  return records;
}

export function parseNodes(text: string, file = NODES_FILE): GraphNodeInput[] {
  return parseLines(text, file, (v) => GraphNodeSchema.parse(v));
}

export function parseEdges(text: string, file = EDGES_FILE): GraphEdgeInput[] {
  return parseLines(text, file, (v) => GraphEdgeSchema.parse(v));
}

/** Writes `graph` into `<brainDir>/graph/`. Each file is written atomically. */
export async function writeGraph(brainDir: string, graph: Graph): Promise<void> {
  const dir = join(brainDir, GRAPH_DIR);
  await mkdir(dir, { recursive: true });
  await atomicWrite(join(dir, NODES_FILE), serializeNodes(graph.nodes()));
  await atomicWrite(join(dir, EDGES_FILE), serializeEdges(graph.edges()));
}

/**
 * Reads `<brainDir>/graph/`. Missing files are treated as empty, so a brand-new
 * brain reads as an empty graph. Invalid records throw a `JsonlError` with the line number.
 */
export async function readGraph(brainDir: string): Promise<Graph> {
  const dir = join(brainDir, GRAPH_DIR);
  const nodesPath = join(dir, NODES_FILE);
  const edgesPath = join(dir, EDGES_FILE);
  const nodes = parseNodes(await readIfExists(nodesPath), nodesPath);
  const edges = parseEdges(await readIfExists(edgesPath), edgesPath);
  return Graph.fromRecords(nodes, edges);
}

async function readIfExists(path: string): Promise<string> {
  try {
    return await readFile(path, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return '';
    throw err;
  }
}

async function atomicWrite(path: string, content: string): Promise<void> {
  const tmp = `${path}.${process.pid}.tmp`;
  try {
    await writeFile(tmp, content, 'utf8');
    await rename(tmp, path);
  } catch (err) {
    await rm(tmp, { force: true });
    throw err;
  }
}
