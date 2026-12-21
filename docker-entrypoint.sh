#!/bin/sh
# Make sure the data folder (often created by Docker as root on the host) belongs
# to the app user, then run the server as that user instead of root.
set -e
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DATA_DIR"
  chown -R node:node "$DATA_DIR"
  exec su-exec node "$@"
fi
exec "$@"
