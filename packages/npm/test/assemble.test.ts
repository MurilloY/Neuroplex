import { describe, expect, it } from 'vitest';
import { Graph } from '../src/graph/graph.js';
import { conceptId, fileId, moduleId, packageId, PROJECT_ID, symbolId } from '../src/graph/ids.js';
import { impact } from '../src/query/queries.js';
import { assembleGraph, type ScannedFile } from '../src/scan/assemble.js';
import { extractSource } from '../src/scan/extract.js';
import { mergeSemantic } from '../src/scan/merge.js';
import type { LanguageId } from '../src/scan/types.js';

async function scanned(files: Record<string, string>): Promise<ScannedFile[]> {
  return Promise.all(
    Object.entries(files).map(async ([path, source]) => {
      const language: LanguageId = path.endsWith('.py') ? 'python' : path.endsWith('.tsx') ? 'tsx' : 'typescript';
      return { path, language, source, extraction: await extractSource(source, language) };
    }),
  );
}

const assemble = async (files: Record<string, string>) =>
  assembleGraph(await scanned(files), { projectName: 'demo', provenance: 'scan@abc1234' });

const TS_PROJECT = {
  'src/index.ts': `export * from './models/user.js';\nexport { save as persist } from './db/store.js';\n`,
  'src/models/user.ts': [
    `import { save } from '../db/store.js';`,
    `import * as log from '../util/log.js';`,
    `import { z } from 'zod';`,
    `export class Base { touch() {} }`,
    `export class User extends Base {`,
    `  rename(name: string) { this.touch(); save(this); log.info(name); Base.create(); }`,
    `}`,
  ].join('\n'),
  'src/db/store.ts': `import { User } from '../models/user.js';\nexport function save(u: User) { return u; }\n`,
  'src/util/log.ts': `export function info(msg: string) { console.log(msg); }\n`,
  'src/app.ts': `import { User, persist } from './index.js';\nexport function main() { new User(); persist(); }\n`,
};

describe('assembleGraph: structure', () => {
  it('builds project → modules → files → symbols', async () => {
    const g = await assemble(TS_PROJECT);
    expect(g.getNode(PROJECT_ID)?.name).toBe('demo');
    expect(g.hasEdge(PROJECT_ID, 'contains', moduleId('src'))).toBe(true);
    expect(g.hasEdge(moduleId('src'), 'contains', moduleId('src/models'))).toBe(true);
    expect(g.hasEdge(moduleId('src/models'), 'contains', fileId('src/models/user.ts'))).toBe(true);
    expect(g.hasEdge(fileId('src/models/user.ts'), 'contains', symbolId('src/models/user.ts', 'User'))).toBe(true);
    // Methods hang off their class.
    expect(
      g.hasEdge(symbolId('src/models/user.ts', 'User'), 'contains', symbolId('src/models/user.ts', 'User.rename')),
    ).toBe(true);
  });

  it('records language, hashes, ranges, provenance and exported tags', async () => {
    const g = await assemble(TS_PROJECT);
    const file = g.getNode(fileId('src/models/user.ts'))!;
    expect(file).toMatchObject({ language: 'typescript', provenance: { structural: 'scan@abc1234' } });
    expect(file.hash).toMatch(/^sha256:[0-9a-f]{64}$/);
    const user = g.getNode(symbolId('src/models/user.ts', 'User'))!;
    expect(user).toMatchObject({ kind: 'class', range: { start: 5, end: 7 }, tags: ['exported'] });
    expect(user.hash).toMatch(/^sha256:/);
    expect(g.getNode(moduleId('src'))?.hash).toMatch(/^sha256:/);
  });

  it('links imports to files and packages and aggregates module dependencies', async () => {
    const g = await assemble(TS_PROJECT);
    const user = fileId('src/models/user.ts');
    expect(g.hasEdge(user, 'imports', fileId('src/db/store.ts'))).toBe(true);
    expect(g.hasEdge(user, 'imports', packageId('zod'))).toBe(true);
    expect(g.getNode(packageId('zod'))?.type).toBe('package');
    expect(g.getEdge(moduleId('src/models'), 'depends_on', moduleId('src/db'))?.props).toEqual({ imports: 1 });
    expect(g.hasEdge(moduleId('src/db'), 'depends_on', moduleId('src/models'))).toBe(true);
  });
});

