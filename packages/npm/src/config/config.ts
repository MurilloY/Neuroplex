import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';

/**
 * Schema of `neuroplex.json`, the committed config at the root of every brain
 * (docs/ARCHITECTURE.md §6.1). `schema/neuroplex.schema.json` is generated from
 * this file with `npm run schema`; never edit the JSON schema by hand.
 */

export const CONFIG_FILE = 'neuroplex.json';
export const CONFIG_VERSION = 1;
export const CONFIG_SCHEMA_URL =
  'https://raw.githubusercontent.com/MurilloY/Neuroplex/main/schema/neuroplex.schema.json';

const gitSha = z.string().regex(/^[0-9a-f]{7,64}$/, 'must be a git commit SHA');

export const SourceSchema = z
  .object({
    name: z.string().min(1).describe('Name of the source project.'),
    remote: z
      .string()
      .min(1)
      .optional()
      .describe('Git remote URL of the source project. Required for auto-sync.'),
    branch: z.string().min(1).default('main').describe('Branch the brain tracks.'),
    subdir: z
      .string()
      .min(1)
      .regex(/^(?!\/)(?!.*\.\.)[^\\]+$/, 'must be a relative POSIX path inside the repository')
      .optional()
      .describe('Folder of the project inside its git repository, when it is not the repository root.'),
    indexedCommit: gitSha
      .optional()
      .describe('Source commit the brain was last built from. Managed by Neuroplex.'),
  })
  .describe('The project this brain describes.');

/** One repository of a multi-repo brain (e.g. backend, frontend, worker). */
export const RepoSchema = z
  .object({
    name: z
      .string()
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, 'letters, digits, ".", "_" and "-" only')
      .describe('Short name; also the top-level folder of this repository in the graph (e.g. "backend").'),
    remote: z.string().min(1).optional().describe('Git remote URL. Required for auto-sync.'),
    branch: z.string().min(1).default('main').describe('Branch to track.'),
    subdir: z
      .string()
      .min(1)
      .regex(/^(?!\/)(?!.*\.\.)[^\\]+$/, 'must be a relative POSIX path inside the repository')
      .optional()
      .describe('Folder of the project inside the repository, when it is not the root.'),
    indexedCommit: gitSha.optional().describe('Commit the brain was last built from. Managed by Neuroplex.'),
  })
  .describe('A repository included in this brain.');

export const ScanSchema = z
  .object({
    include: z
      .array(z.string().min(1))
      .default(['**/*'])
      .describe('Glob patterns of files to scan.'),
    exclude: z
      .array(z.string().min(1))
      .default([])
      .describe('Glob patterns to skip, on top of .gitignore.'),
    languages: z
      .union([z.literal('auto'), z.array(z.string().min(1)).min(1)])
      .default('auto')
      .describe('"auto" to detect languages, or an explicit list such as ["typescript", "python"].'),
  })
  .describe('What to scan in the source project.');

export const SyncSchema = z
  .object({
    autoSync: z
      .boolean()
      .default(false)
      .describe('Keep the brain in sync with the tracked branch while `neuroplex serve` runs.'),
    intervalMinutes: z
      .number()
      .int()
      .min(1)
      .max(1440)
      .default(5)
      .describe('How often auto-sync checks the tracked branch for new commits.'),
    autoCommit: z.boolean().default(true).describe('Commit brain changes after each sync.'),
    autoPush: z.boolean().default(false).describe('Push the brain repository after committing.'),
  })
  .describe('Auto-sync settings (docs/ARCHITECTURE.md §9).');

export const EnrichSchema = z
  .object({
    language: z
      .string()
      .min(1)
      .default('auto')
      .describe(
        'Language for AI-written summaries and notes, e.g. "English" or "Portuguese (Brazil)". "auto" = the main language of the project\'s docs and comments.',
      ),
  })
  .describe('AI enrichment settings.');

