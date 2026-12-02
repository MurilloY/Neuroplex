#!/usr/bin/env node
/**
 * Turns the raw runs of benchmarks/run.mjs into <suite>/results/summary.json and
 * <suite>/RESULTS.md: averages per mode and per question, and answer quality
 * (share of gold facts mentioned in the answer).
 *
 *   node benchmarks/report.mjs --suite benchmarks/fastapi
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const suite = resolve(argv.includes('--suite') ? argv[argv.indexOf('--suite') + 1] : 'benchmarks/fastapi');
const { project, commit, questions } = JSON.parse(await readFile(join(suite, 'questions.json'), 'utf8'));
const rawDir = join(suite, 'results', 'raw');

const runs = [];
for (const f of (await readdir(rawDir)).filter((f) => f.includes('--') && f.endsWith('.json'))) {
  runs.push(JSON.parse(await readFile(join(rawDir, f), 'utf8')));
}

/** Gold facts are lists of acceptable spellings; a fact counts if any spelling appears in the answer. */
function quality(answer, gold) {
  const text = String(answer ?? '').toLowerCase();
  const hits = gold.filter((alts) => alts.some((a) => text.includes(a.toLowerCase())));
  return hits.length / gold.length;
}

const tokensIn = (r) =>
  (r.usage?.input_tokens ?? 0) + (r.usage?.cache_creation_input_tokens ?? 0) + (r.usage?.cache_read_input_tokens ?? 0);
const metric = (r, q) => ({
  seconds: (r.duration_ms ?? r.wallMs) / 1000,
  turns: r.num_turns ?? 0,
  inputTokens: tokensIn(r),
  outputTokens: r.usage?.output_tokens ?? 0,
  cost: r.total_cost_usd ?? 0,
  quality: quality(r.result, q.gold),
  error: Boolean(r.is_error),
});

const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const summarize = (ms) => ({
  runs: ms.length,
  seconds: avg(ms.map((m) => m.seconds)),
  turns: avg(ms.map((m) => m.turns)),
  inputTokens: avg(ms.map((m) => m.inputTokens)),
  outputTokens: avg(ms.map((m) => m.outputTokens)),
  cost: avg(ms.map((m) => m.cost)),
  quality: avg(ms.map((m) => m.quality)),
  errors: ms.filter((m) => m.error).length,
});

const MODES = ['baseline', 'brain', 'guided'].filter((m) => runs.some((r) => r.mode === m));
const LABEL = { baseline: 'Without brain', brain: 'Brain available', guided: 'Brain + guidance' };

const byQuestion = questions.map((q) => {
  const per = {};
  for (const mode of MODES) {
    per[mode] = summarize(runs.filter((r) => r.id === q.id && r.mode === mode).map((r) => metric(r, q)));
  }
  return { id: q.id, kind: q.kind, question: q.question, ...per };
});
const overall = {};
for (const mode of MODES) {
  overall[mode] = summarize(runs.filter((r) => r.mode === mode).map((r) => metric(r, questions.find((q) => q.id === r.id))));
}
const model = runs[0]?.model ?? 'unknown';
await writeFile(join(suite, 'results', 'summary.json'), JSON.stringify({ project, commit, model, overall, byQuestion }, null, 2) + '\n');

// ── Markdown ─────────────────────────────────────────────────────────
const fmt = {
  seconds: (v) => `${v.toFixed(1)} s`,
  turns: (v) => v.toFixed(1),
  inputTokens: (v) => `${Math.round(v / 1000).toLocaleString('en-US')}k`,
  outputTokens: (v) => Math.round(v).toLocaleString('en-US'),
  cost: (v) => `$${v.toFixed(3)}`,
  quality: (v) => `${Math.round(v * 100)}%`,
};
/** ` (-25%)` relative to the baseline, marked when it is an improvement. */
const change = (base, value, lowerIsBetter) => {
  if (!Number.isFinite(base) || !Number.isFinite(value) || base === 0) return '';
  const pct = ((value - base) / base) * 100;
  if (Math.abs(pct) < 0.5) return ' (=)';
  const good = lowerIsBetter ? pct < 0 : pct > 0;
  return ` (${pct > 0 ? '+' : ''}${pct.toFixed(0)}%${good ? ' ✅' : ''})`;
};
const rows = [
  ['Time to answer', 'seconds', true],
  ['Tool turns', 'turns', true],
  ['Input tokens (incl. cache)', 'inputTokens', true],
  ['Output tokens', 'outputTokens', true],
  ['Cost', 'cost', true],
  ['Answer quality (gold facts found)', 'quality', false],
];
const b = overall.baseline;

