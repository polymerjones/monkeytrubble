#!/bin/sh
# Builds the downsized card artwork the game loads (cards/thumb, cards/hero) from ../source/art/raw images.
# IMG_*.JPG portraits keep their names; the named sources below are written under a slug.
set -e
cd "$(dirname "$0")/.."
RAW="../source/art/raw images"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir -p cards/thumb cards/hero cards/square
build() {
  sips -s format jpeg -s formatOptions 72 -z 480 320 "$1" --out "cards/thumb/$2.jpg" >/dev/null
  sips -s format jpeg -s formatOptions 76 -z 768 512 "$1" --out "cards/hero/$2.jpg" >/dev/null
}
# Crops a centred 2:3 portrait out of a square or landscape source before resizing.
build_portrait() {
  h=$(sips -g pixelHeight "$1" | awk '/pixelHeight/{print $2}')
  w=$((h * 2 / 3))
  sips -s format jpeg -c "$h" "$w" "$1" --out "$TMP/$2.jpg" >/dev/null
  build "$TMP/$2.jpg" "$2"
}
# Crops an h x w (2:3) window at offset y,x out of a source before resizing, to frame a subject that sits small in the shot.
build_crop() {
  sips -s format jpeg -c "$3" "$4" --cropOffset "$5" "$6" "$1" --out "$TMP/$2.jpg" >/dev/null
  build "$TMP/$2.jpg" "$2"
}
# Framed cards (tools/card-frames.json, tuned in holo-lab/framing.html, Paul 2026-10-30): the hero frame crops the 2:3 hero and
# thumb, the square frame crops cards/square/<name>.jpg (the Christmas board's square cards). $3 is the source's key in the JSON
# (its path under ../source/art). A card with no frame builds as usual.
frame() { python3 -c 'import json,sys
f=json.load(open("tools/card-frames.json")).get(sys.argv[1],{}).get(sys.argv[2])
W,H=int(sys.argv[3]),int(sys.argv[4])
if not f: sys.exit(1)
w=W/f["zoom"];h=w*(H/W if sys.argv[2]=="hero" else 1);h=min(h,H);x=max(0,min(W-w,f["cx"]*W-w/2));y=max(0,min(H-h,f["cy"]*H-h/2))
# sips reads --cropOffset 0 0 as "no offset" and crops the centre instead (2026-12-01: top-framed squares lost hats), so a smaller-than-source crop moves 1px off the corner.
h,w,y,x=int(h),int(w),int(y),int(x)
if y==0 and x==0 and h<H: y=1
elif y==0 and x==0 and w<W: x=1
print(h,w,y,x)' "$@"; }
build_framed() {
  W=$(sips -g pixelWidth "$1" | awk '/pixelWidth/{print $2}'); H=$(sips -g pixelHeight "$1" | awk '/pixelHeight/{print $2}')
  if crop=$(frame "$3" hero "$W" "$H"); then set -- "$1" "$2" "$3" $crop
    sips -s format jpeg -c "$4" "$5" --cropOffset "$6" "$7" "$1" --out "$TMP/$2.jpg" >/dev/null; build "$TMP/$2.jpg" "$2"
  else build "$1" "$2"; fi
  if crop=$(frame "$3" square "$W" "$H"); then set -- "$1" "$2" "$3" $crop
    sips -s format jpeg -c "$4" "$5" --cropOffset "$6" "$7" "$1" --out "$TMP/$2-sq.jpg" >/dev/null
    sips -s format jpeg -s formatOptions 76 -z 360 360 "$TMP/$2-sq.jpg" --out "cards/square/$2.jpg" >/dev/null
  fi
}
# The framed cards: the Christmas versions (../source/art/seasons/christmas/cards, xmas-<slug>, shown on Christmas levels) and
# POLY's Christmas card. `tools/make-card-images.sh framed` rebuilds just these.
framed_cards() {
  for f in ../source/art/seasons/christmas/cards/*.jpg; do build_framed "$f" "xmas-$(basename "$f" .jpg)" "seasons/christmas/cards/$(basename "$f")"; done
  build_framed ../source/art/poly/poly-christmas.png poly-christmas poly/poly-christmas.png
}
if [ "$1" = framed ]; then framed_cards; echo "framed: $(ls cards/square | wc -l | tr -d ' ') square"; exit 0; fi
for src in "$RAW"/IMG_*.JPG; do
  build "$src" "$(basename "$src" .JPG)"
done
build_portrait "$RAW/caulin doll 2.png" caulin-plush
build_portrait "$RAW/caulin bono.jpg" caulin-joker
build_portrait "$RAW/monkey patriot 1.jpg" patriot-1
build_portrait "$RAW/monkey patriot 3.jpg" patriot-3
# Halloween pack (haunted primates, ../source/art/halloween): ids follow Monkey_Trubble_Haunted_Primate_Prompts.md.
HW="../source/art/halloween"
build "$HW/IMG_7758.JPG" halloween-01-howler
build "$HW/IMG_7753.JPG" halloween-02-capuchin
build "$HW/IMG_7754.JPG" halloween-03-lemur
build "$HW/IMG_7757.JPG" halloween-04-mandrill
build "$HW/IMG_7756.JPG" halloween-05-spider
build "$HW/IMG_7755.JPG" halloween-06-gorilla
build "$HW/IMG_7759.JPG" halloween-07-proboscis
build "$HW/IMG_7761.JPG" halloween-08-tamarin
build "$HW/IMG_7765.JPG" halloween-09-aye-aye
build "$HW/snub.jpg" halloween-10-snub
build_portrait "$HW/tarsier.png" halloween-13-tarsier
build_portrait "$HW/redrufflemur.png" halloween-14-ruffed-lemur
build "$HW/IMG_7750.JPG" halloween-01b-midnight-howler
build_portrait "$HW/whitefacesaki.png" halloween-15-saki
build_portrait "$HW/balduakari.png" halloween-16-uakari
build_portrait "$HW/pigmymarmoset.png" halloween-17-marmoset
build_portrait "$HW/Sulawesi Crested Black Macaque Macaca nigra.png" halloween-18-crested-macaque
build_portrait "$HW/orangatuang.png" halloween-19-orangutan
build_portrait "$HW/whitehandgibbon.png" halloween-20-gibbon
# Halloween Joker (replaces Caulin on Halloween levels): the framed render is the official card art.
build_portrait "$HW/jokerhowler-real.png" halloween-joker
# Ice Age pack (chapter 11, ../source/art/iceage): iceage-NN-slug.jpg plus iceage-joker.jpg, flat 2:3 renders (1152x1728).
# The art is small full-body figures, so the board thumb is a zoomed 2:3 window on head and torso (build_zoom); the hero keeps the
# whole picture. Columns: name, centre x and top of the window (fractions of the picture), zoom. Close-ups stay at zoom 1.
# 2026-11-18 (Paul: better cropping, centred): each window re-aimed at the card's face, zoom 1.45 -> 1.8 (Atlas Sentinel 2.3).
# 2026-11-26 (Paul approved the face-centred review sheet): face centred, eyes ~33-37% down, head ~40% of the card; zoom per card
# 1.9-2.8 (Atlas Sentinel 3.3, a small figure). Close-ups (01, 28, joker) unchanged.
build_zoom() {
  W=$(sips -g pixelWidth "$1" | awk '/pixelWidth/{print $2}'); H=$(sips -g pixelHeight "$1" | awk '/pixelHeight/{print $2}')
  set -- "$1" "$2" $(awk -v W="$W" -v H="$H" -v cx="$3" -v top="$4" -v z="$5" 'BEGIN{w=int(W/z);h=int(H/z);x=int(cx*W-w/2);y=int(top*H);
    if(x<0)x=0;if(x>W-w)x=W-w;if(y<0)y=0;if(y>H-h)y=H-h;print h,w,y,x}')
  sips -s format jpeg -c "$3" "$4" --cropOffset "$5" "$6" "$1" --out "$TMP/$2.jpg" >/dev/null
  sips -s format jpeg -s formatOptions 72 -z 480 320 "$TMP/$2.jpg" --out "cards/thumb/$2.jpg" >/dev/null
  sips -s format jpeg -s formatOptions 76 -z 768 512 "$1" --out "cards/hero/$2.jpg" >/dev/null
}
while read -r name cx top zoom; do
  build_zoom "../source/art/iceage/$name.jpg" "$name" "$cx" "$top" "$zoom"
done <<'EOF_ICE'
iceage-01-ember-cub 0.500 0.000 1.000
iceage-02-mammoth-stalker 0.360 0.000 2.270
iceage-03-dragon-tooth 0.520 0.063 2.550
iceage-04-dragon-jaw 0.565 0.047 2.470
iceage-05-whiteout-assassin 0.470 0.076 2.550
iceage-06-glacier-warden 0.510 0.081 2.800
iceage-07-avalanche 0.645 0.043 2.800
iceage-08-frostbow-hunter 0.430 0.044 2.800
iceage-09-ashfall-chieftain 0.378 0.040 2.780
iceage-10-snowcloak-lancer 0.490 0.072 2.760
iceage-11-frostbeard-shaman 0.525 0.057 2.250
iceage-12-golden-snow-king 0.465 0.073 1.900
iceage-13-snow-ronin 0.510 0.088 2.100
iceage-14-atlas-sentinel 0.460 0.028 3.300
iceage-15-flint-knapper 0.530 0.053 2.330
iceage-16-black-ice-prowler 0.535 0.111 2.210
iceage-17-white-mane-warlord 0.550 0.112 2.000
iceage-18-river-sage 0.480 0.044 2.330
iceage-19-river-seer 0.460 0.031 2.100
iceage-20-blood-oath-raider 0.460 0.042 2.800
iceage-21-blood-oath-ravager 0.600 0.076 2.800
iceage-22-bonefire-shaman 0.540 0.097 2.620
iceage-23-spear-runner 0.390 0.102 2.200
iceage-24-berserker 0.420 0.000 2.300
iceage-25-skull-taker 0.490 0.083 2.100
iceage-26-permafrost-titan 0.580 0.009 2.800
iceage-27-permafrost-tyrant 0.520 0.029 2.800
iceage-28-first-selfie 0.500 0.000 1.000
iceage-joker 0.500 0.000 1.000
EOF_ICE
# Kevin Kelly: flat 2:3 Grok render (1152x1728), so a plain resize.
build "$RAW/kevin kelly.jpg" kevin-kelly
# Expedition set (../source/art/expedition): 2:3 crops of contact-sheet.png, each card only ~200px wide in the sheet, so these are upscales.
EX="../source/art/expedition"
for slug in white_faced_capuchin squirrel_monkey black_howler_monkey golden_lion_tamarin proboscis_monkey golden_snub_nosed_monkey \
  mandrill red_colobus japanese_macaque ring_tailed_lemur indri banana heliconia_flower fig palm_fruit bamboo_shoot; do
  build "$EX/$slug.png" "set2-$(echo $slug | tr _ -)"
done
build "$EX/gibbon.png" set2-white-handed-gibbon
build "$EX/macaque.png" set2-long-tailed-macaque
build "$EX/langur.png" set2-silvered-langur
# Vision monkeys: the Owl Monkey (Paul, 2026-10-21; replaces the placeholder). Galago, tarsier and aye-aye are still placeholders.
build "$EX/new owl eyes card.jpg" vision-owl-monkey
# Madagascar (Paul, 2026-10-24, ../source/art/madagascar): the aye-aye is ch8's vision card and the mouse lemur its joker; the
# chapter's lemurs are in ../source/art/regions/ch8-*. sifaka.jpg (too close to Coquerel's) and ayeaye.jpg are kept but unused.
build ../source/art/madagascar/ayeaye2.jpg vision-aye-aye
build "../source/art/madagascar/Mouse lemur.jpg" mad-mouse-lemur-joker
# Apes (Paul, 2026-10-21): the illustrated set's ape cards, plus artsy versions shown in chapter 6 (the ape chapter, look:'artsy').
build "$EX/orangatang rforest.png" set2-bornean-orangutan
build "$EX/orang lifelike.jpg" set2-sumatran-orangutan
build "$EX/mt gorrilla illus.png" set2-mountain-gorilla
build "$EX/low land gorilla illus.png" set2-western-lowland-gorilla
build "$EX/chimp illus.png" set2-chimpanzee
build "$EX/bonobo illus.png" set2-bonobo
build "$EX/siamang artsy.jpg" set2-siamang
for a in mountain-gorilla western-lowland-gorilla chimpanzee bonobo; do build "$EX/artsy/$a.jpg" "set2-$a-artsy"; done
# Christmas versions and POLY's Christmas card: framed (see framed_cards).
framed_cards
build "$EX/baboon.png" set2-olive-baboon
# Chapter backgrounds (../source/art/chapters/ch<n>_*.png). When split-layers.py has made layers/<n>/ (far.jpg, mid.webp,
# near.webp, water.png), those are copied as they are; otherwise the painting becomes a single far layer.
# Region sets (../source/art/regions): each chapter's own species, ch<n>-<slug>, already 2:3. Dealt only in that chapter (CARD_DATA region:n).
for src in ../source/art/regions/ch*-*.*; do
  build "$src" "region-$(basename "${src%.*}")"
done
for src in ../source/art/chapters/ch*_*.png; do
  n=$(basename "$src" | sed -E 's/^ch([0-9]+b?)_.*/\1/')
  rm -rf "art/chapters/$n" && mkdir -p "art/chapters/$n"
  if [ -d "../source/art/chapters/layers/$n" ]; then
    cp "../source/art/chapters/layers/$n"/* "art/chapters/$n/"
  else
    sips -s format jpeg -s formatOptions 80 "$src" --out "art/chapters/$n/far.jpg" >/dev/null
  fi
done
# Christmas scenes: split-layers.py christmas makes ../source/art/seasons/christmas/layers/<n>/ (far, mid, near and flat.jpg,
# the whole graded picture for the home screen); copied as they are.
for d in ../source/art/seasons/christmas/layers/*/; do
  n=$(basename "$d"); rm -rf "art/seasons/christmas/$n" && mkdir -p "art/seasons/christmas/$n" && cp "$d"* "art/seasons/christmas/$n/"
done
# POLY card (../source/art/poly): Paul's 1024x1536 renders, banana swirl plus the ice version for the frozen chapters.
build ../source/art/poly/poly.png poly
build ../source/art/poly/poly-ice.png poly-ice
# Seasonal POLY (Paul, 2026-10-24): zombie on Halloween levels, Santa on Christmas levels.
build ../source/art/poly/poly-halloween.png poly-halloween
# Troop Champion avatar (Paul, 2026-11-28): tournament gold only. 1024x1536, already 2:3.
build ../source/art/champion/goldawardmonkey.png champ-troop
echo "thumb: $(ls cards/thumb | wc -l | tr -d ' ')  hero: $(ls cards/hero | wc -l | tr -d ' ')"
