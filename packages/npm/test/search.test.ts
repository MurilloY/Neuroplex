import { describe, expect, it } from 'vitest';
import type { GraphNode, NodeType } from '../src/graph/schema.js';
import { SearchIndex, stem, tokenize } from '../src/query/search.js';

const node = (id: string, type: NodeType, name: string, extra: Partial<GraphNode> = {}): GraphNode => ({
  id,
  type,
  name,
  stale: false,
  ...extra,
});

const LOGIN = 'src/auth/login.ts';

const corpus: GraphNode[] = [
  node('module:src/auth', 'module', 'auth', { path: 'src/auth' }),
  node(`file:${LOGIN}`, 'file', 'login.ts', { path: LOGIN, language: 'typescript' }),
  node(`symbol:${LOGIN}#Session`, 'symbol', 'Session', { kind: 'class', path: LOGIN }),
  node(`symbol:${LOGIN}#Session.refresh`, 'symbol', 'Session.refresh', { kind: 'method', path: LOGIN }),
  node(`symbol:${LOGIN}#refreshToken`, 'symbol', 'refreshToken', { kind: 'function', path: LOGIN }),
  node(`symbol:${LOGIN}#authenticate`, 'symbol', 'authenticate', { kind: 'function', path: LOGIN }),
  node('symbol:src/auth/service.ts#AuthService', 'symbol', 'AuthService', {
    kind: 'class',
    path: 'src/auth/service.ts',
  }),
  node('symbol:src/db/store.ts#createSession', 'symbol', 'createSession', {
    kind: 'function',
    path: 'src/db/store.ts',
  }),
  node('symbol:src/http/parse.ts#parseHTTPRequest', 'symbol', 'parseHTTPRequest', {
    kind: 'function',
    path: 'src/http/parse.ts',
  }),
  node('symbol:src/billing/pay.ts#processPayment', 'symbol', 'processPayment', {
    kind: 'function',
    path: 'src/billing/pay.ts',
    summary: 'Charges the credit card through Stripe.',
    stale: true,
  }),
  node('concept:user-auth', 'concept', 'User sign-in', {
    summary: 'Fluxo de autenticacao de usuarios e renovacao de sessoes.',
    tags: ['security'],
  }),
  node('package:@acme/logger', 'package', '@acme/logger'),
];

const index = new SearchIndex(corpus);
const ids = (query: string, options = {}) => index.search(query, options).map((h) => h.id);

describe('tokenize', () => {
  it('splits camelCase, PascalCase and acronyms', () => {
    expect(tokenize('parseHTTPRequest')).toEqual(['pars', 'http', 'request']);
    expect(tokenize('XMLParser')).toEqual(['xml', 'parser']);
    expect(tokenize('AuthService')).toEqual(['auth', 'servic']);
  });

  it('splits snake_case, kebab-case, paths and ids', () => {
    expect(tokenize('user_name-field')).toEqual(['user', 'nam', 'field']);
    expect(tokenize('symbol:src/auth/login.ts#Session.refresh')).toEqual([
      'symbol', 'src', 'auth', 'login', 'ts', 'session', 'refresh',
    ]);
    expect(tokenize('@scope/pkg')).toEqual(['scop', 'pkg']);
  });

  it('folds accents and drops stopwords and single characters', () => {
    expect(tokenize('autenticação')).toEqual(['autenticacao']);
    expect(tokenize('where is the login of a user')).toEqual(['login', 'user']);
    expect(tokenize('onde é feita a autenticação de usuários')).toEqual(['feita', 'autenticacao', 'usuario']);
    expect(tokenize('the of and')).toEqual([]);
  });

  it('stems plurals and simple verb forms consistently', () => {
    expect(stem('users')).toBe('user');
    expect(new Set(['handle', 'handles', 'handled', 'handling'].map(stem))).toEqual(new Set(['handl']));
    expect(stem('classes')).toBe('class');
    expect(stem('queries')).toBe(stem('query'));
    expect(stem('status')).toBe('status');
    expect(stem('string')).toBe('string');
    expect(stem('use')).toBe('use');
  });
});

