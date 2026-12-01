import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { slugify } from '../graph/ids.js';

/**
 * How MCP clients should launch `neuroplex serve`.
 *
 * - The committed `.mcp.json` in the brain is portable: `npx -y neuroplex serve --brain .`.
 * - For the current machine we print a command with absolute paths, using the
 *   CLI that is running right now (so it also works from a local checkout).
 */

export const MCP_SERVER_NAME = 'neuroplex';

export interface McpLaunch {
  command: string;
  args: string[];
}

export function portableLaunch(): McpLaunch {
  return { command: 'npx', args: ['-y', 'neuroplex', 'serve', '--brain', '.'] };
}

/** True when this process was started through `npx` (package cache) rather than a local checkout. */
function runningFromNpx(cliPath: string): boolean {
  return /[\\/]_npx[\\/]/.test(cliPath);
}

export function localLaunch(brainDir: string): McpLaunch {
  const path = fileURLToPath(new URL('../cli/index.js', import.meta.url));
  let cli = path;
  try {
    cli = realpathSync(path);
  } catch {
    // running from sources (tests); keep the computed path
  }
  if (runningFromNpx(cli)) return { command: 'npx', args: ['-y', 'neuroplex', 'serve', '--brain', brainDir] };
  return { command: process.execPath, args: [cli, 'serve', '--brain', brainDir] };
}

/** Contents of the brain's `.mcp.json` (Claude Code project format). */
export function mcpJson(): string {
  return JSON.stringify({ mcpServers: { [MCP_SERVER_NAME]: portableLaunch() } }, null, 2) + '\n';
}

/** Server name for one brain, e.g. `neuroplex-my-app`, so several brains can be registered side by side. */
export function serverNameFor(projectName: string): string {
  try {
    return `${MCP_SERVER_NAME}-${slugify(projectName)}`;
  } catch {
    return MCP_SERVER_NAME;
  }
}

/** `claude mcp add` command that registers this brain for the current user. */
export function claudeAddCommand(brainDir: string, projectName: string): string {
  const { command, args } = localLaunch(brainDir);
  const quote = (s: string) => (/[\s"]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s);
  return `claude mcp add --scope user ${serverNameFor(projectName)} -- ${[command, ...args].map(quote).join(' ')}`;
}
