/**
 * Generates `schema/neuroplex.schema.json` (at the repository root) from the
 * Zod config schema. Run with `npm run schema`. A test fails if the committed
 * file is out of date.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { configJsonSchema } from '../src/config/config.js';

export const SCHEMA_PATH = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../schema/neuroplex.schema.json',
);

export function renderSchema(): string {
  return JSON.stringify(configJsonSchema(), null, 2) + '\n';
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await mkdir(dirname(SCHEMA_PATH), { recursive: true });
  await writeFile(SCHEMA_PATH, renderSchema(), 'utf8');
  console.log(`Wrote ${SCHEMA_PATH}`);
}
