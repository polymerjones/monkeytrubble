#!/bin/zsh
# SHARE MY SCORE mockups → PNGs (proposal 2026-12-15). Serves the repo root on localhost, headless Chrome screenshots one card per URL.
cd "$(dirname $0)"; ROOT=$(cd ../../.. && pwd); OUT=${1:-$PWD/png}; mkdir -p $OUT
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PORT=8799; (cd $ROOT && python3 -m http.server $PORT --bind 127.0.0.1 >/dev/null 2>&1) & SRV=$!; sleep 1
shot() { # name query w h
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=$3,$4 \
    --virtual-time-budget=8000 --screenshot=$OUT/$1.png "http://127.0.0.1:$PORT/docs/proposals/share-my-score/mockup.html?$2" >/dev/null 2>&1
  # a blank (all-black) render is a few KB: headless Chrome sometimes shoots before the art loads; try again
  if [ $(stat -f%z $OUT/$1.png) -lt 60000 ] && [ "${5:-0}" -lt 3 ]; then shot $1 $2 $3 $4 $(( ${5:-0} + 1 )); return; fi
  echo $1
}
rm -f $OUT/*.png
for s in A B C; do
  for t in score best challenge victory savedate join live lastchance; do
    shot $s-$t-portrait "style=$s&type=$t&shape=portrait" 1080 1920
    shot $s-$t-square   "style=$s&type=$t&shape=square"   1080 1080
  done
  shot $s-stress-portrait "style=$s&type=challenge&shape=portrait&stress" 1080 1920
  shot $s-stress-square   "style=$s&type=challenge&shape=square&stress"   1080 1080
  shot $s-zstudio-promo-portrait "style=$s&type=promo&shape=portrait" 1080 1920
done
kill $SRV
