import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Graph } from '../src/graph/graph.js';
import {
  JsonlError,
  parseEdges,
  parseNodes,
  readGraph,
  serializeEdges,
  serializeNodes,
  writeGraph,
} from '../src/graph/jsonl.js';
import { sampleGraph } from './fixtures.js';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'neuroplex-test-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const sorted = <T>(items: Iterable<T>, key: (t: T) => string) =>
  [...items].sort((a, b) => (key(a) < key(b) ? -1 : 1));

describe('graph round-trip', () => {
  it('writes and reads back an identical graph', async () => {
    const original = sampleGraph();
    await writeGraph(dir, original);
    const loaded = await readGraph(dir);

    expect(sorted(loaded.nodes(), (n) => n.id)).toEqual(sorted(original.nodes(), (n) => n.id));
    expect(sorted(loaded.edges(), (e) => e.from + e.type + e.to)).toEqual(
      sorted(original.edges(), (e) => e.from + e.type + e.to),
    );
  });

  it('is byte-stable: writing the loaded graph again produces identical files', async () => {
    await writeGraph(dir, sampleGraph());
    const first = await readFile(join(dir, 'graph/nodes.jsonl'), 'utf8');
    const firstEdges = await readFile(join(dir, 'graph/edges.jsonl'), 'utf8');

    const second = join(dir, 'second');
    await writeGraph(second, await readGraph(dir));
    expect(await readFile(join(second, 'graph/nodes.jsonl'), 'utf8')).toBe(first);
    expect(await readFile(join(second, 'graph/edges.jsonl'), 'utf8')).toBe(firstEdges);
  });

  it('produces the same output regardless of insertion order', () => {
    const g = sampleGraph();
    const reversed = Graph.fromRecords([...g.nodes()].reverse(), [...g.edges()].reverse());
    expect(serializeNodes(reversed.nodes())).toBe(serializeNodes(g.nodes()));
    expect(serializeEdges(reversed.edges())).toBe(serializeEdges(g.edges()));
  });

  it('writes one sorted record per line with LF endings and canonical key order', async () => {
    await writeGraph(dir, sampleGraph());
    const text = await readFile(join(dir, 'graph/nodes.jsonl'), 'utf8');
    expect(text).not.toContain('\r');
    expect(text.endsWith('\n')).toBe(true);

    const ids = text.trimEnd().split('\n').map((l) => JSON.parse(l).id as string);
    expect(ids).toEqual([...ids].sort());

    const login = text.split('\n').find((l) => l.includes('"symbol:src/auth/login.ts#login"'))!;
    expect(Object.keys(JSON.parse(login))).toEqual([
      'id', 'type', 'name', 'kind', 'path', 'range', 'summary', 'provenance', 'stale',
    ]);

    const edges = await readFile(join(dir, 'graph/edges.jsonl'), 'utf8');
    const related = edges.split('\n').find((l) => l.includes('related_to'))!;
    expect(Object.keys(JSON.parse(related).props)).toEqual(['reason', 'weight']);
  });

  it('leaves no temp files behind', async () => {
    await writeGraph(dir, sampleGraph());
    expect((await readdir(join(dir, 'graph'))).sort()).toEqual(['edges.jsonl', 'nodes.jsonl']);
  });

  it('round-trips an empty graph', async () => {
    await writeGraph(dir, new Graph());
    const loaded = await readGraph(dir);
    expect(loaded.nodeCount).toBe(0);
    expect(await readFile(join(dir, 'graph/nodes.jsonl'), 'utf8')).toBe('');
  });
});

describe('reading', () => {
  it('treats a missing graph directory as an empty graph', async () => {
    const g = await readGraph(join(dir, 'does-not-exist'));
    expect(g.nodeCount).toBe(0);
    expect(g.edgeCount).toBe(0);
  });

  it('accepts CRLF line endings and blank lines', () => {
    const text = '{"id":"project","type":"project","name":"p"}\r\n\r\n{"id":"file:a.ts","type":"file","name":"a"}\r\n';
    expect(parseNodes(text).map((n) => n.id)).toEqual(['project', 'file:a.ts']);
  });

  it('reports the file and line of invalid JSON', () => {
    const text = '{"id":"project","type":"project","name":"p"}\n{not json}\n';
    expect(() => parseNodes(text, 'nodes.jsonl')).toThrow(JsonlError);
    expect(() => parseNodes(text, 'nodes.jsonl')).toThrow(/^nodes\.jsonl:2: invalid JSON/);
  });

  it('reports the line of records that fail validation', () => {
    expect(() => parseEdges('{"from":"a","to":"b","type":"likes"}\n', 'edges.jsonl')).toThrow(
      /^edges\.jsonl:1:/,
    );
  });

  it('rejects edges pointing to nodes that are not in the file', async () => {
    await mkdir(join(dir, 'graph'));
    await writeFile(join(dir, 'graph/nodes.jsonl'), '{"id":"file:a.ts","type":"file","name":"a"}\n');
    await writeFile(join(dir, 'graph/edges.jsonl'), '{"from":"file:a.ts","to":"file:b.ts","type":"imports"}\n');
    await expect(readGraph(dir)).rejects.toThrow(/missing node "file:b.ts"/);
  });
});
