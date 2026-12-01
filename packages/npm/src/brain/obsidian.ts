import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import type { NeuroplexConfig } from '../config/config.js';
import type { Graph } from '../graph/graph.js';
import { parseId, PROJECT_ID } from '../graph/ids.js';
import type { EdgeType, GraphEdge, GraphNode, NodeType } from '../graph/schema.js';

/**
 * Generates an Obsidian vault (`<brain>/vault/`) from the graph: one note per
 * interesting node, connected by wikilinks, plus a `.obsidian/` config that
 * colors the graph view by node type. The vault is fully regenerated on every build.
 */

export const VAULT_DIR = 'vault';

export interface VaultResult {
  notes: number;
  dir: string;
}

const HOME = 'Home';
const NOTE_SYMBOL_KINDS: ReadonlySet<string> = new Set(['class', 'interface', 'route', 'component']);

const FOLDERS: Record<Exclude<NodeType, 'project'>, string> = {
  module: 'modules',
  file: 'files',
  symbol: 'symbols',
  package: 'packages',
  concept: 'concepts',
  flow: 'flows',
};

/** Graph colors per node type, readable on both the light and the dark theme. */
export const TYPE_COLORS: Record<NodeType, string> = {
  project: '#ef4444',
  concept: '#d946ef',
  flow: '#f97316',
  module: '#3b82f6',
  file: '#22c55e',
  symbol: '#94a3b8',
  package: '#eab308',
};

const USES: { type: EdgeType; out: string; in: string }[] = [
  { type: 'imports', out: 'Imports', in: 'Imported by' },
  { type: 'calls', out: 'Calls', in: 'Called by' },
  { type: 'requests', out: 'HTTP requests to', in: 'Requested over HTTP by' },
  { type: 'extends', out: 'Extends', in: 'Extended by' },
  { type: 'implements', out: 'Implements', in: 'Implemented by' },
  { type: 'depends_on', out: 'Depends on', in: 'Depended on by' },
];

/** Regenerates <brainDir>/vault from the graph (deletes and rewrites it fully; never touches anything outside vault/). */
export async function writeObsidianVault(brainDir: string, graph: Graph, config: NeuroplexConfig): Promise<VaultResult> {
  const brain = resolve(brainDir);
  const dir = join(brain, VAULT_DIR);
  const vault = new Vault(brain, graph, config);
  const files = await vault.render();

  await rm(dir, { recursive: true, force: true });
  for (const [path, content] of [...files].sort(([a], [b]) => cmp(a, b))) {
    const target = join(dir, ...path.split('/'));
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content, 'utf8');
  }
  return { notes: [...files.keys()].filter((p) => p.endsWith('.md')).length, dir };
}

class Vault {
  /** Vault-relative note path (without `.md`) of every node that gets a note. */
  readonly #paths = new Map<string, string>();
  readonly #nodes: GraphNode[];

  constructor(
    private readonly brain: string,
    private readonly graph: Graph,
    private readonly config: NeuroplexConfig,
  ) {
    this.#nodes = [...graph.nodes()].sort((a, b) => cmp(a.id, b.id));
    const taken = new Set<string>();
    for (const node of this.#nodes) {
      // Flow steps and concept members always get a note, so flows stay connected in the graph view.
      const linkedFromSemantic = graph.outgoing(node.id, ['step_of', 'implements_concept']).length > 0;
      if (!hasNote(node) && !linkedFromSemantic) continue;
      const base = basePath(node);
      let path = base;
      // Case-insensitive: Windows and macOS filesystems would merge the files.
      for (let i = 2; taken.has(path.toLowerCase()); i++) path = `${base} (${i})`;
      taken.add(path.toLowerCase());
      this.#paths.set(node.id, path);
    }
  }

