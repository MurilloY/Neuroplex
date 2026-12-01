import { describe, expect, it } from 'vitest';
import {
  conceptId,
  fileId,
  flowId,
  isValidId,
  moduleId,
  normalizePath,
  packageId,
  parseId,
  slugify,
  symbolId,
} from '../src/graph/ids.js';

describe('normalizePath', () => {
  it('converts Windows separators and strips ./ and trailing slashes', () => {
    expect(normalizePath('.\\src\\auth\\')).toBe('src/auth');
    expect(normalizePath('./src//auth/login.ts')).toBe('src/auth/login.ts');
  });

  it('rejects absolute paths and parent traversal', () => {
    expect(() => normalizePath('/etc/passwd')).toThrow(/relative/);
    expect(() => normalizePath('C:\\code\\app')).toThrow(/relative/);
    expect(() => normalizePath('src/../secret')).toThrow(/\.\./);
  });
});

describe('slugify', () => {
  it('builds lowercase dash-separated slugs, removing accents', () => {
    expect(slugify('User Authentication')).toBe('user-authentication');
    expect(slugify('  Pagamento e Cobrança!  ')).toBe('pagamento-e-cobranca');
  });

  it('rejects names without any slug characters', () => {
    expect(() => slugify('!!!')).toThrow();
  });
});

describe('ID builders', () => {
  it('builds every ID type', () => {
    expect(moduleId('src/auth')).toBe('module:src/auth');
    expect(fileId('src\\auth\\login.ts')).toBe('file:src/auth/login.ts');
    expect(symbolId('src/auth/session.ts', 'Session.refresh')).toBe(
      'symbol:src/auth/session.ts#Session.refresh',
    );
    expect(packageId('@scope/name')).toBe('package:@scope/name');
    expect(conceptId('Authentication')).toBe('concept:authentication');
    expect(flowId('Checkout Flow')).toBe('flow:checkout-flow');
  });

  it('rejects invalid symbol and package names', () => {
    expect(() => symbolId('a.ts', '')).toThrow();
    expect(() => symbolId('we#ird.ts', 'a')).toThrow();
    expect(() => packageId('has space')).toThrow();
  });
});

describe('parseId', () => {
  it('round-trips every ID type', () => {
    expect(parseId('project')).toEqual({ type: 'project', key: '' });
    expect(parseId('module:src/auth')).toEqual({ type: 'module', key: 'src/auth' });
    expect(parseId('symbol:src/a.ts#A.b')).toEqual({ type: 'symbol', key: 'src/a.ts', symbol: 'A.b' });
    expect(parseId(symbolId('src/q.ts', 'Queue.#drain'))).toEqual({
      type: 'symbol',
      key: 'src/q.ts',
      symbol: 'Queue.#drain',
    });
    expect(parseId('package:@scope/name')).toEqual({ type: 'package', key: '@scope/name' });
    expect(parseId('flow:checkout')).toEqual({ type: 'flow', key: 'checkout' });
  });

  it('rejects malformed IDs', () => {
    for (const bad of ['', 'module', 'module:', 'unknown:x', 'symbol:a.ts', 'symbol:#x', ':x']) {
      expect(() => parseId(bad), bad).toThrow();
    }
  });

  it('isValidId checks the expected type', () => {
    expect(isValidId('file:a.ts')).toBe(true);
    expect(isValidId('file:a.ts', 'file')).toBe(true);
    expect(isValidId('file:a.ts', 'module')).toBe(false);
    expect(isValidId('nope')).toBe(false);
  });
});
