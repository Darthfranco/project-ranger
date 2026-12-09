#!/bin/bash
# Writes the PWA icons (icons/*.png) drawn by tools/icons.html: tools/icons.sh
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(dirname "$HERE")"
UD="$(mktemp -d "${TMPDIR:-/tmp}/icons.XXXXXX")"
URL="file://$(echo "$HERE/icons.html" | sed 's/ /%20/g')"
mkdir -p "$ROOT/icons"
perl -e 'alarm 90; exec @ARGV' "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --allow-file-access-from-files \
  --user-data-dir="$UD" --window-size=1200,800 --virtual-time-budget=2000 --dump-dom "$URL" 2>/dev/null \
 | python3 -c "
import sys,re,base64,os
d=sys.stdin.read(); caps=re.findall(r'<pre id=\"cap-([\w-]+)\"[^>]*>data:image/png;base64,([^<]+)</pre>',d)
if not caps: print('NO CAPTURE'); sys.exit(1)
for name,b in caps:
  p=os.path.join(sys.argv[1],name+'.png'); open(p,'wb').write(base64.b64decode(b)); print(p)
" "$ROOT/icons"
rm -rf "$UD"
