import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { indexedVersion, loadConfig, versionLabel, type NeuroplexConfig } from '../config/config.js';
import type { Graph } from '../graph/graph.js';
import { readGraph } from '../graph/jsonl.js';
import { git } from '../scan/git.js';
import { claudeAddCommand, mcpJson } from '../mcp/config.js';
import { VERSION } from '../version.js';
import { LOCAL_DIR } from './local.js';
import { VAULT_DIR, writeObsidianVault } from './obsidian.js';
import { graphStats, type GraphStats, type Ranked } from './stats.js';

export interface BuildOptions {
  brainDir: string;
  /** Initialize the brain as a git repository (if needed) and commit the result. */
  git?: boolean;
  /** Generate the Obsidian vault in `vault/` (default true). */
  obsidian?: boolean;
}

export interface BuildResult {
  written: string[];
  /** Notes written to the Obsidian vault, when generated. */
  vaultNotes?: number;
  /** `claude mcp add …` command that plugs this brain into Claude Code on this machine. */
  mcpCommand: string;
  /** Commit created in the brain repository, if any. */
  commit?: string;
  /** Why committing was skipped or failed, if `git` was requested. */
  gitNote?: string;
}

export const OVERVIEW_PATH = 'notes/overview.md';
const START = '<!-- neuroplex:structure:start -->';
const END = '<!-- neuroplex:structure:end -->';

/**
 * Generates the brain repository files around the graph (docs/ARCHITECTURE.md §4.4):
 * README, .gitignore and the structural overview note. Content outside the
 * generated markers in the overview is preserved, so AI-written notes survive rebuilds.
 */
export async function buildBrain(options: BuildOptions): Promise<BuildResult> {
  const brainDir = resolve(options.brainDir);
  const config = await loadConfig(brainDir);
  const graph = await readGraph(brainDir);
  if (graph.nodeCount === 0) {
    throw new Error(`The brain at ${brainDir} has no graph yet. Run \`neuroplex scan\` first.`);
  }
  const stats = graphStats(graph);
  const written: string[] = [];

  if (await writeIfMissing(join(brainDir, 'README.md'), renderReadme(config))) written.push('README.md');
  if (await ensureGitignore(brainDir)) written.push('.gitignore');
  if (await writeIfMissing(join(brainDir, '.mcp.json'), mcpJson())) written.push('.mcp.json');

  await mkdir(join(brainDir, 'notes'), { recursive: true });
  const overviewPath = join(brainDir, OVERVIEW_PATH);
  const existing = await readFile(overviewPath, 'utf8').catch(() => undefined);
  await writeFile(overviewPath, renderOverview(existing, config, graph, stats), 'utf8');
  written.push(OVERVIEW_PATH);

  const result: BuildResult = { written, mcpCommand: claudeAddCommand(brainDir, config.source.name) };
  if (options.obsidian ?? true) {
    result.vaultNotes = (await writeObsidianVault(brainDir, graph, config)).notes;
    written.push(`${VAULT_DIR}/`);
  }
  if (options.git) Object.assign(result, await commitBrain(brainDir, config));
  return result;
}

async function writeIfMissing(path: string, content: string): Promise<boolean> {
  try {
    await writeFile(path, content, { encoding: 'utf8', flag: 'wx' });
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw err;
  }
}

async function ensureGitignore(brainDir: string): Promise<boolean> {
  const path = join(brainDir, '.gitignore');
  const current = await readFile(path, 'utf8').catch(() => '');
  const lines = current.split(/\r?\n/).map((l) => l.trim());
  const wanted: [entry: string, comment: string][] = [
    [`${LOCAL_DIR}/`, 'Local Neuroplex state (machine-specific)'],
    [`${VAULT_DIR}/.obsidian/workspace*.json`, "Obsidian's per-user layout"],
  ];
  const missing = wanted.filter(([entry]) => !lines.includes(entry));
  if (!missing.length) return false;
  let text = current && !current.endsWith('\n') ? `${current}\n` : current;
  for (const [entry, comment] of missing) text += `# ${comment}\n${entry}\n`;
  await writeFile(path, text, 'utf8');
  return true;
}

async function commitBrain(
  brainDir: string,
  config: NeuroplexConfig,
): Promise<Omit<BuildResult, 'written' | 'mcpCommand' | 'vaultNotes'>> {
  const isRepo = (await git(brainDir, 'rev-parse', '--is-inside-work-tree')) === 'true';
  const root = isRepo ? await git(brainDir, 'rev-parse', '--show-toplevel') : undefined;
  if (isRepo && root && resolve(root) !== brainDir) {
    return { gitNote: `the brain is inside another repository (${root}); not committing` };
  }
  if (!isRepo && (await git(brainDir, 'init', '-b', 'main')) === undefined) {
    return { gitNote: 'git init failed' };
  }
  await git(brainDir, 'add', '-A');
  if (!(await git(brainDir, 'status', '--porcelain'))) return { gitNote: 'nothing to commit' };
  const sha = versionLabel(config);
  const message = `neuroplex: update brain for ${config.source.name}@${sha}`;
  if ((await git(brainDir, 'commit', '-m', message)) === undefined) {
    return { gitNote: 'git commit failed (is user.name/user.email configured?)' };
  }
  const commit = await git(brainDir, 'rev-parse', 'HEAD');
  return commit ? { commit } : {};
}

