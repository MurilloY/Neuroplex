#!/usr/bin/env node
/**
 * Turns the raw runs of benchmarks/run.mjs into <suite>/<results>/summary.json and
 * <suite>/RESULTS.md (or RESULTS-<results>.md): averages per mode and per question, answer
 * quality, and, when present, the LLM judge's coverage (judge.mjs), hallucinated citations
 * (with --project) and 95% bootstrap confidence intervals.
 *
 *   node benchmarks/report.mjs --suite benchmarks/fastapi
 *   node benchmarks/report.mjs --suite benchmarks/erpnext --results results --project ../erpnext
 */
import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { buildIndex, checkCitations } from './citations.mjs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, a, i, all) => (a.startsWith('--') ? [...pairs, [a.slice(2), all[i + 1]?.startsWith('--') ? 'true' : all[i + 1]]] : pairs), []),
);
const suite = resolve(args.suite ?? 'benchmarks/fastapi');
const resultsDir = args.results ?? 'results';
const config = JSON.parse(await readFile(join(suite, 'questions.json'), 'utf8'));
const { project, commit, questions } = config;
const rawDir = join(suite, resultsDir, 'raw');
const index = args.project ? buildIndex(resolve(args.project)) : undefined;

const runs = [];
for (const f of (await readdir(rawDir)).filter((f) => f.includes('--') && f.endsWith('.json'))) {
  runs.push({ file: f, ...JSON.parse(await readFile(join(rawDir, f), 'utf8')) });
}

/** Judge verdicts per model: judge/<model>/<run file>. The first judge (--judge, or alphabetical) is the primary one. */
const judgeRoot = join(suite, resultsDir, 'judge');
const judges = existsSync(judgeRoot) ? (await readdir(judgeRoot)).sort() : [];
if (args.judge) judges.sort((a, b) => (a === args.judge ? -1 : b === args.judge ? 1 : 0));
const verdicts = {};
for (const j of judges) {
  verdicts[j] = {};
  for (const f of await readdir(join(judgeRoot, j))) verdicts[j][f] = JSON.parse(await readFile(join(judgeRoot, j, f), 'utf8'));
}
const primaryJudge = judges[0];

/** Gold facts are lists of acceptable spellings; a fact counts if any spelling appears in the answer. */
function quality(answer, gold) {
  const text = String(answer ?? '').toLowerCase();
  const hits = gold.filter((alts) => alts.some((a) => text.includes(a.toLowerCase())));
  return hits.length / gold.length;
}

/** Did the run use the tool its mode is about? */
const usedTool = (r) => {
  const calls = r.toolCalls;
  if (!calls) return NaN;
  if (r.mode === 'graphify') return calls.some((c) => c.name === 'Bash' && /graphify\s/.test(c.input)) ? 1 : 0;
  if (r.mode === 'brain' || r.mode === 'guided') return calls.some((c) => c.name.startsWith('mcp__neuroplex')) ? 1 : 0;
  return NaN;
};

const tokensIn = (r) =>
  (r.usage?.input_tokens ?? 0) + (r.usage?.cache_creation_input_tokens ?? 0) + (r.usage?.cache_read_input_tokens ?? 0);
const metric = (r, q) => {
  const cites = index && checkCitations(r.result, index);
  return {
    seconds: (r.duration_ms ?? r.wallMs) / 1000,
    turns: r.num_turns ?? 0,
    inputTokens: tokensIn(r),
    outputTokens: r.usage?.output_tokens ?? 0,
    cost: r.total_cost_usd ?? 0,
    quality: quality(r.result, q.gold),
    coverage: primaryJudge ? (verdicts[primaryJudge][r.file]?.coverage ?? NaN) : NaN,
    citations: cites ? cites.citations : NaN,
    invalid: cites ? cites.invalid.length : NaN,
    outOfTurns: r.outOfTurns ? 1 : 0,
    usedTool: usedTool(r),
    error: Boolean(r.is_error && !r.outOfTurns),
  };
};

const finite = (xs) => xs.filter(Number.isFinite);
const avg = (xs) => (finite(xs).length ? finite(xs).reduce((a, b) => a + b, 0) / finite(xs).length : NaN);
const sum = (xs) => finite(xs).reduce((a, b) => a + b, 0);
const summarize = (ms) => ({
  runs: ms.length,
  seconds: avg(ms.map((m) => m.seconds)),
  turns: avg(ms.map((m) => m.turns)),
  inputTokens: avg(ms.map((m) => m.inputTokens)),
  outputTokens: avg(ms.map((m) => m.outputTokens)),
  cost: avg(ms.map((m) => m.cost)),
  quality: avg(ms.map((m) => m.quality)),
  coverage: avg(ms.map((m) => m.coverage)),
  // share of all citations that do not exist in the code
  hallucination: sum(ms.map((m) => m.citations)) ? sum(ms.map((m) => m.invalid)) / sum(ms.map((m) => m.citations)) : NaN,
  citations: avg(ms.map((m) => m.citations)),
  outOfTurns: avg(ms.map((m) => m.outOfTurns)),
  usedTool: avg(ms.map((m) => m.usedTool)),
  errors: ms.filter((m) => m.error).length,
});

