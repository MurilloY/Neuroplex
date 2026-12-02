#!/usr/bin/env node
/**
 * Neuroplex benchmark: the same questions answered by Claude Code with and
 * without a Neuroplex brain, measuring tokens, cost, time, tool turns and
 * answer quality.
 *
 *   node benchmarks/run.mjs --project <checkout> --brain <brain> --suite benchmarks/fastapi \
 *     [--repeat 3] [--model sonnet] [--only id1,id2] [--modes baseline,brain,guided]
 *
 * Both modes run headless (`claude -p --output-format json`) in the project
 * folder, with no user settings, no other MCP servers and the same read-only
 * tools (Read, Grep, Glob, Bash ls/find). The brain mode adds the Neuroplex MCP
 * server. Raw results go to <suite>/results/raw/*.json; then run report.mjs.
 *
 * Each run uses your Claude usage (subscription or API credits).
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]?.startsWith('--') ? 'true' : all[i + 1]]] : pairs), []),
);
const project = resolve(args.project ?? '.');
const brain = args.brain && resolve(args.brain);
const suite = resolve(args.suite ?? 'benchmarks/fastapi');
const repeat = Number(args.repeat ?? 1);
const model = args.model ?? 'sonnet';
const modes = (args.modes ?? 'baseline,brain,guided').split(',');
const only = args.only?.split(',');
const neuroplex = args.cli ? resolve(args.cli) : undefined; // local CLI for unreleased versions

const READ_ONLY_TOOLS = ['Read', 'Grep', 'Glob', 'Bash(ls:*)', 'Bash(find:*)'];
const SYSTEM =
  'You are answering a question about the codebase in the current directory. Investigate as needed, then answer concisely ' +
  'with the specific files, functions and endpoints involved. Do not modify anything.';

/**
 * What a project's CLAUDE.md (written by `neuroplex connect`) tells the assistant. Without it, models
 * often ignore the MCP tools and grep anyway, so the `brain` mode measures the brain merely available.
 */
const GUIDANCE =
  'A Neuroplex knowledge graph of this codebase is available through the neuroplex MCP tools. Use it first: ' +
  'start with ask (your question or keywords), which usually answers in one call; then explain/impact/path/source for a specific node. ' +
  'Use Grep/Read only for details the brain does not show, and do not re-read code it already showed.';

const { questions } = JSON.parse(await readFile(join(suite, 'questions.json'), 'utf8'));
const rawDir = join(suite, 'results', 'raw');
await mkdir(rawDir, { recursive: true });

async function mcpConfig(mode) {
  const servers = {};
  if (mode !== 'baseline') {
    if (!brain) throw new Error('--brain is required for the brain mode');
    servers.neuroplex = neuroplex
      ? { command: process.execPath, args: [neuroplex, 'serve', '--brain', brain] }
      : { command: 'npx', args: ['-y', 'neuroplex@latest', 'serve', '--brain', brain] };
  }
  const file = join(tmpdir(), `neuroplex-bench-mcp-${mode}.json`); // machine-specific paths: keep out of results
  await writeFile(file, JSON.stringify({ mcpServers: servers }, null, 2));
  return file;
}

/**
 * The Claude Code executable, spawned without a shell so questions need no quoting.
 * On Windows, npm installs a `claude.cmd` shim in front of `bin/claude.exe`; use the exe.
 */
function claudeBinary() {
  if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
  if (process.platform !== 'win32') return 'claude';
  for (const dir of (process.env.PATH ?? '').split(';')) {
    for (const candidate of [join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'), join(dir, 'claude.exe')]) {
      if (existsSync(candidate)) return candidate;
    }
  }
  throw new Error('Could not find claude.exe; set CLAUDE_BIN to its path.');
}
const CLAUDE = claudeBinary();

function runClaude(question, mode, config) {
  const tools = mode === 'baseline' ? READ_ONLY_TOOLS : [...READ_ONLY_TOOLS, 'mcp__neuroplex'];
  const cliArgs = [
    '-p', question,
    '--output-format', 'json',
    '--model', model,
    '--setting-sources', '',
    '--strict-mcp-config', '--mcp-config', config,
    '--allowedTools', ...tools,
    '--append-system-prompt', mode === 'guided' ? `${SYSTEM} ${GUIDANCE}` : SYSTEM,
    '--no-session-persistence',
  ];
  return new Promise((resolvePromise, reject) => {
    const started = Date.now();
    const child = spawn(CLAUDE, cliArgs, { cwd: project, windowsHide: true });
    child.stdin.end();
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', reject);
    child.on('close', (code) => {
      try {
        resolvePromise({ wallMs: Date.now() - started, ...JSON.parse(out) });
      } catch {
        reject(new Error(`claude exited with ${code}: ${err || out}`.slice(0, 2000)));
      }
    });
  });
}

const configs = Object.fromEntries(await Promise.all(modes.map(async (m) => [m, await mcpConfig(m)])));
for (const q of questions.filter((x) => !only || only.includes(x.id))) {
  for (let n = 1; n <= repeat; n++) {
    for (const mode of modes) {
      const file = join(rawDir, `${q.id}--${mode}--${n}.json`);
      if (existsSync(file)) {
        console.log(`skip ${q.id} ${mode} #${n} (already done)`);
        continue;
      }
      process.stdout.write(`${q.id} ${mode} #${n}… `);
      const result = await runClaude(q.question, mode, configs[mode]);
      // Never record a failed run as an answer (usage limits, API errors): stop, so a rerun resumes here.
      if (result.is_error || /hit your .*limit|rate limit|overloaded/i.test(String(result.result).slice(0, 300))) {
        console.log(`failed: ${String(result.result).slice(0, 200)}`);
        console.error('Stopping. Rerun the same command later to resume; finished runs are kept.');
        process.exit(1);
      }
      await writeFile(file, JSON.stringify({ id: q.id, mode, run: n, model, ...result }, null, 2));
      console.log(`${Math.round(result.wallMs / 1000)}s, ${result.num_turns} turns, $${result.total_cost_usd?.toFixed(3)}`);
    }
  }
}
console.log(`Done. Now: node ${join('benchmarks', 'report.mjs')} --suite ${suite}`);
