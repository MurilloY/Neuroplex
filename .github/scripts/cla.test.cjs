// `node --test .github/scripts/cla.test.cjs`
const test = require('node:test');
const assert = require('node:assert/strict');
const cla = require('./cla.cjs');

const PHRASE = 'I have read the CLA Document and I hereby sign the CLA';
const user = (id, login, type = 'User') => ({ id, login, type });
const owner = user(1, 'MurilloY');
const ana = user(2, 'ana');
const bob = user(3, 'bob');

/** A GitHub API in memory with one open pull request. */
function setup({ author, commits, signed = [], payload, conflicts = 0 }) {
  const state = { signed, statuses: [], comments: [] };
  const pr = { number: 7, state: 'open', user: author, head: { sha: 'abc' } };
  const list = (data) => async () => data;
  const rest = {
    pulls: { get: async () => ({ data: pr }), list: list([pr]), listCommits: list(commits.map((a, i) => ({ sha: `c0mm1t${i}xx`, author: a }))) },
    issues: {
      listComments: async () => state.comments,
      createComment: async ({ body }) => state.comments.push({ id: 90, body, user: { type: 'Bot' } }),
      updateComment: async ({ body }) => (state.comments[0].body = body),
    },
    repos: {
      getContent: async () => ({ data: { sha: 's', content: Buffer.from(JSON.stringify({ signedContributors: state.signed })).toString('base64') } }),
      createOrUpdateFileContents: async ({ content }) => {
        if (conflicts-- > 0) throw Object.assign(new Error('conflict'), { status: 409 });
        state.signed = JSON.parse(Buffer.from(content, 'base64').toString()).signedContributors;
      },
      createCommitStatus: async (s) => state.statuses.push(s),
    },
  };
  const api = {
    github: { rest, paginate: (fn, args) => fn(args) },
    context: { repo: { owner: 'MurilloY', repo: 'Neuroplex' }, payload: { repository: { id: 5 }, ...payload } },
    core: { info() {} },
  };
  return { api, state };
}
const ci = { workflow_run: { head_sha: 'abc' } };
const comment = (who, body = PHRASE) => ({ issue: { number: 7 }, comment: { id: 11, created_at: 'now', user: who, body } });

test('the owner, bots and the claude trailer never sign', async () => {
  const { api, state } = setup({ author: user(9, 'dependabot[bot]', 'Bot'), commits: [owner, user(8, 'claude')], payload: ci });
  await cla(api);
  assert.equal(state.statuses[0].state, 'success');
  assert.equal(state.comments.length, 0);
});

test('a new contributor is asked once', async () => {
  const { api, state } = setup({ author: ana, commits: [ana], payload: ci });
  await cla(api);
  await cla(api);
  assert.equal(state.statuses[0].state, 'failure');
  assert.equal(state.statuses[0].context, 'cla');
  assert.equal(state.comments.length, 1);
  assert.match(state.comments[0].body, /@ana/);
});

test('signing records it and passes, also after a write conflict', async () => {
  const { api, state } = setup({ author: ana, commits: [ana], payload: comment(ana), conflicts: 1 });
  await cla(api);
  assert.deepEqual(state.signed.map((s) => s.name), ['ana']);
  assert.equal(state.statuses[0].state, 'success');
});

test('nobody can sign for someone else', async () => {
  const { api, state } = setup({ author: ana, commits: [ana], payload: comment(bob) });
  await cla(api);
  assert.equal(state.signed.length, 0);
  assert.equal(state.statuses[0].state, 'failure');
});

test('every commit author signs, and a commit with no GitHub account blocks', async () => {
  const both = setup({ author: ana, commits: [ana, bob], signed: [{ id: 2, name: 'ana' }], payload: ci });
  await cla(both.api);
  assert.match(both.state.comments[0].body, /@bob/);
  assert.doesNotMatch(both.state.comments[0].body, /@ana/);
  const unlinked = setup({ author: owner, commits: [null], payload: ci });
  await cla(unlinked.api);
  assert.equal(unlinked.state.statuses[0].state, 'failure');
});

test('a pull request with another head commit is left alone', async () => {
  const { api, state } = setup({ author: ana, commits: [ana], payload: { workflow_run: { head_sha: 'other' } } });
  await cla(api);
  assert.equal(state.statuses.length, 0);
});
