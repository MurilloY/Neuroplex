import { chmod, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { VERSION } from '../version.js';

/**
 * Client for Neuroplex Cloud (the hosted, shareable brains). The CLI signs in
 * with a device code, pushes brain bundles and creates the per-person keys MCP
 * clients use. API: `/v1/...` on `NEUROPLEX_CLOUD_URL` (default https://api.neuroplex.dev).
 */

export const DEFAULT_CLOUD_URL = 'https://api.neuroplex.dev';

export class CloudError extends Error {
  override name = 'CloudError';
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

// ── Credentials (~/.neuroplex/credentials.json) ─────────────────────

export interface Credentials {
  url: string;
  token: string;
  /** The account the token belongs to (GitHub login). */
  login: string;
}

/** `~/.neuroplex` (or `$NEUROPLEX_HOME`): per-user settings, separate from any brain. */
export function neuroplexHome(): string {
  return process.env.NEUROPLEX_HOME || join(homedir(), '.neuroplex');
}

export const credentialsFile = (): string => join(neuroplexHome(), 'credentials.json');

export async function readCredentials(): Promise<Credentials | undefined> {
  try {
    const value = JSON.parse(await readFile(credentialsFile(), 'utf8')) as Partial<Credentials>;
    return value.url && value.token && value.login ? (value as Credentials) : undefined;
  } catch {
    return undefined;
  }
}

/** Saves the token readable only by this user. */
export async function writeCredentials(credentials: Credentials): Promise<string> {
  const file = credentialsFile();
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(credentials, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  await chmod(file, 0o600).catch(() => undefined); // an existing file keeps its mode on write
  return file;
}

export async function deleteCredentials(): Promise<boolean> {
  const existed = (await readCredentials()) !== undefined;
  await rm(credentialsFile(), { force: true });
  return existed;
}

/** The Cloud URL: `$NEUROPLEX_CLOUD_URL`, then the one signed in to, then the default. */
export function cloudUrl(credentials?: Credentials): string {
  return (process.env.NEUROPLEX_CLOUD_URL || credentials?.url || DEFAULT_CLOUD_URL).replace(/\/+$/, '');
}

/** A client signed in with the saved token, or `$NEUROPLEX_CLOUD_TOKEN` (for CI). */
export async function signedInClient(): Promise<CloudClient> {
  const saved = await readCredentials();
  const token = process.env.NEUROPLEX_CLOUD_TOKEN || saved?.token;
  if (!token) throw new CloudError('Not signed in to Neuroplex Cloud: run `neuroplex login` first.');
  return new CloudClient(cloudUrl(saved), token);
}

// ── API ─────────────────────────────────────────────────────────────

export interface DeviceCode {
  device_code: string;
  user_code: string;
  verification_uri: string;
  verification_uri_complete?: string;
  expires_in: number;
  interval: number;
}

export interface Account {
  login: string;
  plan: string;
}

export interface PushedBrain {
  owner: string;
  name: string;
  nodes: number;
  edges: number;
  bytes: number;
  /** True when this push created the brain. */
  created: boolean;
  mcpUrl: string;
  /** Where to manage the brain in the browser. */
  url: string;
}

export interface BrainKey {
  owner: string;
  name: string;
  /** Secret Bearer token for this person and brain. Shown once. */
  key: string;
  mcpUrl: string;
}

export class CloudClient {
  constructor(
    readonly url: string,
    private readonly token?: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private async request<T>(method: string, path: string, body?: string | Uint8Array, contentType = 'application/json'): Promise<T> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': `neuroplex-cli/${VERSION}`,
    };
    if (body !== undefined) headers['Content-Type'] = contentType;
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.url}${path}`, { method, headers, ...(body !== undefined && { body }) });
    } catch (err) {
      throw new CloudError(`Could not reach Neuroplex Cloud at ${this.url}: ${(err as Error).message}`);
    }
    const text = await res.text();
    let data: unknown;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = undefined;
    }
    if (!res.ok) {
      const err = (data ?? {}) as { error?: string; message?: string };
      const message =
        res.status === 401
          ? 'Your Neuroplex Cloud session expired or was revoked: run `neuroplex login` again.'
          : err.message || `Neuroplex Cloud answered ${res.status} ${res.statusText}`.trim();
      throw new CloudError(message, res.status, err.error);
    }
    if (data === undefined) throw new CloudError(`Neuroplex Cloud sent an invalid response (${res.status}).`, res.status);
    return data as T;
  }

  startDeviceLogin(): Promise<DeviceCode> {
    return this.request<DeviceCode>('POST', '/v1/auth/device', '{}');
  }

  /**
   * Waits until the person approves the device code in the browser (RFC 8628 polling),
   * and returns the new token and account.
   */
  async waitForDeviceLogin(code: DeviceCode, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<{ token: string; login: string }> {
    let interval = Math.max(1, code.interval) * 1000;
    const deadline = Date.now() + code.expires_in * 1000;
    while (Date.now() < deadline) {
      await sleep(interval);
      try {
        return await this.request<{ token: string; login: string }>('POST', '/v1/auth/token', JSON.stringify({ device_code: code.device_code }));
      } catch (err) {
        if (!(err instanceof CloudError) || err.status !== 400) throw err;
        if (err.code === 'authorization_pending') continue;
        if (err.code === 'slow_down') {
          interval += 5000;
          continue;
        }
        if (err.code === 'access_denied') throw new CloudError('Sign-in was denied in the browser.');
        if (err.code === 'expired_token') break;
        throw err;
      }
    }
    throw new CloudError('The sign-in code expired: run `neuroplex login` again.');
  }

  me(): Promise<Account> {
    return this.request<Account>('GET', '/v1/me');
  }

  /** Uploads a gzipped brain bundle as `<your account>/<name>`, creating or replacing it. */
  pushBrain(name: string, gzip: Uint8Array): Promise<PushedBrain> {
    return this.request<PushedBrain>('PUT', `/v1/brains/${encodeURIComponent(name)}`, gzip, 'application/gzip');
  }

  /** Creates this person's key for a brain they own or were invited to. */
  createKey(owner: string, name: string, label: string): Promise<BrainKey> {
    return this.request<BrainKey>(
      'POST',
      `/v1/brains/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/keys`,
      JSON.stringify({ label }),
    );
  }
}

/** Parses `owner/name`; a bare `name` means the signed-in account's brain. */
export function parseBrainRef(ref: string, login?: string): { owner: string; name: string } {
  const parts = ref.split('/');
  const valid = (s: string | undefined) => !!s && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(s);
  if (parts.length === 1 && valid(parts[0]) && login) return { owner: login, name: parts[0]! };
  if (parts.length === 2 && valid(parts[0]) && valid(parts[1])) return { owner: parts[0]!, name: parts[1]! };
  throw new CloudError(`"${ref}" is not a brain: use owner/name, as shown by \`neuroplex push\`.`);
}
