#!/bin/bash
# Double-click in Finder to start the preview. Close the window or press Control+C to stop it.
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"; }
command -v node >/dev/null || { echo "Node.js is not installed."; exit 1; }
[ -d node_modules ] || npm ci || exit 1
(for _ in $(seq 120); do curl -s -o /dev/null "http://localhost:4321/" && open "http://localhost:4321/" && break; sleep 1; done) &
exec node server.mjs
