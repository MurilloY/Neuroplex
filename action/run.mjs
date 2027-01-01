// Runs `neuroplex diff` on the pull request and keeps one comment up to date. Used by action.yml.
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const MARK = '<!-- neuroplex-impact -->';

/** Creates or updates the report comment. A quiet report only updates an existing one. */
export async function upsertComment({ api, repo, number, token, body, quiet, request = fetch }) {
  const call = async (path, method = 'GET', payload) => {
    const res = await request(`${api}/repos/${repo}/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'neuroplex-impact' },
      ...(payload && { body: JSON.stringify(payload) }),
    });
    if (!res.ok) throw Object.assign(new Error(`GitHub answered ${res.status} to ${method} ${path}`), { status: res.status });
    return res.json();
  };
  let mine;
  for (let page = 1; !mine; page++) {
    const comments = await call(`issues/${number}/comments?per_page=100&page=${page}`);
    mine = comments.find((c) => c.user?.type === 'Bot' && c.body?.startsWith(MARK));
    if (comments.length < 100) break;
  }
  if (mine) {
    await call(`issues/comments/${mine.id}`, 'PATCH', { body });
    return 'updated';
  }
  if (quiet) return 'skipped';
  await call(`issues/${number}/comments`, 'POST', { body });
  return 'created';
}

async function main() {
  const env = process.env;
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
  const pr = event.pull_request;
  if (!pr) throw new Error('This action runs on pull requests: use it in a workflow with `on: pull_request`.');

  const checkout = join(env.GITHUB_WORKSPACE, '.neuroplex-impact');
  const project = resolve(checkout, env.INPUT_PROJECT || '.');
  if (project !== checkout && !project.startsWith(checkout + sep)) throw new Error('`project` must be a folder of the repository.');
  const version = JSON.parse(readFileSync(new URL('../packages/npm/package.json', import.meta.url), 'utf8')).version;
  const pkg = env.INPUT_PACKAGE ? resolve(env.GITHUB_WORKSPACE, env.INPUT_PACKAGE) : `neuroplex@${version}`;

  // npx runs outside the checkout, so an .npmrc in the pull request cannot choose what gets installed,
  // and without the token, which only this script needs.
  const { GITHUB_TOKEN: token, ...clean } = env;
  const cwd = mkdtempSync(join(env.RUNNER_TEMP || tmpdir(), 'neuroplex-'));
  const diff = (...args) =>
    execFileSync('npx', ['-y', '-p', pkg, 'neuroplex', 'diff', 'HEAD^1', '--project', project, '--depth', env.INPUT_DEPTH || '3', ...args], {
      cwd,
      env: clean,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'inherit'],
    });
  const body = diff('--markdown', '--link-base', linkBase(env, pr, env.INPUT_PROJECT)).trim();
  const report = JSON.parse(diff('--json'));
  const quiet = !report.affected.length && !report.removed.some((r) => r.stillUsedBy.length);

  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${body}\n`);
  if (env.INPUT_COMMENT === 'false') return;
  try {
    const done = await upsertComment({ api: env.GITHUB_API_URL, repo: env.GITHUB_REPOSITORY, number: pr.number, token, body, quiet });
    console.log(done === 'skipped' ? 'Nothing outside the change depends on it: no comment.' : `Comment ${done}.`);
  } catch (err) {
    // Pull requests from forks get a read-only token: the report stays in the job summary.
    if (err.status !== 403 && err.status !== 404) throw err;
    console.log('::notice::No permission to comment (a fork, or missing `pull-requests: write`). The report is in the job summary.');
  }
}

/** Code links point to the head of the pull request, in the repository it comes from. */
export function linkBase(env, pr, project = '.') {
  const repo = pr.head.repo?.full_name ?? env.GITHUB_REPOSITORY;
  const folder = project.replace(/\\/g, '/').split('/').filter((s) => s && s !== '.').map(encodeURIComponent).join('/');
  return `${env.GITHUB_SERVER_URL}/${repo}/blob/${pr.head.sha}${folder ? `/${folder}` : ''}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`::error::${err.message}`);
    process.exitCode = 1;
  });
}
