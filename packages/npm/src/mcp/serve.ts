import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { loadConfig } from '../config/config.js';
import { startAutoSync } from '../sync/sync.js';
import { createServer } from './server.js';

const log = (msg: string): void => console.error(`neuroplex: ${msg}`);

/**
 * Serves a brain over stdio (docs/ARCHITECTURE.md §4.5) and, when
 * `sync.autoSync` is on, keeps it in sync with the tracked branch (§9).
 * stdout carries the MCP protocol, so all logging goes to stderr.
 */
export async function serveStdio(brainDir: string, options: { enrich?: boolean } = {}): Promise<void> {
  const server = await createServer(brainDir, { enrich: options.enrich ?? false });
  await server.connect(new StdioServerTransport());
  log(`serving brain ${brainDir} over stdio`);

  const config = await loadConfig(brainDir);
  if (!config.sync.autoSync) return;
  if (!config.source.remote) {
    log('auto-sync is on but source.remote is not set; not syncing');
    return;
  }
  log(`auto-sync on: following ${config.source.branch} of ${config.source.remote} every ${config.sync.intervalMinutes} min`);
  const sync = startAutoSync(brainDir, log);
  const stop = () => sync.stop();
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  process.stdin.once('close', stop);
}
