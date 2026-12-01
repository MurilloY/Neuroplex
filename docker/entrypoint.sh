#!/bin/sh
# Starts a shared Neuroplex brain over HTTP. Configured by environment
# variables; see docs/DEPLOY.md for the full table.
set -eu

BRAIN_DIR=/data/brain

log() { printf 'entrypoint: %s\n' "$*" >&2; }
die() { log "error: $*"; exit 1; }
is_true() { [ "${1:-}" = "true" ]; }

# ── Auth check first, so a misconfigured container fails fast ─────────
if [ -z "${NEUROPLEX_TOKEN:-}" ] && ! is_true "${NEUROPLEX_ALLOW_NO_AUTH:-false}"; then
  die "NEUROPLEX_TOKEN is not set. Set it (e.g. openssl rand -hex 32), or NEUROPLEX_ALLOW_NO_AUTH=true on a trusted private network."
fi

# ── Git identity and credentials ──────────────────────────────────────
git config --global user.name "${NEUROPLEX_GIT_NAME:-Neuroplex Bot}"
git config --global user.email "${NEUROPLEX_GIT_EMAIL:-neuroplex-bot@users.noreply.github.com}"
# Mounted folders (a brain, or local repositories used as remotes) are usually
# owned by another uid than the container's `node` user, which git refuses as
# "dubious ownership". This container only ever runs Neuroplex, so trust them.
git config --global --add safe.directory '*'

if [ -n "${GIT_TOKEN:-}" ]; then
  # The helper reads $GIT_TOKEN from the environment when git asks for a
  # password, so the token is never written to disk or printed.
  git config --global credential.helper \
    '!f() { test "$1" = get || exit 0; echo "username=${GIT_USERNAME:-x-access-token}"; echo "password=${GIT_TOKEN}"; }; f'
fi

# ── Brain: clone, update or use the mounted one ───────────────────────
if [ ! -f "$BRAIN_DIR/neuroplex.json" ]; then
  [ -n "${BRAIN_REPO:-}" ] || die "no brain at $BRAIN_DIR: set BRAIN_REPO or mount a brain folder there."
  log "cloning the brain repository into $BRAIN_DIR"
  git clone --quiet "$BRAIN_REPO" "$BRAIN_DIR"
  [ -f "$BRAIN_DIR/neuroplex.json" ] || die "BRAIN_REPO has no neuroplex.json at its root."
elif [ -n "${BRAIN_REPO:-}" ] && [ -d "$BRAIN_DIR/.git" ]; then
  log "updating the brain repository"
  # Settings below are re-applied from env on every start, so a local edit
  # of neuroplex.json must not block the pull.
  git -C "$BRAIN_DIR" checkout --quiet -- neuroplex.json 2>/dev/null || true
  git -C "$BRAIN_DIR" pull --quiet --ff-only || log "warning: git pull failed; serving the brain as it is"
fi

# ── neuroplex.json settings from env (only when changed) ──────────────
set_config() {
  current=$(neuroplex config get "$1" --brain "$BRAIN_DIR" 2>/dev/null || true)
  if [ "$current" != "$2" ]; then
    neuroplex config set "$1" "$2" --brain "$BRAIN_DIR" >/dev/null
    log "config $1 = $2"
  fi
}

[ -n "${SOURCE_REPO:-}" ] && set_config source.remote "$SOURCE_REPO"
[ -n "${SOURCE_BRANCH:-}" ] && set_config source.branch "$SOURCE_BRANCH"
[ -n "${SYNC_INTERVAL_MINUTES:-}" ] && set_config sync.intervalMinutes "$SYNC_INTERVAL_MINUTES"
if [ -n "${AUTO_PUSH:-}" ]; then
  if is_true "$AUTO_PUSH"; then
    set_config sync.autoCommit true
    set_config sync.autoPush true
  else
    set_config sync.autoPush false
  fi
fi
if [ -n "${AUTO_SYNC:-}" ]; then
  if is_true "$AUTO_SYNC"; then set_config sync.autoSync true; else set_config sync.autoSync false; fi
fi

# ── Serve ──────────────────────────────────────────────────────────────
# The server reads NEUROPLEX_TOKEN from the environment, keeping it out of
# the process list. An empty token is only accepted with NEUROPLEX_ALLOW_NO_AUTH.
export NEUROPLEX_TOKEN="${NEUROPLEX_TOKEN:-}"

set -- serve --brain "$BRAIN_DIR" --http --host 0.0.0.0 --port "${PORT:-3333}"
is_true "${NEUROPLEX_ALLOW_WRITE:-false}" && set -- "$@" --allow-write

log "starting neuroplex $*"
exec neuroplex "$@"
