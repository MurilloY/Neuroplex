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

/** One record per non-empty line, without splitting the whole text first (it can be tens of MB). */
function eachRecord<T>(text: string, file: string, parse: (value: unknown) => T, add: (record: T) => void): void {
  let line = 0;
  for (let start = 0; start < text.length; ) {
    let end = text.indexOf('\n', start);
    if (end < 0) end = text.length;
    line++;
    parseRecord(text.slice(start, end), file, line, parse, add);
    start = end + 1;
  }
}

function parseRecord<T>(text: string, file: string, line: number, parse: (value: unknown) => T, add: (record: T) => void): void {
  const trimmed = text.trim();
  if (!trimmed) return;
  let value: unknown;
  try {
    value = JSON.parse(trimmed);
  } catch (err) {
    throw new JsonlError(`invalid JSON (${(err as Error).message})`, file, line);
  }
  let record: T;
  try {
    record = parse(value);
  } catch (err) {
    throw new JsonlError((err as Error).message, file, line);
  }
  add(record);
}

function parseLines<T>(text: string, file: string, parse: (value: unknown) => T): T[] {
  const records: T[] = [];
  eachRecord(text, file, parse, (r) => records.push(r));
  return records;
}

/**
 * Builds a graph from its two files as their text arrives, in chunks of any size, so the text
 * never has to be in memory at once. Edges may come first: they wait for the nodes.
 */
export class GraphReader {
  readonly graph = new Graph();
  private readonly early: GraphEdge[] = [];
  private nodesDone = false;

  nodes(file = NODES_FILE): LineSink {
    return new LineSink(
      (text, line) => parseRecord(text, file, line, (v) => GraphNodeSchema.parse(v), (n) => void this.graph.addParsedNode(n)),
      () => (this.nodesDone = true),
    );
  }

  edges(file = EDGES_FILE): LineSink {
    return new LineSink((text, line) =>
      parseRecord(text, file, line, (v) => GraphEdgeSchema.parse(v), (e) => void (this.nodesDone ? this.graph.addParsedEdge(e) : this.early.push(e))),
    );
  }

  finish(): Graph {
    for (const e of this.early) this.graph.addParsedEdge(e);
    this.early.length = 0;
    return this.graph;
  }
}

/** Turns chunks of text into lines. */
export class LineSink {
  private rest = '';
  private line = 0;

  constructor(
    private readonly onLine: (text: string, line: number) => void,
    private readonly onEnd?: () => void,
  ) {}

  write(chunk: string): void {
    let start = 0;
    for (let end = chunk.indexOf('\n'); end >= 0; end = chunk.indexOf('\n', start)) {
      this.onLine(this.rest + chunk.slice(start, end), ++this.line);
      this.rest = '';
      start = end + 1;
    }
    this.rest += chunk.slice(start);
  }

  end(): void {
    if (this.rest) this.onLine(this.rest, ++this.line);
    this.rest = '';
    this.onEnd?.();
  }
}

/** A graph from the text of its two files. */
export function parseGraph(nodesText: string, edgesText: string, nodesFile = NODES_FILE, edgesFile = EDGES_FILE): Graph {
  const graph = new Graph();
  eachRecord(nodesText, nodesFile, (v) => GraphNodeSchema.parse(v), (n) => graph.addParsedNode(n));
  eachRecord(edgesText, edgesFile, (v) => GraphEdgeSchema.parse(v), (e) => graph.addParsedEdge(e));
  return graph;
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
  return parseGraph(await readIfExists(nodesPath), await readIfExists(edgesPath), nodesPath, edgesPath);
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