describe('SearchIndex ranking', () => {
  it('ranks an exact name match first', () => {
    expect(ids('session')[0]).toBe(`symbol:${LOGIN}#Session`);
    expect(ids('AUTHSERVICE')[0]).toBe('symbol:src/auth/service.ts#AuthService');
  });

  it('matches the last segment of a dotted name', () => {
    const result = ids('refresh');
    expect(result[0]).toBe(`symbol:${LOGIN}#Session.refresh`);
    expect(result).toContain(`symbol:${LOGIN}#refreshToken`);
  });

  it('ranks the node whose path equals the query first', () => {
    expect(ids(LOGIN)[0]).toBe(`file:${LOGIN}`);
    expect(ids('src/auth')[0]).toBe('module:src/auth');
  });

  it('uses kind words to disambiguate', () => {
    expect(ids('class session')[0]).toBe(`symbol:${LOGIN}#Session`);
  });

  it('matches query terms as prefixes', () => {
    const result = ids('auth');
    expect(result).toContain(`symbol:${LOGIN}#authenticate`);
    expect(result).toContain('symbol:src/auth/service.ts#AuthService');
    // Exact token hits outrank prefix-only hits with the same field weight.
    expect(result.indexOf('symbol:src/auth/service.ts#AuthService')).toBeLessThan(
      result.indexOf(`symbol:${LOGIN}#authenticate`),
    );
    expect(ids('pa')).toEqual([]); // too short for prefix expansion, no exact term
  });

  it('finds nodes only through their summary, without penalizing stale nodes', () => {
    expect(ids('stripe')).toEqual(['symbol:src/billing/pay.ts#processPayment']);
  });

  it('matches Portuguese queries with accents against unaccented text', () => {
    expect(ids('onde é feita a autenticação de usuários?')[0]).toBe('concept:user-auth');
    expect(ids('sessões')).toContain('concept:user-auth');
  });

  it('ranks nodes matching more query terms higher but keeps partial matches', () => {
    const both = ids('create session');
    expect(both[0]).toBe('symbol:src/db/store.ts#createSession');
    expect(both).toContain(`symbol:${LOGIN}#Session`);
  });

  it('applies the types filter before the limit', () => {
    expect(ids('auth', { types: ['concept', 'module'], limit: 1 })).toEqual(['module:src/auth']);
    expect(ids('sign', { types: ['concept'] })).toEqual(['concept:user-auth']);
  });

  it('respects limit', () => {
    expect(index.search('auth')).not.toHaveLength(0);
    expect(index.search('auth', { limit: 2 })).toHaveLength(2);
    expect(index.search('auth', { limit: 0 })).toEqual([]);
  });

  it('breaks ties by id ascending and returns positive scores', () => {
    const twins = new SearchIndex([
      node('symbol:b.ts#widget', 'symbol', 'widget', { kind: 'function', path: 'b.ts' }),
      node('symbol:a.ts#widget', 'symbol', 'widget', { kind: 'function', path: 'a.ts' }),
    ]);
    const hits = twins.search('widget');
    expect(hits.map((h) => h.id)).toEqual(['symbol:a.ts#widget', 'symbol:b.ts#widget']);
    expect(hits[0]?.score).toBe(hits[1]?.score);
    expect(hits.every((h) => h.score > 0)).toBe(true);
  });

  it('returns nothing for empty or stopword-only queries', () => {
    expect(index.search('')).toEqual([]);
    expect(index.search('   ')).toEqual([]);
    expect(index.search('where is the')).toEqual([]);
    expect(index.search('zzzunknown')).toEqual([]);
  });

  it('finds packages by scoped name', () => {
    expect(ids('@acme/logger')[0]).toBe('package:@acme/logger');
  });
});

describe('SearchIndex performance', () => {
  it('builds and queries 50k nodes quickly', () => {
    const words = ['user', 'auth', 'session', 'payment', 'invoice', 'cache', 'router', 'handler', 'parser', 'store'];
    const nodes: GraphNode[] = [];
    for (let i = 0; i < 50_000; i++) {
      const a = words[i % words.length] as string;
      const b = words[(i * 7) % words.length] as string;
      const path = `src/${a}/${b}${i % 500}.ts`;
      const name = `${a}${b[0]?.toUpperCase()}${b.slice(1)}${i}`;
      nodes.push(
        node(`symbol:${path}#${name}`, 'symbol', name, {
          kind: 'function',
          path,
          summary: `Handles ${a} and ${b} records for module ${i % 97}.`,
        }),
      );
    }

    let t0 = performance.now();
    const big = new SearchIndex(nodes);
    const buildMs = performance.now() - t0;

    t0 = performance.now();
    const hits = big.search('handling user sessions');
    const prefixHits = big.search('pay');
    const queryMs = performance.now() - t0;

    console.log(`search perf: build ${buildMs.toFixed(0)} ms, 2 queries ${queryMs.toFixed(1)} ms`);
    expect(hits).toHaveLength(20);
    expect(prefixHits).toHaveLength(20);
    expect(queryMs).toBeLessThan(1000);
    expect(buildMs).toBeLessThan(5000);
  });
});
