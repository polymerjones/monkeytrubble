#!/bin/sh
# Builds the jigsaw puzzle paintings (art/puzzles/<img>.jpg, 720x1280): the chapter paintings from ../source/art/chapters and the extra
# puzzles from ../source/art/puzzles (PUZZLES in index.html). 2:3 paintings (chapter 11, the POLY pair) get a centred 9:16 window cut first.
# Also bakes announce-bw.jpg, a small black-and-white painting for the puzzles welcome card (no CSS filter at run time).
set -e
cd "$(dirname "$0")/.."
SRC="../source/art/chapters"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir -p art/puzzles
build() { sips -s format jpeg -s formatOptions 58 -z 1280 720 "$1" --out "art/puzzles/$2.jpg" >/dev/null; }
build "$SRC/ch1_thebridgebg.png" ch1
build "$SRC/ch2_enterjungle.png" ch2
build "$SRC/ch3_theswamp.png" ch3
build "$SRC/ch4_thecloudforest.png" ch4
build "$SRC/ch5_thesavannah.png" ch5
build "$SRC/ch6_deepjungle.png" ch6
build "$SRC/ch7_frozenmountains.png" ch7
build "$SRC/ch8_forgottenisland.png" ch8
build "$SRC/ch9_thelosttemple.png" ch9
build "$SRC/ch10_kingdomofthecanopy.png" ch10
sips -s format jpeg -c 1728 972 "$SRC/ch11_iceage.png" --out "$TMP/ch11.jpg" >/dev/null
build "$TMP/ch11.jpg" ch11
# Chapter 11's second painting (Paul 2026-11-26), the same centred 9:16 cut.
sips -s format jpeg -c 1728 972 "$SRC/ch11b_iceage.png" --out "$TMP/ch11b.jpg" >/dev/null
build "$TMP/ch11b.jpg" ch11b
# Extra puzzles (Paul 2026-10-30): the 9:16 home backgrounds as they are, the 512x768 POLY paintings cut to 432x768 and scaled up.
EXTRA="../source/art/puzzles"
for n in bg-3 bg-4 bg-B bg-E; do build "$EXTRA/$n.jpg" "$n"; done
for n in poly poly-christmas; do sips -s format jpeg -c 768 432 "$EXTRA/$n.jpg" --out "$TMP/$n.jpg" >/dev/null; build "$TMP/$n.jpg" "$n"; done
# More regular puzzles (Paul 2026-11-26, from art already in the repo): the 2:3 POLY, map and Christmas paintings get a centred 9:16
# cut; the 9:16 home background and brand paintings are used as they are.
cut916() { W=$(sips -g pixelWidth "$1" | awk '/pixelWidth/{print $2}'); H=$(sips -g pixelHeight "$1" | awk '/pixelHeight/{print $2}')
  CW=$(( H * 9 / 16 )); CH=$H; if [ "$CW" -gt "$W" ]; then CW=$W; CH=$(( W * 16 / 9 )); fi
  sips -s format jpeg -c "$CH" "$CW" "$1" --out "$TMP/$2.jpg" >/dev/null; build "$TMP/$2.jpg" "$2"; }
