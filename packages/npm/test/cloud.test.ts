import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildBrain } from '../src/brain/build.js';
import { parseBundle, brainFromBundle, BundleError, BUNDLE_FORMAT, BUNDLE_VERSION } from '../src/cloud/bundle.js';
import {
  CloudClient,
  CloudError,
  deleteCredentials,
  parseBrainRef,
  readCredentials,
  writeCredentials,
  type DeviceCode,
} from '../src/cloud/client.js';
import { packBrain } from '../src/cloud/pack.js';
import { brainFromStream, readBundle } from '../src/cloud/read.js';
import { fileId, symbolId } from '../src/graph/ids.js';
import { readGraph, serializeEdges, serializeNodes, writeGraph } from '../src/graph/jsonl.js';
import { connectRemoteMcp, remoteMcpJson } from '../src/install/claude.js';
import { BrainHandle, createServer } from '../src/mcp/server.js';
import { Brain } from '../src/query/brain.js';
import { askText } from '../src/query/compact.js';
import { scanProject } from '../src/scan/scan.js';

let root: string;
let project: string;
let brainDir: string;

const FILES: Record<string, string> = {
  'src/auth/session.ts': `export class Session {\n  refresh() { return this.validate(); }\n  validate() { return true; }\n}\n`,
  'src/auth/login.ts': `import { Session } from './session.js';\nexport function login(user: string) { const s = new Session(); s.refresh(); return user; }\n`,
  'src/api/routes.ts': `import { login } from '../auth/login.js';\nexport function handleLogin() { return login('x'); }\n`,
};

/** Unpacks a gzipped bundle into the brain the Cloud would serve. */
const unpack = (gzip: Buffer) => brainFromBundle(gunzipSync(gzip).toString('utf8'), 'cloud:test/shop');

