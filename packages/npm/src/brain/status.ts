import { resolve } from 'node:path';
import { loadConfig, type NeuroplexConfig } from '../config/config.js';
import { listTasks, type Phase } from '../enrich/tasks.js';
import { readGraph } from '../graph/jsonl.js';
import { readSyncState, type SyncState } from '../sync/sync.js';
import { countCommits, gitInfo } from '../scan/git.js';
import { readLocalState } from './local.js';
import { graphStats, type GraphStats } from './stats.js';

export interface BrainStatus {
  brainDir: string;
  config: NeuroplexConfig;
  stats: GraphStats;
  /** Last auto-sync activity on this machine. */
  sync: SyncState;
  /** Pending AI enrichment tasks per phase. */
  pendingTasks: Record<Phase, number>;
  source: {
    /** Local checkout of the source project, if known on this machine. */
    path?: string;
    /** Current HEAD of the local checkout. */
    head?: string;
    /** Commits in the local checkout that the brain has not indexed yet. */
    behind?: number;
    /** The local checkout has uncommitted changes. */
    dirty?: true;
  };
}

export async function brainStatus(brainDir: string): Promise<BrainStatus> {
  const dir = resolve(brainDir);
  const [config, graph, local] = await Promise.all([loadConfig(dir), readGraph(dir), readLocalState(dir)]);
  const source: BrainStatus['source'] = {};
  if (local.sourcePath) {
    source.path = local.sourcePath;
    const git = await gitInfo(local.sourcePath);
    if (git?.dirty) source.dirty = true;
    if (git?.head) {
      source.head = git.head;
      const indexed = config.source.indexedCommit;
      const behind = indexed ? await countCommits(local.sourcePath, indexed, git.head) : undefined;
      if (behind !== undefined) source.behind = behind;
    }
  }
  const pendingTasks = listTasks(graph, { limit: 0 }).pending;
  const sync = await readSyncState(dir);
  return { brainDir: dir, config, stats: graphStats(graph), pendingTasks, source, sync };
}