// ── Bootstrap over questions (the unit that varies); runs of a question stay together ──
let seed = 12345;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
/** 95% interval of the mean of per-question values. */
function bootstrap(values, n = 5000) {
  const xs = finite(values);
  if (xs.length < 2) return [NaN, NaN];
  const means = [];
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < xs.length; k++) s += xs[Math.floor(rand() * xs.length)];
    means.push(s / xs.length);
  }
  means.sort((a, b) => a - b);
  return [means[Math.floor(n * 0.025)], means[Math.floor(n * 0.975)]];
}
/** Share of bootstrap resamples where the mean difference is <= 0 (one-sided p for "a beats b"). */
function pBetter(diffs, n = 5000) {
  const xs = finite(diffs);
  if (xs.length < 2) return NaN;
  let notBetter = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < xs.length; k++) s += xs[Math.floor(rand() * xs.length)];
    if (s <= 0) notBetter++;
  }
  return notBetter / n;
}

const ORDER = ['baseline', 'brain', 'guided', 'graphify'];
const MODES = ORDER.filter((m) => runs.some((r) => r.mode === m));
const LABEL = { baseline: 'Without brain', brain: 'Brain available', guided: 'Brain + guidance', graphify: 'Graphify', ...config.labels };

const metricsOf = (filter) => runs.filter(filter).map((r) => metric(r, questions.find((q) => q.id === r.id)));
const splitIds = (split) => questions.filter((q) => !split || q.split === split).map((q) => q.id);

function overallFor(ids) {
  const out = {};
  for (const mode of MODES) out[mode] = summarize(metricsOf((r) => r.mode === mode && ids.includes(r.id)));
  return out;
}
/** Per-question mean of a key, for one mode. */
const perQuestion = (mode, key, ids) =>
  ids.map((id) => avg(metricsOf((r) => r.mode === mode && r.id === id).map((m) => m[key])));

const answeredIds = new Set(runs.map((r) => r.id));
const byQuestion = questions.filter((q) => answeredIds.has(q.id)).map((q) => {
  const per = {};
  for (const mode of MODES) per[mode] = summarize(metricsOf((r) => r.id === q.id && r.mode === mode));
  return { id: q.id, kind: q.kind, split: q.split, question: q.question, ...per };
});
const allIds = splitIds();
const overall = overallFor(allIds);
const hasSplits = questions.some((q) => q.split);
const heldOut = hasSplits && runs.some((r) => splitIds('held-out').includes(r.id)) ? overallFor(splitIds('held-out')) : undefined;
const model = runs[0]?.model ?? 'unknown';

// ── Judge agreement (Cohen's kappa over fact verdicts) ──
function agreement(a, b) {
  const cats = ['covered', 'partial', 'missing'];
  const pairs = [];
  for (const [f, va] of Object.entries(verdicts[a])) {
    const vb = verdicts[b][f];
    if (!vb) continue;
    va.facts.forEach((x, i) => vb.facts[i] && pairs.push([x.verdict, vb.facts[i].verdict]));
  }
  if (!pairs.length) return undefined;
  const po = pairs.filter(([x, y]) => x === y).length / pairs.length;
  const pe = cats.reduce((s, c) => s + (pairs.filter(([x]) => x === c).length / pairs.length) * (pairs.filter(([, y]) => y === c).length / pairs.length), 0);
  // coverage of the same answer by both judges
  return { facts: pairs.length, agreement: po, kappa: (po - pe) / (1 - pe) };
}
const judgeAgreement = judges.length > 1 ? agreement(judges[0], judges[1]) : undefined;

await writeFile(
  join(suite, resultsDir, 'summary.json'),
  JSON.stringify({ project, commit, model, judges, judgeAgreement, overall, heldOut, byQuestion }, null, 2) + '\n',
);

