import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VERSION } from '../src/version.js';

describe('VERSION', () => {
  it('matches package.json (bump both on release)', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
    expect(VERSION).toBe(pkg.version);
  });

  it('matches server.json, the entry in the MCP Registry', () => {
    const read = (file: string) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
    const pkg = read('package.json') as { name: string; mcpName: string };
    const server = read('server.json') as { name: string; description: string; version: string; packages: { identifier: string; version: string }[] };
    expect(server.name).toBe(pkg.mcpName);
    expect(server.version).toBe(VERSION);
    expect(server.packages.map((p) => [p.identifier, p.version])).toEqual([[pkg.name, VERSION]]);
    expect(server.description.length).toBeLessThanOrEqual(100); // the registry's limit
  });
});
