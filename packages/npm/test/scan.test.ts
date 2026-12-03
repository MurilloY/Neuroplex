import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildBrain } from '../src/brain/build.js';
import { brainStatus } from '../src/brain/status.js';
import { createConfig, loadConfig, writeConfig } from '../src/config/config.js';
import { fileId, symbolId } from '../src/graph/ids.js';
import { readGraph, writeGraph } from '../src/graph/jsonl.js';
import { allowedLanguages, detectLanguage, discoverFiles } from '../src/scan/discover.js';
import { scanProject } from '../src/scan/scan.js';
import { Brain } from '../src/query/brain.js';
import { askText } from '../src/query/compact.js';

let root: string;
let project: string;
let brain: string;

async function put(files: Record<string, string>): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(project, path)), { recursive: true });
    await writeFile(join(project, path), content);
  }
}

beforeEach(async () => {
  // A plain folder (not a git repo): exercises the filesystem walker.
  root = await mkdtemp(join(tmpdir(), 'neuroplex-scan-'));
  project = join(root, 'demo');
  brain = join(root, 'demo-brain');
  await put({
    '.gitignore': 'build/\n*.generated.ts\n',
    'src/index.ts': `import { greet } from './greet.js';\nexport function main() { greet('x'); }\n`,
    'src/greet.ts': `export function greet(name: string) { return 'hi ' + name; }\n`,
    'src/types.d.ts': 'declare const x: number;\n',
    'src/skip.generated.ts': 'export const a = 1;\n',
    'build/out.js': 'module.exports = {};\n',
    'node_modules/dep/index.js': 'module.exports = {};\n',
    'tools/report.py': 'import json\n\ndef run():\n    return json.dumps({})\n',
    'README.md': '# demo\n',
  });
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('discoverFiles', () => {
  it('detects languages by extension', () => {
    expect(detectLanguage('a/b.tsx')).toBe('tsx');
    expect(detectLanguage('a/b.MJS')).toBe('javascript');
    expect(detectLanguage('a/b.pyi')).toBe('python');
    expect(detectLanguage('README.md')).toBe('markdown');
    expect(detectLanguage('LICENSE')).toBeUndefined();
  });

  it('honors .gitignore and built-in excludes outside git, and includes markdown docs', async () => {
    const files = await discoverFiles(project, createConfig({ source: { name: 'demo' } }).scan);
    expect(files.map((f) => f.path)).toEqual(['README.md', 'src/greet.ts', 'src/index.ts', 'tools/report.py']);
    expect(files[0]!.language).toBe('markdown');
  });

  it('applies include, exclude and language filters', async () => {
    const scan = createConfig({
      source: { name: 'demo' },
      scan: { include: ['src/**', 'tools/**'], exclude: ['src/greet.ts'], languages: ['python'] },
    }).scan;
    expect((await discoverFiles(project, scan)).map((f) => f.path)).toEqual(['tools/report.py']);
  });

  it('rejects unknown languages', () => {
    expect(() => allowedLanguages(['cobol'])).toThrow(/Unsupported language "cobol"/);
  });
});

describe('scanProject → buildBrain → brainStatus', () => {
  it('links Python config tables to the functions their dotted strings name', async () => {
    await put({
      'app/__init__.py': '',
      'app/hooks.py': [
        'app_name = "app"',
        'scheduler_events = {"daily": ["app.jobs.cleanup.run_daily", "app.jobs.missing.nope"]}',
        'doc_events = {"Invoice": {"on_submit": "app.jobs.cleanup.after_submit"}}',
        'app_include_js = ["app.bundle.js"]',
        'external = ["frappe.utils.now"]',
        '',
      ].join('\n'),
      'app/jobs/__init__.py': '',
      'app/jobs/cleanup.py': ['def run_daily():', '    pass', '', 'def after_submit(doc, method):', '    pass', ''].join('\n'),
    });
    await scanProject({ projectDir: project, brainDir: brain });
    const graph = await readGraph(brain);
    const hooks = (name: string) => symbolId('app/hooks.py', name);
    expect(graph.hasNode(hooks('scheduler_events'))).toBe(true);
    expect(graph.hasNode(hooks('app_name'))).toBe(false); // a plain string is not a table
    expect(graph.hasEdge(hooks('scheduler_events'), 'calls', symbolId('app/jobs/cleanup.py', 'run_daily'))).toBe(true);
    expect(graph.hasEdge(hooks('doc_events'), 'calls', symbolId('app/jobs/cleanup.py', 'after_submit'))).toBe(true);
    // file names and outside code are text, not dependencies
    expect(graph.hasNode('package:app')).toBe(false);
    expect(graph.hasNode('package:frappe')).toBe(false);
  });

  it('links browser code to the Python functions it calls by dotted name', async () => {
    await put({
      'app/__init__.py': '',
      'app/setup/__init__.py': '',
      'app/setup/utils.py': ['def get_exchange_rate(a, b):', '    return 1', ''].join('\n'),
      'app/public/form.js': [
        'frappe.ui.form.on("Invoice", {',
        '  currency(frm) {',
        '    frappe.call({ method: "app.setup.utils.get_exchange_rate", args: {} });',
        '  },',
        '});',
        'function refresh() { return frappe.xcall("app.setup.utils.get_exchange_rate"); }',
        'const label = "not.a.module.path";',
        '',
      ].join('\n'),
    });
    await scanProject({ projectDir: project, brainDir: brain });
    const graph = await readGraph(brain);
    const target = symbolId('app/setup/utils.py', 'get_exchange_rate');
    expect(graph.hasEdge(fileId('app/public/form.js'), 'calls', target)).toBe(true); // framework callback
    expect(graph.hasEdge(symbolId('app/public/form.js', 'refresh'), 'calls', target)).toBe(true);
    expect(graph.hasNode('package:not')).toBe(false);
    expect(graph.hasNode('package:app')).toBe(false);
  });

  it('ask walks callers up to entry points and keeps tests out of caller lists', async () => {
    await put({
      'app/__init__.py': '',
      'app/hooks.py': 'scheduler_events = {"daily": ["app.jobs.repost.repost_entries"]}\n',
      'app/jobs/__init__.py': '',
      'app/jobs/repost.py': ['def repost_entries():', '    repost_ledger()', '', 'def repost_ledger():', '    pass', ''].join('\n'),
      'app/tests/test_repost.py': ['from app.jobs.repost import repost_ledger', '', 'def test_repost_ledger():', '    repost_ledger()', ''].join('\n'),
    });
    await scanProject({ projectDir: project, brainDir: brain });
    const text = await askText(await Brain.load(brain), 'repost_ledger');
    expect(text).toContain('ENTRY POINTS');
    expect(text).toContain('scheduler_events (app/hooks.py) → repost_entries → repost_ledger');
    expect(text).toMatch(/called by: repost_entries \(\+1 test\)/);
  });

  it('creates a valid brain from scratch', async () => {
    const result = await scanProject({ projectDir: project, brainDir: brain });
    expect(result.files).toBe(4);
    expect(result.filesByLanguage).toEqual({ typescript: 2, python: 1, markdown: 1 });
    expect(result.failed).toEqual([]);

    const config = await loadConfig(brain);
    expect(config.source).toEqual({ name: 'demo', branch: 'main' }); // not a git repo: no commit, no remote
    expect(config.sync.autoSync).toBe(false);

    const graph = await readGraph(brain);
    expect(graph.hasEdge(symbolId('src/index.ts', 'main'), 'calls', symbolId('src/greet.ts', 'greet'))).toBe(true);
    expect(graph.hasEdge(fileId('tools/report.py'), 'imports', 'package:json')).toBe(true);

    const local = JSON.parse(await readFile(join(brain, '.neuroplex/local.json'), 'utf8'));
    expect(local.sourcePath).toBe(project);
  });

  it('rescans keep AI summaries and flag edited code as stale', async () => {
    await scanProject({ projectDir: project, brainDir: brain });
    const graph = await readGraph(brain);
    graph.updateNode(symbolId('src/greet.ts', 'greet'), { summary: 'Greets someone.' });
    await writeGraph(brain, graph);

    await put({ 'src/greet.ts': `export function greet(name: string) { return 'hello ' + name; }\n` });
    const result = await scanProject({ projectDir: project, brainDir: brain });
    expect(result.semantic).toEqual({ kept: 1, stale: 1 });
    expect((await readGraph(brain)).getNode(symbolId('src/greet.ts', 'greet'))).toMatchObject({
      summary: 'Greets someone.',
      stale: true,
    });
  });

  it('keeps an existing config (e.g. custom scan settings)', async () => {
    await writeConfig(brain, { version: 1, source: { name: 'custom' }, scan: { include: ['tools/**'] } });
    const result = await scanProject({ projectDir: project, brainDir: brain });
    expect(result.files).toBe(1);
    expect((await loadConfig(brain)).source.name).toBe('custom');
  });

  it('builds README, .gitignore and the overview, preserving text outside the markers', async () => {
    await scanProject({ projectDir: project, brainDir: brain });
    const first = await buildBrain({ brainDir: brain });
    expect(first.written).toEqual(['README.md', '.gitignore', '.mcp.json', 'notes/overview.md', 'vault/']);
    expect(first.vaultNotes).toBeGreaterThan(0);
    expect(await readFile(join(brain, 'vault/Home.md'), 'utf8')).toContain('demo');
    expect(JSON.parse(await readFile(join(brain, '.mcp.json'), 'utf8'))).toEqual({
      mcpServers: { neuroplex: { command: 'npx', args: ['-y', 'neuroplex', 'serve', '--brain', '.'] } },
    });
    expect(first.mcpCommand).toMatch(/^claude mcp add --scope user neuroplex-demo -- .+ serve --brain /);

    const overviewPath = join(brain, 'notes/overview.md');
    const overview = await readFile(overviewPath, 'utf8');
    expect(overview).toContain('| Files | 4 |');
    expect(overview).toContain('`greet` in `src/greet.ts`');
    await writeFile(overviewPath, `${overview}\n## Notes from the AI\n\nKeep me.\n`);

    const second = await buildBrain({ brainDir: brain });
    // README, .gitignore and .mcp.json already exist; the overview and the vault are regenerated.
    expect(second.written).toEqual(['notes/overview.md', 'vault/']);
    expect(await readFile(overviewPath, 'utf8')).toContain('Keep me.');
    expect(await readFile(join(brain, '.gitignore'), 'utf8')).toBe(
      "# Local Neuroplex state (machine-specific)\n.neuroplex/\n# Obsidian's per-user layout\nvault/.obsidian/workspace*.json\n",
    );
    expect((await buildBrain({ brainDir: brain, obsidian: false })).written).toEqual(['notes/overview.md']);
  });

  it('refuses to build a brain without a graph', async () => {
    await writeConfig(brain, { version: 1, source: { name: 'empty' } });
    await expect(buildBrain({ brainDir: brain })).rejects.toThrow(/Run `neuroplex scan` first/);
  });

  it('reports status', async () => {
    await scanProject({ projectDir: project, brainDir: brain });
    const status = await brainStatus(brain);
    expect(status.config.source.name).toBe('demo');
    expect(status.stats.nodes).toMatchObject({ file: 4, project: 1 });
    expect(status.stats.hotSymbols[0]?.node.id).toBe(symbolId('src/greet.ts', 'greet'));
    expect(status.source.path).toBe(project);
    expect(status.source.behind).toBeUndefined(); // not a git repo
  });
});
