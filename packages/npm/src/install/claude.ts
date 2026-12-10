import { exec as execCallback } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { localLaunch, serverNameFor, type McpLaunch } from '../mcp/config.js';

/**
 * Claude Code adapter (docs/ARCHITECTURE.md §10): installs the Neuroplex skills
 * and registers a brain's MCP server. Other assistants can read the skills
 * straight from the repository (see INSTALL.md).
 */

const exec = promisify(execCallback);

/** Runs the `claude` CLI. A shell is needed on Windows (`claude.cmd`), so arguments are quoted here. */
function runClaude(args: string[]): Promise<unknown> {
  return exec(['claude', ...args.map(quote)].join(' '), { windowsHide: true });
}

export type Scope = 'user' | 'project';

/** The skills shipped with the package (or, in a repository checkout, at its root). */
export function skillsSource(): string {
  const candidates = [
    fileURLToPath(new URL('../../skills', import.meta.url)), // installed package: <pkg>/skills
    fileURLToPath(new URL('../../../../skills', import.meta.url)), // repository checkout
  ];
  const found = candidates.find((dir) => existsSync(join(dir, 'neuroplex', 'SKILL.md')));
  if (!found) throw new Error('Neuroplex skills not found; reinstall the package.');
  return found;
}

/** `~/.claude` (or `$CLAUDE_CONFIG_DIR`). */
export function claudeHome(): string {
  return process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
}

export function skillsTarget(scope: Scope, projectDir = '.'): string {
  return scope === 'user' ? join(claudeHome(), 'skills') : join(resolve(projectDir), '.claude', 'skills');
}

export interface InstallResult {
  target: string;
  skills: string[];
}

/** Copies every Neuroplex skill into Claude Code's skills folder, replacing older copies. */
export async function installSkills(scope: Scope, projectDir = '.'): Promise<InstallResult> {
  const source = skillsSource();
  const target = skillsTarget(scope, projectDir);
  const skills = (await readdir(source, { withFileTypes: true }))
    .filter((e) => e.isDirectory() && existsSync(join(source, e.name, 'SKILL.md')))
    .map((e) => e.name)
    .sort();
  await mkdir(target, { recursive: true });
  for (const name of skills) {
    await cp(join(source, name), join(target, name), { recursive: true, force: true });
  }
  return { target, skills };
}

// ── MCP registration ─────────────────────────────────────────────────

export interface ConnectOptions {
  brainDir: string;
  projectName: string;
  scope: Scope;
  /** Project whose `.mcp.json` receives the server (scope `project`). */
  projectDir?: string;
  /** Only report what would be done. */
  dryRun?: boolean;
}

export interface ConnectResult {
  name: string;
  scope: Scope;
  /** `claude mcp add …` (user scope) or the `.mcp.json` path (project scope). */
  how: string;
  done: boolean;
  /** Why it was not done automatically, when `done` is false. */
  note?: string;
}

