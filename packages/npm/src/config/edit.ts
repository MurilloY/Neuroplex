import { resolve } from 'node:path';
import { ConfigError, loadConfig, writeConfig, type NeuroplexConfig } from './config.js';

/** Keys that `neuroplex config set` may change (the rest is managed by Neuroplex). */
export const EDITABLE_KEYS = [
  'source.name',
  'source.remote',
  'source.branch',
  'source.subdir',
  'scan.include',
  'scan.exclude',
  'scan.languages',
  'enrich.language',
  'sync.autoSync',
  'sync.intervalMinutes',
  'sync.autoCommit',
  'sync.autoPush',
] as const;

/** `true` → boolean, `5` → number, `["a"]` → array; anything that is not JSON stays a string. */
export function parseValue(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/** Sets one config key (e.g. `sync.autoSync`) and validates the whole config before saving. */
export async function setConfigValue(brainDir: string, key: string, raw: string): Promise<NeuroplexConfig> {
  if (!(EDITABLE_KEYS as readonly string[]).includes(key)) {
    throw new ConfigError(`"${key}" cannot be set. Editable keys: ${EDITABLE_KEYS.join(', ')}`);
  }
  const dir = resolve(brainDir);
  const config = structuredClone(await loadConfig(dir)) as unknown as Record<string, Record<string, unknown>>;
  const [section, field] = key.split('.') as [string, string];
  config[section] = { ...config[section], [field]: parseValue(raw) };
  return writeConfig(dir, config as unknown as NeuroplexConfig);
}

/** Reads one config key, or the whole config when `key` is omitted. */
export async function getConfigValue(brainDir: string, key?: string): Promise<unknown> {
  const config = (await loadConfig(resolve(brainDir))) as unknown as Record<string, Record<string, unknown>>;
  if (!key) return config;
  const [section, field] = key.split('.') as [string, string | undefined];
  return field === undefined ? config[section] : config[section]?.[field];
}
