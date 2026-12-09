#!/usr/bin/env node
/**
 * Offline check of `neuroplex ask`: what one call shows for each benchmark question, with no model.
 *
 *   node benchmarks/ask-check.mjs --suite <dir with questions.json> --project <checkout>
 *     --brain <brain> [--brain <another brain> ...] [--cli <local cli>] [--save <dir>]
 *
 * For each question and brain it reports:
 * - gold: gold facts named in the output (same string match as the report's "gold facts named");
 * - code: code snippets shown (`CODE` blocks);
 * - cut: whether the output hit the size budget and was truncated;
 * - size: characters.
 *
 * It costs nothing, so it is the loop for changing `ask`. It is not a benchmark result: the
 * agent still decides what to read. Questions used here become development questions.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const opt = (k) => argv.flatMap((v, i) => (v === `--${k}` ? [argv[i + 1]] : []));
const [suite] = opt('suite');
const [project] = opt('project');
const brains = opt('brain');
if (!suite || !project || !brains.length) throw new Error('--suite, --project and --brain are required');
const [cliPath] = opt('cli');
const cli = cliPath ? [process.execPath, resolve(cliPath)] : ['npx', '-y', 'neuroplex@latest'];
const [save] = opt('save');
if (save) mkdirSync(save, { recursive: true });

const { questions } = JSON.parse(readFileSync(join(suite, 'questions.json'), 'utf8'));
const totals = brains.map(() => ({ gold: 0, facts: 0, code: 0, cut: 0, size: 0 }));

for (const q of questions) {
  const cells = brains.map((brain, b) => {
    const out = execFileSync(cli[0], [...cli.slice(1), 'ask', q.question, '--brain', resolve(brain)], {
      cwd: project,
      encoding: 'utf8',
      maxBuffer: 1e8,
      shell: cli[0] === 'npx',
    });
    if (save) writeFileSync(join(save, `${q.id}.${b}.txt`), out);
    const text = out.toLowerCase();
    const gold = q.gold.filter((alts) => alts.some((a) => text.includes(a.toLowerCase()))).length;
    const code = (out.match(/^CODE /gm) ?? []).length;
    const cut = out.includes('(truncated; use explain/source') ? 1 : 0;
    Object.entries({ gold, facts: q.gold.length, code, cut, size: out.length }).forEach(([k, v]) => (totals[b][k] += v));
    return `gold ${gold}/${q.gold.length} code ${code}${cut ? ' CUT' : ''} ${out.length}ch`;
  });
  console.log(`${q.id.padEnd(32)} ${cells.join('  |  ')}`);
}
console.log();
brains.forEach((brain, b) => {
  const t = totals[b];
  console.log(`${brain}: gold ${t.gold}/${t.facts}, code snippets ${t.code}, cut ${t.cut}/${questions.length}, mean ${Math.round(t.size / questions.length)} ch`);
});
