import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { diffImpact } from '../src/diff/diff.js';
import { diffMarkdown, diffText, isQuiet } from '../src/diff/report.js';

let dir: string;
const run = (...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'core.autocrlf=false', ...args], { cwd: dir, encoding: 'utf8', windowsHide: true }).trim();
const put = async (files: Record<string, string>) => {
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), text);
  }
};
const edit = async (path: string, from: string, to: string) => {
  const text = await readFile(join(dir, path), 'utf8');
  expect(text).toContain(from);
  await writeFile(join(dir, path), text.replace(from, to));
};
const diff = (projectDir = dir) => diffImpact({ projectDir, base: 'main' });

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'neuroplex-difftest-'));
  run('init', '-q', '-b', 'main');
  await put({
    'app/db.py': 'class Store:\n    size = 1\n    def load(self):\n        return 1\n    def save(self):\n        return 2\n\ndef connect():\n    return Store()\n',
    'app/users.py': 'from app.db import connect\n\ndef find_user(id):\n    return connect()\n',
    'app/routes.py': 'from app.users import find_user\n\n@router.get("/users/{id}")\ndef read_user(id):\n    return find_user(id)\n',
    'tests/test_users.py': 'from app.users import find_user\n\ndef test_find():\n    find_user(1)\n',
  });
  run('add', '-A');
  run('commit', '-qm', 'first');
  run('switch', '-qc', 'feature');
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe('diffImpact', () => {
  it('reports what depends on a changed function, committed or not, and writes nothing', async () => {
    await edit('app/db.py', 'return Store()', 'return Store(retry=True)');
    const status = run('status', '--porcelain');
    const report = await diff();
    expect(report.changed.map((c) => [c.name, c.reaches])).toEqual([['connect', 3]]);
    expect(report.affected.map((a) => [a.name, a.depth, a.test, a.http])).toEqual([
      ['find_user', 1, false, undefined],
      ['read_user', 2, false, 'GET /users/{id}'],
      ['test_find', 2, true, undefined],
    ]);
    expect(report.files).toBe(3);
    expect(run('status', '--porcelain')).toBe(status);
    run('commit', '-qam', 'change');
    expect((await diff()).affected).toHaveLength(3);
  });

  it('blames the method, not its class, and ignores formatting', async () => {
    await edit('app/db.py', 'return 1', 'return 10');
    await edit('app/users.py', '    return connect()', '\n    return connect()   ');
    expect((await diff()).changed.map((c) => c.name)).toEqual(['Store.load']);
  });

  it('leaves out code that is part of the change', async () => {
    await edit('app/db.py', 'return Store()', 'return Store(1)');
    await edit('app/users.py', 'return connect()', 'return connect() or None');
    const report = await diff();
    expect(report.changed.map((c) => c.name).sort()).toEqual(['connect', 'find_user']);
    expect(report.affected.map((a) => a.name)).toEqual(['read_user', 'test_find']);
  });

  it('warns about removed code that is still used, but not when it moved or its users changed', async () => {
    await put({ 'app/users.py': '# empty\n' });
    await edit('tests/test_users.py', 'find_user(1)', 'pass');
    const report = await diff();
    expect(report.removed.map((r) => [r.name, r.stillUsedBy.map((u) => u.name)])).toEqual([['find_user', ['read_user']]]);

    await put({ 'app/people.py': 'from app.db import connect\n\ndef find_user(id):\n    return connect()\n' });
    await edit('app/routes.py', 'app.users', 'app.people');
    run('add', '-A');
    const moved = await diff();
    expect([moved.removed, moved.added]).toEqual([[], 0]);
  });

  it('follows renamed files', async () => {
    await rename(join(dir, 'app/users.py'), join(dir, 'app/people.py'));
    await edit('app/routes.py', 'app.users', 'app.people');
    await edit('tests/test_users.py', 'app.users', 'app.people');
    run('add', '-A');
    const report = await diff();
    expect([report.changed, report.removed, report.added, isQuiet(report)]).toEqual([[], [], 0, true]);
  });

  it('works in a subfolder and compares with the point where the branch started', async () => {
    run('switch', '-q', 'main');
    await edit('app/users.py', 'return connect()', 'return None');
    run('commit', '-qam', 'later on main');
    run('switch', '-q', 'feature');
    await edit('app/db.py', 'return 2', 'return 3');
    expect((await diff(join(dir, 'app'))).changed.map((c) => [c.name, c.path])).toEqual([['Store.save', 'db.py']]);
  });

  it('explains an unknown base', async () => {
    await expect(diffImpact({ projectDir: dir, base: 'nope' })).rejects.toThrow('Unknown branch or commit "nope"');
  });
});

describe('diff reports', () => {
  it('renders text and Markdown with links', async () => {
    await edit('app/db.py', 'return Store()', 'return Store(1)');
    const report = await diff();
    expect(diffText(report)).toContain('GET /users/{id}  read_user (app/routes.py:3)');
    const md = diffMarkdown(report, { linkBase: 'https://github.com/o/r/blob/abc' });
    expect(md).toContain('reaches **3 places in 3 files**, including 1 endpoint and 1 test.');
    expect(md).toContain('- `GET /users/{id}`: [`read_user`](https://github.com/o/r/blob/abc/app/routes.py#L3)');
  });

  it('keeps text from the code inside code spans', async () => {
    await edit('app/routes.py', '/users/{id}', '/`</details>@someone`');
    run('commit', '-qam', 'x');
    run('branch', '-f', 'main');
    await edit('app/db.py', 'return Store()', 'return Store(1)');
    expect(diffMarkdown(await diff())).toContain('- `GET / </details>@someone`: `read_user`');
  });

  it('says so when nothing depends on the change', async () => {
    await put({ 'app/new.py': 'def fresh():\n    pass\n' });
    const report = await diff();
    expect(isQuiet(report)).toBe(true);
    expect(diffText(report)).toBe('Nothing outside the change was found to depend on it. Functions, classes and routes: 1 new.');
  });
});
