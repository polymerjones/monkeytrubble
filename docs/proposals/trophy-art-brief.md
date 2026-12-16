# Puzzle trophies: art brief (1.1.9)

**DONE 2026-12-15:** Codex made the set from this brief (style test pz-1 + pz-100 approved by Paul, then the other four matched to them). Sources: `source/art/trophies/pz-N.png`; the game's files are `web/art/trophies/pz-N.webp` made by `web/tools/clean-trophy.py` (removes cut-out specks and the reddish edge fringe, trims, 560 px tall). The SVG drafts and make-trophies.mjs were removed.

Paul's note (2026-12-15): the drafts work, but they read as clip art. He wants realistic, commissioned-looking trophy sprites. The drafts
(`web/art/trophies/pz-*.svg`, from `web/tools/make-trophies.mjs`) stay in the game until the new art arrives. Swapping is a drop-in.

## Deliverables
Six images, one per trophy. Each is a **PNG with a transparent background**, **1024 × 1160 px** (portrait, about 124:140). The trophy is
centred, its base sits on the bottom edge with a small margin, and the full trophy is visible: no crop, no cast shadow on the ground, no
text. Save them to `source/art/trophies/` as:

| File | Trophy | Puzzles | Look |
|---|---|---|---|
| pz-1.png | PUZZLE ROOKIE | 1 | small bronze cup, dark wood base |
| pz-3.png | PUZZLE MEISTER | 3 | polished silver cup, wood base, 1 star |
| pz-10.png | PUZZLE PRO | 10 | gold cup, wood base, 2 stars |
| pz-25.png | PUZZLE MASTER | 25 | gold cup with a green laurel wreath, 3 stars |
| pz-50.png | PUZZLE LEGEND | 50 | jade/emerald cup with gold trim, laurel, dark green marble base |
| pz-100.png | PUZZLE GRANDMASTER | 100 | gold cup wearing a small jewelled crown, laurel, purple velvet base |

## Style
- Realistic, rendered metal with real reflections, like a 3D game trophy or a product photo. Painterly is fine if it matches the card art.
- The emblem on every cup is the same **jigsaw puzzle piece**, raised or engraved. Optionally a small monkey face can sit inside the piece.
- One consistent light (from the upper left), the same camera angle and the same scale family for all six. Each tier should look clearly
  "more" than the one before, and all six should read at 40 px wide on the player card.
- Avoid: glow halos, lens flares, drawn outlines, gradient text, and anything that looks AI-melted (warped handles, asymmetric cups).

## Prompt starter (Codex / Grok / ChatGPT)
"A realistic {bronze|silver|gold|…} trophy cup on a {base}, front view, slightly from above, with an embossed jigsaw puzzle piece emblem
on the cup, studio product lighting from the upper left, isolated on a fully transparent background, no text, no shadow on the ground,
centred, full trophy visible, 1024x1160."

## Install (Claude)
Convert each PNG to `web/art/trophies/pz-N.webp` (cwebp -q 85, max 512 px tall), change the one `art:` line in `ACHIEVEMENTS`
(index.html) from `.svg` to `.webp`, rerun `tools/check-achievements.mjs` (it checks that all six load), then screenshot the card row and
the celebration.
