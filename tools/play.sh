#!/bin/bash
# Headless gameplay screenshot after N virtual ms.
# usage: tools/play.sh "<testbed query>" out.png [virtual_ms=6000] [w=960] [h=576]
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
Q="$1"; OUT="$2"; MS="${3:-6000}"; W="${4:-960}"; H="${5:-576}"
UD="$(mktemp -d "${TMPDIR:-/tmp}/artplay.XXXXXX")"
URL="file://$(echo "$ROOT/testbed.html" | sed 's/ /%20/g')?$Q"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars \
  --allow-file-access-from-files --force-device-scale-factor=1 --user-data-dir="$UD" \
  --virtual-time-budget="$MS" --window-size="$W,$H" --screenshot="$OUT" "$URL" >/dev/null 2>&1
rm -rf "$UD"; echo "$OUT"
