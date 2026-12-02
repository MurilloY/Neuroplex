import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { serveHttp, type HttpServer } from '../src/mcp/http.js';
import { scanProject } from '../src/scan/scan.js';

const TOKEN = 'test-token-0123456789';
const silent = () => {};

let root: string;
let project: string;
let brain: string;
let server: HttpServer;
const clients: Client[] = [];

async function put(files: Record<string, string>): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(project, path)), { recursive: true });
    await writeFile(join(project, path), content);
  }
}

async function connect(url: string, token: string | undefined = TOKEN): Promise<Client> {
  const transport = new StreamableHTTPClientTransport(new URL(url), {
    ...(token !== undefined && { requestInit: { headers: { Authorization: `Bearer ${token}` } } }),
  });
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(transport);
  clients.push(client);
  return client;
}

async function call(client: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  const text = (result.content as { type: string; text: string }[])[0]!.text;
  return text;
}

const post = (url: string, headers: Record<string, string> = {}, body = '{}') =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers },
    body,
  });

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'neuroplex-http-'));
  project = join(root, 'shop');
  brain = join(root, 'shop-brain');
  await put({
    'src/auth/session.ts': `export class Session {\n  refresh() { return true; }\n}\n`,
    'src/auth/login.ts': `import { Session } from './session.js';\nexport function login() { return new Session(); }\n`,
  });
  await scanProject({ projectDir: project, brainDir: brain });
  server = await serveHttp({ brainDir: brain, port: 0, token: TOKEN, log: silent });
});

afterAll(async () => {
  await Promise.all(clients.map((c) => c.close().catch(() => {})));
  await server?.close();
  await rm(root, { recursive: true, force: true });
});

describe('HTTP MCP server', () => {
  it('reports its URL on the bound port', () => {
    expect(server.port).toBeGreaterThan(0);
    expect(server.url).toBe(`http://127.0.0.1:${server.port}/mcp`);
  });

  it('lists the tools read-only by default and answers real calls', async () => {
    const client = await connect(server.url);
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name);
    expect(names).toContain('overview');
    expect(names).toContain('ask');
    expect(names).not.toContain('pending_tasks');
    expect(names).not.toContain('submit_task');

    const overview = await call(client, 'overview');
    expect(overview).toMatch(/^shop /);
    expect(overview).toContain('2 file');

    const search = await call(client, 'search', { query: 'session refresh' });
    expect(search).toMatch(/^1\. Session\.refresh \[method\]/);
  });

  it('exposes the enrichment tools with allowWrite', async () => {
    const writable = await serveHttp({ brainDir: brain, port: 0, token: TOKEN, allowWrite: true, log: silent });
    try {
      const client = await connect(writable.url);
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name)).toEqual(expect.arrayContaining(['pending_tasks', 'submit_task']));
      await client.close();
    } finally {
      await writable.close();
    }
  });

  it('rejects requests without or with a wrong token', async () => {
    const missing = await post(server.url);
    expect(missing.status).toBe(401);
    expect(missing.headers.get('www-authenticate')).toMatch(/^Bearer/);

    const wrong = await post(server.url, { Authorization: 'Bearer nope' });
    expect(wrong.status).toBe(401);

    await expect(connect(server.url, 'wrong-token')).rejects.toThrow();
  });

  it('serves /health without auth and without sensitive data', async () => {
    const res = await fetch(new URL('/health', server.url));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true, project: 'shop', indexedCommit: null, version: expect.any(String) });
  });

  it('answers 405 for GET/DELETE /mcp and 404 elsewhere', async () => {
    const auth = { Authorization: `Bearer ${TOKEN}` };
    expect((await fetch(server.url, { headers: auth })).status).toBe(405);
    expect((await fetch(server.url, { method: 'DELETE', headers: auth })).status).toBe(405);
    expect((await fetch(new URL('/nope', server.url))).status).toBe(404);
  });

  it('rejects invalid JSON and oversized bodies without crashing', async () => {
    const auth = { Authorization: `Bearer ${TOKEN}` };
    expect((await post(server.url, auth, '{not json')).status).toBe(400);
    expect((await post(server.url, auth, 'x'.repeat(5 * 1024 * 1024))).status).toBe(413);
    expect((await fetch(new URL('/health', server.url))).status).toBe(200);
  });

  it('refuses to start on a non-local host without a token', async () => {
    await expect(serveHttp({ brainDir: brain, host: '0.0.0.0', port: 0, log: silent })).rejects.toThrow(
      /set a token for non-local hosts/,
    );
  });

  it('allows no auth only with an explicit empty token', async () => {
    await expect(serveHttp({ brainDir: brain, port: 0, log: silent })).rejects.toThrow(/token is required/);
    const open = await serveHttp({ brainDir: brain, port: 0, token: '', log: silent });
    try {
      const client = await connect(open.url, undefined);
      expect(await call(client, 'overview')).toMatch(/^shop /);
      await client.close();
    } finally {
      await open.close();
    }

    const logs: string[] = [];
    const exposed = await serveHttp({ brainDir: brain, host: '0.0.0.0', port: 0, token: '', log: (m) => logs.push(m) });
    await exposed.close();
    expect(logs.join('\n')).toMatch(/WARNING: auth is disabled/);
  });

  it('serves concurrent clients', async () => {
    const [a, b] = await Promise.all([connect(server.url), connect(server.url)]);
    const results = await Promise.all([
      ...Array.from({ length: 5 }, () => call(a!, 'search', { query: 'login' })),
      ...Array.from({ length: 5 }, () => call(b!, 'overview')),
    ]);
    expect(results.slice(0, 5).every((r) => r.startsWith('1. login '))).toBe(true);
    expect(results.slice(5).every((r) => r.startsWith('shop '))).toBe(true);
  });

  it('reloads the shared brain after a rescan', async () => {
    const client = await connect(server.url);
    await put({ 'src/auth/logout.ts': `export function logout() {}\n` });
    await scanProject({ projectDir: project, brainDir: brain });
    expect(await call(client, 'explain', { id: 'logout' })).toMatch(/^logout \[function\] src\/auth\/logout\.ts/);
  });

  it('frees the port on close()', async () => {
    const temp = await serveHttp({ brainDir: brain, port: 0, token: TOKEN, log: silent });
    const client = await connect(temp.url);
    await client.listTools();
    await temp.close();
    await new Promise<void>((resolve, reject) => {
      const probe = createNetServer();
      probe.once('error', reject);
      probe.listen(temp.port, '127.0.0.1', () => probe.close(() => resolve()));
    });
  });
});
