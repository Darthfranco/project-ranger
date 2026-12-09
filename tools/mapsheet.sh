#!/bin/bash
# Contact sheet of every mobile.html map, drawn whole: tools/mapsheet.sh out.png ["extra query, e.g. theme=hive&enemies=1"]
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
UD="$(mktemp -d "${TMPDIR:-/tmp}/mapsheet.XXXXXX")"
URL="file://$(echo "$ROOT/mobile.html" | sed 's/ /%20/g')?seed=5&go&layout=desktop&mapsheet=1&${2:-}"
perl -e 'alarm 90; exec @ARGV' "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --allow-file-access-from-files \
  --user-data-dir="$UD" --window-size=960,576 --virtual-time-budget=800 --dump-dom "$URL" 2>/dev/null \
 | python3 -c "
import sys,re,base64
d=sys.stdin.read(); m=re.search(r'<pre id=\"cap\">data:image/png;base64,([^<]+)</pre>',d)
if not m: print('NO CAPTURE'); sys.exit(1)
open(sys.argv[1],'wb').write(base64.b64decode(m.group(1))); print(sys.argv[1])
" "$1"
rm -rf "$UD"
