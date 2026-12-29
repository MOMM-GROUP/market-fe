#!/bin/bash
# Stops the copy of the site that start-site.command started.
PORT="${PORT:-4400}"
FILE="$HOME/.momm-site-$PORT.pid"
PID="$(cat "$FILE" 2>/dev/null)"
# Check that the number still belongs to the site before stopping it.
if [ -n "$PID" ] && ps -p "$PID" -o command= | grep -q next; then
  kill "$PID" && echo "The site is stopped."
else
  echo "The site isn't running."
fi
rm -f "$FILE"
