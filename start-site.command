#!/bin/bash
# Opens the private copy of the site on this Mac. Double-click it in Finder, or run it in Terminal.
# It is safe to run again while the site is already open.
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"; }
command -v node >/dev/null || { echo "Node.js is not installed."; exit 1; }
PORT=4400
URL="http://127.0.0.1:$PORT"
running() { curl -s -m 5 "$URL/catalog/info.json" | grep -q '"products"'; }
show() { if command -v open >/dev/null; then open "$URL"; else echo "Open $URL"; fi; }

if running; then
  echo "The site is already running at $URL"
  show
  exit 0
fi
if curl -s -m 5 -o /dev/null "$URL"; then
  echo "Something else is using port $PORT, so the site can't start. Restart the Mac and try again."
  exit 1
fi
if [ ! -d .next ] || [ ! -f public/catalog/info.json ]; then
  echo "The site hasn't been built in this folder yet."
  exit 1
fi

# Placeholders: this copy has no accounts, so signing in doesn't work.
export NEXT_PUBLIC_SUPABASE_URL=http://localhost:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=x
echo "Starting the site. Keep this window open while you use it. Press Control+C to stop."
(for _ in $(seq 60); do running && show && break; sleep 1; done) &
exec npx next start -H 127.0.0.1 -p "$PORT"
