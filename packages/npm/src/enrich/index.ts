import { resolve } from 'node:path';
import { readLocalState } from '../brain/local.js';
import { readGraph } from '../graph/jsonl.js';
import { listTasks, type Phase, type TaskList } from './tasks.js';

export * from './tasks.js';
export * from './write.js';

/** Lists pending enrichment tasks for the brain at `brainDir`. */
export async function brainTasks(brainDir: string, options: { limit?: number; phase?: Phase } = {}): Promise<TaskList> {
  const dir = resolve(brainDir);
  const [graph, local] = await Promise.all([readGraph(dir), readLocalState(dir)]);
  return listTasks(graph, { ...options, ...(local.sourcePath && { sourcePath: local.sourcePath }) });
}