// ── Markdown ─────────────────────────────────────────────────────────
const pct = (v) => (Number.isFinite(v) ? `${Math.round(v * 100)}%` : 'n/a');
const fmt = {
  seconds: (v) => `${v.toFixed(1)} s`,
  turns: (v) => v.toFixed(1),
  inputTokens: (v) => `${Math.round(v / 1000).toLocaleString('en-US')}k`,
  outputTokens: (v) => Math.round(v).toLocaleString('en-US'),
  cost: (v) => `$${v.toFixed(3)}`,
  quality: pct,
  coverage: pct,
  hallucination: (v) => (Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : 'n/a'),
  outOfTurns: pct,
  usedTool: pct,
};
/** ` (-25%)` relative to the reference, marked when it is an improvement. */
const change = (base, value, lowerIsBetter) => {
  if (!Number.isFinite(base) || !Number.isFinite(value) || base === 0) return '';
  const p = ((value - base) / base) * 100;
  if (Math.abs(p) < 0.5) return ' (=)';
  const good = lowerIsBetter ? p < 0 : p > 0;
  return ` (${p > 0 ? '+' : ''}${p.toFixed(0)}%${good ? ' ✅' : ''})`;
};
const ROWS = [
  ['Answer coverage (LLM judge)', 'coverage', false, true],
  ['Answer quality (gold facts named)', 'quality', false, true],
  ['Hallucinated citations', 'hallucination', true, false],
  ['Ran out of turns', 'outOfTurns', true, false],
  ['Used its tool', 'usedTool', false, false],
  ['Time to answer', 'seconds', true, true],
  ['Tool turns', 'turns', true, true],
  ['Input tokens (incl. cache)', 'inputTokens', true, true],
  ['Output tokens', 'outputTokens', true, true],
  ['Cost', 'cost', true, true],
].filter(([, key]) => MODES.some((m) => Number.isFinite(overall[m][key])));

function table(ov, ids) {
  const ref = ov.baseline;
  const cell = (mode, key, lower, compare) => {
    let s = fmt[key](ov[mode][key]);
    if ((key === 'coverage' || key === 'quality') && ids) {
      const [lo, hi] = bootstrap(perQuestion(mode, key, ids));
      if (Number.isFinite(lo)) s += ` [${pct(lo)}–${pct(hi)}]`;
    }
    return s + (compare && mode !== 'baseline' && ref ? change(ref[key], ov[mode][key], lower) : '');
  };
  return [
    `| | ${MODES.map((m) => LABEL[m]).join(' | ')} |`,
    `|---|${MODES.map(() => '---').join('|')}|`,
    ...ROWS.map(([label, key, lower, compare]) => `| ${label} | ${MODES.map((m) => cell(m, key, lower, compare)).join(' | ')} |`),
  ];
}

