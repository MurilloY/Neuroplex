#!/usr/bin/env node
import { basename, dirname, join, resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { Command, Option } from 'commander';
import { brainTasks, PHASES, writeResult, type Phase } from '../enrich/index.js';
import { buildBrain } from '../brain/build.js';
import { brainStatus } from '../brain/status.js';
import { readLocalState } from '../brain/local.js';
import { loadConfig } from '../config/config.js';
import { EDITABLE_KEYS, getConfigValue, setConfigValue } from '../config/edit.js';
import { syncOnce } from '../sync/sync.js';
import { connectMcp, installSkills, type Scope } from '../install/claude.js';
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
    console.log(`Next: add AI knowledge with \`neuroplex tasks --brain "${brainDir}"\` (or the /neuroplex skill),`);
    console.log(`      then \`neuroplex build --brain "${brainDir}" --git\``);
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
    console.log(`\nPlug this brain into Claude Code: neuroplex connect --brain "${resolve(opts.brain)}"`);
    console.log(`  (runs: ${result.mcpCommand})`);
  });

const scopeOption = () =>
  new Option('--scope <scope>', 'user = all your projects, project = this project only').choices(['user', 'project']).default('user');

program
  .command('init')
  .description('Set up Neuroplex for a project: install the skills and run the structural scan')
  .argument('[project]', 'path of the project', '.')
  .option('-b, --brain <dir>', 'brain directory (default: ../<project>-brain)')
  .addOption(scopeOption())
  .option('--no-skills', 'do not install the Claude Code skills')
  .action(async (project: string, opts: { brain?: string; scope: Scope; skills: boolean }) => {
    const brainDir = resolve(opts.brain ?? defaultBrain(project));
    if (opts.skills) {
      const installed = await installSkills(opts.scope, project);
      console.log(`Installed skills ${installed.skills.map((s) => `/${s}`).join(', ')} into ${installed.target}`);
    }
    const result = await scanProject({ projectDir: project, brainDir });
    console.log(`Scanned ${result.files} files: ${result.graph.nodeCount} nodes, ${result.graph.edgeCount} edges -> ${brainDir}`);
    console.log('\nNext steps:');
    console.log('  1. In Claude Code, run /neuroplex to add AI knowledge (summaries, concepts, flows),');
    console.log('     build the brain and connect it. Other assistants: follow skills/neuroplex/SKILL.md.');
    console.log(`  2. Or do it by hand: neuroplex tasks --brain "${brainDir}" ... then build and connect.`);
  });

program
  .command('install')
  .description('Install the Neuroplex skills (/neuroplex, /neuroplex-update) into Claude Code')
  .addOption(scopeOption())
  .option('-p, --project <dir>', 'project folder (for --scope project)', '.')
  .action(async (opts: { scope: Scope; project: string }) => {
    const installed = await installSkills(opts.scope, opts.project);
    console.log(`Installed ${installed.skills.map((s) => `/${s}`).join(', ')} into ${installed.target}`);
  });

program
  .command('connect')
  .description('Register the brain as an MCP server in Claude Code')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .addOption(scopeOption())
  .option('-p, --project <dir>', 'project whose .mcp.json gets the server (for --scope project)', '.')
  .option('--dry-run', 'only print what would be done')
  .action(async (opts: { brain: string; scope: Scope; project: string; dryRun?: boolean }) => {
    const config = await loadConfig(resolve(opts.brain));
    const result = await connectMcp({
      brainDir: opts.brain,
      projectName: config.source.name,
      scope: opts.scope,
      projectDir: opts.project,
      dryRun: opts.dryRun ?? false,
    });
    if (result.done) {
      console.log(`Connected MCP server "${result.name}" (${result.scope} scope): ${result.how}`);
      console.log('Start a new Claude Code session to use it.');
    } else {
      console.log(`Not connected (${result.note}). To connect, run:\n  ${result.how}`);
    }
  });

program
  .command('tasks')
  .description('List pending AI enrichment tasks (JSON)')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .option('-n, --limit <n>', 'maximum tasks to return', (v) => Number.parseInt(v, 10), 5)
  .addOption(new Option('--phase <phase>', 'force a phase').choices([...PHASES]))
  .option('--brief', 'only list task IDs, titles and targets counts')
  .action(async (opts: { brain: string; limit: number; phase?: Phase; brief?: boolean }) => {
    const list = await brainTasks(opts.brain, { limit: opts.limit, ...(opts.phase && { phase: opts.phase }) });
    if (opts.brief) {
      const pending = Object.entries(list.pending).map(([p, n]) => `${p} ${n}`).join(', ');
      console.log(`Phase: ${list.phase ?? 'done'} (pending: ${pending})`);
      for (const t of list.tasks) console.log(`- ${t.id}: ${t.title} (${t.targets.length} targets)`);
      return;
    }
    // Compact JSON: task context can be large, and indentation would double it.
    console.log(JSON.stringify(list));
  });

