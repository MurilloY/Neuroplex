#!/usr/bin/env node
/**
 * Enrich a Neuroplex brain with headless Claude Code: one `claude -p` per enrichment task.
 *
 *   node benchmarks/enrich.mjs --brain <brain> --project <checkout> --out <dir>
 *     [--phase modules|project|concepts|flows] [--filter <regex on task id>]
 *     [--model claude-sonnet-5-5] [--parallel 4] [--cli <local cli>]
 *
 * Each task gets the task JSON and read-only tools (Read, Grep, Glob) in the project folder, and
 * must answer with the result JSON, which is stored with `neuroplex write`. Every task is logged
 * to <out>/log.jsonl (time, cost, targets covered) and its result kept in <out>/results/.
 * Finished tasks drop out of `neuroplex tasks`, so a rerun resumes where it stopped.
 *
 * Each task uses your Claude usage (subscription or API credits).
 */
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []),
);
for (const k of ['brain', 'project', 'out']) if (!args[k]) throw new Error(`--${k} is required`);
const model = args.model ?? 'claude-sonnet-5-5';
const parallel = Number(args.parallel ?? 4);
const filter = args.filter ? new RegExp(args.filter) : null;
const out = resolve(args.out);
mkdirSync(join(out, 'results'), { recursive: true });
const logFile = join(out, 'log.jsonl');
const cli = args.cli ? [process.execPath, resolve(args.cli)] : ['npx', '-y', 'neuroplex@latest'];

/** The Claude Code executable. On Windows, use the exe behind npm's `claude.cmd` shim. */
function claudeBinary() {
  if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
  if (process.platform !== 'win32') return 'claude';
  for (const dir of (process.env.PATH ?? '').split(';')) {
    for (const c of [join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'), join(dir, 'claude.exe')]) {
      if (existsSync(c)) return c;
    }
  }
  throw new Error('Could not find claude.exe; set CLAUDE_BIN to its path.');
}
const CLAUDE = claudeBinary();

function run(cmd, argv, { input, cwd, timeout }) {
  return new Promise((done) => {
    const p = spawn(cmd, argv, {
      cwd,
      windowsHide: true,
      shell: cmd === 'npx',
      env: { ...process.env, CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: '1' },
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => p.kill(), timeout);
    p.stdout.on('data', (d) => (stdout += d));
    p.stderr.on('data', (d) => (stderr += d));
    p.on('error', (e) => (stderr += String(e)));
    p.on('close', (code) => {
      clearTimeout(timer);
      done({ code, stdout, stderr });
    });
    p.stdin.end(input ?? '');
  });
}
const neuroplex = (argv, opts = {}) => run(cli[0], [...cli.slice(1), ...argv], { timeout: 10 * 60_000, ...opts });

// `neuroplex write` updates the brain's files: one at a time.
let writing = Promise.resolve();
const serially = (fn) => {
  const r = writing.then(fn);
  writing = r.catch(() => {});
  return r;
};

function jsonIn(text) {
  const s = text.indexOf('{');
  const e = text.lastIndexOf('}');
  if (s < 0 || e < s) throw new Error('no JSON object in the answer');
  return JSON.parse(text.slice(s, e + 1));
}

async function doTask(task, listing) {
  const prompt = [
    'You are enriching a code knowledge graph (a Neuroplex brain) for the project in the current folder.',
    'Read the code you need with your tools, then do this task:',
    JSON.stringify(task, null, 1),
    `Result format: ${listing.resultFormat}`,
    `Language: ${listing.writeIn}`,
    'Answer with ONLY the result JSON object: no prose and no code fence. Include a summary for every id in `targets`, using the ids exactly as given.',
  ].join('\n\n');
  const t0 = Date.now();
  const r = await run(
    CLAUDE,
    ['-p', '--model', model, '--output-format', 'json', '--max-turns', '40', '--setting-sources', '', '--strict-mcp-config',
      '--allowedTools', 'Read,Grep,Glob', '--disallowedTools', 'Bash,Edit,Write,NotebookEdit,WebFetch,WebSearch', '--no-session-persistence'],
    { input: prompt, cwd: args.project, timeout: 20 * 60_000 },
  );
  const rec = { id: task.id, phase: task.phase, targets: task.targets?.length ?? 0, wallMs: Date.now() - t0 };
  try {
    const res = JSON.parse(r.stdout);
    Object.assign(rec, { durationMs: res.duration_ms, turns: res.num_turns, cost: res.total_cost_usd });
    if (res.is_error) throw new Error(`${res.subtype}: ${String(res.result ?? '').slice(0, 200)}`);
    const result = jsonIn(res.result);
    // Keep only entries for this task's targets, and drop empty ones: `neuroplex write` rejects the whole
    // result for one invented id or empty summary.
    const keep = (k, v) => (!task.targets?.length || task.targets.includes(k)) && (Array.isArray(v) ? v.length : String(v ?? '').trim());
    for (const field of ['summaries', 'notes', 'tags']) {
      if (result[field]) result[field] = Object.fromEntries(Object.entries(result[field]).filter(([k, v]) => keep(k, v)));
    }
    rec.covered = Object.keys(result.summaries ?? {}).filter((k) => task.targets?.includes(k)).length;
    const file = join(out, 'results', `${task.id.replace(/[^\w.-]+/g, '_')}.json`);
    writeFileSync(file, `${JSON.stringify(result, null, 1)}\n`);
    const w = await serially(() => neuroplex(['write', task.id, '--brain', args.brain, '--file', file]));
    if (w.code !== 0) throw new Error(`neuroplex write failed: ${(w.stderr || w.stdout).slice(0, 300)}`);
    rec.ok = true;
  } catch (e) {
    rec.ok = false;
    rec.error = String(e.message ?? e).slice(0, 300);
    if (rec.cost === undefined) rec.output = (r.stderr || r.stdout).slice(0, 300);
  }
  appendFileSync(logFile, `${JSON.stringify(rec)}\n`);
  const cost = rec.cost === undefined ? '' : ` $${rec.cost.toFixed(3)}`;
  console.log(`${rec.ok ? 'ok ' : 'ERR'} ${task.id} ${rec.covered ?? '-'}/${rec.targets}${cost} ${Math.round(rec.wallMs / 1000)}s ${rec.error ?? ''}`);
  return rec;
}

const list = await neuroplex(['tasks', '--brain', args.brain, '--limit', '100000', ...(args.phase ? ['--phase', args.phase] : [])]);
if (list.code !== 0) throw new Error(`neuroplex tasks failed: ${list.stderr}`);
const listing = JSON.parse(list.stdout);
const queue = listing.tasks.filter((t) => !filter || filter.test(t.id));
console.log(`${queue.length} ${listing.phase} tasks to do with ${model}, ${parallel} at a time`);

let failures = 0;
let stop = false;
await Promise.all(
  Array.from({ length: parallel }, async () => {
    while (queue.length && !stop) {
      const rec = await doTask(queue.shift(), listing);
      if (rec.ok) continue;
      failures++;
      // A usage limit fails every task after it: stop, and resume later.
      if (/limit|rate|overloaded/i.test(`${rec.error} ${rec.output ?? ''}`)) stop = true;
    }
  }),
);
console.log(stop ? 'stopped: usage limit or overload, rerun to resume' : `done, ${failures} failed`);
process.exit(failures ? 1 : 0);