async function connect(brain: Brain) {
  const server = await createServer(BrainHandle.of(brain), { readOnly: true });
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '1.0.0' });
  await Promise.all([server.connect(b), client.connect(a)]);
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    return { isError: result.isError === true, text: (result.content as { text: string }[])[0]!.text };
  };
  return { client, call };
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'neuroplex-cloud-'));
  project = join(root, 'shop');
  brainDir = join(root, 'shop-brain');
  for (const [path, content] of Object.entries(FILES)) {
    await mkdir(dirname(join(project, path)), { recursive: true });
    await writeFile(join(project, path), content);
  }
  await writeFile(join(project, 'credentials.json'), '{"password":"hunter2"}');
  await scanProject({ projectDir: project, brainDir });
  const graph = await readGraph(brainDir);
  graph.updateNode(symbolId('src/auth/login.ts', 'login'), { summary: 'Authenticates a user and opens a session.' });
  // A file named like a secrets store, as a scanner of config files would add it.
  graph.addNode({ id: fileId('credentials.json'), type: 'file', name: 'credentials.json', path: 'credentials.json' });
  await writeGraph(brainDir, graph);
  await buildBrain({ brainDir, obsidian: false });
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('brain bundles', () => {
  it('pack the graph and notes, without code or local state by default', async () => {
    const packed = await packBrain(brainDir);
    const files = parseBundle(gunzipSync(packed.gzip).toString('utf8'));
    expect([...files.keys()]).toEqual(expect.arrayContaining(['neuroplex.json', 'graph/nodes.jsonl', 'graph/edges.jsonl', 'notes/overview.md']));
    expect([...files.keys()].some((k) => k.startsWith('source/') || k.startsWith('.neuroplex') || k.startsWith('vault/'))).toBe(false);
    expect(packed.sourceFiles).toBe(0);
    expect(packed.notes).toBe(packed.files - 3);
  });

  it('load in memory and answer exactly like the brain on disk', async () => {
    const memory = unpack((await packBrain(brainDir)).gzip);
    const disk = await Brain.load(brainDir);
    expect(memory.inMemory).toBe(true);
    expect(memory.graph.nodeCount).toBe(disk.graph.nodeCount);
    expect(memory.graph.edgeCount).toBe(disk.graph.edgeCount);
    expect(await memory.listNotes()).toEqual(await disk.listNotes());
    // `ask` falls back gracefully when the code is not there; the map itself is identical.
    const strip = (t: string) => t.split('\n').filter((l) => !/^\s*\d+\s{2}/.test(l)).join('\n');
    expect(strip(await askText(memory, 'login session'))).toContain('Authenticates a user');
    expect(await memory.readNote('notes/overview.md')).toBe(await disk.readNote('notes/overview.md'));
    expect(await memory.readNote('notes/../neuroplex.json')).toBeUndefined();
    expect(await memory.readNote('graph/nodes.jsonl')).toBeUndefined();
  });

  it('carry the code with --with-source, leaving out files that may hold secrets', async () => {
    const packed = await packBrain(brainDir, { withSource: true });
    expect(packed.sourceFiles).toBe(3);
    expect(packed.skipped).toEqual([{ path: 'credentials.json', reason: 'may contain secrets' }]);
    const files = parseBundle(gunzipSync(packed.gzip).toString('utf8'));
    expect(files.get('source/src/auth/login.ts')).toBe(FILES['src/auth/login.ts']);
    expect(files.has('source/credentials.json')).toBe(false);
  });

  it('reject anything but brain files', () => {
    const bundle = (files: Record<string, string>, extra: Record<string, unknown> = {}) =>
      JSON.stringify({ format: BUNDLE_FORMAT, version: BUNDLE_VERSION, neuroplex: 'x', createdAt: '', files: { 'neuroplex.json': '{}', ...files }, ...extra });
    for (const path of ['../etc/passwd', 'source/../../x', '/abs', 'notes/a\\b.md', '.neuroplex/local.json', 'vault/x.md', 'notes/x.txt']) {
      expect(() => parseBundle(bundle({ [path]: 'x' })), path).toThrow(BundleError);
    }
    expect(() => parseBundle(bundle({}, { version: 99 }))).toThrow(/Unsupported bundle version/);
    expect(() => parseBundle('{"format":"zip"}')).toThrow(/Not a brain bundle/);
    expect(() => parseBundle('not json')).toThrow(BundleError);
    expect(parseBundle(bundle({ 'source/src/a.ts': 'x', 'notes/concepts/a.md': 'y' })).size).toBe(3);
  });
});

describe('MCP server on a pushed brain', () => {
  it('serves the read tools, the notes and its status from memory', async () => {
    const { client, call } = await connect(unpack((await packBrain(brainDir)).gzip));
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).not.toContain('submit_task');
    expect((await call('ask', { question: 'login' })).text).toContain('Authenticates a user');
    const status = await call('status');
    expect(status.text).toMatch(/\d+ nodes, \d+ edges, \d+ summarized, \d+ stale, \d+ pending tasks/);
    expect(status.text).not.toContain('auto-sync');
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri)).toContain('neuroplex://overview');
    const listed = await client.listResources();
    expect(listed.resources.length).toBeGreaterThan(0);
    await client.close();
  });

  it('explains how to include code when the brain was pushed without it', async () => {
    const { client, call } = await connect(unpack((await packBrain(brainDir)).gzip));
    const result = await call('source', { id: 'src/auth/login.ts#login' });
    expect(result.isError).toBe(true);
    expect(result.text).toContain('neuroplex push --with-source');
    await client.close();
  });

  it('shows code stored with the brain', async () => {
    const { client, call } = await connect(unpack((await packBrain(brainDir, { withSource: true })).gzip));
    const result = await call('source', { id: 'src/auth/login.ts#login' });
    expect(result.isError).toBe(false);
    expect(result.text).toContain('export function login');
    await client.close();
  });

  it('never offers enrichment on a brain held in memory', async () => {
    const brain = unpack((await packBrain(brainDir)).gzip);
    await expect(createServer(BrainHandle.of(brain), { enrich: true })).rejects.toThrow(/read-only/);
  });

  it('status on a brain on disk sums the pending tasks', async () => {
    const server = await createServer(brainDir);
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'test', version: '1.0.0' });
    await Promise.all([server.connect(b), client.connect(a)]);
    const result = await client.callTool({ name: 'status', arguments: {} });
    const text = (result.content as { text: string }[])[0]!.text;
    expect(text).toMatch(/\d+ pending tasks/);
    expect(text).not.toContain('[object Object]');
    await client.close();
  });
});

