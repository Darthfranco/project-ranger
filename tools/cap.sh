#!/bin/bash
# Deterministic capture of the real game, rendered offscreen at 2x.
# usage: tools/cap.sh "<game query>" out.png [scale=2]
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
UD="$(mktemp -d "${TMPDIR:-/tmp}/artcap.XXXXXX")"
URL="file://$(echo "$ROOT/game.html" | sed 's/ /%20/g')?$1&capture=${3:-2}"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --allow-file-access-from-files \
  --user-data-dir="$UD" --window-size=480,300 --virtual-time-budget=800 --dump-dom "$URL" 2>/dev/null \
 | python3 -c "
import sys,re,base64
d=sys.stdin.read(); m=re.search(r'<pre id=\"cap\">data:image/png;base64,([^<]+)</pre>',d)
if not m: print('NO CAPTURE'); sys.exit(1)
open(sys.argv[1],'wb').write(base64.b64decode(m.group(1))); print(sys.argv[1])
" "$2"
rm -rf "$UD"
