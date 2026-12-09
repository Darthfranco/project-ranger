#!/bin/bash
# usage: tools/shot.sh "<query string>" out.png [width] [height]
# e.g.   tools/shot.sh "cat=enemies&scale=2" /tmp/enemies.png 1600 2400
HERE="$(cd "$(dirname "$0")" && pwd)"
Q="$1"; OUT="$2"; W="${3:-1500}"; H="${4:-2000}"
UD="$(mktemp -d "${TMPDIR:-/tmp}/artshot.XXXXXX")"
URL="file://$(echo "$HERE/sheet.html" | sed 's/ /%20/g')?$Q"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --allow-file-access-from-files --force-device-scale-factor=1 --user-data-dir="$UD" \
  --virtual-time-budget=4000 --window-size="$W,$H" --screenshot="$OUT" "$URL" >/dev/null 2>&1
rm -rf "$UD"
# console errors: run again with --dump-dom is not needed; errors draw red text into the sheet
echo "$OUT"