describe('assembleGraph: calls and heritage', () => {
  it('resolves local, this, imported, namespace and re-exported calls', async () => {
    const g = await assemble(TS_PROJECT);
    const rename = symbolId('src/models/user.ts', 'User.rename');
    expect(g.hasEdge(rename, 'calls', symbolId('src/models/user.ts', 'Base.touch'))).toBe(false); // this.touch is on Base, not User
    expect(g.hasEdge(rename, 'calls', symbolId('src/db/store.ts', 'save'))).toBe(true);
    expect(g.hasEdge(rename, 'calls', symbolId('src/util/log.ts', 'info'))).toBe(true);

    const main = symbolId('src/app.ts', 'main');
    // `User` via `export *`, `persist` via `export { save as persist }`.
    expect(g.hasEdge(main, 'calls', symbolId('src/models/user.ts', 'User'))).toBe(true);
    expect(g.hasEdge(main, 'calls', symbolId('src/db/store.ts', 'save'))).toBe(true);
  });

  it('links extends to the base class', async () => {
    const g = await assemble(TS_PROJECT);
    expect(
      g.hasEdge(symbolId('src/models/user.ts', 'User'), 'extends', symbolId('src/models/user.ts', 'Base')),
    ).toBe(true);
  });

  it('resolves Python imports, self calls and submodule imports', async () => {
    const g = await assemble({
      'app/__init__.py': 'from .models import User\n',
      'app/models.py': 'class Base:\n    pass\n\nclass User(Base):\n    def save(self):\n        self.validate()\n    def validate(self):\n        pass\n',
      'app/services/__init__.py': '',
      'app/services/users.py': 'from app import User\nfrom app import models\nimport os\n\ndef create():\n    u = User()\n    models.Base()\n    return os.getcwd()\n',
    });
    const create = symbolId('app/services/users.py', 'create');
    expect(g.hasEdge(create, 'calls', symbolId('app/models.py', 'User'))).toBe(true); // via __init__ re-export
    expect(g.hasEdge(create, 'calls', symbolId('app/models.py', 'Base'))).toBe(true); // `from app import models`
    expect(g.hasEdge(fileId('app/services/users.py'), 'imports', fileId('app/models.py'))).toBe(true);
    expect(g.hasEdge(fileId('app/services/users.py'), 'imports', packageId('os'))).toBe(true);
    expect(
      g.hasEdge(symbolId('app/models.py', 'User.save'), 'calls', symbolId('app/models.py', 'User.validate')),
    ).toBe(true);
    expect(g.hasEdge(symbolId('app/models.py', 'User'), 'extends', symbolId('app/models.py', 'Base'))).toBe(true);
  });

  it('records the line of the first call so callees can be ordered', async () => {
    const g = await assemble({
      'a.ts': 'export function main() {\n  second();\n  first();\n  second();\n}\nfunction first() {}\nfunction second() {}\n',
    });
    const main = symbolId('a.ts', 'main');
    expect(g.getEdge(main, 'calls', symbolId('a.ts', 'second'))?.props).toEqual({ line: 2 });
    expect(g.getEdge(main, 'calls', symbolId('a.ts', 'first'))?.props).toEqual({ line: 3 });
  });

  it('attributes calls inside CLI command handlers to a route symbol', async () => {
    const g = await assemble({
      'cli.ts': "import { run } from './run.js';\nprogram.command('scan').action(async () => {\n  await run();\n});\n",
      'run.ts': 'export async function run() {}\n',
    });
    expect(g.getNode(symbolId('cli.ts', 'command:scan'))?.kind).toBe('route');
    expect(g.hasEdge(symbolId('cli.ts', 'command:scan'), 'calls', symbolId('run.ts', 'run'))).toBe(true);
  });

  it('never creates self-calls or edges to unknown symbols', async () => {
    const g = await assemble({ 'a.ts': 'export function f() { f(); g(); unknown.x(); }\n' });
    expect(g.outgoing(symbolId('a.ts', 'f'), ['calls'])).toEqual([]);
    expect(g.hasEdge(PROJECT_ID, 'contains', fileId('a.ts'))).toBe(true); // root files hang off the project
  });
});

describe('mergeSemantic', () => {
  it('keeps AI knowledge, flags changed nodes as stale and keeps concepts', async () => {
    const before = await assemble({ 'src/a.ts': 'export function f() { return 1; }\nexport function g() {}\n' });
    const f = symbolId('src/a.ts', 'f');
    const g = symbolId('src/a.ts', 'g');
    before.updateNode(f, { summary: 'Returns one.', tags: ['exported', 'math'], provenance: { structural: 'scan@abc1234', semantic: 'ai@abc1234' } });
    before.updateNode(g, { summary: 'Does nothing.' });
    before.addNode({ id: conceptId('Math'), type: 'concept', name: 'Math' });
    before.addEdge({ from: f, to: conceptId('Math'), type: 'implements_concept' });

    const after = await assemble({ 'src/a.ts': 'export function f() { return 2; }\nexport function g() {}\n' });
    const { graph, kept, stale } = mergeSemantic(before, after);

    expect(graph.getNode(f)).toMatchObject({
      summary: 'Returns one.',
      stale: true,
      tags: ['exported', 'math'],
      provenance: { structural: 'scan@abc1234', semantic: 'ai@abc1234' },
    });
    expect(graph.getNode(g)).toMatchObject({ summary: 'Does nothing.', stale: false });
    expect(graph.hasEdge(f, 'implements_concept', conceptId('Math'))).toBe(true);
    expect({ kept, stale }).toEqual({ kept: 3, stale: 1 });
  });

  it('drops semantic edges whose endpoints disappeared', async () => {
    const before = await assemble({ 'a.ts': 'export function f() {}\n' });
    before.addNode({ id: conceptId('X'), type: 'concept', name: 'X' });
    before.addEdge({ from: symbolId('a.ts', 'f'), to: conceptId('X'), type: 'implements_concept' });
    const { graph } = mergeSemantic(before, await assemble({ 'a.ts': 'export function renamed() {}\n' }));
    expect(graph.hasNode(conceptId('X'))).toBe(true);
    expect(graph.incoming(conceptId('X'))).toEqual([]);
  });

  it('is a no-op for a brand-new brain', async () => {
    const fresh = await assemble({ 'a.ts': 'export function f() {}\n' });
    const { graph, kept } = mergeSemantic(new Graph(), fresh);
    expect(graph.nodeCount).toBe(fresh.nodeCount);
    expect(kept).toBe(0);
  });
});