/** "Brain + guidance" of earlier releases (results/history/<version>/summary.json) next to this one. */
async function history() {
  const dir = join(suite, 'results', 'history');
  const versions = await readdir(dir).catch(() => []);
  const past = [];
  for (const v of versions.sort()) {
    const s = JSON.parse(await readFile(join(dir, v, 'summary.json'), 'utf8').catch(() => 'null'));
    if (s?.overall?.guided) past.push([v, s.overall.guided]);
  }
  if (!past.length) return [];
  const now = overall.guided;
  return [
    '## Brain + guidance across releases',
    '',
    `Same questions and setup; earlier runs are kept in [results/history](results/history). Changes are relative to ${past[0][0]}.`,
    '',
    `| | ${past.map(([v]) => v).join(' | ')} | this version |`,
    `|---|${past.map(() => '---').join('|')}|---|`,
    ...rows.map(
      ([label, key, lower]) =>
        `| ${label} | ${past.map(([, s]) => fmt[key](s[key])).join(' | ')} | ${fmt[key](now[key])}${change(past[0][1][key], now[key], lower)} |`,
    ),
    '',
  ];
}

const cell = (mode, key, lower) => fmt[key](overall[mode][key]) + (mode === 'baseline' ? '' : change(b[key], overall[mode][key], lower));
const tick = '`';
const lines = [
  `# Benchmark: ${project}`,
  '',
  `Claude Code (${tick}${model}${tick}) answering ${questions.length} questions about [${project}](https://github.com/${project}) at ${tick}${commit}${tick}. Averages over ${b.runs} runs per mode.`,
  '',
  '- **Without brain**: the assistant explores the code with Read, Grep, Glob, ls and find.',
  '- **Brain available**: the same, plus the Neuroplex MCP server, with no instruction to use it.',
  `- **Brain + guidance**: the same, plus one sentence telling the assistant to use the brain first (what ${tick}neuroplex connect${tick} writes into the project's CLAUDE.md).`,
  '',
  `| | ${MODES.map((m) => LABEL[m]).join(' | ')} |`,
  `|---|${MODES.map(() => '---').join('|')}|`,
  ...rows.map(([label, key, lower]) => `| ${label} | ${MODES.map((m) => cell(m, key, lower)).join(' | ')} |`),
  '',
  ...(await history()),
  '## Per question',
  '',
  `Each cell lists ${MODES.map((m) => LABEL[m].toLowerCase()).join(' / ')}.`,
  '',
  '| Question | Kind | Time | Input tokens | Quality |',
  '|---|---|---|---|---|',
  ...byQuestion.map(
    (q) =>
      `| ${q.question} | ${q.kind} | ${MODES.map((m) => fmt.seconds(q[m].seconds)).join(' / ')} | ${MODES.map((m) => fmt.inputTokens(q[m].inputTokens)).join(' / ')} | ${MODES.map((m) => fmt.quality(q[m].quality)).join(' / ')} |`,
  ),
  '',
  '## How it was measured',
  '',
  `- Every mode runs ${tick}claude -p --output-format json${tick} in the project folder with no user settings, no other MCP servers (${tick}--strict-mcp-config${tick}), the same read-only tools and the same system prompt (plus the one-sentence guidance in the guided mode).`,
  "- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache reads and writes) and output. **Cost** is Claude Code's reported API-equivalent cost.",
  '- **Answer quality** is the share of gold facts (files, functions and endpoints checked by hand in the code) that the answer mentions; see [questions.json](questions.json).',
  "- Building the brain is a one-time cost and is not included above; see the [example's README](../../examples/full-stack-fastapi-template-brain/README.md).",
  `- Reproduce with ${tick}node benchmarks/run.mjs${tick} and ${tick}node benchmarks/report.mjs${tick} (see [benchmarks/README.md](../README.md)). Raw runs are in [results/raw](results/raw).`,
  '',
];
await writeFile(join(suite, 'RESULTS.md'), lines.join('\n'));
console.log(lines.slice(0, 18).join('\n'));
