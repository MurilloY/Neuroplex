#!/usr/bin/env node
import { basename, dirname, join, resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { Command, Option } from 'commander';
import { brainTasks, PHASES, writeResult, type Phase } from '../enrich/index.js';
import { buildBrain } from '../brain/build.js';
import { brainStatus } from '../brain/status.js';
import { readLocalState } from '../brain/local.js';
import {
  askQuery,
  explainQuery,
  impactQuery,
  neighborsQuery,
  overviewQuery,
  pathQuery,
  searchQuery,
  sourceQuery,
  type QueryOutput,
} from '../query/cli.js';
import { diffImpact } from '../diff/diff.js';
import { diffMarkdown, diffText } from '../diff/report.js';
import { loadConfig } from '../config/config.js';
import { EDITABLE_KEYS, getConfigValue, setConfigValue } from '../config/edit.js';
import { addRepo, isMultiRepo, removeRepo, scanRepos } from '../scan/repos.js';
import { syncOnce } from '../sync/sync.js';
import { connectMcp, connectRemoteMcp, installSkills, remoteMcpJson, writeGuidance, type Scope } from '../install/claude.js';
import { serverNameFor } from '../mcp/config.js';
import { slugify } from '../graph/ids.js';
import { packBrain } from '../cloud/pack.js';
import { CloudClient, cloudUrl, deleteCredentials, parseBrainRef, readCredentials, signedInClient, writeCredentials } from '../cloud/client.js';
import { hostname } from 'node:os';
import { DEFAULT_HOST, DEFAULT_PORT, HttpServeError, serveHttp } from '../mcp/http.js';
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
  .description('Parse a project (or every repository of a multi-repo brain) into the brain graph')
  .argument('[project]', 'path of the project to scan (default: current folder; omit for multi-repo brains)')
  .option('-b, --brain <dir>', 'brain directory (default: ../<project>-brain)')
  .option('--json', 'print the result as JSON')
  .action(async (projectArg: string | undefined, opts: { brain?: string; json?: boolean }) => {
    const project = projectArg ?? '.';
    const brainDir = resolve(opts.brain ?? defaultBrain(project));
    const tty = process.stderr.isTTY && !opts.json;
    const progress = tty
      ? {
          onProgress: (done: number, total: number, path: string) => {
            process.stderr.write(`\rScanning ${path.split('/')[0]}: ${done}/${total} files…`.padEnd(60));
            if (done === total) process.stderr.write('\n');
          },
        }
      : {};
    const multi = opts.brain !== undefined && projectArg === undefined && (await isMultiRepo(brainDir));
    const result = multi
      ? await scanRepos({ brainDir, ...progress })
      : await scanProject({ projectDir: project, brainDir, ...progress });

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
  .option('--no-obsidian', 'skip generating the Obsidian vault (vault/)')
  .action(async (opts: { brain: string; git?: boolean; obsidian: boolean }) => {
    const result = await buildBrain({ brainDir: opts.brain, git: opts.git ?? false, obsidian: opts.obsidian });
    console.log(`Wrote ${result.written.join(', ')}`);
    if (result.vaultNotes !== undefined) {
      console.log(`Obsidian: open "${join(resolve(opts.brain), 'vault')}" as a vault (${result.vaultNotes} linked notes).`);
    }
    if (result.commit) console.log(`Committed ${result.commit.slice(0, 7)}`);
    if (result.gitNote) console.log(`Git: ${result.gitNote}`);
    console.log(`\nPlug this brain into Claude Code: neuroplex connect --brain "${resolve(opts.brain)}"`);
    console.log(`  (runs: ${result.mcpCommand})`);
  });

// ── Querying the brain from the terminal (same data as the MCP tools) ──
const print = (out: QueryOutput, json?: boolean) => console.log(json ? JSON.stringify(out.json, null, 2) : out.text);
const brainOpt = (cmd: Command) => cmd.option('-b, --brain <dir>', 'brain directory', '.').option('--json', 'print JSON');

brainOpt(program.command('ask').description('Answer a question in one call: relevant code, relationships, flows and key code').argument('<question...>', 'question or keywords')).action(
  async (words: string[], opts: { brain: string; json?: boolean }) => print(await askQuery(opts.brain, words.join(' ')), opts.json),
);
brainOpt(program.command('overview').description('Project summary, core modules, concepts and flows')).action(
  async (opts: { brain: string; json?: boolean }) => print(await overviewQuery(opts.brain), opts.json),
);
brainOpt(program.command('search').description('Full-text search over the brain').argument('<query...>', 'words to look for'))
  .option('-n, --limit <n>', 'maximum results', (v) => Number.parseInt(v, 10), 10)
  .action(async (words: string[], opts: { brain: string; json?: boolean; limit: number }) =>
    print(await searchQuery(opts.brain, words.join(' '), opts.limit), opts.json),
  );
brainOpt(program.command('explain').description('Everything about a node: summary, what it uses and what uses it').argument('<ref>', 'ID, path or name')).action(
  async (r: string, opts: { brain: string; json?: boolean }) => print(await explainQuery(opts.brain, r), opts.json),
);
brainOpt(program.command('impact').description('What may break if this node changes').argument('<ref>', 'ID, path or name'))
  .option('-d, --depth <n>', 'levels to follow', (v) => Number.parseInt(v, 10), 3)
  .action(async (r: string, opts: { brain: string; json?: boolean; depth: number }) =>
    print(await impactQuery(opts.brain, r, opts.depth), opts.json),
  );
brainOpt(program.command('path').description('How one node reaches another').argument('<from>').argument('<to>')).action(
  async (from: string, to: string, opts: { brain: string; json?: boolean }) => print(await pathQuery(opts.brain, from, to), opts.json),
);
brainOpt(program.command('source').description('Print the code of a file or symbol, from the brain\'s copy of the repositories').argument('<ref>', 'ID, path or name'))
  .option('--start <n>', 'first line', (v) => Number.parseInt(v, 10))
  .option('--end <n>', 'last line', (v) => Number.parseInt(v, 10))
  .action(async (r: string, opts: { brain: string; json?: boolean; start?: number; end?: number }) =>
    print(await sourceQuery(opts.brain, r, opts.start, opts.end), opts.json),
  );
brainOpt(program.command('neighbors').description('Nodes connected to a node').argument('<ref>', 'ID, path or name'))
  .option('-d, --depth <n>', 'levels to follow', (v) => Number.parseInt(v, 10), 1)
  .action(async (r: string, opts: { brain: string; json?: boolean; depth: number }) =>
    print(await neighborsQuery(opts.brain, r, opts.depth), opts.json),
  );

program
  .command('diff')
  .description('What your changes can affect, compared with a branch or commit (needs no brain)')
  .argument('[base]', 'branch or commit to compare with (default: the default branch of origin)')
  .option('-p, --project <dir>', 'project folder', '.')
  .option('-d, --depth <n>', 'levels to follow', (v) => Number.parseInt(v, 10), 3)
  .option('--markdown', 'print Markdown, as the GitHub Action comments it')
  .option('--link-base <url>', 'with --markdown: link code to this address, e.g. https://github.com/owner/repo/blob/main')
  .option('--json', 'print JSON')
  .action(async (base: string | undefined, opts: { project: string; depth: number; markdown?: boolean; linkBase?: string; json?: boolean }) => {
    const report = await diffImpact({ projectDir: opts.project, base: base ?? 'origin/HEAD', depth: opts.depth });
    if (opts.json) console.log(JSON.stringify(report, null, 2));
    else console.log(opts.markdown ? diffMarkdown(report, { ...(opts.linkBase && { linkBase: opts.linkBase }) }) : diffText(report));
  });

// ── Multi-repo brains ───────────────────────────────────────────────
const repoCmd = program
  .command('repo')
  .description('Manage the repositories of a multi-repo brain (one brain for backend + frontend + …)');
repoCmd
  .command('add')
  .description('Add a repository (a local checkout) to the brain, creating the brain if needed')
  .argument('<path>', 'local checkout of the repository')
  .requiredOption('-b, --brain <dir>', 'brain directory')
  .option('-n, --name <name>', 'short name, also its top-level folder in the graph (default: folder name)')
  .option('--system <name>', 'name of the whole system, when creating the brain (default: brain folder name)')
  .action(async (path: string, opts: { brain: string; name?: string; system?: string }) => {
    const result = await addRepo(opts.brain, path, {
      ...(opts.name && { name: opts.name }),
      ...(opts.system && { systemName: opts.system }),
    });
    if (result.converted) {
      console.log(`Converted to a multi-repo brain: the existing project is now the repository "${result.converted}" (AI knowledge kept).`);
    }
    const r = result.repo;
    console.log(`Added "${r.name}"${r.remote ? ` (${r.remote}, branch ${r.branch})` : ' (no git remote: auto-sync will skip it)'}.`);
    console.log(`Repositories: ${result.config.repos!.map((x) => x.name).join(', ')}`);
    console.log(`Next: neuroplex scan --brain "${resolve(opts.brain)}"`);
  });
repoCmd
  .command('list')
  .description('List the repositories of the brain')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .action(async (opts: { brain: string }) => {
    const config = await loadConfig(resolve(opts.brain));
    const local = await readLocalState(resolve(opts.brain));
    if (!config.repos?.length) {
      console.log('Single-repo brain. Add repositories with `neuroplex repo add <path> --brain <brain>`.');
      return;
    }
    for (const r of config.repos) {
      console.log(
        `${r.name}  ${r.remote ?? '(no remote)'}  ${r.branch}@${r.indexedCommit?.slice(0, 7) ?? (r.remote ? 'not scanned' : 'local folder')}` +
          `  ${local.repoPaths?.[r.name] ?? '(no local checkout on this machine)'}`,
      );
    }
  });
repoCmd
  .command('remove')
  .description('Remove a repository from the brain (its nodes disappear on the next scan)')
  .argument('<name>')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .action(async (name: string, opts: { brain: string }) => {
    const config = await removeRepo(opts.brain, name);
    console.log(`Removed "${name}". Remaining: ${config.repos?.map((r) => r.name).join(', ') || 'none'}. Run \`neuroplex scan --brain\` to update the graph.`);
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
  .description('Register the brain as an MCP server in Claude Code (a local brain, or a Neuroplex Cloud brain with --cloud)')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .option('--cloud <owner/name>', 'connect a brain hosted on Neuroplex Cloud instead (yours or one shared with you)')
  .option('--print', 'with --cloud: print the MCP config (JSON, key included) for other clients instead of registering it')
  .addOption(scopeOption())
  .option('-p, --project <dir>', 'project whose .mcp.json gets the server (for --scope project)', '.')
  .option('--dry-run', 'only print what would be done')
  .option('--no-guidance', "don't add the \"use the brain first\" note to the project's CLAUDE.md")
  .action(
    async (opts: { brain: string; cloud?: string; print?: boolean; scope: Scope; project: string; dryRun?: boolean; guidance: boolean }) => {
      if (opts.cloud) {
        await connectCloud(opts.cloud, { print: opts.print ?? false, dryRun: opts.dryRun ?? false });
        return;
      }
      const brainDir = resolve(opts.brain);
      const config = await loadConfig(brainDir);
      const result = await connectMcp({
        brainDir: opts.brain,
        projectName: config.source.name,
        scope: opts.scope,
        projectDir: opts.project,
        dryRun: opts.dryRun ?? false,
      });
      if (result.done) {
        console.log(`Connected MCP server "${result.name}" (${result.scope} scope): ${result.how}`);
      } else {
        console.log(`Not connected (${result.note}). To connect, run:\n  ${result.how}`);
      }
      // Tell assistants to use the brain: the projects this brain knows on this machine get a CLAUDE.md note.
      if (opts.guidance && !opts.dryRun) {
        const local = await readLocalState(brainDir);
        const projects = [...new Set([...(local.sourcePath ? [local.sourcePath] : []), ...Object.values(local.repoPaths ?? {})])];
        for (const project of projects) console.log(`Guidance: ${await writeGuidance(project, result.name)}`);
        if (!projects.length) console.log('Guidance: no local project known for this brain; run `neuroplex scan` first to get a CLAUDE.md note.');
      }
      if (result.done) console.log('Start a new Claude Code session to use it.');
    },
  );

/** `connect --cloud`: creates this person's key for the brain and registers it (or prints the config). */
async function connectCloud(ref: string, opts: { print: boolean; dryRun: boolean }): Promise<void> {
  const saved = await readCredentials();
  const { owner, name } = parseBrainRef(ref, saved?.login);
  const serverName = serverNameFor(name);
  if (opts.dryRun) {
    console.log(`Would create your key for ${owner}/${name} on ${cloudUrl(saved)} and register the MCP server "${serverName}".`);
    return;
  }
  const client = await signedInClient();
  const key = await client.createKey(owner, name, `${hostname()} (neuroplex connect)`);
  const remote = { name: serverName, url: key.mcpUrl, key: key.key };
  if (opts.print) {
    console.log(remoteMcpJson(remote));
    console.error('This config holds your personal key: keep it out of git. Revoke it any time on neuroplex.dev.');
    return;
  }
  const result = await connectRemoteMcp(remote);
  if (result.done) {
    console.log(`Connected ${owner}/${name} as MCP server "${result.name}" (user scope), with your own key.`);
    console.log('Start a new Claude Code session to use it. Other clients: `neuroplex connect --cloud ' + `${owner}/${name}` + ' --print`.');
  } else {
    console.log(`Not connected (${result.note}). To connect, run (it contains your key):\n  ${result.how}`);
  }
}

// ── Neuroplex Cloud ─────────────────────────────────────────────────
program
  .command('login')
  .description('Sign in to Neuroplex Cloud (opens a browser page where you confirm a code)')
  .option('--url <url>', 'Neuroplex Cloud URL (default: $NEUROPLEX_CLOUD_URL or https://api.neuroplex.dev)')
  .action(async (opts: { url?: string }) => {
    const url = (opts.url ?? cloudUrl()).replace(/\/+$/, '');
    const anonymous = new CloudClient(url);
    const code = await anonymous.startDeviceLogin();
    console.log(`To sign in, open ${code.verification_uri_complete ?? code.verification_uri}`);
    console.log(`and confirm the code: ${code.user_code}`);
    console.log('Waiting for you to confirm…');
    const { token, login } = await anonymous.waitForDeviceLogin(code);
    const file = await writeCredentials({ url, token, login });
    console.log(`Signed in as ${login}. Token saved in ${file}.`);
  });

program
  .command('logout')
  .description('Sign out of Neuroplex Cloud on this machine (deletes the saved token)')
  .action(async () => {
    console.log((await deleteCredentials()) ? 'Signed out.' : 'You were not signed in.');
  });

program
  .command('push')
  .description('Upload the brain to Neuroplex Cloud so your team can connect to it (graph and notes; code only with --with-source)')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .option('-n, --name <name>', 'name of the brain on Neuroplex Cloud (default: the project name)')
  .option('--with-source', "also upload the code of the brain's files, so `source` and `ask` can show it")
  .option('--dry-run', 'pack the brain and report what would be uploaded, without uploading')
  .action(async (opts: { brain: string; name?: string; withSource?: boolean; dryRun?: boolean }) => {
    const packed = await packBrain(opts.brain, { withSource: opts.withSource ?? false });
    const name = opts.name ?? slugify(packed.brain.config.source.name);
    const kb = (n: number) => `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
    console.log(
      `Packed ${packed.brain.graph.nodeCount} nodes, ${packed.brain.graph.edgeCount} edges, ${packed.notes} notes` +
        (opts.withSource ? `, code of ${packed.sourceFiles} files` : ' (no code: add --with-source to include it)') +
        `: ${kb(packed.gzip.length)} compressed (${kb(packed.rawBytes)}).`,
    );
    if (packed.skipped.length) {
      console.log(`Left out ${packed.skipped.length} file(s):`);
      for (const s of packed.skipped.slice(0, 10)) console.log(`  ${s.path} (${s.reason})`);
      if (packed.skipped.length > 10) console.log(`  … and ${packed.skipped.length - 10} more`);
    }
    if (opts.withSource && packed.sourceFiles === 0 && packed.skipped.length) {
      throw new Error(
        'None of the code was found on this machine, so nothing would be shown. Push from the machine where you ran `neuroplex scan`, or without --with-source.',
      );
    }
    if (opts.dryRun) {
      console.log(`Dry run: nothing uploaded. It would be pushed as "${name}".`);
      return;
    }
    const client = await signedInClient();
    const pushed = await client.pushBrain(name, packed.gzip);
    console.log(`${pushed.created ? 'Created' : 'Updated'} ${pushed.owner}/${pushed.name} on Neuroplex Cloud.`);
    console.log(`Manage who can use it: ${pushed.url}`);
    console.log(`Connect your AI:       neuroplex connect --cloud ${pushed.owner}/${pushed.name}`);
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
    const { sourcePath, repoPaths } = await readLocalState(brainDir);
    let scan;
    let from: string;
    if (await isMultiRepo(brainDir)) {
      scan = await scanRepos({ brainDir });
      from = Object.keys(repoPaths ?? {}).join(', ');
    } else {
      if (!sourcePath) throw new Error('This brain does not know where the project is on this machine; run `neuroplex scan <project> --brain <brain>` once.');
      scan = await scanProject({ projectDir: sourcePath, brainDir });
      from = sourcePath;
    }
    const build = await buildBrain({ brainDir, git: opts.git ?? false });
    console.log(`Updated from ${from}: ${scan.graph.nodeCount} nodes, ${scan.semantic.stale} stale.`);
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
  .description('Serve the brain over MCP: stdio for one assistant, or --http to share it with a team')
  .option('-b, --brain <dir>', 'brain directory', '.')
  .option('--http', 'serve over HTTP (Streamable HTTP) at /mcp instead of stdio')
  .option('--host <host>', 'HTTP host to bind (use 0.0.0.0 to accept other machines)', DEFAULT_HOST)
  .option('--port <port>', 'HTTP port', (v) => Number.parseInt(v, 10), DEFAULT_PORT)
  .option('--token <token>', 'Bearer token clients must send (default: $NEUROPLEX_TOKEN)')
  .option('--enrich', 'also offer the enrichment tools (pending_tasks, submit_task) over stdio')
  .option('--allow-write', 'let HTTP clients do enrichment (pending_tasks, submit_task)')
  .action(
    async (opts: { brain: string; http?: boolean; host: string; port: number; token?: string; enrich?: boolean; allowWrite?: boolean }) => {
      const brainDir = resolve(opts.brain);
      if (!opts.http) {
        await serveStdio(brainDir, { enrich: opts.enrich ?? false });
        return;
      }
      // An empty NEUROPLEX_TOKEN means "no auth" on purpose (see docs/DEPLOY.md); unset means none given.
      const token = opts.token ?? process.env.NEUROPLEX_TOKEN;
      try {
        const server = await serveHttp({
          brainDir,
          host: opts.host,
          port: opts.port,
          allowWrite: opts.allowWrite ?? false,
          ...(token !== undefined && { token }),
        });
        const shutdown = () => void server.close().then(() => process.exit(0));
        process.once('SIGINT', shutdown);
        process.once('SIGTERM', shutdown);
        const url = server.url.replace(/^http:\/\/(0\.0\.0\.0|\[::\])/, 'http://<this-machine>');
        console.error(`neuroplex: connect with  claude mcp add --transport http <name> ${url} --header "Authorization: Bearer <token>"`);
      } catch (err) {
        if (err instanceof HttpServeError) throw new Error(`${err.message}\nTip: pass --token <secret> or set NEUROPLEX_TOKEN.`);
        throw err;
      }
    },
  );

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
    if (config.repos) {
      console.log(`System:   ${config.source.name} (${config.repos.length} repositories)`);
      for (const r of config.repos) {
        console.log(`  ${r.name.padEnd(12)} ${r.branch}@${r.indexedCommit?.slice(0, 7) ?? (r.remote ? 'not scanned' : 'local folder')}  ${r.remote ?? '(no remote)'}`);
      }
    } else {
      console.log(`Project:  ${config.source.name}${config.source.remote ? ` (${config.source.remote})` : ''}`);
      console.log(
        `Indexed:  ${config.source.branch}@${config.source.indexedCommit?.slice(0, 7) ?? '(not a git commit)'}` +
          (source.behind === undefined ? '' : source.behind === 0 ? ', up to date' : `, ${source.behind} commit(s) behind`) +
          (source.dirty ? ' (source has uncommitted changes)' : ''),
      );
    }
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