describe('assembleGraph: C# minimal API mounts', () => {
  const csharp = async (files: Record<string, string>) =>
    assembleGraph(
      await Promise.all(
        Object.entries(files).map(async ([path, source]) => ({
          path,
          language: 'csharp' as const,
          source,
          extraction: await extractSource(source, 'csharp'),
        })),
      ),
      { projectName: 'demo', provenance: 'scan@abc1234' },
    );

  const ENDPOINTS = [
    'public static class OrderEndpoints',
    '{',
    '    public static void MapOrders(this IEndpointRouteBuilder app)',
    '    {',
    '        app.MapGet("/orders", (IOrderService svc) => svc.List());',
    '        app.MapGroup("/items").MapAdmin();',
    '        app.MapDelete("/orders/{id}", Handlers.Delete);',
    '    }',
    '    public static void MapAdmin(this RouteGroupBuilder g) => g.MapPost("", Create);',
    '    static void Create() { }',
    '}',
    'public static class Handlers { public static void Delete(int id) { } }',
  ].join('\n');

  it('prefixes routes with the group their method is mounted on, in another file', async () => {
    const g = await csharp({
      'Program.cs': 'public static class Program { public static void Main(WebApplication app) { app.MapGroup("/api").MapOrders(); } }',
      'OrderEndpoints.cs': ENDPOINTS,
    });
    const routes = [...g.nodes()]
      .filter((n) => n.kind === 'route')
      .map((n) => n.name)
      .sort();
    expect(routes).toEqual(['DELETE /api/orders/{id}', 'GET /api/orders', 'POST /api/items']);
    const handlers = g.outgoing(symbolId('OrderEndpoints.cs', 'DELETE /api/orders/{id}'), ['calls']).map((e) => e.to);
    expect(handlers).toEqual([symbolId('OrderEndpoints.cs', 'Handlers.Delete')]);
    const created = g.outgoing(symbolId('OrderEndpoints.cs', 'POST /api/items'), ['calls']).map((e) => e.to);
    expect(created).toEqual([symbolId('OrderEndpoints.cs', 'OrderEndpoints.Create')]);
  });

  it('keeps relative paths when a method is mounted under two prefixes', async () => {
    const g = await csharp({
      'Program.cs': [
        'public static class Program { public static void Main(WebApplication app) {',
        '  app.MapGroup("/api").MapOrders();',
        '  app.MapGroup("/v2").MapOrders();',
        '} }',
      ].join('\n'),
      'OrderEndpoints.cs': ENDPOINTS,
    });
    expect(g.getNode(symbolId('OrderEndpoints.cs', 'GET /orders'))).toBeDefined();
  });
});

describe('assembleGraph: FastAPI dependencies', () => {
  it('reaches the routes behind an Annotated alias, without linking plain type annotations', async () => {
    const g = await assemble({
      'app/models.py': 'class User: ...\n',
      'app/deps.py': [
        'from app.models import User',
        'def get_db(): ...',
        'SessionDep = Annotated[Session, Depends(get_db)]',
        'def get_user(db: SessionDep) -> User: ...',
        'CurrentUser = Annotated[User, Depends(get_user)]',
      ].join('\n'),
      'app/routes.py': [
        'from app import deps',
        'from app.deps import CurrentUser',
        'from app.models import User',
        '@router.get("/me")',
        'def me(user: CurrentUser): ...',
        '@router.post("/users")',
        'def create(db: deps.SessionDep, body: User): ...',
      ].join('\n'),
    });
    const db = g.getNode(symbolId('app/deps.py', 'get_db'))!;
    expect(impact(g, db, 5).affected.map((a) => a.name)).toEqual(['SessionDep', 'get_user', 'create', 'CurrentUser', 'me']);
    expect(g.incoming(symbolId('app/models.py', 'User'), ['calls'])).toEqual([]);
  });
});