  async render(): Promise<Map<string, string>> {
    const files = new Map<string, string>();
    const project = this.graph.getNode(PROJECT_ID);
    files.set(`${HOME}.md`, await this.#home(project));
    for (const node of this.#nodes) {
      const path = this.#paths.get(node.id);
      if (path && node.id !== PROJECT_ID) files.set(`${path}.md`, await this.#note(node));
    }
    files.set('.obsidian/graph.json', json(graphConfig()));
    files.set('.obsidian/app.json', json({ alwaysUpdateLinks: true }));
    return files;
  }

  // ── Notes ──────────────────────────────────────────────────────────────

  async #note(node: GraphNode): Promise<string> {
    const lines = [frontmatter(node), `# ${title(node)}`, ''];
    if (node.stale) lines.push(...staleCallout());
    if (node.type === 'symbol') lines.push(this.#symbolMeta(node), '');
    if (node.summary) lines.push(node.summary.trim(), '');
    else if (node.doc) lines.push(`> ${node.doc.trim()}`, '');
    const ai = await this.#aiNote(node);
    if (ai) lines.push(ai, '');
    lines.push(...this.#relationships(node));
    return finish(lines);
  }

  async #home(project: GraphNode | undefined): Promise<string> {
    const name = project?.name ?? this.config.source.name;
    const node: GraphNode = project ?? { id: PROJECT_ID, type: 'project', name, stale: false };
    const lines = [frontmatter(node), `# ${name}`, ''];
    if (node.stale) lines.push(...staleCallout());
    if (node.summary) lines.push(node.summary.trim(), '');
    else if (node.doc) lines.push(`> ${node.doc.trim()}`, '');
    if (this.config.source.remote) lines.push(`Source: ${this.config.source.remote}`, '');
    const ai = await this.#aiNote(node);
    if (ai) lines.push(ai, '');

    const count = (t: NodeType) => this.#nodes.filter((n) => n.type === t).length;
    lines.push('## At a glance', '', '| | Count |', '|---|---|');
    const rows: [NodeType, string][] = [
      ['module', 'Modules'],
      ['file', 'Files'],
      ['symbol', 'Symbols'],
      ['package', 'External packages'],
      ['concept', 'Concepts'],
      ['flow', 'Flows'],
    ];
    for (const [type, label] of rows) lines.push(`| ${label} | ${count(type)} |`);
    lines.push(`| Relationships | ${this.graph.edgeCount} |`, `| Notes in this vault | ${this.#paths.size + (project ? 0 : 1)} |`, '');

    for (const [type, heading] of [['concept', 'Concepts'], ['flow', 'Flows']] as const) {
      const items = this.#nodes.filter((n) => n.type === type);
      if (!items.length) continue;
      lines.push(`## ${heading}`, '');
      for (const n of items) lines.push(`- ${this.#ref(n)}${n.summary ? `: ${short(n.summary)}` : ''}`);
      lines.push('');
    }

    const modules = this.#topModules();
    if (modules.length) {
      lines.push('## Top modules', '');
      for (const n of modules) lines.push(`- ${this.#ref(n)}${n.summary ? `: ${short(n.summary)}` : ''}`);
      lines.push('');
    }

    lines.push(...this.#relationships(node));
    lines.push(
      '## How to use this vault',
      '',
      '- Open the **graph view** (Ctrl/Cmd+G) to explore how the code connects. Colors:',
      ...(['concept', 'flow', 'module', 'file', 'symbol', 'package'] as const).map(
        (t) => `  - ${TYPE_COLORS[t]} ${FOLDERS[t]}`,
      ),
      '- Follow links from this page: concepts and flows explain *why*, modules and files show *where*.',
      '- This vault is regenerated by `neuroplex build`; edits made here are overwritten.',
      '  To change the content, edit the notes in the brain\'s `notes/` folder instead.',
      '',
    );
    return finish(lines);
  }

  #symbolMeta(node: GraphNode): string {
    const parts = [`**${node.kind ?? 'symbol'}**`];
    if (node.range) parts.push(`lines ${node.range.start}-${node.range.end}`);
    const file = node.path ? this.graph.getNode(`file:${node.path}`) : undefined;
    if (file) parts.push(`in ${this.#ref(file)}`);
    return parts.join(' · ');
  }

  async #aiNote(node: GraphNode): Promise<string | undefined> {
    // Concept and flow notes are generated from the graph by `neuroplex write`; the vault
    // already renders their members/steps as links, so embedding them would duplicate it.
    if (!node.note || node.type === 'concept' || node.type === 'flow') return undefined;
    const path = resolve(this.brain, node.note);
    const rel = relative(this.brain, path);
    if (rel.startsWith('..') || isAbsolute(rel)) return undefined;
    const text = await readFile(path, 'utf8').catch(() => undefined);
    return text === undefined ? undefined : cleanAiNote(text, node.summary);
  }

  // ── Relationships ──────────────────────────────────────────────────────

  #relationships(node: GraphNode): string[] {
    const sections: [string, string[]][] = [];
    const add = (heading: string, items: string[], ordered = false) => {
      if (items.length) sections.push([heading, items.map((t, i) => `${ordered ? `${i + 1}.` : '-'} ${t}`)]);
    };

    add('Contains', this.#contains(node));
    const parents = this.graph.incoming(node.id, ['contains']).map((e) => this.#node(e.from));
    add('Part of', sortNodes(parents).map((n) => this.#ref(n)));

    const uses: string[] = [];
    const usedBy: string[] = [];
    for (const rel of USES) {
      const out = this.graph.outgoing(node.id, [rel.type]);
      const inc = this.graph.incoming(node.id, [rel.type]);
      if (out.length) uses.push(`${rel.out}: ${this.#edgeRefs(out, 'to').join(', ')}`);
      if (inc.length) usedBy.push(`${rel.in}: ${this.#edgeRefs(inc, 'from').join(', ')}`);
    }
    add('Uses', uses);
    add('Used by', usedBy);

    const concepts = this.graph.outgoing(node.id, ['implements_concept']).map((e) => this.#node(e.to));
    add('Concepts', sortNodes(concepts).map((n) => this.#ref(n)));

    const flows = this.graph
      .outgoing(node.id, ['step_of'])
      .sort((a, b) => order(a) - order(b) || cmp(a.to, b.to))
      .map((e) => `${this.#ref(this.#node(e.to))}${order(e) < Infinity ? ` (step ${order(e)})` : ''}`);
    add('Flows', flows);

    if (node.type === 'concept') {
      const members = this.graph.incoming(node.id, ['implements_concept']).map((e) => this.#node(e.from));
      add('Members', sortNodes(members).map((n) => this.#withSummary(n)));
    }
    if (node.type === 'flow') {
      const steps = this.graph
        .incoming(node.id, ['step_of'])
        .sort((a, b) => order(a) - order(b) || cmp(a.from, b.from))
        .map((e) => this.#withSummary(this.#node(e.from)));
      add('Steps', steps, true);
    }

    const related = new Map<string, string>();
    for (const e of this.graph.outgoing(node.id, ['related_to'])) related.set(e.to, reason(e));
    for (const e of this.graph.incoming(node.id, ['related_to'])) if (!related.has(e.from)) related.set(e.from, reason(e));
    add(
      'Related',
      [...related]
        .sort(([a], [b]) => cmp(a, b))
        .map(([id, why]) => `${this.#ref(this.#node(id))}${why ? `: ${why}` : ''}`),
    );

    if (!sections.length) return [];
    const lines = ['## Relationships', ''];
    for (const [heading, items] of sections) lines.push(`### ${heading}`, '', ...items, '');
    return lines;
  }

  /** Direct children; a file lists every symbol it defines, so un-noted ones still appear somewhere. */
  #contains(node: GraphNode): string[] {
    if (node.type === 'file' && node.path) {
      const symbols = this.#nodes.filter((n) => n.type === 'symbol' && n.path === node.path);
      return symbols.sort(byLine).map((n) => this.#symbolItem(n));
    }
    const children = this.graph.outgoing(node.id, ['contains']).map((e) => this.#node(e.to));
    if (children.every((n) => n.type === 'symbol')) return children.sort(byLine).map((n) => this.#symbolItem(n));
    return sortNodes(children).map((n) => (n.type === 'symbol' ? this.#symbolItem(n) : this.#ref(n)));
  }

  #symbolItem(n: GraphNode): string {
    const info = [n.kind, n.range ? `L${n.range.start}-${n.range.end}` : undefined].filter(Boolean).join(', ');
    return `${this.#ref(n)}${info ? ` (${info})` : ''}`;
  }

  #edgeRefs(edges: GraphEdge[], end: 'from' | 'to'): string[] {
    const sorted = [...edges].sort((a, b) => line(a) - line(b) || cmp(a[end], b[end]));
    const seen = new Set<string>();
    const refs: string[] = [];
    for (const e of sorted) {
      if (seen.has(e[end])) continue;
      seen.add(e[end]);
      refs.push(this.#ref(this.#node(e[end])));
    }
    return refs;
  }

  #withSummary(n: GraphNode): string {
    return `${this.#ref(n)}${n.summary ? `: ${short(n.summary)}` : ''}`;
  }

  /** A wikilink when the node has a note, plain code text otherwise. */
  #ref(n: GraphNode): string {
    if (n.id === PROJECT_ID) return `[[${HOME}|${display(title(n))}]]`;
    const path = this.#paths.get(n.id);
    if (!path) return `\`${n.type === 'symbol' ? n.name : (n.path ?? n.name)}\``;
    // A trailing segment with a dot (`login.ts`) would be read as a file extension.
    const target = path.slice(path.lastIndexOf('/') + 1).includes('.') ? `${path}.md` : path;
    return `[[${target}|${display(title(n))}]]`;
  }

  #node(id: string): GraphNode {
    const n = this.graph.getNode(id);
    if (!n) throw new Error(`Graph edge references missing node "${id}"`);
    return n;
  }

  #topModules(limit = 10): GraphNode[] {
    const score = (n: GraphNode) => [
      this.graph.incoming(n.id, ['depends_on']).length,
      this.graph.outgoing(n.id, ['contains']).length,
    ];
    return this.#nodes
      .filter((n) => n.type === 'module')
      .map((n) => ({ n, s: score(n) }))
      .sort((a, b) => (b.s[0] ?? 0) - (a.s[0] ?? 0) || (b.s[1] ?? 0) - (a.s[1] ?? 0) || cmp(a.n.id, b.n.id))
      .slice(0, limit)
      .map((x) => x.n);
  }
}

// ── Paths ────────────────────────────────────────────────────────────────

function hasNote(node: GraphNode): boolean {
  if (node.type !== 'symbol') return true;
  return Boolean(node.summary) || (node.kind !== undefined && NOTE_SYMBOL_KINDS.has(node.kind));
}

function basePath(node: GraphNode): string {
  if (node.type === 'project') return HOME;
  const parsed = parseId(node.id);
  const folder = FOLDERS[node.type];
  const parts = node.type === 'symbol' ? [...parsed.key.split('/'), parsed.symbol ?? node.name] : parsed.key.split('/');
  return [folder, ...parts.map(safeSegment)].join('/');
}

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

/** Makes one path segment valid on Windows and inside Obsidian links. */
export function safeSegment(segment: string): string {
  let s = segment.replace(/[<>:"|?*#^[\]\\/\x00-\x1f]/g, '_');
  // Obsidian ignores dot-folders and dot-files, so `.github` would vanish from the vault.
  s = s.replace(/^\./, '_').replace(/[. ]$/, '_');
  if (RESERVED.test(s)) s = `_${s}`;
  return s || '_';
}

// ── Rendering helpers ────────────────────────────────────────────────────

function title(n: GraphNode): string {
  if (n.type === 'module' || n.type === 'file') return n.path ?? parseId(n.id).key;
  return n.name;
}

function display(text: string): string {
  return text.replace(/\|/g, '/').replace(/\[/g, '(').replace(/\]/g, ')');
}

function frontmatter(node: GraphNode): string {
  const lines = ['---', `id: ${yaml(node.id)}`, `type: ${yaml(node.type)}`];
  if (node.kind) lines.push(`kind: ${yaml(node.kind)}`);
  if (node.path) lines.push(`path: ${yaml(node.path)}`);
  if (node.range) lines.push(`lines: ${yaml(`${node.range.start}-${node.range.end}`)}`);
  lines.push('tags:', ...tags(node).map((t) => `  - ${yaml(t)}`));
  lines.push('aliases:', `  - ${yaml(node.name)}`);
  if (node.stale) lines.push('stale: true');
  lines.push('---', '');
  return lines.join('\n');
}

function tags(node: GraphNode): string[] {
  const own = (node.tags ?? [])
    .map((t) => t.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_/-]/gu, ''))
    .filter((t) => t && !/^\d+$/.test(t));
  return [`neuroplex/${node.type}`, ...[...new Set(own)].sort(cmp)];
}

/** JSON strings are valid YAML double-quoted scalars. */
const yaml = (s: string): string => JSON.stringify(s);

function staleCallout(): string[] {
  return ['> [!warning] May be outdated', '> The source changed since this was last analyzed.', ''];
}

/** Drops frontmatter, the leading `# title` and a first paragraph that repeats the summary. */
export function cleanAiNote(text: string, summary: string | undefined): string {
  let body = text.replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '');
  body = body.replace(/^\s*# [^\n]*\n/, '').trim();
  if (summary && body.startsWith(summary.trim())) {
    const rest = body.slice(summary.trim().length);
    if (!rest || rest.startsWith('\n')) body = rest.trim();
  }
  return body;
}

function short(text: string, max = 160): string {
  const flat = text.trim().replace(/\s+/g, ' ');
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}

function finish(lines: string[]): string {
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;
}

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const sortNodes = (nodes: GraphNode[]): GraphNode[] => [...nodes].sort((a, b) => cmp(a.id, b.id));
const byLine = (a: GraphNode, b: GraphNode): number =>
  (a.range?.start ?? Infinity) - (b.range?.start ?? Infinity) || cmp(a.id, b.id);

function num(e: GraphEdge, key: string): number {
  const v = e.props?.[key];
  return typeof v === 'number' ? v : Infinity;
}
const order = (e: GraphEdge): number => num(e, 'order');
const line = (e: GraphEdge): number => num(e, 'line');
const reason = (e: GraphEdge): string => (typeof e.props?.reason === 'string' ? e.props.reason : '');

// ── .obsidian ────────────────────────────────────────────────────────────

/**
 * Color groups match the `neuroplex/<type>` frontmatter tag rather than `path:<folder>`:
 * `path:` is a substring match, so `files/src/modules/x.ts` would also match `path:modules`.
 */
export function graphConfig(): Record<string, unknown> {
  const types: NodeType[] = ['project', 'concept', 'flow', 'module', 'file', 'symbol', 'package'];
  return {
    'collapse-filter': true,
    search: '',
    showTags: false,
    showAttachments: false,
    hideUnresolved: false,
    showOrphans: true,
    'collapse-color-groups': false,
    colorGroups: types.map((t) => ({
      query: `tag:#neuroplex/${t}`,
      color: { a: 1, rgb: parseInt(TYPE_COLORS[t].slice(1), 16) },
    })),
    'collapse-display': true,
    showArrow: true,
    textFadeMultiplier: 0,
    nodeSizeMultiplier: 1,
    lineSizeMultiplier: 1,
    'collapse-forces': true,
    centerStrength: 0.5,
    repelStrength: 12,
    linkStrength: 1,
    linkDistance: 120,
    scale: 1,
    close: false,
  };
}
