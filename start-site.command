#!/bin/bash
# Opens the private copy of the site on this Mac. Double-click it in Finder, or run it in Terminal.
# It is safe to run again while the site is already open. The site keeps running after this window closes.
# stop-site.command stops it.
cd "$(dirname "$0")" || exit 1
PORT="${PORT:-4400}"
URL="http://127.0.0.1:$PORT"
LOG="$HOME/momm-site.log"
say() { echo "$1"; echo "$(date '+%Y-%m-%d %H:%M:%S') $1" >>"$LOG"; }
running() { curl -s -m 5 "$URL/catalog/info.json" | grep -q '"products"'; }
show() { if command -v open >/dev/null; then open "$URL"; else echo "Open $URL"; fi; }

if running; then
  say "The site is already running at $URL"
  show
  exit 0
fi
command -v node >/dev/null || { [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"; }
command -v node >/dev/null || { say "Node.js is not installed."; exit 1; }
if [ ! -d .next ] || [ ! -f public/catalog/info.json ]; then
  say "The site hasn't been built in this folder yet."
  exit 1
fi
# A copy that was just stopped can hold the port for a few seconds.
for try in $(seq 10); do
  curl -s -m 2 -o /dev/null "$URL" || break
  if [ "$try" = 10 ]; then
    say "Something else is using port $PORT, so the site can't start."
    exit 1
  fi
  sleep 1
done

# Placeholders: this copy has no accounts, so signing in doesn't work.
export NEXT_PUBLIC_SUPABASE_URL=http://localhost:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=x
say "Starting the site..."
nohup node node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$PORT" >>"$LOG" 2>&1 </dev/null &
echo $! >"$HOME/.momm-site-$PORT.pid"
disown
for _ in $(seq 60); do
  if running; then
    say "The site is running at $URL. You can close this window."
    show
    exit 0
  fi
  sleep 1
done
say "The site didn't start. The reason should be at the end of $LOG"
exit 1
