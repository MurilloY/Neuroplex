import { readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { CONFIG_FILE, loadConfig, type NeuroplexConfig } from '../config/config.js';
import type { Graph } from '../graph/graph.js';
import { EDGES_FILE, GRAPH_DIR, NODES_FILE, readGraph } from '../graph/jsonl.js';
import { SearchIndex } from './search.js';

/** Files whose changes trigger a reload. */
const WATCHED = [CONFIG_FILE, join(GRAPH_DIR, NODES_FILE), join(GRAPH_DIR, EDGES_FILE)];

/**
 * A loaded brain: config, graph and search index. `refresh()` reloads it when
 * the files on disk changed (e.g. after `neuroplex scan` or an auto-sync), so a
 * long-running MCP server always answers from the latest graph.
 */
export class Brain {
  private constructor(
    readonly dir: string,
    readonly config: NeuroplexConfig,
    readonly graph: Graph,
    readonly search: SearchIndex,
    private readonly signature: string,
  ) {}

  static async load(brainDir: string): Promise<Brain> {
    const dir = resolve(brainDir);
    const signature = await fileSignature(dir);
    const [config, graph] = await Promise.all([loadConfig(dir), readGraph(dir)]);
    return new Brain(dir, config, graph, new SearchIndex(graph.nodes()), signature);
  }

  /** Returns this brain, or a freshly loaded one if its files changed since it was loaded. */
  async refresh(): Promise<Brain> {
    return (await fileSignature(this.dir)) === this.signature ? this : Brain.load(this.dir);
  }

  /** Reads a note (path relative to the brain, e.g. `notes/overview.md`), or `undefined`. */
  async readNote(path: string): Promise<string | undefined> {
    const abs = resolve(this.dir, path);
    if (!abs.startsWith(join(this.dir, 'notes'))) return undefined; // never read outside notes/
    return readFile(abs, 'utf8').catch(() => undefined);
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
