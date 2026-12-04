// Copies the shared art from ../docs/assets into public/, so the docs and the README use the same files.
import { cpSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const from = fileURLToPath(new URL('../../docs/assets/', import.meta.url));
const to = fileURLToPath(new URL('../public/', import.meta.url));
mkdirSync(to, { recursive: true });
cpSync(from, `${to}assets/`, { recursive: true, filter: (p) => !p.endsWith('.mjs') });
cpSync(`${from}brand/favicon/`, `${to}favicon/`, { recursive: true });