/** Paired comparison of two modes on the same questions. */
function paired(a, b, key, ids) {
  const xa = perQuestion(a, key, ids);
  const xb = perQuestion(b, key, ids);
  const diffs = xa.map((v, i) => v - xb[i]).filter(Number.isFinite);
  if (diffs.length < 2) return undefined;
  const mean = avg(diffs);
  const [lo, hi] = bootstrap(diffs);
  return { mean, lo, hi, p: pBetter(diffs), wins: diffs.filter((d) => d > 0).length, losses: diffs.filter((d) => d < 0).length, n: diffs.length };
}
const pts = (v) => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)} pts`;
function comparisons(ids) {
  const lines = [];
  const contenders = config.compare ?? [];
  for (const [a, b] of contenders) {
    if (!MODES.includes(a) || !MODES.includes(b)) continue;
    for (const key of ['coverage', 'quality']) {
      const c = paired(a, b, key, ids);
      if (!c) continue;
      lines.push(
        `| ${LABEL[a]} vs ${LABEL[b]} | ${key === 'coverage' ? 'LLM judge coverage' : 'gold facts named'} | ${pts(c.mean)} [${pts(c.lo)} to ${pts(c.hi)}] | ${c.wins} / ${c.losses} / ${c.n - c.wins - c.losses} | ${c.p < 0.001 ? '<0.001' : c.p.toFixed(3)} |`,
      );
    }
  }
  return lines.length
    ? ['| Comparison | Metric | Difference [95% CI] | Questions won / lost / tied | p (one-sided) |', '|---|---|---|---|---|', ...lines, '']
    : [];
}

/** "Brain + guidance" of earlier releases (results/history/<version>/summary.json) next to this one. */
async function history() {
  const dir = join(suite, resultsDir, 'history');
  const versions = await readdir(dir).catch(() => []);
  const past = [];
  for (const v of versions.sort()) {
    const s = JSON.parse(await readFile(join(dir, v, 'summary.json'), 'utf8').catch(() => 'null'));
    if (s?.overall?.guided) past.push([v, s.overall.guided]);
  }
  if (!past.length || !overall.guided) return [];
  const now = overall.guided;
  const rows = ROWS.filter(([, key]) => past.every(([, s]) => Number.isFinite(s[key])));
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

const kinds = [...new Set(questions.filter((q) => answeredIds.has(q.id)).map((q) => q.kind))];
const kindTable = () => [
  `| Kind | ${MODES.map((m) => LABEL[m]).join(' | ')} |`,
  `|---|${MODES.map(() => '---').join('|')}|`,
  ...kinds.map((k) => {
    const ids = questions.filter((q) => q.kind === k && answeredIds.has(q.id)).map((q) => q.id);
    const key = primaryJudge ? 'coverage' : 'quality';
    return `| ${k} (${ids.length}) | ${MODES.map((m) => pct(avg(perQuestion(m, key, ids)))).join(' | ')} |`;
  }),
];

const tick = '`';
const answered = answeredIds.size;
const onlyHeldOut = heldOut && splitIds('held-out').filter((id) => answeredIds.has(id)).length === answered;
const repeats = Math.max(...MODES.map((m) => overall[m].runs)) / Math.max(answered, 1);
const lines = [
  `# Benchmark: ${project}`,
  '',
  `Claude Code (${tick}${model}${tick}) answering ${answered} of ${questions.length} questions about [${project}](https://github.com/${project}) at ${tick}${commit.slice(0, 7)}${tick}, ${Number.isInteger(repeats) ? repeats : repeats.toFixed(1)} run(s) per question and mode.`,
  '',
  ...(config.modeDescriptions ? MODES.map((m) => `- **${LABEL[m]}**: ${config.modeDescriptions[m]}`) : [
    '- **Without brain**: the assistant explores the code with Read, Grep, Glob, ls and find.',
    '- **Brain available**: the same, plus the Neuroplex MCP server, with no instruction to use it.',
    `- **Brain + guidance**: the same, plus one sentence telling the assistant to use the brain first (what ${tick}neuroplex connect${tick} writes into the project's CLAUDE.md).`,
  ].filter((_, i) => MODES.includes(['baseline', 'brain', 'guided'][i]))),
  '',
  ...(heldOut
    ? [
        `## Held-out questions (${splitIds('held-out').length})`,
        '',
        'The result that decides the comparison: these questions were never looked at while improving Neuroplex. Coverage cells show the 95% bootstrap interval over questions.',
        '',
        ...table(heldOut, splitIds('held-out')),
        '',
        ...comparisons(splitIds('held-out')),
        ...(onlyHeldOut ? [] : [`## All questions (${answered})`, '']),
      ]
    : []),
  ...(onlyHeldOut ? [] : [...table(overall, allIds), '', ...comparisons(allIds)]),
  ...(await history()),
  ...(kinds.length > 1 ? [`## By kind of question (${primaryJudge ? 'LLM judge coverage' : 'gold facts named'})`, '', ...kindTable(), ''] : []),
  '## Per question',
  '',
  `Each cell lists ${MODES.map((m) => LABEL[m].toLowerCase()).join(' / ')}.`,
  '',
  `| Question | Kind${hasSplits ? ' | Set' : ''} | Time | Input tokens | ${primaryJudge ? 'Coverage' : 'Quality'} |`,
  `|---|---${hasSplits ? '|---' : ''}|---|---|---|`,
  ...byQuestion.map(
    (q) =>
      `| ${q.question} | ${q.kind}${hasSplits ? ` | ${q.split}` : ''} | ${MODES.map((m) => fmt.seconds(q[m].seconds)).join(' / ')} | ${MODES.map((m) => fmt.inputTokens(q[m].inputTokens)).join(' / ')} | ${MODES.map((m) => pct(primaryJudge ? q[m].coverage : q[m].quality)).join(' / ')} |`,
  ),
  '',
  '## How it was measured',
  '',
  ...(config.method ?? [
    `- Every mode runs ${tick}claude -p${tick} in the project folder with no user settings, no other MCP servers (${tick}--strict-mcp-config${tick}), the same read-only tools and the same system prompt (plus the one-sentence guidance in the guided mode).`,
    "- **Time** is Claude Code's reported duration. **Tokens** count all input (including cache reads and writes) and output. **Cost** is Claude Code's reported API-equivalent cost.",
    '- **Answer quality** is the share of gold facts (files, functions and endpoints checked by hand in the code) that the answer mentions; see [questions.json](questions.json).',
    "- Building the brain is a one-time cost and is not included above; see the [example's README](../../examples/full-stack-fastapi-template-brain/README.md).",
    `- Reproduce with ${tick}node benchmarks/run.mjs${tick} and ${tick}node benchmarks/report.mjs${tick} (see [benchmarks/README.md](../README.md)). Raw runs are in [results/raw](results/raw).`,
  ]),
  ...(judgeAgreement
    ? [`- **Judge agreement**: ${judges[0]} and ${judges[1]} agree on ${pct(judgeAgreement.agreement)} of ${judgeAgreement.facts} fact verdicts (Cohen's κ = ${judgeAgreement.kappa.toFixed(2)}). Coverage above uses ${judges[0]}.`]
    : []),
  '',
];
const outFile = join(suite, resultsDir === 'results' ? 'RESULTS.md' : `RESULTS-${resultsDir}.md`);
await writeFile(outFile, lines.join('\n'));
console.log(lines.slice(0, 40).join('\n'));