export const NeuroplexConfigSchema = z
  .object({
    $schema: z.string().optional(),
    version: z.literal(CONFIG_VERSION).describe('Config format version.'),
    source: SourceSchema,
    repos: z
      .array(RepoSchema)
      .optional()
      .describe(
        'Multi-repo brain: the repositories it covers. When set, `source` only names the system and each repository is a top-level folder in the graph.',
      ),
    scan: ScanSchema.prefault({}),
    enrich: EnrichSchema.prefault({}),
    sync: SyncSchema.prefault({}),
  })
  .superRefine((config, ctx) => {
    if (config.repos) {
      const names = config.repos.map((r) => r.name.toLowerCase());
      names.forEach((n, i) => {
        if (names.indexOf(n) !== i) {
          ctx.addIssue({ code: 'custom', path: ['repos', i, 'name'], message: `duplicate repository name "${n}"` });
        }
      });
      if (config.sync.autoSync) {
        config.repos.forEach((r, i) => {
          if (!r.remote) {
            ctx.addIssue({
              code: 'custom',
              path: ['repos', i, 'remote'],
              message: `repos[${i}].remote is required when sync.autoSync is true`,
            });
          }
        });
      }
    } else if (config.sync.autoSync && !config.source.remote) {
      ctx.addIssue({
        code: 'custom',
        path: ['source', 'remote'],
        message: 'source.remote is required when sync.autoSync is true',
      });
    }
    if (config.sync.autoPush && !config.sync.autoCommit) {
      ctx.addIssue({
        code: 'custom',
        path: ['sync', 'autoPush'],
        message: 'sync.autoPush requires sync.autoCommit to be true',
      });
    }
  })
  .describe('Neuroplex brain configuration (neuroplex.json).');

export type NeuroplexConfig = z.output<typeof NeuroplexConfigSchema>;
export type NeuroplexConfigInput = z.input<typeof NeuroplexConfigSchema>;

/**
 * What the brain reflects, for freshness reporting: the full indexed commit of a
 * single-repo brain, or `backend@d27b2cb, frontend@9ab657e, docs@local` for a
 * multi-repo brain (`local` = scanned from a folder that is not a git repository).
 * `null` when nothing has been indexed from git.
 */
export function indexedVersion(config: NeuroplexConfig): string | null {
  if (!config.repos) return config.source.indexedCommit ?? null;
  if (!config.repos.length) return null;
  return config.repos.map((r) => `${r.name}@${r.indexedCommit?.slice(0, 7) ?? 'local'}`).join(', ');
}

/** Short label for commit messages and provenance: `a1b2c3d`, `repos` or `worktree`. */
export function versionLabel(config: NeuroplexConfig): string {
  if (config.repos) return 'repos';
  return config.source.indexedCommit?.slice(0, 7) ?? 'worktree';
}

export class ConfigError extends Error {
  override name = 'ConfigError';
}

/** The folder has no brain yet. */
export class NoBrainError extends ConfigError {}

/** Validates a raw config object and fills in defaults. */
export function parseConfig(value: unknown, source = CONFIG_FILE): NeuroplexConfig {
  const result = NeuroplexConfigSchema.safeParse(value);
  if (!result.success) {
    throw new ConfigError(`Invalid ${source}:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

/** Builds a complete config from the minimum input, e.g. `{ source: { name: 'my-app' } }`. */
export function createConfig(input: Omit<NeuroplexConfigInput, 'version'>): NeuroplexConfig {
  return parseConfig({ ...input, version: CONFIG_VERSION });
}

/** Reads and validates `<brainDir>/neuroplex.json`. */
export async function loadConfig(brainDir: string): Promise<NeuroplexConfig> {
  const path = join(brainDir, CONFIG_FILE);
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new NoBrainError(
        `No brain in ${brainDir} (no ${CONFIG_FILE} found). Create one first: npx neuroplex scan <project> --brain "${brainDir}"`,
      );
    }
    throw err;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    throw new ConfigError(`${path} is not valid JSON: ${(err as Error).message}`);
  }
  return parseConfig(raw, path);
}

/** Validates and writes `<brainDir>/neuroplex.json` (with `$schema` for editor autocomplete). */
export async function writeConfig(brainDir: string, config: NeuroplexConfigInput): Promise<NeuroplexConfig> {
  const parsed = parseConfig(config);
  const { $schema: _ignored, ...rest } = parsed;
  const output = { $schema: CONFIG_SCHEMA_URL, ...rest };
  await mkdir(brainDir, { recursive: true });
  await writeFile(join(brainDir, CONFIG_FILE), JSON.stringify(output, null, 2) + '\n', 'utf8');
  return { ...parsed, $schema: CONFIG_SCHEMA_URL };
}

/** JSON Schema for `neuroplex.json`, describing the input format (defaults are optional). */
export function configJsonSchema(): Record<string, unknown> {
  const schema = z.toJSONSchema(NeuroplexConfigSchema, { io: 'input', unrepresentable: 'any' });
  return {
    $schema: schema.$schema,
    $id: CONFIG_SCHEMA_URL,
    title: 'Neuroplex brain configuration',
    ...Object.fromEntries(Object.entries(schema).filter(([k]) => k !== '$schema')),
  };
}
