#!/bin/sh
# Docker creates a missing bind-mount directory (-v ./data:/data) owned by
# root, which the node user cannot write. When started as root, hand DATA_DIR
# to node and drop to it; Node itself never runs as root. When started as
# another user (docker run --user), run as that user unchanged.
set -e
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DATA_DIR"
  chown -R node:node "$DATA_DIR" 2>/dev/null || true
  exec setpriv --reuid=node --regid=node --init-groups "$@"
fi
exec "$@"
