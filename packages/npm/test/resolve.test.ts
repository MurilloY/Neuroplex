import { describe, expect, it } from 'vitest';
import { ImportResolver, packageName } from '../src/scan/resolve.js';

describe('packageName', () => {
  it('keeps scopes and drops subpaths', () => {
    expect(packageName('react')).toBe('react');
    expect(packageName('react-dom/client')).toBe('react-dom');
    expect(packageName('@scope/pkg/sub/path')).toBe('@scope/pkg');
    expect(packageName('node:fs/promises')).toBe('node:fs');
  });
});

describe('TypeScript / JavaScript', () => {
  const r = new ImportResolver([
    'src/index.ts',
    'src/util.ts',
    'src/components/Button.tsx',
    'src/lib/index.ts',
    'src/legacy.js',
    'src/esm.mts',
  ]);
  const ts = (from: string, spec: string) => r.resolve(from, 'typescript', spec);

  it('resolves relative imports with or without extensions', () => {
    expect(ts('src/index.ts', './util')).toEqual({ kind: 'file', path: 'src/util.ts' });
    expect(ts('src/index.ts', './components/Button')).toEqual({ kind: 'file', path: 'src/components/Button.tsx' });
    expect(ts('src/index.ts', './legacy.js')).toEqual({ kind: 'file', path: 'src/legacy.js' });
  });

  it('maps NodeNext `.js`/`.mjs` specifiers to TypeScript sources', () => {
    expect(ts('src/index.ts', './util.js')).toEqual({ kind: 'file', path: 'src/util.ts' });
    expect(ts('src/index.ts', './esm.mjs')).toEqual({ kind: 'file', path: 'src/esm.mts' });
  });

  it('resolves directory index files and parent paths', () => {
    expect(ts('src/index.ts', './lib')).toEqual({ kind: 'file', path: 'src/lib/index.ts' });
    expect(ts('src/components/Button.tsx', '../util')).toEqual({ kind: 'file', path: 'src/util.ts' });
  });

  it('resolves `@/` and `~/` aliases against src/', () => {
    expect(ts('src/components/Button.tsx', '@/util')).toEqual({ kind: 'file', path: 'src/util.ts' });
    expect(ts('src/index.ts', '~/lib')).toEqual({ kind: 'file', path: 'src/lib/index.ts' });
  });

  it('treats bare specifiers as packages and drops unresolvable relative ones', () => {
    expect(ts('src/index.ts', 'react-dom/client')).toEqual({ kind: 'package', name: 'react-dom' });
    expect(ts('src/index.ts', './missing')).toBeUndefined();
    expect(ts('src/index.ts', '../../outside')).toBeUndefined();
  });
});

describe('Python', () => {
  const r = new ImportResolver([
    'app/__init__.py',
    'app/models.py',
    'app/api/__init__.py',
    'app/api/routes.py',
    'src/lib/__init__.py',
    'src/lib/core.py',
    'scripts/helper.py',
    'scripts/run.py',
    'main.py',
  ]);
  const py = (from: string, spec: string) => r.resolve(from, 'python', spec);

  it('resolves absolute imports from the project root', () => {
    expect(py('main.py', 'app.models')).toEqual({ kind: 'file', path: 'app/models.py' });
    expect(py('main.py', 'app')).toEqual({ kind: 'file', path: 'app/__init__.py' });
    expect(py('main.py', 'app.api')).toEqual({ kind: 'file', path: 'app/api/__init__.py' });
  });

  it('resolves absolute imports from a src/ layout', () => {
    expect(py('main.py', 'lib.core')).toEqual({ kind: 'file', path: 'src/lib/core.py' });
  });

  it('resolves sibling script modules in non-package folders', () => {
    expect(py('scripts/run.py', 'helper')).toEqual({ kind: 'file', path: 'scripts/helper.py' });
  });

  it('resolves relative imports', () => {
    expect(py('app/api/routes.py', '..models')).toEqual({ kind: 'file', path: 'app/models.py' });
    expect(py('app/api/routes.py', '.')).toEqual({ kind: 'file', path: 'app/api/__init__.py' });
    expect(py('app/models.py', '.api.routes')).toEqual({ kind: 'file', path: 'app/api/routes.py' });
    expect(py('main.py', '..x')).toBeUndefined();
  });

  it('treats unknown modules as packages named after their top level', () => {
    expect(py('main.py', 'os.path')).toEqual({ kind: 'package', name: 'os' });
    expect(py('main.py', 'numpy')).toEqual({ kind: 'package', name: 'numpy' });
  });
});

describe('aliases in a monorepo', () => {
  it('resolves `@/` against the importing app\'s own src/', () => {
    const r = new ImportResolver(['frontend/src/client/index.ts', 'frontend/src/routes/items.tsx', 'src/client/index.ts']);
    expect(r.resolve('frontend/src/routes/items.tsx', 'tsx', '@/client')).toEqual({ kind: 'file', path: 'frontend/src/client/index.ts' });
    expect(r.resolve('src/x.ts', 'typescript', '@/client')).toEqual({ kind: 'file', path: 'src/client/index.ts' });
  });
});