const quote = (s: string): string => (/[\s"]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s);

/**
 * Registers the brain's MCP server with Claude Code.
 * - `user`: runs `claude mcp add --scope user` (available in every project on this machine).
 * - `project`: adds the server to the project's `.mcp.json` with a portable,
 *   relative `npx` command, so teammates with the same folder layout get it too.
 */
export async function connectMcp(options: ConnectOptions): Promise<ConnectResult> {
  const name = serverNameFor(options.projectName);
  const brainDir = resolve(options.brainDir);

  if (options.scope === 'project') {
    const projectDir = resolve(options.projectDir ?? '.');
    const file = join(projectDir, '.mcp.json');
    const rel = relative(projectDir, brainDir).replace(/\\/g, '/') || '.';
    const launch: McpLaunch = { command: 'npx', args: ['-y', 'neuroplex', 'serve', '--brain', rel] };
    if (options.dryRun) return { name, scope: 'project', how: file, done: false, note: 'dry run' };
    let config: { mcpServers?: Record<string, unknown> } = {};
    try {
      config = JSON.parse(await readFile(file, 'utf8')) as typeof config;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw new Error(`${file} exists but is not valid JSON; fix it or use --scope user`);
      }
    }
    config.mcpServers = { ...config.mcpServers, [name]: launch };
    await writeFile(file, JSON.stringify(config, null, 2) + '\n', 'utf8');
    return { name, scope: 'project', how: file, done: true };
  }

  const { command, args } = localLaunch(brainDir);
  const cliArgs = ['mcp', 'add', '--scope', 'user', name, '--', command, ...args];
  const how = `claude ${cliArgs.map(quote).join(' ')}`;
  if (options.dryRun) return { name, scope: 'user', how, done: false, note: 'dry run' };
  try {
    // Re-registering replaces an older entry (e.g. a brain that moved).
    await runClaude(['mcp', 'remove', '--scope', 'user', name]).catch(() => undefined);
    await runClaude(cliArgs);
    return { name, scope: 'user', how, done: true };
  } catch (err) {
    const message = (err as Error).message;
    const missing = /not found|not recognized|ENOENT/i.test(message);
    return {
      name,
      scope: 'user',
      how,
      done: false,
      note: missing ? 'the `claude` CLI was not found; run the command yourself' : (message.split('\n')[0] ?? 'failed'),
    };
  }
}

// ── Remote brains (Neuroplex Cloud, or any `serve --http`) ──────────

export interface RemoteConnectOptions {
  /** MCP server name, e.g. `neuroplex-my-app`. */
  name: string;
  url: string;
  /** Bearer key sent with every request. */
  key: string;
  dryRun?: boolean;
}

/** The command that registers a remote brain for the current user, with the key hidden unless `reveal`. */
export function remoteAddCommand(options: RemoteConnectOptions, reveal = false): string {
  const header = `Authorization: Bearer ${reveal ? options.key : '<key>'}`;
  return `claude ${['mcp', 'add', '--transport', 'http', '--scope', 'user', options.name, options.url, '--header', header].map(quote).join(' ')}`;
}

/**
 * Registers a remote brain with Claude Code (user scope) through `claude mcp add --transport http`.
 * On failure, `how` holds the full command, key included, for the person to run themselves.
 */
export async function connectRemoteMcp(options: RemoteConnectOptions): Promise<ConnectResult> {
  const masked = remoteAddCommand(options);
  if (options.dryRun) return { name: options.name, scope: 'user', how: masked, done: false, note: 'dry run' };
  try {
    await runClaude(['mcp', 'remove', '--scope', 'user', options.name]).catch(() => undefined);
    await runClaude(['mcp', 'add', '--transport', 'http', '--scope', 'user', options.name, options.url, '--header', `Authorization: Bearer ${options.key}`]);
    return { name: options.name, scope: 'user', how: masked, done: true };
  } catch (err) {
    const message = (err as Error).message.replaceAll(options.key, '<key>');
    const missing = /not found|not recognized|ENOENT/i.test(message);
    return {
      name: options.name,
      scope: 'user',
      how: remoteAddCommand(options, true),
      done: false,
      note: missing ? 'the `claude` CLI was not found; run the command yourself' : (message.split('\n')[0] ?? 'failed'),
    };
  }
}

/** `mcpServers` entry for clients configured with JSON (Cursor, Windsurf, Claude Desktop with a bridge, …). */
export function remoteMcpJson(options: RemoteConnectOptions): string {
  return JSON.stringify(
    { mcpServers: { [options.name]: { type: 'http', url: options.url, headers: { Authorization: `Bearer ${options.key}` } } } },
    null,
    2,
  );
}

// ── Project guidance (CLAUDE.md) ─────────────────────────────────────

const GUIDANCE_START = '<!-- neuroplex:start -->';
const GUIDANCE_END = '<!-- neuroplex:end -->';

/**
 * The block `connect` writes into a project's CLAUDE.md. Benchmarks showed that
 * with the MCP server merely available, assistants often grep anyway; one
 * sentence telling them to use the brain first is what makes it pay off.
 */
export function guidanceBlock(serverName: string): string {
  return [
    GUIDANCE_START,
    '## Neuroplex brain',
    '',
    `This project has a Neuroplex knowledge graph available through the \`${serverName}\` MCP server. **Use it first** to find code and understand how things connect:`,
    'Start with `ask` (your question or keywords): one call maps the relevant code with summaries, callers, entry points, dependents, flows and the key code. Before answering, check that you cover what triggers the code, the functions that do the work and what they write; use `explain`, `impact`, `path` or `source` on the nodes `ask` named for anything it does not show.',
    'Use grep and file reads only for details the brain does not show, and do not re-read code it already showed. Summaries are a map, not the code: confirm details such as conditions, lookup tables and constants in the code before you state them. Nodes marked `stale` may be outdated.',
    GUIDANCE_END,
  ].join('\n');
}

/** Adds or refreshes the Neuroplex block in `<project>/CLAUDE.md`, leaving the rest of the file untouched. */
export async function writeGuidance(projectDir: string, serverName: string): Promise<string> {
  const file = join(resolve(projectDir), 'CLAUDE.md');
  const current = await readFile(file, 'utf8').catch(() => '');
  const block = guidanceBlock(serverName);
  const start = current.indexOf(GUIDANCE_START);
  const end = current.indexOf(GUIDANCE_END);
  const next =
    start >= 0 && end > start
      ? `${current.slice(0, start)}${block}${current.slice(end + GUIDANCE_END.length)}`
      : `${current}${current && !current.endsWith('\n') ? '\n' : ''}${current ? '\n' : ''}${block}\n`;
  if (next !== current) await writeFile(file, next, 'utf8');
  return file;
}
