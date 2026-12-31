import { readdir, readFile, stat } from 'node:fs/promises';
import { join, posix, relative, resolve } from 'node:path';
import { CONFIG_FILE, ConfigError, loadConfig, parseConfig, type NeuroplexConfig } from '../config/config.js';
import type { Graph } from '../graph/graph.js';
import { EDGES_FILE, GRAPH_DIR, NODES_FILE, parseGraph, readGraph } from '../graph/jsonl.js';
import { SearchIndex } from './search.js';

/** Files whose changes trigger a reload. */
const WATCHED = [CONFIG_FILE, join(GRAPH_DIR, NODES_FILE), join(GRAPH_DIR, EDGES_FILE)];

/** Where a brain held in memory keeps the code of its files: `source/<graph path>`. */
export const STORED_SOURCE_DIR = 'source';

/**
 * A loaded brain: config, graph and search index. `refresh()` reloads it when
 * the files on disk changed (e.g. after `neuroplex scan` or an auto-sync), so a
 * long-running MCP server always answers from the latest graph.
 *
 * A brain can also live entirely in memory (`Brain.fromFiles`), e.g. a bundle
 * pushed to Neuroplex Cloud: it then never touches the disk.
 */
export class Brain {
  private constructor(
    /** The brain folder, or a label for a brain held in memory. */
    readonly dir: string,
    readonly config: NeuroplexConfig,
    readonly graph: Graph,
    readonly search: SearchIndex,
    private readonly signature: string,
    private readonly files?: ReadonlyMap<string, string | Uint8Array>,
  ) {}

  static async load(brainDir: string): Promise<Brain> {
    const dir = resolve(brainDir);
    const signature = await fileSignature(dir);
    const [config, graph] = await Promise.all([loadConfig(dir), readGraph(dir)]);
    return new Brain(dir, config, graph, new SearchIndex(graph.nodes()), signature);
  }

  /**
   * A brain from its files, keyed by their path in the brain folder (`neuroplex.json`,
   * `graph/nodes.jsonl`, `notes/overview.md`, and optionally `source/<graph path>`).
   */
  static fromFiles(files: ReadonlyMap<string, string>, label = 'memory'): Brain {
    const configText = files.get(CONFIG_FILE);
    if (configText === undefined) throw new ConfigError(`No ${CONFIG_FILE} in ${label}`);
    const nodesPath = posix.join(GRAPH_DIR, NODES_FILE);
    const edgesPath = posix.join(GRAPH_DIR, EDGES_FILE);
    const graph = parseGraph(files.get(nodesPath) ?? '', files.get(edgesPath) ?? '', nodesPath, edgesPath);
    // The graph's own text is not kept: it is as large as the graph.
    const rest = new Map([...files].filter(([path]) => path !== nodesPath && path !== edgesPath));
    return Brain.fromGraph(configText, graph, rest, label);
  }

  /** A brain held in memory whose graph is already loaded; `files` has its notes and code, as text or UTF-8. */
  static fromGraph(configText: string, graph: Graph, files: ReadonlyMap<string, string | Uint8Array>, label = 'memory'): Brain {
    let raw: unknown;
    try {
      raw = JSON.parse(configText);
    } catch (err) {
      throw new ConfigError(`${label}/${CONFIG_FILE} is not valid JSON: ${(err as Error).message}`);
    }
    const config = parseConfig(raw, `${label}/${CONFIG_FILE}`);
    return new Brain(label, config, graph, new SearchIndex(graph.nodes()), '', files);
  }

  /** True for a brain held in memory: no local checkout, no auto-sync, no enrichment. */
  get inMemory(): boolean {
    return this.files !== undefined;
  }

  /** Returns this brain, or a freshly loaded one if its files changed since it was loaded. */
  async refresh(): Promise<Brain> {
    if (this.files) return this;
    return (await fileSignature(this.dir)) === this.signature ? this : Brain.load(this.dir);
  }

  /** Reads a note (path relative to the brain, e.g. `notes/overview.md`), or `undefined`. */
  async readNote(path: string): Promise<string | undefined> {
    if (this.files) {
      const key = posix.normalize(path.replace(/\\/g, '/'));
      return key.startsWith('notes/') ? this.fileText(key) : undefined; // never read outside notes/
    }
    const abs = resolve(this.dir, path);
    if (!abs.startsWith(join(this.dir, 'notes'))) return undefined; // never read outside notes/
    return readFile(abs, 'utf8').catch(() => undefined);
  }

  /** Every note, as paths relative to `notes/` (e.g. `concepts/auth.md`), sorted. */
  async listNotes(): Promise<string[]> {
    if (this.files) {
      return [...this.files.keys()]
        .filter((k) => k.startsWith('notes/') && k.endsWith('.md'))
        .map((k) => k.slice('notes/'.length))
        .sort();
    }
    const dir = join(this.dir, 'notes');
    const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => []);
    return entries
      .filter((e) => e.isFile() && e.name.endsWith('.md'))
      .map((e) => relative(dir, join(e.parentPath, e.name)).replace(/\\/g, '/'))
      .sort();
  }

  /**
   * The code of a file stored with the brain (a bundle pushed with its source), by
   * graph path; `undefined` when the brain is on disk or was pushed without it.
   */
  storedSource(graphPath: string): string | undefined {
    return this.fileText(`${STORED_SOURCE_DIR}/${graphPath}`);
  }

  private fileText(path: string): string | undefined {
    const content = this.files?.get(path);
    return content instanceof Uint8Array ? new TextDecoder().decode(content) : content;
  }
}

async function fileSignature(dir: string): Promise<string> {
  const parts = await Promise.all(
    WATCHED.map(async (f) => {
      const s = await stat(join(dir, f)).catch(() => undefined);
      return s ? `${s.size}:${s.mtimeMs}` : '-';
    }),
  );
  return parts.join('|');
}
