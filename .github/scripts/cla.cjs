// Contributor License Agreement check (see .github/workflows/cla.yml).
//
// Reads the pull request through the API only: it never checks out or runs its code.
// Signatures live in signatures/version1/cla.json on the `cla-signatures` branch.
// The result is the commit status `cla`, which `main` requires.

const PHRASE = 'I have read the CLA Document and I hereby sign the CLA';
const MARKER = '<!-- neuroplex-cla -->';
const BRANCH = 'cla-signatures';
const FILE = 'signatures/version1/cla.json';
const CONTEXT = 'cla';
/** Never asked to sign: the owner, and the Co-Authored-By trailer of AI-assisted commits. Bots are skipped by type. */
const ALLOWED = new Set(['murilloy', 'claude']);

const isAllowed = (user) => user.type === 'Bot' || ALLOWED.has(user.login.toLowerCase());

/** Who must sign: the pull request's author and every commit author. Commits with no GitHub account are listed apart. */
function contributors(pr, commits) {
  const people = new Map();
  const unknown = new Set();
  const add = (user) => user && !isAllowed(user) && people.set(user.id, user);
  add(pr.user);
  for (const c of commits) {
    if (c.author) add(c.author);
    else unknown.add(c.sha.slice(0, 7));
  }
  return { people: [...people.values()], unknown: [...unknown] };
}

async function readSignatures({ github, context }) {
  const { data } = await github.rest.repos.getContent({ ...context.repo, path: FILE, ref: BRANCH });
  const json = JSON.parse(Buffer.from(data.content, 'base64').toString('utf8'));
  return { sha: data.sha, signed: json.signedContributors ?? [] };
}

/** Adds one signature. Two people signing at once make the second write fail with 409: read again and retry. */
async function sign(api, pr, comment) {
  const { github, context } = api;
  for (let attempt = 1; ; attempt++) {
    const { sha, signed } = await readSignatures(api);
    if (signed.some((s) => s.id === comment.user.id)) return;
    signed.push({
      name: comment.user.login,
      id: comment.user.id,
      comment_id: comment.id,
      created_at: comment.created_at,
      repoId: context.payload.repository.id,
      pullRequestNo: pr.number,
    });
    try {
      await github.rest.repos.createOrUpdateFileContents({
        ...context.repo,
        path: FILE,
        branch: BRANCH,
        sha,
        message: `${comment.user.login} signed the CLA in #${pr.number}`,
        content: Buffer.from(`${JSON.stringify({ signedContributors: signed }, null, 2)}\n`).toString('base64'),
      });
      return;
    } catch (err) {
      if (err.status !== 409 || attempt === 3) throw err;
    }
  }
}

function message(missing, unknown, url) {
  const lines = [MARKER, `Thank you for contributing! Before this can be merged, please read the [Contributor License Agreement](${url}). You keep the copyright to your work.`];
  if (missing.length) {
    lines.push('', `Still to sign: ${missing.map((u) => `@${u.login}`).join(', ')}. To sign, post this exact comment:`, '', `> ${PHRASE}`);
  }
  if (unknown.length) {
    lines.push('', `These commits have an author e-mail that is not linked to a GitHub account: ${unknown.join(', ')}. Add the e-mail to your GitHub account, or change the commit author, and push again.`);
  }
  return lines.join('\n');
}

/** Open pull requests this event is about. A fork's pull request is not in `workflow_run.pull_requests`, so match by commit. */
async function pullRequests({ github, context }) {
  const { payload } = context;
  if (payload.issue) {
    const { data } = await github.rest.pulls.get({ ...context.repo, pull_number: payload.issue.number });
    return data.state === 'open' ? [data] : [];
  }
  const open = await github.paginate(github.rest.pulls.list, { ...context.repo, state: 'open', per_page: 100 });
  return open.filter((pr) => pr.head.sha === payload.workflow_run.head_sha);
}

module.exports = async function cla(api) {
  const { github, context, core } = api;
  const url = `https://github.com/${context.repo.owner}/${context.repo.repo}/blob/main/CLA.md`;
  for (const pr of await pullRequests(api)) {
    const commits = await github.paginate(github.rest.pulls.listCommits, { ...context.repo, pull_number: pr.number, per_page: 100 });
    const { people, unknown } = contributors(pr, commits);

    const { comment } = context.payload;
    if (comment && comment.body.trim() === PHRASE && people.some((u) => u.id === comment.user.id)) await sign(api, pr, comment);

    const ids = new Set((people.length ? (await readSignatures(api)).signed : []).map((s) => s.id));
    const missing = people.filter((u) => !ids.has(u.id));
    const ok = !missing.length && !unknown.length;

    await github.rest.repos.createCommitStatus({
      ...context.repo,
      sha: pr.head.sha,
      context: CONTEXT,
      state: ok ? 'success' : 'failure',
      description: ok ? 'CLA signed' : 'Waiting for the CLA: see the comment in the pull request',
      target_url: url,
    });

    const comments = await github.paginate(github.rest.issues.listComments, { ...context.repo, issue_number: pr.number, per_page: 100 });
    const ours = comments.find((c) => c.user?.type === 'Bot' && c.body?.startsWith(MARKER));
    const body = ok ? `${MARKER}\nEveryone has signed the [CLA](${url}). Thank you!` : message(missing, unknown, url);
    if (ours && ours.body !== body) await github.rest.issues.updateComment({ ...context.repo, comment_id: ours.id, body });
    else if (!ours && !ok) await github.rest.issues.createComment({ ...context.repo, issue_number: pr.number, body });
    core.info(`#${pr.number}: ${ok ? 'signed' : `missing ${missing.map((u) => u.login).join(', ') || 'nobody'}, unlinked commits ${unknown.length}`}`);
  }
};
