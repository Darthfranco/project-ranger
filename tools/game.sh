#!/bin/bash
# Headless screenshot of the real game: tools/game.sh "<query>" out.png [virtual_ms]
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
UD="$(mktemp -d "${TMPDIR:-/tmp}/artgame.XXXXXX")"
URL="file://$(echo "$ROOT/game.html" | sed 's/ /%20/g')?$1"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --allow-file-access-from-files --force-device-scale-factor=1 --user-data-dir="$UD" \
  --virtual-time-budget="${3:-3000}" --window-size=${WIN:-960,576} --screenshot="$2" "$URL" >/dev/null 2>&1
rm -rf "$UD"; echo "$2"