/** A fake Neuroplex Cloud: answers from a list of handlers and records the requests. */
function fakeCloud(handlers: ((req: { method: string; path: string; headers: Headers; body: Uint8Array }) => Response | undefined)[]) {
  const requests: { method: string; path: string; headers: Headers; body: Uint8Array }[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const body = init?.body ? (typeof init.body === 'string' ? new TextEncoder().encode(init.body) : (init.body as Uint8Array)) : new Uint8Array();
    const req = { method: init?.method ?? 'GET', path: url.pathname, headers: new Headers(init?.headers), body };
    requests.push(req);
    for (const h of handlers) {
      const res = h(req);
      if (res) return res;
    }
    return new Response('{"error":"not_found","message":"No such route"}', { status: 404 });
  }) as typeof fetch;
  return { impl, requests };
}

const json = (status: number, value: unknown) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });

describe('Neuroplex Cloud client', () => {
  it('signs in with a device code, waiting while the person confirms it', async () => {
    let polls = 0;
    const cloud = fakeCloud([
      (r) => (r.path === '/v1/auth/device' ? json(200, { device_code: 'dev', user_code: 'ABCD-1234', verification_uri: 'https://neuroplex.dev/device', expires_in: 600, interval: 1 }) : undefined),
      (r) => {
        if (r.path !== '/v1/auth/token') return undefined;
        polls++;
        if (polls === 1) return json(400, { error: 'authorization_pending' });
        if (polls === 2) return json(400, { error: 'slow_down' });
        return json(200, { token: 'npx_secret', login: 'murillo' });
      },
    ]);
    const client = new CloudClient('https://cloud.test', undefined, cloud.impl);
    const code = await client.startDeviceLogin();
    expect(code.user_code).toBe('ABCD-1234');
    const waits: number[] = [];
    const done = await client.waitForDeviceLogin(code, async (ms) => void waits.push(ms));
    expect(done).toEqual({ token: 'npx_secret', login: 'murillo' });
    expect(waits).toEqual([1000, 1000, 6000]);
    expect(JSON.parse(new TextDecoder().decode(cloud.requests.at(-1)!.body))).toEqual({ device_code: 'dev' });
  });

  it('stops when sign-in is denied or the code expires', async () => {
    const code: DeviceCode = { device_code: 'd', user_code: 'u', verification_uri: 'v', expires_in: 600, interval: 1 };
    const denied = new CloudClient('https://cloud.test', undefined, fakeCloud([() => json(400, { error: 'access_denied' })]).impl);
    await expect(denied.waitForDeviceLogin(code, async () => {})).rejects.toThrow(/denied/);
    const expired = new CloudClient('https://cloud.test', undefined, fakeCloud([() => json(400, { error: 'expired_token' })]).impl);
    await expect(expired.waitForDeviceLogin(code, async () => {})).rejects.toThrow(/expired/);
  });

  it('pushes the gzipped bundle with the token and reads the API errors', async () => {
    const cloud = fakeCloud([
      (r) =>
        r.method === 'PUT' && r.path === '/v1/brains/shop'
          ? json(200, { owner: 'murillo', name: 'shop', nodes: 3, edges: 2, bytes: r.body.length, created: true, mcpUrl: 'https://mcp.neuroplex.dev/murillo/shop', url: 'https://neuroplex.dev/app/murillo/shop' })
          : undefined,
      (r) => (r.path === '/v1/brains/murillo/big/keys' ? json(403, { error: 'plan_limit', message: 'Your plan allows 1 private brain.' }) : undefined),
      (r) => (r.path === '/v1/me' ? json(401, { error: 'unauthorized' }) : undefined),
    ]);
    const client = new CloudClient('https://cloud.test', 'tok', cloud.impl);
    const packed = await packBrain(brainDir);
    const pushed = await client.pushBrain('shop', packed.gzip);
    expect(pushed.mcpUrl).toBe('https://mcp.neuroplex.dev/murillo/shop');
    const req = cloud.requests[0]!;
    expect(req.headers.get('authorization')).toBe('Bearer tok');
    expect(req.headers.get('content-type')).toBe('application/gzip');
    expect(parseBundle(gunzipSync(req.body).toString('utf8')).has('neuroplex.json')).toBe(true);

    await expect(client.createKey('murillo', 'big', 'laptop')).rejects.toMatchObject({ status: 403, code: 'plan_limit', message: 'Your plan allows 1 private brain.' });
    await expect(client.me()).rejects.toThrow(/neuroplex login/);
    const offline = new CloudClient('https://cloud.test', 'tok', (async () => {
      throw new Error('ECONNREFUSED');
    }) as typeof fetch);
    await expect(offline.me()).rejects.toThrow(/Could not reach Neuroplex Cloud/);
  });

  it('parses brain references', () => {
    expect(parseBrainRef('murillo/shop')).toEqual({ owner: 'murillo', name: 'shop' });
    expect(parseBrainRef('shop', 'murillo')).toEqual({ owner: 'murillo', name: 'shop' });
    expect(() => parseBrainRef('shop')).toThrow(CloudError);
    expect(() => parseBrainRef('a/b/c', 'x')).toThrow(CloudError);
    expect(() => parseBrainRef('../etc', 'x')).toThrow(CloudError);
  });

  it('keeps the token in a file only this user can read', async () => {
    const previous = process.env.NEUROPLEX_HOME;
    process.env.NEUROPLEX_HOME = join(root, 'home');
    try {
      expect(await readCredentials()).toBeUndefined();
      const file = await writeCredentials({ url: 'https://cloud.test', token: 'tok', login: 'murillo' });
      expect(await readCredentials()).toEqual({ url: 'https://cloud.test', token: 'tok', login: 'murillo' });
      if (process.platform !== 'win32') expect((await stat(file)).mode & 0o777).toBe(0o600);
      expect(JSON.parse(await readFile(file, 'utf8')).token).toBe('tok');
      expect(await deleteCredentials()).toBe(true);
      expect(await readCredentials()).toBeUndefined();
      expect(await deleteCredentials()).toBe(false);
    } finally {
      if (previous === undefined) delete process.env.NEUROPLEX_HOME;
      else process.env.NEUROPLEX_HOME = previous;
    }
  });
});

