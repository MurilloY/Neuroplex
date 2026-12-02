import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { connectMcp, installSkills, skillsSource, writeGuidance } from '../src/install/claude.js';

let root: string;
const savedConfigDir = process.env.CLAUDE_CONFIG_DIR;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'neuroplex-install-'));
  process.env.CLAUDE_CONFIG_DIR = join(root, 'claude-home'); // never touch the real ~/.claude
});

afterEach(async () => {
  if (savedConfigDir === undefined) delete process.env.CLAUDE_CONFIG_DIR;
  else process.env.CLAUDE_CONFIG_DIR = savedConfigDir;
  await rm(root, { recursive: true, force: true });
});

describe('installSkills', () => {
  it('finds the skills in the repository checkout', async () => {
    expect(await readFile(join(skillsSource(), 'neuroplex', 'SKILL.md'), 'utf8')).toContain('name: neuroplex');
  });

  it('installs every skill for the user', async () => {
    const result = await installSkills('user');
    expect(result).toEqual({ target: join(root, 'claude-home', 'skills'), skills: ['neuroplex', 'neuroplex-update'] });
    expect(await readFile(join(result.target, 'neuroplex-update', 'SKILL.md'), 'utf8')).toContain('name: neuroplex-update');
  });

  it('installs into a project and replaces older copies', async () => {
    const project = join(root, 'app');
    const old = join(project, '.claude', 'skills', 'neuroplex');
    await mkdir(old, { recursive: true });
    await writeFile(join(old, 'SKILL.md'), 'old version');
    const result = await installSkills('project', project);
    expect(result.target).toBe(join(project, '.claude', 'skills'));
    expect(await readFile(join(old, 'SKILL.md'), 'utf8')).toContain('# Neuroplex: build the project');
  });
});

describe('connectMcp', () => {
  it('adds a portable, relative server entry to the project .mcp.json, keeping other servers', async () => {
    const project = join(root, 'shop');
    await mkdir(project);
    await writeFile(join(project, '.mcp.json'), JSON.stringify({ mcpServers: { other: { command: 'x' } } }));

    const result = await connectMcp({ brainDir: join(root, 'shop-brain'), projectName: 'Shop', scope: 'project', projectDir: project });
    expect(result).toMatchObject({ name: 'neuroplex-shop', scope: 'project', done: true });
    expect(JSON.parse(await readFile(join(project, '.mcp.json'), 'utf8'))).toEqual({
      mcpServers: {
        other: { command: 'x' },
        'neuroplex-shop': { command: 'npx', args: ['-y', 'neuroplex', 'serve', '--brain', '../shop-brain'] },
      },
    });
  });

  it('creates .mcp.json when missing and refuses to overwrite an invalid one', async () => {
    const project = join(root, 'app');
    await mkdir(project);
    await connectMcp({ brainDir: join(root, 'b'), projectName: 'app', scope: 'project', projectDir: project });
    expect(Object.keys(JSON.parse(await readFile(join(project, '.mcp.json'), 'utf8')).mcpServers)).toEqual(['neuroplex-app']);

    await writeFile(join(project, '.mcp.json'), '{ broken');
    await expect(
      connectMcp({ brainDir: join(root, 'b'), projectName: 'app', scope: 'project', projectDir: project }),
    ).rejects.toThrow(/not valid JSON/);
  });

  it('dry run for the user scope only describes the claude command', async () => {
    const result = await connectMcp({ brainDir: join(root, 'my brain'), projectName: 'My App', scope: 'user', dryRun: true });
    expect(result.done).toBe(false);
    expect(result.how).toMatch(/^claude mcp add --scope user neuroplex-my-app -- .+ serve --brain ".+my brain"$/);
  });
});

describe('project guidance', () => {
  it('adds a CLAUDE.md block once, keeps the rest of the file, and refreshes it', async () => {
    const project = join(root, 'app');
    await mkdir(project);
    await writeFile(join(project, 'CLAUDE.md'), '# My rules\n\nUse tabs.\n');
    await writeGuidance(project, 'neuroplex-app');
    await writeGuidance(project, 'neuroplex-app');
    const text = await readFile(join(project, 'CLAUDE.md'), 'utf8');
    expect(text.startsWith('# My rules\n\nUse tabs.\n\n<!-- neuroplex:start -->')).toBe(true);
    expect(text.match(/neuroplex:start/g)).toHaveLength(1);
    expect(text).toContain('`neuroplex-app` MCP server');
    await writeGuidance(project, 'neuroplex-renamed');
    expect(await readFile(join(project, 'CLAUDE.md'), 'utf8')).toContain('`neuroplex-renamed`');
  });

  it('creates CLAUDE.md when missing', async () => {
    const project = join(root, 'fresh');
    await mkdir(project);
    await writeGuidance(project, 'neuroplex-fresh');
    expect(await readFile(join(project, 'CLAUDE.md'), 'utf8')).toMatch(/^<!-- neuroplex:start -->\n## Neuroplex brain/);
  });
});
