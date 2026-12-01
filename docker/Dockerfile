# A shared Neuroplex brain served over MCP Streamable HTTP.
#
# From npm:     docker build -t neuroplex docker/
# From source:  (cd packages/npm && npm run build && npm pack --pack-destination ../../docker)
#               docker build -t neuroplex docker/
#               A neuroplex-*.tgz in docker/ is installed instead of the npm release.
# Run:          see docs/DEPLOY.md
FROM node:22-slim

ARG NEUROPLEX_VERSION=latest

RUN apt-get update \
  && apt-get install -y --no-install-recommends git ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# entrypoint.sh always matches, so the optional tarball glob never fails the COPY.
COPY entrypoint.sh neuroplex-*.tgz* /tmp/build/
RUN set -e; \
  tarball="$(ls /tmp/build/neuroplex-*.tgz 2>/dev/null | head -n 1 || true)"; \
  if [ -n "$tarball" ]; then \
    echo "Installing Neuroplex from $tarball"; npm install -g "$tarball"; \
  else \
    npm install -g "neuroplex@${NEUROPLEX_VERSION}"; \
  fi; \
  npm cache clean --force; \
  neuroplex --version; \
  cp /tmp/build/entrypoint.sh /usr/local/bin/neuroplex-entrypoint; \
  rm -rf /tmp/build; \
  # Strip CRLF in case the file was checked out on Windows.
  sed -i 's/\r$//' /usr/local/bin/neuroplex-entrypoint; \
  chmod 0755 /usr/local/bin/neuroplex-entrypoint; \
  mkdir -p /data; \
  chown node:node /data

# The base image ships an unprivileged `node` user (uid 1000).
USER node
ENV HOME=/home/node \
  PORT=3333 \
  NODE_ENV=production
WORKDIR /data
VOLUME ["/data"]

EXPOSE 3333

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3333)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

ENTRYPOINT ["/usr/local/bin/neuroplex-entrypoint"]
