// Copies the repository's skills/ into the package before `npm pack` / `npm publish`,
// so `neuroplex install` can ship them. The copy is git-ignored.
import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../../../skills', import.meta.url));
const target = fileURLToPath(new URL('../skills', import.meta.url));
await rm(target, { recursive: true, force: true });
await cp(source, target, { recursive: true });
console.log(`Copied ${source} -> ${target}`);
