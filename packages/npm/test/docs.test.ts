import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createConfig, indexedVersion } from '../src/config/config.js';
import { fileId, symbolId } from '../src/graph/ids.js';
import { readGraph } from '../src/graph/jsonl.js';
import { createServer } from '../src/mcp/server.js';
import { Brain } from '../src/query/brain.js';
import { readNodeSource, SourceError } from '../src/query/source.js';
import { clean, markdownDoc } from '../src/scan/docs.js';
import { extractSource } from '../src/scan/extract.js';
import { addRepo, scanRepos } from '../src/scan/repos.js';
import { scanProject } from '../src/scan/scan.js';

describe('documentation in the code', () => {
  it('reads C# XML doc comments, keeping <summary> and plain references', async () => {
    const r = await extractSource(
      [
        'public class TicketService {',
        '    /// <summary>',
        '    /// Closes a ticket and notifies the <see cref="Customer"/>.',
        '    /// </summary>',
        '    /// <param name="id">Ticket id.</param>',
        '    [HttpPost]',
        '    public void Close(int id) { }',
        '}',
      ].join('\n'),
      'csharp',
    );
    expect(r.symbols.find((s) => s.name === 'TicketService.Close')?.doc).toBe('Closes a ticket and notifies the Customer.');
  });

  it('reads JSDoc without the tag section, and // blocks', async () => {
    const r = await extractSource(
      [
        '/**',
        ' * Loads a ticket by id, using the {@link cache} first.',
        ' * @param id the ticket id',
        ' */',
        'export function load(id: number) { return id; }',
        '',
        '// Formats a date for the list view.',
        'export const fmt = (d: Date) => d.toISOString();',
        '',
        'export function bare() { return 1; }',
      ].join('\n'),
      'typescript',
    );
    const doc = (n: string) => r.symbols.find((s) => s.name === n)?.doc;
    expect(doc('load')).toBe('Loads a ticket by id, using the cache first.');
    expect(doc('fmt')).toBe('Formats a date for the list view.');
    expect(doc('bare')).toBeUndefined();
  });

  it('reads Python docstrings and comments, and a module docstring', async () => {
    const r = await extractSource(
      [
        '"""Billing helpers for invoices."""',
        '',
        '# Default currency used everywhere.',
        'CURRENCY = "BRL"',
        '',
        'def total(items,',
        '          tax):',
        '    """Sum the items and apply the tax.',
        '',
        '    More details here.',
        '    """',
        '    return 0',
      ].join('\n'),
      'python',
    );
    expect(r.fileDoc).toBe('Billing helpers for invoices.');
    expect(r.symbols.find((s) => s.name === 'total')?.doc).toBe('Sum the items and apply the tax. More details here.');
    expect(r.symbols.find((s) => s.name === 'CURRENCY')?.doc).toBe('Default currency used everywhere.');
  });

  it('summarizes Markdown: title, intro and sections, skipping code blocks', () => {
    expect(
      markdownDoc(
        ['# Giga IA', '', 'An **assistant** in the ticket chat.', '', '```js', '# not a heading', '```', '## Flow', '## Access'].join('\n'),
      ),
    ).toBe('Giga IA — An assistant in the ticket chat. Sections: Flow; Access');
  });

  it('shortens long text at a sentence boundary', () => {
    const long = `${'First sentence is here. '.repeat(20)}`;
    const out = clean(long, 100)!;
    expect(out.length).toBeLessThanOrEqual(100);
    expect(out.endsWith('.')).toBe(true);
  });

  it('turns public C# constants into searchable symbols with their value', async () => {
    const r = await extractSource(
      [
        'public static class Permissoes {',
        '    /// <summary>Atendimento: chamados.</summary>',
        '    public const string Chamados = "atendimento.chamados";',
        '    public static readonly string Faq = "atendimento.faq";',
        '    public static readonly IReadOnlyList<string> Todas = new() { Chamados };',
        '    private const string Interna = "x";',
        '}',
      ].join('\n'),
      'csharp',
    );
    const vars = r.symbols.filter((s) => s.kind === 'variable').map((s) => [s.name, s.doc]);
    expect(vars).toEqual([
      ['Permissoes.Chamados', 'Atendimento: chamados. = "atendimento.chamados"'],
      ['Permissoes.Faq', '= "atendimento.faq"'],
    ]);
  });
});

