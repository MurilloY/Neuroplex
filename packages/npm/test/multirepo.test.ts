import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/config.js';
import { fileId, moduleId, symbolId } from '../src/graph/ids.js';
import { readGraph, writeGraph } from '../src/graph/jsonl.js';
import { impact } from '../src/query/queries.js';
import { matchScore, requestSegments, routeSegments } from '../src/scan/assemble.js';
import { addRepo, removeRepo, scanRepos } from '../src/scan/repos.js';
import { scanProject } from '../src/scan/scan.js';
import { syncOnce } from '../src/sync/sync.js';

Object.assign(process.env, {
  GIT_AUTHOR_NAME: 'Neuroplex Test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'Neuroplex Test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
});

let root: string;
let brain: string;

const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true }).trim();

async function repo(name: string, files: Record<string, string>, withRemote = false): Promise<string> {
  const dir = join(root, name);
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), content);
  }
  if (withRemote) {
    const origin = join(root, `${name}.git`);
    git(root, 'init', '-q', '--bare', '-b', 'main', origin);
    git(dir, 'init', '-q', '-b', 'main');
    git(dir, 'remote', 'add', 'origin', origin);
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'init');
    git(dir, 'push', '-q', 'origin', 'main');
    git(dir, 'remote', 'set-head', 'origin', 'main');
  }
  return dir;
}

/** A Python backend with HTTP routes and a TypeScript frontend calling them. */
const BACKEND = {
  'app/routes.py': [
    'from fastapi import APIRouter',
    "router = APIRouter(prefix='/api')",
    '',
    "@router.get('/tickets/{ticket_id}')",
    'def get_ticket(ticket_id: int):',
    '    return load(ticket_id)',
    '',
    "@router.post('/tickets')",
    'def create_ticket():',
    '    return save()',
    '',
    'def load(i):',
    '    return i',
    '',
    'def save():',
    '    return 1',
    '',
  ].join('\n'),
};
const FRONTEND = {
  'src/services/tickets.ts': [
    "import { http } from '../http.js';",
    'export async function fetchTicket(id: number) {',
    '  const r = await http.get(`/tickets/${id}`);',
    '  return r.data;',
    '}',
    'export async function openTicket(body: unknown) {',
    "  const r = await http.post('/tickets', body);",
    '  return r.data;',
    '}',
    '',
  ].join('\n'),
  'src/http.ts': "export const http = { get: (u: string) => fetch(u), post: (u: string, b: unknown) => fetch(u) };\n",
  'src/pages/Ticket.tsx': [
    "import { fetchTicket } from '../services/tickets.js';",
    'export function TicketPage() {',
    '  fetchTicket(1);',
    '  return <div />;',
    '}',
    '',
  ].join('\n'),
};

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'neuroplex-multi-'));
  brain = join(root, 'shop-brain');
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('HTTP matching helpers', () => {
  it('normalizes routes and requests', () => {
    expect(routeSegments('/api/chamados/{id:int}')).toEqual(['api', 'chamados', '*']);
    expect(routeSegments('/users/:id/<int:x>')).toEqual(['users', '*', '*']);
    expect(requestSegments('{}/api/users/{}?x=1')).toEqual(['api', 'users', '*']);
    expect(requestSegments('https://api.example.com/v1/items')).toEqual(['v1', 'items']);
    expect(requestSegments('/chamados{}')).toEqual(['chamados']); // query builder glued to the path
  });

  it('scores suffix matches and prefers exact parameters', () => {
    const route = routeSegments('/api/chamados/{id}');
    expect(matchScore(['chamados', '*'], route)).toBeGreaterThan(0); // base URL omits /api
    expect(matchScore(['api', 'chamados', '*'], route)).toBeGreaterThan(matchScore(['chamados', '*'], route));
    expect(matchScore(['chamados', '*'], routeSegments('/api/chamados/abertos'))).toBe(-1);
    expect(matchScore(['chamados', 'abertos'], route)).toBeGreaterThan(0); // literal fits a parameter
    expect(matchScore(['*'], route)).toBe(-1); // nothing literal to anchor on
  });
});

