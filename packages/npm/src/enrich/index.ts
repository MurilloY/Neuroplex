import { resolve } from 'node:path';
import { readLocalState } from '../brain/local.js';
import { loadConfig } from '../config/config.js';
import { readGraph } from '../graph/jsonl.js';
import { listTasks, type Phase, type TaskList } from './tasks.js';

export * from './tasks.js';
export * from './write.js';

/** Lists pending enrichment tasks for the brain at `brainDir`. */
export async function brainTasks(brainDir: string, options: { limit?: number; phase?: Phase } = {}): Promise<TaskList> {
  const dir = resolve(brainDir);
  const [graph, local, config] = await Promise.all([readGraph(dir), readLocalState(dir), loadConfig(dir)]);
  return listTasks(graph, {
    ...options,
    language: config.enrich.language,
    ...(local.sourcePath && { sourcePath: local.sourcePath }),
  });
}
