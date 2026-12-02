import { indexedVersion } from '../config/config.js';
import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { startAutoSync, type AutoSync } from '../sync/sync.js';
import { VERSION } from '../version.js';
import { BrainHandle, createServer } from './server.js';

export interface HttpServeOptions {
  brainDir: string;
  /** Default 3333; 0 picks a free port. */
  port?: number;
  /** Default '127.0.0.1'. */
  host?: string;
  /** Bearer token. Required; '' explicitly disables auth (warned about on non-loopback hosts). */
  token?: string;
  /** Default false: the server is read-only (no `submit_task`). */
  allowWrite?: boolean;
  /** Default: console.error. */
  log?: (msg: string) => void;
}

export interface HttpServer {
  url: string;
  port: number;
  close(): Promise<void>;
}

export const DEFAULT_PORT = 3333;
export const DEFAULT_HOST = '127.0.0.1';
const MAX_BODY_BYTES = 4 * 1024 * 1024;

export class HttpServeError extends Error {
  override name = 'HttpServeError';
}

/**
 * Serves a brain over MCP Streamable HTTP for a team (docs/DEPLOY.md).
 *
 * Stateless: every POST /mcp gets its own McpServer + transport, all sharing
 * one loaded BrainHandle, which still hot-reloads when the brain's files change
 * (after a scan or an auto-sync). No session state means any replica or
 * restart can answer any request.
 */
export async function serveHttp(options: HttpServeOptions): Promise<HttpServer> {
  const host = options.host ?? DEFAULT_HOST;
  const log = options.log ?? ((msg: string) => console.error(`neuroplex: ${msg}`));
  const readOnly = !options.allowWrite;
  const checkToken = tokenChecker(host, options.token, log);

  const handle = await BrainHandle.load(options.brainDir);
  let allowedHosts: string[] | undefined;

  const handleMcp = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return sendJson(res, 405, rpcError(-32000, 'Method not allowed: this server is stateless, use POST.'));
    }
    if (!checkToken(req.headers.authorization)) {
      res.setHeader('WWW-Authenticate', 'Bearer realm="neuroplex"');
      return sendJson(res, 401, rpcError(-32001, 'Unauthorized: send "Authorization: Bearer <token>".'));
    }

    let body: unknown;
    try {
      body = JSON.parse(await readBody(req));
    } catch (err) {
      if (err instanceof BodyTooLargeError) return sendJson(res, 413, rpcError(-32000, err.message));
      return sendJson(res, 400, rpcError(-32700, 'Parse error: invalid JSON body.'));
    }

    const server = await createServer(handle, { readOnly, enrich: !readOnly });
    // No `sessionIdGenerator` = stateless mode (exactOptionalPropertyTypes forbids spelling it `undefined`).
    const transport = new StreamableHTTPServerTransport({
      enableJsonResponse: true,
      ...(allowedHosts && { enableDnsRebindingProtection: true, allowedHosts }),
    });
    res.on('close', () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  };

  const handleHealth = async (res: ServerResponse): Promise<void> => {
    const brain = await handle.get();
    sendJson(res, 200, {
      ok: true,
      project: brain.config.source.name,
      indexedCommit: indexedVersion(brain.config),
      version: VERSION,
    });
  };

  const http = createHttpServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    const route = path === '/mcp' ? handleMcp(req, res)
      : path === '/health' && (req.method === 'GET' || req.method === 'HEAD') ? handleHealth(res)
      : Promise.resolve(sendJson(res, 404, { error: 'Not found. The MCP endpoint is /mcp.' }));
    route.catch((err: unknown) => {
      log(`request ${req.method} ${path} failed: ${(err as Error).message}`);
      if (!res.headersSent) sendJson(res, 500, rpcError(-32603, 'Internal server error.'));
      else res.end();
    });
  });
  http.on('clientError', (_err, socket) => socket.destroy());

  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(options.port ?? DEFAULT_PORT, host, () => {
      http.off('error', reject);
      resolve();
    });
  });
  http.on('error', (err) => log(`http server error: ${err.message}`));

  const port = (http.address() as AddressInfo).port;
  // On loopback, reject requests whose Host is not us (DNS rebinding from a browser).
  if (isLoopback(host)) allowedHosts = ['127.0.0.1', 'localhost', '[::1]'].map((h) => `${h}:${port}`);
  const url = `http://${host.includes(':') ? `[${host}]` : host}:${port}/mcp`;
  // 0.0.0.0 / :: means "every interface": show how others reach it instead of the bind address.
  const wildcard = host === '0.0.0.0' || host === '::';
  const where = wildcard ? `http://<this-machine>:${port}/mcp (listening on all interfaces)` : url;
  log(
    `serving brain ${handle.dir} at ${where} (${readOnly ? 'read-only' : 'read-write'}, ` +
      `${options.token ? 'token auth' : 'NO auth'})`,
  );

  const sync = maybeStartSync(handle, log);

  return {
    url,
    port,
    close: () =>
      new Promise<void>((resolve, reject) => {
        sync?.stop();
        http.close((err) => (err ? reject(err) : resolve()));
        http.closeAllConnections();
      }),
  };
}

/** Validates the token setting up front and returns a constant-time checker. */
function tokenChecker(
  host: string,
  token: string | undefined,
  log: (msg: string) => void,
): (header: string | undefined) => boolean {
  if (token === undefined) {
    throw new HttpServeError(
      isLoopback(host)
        ? 'A token is required: pass --token (or NEUROPLEX_TOKEN), or an empty token to disable auth.'
        : `Refusing to serve on ${host} without auth: set a token for non-local hosts (--token or NEUROPLEX_TOKEN).`,
    );
  }
  if (token === '') {
    // An explicit opt-out, e.g. a container on a private network (NEUROPLEX_ALLOW_NO_AUTH).
    if (!isLoopback(host)) log(`WARNING: auth is disabled on ${host}; anyone who can reach this port can read the brain`);
    return () => true;
  }
  const expected = digest(token);
  return (header) => {
    const match = /^Bearer\s+(.+)$/i.exec(header ?? '');
    // Hashing first makes both buffers the same length, so the compare leaks nothing about the token's length.
    return match !== null && timingSafeEqual(digest(match[1]!.trim()), expected);
  };
}

function maybeStartSync(handle: BrainHandle, log: (msg: string) => void): AutoSync | undefined {
  const { source, sync } = handle.current.config;
  if (!sync.autoSync) return undefined;
  if (!source.remote) {
    log('auto-sync is on but source.remote is not set; not syncing');
    return undefined;
  }
  log(`auto-sync on: following ${source.branch} of ${source.remote} every ${sync.intervalMinutes} min`);
  return startAutoSync(handle.dir, log);
}

export function isLoopback(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, '').toLowerCase();
  return h === 'localhost' || h === '::1' || /^127(\.\d{1,3}){3}$/.test(h);
}

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

const rpcError = (code: number, message: string) => ({ jsonrpc: '2.0', error: { code, message }, id: null });

function sendJson(res: ServerResponse, status: number, value: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));
}

class BodyTooLargeError extends Error {}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new BodyTooLargeError(`Request body exceeds ${MAX_BODY_BYTES / 1024 / 1024} MB.`));
        req.removeAllListeners('data');
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
