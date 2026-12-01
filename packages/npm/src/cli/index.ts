#!/usr/bin/env node
import { basename, dirname, join, resolve } from 'node:path';
import { Command } from 'commander';
import { buildBrain } from '../brain/build.js';
import { brainStatus } from '../brain/status.js';
import { serveStdio } from '../mcp/serve.js';
import { scanProject } from '../scan/scan.js';
import { VERSION } from '../version.js';

const program = new Command()
  .name('neuroplex')
  .description('A plug-and-play brain for your AI: turns a codebase into a knowledge graph.')
  .version(VERSION, '-v, --version');

/** Default brain location: a sibling folder named `<project>-brain`. */
const defaultBrain = (projectDir: string): string => {
  const abs = resolve(projectDir);
  return join(dirname(abs), `${basename(abs)}-brain`);
};

program
  .command('scan')
  .description('Parse a project and write its structural graph into a brain')
  .argument('[project]', 'path of the project to scan', '.')
  .option('-b, --brain <dir>', 'brain directory (default: ../<project>-brain)')
  .option('--json', 'print the result as JSON')
  .action(async (project: string, opts: { brain?: string; json?: boolean }) => {
    const brainDir = resolve(opts.brain ?? defaultBrain(project));
    const tty = process.stderr.isTTY && !opts.json;
    const result = await scanProject({
      projectDir: project,
      brainDir,
      ...(tty && {
        onProgress: (done: number, total: number) => {
          process.stderr.write(`\rScanning ${done}/${total} files…`);
          if (done === total) process.stderr.write('\n');
        },
      }),
    });

    const counts = Object.fromEntries(
      ['module', 'file', 'symbol', 'package'].map((t) => [
        t,
        [...result.graph.nodes()].filter((n) => n.type === t).length,
      ]),
    );
    if (opts.json) {
      const { graph, config: _config, ...rest } = result;
      console.log(JSON.stringify({ brainDir, ...rest, nodes: graph.nodeCount, edges: graph.edgeCount, counts }, null, 2));
      return;
    }
    const langs = Object.entries(result.filesByLanguage).map(([l, n]) => `${l} ${n}`).join(', ');
    console.log(`Scanned ${result.files} files (${langs || 'none'}) in ${(result.durationMs / 1000).toFixed(1)}s`);
    console.log(
      `Graph: ${result.graph.nodeCount} nodes (${counts.module} modules, ${counts.file} files, ` +
        `${counts.symbol} symbols, ${counts.package} packages), ${result.graph.edgeCount} edges`,
    );
    if (result.semantic.kept) {
      console.log(`Kept AI knowledge on ${result.semantic.kept} nodes (${result.semantic.stale} now stale)`);
    }
    for (const f of result.failed) console.warn(`  ! could not parse ${f.path}: ${f.error}`);
    if (result.dirty) console.warn('Note: the project has uncommitted changes; they are included in this scan.');
    console.log(`Brain: ${brainDir}`);
    console.log(`Next: neuroplex build --brain "${brainDir}" --git`);
  });

program
  .command('build')
  .description('Generate the brain repository files (README, notes) from its graph')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .option('--git', 'initialize the brain as a git repository and commit')
  .action(async (opts: { brain: string; git?: boolean }) => {
    const result = await buildBrain({ brainDir: opts.brain, git: opts.git ?? false });
    console.log(`Wrote ${result.written.join(', ')}`);
    if (result.commit) console.log(`Committed ${result.commit.slice(0, 7)}`);
    if (result.gitNote) console.log(`Git: ${result.gitNote}`);
    console.log('\nPlug this brain into Claude Code (all projects, this machine):');
    console.log(`  ${result.mcpCommand}`);
  });

program
  .command('serve')
  .description('Serve the brain to AI assistants over MCP (stdio)')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .action(async (opts: { brain: string }) => {
    await serveStdio(resolve(opts.brain));
  });

program
  .command('status')
  .description('Show what the brain contains and whether it is up to date')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .option('--json', 'print the result as JSON')
  .action(async (opts: { brain: string; json?: boolean }) => {
    const s = await brainStatus(opts.brain);
    if (opts.json) {
      console.log(JSON.stringify(s, (_k, v) => (v instanceof Object && 'node' in v ? { id: v.node.id, count: v.count } : v), 2));
      return;
    }
    const { config, stats, source } = s;
    console.log(`Brain:    ${s.brainDir}`);
    console.log(`Project:  ${config.source.name}${config.source.remote ? ` (${config.source.remote})` : ''}`);
    console.log(
      `Indexed:  ${config.source.branch}@${config.source.indexedCommit?.slice(0, 7) ?? '(not a git commit)'}` +
        (source.behind === undefined ? '' : source.behind === 0 ? ', up to date' : `, ${source.behind} commit(s) behind`),
    );
    const types = Object.entries(stats.nodes).map(([t, n]) => `${n} ${t}`).join(', ');
    console.log(`Graph:    ${stats.totalNodes} nodes (${types}), ${stats.totalEdges} edges`);
    console.log(`Semantic: ${stats.summarized} summarized, ${stats.stale} stale`);
    console.log(`Sync:     auto-sync ${config.sync.autoSync ? `on (every ${config.sync.intervalMinutes} min)` : 'off'}`);
  });

program.parseAsync().catch((err: unknown) => {
  console.error(`neuroplex: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
