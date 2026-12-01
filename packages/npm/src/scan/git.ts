import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

/** Runs `git -C <dir> ...args` and returns trimmed stdout, or `undefined` if git fails. */
export async function git(dir: string, ...args: string[]): Promise<string | undefined> {
  try {
    const { stdout } = await exec('git', ['-C', dir, ...args], {
      maxBuffer: 256 * 1024 * 1024,
      windowsHide: true,
    });
    return stdout.trim();
  } catch {
    return undefined;
  }
}

export interface GitInfo {
  /** Absolute path of the repository root. */
  root: string;
  head?: string;
  branch?: string;
  remote?: string;
  /** Default branch of `origin` (from `refs/remotes/origin/HEAD`), e.g. `main`. */
  defaultBranch?: string;
  /** True when the working tree has uncommitted changes. */
  dirty: boolean;
}

/** Git facts about `dir`, or `undefined` when it is not inside a git repository. */
export async function gitInfo(dir: string): Promise<GitInfo | undefined> {
  const root = await git(dir, 'rev-parse', '--show-toplevel');
  if (!root) return undefined;
  const [head, branch, remote, status, originHead] = await Promise.all([
    git(dir, 'rev-parse', 'HEAD'),
    git(dir, 'rev-parse', '--abbrev-ref', 'HEAD'),
    git(dir, 'remote', 'get-url', 'origin'),
    git(dir, 'status', '--porcelain'),
    git(dir, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD'),
  ]);
  const info: GitInfo = { root, dirty: Boolean(status) };
  if (head) info.head = head;
  if (branch && branch !== 'HEAD') info.branch = branch;
  if (remote) info.remote = remote;
  if (originHead?.startsWith('origin/')) info.defaultBranch = originHead.slice('origin/'.length);
  return info;
}

/** Number of commits in `from..to`, or `undefined` if either commit is unknown. */
export async function countCommits(dir: string, from: string, to: string): Promise<number | undefined> {
  const out = await git(dir, 'rev-list', '--count', `${from}..${to}`);
  return out === undefined ? undefined : Number(out);
}
