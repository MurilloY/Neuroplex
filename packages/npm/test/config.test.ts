import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CONFIG_SCHEMA_URL,
  ConfigError,
  createConfig,
  loadConfig,
  parseConfig,
  writeConfig,
} from '../src/config/config.js';
import { renderSchema, SCHEMA_PATH } from '../scripts/generate-schema.js';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'neuroplex-config-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('defaults', () => {
  it('fills every default from a minimal config', () => {
    expect(createConfig({ source: { name: 'my-app' } })).toEqual({
      version: 1,
      source: { name: 'my-app', branch: 'main' },
      scan: { include: ['**/*'], exclude: [], languages: 'auto' },
      enrich: { language: 'auto' },
      sync: { autoSync: false, intervalMinutes: 5, autoCommit: true, autoPush: false },
    });
  });

  it('auto-sync is off by default', () => {
    expect(createConfig({ source: { name: 'x' } }).sync.autoSync).toBe(false);
  });

  it('keeps explicit values and fills the rest of a partial block', () => {
    const config = createConfig({
      source: { name: 'x', remote: 'https://github.com/a/b.git', branch: 'develop' },
      sync: { autoSync: true, intervalMinutes: 15 },
    });
    expect(config.source.branch).toBe('develop');
    expect(config.sync).toEqual({ autoSync: true, intervalMinutes: 15, autoCommit: true, autoPush: false });
  });
});

describe('validation', () => {
  it('requires source.remote when auto-sync is on', () => {
    expect(() => createConfig({ source: { name: 'x' }, sync: { autoSync: true } })).toThrow(
      /source\.remote is required/,
    );
  });

  it('requires autoCommit for autoPush', () => {
    expect(() =>
      createConfig({ source: { name: 'x' }, sync: { autoCommit: false, autoPush: true } }),
    ).toThrow(/autoPush requires/);
  });

  it('rejects bad values with a readable error', () => {
    const cases: unknown[] = [
      {},
      { version: 2, source: { name: 'x' } },
      { version: 1, source: { name: '' } },
      { version: 1, source: { name: 'x', indexedCommit: 'not-a-sha' } },
      { version: 1, source: { name: 'x' }, sync: { intervalMinutes: 0 } },
      { version: 1, source: { name: 'x' }, scan: { languages: [] } },
    ];
    for (const value of cases) {
      expect(() => parseConfig(value), JSON.stringify(value)).toThrow(ConfigError);
    }
  });
});

describe('file I/O', () => {
  it('round-trips through neuroplex.json and adds $schema', async () => {
    const written = await writeConfig(dir, {
      version: 1,
      source: { name: 'my-app', remote: 'https://github.com/acme/my-app.git', indexedCommit: 'a1b2c3d' },
      sync: { autoSync: true },
    });
    const raw = JSON.parse(await readFile(join(dir, 'neuroplex.json'), 'utf8'));
    expect(raw.$schema).toBe(CONFIG_SCHEMA_URL);
    expect(Object.keys(raw)[0]).toBe('$schema');
    expect(await loadConfig(dir)).toEqual(written);
  });

  it('explains a missing or malformed file', async () => {
    await expect(loadConfig(dir)).rejects.toThrow(/No brain in .*neuroplex scan/);
    await writeFile(join(dir, 'neuroplex.json'), '{ nope');
    await expect(loadConfig(dir)).rejects.toThrow(/not valid JSON/);
  });
});

describe('JSON schema', () => {
  it('committed schema/neuroplex.schema.json is up to date (run `npm run schema`)', async () => {
    expect(await readFile(SCHEMA_PATH, 'utf8')).toBe(renderSchema());
  });

  it('documents auto-sync with its default', () => {
    const schema = JSON.parse(renderSchema());
    const autoSync = schema.properties.sync.properties.autoSync;
    expect(autoSync).toMatchObject({ type: 'boolean', default: false });
    expect(schema.required).toEqual(['version', 'source']);
  });
});
