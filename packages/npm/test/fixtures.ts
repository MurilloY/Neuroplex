import { Graph } from '../src/graph/graph.js';
import { conceptId, fileId, flowId, moduleId, packageId, PROJECT_ID, symbolId } from '../src/graph/ids.js';

/** A small but complete graph that exercises every node and edge type. */
export function sampleGraph(): Graph {
  const g = new Graph();
  const authModule = moduleId('src/auth');
  const login = fileId('src/auth/login.ts');
  const session = fileId('src/auth/session.ts');
  const loginFn = symbolId('src/auth/login.ts', 'login');
  const sessionClass = symbolId('src/auth/session.ts', 'Session');
  const baseClass = symbolId('src/auth/session.ts', 'BaseSession');
  const jwt = packageId('jsonwebtoken');
  const authConcept = conceptId('Authentication');
  const signIn = flowId('Sign in');

  g.addNode({ id: PROJECT_ID, type: 'project', name: 'sample-app', summary: 'A sample app.' });
  g.addNode({ id: authModule, type: 'module', name: 'auth', path: 'src/auth', tags: ['security', 'core'] });
  g.addNode({ id: login, type: 'file', name: 'login.ts', path: 'src/auth/login.ts', language: 'typescript', hash: 'sha256:aaa' });
  g.addNode({ id: session, type: 'file', name: 'session.ts', path: 'src/auth/session.ts', language: 'typescript' });
  g.addNode({
    id: loginFn,
    type: 'symbol',
    kind: 'function',
    name: 'login',
    path: 'src/auth/login.ts',
    range: { start: 3, end: 20 },
    provenance: { structural: 'scan@a1b2c3d', semantic: 'ai@a1b2c3d' },
    summary: 'Validates credentials and opens a session.',
  });
  g.addNode({ id: sessionClass, type: 'symbol', kind: 'class', name: 'Session', path: 'src/auth/session.ts', stale: true });
  g.addNode({ id: baseClass, type: 'symbol', kind: 'class', name: 'BaseSession', path: 'src/auth/session.ts' });
  g.addNode({ id: jwt, type: 'package', name: 'jsonwebtoken' });
  g.addNode({ id: authConcept, type: 'concept', name: 'Authentication', note: 'notes/concepts/authentication.md' });
  g.addNode({ id: signIn, type: 'flow', name: 'Sign in' });

  g.addEdge({ from: PROJECT_ID, to: authModule, type: 'contains' });
  g.addEdge({ from: authModule, to: login, type: 'contains' });
  g.addEdge({ from: authModule, to: session, type: 'contains' });
  g.addEdge({ from: login, to: loginFn, type: 'contains' });
  g.addEdge({ from: session, to: sessionClass, type: 'contains' });
  g.addEdge({ from: login, to: session, type: 'imports' });
  g.addEdge({ from: login, to: jwt, type: 'imports' });
  g.addEdge({ from: loginFn, to: sessionClass, type: 'calls' });
  g.addEdge({ from: sessionClass, to: baseClass, type: 'extends' });
  g.addEdge({ from: authModule, to: authConcept, type: 'implements_concept' });
  g.addEdge({ from: loginFn, to: signIn, type: 'step_of', props: { order: 1 } });
  g.addEdge({ from: sessionClass, to: authConcept, type: 'related_to', props: { reason: 'stores the session', weight: 0.5 } });
  return g;
}
