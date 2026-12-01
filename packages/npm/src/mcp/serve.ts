import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './server.js';

/**
 * Serves a brain over stdio (docs/ARCHITECTURE.md §4.5). stdout carries the
 * MCP protocol, so all logging goes to stderr.
 */
export async function serveStdio(brainDir: string): Promise<void> {
  const server = await createServer(brainDir);
  await server.connect(new StdioServerTransport());
  console.error(`neuroplex: serving brain ${brainDir} over stdio`);
}
