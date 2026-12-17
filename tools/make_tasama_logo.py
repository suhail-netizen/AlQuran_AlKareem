#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Traces the Tasama (تسامى) logo from tools/brand/tasama-logo-source.jpg into clean SVG files in
launcher/brand/. The source has dark ink letters with a gold offset shadow on cream; both layers
are traced separately with potrace, so each can take its own colour. The letters (ت س ا م ى and the
two dots of the ت) are kept apart from the small decorative marks around them, the ornaments, which
are drawn in a softer colour without a shadow (Suhail, Dec 17 2026).

Needs the potrace command line tool (apt install potrace), numpy, scipy and Pillow. Rerun only if the
source image changes, then run tools/make_tasama_icons.js for the PNG app icons:

    python3 tools/make_tasama_logo.py

Files written (all share one viewBox, so they line up exactly):
  logo-tasama-original.svg           navy ink + gold, the colours of the supplied artwork
  logo-tasama.svg                    brand green ink + gold, for light (cream) backgrounds
  logo-tasama-cream.svg              cream ink + gold, for green and dark backgrounds
  logo-tasama-watermark.svg          all gold at 15%, watermark on the green start screens
  logo-tasama-watermark-cream.svg    green at 20% on an opaque cream halo, apps menu (light)
  logo-tasama-watermark-darkpage.svg gold at 20% on an opaque dark halo, apps menu (dark)
"""

import os
import re
import subprocess
import tempfile

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tools', 'brand', 'tasama-logo-source.jpg')
OUT = os.path.join(ROOT, 'launcher', 'brand')
SCALE = 4          # trace at 4x the source size for smoother curves
GREEN, GOLD, CREAM = '#1f5c3f', '#d4ae62', '#f5efe3'
LABEL = 'تسامى · Tasāmā'
# The letters are the two big strokes (تسا and مى) plus the two dots of the ت, found at this point
# of the 1024 px source; every other ink shape is an ornament.
DOTS_AT = (810, 395)


def masks():
    im = Image.open(SRC).convert('RGB')
    big = im.resize((im.width * SCALE, im.height * SCALE), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2.2))
    a = np.asarray(big).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = (r * 299 + g * 587 + b * 114) // 1000
    ink = lum < 120
    gold = (~ink) & ((r - b) > 45) & (lum < 225)
    lab, n = ndimage.label(ink)
    areas = ndimage.sum(ink, lab, range(1, n + 1))
    letters = set((np.argsort(areas)[-2:] + 1).tolist()) | {int(lab[DOTS_AT[1] * SCALE, DOTS_AT[0] * SCALE])}
    letter = np.isin(lab, list(letters))
    # each piece of gold shadow belongs to the nearest ink shape
    _, (iy, ix) = ndimage.distance_transform_edt(~ink, return_indices=True)
    near_letter = letter[iy, ix]
    return big.size, ink, gold, letter, ink & ~letter, gold & near_letter


def trace(mask, tmp, name):
    pbm, svg = os.path.join(tmp, name + '.pbm'), os.path.join(tmp, name + '.svg')
    Image.fromarray(np.where(mask, 0, 255).astype(np.uint8)).save(pbm)
    subprocess.run(['potrace', pbm, '-s', '-o', svg, '-t', '60', '-a', '1.1', '-O', '0.4', '--flat'], check=True)
    return ' '.join(re.findall(r'<path d="([^"]+)"', open(svg).read())).replace('\n', ' ')


def main():
    (w, h), ink, gold, letter, orn, letter_gold = masks()
    ys, xs = np.where(ink | gold)
    pad = 40
    x0, y0, x1, y1 = xs.min() - pad, ys.min() - pad, xs.max() + pad, ys.max() + pad
    with tempfile.TemporaryDirectory() as tmp:
        d_ink, d_gold = trace(ink, tmp, 'ink'), trace(gold, tmp, 'gold')
        d_let, d_orn, d_lgold = trace(letter, tmp, 'letter'), trace(orn, tmp, 'orn'), trace(letter_gold, tmp, 'lgold')
    head = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {y0} {x1 - x0} {y1 - y0}"'
    g = f'<g transform="translate(0,{h}) scale(0.1,-0.1)">'

    def logo(ink_c, gold_c):
        return f'<path fill="{gold_c}" d="{d_gold}"/><path fill="{ink_c}" d="{d_ink}"/>'

    def soft(ink_c, gold_c, orn_c, orn_op):   # letters with their gold shadow; ornaments softer, no shadow
        return (f'<path class="shadow" fill="{gold_c}" d="{d_lgold}"/><path class="letters" fill="{ink_c}" d="{d_let}"/>'
                f'<path class="ornaments" fill="{orn_c}" fill-opacity="{orn_op}" d="{d_orn}"/>')

    def halo(c):   # opaque outline in the page colour, so the faint logo clears the star pattern behind it
        return (f'<defs><path id="s" d="{d_gold}"/><path id="i" d="{d_ink}"/></defs>'
                f'<g fill="{c}" stroke="{c}" stroke-width="260" stroke-linejoin="round"><use href="#s"/><use href="#i"/></g>')

    def faint(c):   # the logo in one colour, reusing the paths defined by halo()
        return f'<g opacity="0.2" fill="{c}"><use href="#s"/><use href="#i"/></g>'

    files = {
        'logo-tasama-original.svg': f'{head} role="img" aria-label="{LABEL}">{g}{logo("#101627", "#c29d5c")}</g></svg>',
        'logo-tasama.svg': f'{head} role="img" aria-label="{LABEL}">{g}{soft(GREEN, GOLD, GOLD, 0.85)}</g></svg>',
        'logo-tasama-cream.svg': f'{head} role="img" aria-label="{LABEL}">{g}{soft(CREAM, GOLD, GOLD, 0.6)}</g></svg>',
        'logo-tasama-watermark.svg': f'{head} aria-hidden="true">{g}<g opacity="0.15">{logo(GOLD, GOLD)}</g></g></svg>',
        'logo-tasama-watermark-cream.svg': f'{head} aria-hidden="true">{g}{halo(CREAM)}{faint(GREEN)}</g></svg>',
        'logo-tasama-watermark-darkpage.svg': f'{head} aria-hidden="true">{g}{halo("#0f1a15")}{faint(GOLD)}</g></svg>',
    }
    for name, svg in files.items():
        with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
            f.write(svg + '\n')
        print(name, os.path.getsize(os.path.join(OUT, name)), 'bytes')


if __name__ == '__main__':
    main()