describe('connecting a remote brain', () => {
  const remote = { name: 'neuroplex-shop', url: 'https://mcp.neuroplex.dev/murillo/shop', key: 'npk_secret' };

  it('never prints the key in the command it reports', async () => {
    const result = await connectRemoteMcp({ ...remote, dryRun: true });
    expect(result.how).toBe('claude mcp add --transport http --scope user neuroplex-shop https://mcp.neuroplex.dev/murillo/shop --header "Authorization: Bearer <key>"');
    expect(result.how).not.toContain('npk_secret');
  });

  it('prints a config for JSON-configured clients', () => {
    expect(JSON.parse(remoteMcpJson(remote))).toEqual({
      mcpServers: { 'neuroplex-shop': { type: 'http', url: remote.url, headers: { Authorization: 'Bearer npk_secret' } } },
    });
  });
});

describe('reading a bundle as a stream', () => {
  /** The bytes in chunks of `size`, so escapes, lines and UTF-8 characters are cut anywhere. */
  async function* chunks(json: string, size: number) {
    const bytes = Buffer.from(json, 'utf8');
    for (let i = 0; i < bytes.length; i += size) yield new Uint8Array(bytes.subarray(i, i + size));
  }
  const bundle = (files: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
    JSON.stringify({ format: BUNDLE_FORMAT, version: BUNDLE_VERSION, files: { 'neuroplex.json': '{}', ...files }, ...extra });

  it('loads the same brain as the JSON text, whatever the chunk size', async () => {
    const { gzip } = await packBrain(brainDir, { withSource: true });
    const json = gunzipSync(gzip).toString('utf8');
    const whole = brainFromBundle(json);
    for (const size of [1, 7, 4096, json.length * 2]) {
      const brain = await brainFromStream(chunks(json, size));
      expect(serializeNodes(brain.graph.nodes())).toBe(serializeNodes(whole.graph.nodes()));
      expect(serializeEdges(brain.graph.edges())).toBe(serializeEdges(whole.graph.edges()));
      expect(await brain.listNotes()).toEqual(await whole.listNotes());
      expect(await brain.readNote('notes/overview.md')).toBe(await whole.readNote('notes/overview.md'));
      expect(brain.storedSource('src/auth/login.ts')).toBe(FILES['src/auth/login.ts']);
      expect(await askText(brain, 'login session')).toBe(await askText(whole, 'login session'));
    }
  });

  it('keeps escapes and non-ASCII text cut between chunks', async () => {
    const note = 'aspas "x" \\ barra\n\u0001 autenticação 🧠 fim';
    // Every non-ASCII character also as an escape, surrogate pairs included.
    const escaped = bundle({ 'notes/a.md': note }).replace(/[^\x00-\x7f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
    for (const json of [bundle({ 'notes/a.md': note }), escaped]) {
      const { files } = await readBundle(chunks(json, 1));
      expect(Buffer.from(files.get('notes/a.md')!).toString('utf8')).toBe(note);
    }
  });

  it('accepts edges before nodes, and can leave the files out', async () => {
    const node = (id: string) => JSON.stringify({ id: `file:${id}`, type: 'file', name: id, path: id });
    const json = bundle({
      'graph/edges.jsonl': '{"from":"file:a.ts","to":"file:b.ts","type":"imports"}\n',
      'graph/nodes.jsonl': `${node('a.ts')}\n${node('b.ts')}`,
      'source/a.ts': 'x',
    });
    const contents = await readBundle(chunks(json, 5), { keepFiles: false });
    expect([contents.graph.nodeCount, contents.graph.edgeCount, contents.hasSource, contents.files.size]).toEqual([2, 1, true, 0]);
  });

  it('refuses what is not a bundle', async () => {
    const good = bundle({ 'notes/a.md': 'x' });
    const bad: [string, RegExp][] = [
      ['', /Not a brain bundle/],
      ['not json', /Not a brain bundle/],
      ['{"format":"zip"}', /Not a brain bundle/],
      [good.slice(0, -3), /ends too early/],
      [`${good} x`, /Not a brain bundle/],
      [bundle({}, { version: 99 }), /Unsupported bundle version/],
      [`{"format":"${BUNDLE_FORMAT}","version":1}`, /no files/],
      [`{"format":"${BUNDLE_FORMAT}","version":1,"files":{}}`, /no neuroplex.json/],
      [bundle({ '../evil': 'x' }), /Unexpected file/],
      [bundle({ 'notes/a.md': 5 }), /not text/],
      [good.replace('"notes/a.md"', '"neuroplex.json"'), /twice/],
      [bundle({ 'graph/nodes.jsonl': '{}\n' }), /graph\/nodes\.jsonl:1/],
    ];
    for (const [json, error] of bad) await expect(readBundle(chunks(json, 3)), json.slice(0, 80)).rejects.toThrow(error);
  });
});
