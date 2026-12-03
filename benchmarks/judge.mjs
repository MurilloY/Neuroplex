#!/usr/bin/env node
/**
 * Grades the raw runs of benchmarks/run.mjs with an LLM judge, the way Graphify's benchmark does:
 * for each gold fact the judge says covered / partial / missing and quotes the answer, and
 * coverage = (covered + 0.5 × partial) / total.
 *
 *   node benchmarks/judge.mjs --suite benchmarks/erpnext [--results results] [--model claude-opus-5-5] [--parallel 4]
 *
 * The judge never sees which mode produced an answer: tool names are masked first. Verdicts go
 * to <suite>/<results>/judge/<model>/<run>.json; finished ones are skipped, so it resumes.
 * Runs `claude -p` with no tools, so it uses your Claude usage like run.mjs.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]?.startsWith('--') ? 'true' : all[i + 1]]] : pairs), []),
);
const suite = resolve(args.suite ?? 'benchmarks/erpnext');
const resultsDir = args.results ?? 'results';
const model = args.model ?? 'claude-opus-5-5';
const parallel = Number(args.parallel ?? 4);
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

const { questions } = JSON.parse(await readFile(join(suite, 'questions.json'), 'utf8'));
const rawDir = join(suite, resultsDir, 'raw');
const outDir = join(suite, resultsDir, 'judge', model);
await mkdir(outDir, { recursive: true });

/** Hides which tool produced the answer. */
export const mask = (text) =>
  String(text ?? '')
    .replace(/\b(graphify|neuroplex)\b/gi, 'the tool')
    .replace(/\bGRAPH_REPORT\.md\b/g, 'the report')
    .replace(/\bmcp__\w+/g, 'the tool');

function prompt(q, answer) {
  const facts = q.gold.map((alts, i) => `${i + 1}. ${alts.map((a) => `"${a}"`).join(' or ')}`).join('\n');
  return `You are grading an answer to a question about the ERPNext codebase against a list of key facts a correct answer must contain.

QUESTION:
${q.question}

KEY FACTS (each lists acceptable names for the same fact; any of them, or an unmistakable equivalent, counts):
${facts}

ANSWER TO GRADE:
<<<
${answer || '(no answer)'}
>>>

For each key fact decide:
- "covered": the answer states it correctly and in a way relevant to the question.
- "partial": the answer gestures at it (e.g. names the right file but not the function, or describes the behaviour without naming it).
- "missing": absent, or stated incorrectly.
Quote the shortest verbatim span of the answer that supports a covered or partial verdict (empty for missing). Judge only what the answer says; do not reward facts it does not state.

Reply with JSON only, no prose: {"facts":[{"n":1,"verdict":"covered|partial|missing","quote":"..."}, ...]}`;
}

function runJudge(text) {
  const cliArgs = ['-p', '--output-format', 'json', '--model', model, '--setting-sources', '', '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}', '--tools', '', '--no-session-persistence'];
  return new Promise((resolvePromise, reject) => {
    const child = spawn(CLAUDE, cliArgs, { windowsHide: true });
    child.stdin.end(text);
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', reject);
    child.on('close', (code) => {
      try {
        resolvePromise(JSON.parse(out));
      } catch {
        reject(new Error(`claude exited with ${code}: ${err || out}`.slice(0, 1000)));
      }
    });
  });
}

function parseVerdicts(text, n) {
  const json = String(text).match(/\{[\s\S]*\}/)?.[0];
  const facts = JSON.parse(json).facts;
  if (!Array.isArray(facts) || facts.length !== n) throw new Error(`expected ${n} verdicts, got ${facts?.length}`);
  for (const f of facts) if (!['covered', 'partial', 'missing'].includes(f.verdict)) throw new Error(`bad verdict ${f.verdict}`);
  return facts;
}

const files = (await readdir(rawDir)).filter((f) => f.includes('--') && f.endsWith('.json'));
const todo = files.filter((f) => !existsSync(join(outDir, f)));
console.log(`${files.length} runs, ${todo.length} to judge with ${model}`);

let failed = 0;
async function judgeOne(f) {
  const run = JSON.parse(await readFile(join(rawDir, f), 'utf8'));
  const q = questions.find((x) => x.id === run.id);
  if (!q) return;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = await runJudge(prompt(q, mask(run.result)));
    if (res.is_error || /hit your .*limit|rate limit|overloaded/i.test(String(res.result).slice(0, 300))) {
      throw new Error(`judge failed: ${String(res.result).slice(0, 200)}`);
    }
    try {
      const facts = parseVerdicts(res.result, q.gold.length);
      const covered = facts.filter((x) => x.verdict === 'covered').length;
      const partial = facts.filter((x) => x.verdict === 'partial').length;
      const coverage = (covered + 0.5 * partial) / facts.length;
      await writeFile(join(outDir, f), JSON.stringify({ id: run.id, mode: run.mode, run: run.run, judge: model, coverage, facts, cost: res.total_cost_usd }, null, 2));
      console.log(`${f}: ${Math.round(coverage * 100)}%`);
      return;
    } catch (e) {
      if (attempt === 2) {
        failed++;
        console.log(`${f}: unparseable verdict (${e.message})`);
      }
    }
  }
}

// A small pool: `parallel` judges at a time.
const queue = [...todo];
await Promise.all(
  Array.from({ length: parallel }, async () => {
    while (queue.length) await judgeOne(queue.shift());
  }),
);
console.log(`Done${failed ? `, ${failed} unparseable (rerun to retry)` : ''}.`);