// ── Rendering ──────────────────────────────────────────────────────────

function renderReadme(config: NeuroplexConfig): string {
  return `# ${config.source.name} brain

This repository is a **Neuroplex brain**: a knowledge graph of [${config.source.name}](${config.source.remote ?? '#'}) for AI assistants.

- \`graph/\`: nodes and edges (JSONL), regenerated by \`neuroplex scan\`
- \`notes/\`: human-readable notes; start with [notes/overview.md](notes/overview.md)
- \`neuroplex.json\`: brain configuration

Generated by [Neuroplex](https://github.com/MurilloY/Neuroplex). Refresh it with:

\`\`\`bash
npx neuroplex scan <path-to-${config.source.name}> --brain .
npx neuroplex build --brain .
\`\`\`
`;
}

function renderOverview(existing: string | undefined, config: NeuroplexConfig, graph: Graph, stats: GraphStats): string {
  const generated = `${START}\n${renderStructure(config, graph, stats)}\n${END}`;
  if (existing?.includes(START) && existing.includes(END)) {
    const before = existing.slice(0, existing.indexOf(START));
    const after = existing.slice(existing.indexOf(END) + END.length);
    return `${before}${generated}${after}`;
  }
  return `# ${config.source.name}\n\n${generated}\n`;
}

function renderStructure(config: NeuroplexConfig, graph: Graph, s: GraphStats): string {
  const project = graph.getNode('project');
  const lines: string[] = [
    (config.repos
      ? `> Generated by Neuroplex ${VERSION} from ${indexedVersion(config) ?? 'no repositories'}`
      : `> Generated by Neuroplex ${VERSION} from \`${config.source.branch}\`` +
        (config.source.indexedCommit ? ` at \`${config.source.indexedCommit.slice(0, 7)}\`` : '')) +
      '. Do not edit between the markers; it is rewritten on every build.',
    '',
  ];
  if (project?.summary) lines.push(project.summary, '');

  lines.push('## At a glance', '', '| | Count |', '|---|---|');
  const label: [keyof GraphStats['nodes'], string][] = [
    ['module', 'Modules'],
    ['file', 'Files'],
    ['symbol', 'Symbols'],
    ['package', 'External packages'],
    ['concept', 'Concepts'],
    ['flow', 'Flows'],
  ];
  for (const [type, name] of label) {
    if (s.nodes[type]) lines.push(`| ${name} | ${s.nodes[type]} |`);
  }
  lines.push(`| Relationships | ${s.totalEdges} |`);
  const langs = Object.entries(s.languages).sort((a, b) => b[1] - a[1]);
  if (langs.length) lines.push(`| Languages | ${langs.map(([l, n]) => `${l} (${n})`).join(', ')} |`);
  if (s.stale) lines.push(`| Stale nodes | ${s.stale} |`);

  const section = (title: string, ranked: Ranked[], unit: string, show: (n: Ranked['node']) => string) => {
    if (!ranked.length) return;
    lines.push('', `## ${title}`, '', `| | ${unit} |`, '|---|---|');
    for (const r of ranked) lines.push(`| ${show(r.node)} | ${r.count} |`);
  };
  section('Core modules', s.coreModules, 'Modules depending on it', (n) => `\`${n.path ?? n.name}\``);
  section('Most used symbols', s.hotSymbols, 'Callers', (n) => `\`${n.name}\` in \`${n.path}\``);
  section('External packages', s.topPackages, 'Files importing it', (n) => `\`${n.name}\``);

  const listSemantic = (title: string, type: 'concept' | 'flow') => {
    const nodes = [...graph.nodes()].filter((n) => n.type === type).sort((a, b) => (a.name < b.name ? -1 : 1));
    if (!nodes.length) return;
    lines.push('', `## ${title}`, '');
    for (const n of nodes) {
      const name = n.note ? `[${n.name}](${n.note.replace(/^notes\//, '')})` : n.name;
      lines.push(`- **${name}**${n.summary ? `: ${n.summary}` : ''}`);
    }
  };
  listSemantic('Concepts', 'concept');
  listSemantic('Flows', 'flow');

  const modules = [...graph.nodes()].filter((n) => n.type === 'module' && n.summary);
  if (modules.length) {
    lines.push('', '## Modules', '');
    for (const m of modules.sort((a, b) => (a.id < b.id ? -1 : 1))) {
      const name = m.note ? `[\`${m.path}\`](${m.note.replace(/^notes\//, '')})` : `\`${m.path}\``;
      lines.push(`- ${name}: ${m.summary}${m.stale ? ' *(may be outdated)*' : ''}`);
    }
  }
  return lines.join('\n');
}
