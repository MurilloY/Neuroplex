#!/usr/bin/env node
/**
 * Neuroplex benchmark: the same questions answered by Claude Code with and
 * without a Neuroplex brain, measuring tokens, cost, time, tool turns and
 * answer quality.
 *
 *   node benchmarks/run.mjs --project <checkout> --brain <brain> --suite benchmarks/fastapi \
 *     [--repeat 3] [--model sonnet] [--only id1,id2] [--modes baseline,brain,guided,enriched]
 *     [--max-turns 14] [--results results] [--cli <local cli>]
 *
 * Both modes run headless (`claude -p --output-format json`) in the project
 * folder, with no user settings, no other MCP servers and the same read-only
 * tools (Read, Grep, Glob, Bash ls/find). The brain mode adds the Neuroplex MCP
 * server, and the guided mode also the guidance `neuroplex connect` writes. The enriched mode is
 * the guided mode run on a brain with AI enrichment, under its own name. Before any run, the
 * setup is checked: the checkout must be at the suite's pinned commit, and the brain must answer.
 * Raw results go to <suite>/<results>/raw/*.json; then run judge.mjs and report.mjs.
 *
 * Each run uses your Claude usage (subscription or API credits).
 */
import { spawn, spawnSync } from 'node:child_process';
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
const maxTurns = args['max-turns'] && Number(args['max-turns']);
const resultsDir = args.results ?? 'results';

const READ_ONLY_TOOLS = ['Read', 'Grep', 'Glob', 'Bash(ls:*)', 'Bash(find:*)'];
const SYSTEM =
  'You are answering a question about the codebase in the current directory. Investigate as needed, then answer concisely ' +
  'with the specific files, functions and endpoints involved. Do not modify anything.' +
  (maxTurns ? ` You have at most ${maxTurns} turns: give your final answer before you run out.` : '');

/**
 * What a project's CLAUDE.md (written by `neuroplex connect`) tells the assistant. Without it, models
 * often ignore the MCP tools and grep anyway, so the `brain` mode measures the brain merely available.
 */
const GUIDANCE =
  'A Neuroplex knowledge graph of this codebase is available through the neuroplex MCP tools. Use it first: ' +
  'start with ask (your question or keywords): it maps the relevant code, its callers, entry points and dependents. ' +
  'Before answering, make sure the answer covers what triggers the code, the functions that do the work and what they write; ' +
  'use explain/impact/path/source on the nodes ask named for anything it does not show. ' +
  'Use Grep/Read only for details the brain does not show, and do not re-read code it already showed.';

const suiteConfig = JSON.parse(await readFile(join(suite, 'questions.json'), 'utf8'));
const { questions } = suiteConfig;
const rawDir = join(suite, resultsDir, 'raw');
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
  const system = mode === 'guided' || mode === 'enriched' ? `${SYSTEM} ${GUIDANCE}` : SYSTEM;
  const cliArgs = [
    '-p', question,
    '--output-format', 'stream-json', '--verbose',
    '--model', model,
    '--setting-sources', '',
    '--strict-mcp-config', '--mcp-config', config,
    '--allowedTools', ...tools,
    '--append-system-prompt', system,
    '--no-session-persistence',
    ...(maxTurns ? ['--max-turns', String(maxTurns)] : []),
  ];
  // No background shells: a backgrounded command that times out ends the run with a short note
  // about the timeout, and that note replaces the real answer as the run's result.
  const env = { ...process.env, CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: '1' };
  return new Promise((resolvePromise, reject) => {
    const started = Date.now();
    const child = spawn(CLAUDE, cliArgs, { cwd: project, windowsHide: true, env });
    child.stdin.end();
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', reject);
    child.on('close', (code) => {
      try {
        // stream-json: one event per line; the last `result` event is what `--output-format json` prints.
        const events = out.split('\n').filter((l) => l.trim().startsWith('{')).map((l) => JSON.parse(l));
        const result = events.findLast((e) => e.type === 'result');
        if (!result) throw new Error('no result');
        // Which tools the assistant called, to check that each mode really used its tool.
        const toolCalls = events
          .filter((e) => e.type === 'assistant')
          .flatMap((e) => e.message?.content ?? [])
          .filter((c) => c.type === 'tool_use')
          .map((c) => ({ name: c.name, input: JSON.stringify(c.input).slice(0, 300) }));
        resolvePromise({ wallMs: Date.now() - started, toolCalls, ...result });
      } catch {
        reject(new Error(`claude exited with ${code}: ${err || out}`.slice(0, 2000)));
      }
    });
  });
}

/** Stop before spending any usage if the setup is wrong: a wrong commit or a brain that does not answer. */
function preflight() {
  const unknown = modes.filter((m) => !['baseline', 'brain', 'guided', 'enriched'].includes(m));
  if (unknown.length) throw new Error(`Unknown mode(s): ${unknown.join(', ')}`);
  if (!existsSync(project)) throw new Error(`No checkout at ${project}`);
  if (suiteConfig.commit) {
    const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: project, encoding: 'utf8' }).stdout?.trim();
    if (head !== suiteConfig.commit) throw new Error(`${project} is at ${head || 'no commit'}, the suite needs ${suiteConfig.commit}`);
  }
  if (modes.some((m) => m !== 'baseline')) {
    if (!brain || !existsSync(brain)) throw new Error('--brain must point to an existing brain');
    const cmd = neuroplex ? [process.execPath, [neuroplex]] : ['npx', ['-y', 'neuroplex@latest']];
    const check = spawnSync(cmd[0], [...cmd[1], 'status', '--brain', brain], { encoding: 'utf8', timeout: 120_000, shell: !neuroplex });
    if (check.status !== 0) throw new Error(`The brain does not answer: ${check.error ?? check.stderr}`.slice(0, 500));
  }
}
preflight();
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
      // Running out of turns is a real outcome (no answer); anything else that failed is not.
      const outOfTurns = result.subtype === 'error_max_turns';
      // Never record a failed run as an answer (usage limits, API errors): stop, so a rerun resumes here.
      if ((result.is_error && !outOfTurns) || /hit your .*limit|rate limit|overloaded/i.test(String(result.result).slice(0, 300))) {
        console.log(`failed: ${String(result.result).slice(0, 200)}`);
        console.error('Stopping. Rerun the same command later to resume; finished runs are kept.');
        process.exit(1);
      }
      await writeFile(file, JSON.stringify({ id: q.id, mode, run: n, model, ...(outOfTurns && { outOfTurns: true }), ...result }, null, 2));
      console.log(`${Math.round(result.wallMs / 1000)}s, ${result.num_turns} turns, $${result.total_cost_usd?.toFixed(3)}`);
    }
  }
}
console.log(`Done. Now: node ${join('benchmarks', 'report.mjs')} --suite ${suite}${resultsDir === 'results' ? '' : ` --results ${resultsDir}`}`);
