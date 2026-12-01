import { describe, expect, it } from 'vitest';
import { Graph, GraphError } from '../src/graph/graph.js';
import { fileId, moduleId } from '../src/graph/ids.js';
import { sampleGraph } from './fixtures.js';

const A = fileId('a.ts');
const B = fileId('b.ts');

function twoFiles(): Graph {
  const g = new Graph();
  g.addNode({ id: A, type: 'file', name: 'a.ts', path: 'a.ts' });
  g.addNode({ id: B, type: 'file', name: 'b.ts', path: 'b.ts' });
  return g;
}

describe('Graph nodes', () => {
  it('adds nodes with defaults applied', () => {
    const g = twoFiles();
    expect(g.nodeCount).toBe(2);
    expect(g.getNode(A)).toMatchObject({ id: A, type: 'file', stale: false });
  });

  it('rejects duplicates, invalid records and ID/type mismatches', () => {
    const g = twoFiles();
    expect(() => g.addNode({ id: A, type: 'file', name: 'a.ts' })).toThrow(/already exists/);
    expect(() => g.addNode({ id: 'file:c.ts', type: 'file', name: '' })).toThrow(GraphError);
    expect(() => g.addNode({ id: 'file:c.ts', type: 'module', name: 'c' })).toThrow(/"file" ID/);
    expect(() => g.addNode({ id: 'garbage', type: 'file', name: 'x' })).toThrow(/Malformed/);
    expect(() => g.addNode({ id: 'file:c.ts', type: 'file', name: 'c', kind: 'class' })).toThrow(/kind/);
  });

  it('updateNode merges fields but never changes id or type', () => {
    const g = twoFiles();
    const updated = g.updateNode(A, { summary: 'Entry point', stale: true });
    expect(updated).toMatchObject({ id: A, type: 'file', name: 'a.ts', summary: 'Entry point', stale: true });
    expect(() => g.updateNode('file:missing.ts', { summary: 'x' })).toThrow(/does not exist/);
  });

  it('upsertNode replaces a node and keeps its edges', () => {
    const g = twoFiles();
    g.addEdge({ from: A, to: B, type: 'imports' });
    g.upsertNode({ id: A, type: 'file', name: 'renamed.ts' });
    expect(g.getNode(A)?.name).toBe('renamed.ts');
    expect(g.hasEdge(A, 'imports', B)).toBe(true);
  });

  it('removeNode cascades to all touching edges', () => {
    const g = twoFiles();
    g.addNode({ id: moduleId('.'), type: 'module', name: 'root' });
    g.addEdge({ from: moduleId('.'), to: A, type: 'contains' });
    g.addEdge({ from: A, to: B, type: 'imports' });
    expect(g.removeNode(A)).toBe(true);
    expect(g.edgeCount).toBe(0);
    expect(g.outgoing(moduleId('.'))).toEqual([]);
    expect(g.incoming(B)).toEqual([]);
    expect(g.removeNode(A)).toBe(false);
  });
});

describe('Graph edges', () => {
  it('requires both endpoints to exist', () => {
    const g = twoFiles();
    expect(() => g.addEdge({ from: A, to: 'file:missing.ts', type: 'imports' })).toThrow(/missing node/);
  });

  it('rejects unknown edge types', () => {
    const g = twoFiles();
    // @ts-expect-error: invalid on purpose
    expect(() => g.addEdge({ from: A, to: B, type: 'likes' })).toThrow(GraphError);
  });

  it('deduplicates by (from, type, to) and replaces props', () => {
    const g = twoFiles();
    g.addEdge({ from: A, to: B, type: 'related_to', props: { reason: 'first' } });
    g.addEdge({ from: A, to: B, type: 'related_to', props: { reason: 'second' } });
    g.addEdge({ from: A, to: B, type: 'imports' });
    expect(g.edgeCount).toBe(2);
    expect(g.getEdge(A, 'related_to', B)?.props).toEqual({ reason: 'second' });
  });

  it('queries outgoing and incoming edges with type filters', () => {
    const g = sampleGraph();
    const login = fileId('src/auth/login.ts');
    expect(g.outgoing(login).map((e) => e.type).sort()).toEqual(['contains', 'imports', 'imports']);
    expect(g.outgoing(login, ['imports'])).toHaveLength(2);
    expect(g.incoming(login).map((e) => e.from)).toEqual([moduleId('src/auth')]);
  });

  it('removeEdge removes only that edge', () => {
    const g = twoFiles();
    g.addEdge({ from: A, to: B, type: 'imports' });
    g.addEdge({ from: A, to: B, type: 'calls' });
    expect(g.removeEdge(A, 'imports', B)).toBe(true);
    expect(g.removeEdge(A, 'imports', B)).toBe(false);
    expect(g.outgoing(A).map((e) => e.type)).toEqual(['calls']);
  });
});

describe('Graph.fromRecords', () => {
  it('rebuilds an equivalent graph', () => {
    const g = sampleGraph();
    const copy = Graph.fromRecords(g.nodes(), g.edges());
    expect(copy.nodeCount).toBe(g.nodeCount);
    expect(copy.edgeCount).toBe(g.edgeCount);
  });
});