describe('docs in the brain, freshness and source', () => {
  let root: string;
  let brain: string;
  let backend: string;

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'neuroplex-docs-'));
    backend = join(root, 'backend');
    const files: Record<string, string> = {
      'Services/TicketService.cs': [
        'public class TicketService {',
        '    /// <summary>Escalates overdue tickets to a supervisor.</summary>',
        '    public void Escalate() { }',
        '}',
      ].join('\n'),
      'docs/giga.md': '# Giga IA\n\nAI answers inside the ticket chat.\n\n## Permissions\n',
      '.env': 'SECRET=1\n',
    };
    for (const [p, c] of Object.entries(files)) {
      await mkdir(dirname(join(backend, p)), { recursive: true });
      await writeFile(join(backend, p), c);
    }
    brain = join(root, 'sys-brain');
    await addRepo(brain, backend, { name: 'backend', systemName: 'Sys' });
    await scanRepos({ brainDir: brain });
  });

  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('stores docs on nodes and finds them by meaning before any enrichment', async () => {
    const b = await Brain.load(brain);
    expect(b.graph.getNode(fileId('backend/docs/giga.md'))?.doc).toBe('Giga IA — AI answers inside the ticket chat. Sections: Permissions');
    expect(b.search.search('escalate overdue supervisor')[0]?.id).toBe(symbolId('backend/Services/TicketService.cs', 'TicketService.Escalate'));
    expect(b.search.search('giga answers chat')[0]?.id).toBe(fileId('backend/docs/giga.md'));
  });

  it('reports one commit per repository (or local) instead of null', () => {
    expect(indexedVersion(createConfig({ source: { name: 'x', indexedCommit: 'abc1234def' } }))).toBe('abc1234def');
    expect(indexedVersion({ ...createConfig({ source: { name: 'x' } }), repos: [{ name: 'api', branch: 'main', indexedCommit: 'abc1234def' }, { name: 'docs', branch: 'main' }] })).toBe('api@abc1234, docs@local');
  });

  it('reads source for symbols and files, confined to the repositories', async () => {
    const b = await Brain.load(brain);
    const sym = await readNodeSource(b, b.graph.getNode(symbolId('backend/Services/TicketService.cs', 'TicketService.Escalate'))!);
    expect(sym).toMatchObject({ from: 3, to: 3, origin: 'checkout', truncated: false });
    expect(sym.code).toContain('3      public void Escalate() { }');
    const file = await readNodeSource(b, b.graph.getNode(fileId('backend/Services/TicketService.cs'))!, { start: 1, end: 1 });
    expect(file.code).toBe('1  public class TicketService {');
    await expect(readNodeSource(b, b.graph.getNode('project')!)).rejects.toThrow(SourceError);
    await expect(
      readNodeSource(b, { id: 'file:backend/.env', type: 'file', name: '.env', path: 'backend/.env', stale: false }),
    ).rejects.toThrow(/secrets/);
    const fileNode = (path: string) => ({ id: `file:${path}`, type: 'file' as const, name: path, path, stale: false });
    await expect(readNodeSource(b, fileNode('backend/secrets.json'))).rejects.toThrow(/secrets/);
    await expect(readNodeSource(b, fileNode('backend/config/db-password.yaml'))).rejects.toThrow(/secrets/);
    // Code named after what it handles is not a secret (it fails only because it does not exist).
    await expect(readNodeSource(b, fileNode('backend/recover-password.tsx'))).rejects.not.toThrow(/secrets/);
    await expect(
      readNodeSource(b, { id: 'file:backend/../x.cs', type: 'file', name: 'x', path: 'backend/../../x.cs', stale: false }),
    ).rejects.toThrow(/No copy/);
  });

  it('warns when the file changed since the scan', async () => {
    await writeFile(join(backend, 'Services/TicketService.cs'), 'public class TicketService {\n}\n');
    const b = await Brain.load(brain);
    const r = await readNodeSource(b, b.graph.getNode(fileId('backend/Services/TicketService.cs'))!);
    expect(r.warning).toMatch(/changed since the brain was built/);
  });

  it('exposes source and per-repo freshness over MCP', async () => {
    const server = await createServer(brain);
    const [a, s] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 't', version: '1' });
    await Promise.all([server.connect(s), client.connect(a)]);
    const res = await client.callTool({ name: 'source', arguments: { id: 'backend/docs/giga.md' } });
    expect((res.content as { text: string }[])[0]!.text).toContain('# Giga IA');
    const status = await client.callTool({ name: 'status', arguments: {} });
    expect((status.content as { text: string }[])[0]!.text).toContain('indexed: backend@local');
    await client.close();
  });

  it('single-repo brains read from the project checkout', async () => {
    const single = join(root, 'single-brain');
    await scanProject({ projectDir: backend, brainDir: single });
    const g = await readGraph(single);
    const b = await Brain.load(single);
    const r = await readNodeSource(b, g.getNode(fileId('docs/giga.md'))!);
    expect(r.code.split('\n')[0]).toBe('1  # Giga IA');
  });
});
