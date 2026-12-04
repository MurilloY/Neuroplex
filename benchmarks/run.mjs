#!/usr/bin/env node
/**
 * Neuroplex benchmark: the same questions answered by Claude Code with and
 * without a Neuroplex brain, measuring tokens, cost, time, tool turns and
 * answer quality.
 *
 *   node benchmarks/run.mjs --project <checkout> --brain <brain> --suite benchmarks/fastapi \
 *     [--repeat 3] [--model sonnet] [--only id1,id2] [--modes baseline,brain,guided,graphify]
 *     [--max-turns 14] [--results results] [--graphify-out <dir with graphify-out/>]
 *
 * Both modes run headless (`claude -p --output-format json`) in the project
 * folder, with no user settings, no other MCP servers and the same read-only
 * tools (Read, Grep, Glob, Bash ls/find). The brain mode adds the Neuroplex MCP
 * server. The graphify mode gives Graphify (https://github.com/Graphify-Labs/graphify) the same
 * setup its `graphify claude install` writes: its CLAUDE.md section, its PreToolUse hooks and the
 * `graphify` CLI. Raw results go to <suite>/<results>/raw/*.json; then run report.mjs.
 *
 * Each run uses your Claude usage (subscription or API credits).
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chmod, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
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
/** Folder holding Graphify's `graphify-out/`, built outside the checkout so other modes cannot see it. */
const graphifyOut = args['graphify-out'] && resolve(args['graphify-out']);
/** How to run Graphify: a `graphify` executable, or a Python with the graphifyy package (`python -m graphify`). */
const graphifyPython = process.env.GRAPHIFY_PYTHON;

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

/** The section `graphify claude install` (graphify 0.9.125) writes into the project's CLAUDE.md. */
const GRAPHIFY_GUIDANCE = `## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run \`graphify query "<question>"\` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use \`graphify path "<A>" "<B>"\` for relationships and \`graphify explain "<concept>"\` for focused concepts. When the answer is under a Markdown heading, \`graphify section "<heading>"\` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run \`graphify update .\` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.`;

const { questions } = JSON.parse(await readFile(join(suite, 'questions.json'), 'utf8'));
const rawDir = join(suite, resultsDir, 'raw');
await mkdir(rawDir, { recursive: true });

async function mcpConfig(mode) {
  const servers = {};
  if (mode === 'brain' || mode === 'guided') {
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

/**
 * Graphify's setup, outside the repository: a `graphify` command on PATH and the hooks
 * `graphify claude install` registers (every hook call is logged, to check that they fire).
 */
async function graphifySetup() {
  const bin = join(tmpdir(), 'neuroplex-bench-graphify-bin');
  await mkdir(bin, { recursive: true });
  const slash = (p) => p.replaceAll('\\', '/');
  // Without GRAPHIFY_PYTHON the wrapper below, itself named `graphify` and first on PATH, would
  // exec itself forever, and every Graphify call and hook would hang until it timed out.
  if (!graphifyPython) throw new Error('Set GRAPHIFY_PYTHON to the Python of the graphify tool environment');
  const run = `"${slash(graphifyPython)}" -m graphify`;
  const log = slash(join(bin, 'hooks.log'));
  await writeFile(join(bin, 'graphify'), `#!/bin/sh\nexec ${run} "$@"\n`);
  await writeFile(join(bin, 'graphify-hook'), `#!/bin/sh\necho "$(date +%s) $*" >> "${log}"\nexec ${run} hook-guard "$@"\n`);
  await chmod(join(bin, 'graphify'), 0o755);
  await chmod(join(bin, 'graphify-hook'), 0o755);
  const hook = (arg) => [{ type: 'command', command: `sh "${slash(join(bin, 'graphify-hook'))}" ${arg}`, timeout: 10 }];
  const settings = join(bin, 'settings.json');
  await writeFile(
    settings,
    JSON.stringify({
      hooks: {
        PreToolUse: [
          { matcher: 'Bash|Grep', hooks: hook('search') },
          { matcher: 'Read|Glob', hooks: hook('read') },
        ],
        SessionStart: [{ matcher: 'compact', hooks: hook('compact') }],
      },
    }),
  );
  return { bin, settings };
}

/** Graphify reads ./graphify-out; link it into the checkout only while a graphify run is going. */
async function withGraphifyOut(fn) {
  const link = join(project, 'graphify-out');
  if (!graphifyOut) throw new Error('--graphify-out is required for the graphify mode');
  await rm(link, { recursive: true, force: true });
  await symlink(join(graphifyOut, 'graphify-out'), link, 'junction');
  try {
    return await fn();
  } finally {
    await rm(link, { recursive: true, force: true });
  }
}

function runClaude(question, mode, config) {
  const tools =
    mode === 'baseline'
      ? READ_ONLY_TOOLS
      : mode === 'graphify'
        ? [...READ_ONLY_TOOLS, 'Bash(graphify:*)']
        : [...READ_ONLY_TOOLS, 'mcp__neuroplex'];
  const system = mode === 'guided' ? `${SYSTEM} ${GUIDANCE}` : mode === 'graphify' ? `${SYSTEM}\n\n${GRAPHIFY_GUIDANCE}` : SYSTEM;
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
    ...(mode === 'graphify' ? ['--settings', graphify.settings] : []),
  ];
  const sep = process.platform === 'win32' ? ';' : ':';
  // No background shells: a backgrounded command that times out ends the run with a short note
  // about the timeout, and that note replaces the real answer as the run's result.
  const base = { ...process.env, CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: '1' };
  const env = mode === 'graphify' ? { ...base, PATH: `${graphify.bin}${sep}${process.env.PATH}` } : base;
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

const graphify = modes.includes('graphify') ? await graphifySetup() : undefined;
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
      const ask = () => runClaude(q.question, mode, configs[mode]);
      const result = mode === 'graphify' ? await withGraphifyOut(ask) : await ask();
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
