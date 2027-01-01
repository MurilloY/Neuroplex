import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import ignore from 'ignore';
import picomatch from 'picomatch';
import type { NeuroplexConfig } from '../config/config.js';
import { normalizePath } from '../graph/ids.js';
import { git } from './git.js';
import type { LanguageId } from './types.js';

export interface DiscoveredFile {
  /** POSIX path relative to the project root. */
  path: string;
  language: LanguageId;
}

/** Files larger than this are almost always generated or vendored. */
export const MAX_FILE_BYTES = 1024 * 1024;

const EXTENSIONS: Record<string, LanguageId> = {
  '.ts': 'typescript',
  '.mts': 'typescript',
  '.cts': 'typescript',
  '.tsx': 'tsx',
  '.js': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.jsx': 'javascript',
  '.py': 'python',
  '.pyi': 'python',
  '.cs': 'csharp',
  '.java': 'java',
  '.go': 'go',
  '.rs': 'rust',
  '.php': 'php',
  '.kt': 'kotlin',
  '.kts': 'kotlin',
  '.rb': 'ruby',
  '.rake': 'ruby',
  '.ru': 'ruby',
  '.c': 'c',
  '.cc': 'cpp',
  '.cpp': 'cpp',
  '.cxx': 'cpp',
  '.h': 'cpp', // C in a project without C++ sources, see `discoverFiles`
  '.hh': 'cpp',
  '.hpp': 'cpp',
  '.hxx': 'cpp',
  '.inl': 'cpp',
  '.ipp': 'cpp',
  '.md': 'markdown',
  '.mdx': 'markdown',
};

/** Config language names → grammars. */
const LANGUAGE_GROUPS: Record<string, readonly LanguageId[]> = {
  typescript: ['typescript', 'tsx'],
  javascript: ['javascript'],
  python: ['python'],
  csharp: ['csharp'],
  'c#': ['csharp'],
  java: ['java'],
  go: ['go'],
  golang: ['go'],
  rust: ['rust'],
  php: ['php'],
  kotlin: ['kotlin'],
  ruby: ['ruby'],
  c: ['c'],
  cpp: ['cpp'],
  'c++': ['cpp'],
  markdown: ['markdown'],
};

/** Always skipped, even outside git or when not git-ignored. */
const ALWAYS_EXCLUDE = [
  '**/node_modules/**',
  '**/.git/**',
  '**/.neuroplex/**',
  // Assistant/editor tooling (e.g. the Neuroplex skills installed into .claude/skills) is not project content.
  '**/.claude/**',
  '**/.agents/**',
  '**/.cursor/**',
  '**/.vscode/**',
  '**/.idea/**',
  '**/*.d.ts',
  '**/*.d.mts',
  '**/*.d.cts',
  '**/*.min.js',
  '**/__pycache__/**',
  '**/.venv/**',
  '**/vendor/**', // Go modules and PHP Composer dependencies
  '**/target/**', // Rust and Maven build output
  '**/*_test.go.snap',
  '**/venv/**',
];

/** Language of a path, by extension, or `undefined` if Neuroplex cannot parse it. */
export function detectLanguage(path: string): LanguageId | undefined {
  const dot = path.lastIndexOf('.');
  return dot === -1 ? undefined : EXTENSIONS[path.slice(dot).toLowerCase()];
}

/** Grammars allowed by the `scan.languages` setting. */
export function allowedLanguages(setting: NeuroplexConfig['scan']['languages']): Set<LanguageId> {
  if (setting === 'auto') return new Set(Object.values(EXTENSIONS));
  const allowed = new Set<LanguageId>();
  for (const name of setting) {
    const group = LANGUAGE_GROUPS[name.toLowerCase()];
    if (!group) {
      throw new Error(
        `Unsupported language "${name}" in scan.languages (supported: ${Object.keys(LANGUAGE_GROUPS).join(', ')})`,
      );
    }
    group.forEach((l) => allowed.add(l));
  }
  return allowed;
}

/**
 * Lists the source files to scan, sorted by path.
 *
 * Inside a git repository this is every tracked or untracked-but-not-ignored
 * file (`git ls-files -co --exclude-standard`). Elsewhere the directory is
 * walked and the root `.gitignore` is honored. `listed` replaces both with known paths.
 */
export async function discoverFiles(
  projectDir: string,
  scan: NeuroplexConfig['scan'],
  listed?: string[],
): Promise<DiscoveredFile[]> {
  const candidates = listed ?? (await listGitFiles(projectDir)) ?? (await walk(projectDir));
  const include = picomatch(scan.include, { dot: true });
  const exclude = picomatch([...ALWAYS_EXCLUDE, ...scan.exclude], { dot: true });
  const languages = allowedLanguages(scan.languages);

  const paths = candidates.map(normalizePath).filter((p) => include(p) && !exclude(p));
  // A `.h` file does not say whether it is C or C++: it follows the sources around it.
  const isHeader = (path: string): boolean => /\.h$/i.test(path);
  const cHeaders = !languages.has('cpp') || !paths.some((p) => detectLanguage(p) === 'cpp' && !isHeader(p));

  const files: DiscoveredFile[] = [];
  for (const path of paths) {
    const language = cHeaders && isHeader(path) ? 'c' : detectLanguage(path);
    if (!language || !languages.has(language)) continue;
    const info = await stat(join(projectDir, path)).catch(() => undefined);
    if (!info?.isFile() || info.size > MAX_FILE_BYTES) continue;
    files.push({ path, language });
  }
  return files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

async function listGitFiles(projectDir: string): Promise<string[] | undefined> {
  // Paths are relative to `projectDir` even when it is a subfolder of the repo.
  const out = await git(projectDir, 'ls-files', '-co', '--exclude-standard', '-z');
  if (out === undefined) return undefined;
  return out.split('\0').filter(Boolean);
}

async function walk(projectDir: string): Promise<string[]> {
  const ig = ignore();
  const gitignore = await readFile(join(projectDir, '.gitignore'), 'utf8').catch(() => '');
  ig.add(gitignore);

  const result: string[] = [];
  const visit = async (dir: string): Promise<void> => {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      const abs = join(dir, entry.name);
      const rel = relative(projectDir, abs).replace(/\\/g, '/');
      if (entry.isDirectory()) {
        if (entry.name === '.git' || entry.name === 'node_modules' || ig.ignores(`${rel}/`)) continue;
        await visit(abs);
      } else if (entry.isFile() && !ig.ignores(rel)) {
        result.push(rel);
      }
    }
  };
  await visit(projectDir);
  return result;
}
