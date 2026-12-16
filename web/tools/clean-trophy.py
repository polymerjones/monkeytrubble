#!/usr/bin/env python3
"""Cleans a generated trophy PNG (Codex image_gen cut-outs, 2026-12-15) and writes the game's webp.

The cut-outs come with stray specks around the trophy and a reddish fringe in the semi-transparent edge pixels (left from the
matting). This keeps only the trophy itself (connected pieces of a real size), recolours every soft edge pixel from the nearest
solid pixel of the trophy (so no fringe colour can show on any background), drops the faint haze, trims to the trophy plus a small
margin and saves a webp for web/art/trophies.

Usage (from web/): python3 tools/clean-trophy.py SRC.png OUT.webp [--height 560] [--preview PREVIEW.png]
"""
import argparse
import numpy as np
from PIL import Image
from scipy import ndimage

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--height', type=int, default=560)
ap.add_argument('--preview')
a = ap.parse_args()

im = np.array(Image.open(a.src).convert('RGBA')).astype(np.float32)
rgb, al = im[..., :3], im[..., 3]

# 1. Keep the trophy: connected pieces (8-way) of visible pixels, dropping specks under 0.2% of the biggest piece.
vis = al > 24
lab, n = ndimage.label(vis, structure=np.ones((3, 3)))
sizes = ndimage.sum(vis, lab, range(1, n + 1))
keep = np.isin(lab, 1 + np.flatnonzero(sizes >= sizes.max() * 0.002))
keep = ndimage.binary_dilation(keep, iterations=2)  # keep each piece's own soft edge
al = np.where(keep, al, 0)

# 2. Faint haze out, then every soft pixel takes the colour of the nearest solid one.
al = np.clip((al - 24) * 255 / (255 - 24), 0, 255)
solid = al >= 250
_, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
soft = ~solid
rgb[soft] = rgb[iy[soft], ix[soft]]

# 3. Trim to the trophy plus a 2% margin, scale to the game's height.
ys, xs = np.nonzero(al > 0)
m = int(0.02 * max(al.shape))
y0, y1 = max(0, ys.min() - m), min(al.shape[0], ys.max() + m + 1)
x0, x1 = max(0, xs.min() - m), min(al.shape[1], xs.max() + m + 1)
out = np.dstack([rgb, al])[y0:y1, x0:x1].round().clip(0, 255).astype(np.uint8)
img = Image.fromarray(out, 'RGBA')
w = round(img.width * a.height / img.height)
img = img.resize((w, a.height), Image.LANCZOS)
img.save(a.out, 'WEBP', quality=88, method=6)
if a.preview:
    # Shown on the game's dark green and on black, side by side, to catch any fringe left.
    sheet = Image.new('RGBA', (w * 2 + 30, a.height + 20), (0, 0, 0, 255))
    sheet.paste(Image.new('RGBA', (w + 10, a.height + 20), (6, 22, 11, 255)), (0, 0))
    sheet.alpha_composite(img, (5, 10)); sheet.alpha_composite(img, (w + 20, 10))
    sheet.convert('RGB').save(a.preview)
print(f'{a.out}: {w}x{a.height}, specks dropped: {int(n - np.count_nonzero(sizes >= sizes.max() * 0.002))}')