cut916 "../source/art/poly/poly-halloween.png" poly-halloween
cut916 "../source/art/poly/poly-ice.png" poly-ice
cut916 "../source/art/expedition/map-v3.png" expedition-map
cut916 "../source/art/seasons/christmas/christmas-1.png" xmas-scene-1
cut916 "../source/art/seasons/christmas/christmas-2.png" xmas-scene-2
# Monkey Patriots (Paul 2026-12-03): 9:16 portraits regenerated (Codex, tools/make-patriot-portraits.py) from the raw "monkey patriot N.jpg"
# cards, since a 9:16 cut of the 3:2 originals lost too much of the faces. Patriot 4 is zoomed in (Paul picked the 78% crop, bottom kept).
for n in 1 2 3 5 6; do build "$EXTRA/patriot-$n.png" "patriot-$n"; done
sips -s format jpeg -c 1304 733 --cropOffset 368 151 "$EXTRA/patriot-4.png" --out "$TMP/patriot-4.jpg" >/dev/null; build "$TMP/patriot-4.jpg" patriot-4
# Their Christmas cards (2:3), as seasonal puzzles.
cut916 "../source/art/seasons/christmas/cards/monkey-patriot.jpg" xmas-patriot-1
cut916 "../source/art/seasons/christmas/cards/parade-patriot.jpg" xmas-patriot-2
# The glowing MT sign in the jungle (Paul 2026-12-04, 2:3): a normal puzzle and a Shared Puzzles painting.
cut916 "$EXTRA/mt-glow.jpg" mt-glow
build "art/home/bg-A.jpg" bg-A
build "../source/art/brand/vertical icon B.jpg" brand-grab
build "../source/art/brand/title option 2.jpg" brand-title
# Shared Puzzles' "Together" paintings (Paul 2026-11-17, from ../source/art/puzzles/together-N.png): each gets a centred 9:16 cut
# first (together-1 is 992x1586, a bit wider than 9:16; the others already are), then the usual 720x1280.
for n in together-1 together-2 together-3 together-4 together-5; do
  [ -f "$EXTRA/$n.png" ] || { echo "missing $EXTRA/$n.png"; continue; }
  W=$(sips -g pixelWidth "$EXTRA/$n.png" | awk '/pixelWidth/{print $2}'); H=$(sips -g pixelHeight "$EXTRA/$n.png" | awk '/pixelHeight/{print $2}')
  CW=$(( H * 9 / 16 )); CH=$H; if [ "$CW" -gt "$W" ]; then CW=$W; CH=$(( W * 16 / 9 )); fi
  sips -s format jpeg -c "$CH" "$CW" "$EXTRA/$n.png" --out "$TMP/$n.jpg" >/dev/null; build "$TMP/$n.jpg" "$n"
done
# Militant Monkeys (Paul 2026-12-15): ../source/art/puzzles/warvet/IMG_N.png, already 9:16 ("mid" fit, Paul: Codex's 1:2 extension
# widened 4% and trimmed 40% top / 60% bottom by tools/fit-warvet.py, from the unstretched Codex originals in warvet/codex-raw).
for f in "$EXTRA"/warvet/IMG_*.png; do [ -f "$f" ] || continue; n=$(basename "$f" .png); build "$f" "mm-${n#IMG_}"; done
# Paul's New Year's Champion painting (2:3): a puzzle from the end of the New Year's Tournament (Specials).
cut916 "../source/art/champion/champ-ny2027.png" ny-champ
# New Year's Tournament set (Paul 2026-12-17): 17 Christmas cards, unlocked when the tournament starts. tools/fit-xmas.py cuts them
# to 9:16 from tools/puzzle-frames.json (Paul's 4 frames, 13 Codex extensions in ../source/art/puzzles/xmas).
python3 tools/fit-xmas.py "$TMP" >/dev/null && for f in "$TMP"/xmas-*.jpg; do n=$(basename "$f" .jpg); case "$n" in xmas-scene-*|xmas-patriot-*) continue;; esac; build "$f" "$n"; done
# The welcome card's black-and-white painting.
sips -s format jpeg -s formatOptions 60 -z 640 360 -m "/System/Library/ColorSync/Profiles/Generic Gray Profile.icc" "$SRC/ch1_thebridgebg.png" --out art/puzzles/announce-bw.jpg >/dev/null
# Gallery thumbnails (ALL PUZZLES, Paul 2026-12-03): 180x320, so the gallery doesn't decode 30 full paintings.
mkdir -p art/puzzles/thumb
for f in art/puzzles/*.jpg; do n=$(basename "$f"); [ "$n" = announce-bw.jpg ] && continue; sips -s format jpeg -s formatOptions 62 -z 320 180 "$f" --out "art/puzzles/thumb/$n" >/dev/null; done
