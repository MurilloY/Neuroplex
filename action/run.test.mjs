import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkBase, upsertComment } from './run.mjs';

const MARK = '<!-- neuroplex-impact -->';

function github(comments, status = 200) {
  const calls = [];
  const request = async (url, { method }) => {
    calls.push(`${method} ${url.replace('https://api/repos/o/r/', '')}`);
    const page = Number(new URL(url).searchParams.get('page') ?? 1);
    return { ok: status === 200, status, json: async () => (method === 'GET' ? comments.slice((page - 1) * 100, page * 100) : {}) };
  };
  return { calls, options: { api: 'https://api', repo: 'o/r', number: 7, token: 't', body: `${MARK} new`, quiet: false, request } };
}

test('creates the comment the first time, unless there is nothing to say', async () => {
  const gh = github([{ id: 1, user: { type: 'User' }, body: `${MARK} written by a person` }]);
  assert.equal(await upsertComment(gh.options), 'created');
  assert.equal(gh.calls.at(-1), 'POST issues/7/comments');
  assert.equal(await upsertComment({ ...gh.options, quiet: true }), 'skipped');
});

test('updates its own comment, on any page, even when there is nothing left to say', async () => {
  const others = Array.from({ length: 120 }, (_, id) => ({ id, user: { type: 'User' }, body: 'hi' }));
  const gh = github([...others, { id: 999, user: { type: 'Bot' }, body: `${MARK} old` }]);
  assert.equal(await upsertComment({ ...gh.options, quiet: true }), 'updated');
  assert.equal(gh.calls.at(-1), 'PATCH issues/comments/999');
});

test('reports the status when GitHub refuses', async () => {
  await assert.rejects(upsertComment(github([], 403).options), { status: 403 });
});

test('links to the head of the pull request, in its own repository and folder', () => {
  const env = { GITHUB_SERVER_URL: 'https://github.com', GITHUB_REPOSITORY: 'o/r' };
  const head = { sha: 'abc', repo: { full_name: 'fork/r' } };
  assert.equal(linkBase(env, { head }, './apps/web'), 'https://github.com/fork/r/blob/abc/apps/web');
  assert.equal(linkBase(env, { head: { sha: 'abc', repo: null } }), 'https://github.com/o/r/blob/abc');
});
