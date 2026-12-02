import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { writeResult } from '../src/enrich/write.js';
import { symbolId } from '../src/graph/ids.js';
import {
  askQuery,
  explainQuery,
  impactQuery,
  neighborsQuery,
  overviewQuery,
  pathQuery,
  QueryRefError,
  searchQuery,
} from '../src/query/cli.js';
import { scanProject } from '../src/scan/scan.js';

let root: string;
let brain: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'neuroplex-query-'));
  const project = join(root, 'shop');
  brain = join(root, 'shop-brain');
  const files: Record<string, string> = {
    'src/auth/session.ts': 'export class Session {\n  refresh() {\n    return 1;\n  }\n}\n',
    'src/auth/login.ts': "import { Session } from './session.js';\nexport function login() {\n  return new Session();\n}\n",
    'src/api/routes.ts': "import { login } from '../auth/login.js';\nexport function handleLogin() {\n  return login();\n}\n",
    'src/util/a.ts': 'export function helper() {\n  return 1;\n}\n',
    'src/util/b.ts': 'export function helper() {\n  return 2;\n}\n',
  };
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(project, path)), { recursive: true });
    await writeFile(join(project, path), content);
  }
  await scanProject({ projectDir: project, brainDir: brain });
  await writeResult(brain, {
    summaries: { [symbolId('src/auth/login.ts', 'login')]: 'Autentica o usuário e abre uma sessão.' },
    concepts: [{ name: 'Autenticação', summary: 'Quem é o usuário.', members: ['login'] }],
  });
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('terminal queries', () => {
  it('ask answers with relevant code, relationships, concepts and code', async () => {
    const { text } = await askQuery(brain, 'como funciona a autenticação do login');
    expect(text).toContain('CONCEPT Autenticação: Quem é o usuário.');
    expect(text).toContain('- login [function] src/auth/login.ts:2  id=src/auth/login.ts#login');
    expect(text).toContain('Autentica o usuário e abre uma sessão.');
    expect(text).toContain('called by: handleLogin');
    expect(text).toContain('CODE src/auth/login.ts:2-4 of 4');
  });

  it('overview lists counts and concepts', async () => {
    const out = await overviewQuery(brain);
    expect(out.text).toContain('shop @ worktree');
    expect(out.text).toContain('Autenticação [concept]');
  });

  it('search finds Portuguese summaries, accents folded', async () => {
    const out = await searchQuery(brain, 'autentica usuario');
    // The concept matches by name; the function matches through its Portuguese summary.
    const ids = (out.json as { results: { id: string }[] }).results.map((r) => r.id);
    expect(ids.slice(0, 2)).toEqual(['concept:autenticacao', symbolId('src/auth/login.ts', 'login')]);
    expect(out.text).toContain('login [function] (src/auth/login.ts:2)');
  });

  it('explain shows relationships', async () => {
    const out = await explainQuery(brain, 'src/auth/login.ts');
    expect(out.text).toContain('Part of: src/auth [module]');
    expect(out.text).toContain('Uses / imports (1):');
    expect(out.text).toContain('Used by / imports (1):');
  });

  it('impact lists dependents by depth', async () => {
    const out = await impactQuery(brain, 'Session');
    expect(out.text).toContain('may affect 2 node(s) in 2 file(s)');
    expect(out.text).toMatch(/Depth 1:\n {2}login \[function\]/);
    expect(out.text).toMatch(/Depth 2:\n {2}handleLogin \[function\]/);
  });

  it('path shows the chain', async () => {
    const out = await pathQuery(brain, 'handleLogin', 'Session');
    expect(out.text).toBe(
      [
        '"handleLogin" reaches "Session":',
        '  handleLogin [function] (src/api/routes.ts:2)',
        '  --calls--> login [function] (src/auth/login.ts:2)',
        '  --calls--> Session [class] (src/auth/session.ts:1)',
      ].join('\n'),
    );
  });

  it('neighbors shows directions', async () => {
    const out = await neighborsQuery(brain, 'login');
    expect(out.text).toContain('--> calls  Session [class]');
    expect(out.text).toContain('<-- calls  handleLogin [function]');
  });

  it('explains ambiguous and unknown references', async () => {
    await expect(explainQuery(brain, 'helper')).rejects.toThrow(QueryRefError);
    await expect(explainQuery(brain, 'helper')).rejects.toThrow(/symbol:src\/util\/a.ts#helper/);
    await expect(explainQuery(brain, 'nothing-here')).rejects.toThrow(/neuroplex search/);
  });
});