program
  .command('write')
  .description('Submit an AI enrichment result (JSON) for a task')
  .argument('[task-id]', 'the task this result answers')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .option('-f, --file <path>', 'read the result from a file instead of stdin')
  .action(async (taskId: string | undefined, opts: { brain: string; file?: string }) => {
    const raw = opts.file ? await readFile(opts.file, 'utf8') : await readStdin();
    const report = await writeResult(opts.brain, raw, taskId);
    console.log(JSON.stringify(report, null, 2));
  });

program
  .command('update')
  .description("Rescan the brain from this machine's checkout of the project and rebuild it")
  .option('-b, --brain <dir>', 'brain directory', '.')
  .option('--git', 'commit the brain afterwards')
  .action(async (opts: { brain: string; git?: boolean }) => {
    const brainDir = resolve(opts.brain);
    const { sourcePath } = await readLocalState(brainDir);
    if (!sourcePath) throw new Error('This brain does not know where the project is on this machine; run `neuroplex scan <project> --brain <brain>` once.');
    const scan = await scanProject({ projectDir: sourcePath, brainDir });
    const build = await buildBrain({ brainDir, git: opts.git ?? false });
    console.log(`Updated from ${sourcePath}: ${scan.graph.nodeCount} nodes, ${scan.semantic.stale} stale.`);
    if (build.commit) console.log(`Committed ${build.commit.slice(0, 7)}`);
    const pending = (await brainStatus(brainDir)).pendingTasks;
    const total = Object.values(pending).reduce((a, b) => a + b, 0);
    if (total) console.log(`${total} enrichment task(s) pending: run /neuroplex-update or \`neuroplex tasks\`.`);
  });

program
  .command('sync')
  .description('Sync the brain with the tracked branch of the remote repository once (what auto-sync does)')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .action(async (opts: { brain: string }) => {
    const result = await syncOnce(resolve(opts.brain), (m) => console.log(m));
    if (!result.changed) console.log(`Already up to date at ${result.to?.slice(0, 7)}.`);
    if (result.commit) console.log(`Committed ${result.commit.slice(0, 7)}${result.pushed ? ' and pushed' : ''}.`);
    if (result.note) console.log(`Note: ${result.note}`);
  });

const configCmd = program.command('config').description('Read or change the brain configuration (neuroplex.json)');
configCmd
  .command('get')
  .argument('[key]', 'e.g. sync.autoSync (omit to print everything)')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .action(async (key: string | undefined, opts: { brain: string }) => {
    console.log(JSON.stringify(await getConfigValue(opts.brain, key), null, 2));
  });
configCmd
  .command('set')
  .argument('<key>', `one of: ${EDITABLE_KEYS.join(', ')}`)
  .argument('<value>', 'JSON value (true, 5, ["src/**"]) or plain text')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .action(async (key: string, value: string, opts: { brain: string }) => {
    const config = await setConfigValue(opts.brain, key, value);
    console.log(`${key} = ${JSON.stringify(await getConfigValue(opts.brain, key))}`);
    if (key === 'sync.autoSync' && config.sync.autoSync) {
      console.log(`Auto-sync runs while \`neuroplex serve\` is running (every ${config.sync.intervalMinutes} min, branch ${config.source.branch}). Restart the MCP server to apply.`);
    }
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
        (source.behind === undefined ? '' : source.behind === 0 ? ', up to date' : `, ${source.behind} commit(s) behind`) +
        (source.dirty ? ' (source has uncommitted changes)' : ''),
    );
    const types = Object.entries(stats.nodes).map(([t, n]) => `${n} ${t}`).join(', ');
    console.log(`Graph:    ${stats.totalNodes} nodes (${types}), ${stats.totalEdges} edges`);
    console.log(`Semantic: ${stats.summarized} summarized, ${stats.stale} stale`);
    const pending = Object.entries(s.pendingTasks).filter(([, n]) => n > 0);
    console.log(
      `Tasks:    ${pending.length ? pending.map(([p, n]) => `${n} ${p}`).join(', ') + ' pending (run `neuroplex tasks`)' : 'enrichment complete'}`,
    );
    console.log(`Sync:     auto-sync ${config.sync.autoSync ? `on (every ${config.sync.intervalMinutes} min, branch ${config.source.branch})` : 'off'}`);
    if (s.sync.lastCheck) {
      console.log(
        `          last check ${s.sync.lastCheck}` +
          (s.sync.lastChange ? `, last update ${s.sync.lastChange}` : '') +
          (s.sync.lastError ? `, last error: ${s.sync.lastError}` : ''),
      );
    }
  });

async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) throw new Error('No input: pass --file <path> or pipe the result JSON into stdin.');
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

program.parseAsync().catch((err: unknown) => {
  console.error(`neuroplex: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