describe('multi-repo brains', () => {
  it('scans several repositories into one graph with cross-repo HTTP links', async () => {
    const backend = await repo('backend', BACKEND);
    const frontend = await repo('frontend', FRONTEND);
    const added = await addRepo(brain, backend, { systemName: 'Shop' });
    expect(added.converted).toBeUndefined();
    await addRepo(brain, frontend);

    const result = await scanRepos({ brainDir: brain });
    expect(result.filesByLanguage).toMatchObject({ python: 1, typescript: 2, tsx: 1 });
    const config = await loadConfig(brain);
    expect(config.source.name).toBe('Shop');
    expect(config.repos!.map((r) => r.name)).toEqual(['backend', 'frontend']);

    const g = await readGraph(brain);
    expect(g.hasNode(moduleId('backend'))).toBe(true);
    expect(g.hasNode(fileId('frontend/src/services/tickets.ts'))).toBe(true);

    const getRoute = symbolId('backend/app/routes.py', 'get_ticket');
    const fetchTicket = symbolId('frontend/src/services/tickets.ts', 'fetchTicket');
    expect(g.getEdge(fetchTicket, 'requests', getRoute)?.props).toMatchObject({ method: 'GET', url: '/tickets/*' });
    expect(g.hasEdge(symbolId('frontend/src/services/tickets.ts', 'openTicket'), 'requests', symbolId('backend/app/routes.py', 'create_ticket'))).toBe(true);
    expect(g.getEdge(moduleId('frontend/src/services'), 'depends_on', moduleId('backend/app'))?.props).toEqual({ requests: 2 });

    // Changing the backend route shows the frontend page that depends on it.
    const affected = impact(g, g.getNode(getRoute)!, 3).affected.map((a) => a.id);
    expect(affected).toEqual([fetchTicket, symbolId('frontend/src/pages/Ticket.tsx', 'TicketPage')]);
  });

  it('converts a single-repo brain, keeping AI knowledge under the new folder', async () => {
    const backend = await repo('backend', BACKEND);
    await scanProject({ projectDir: backend, brainDir: brain });
    const before = await readGraph(brain);
    before.updateNode(symbolId('app/routes.py', 'get_ticket'), { summary: 'Loads one ticket.' });
    before.addNode({ id: 'concept:tickets', type: 'concept', name: 'Tickets' });
    before.addEdge({ from: symbolId('app/routes.py', 'get_ticket'), to: 'concept:tickets', type: 'implements_concept' });
    await writeGraph(brain, before);

    const frontend = await repo('frontend', FRONTEND);
    const added = await addRepo(brain, frontend);
    expect(added.converted).toBe('backend');
    await scanRepos({ brainDir: brain });

    const g = await readGraph(brain);
    const moved = symbolId('backend/app/routes.py', 'get_ticket');
    expect(g.getNode(moved)?.summary).toBe('Loads one ticket.');
    expect(g.hasEdge(moved, 'implements_concept', 'concept:tickets')).toBe(true);
    expect(g.hasNode(symbolId('app/routes.py', 'get_ticket'))).toBe(false);
  });

  it('rejects duplicate names, removes repositories, and refuses single-repo scans', async () => {
    const backend = await repo('backend', BACKEND);
    await addRepo(brain, backend);
    await expect(addRepo(brain, backend)).rejects.toThrow(/already in this brain/);
    await addRepo(brain, backend, { name: 'backend-copy' });
    await expect(scanProject({ projectDir: backend, brainDir: brain })).rejects.toThrow(/multi-repo brain/);
    const config = await removeRepo(brain, 'backend-copy');
    expect(config.repos!.map((r) => r.name)).toEqual(['backend']);
    const local = JSON.parse(await readFile(join(brain, '.neuroplex/local.json'), 'utf8'));
    expect(Object.keys(local.repoPaths)).toEqual(['backend']);
  });

  it('auto-sync follows every repository', async () => {
    const backend = await repo('backend', BACKEND, true);
    const frontend = await repo('frontend', FRONTEND, true);
    await addRepo(brain, backend);
    await addRepo(brain, frontend);
    await scanRepos({ brainDir: brain });
    expect((await syncOnce(brain)).changed).toBe(false);

    await writeFile(join(frontend, 'src/services/extra.ts'), "export function extra() {\n  return 1;\n}\n");
    git(frontend, 'add', '-A');
    git(frontend, 'commit', '-q', '-m', 'extra');
    git(frontend, 'push', '-q', 'origin', 'main');

    const result = await syncOnce(brain);
    expect(result.changed).toBe(true);
    expect(result.to).toMatch(/^backend@[0-9a-f]{7}, frontend@[0-9a-f]{7}$/);
    expect((await readGraph(brain)).hasNode(symbolId('frontend/src/services/extra.ts', 'extra'))).toBe(true);
    expect((await loadConfig(brain)).repos!.find((r) => r.name === 'frontend')!.indexedCommit).toBe(git(frontend, 'rev-parse', 'HEAD'));
  }, 30_000);
});

describe('routes mounted under a prefix', () => {
  it('matches a request that carries the prefix the route was declared without', () => {
    // FastAPI: `APIRouter(prefix="/items")` + `@router.get("/{id}")`, mounted at `/api/v1` in main.py.
    expect(matchScore(requestSegments('/api/v1/items/{}'), routeSegments('/items/{id}'))).toBeGreaterThan(0);
    expect(matchScore(requestSegments('/api/v1/items/{}'), routeSegments('/users/{id}'))).toBe(-1);
    expect(matchScore(requestSegments('/api/v1/items'), routeSegments('/{id}'))).toBe(-1); // nothing literal on the route side
  });
});
