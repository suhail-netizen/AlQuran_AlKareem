#!/usr/bin/env python3
"""Find the words the printed «العمدة في الأحكام» sets in red: the Prophet's own words.

The edition Suhail shared (متون طالب العلم, ed. Dr Abd al-Muhsin al-Qasim, PDF from a-alqasim.com)
prints the Prophet's words in red (#ec008c) and everything else in black. Its text is drawn with
Type 3 fonts, so no letters can be read from it, but every glyph still has its colour and place.
This script reads the glyphs of the body text (size 13), cuts them into lines and words (a word
space is a gap of more than 2.4 pt; the book justifies lines with kashida, so the spaces stay even),
finds each hadith by its red number followed by "-", and lines the words up with the words of
source_data/hadith/umdah-text.json:
  - «رضي الله عنه/عنها/عنهما/عنهم» and «عز وجل» are one glyph in the book, so one word here
  - 359 of the 414 hadith have exactly as many words as the text: word n takes the colour of word n
  - the other 55 (a gloss printed in small type, a word more or less) are lined up with difflib,
    comparing each word's glyph codes to the codes the same word has in the 359 exact hadith
  - the few words that still have no partner take their neighbours' colour; where the colour changes
    inside such a run, red starts at a « or after a ":" and ends before «قال/قالت/قلت…» (8 places,
    hadith 49, 88, 163, 166, 192, 231, 298; checked against the page images on Dec 17 2026)
Output: source_data/hadith/umdah-red.json, {"<n>": [[first, end], ...]}: the red words of hadith n as
ranges of word indexes into text.split() (end exclusive). The hadith number itself is left out.
Needs PyMuPDF. Run: python3 tools/umdah_red_from_pdf.py path/to/ar-al3omdah-fi-alahkaam.pdf
"""
import collections
import difflib
import json
import pathlib
import re
import sys

import pymupdf

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEXT = ROOT / 'source_data/hadith/umdah-text.json'
OUT = ROOT / 'source_data/hadith/umdah-red.json'
RED = 0xec008c
MARKS = re.compile('[\u064b-\u065f\u0670\u0640]')
bare = lambda s: MARKS.sub('', s)

# 1. glyphs -> lines -> words, in reading order (pages 15-243 of the PDF hold the hadith)
doc = pymupdf.open(sys.argv[1])
lines = []
for pn in range(14, 243):
    cur, lastx, base = None, None, None
    for b in doc[pn].get_text('rawdict')['blocks']:
        for ln in b.get('lines', []):
            for s in ln['spans']:
                if round(s['size'], 1) != 13.0 or not s['chars'] or s['chars'][0]['origin'][1] < 40:
                    continue          # headings, glosses in small type, the running head
                for c in s['chars']:
                    x0, _, x1, _ = c['bbox']
                    ox, oy = c['origin']
                    wide = x1 - x0 > 0.2      # marks have no width
                    if cur is None or ox > lastx + 60 or (wide and base is not None and abs(oy - base) > 12):
                        cur, base = [], None
                        lines.append(cur)
                    if wide and base is None:
                        base = oy
                    cur.append({'c': c['c'], 'red': s['color'] == RED, 'x0': x0, 'x1': x1, 'pn': pn})
                    lastx = ox
words = []
for L in lines:
    w, left = [], None
    for g in L:
        if g['x1'] - g['x0'] > 0.2:
            if left is not None and left - g['x1'] > 2.4:
                words.append(w)
                w = []
            left = g['x0'] if left is None else min(left, g['x0'])
        w.append(g)
    if w:
        words.append(w)

code = lambda w: ''.join(g['c'] for g in w)
key = lambda w: ''.join(g['c'] for g in w if g['c'] != 'v')     # 'v' is the kashida


def is_red(w):
    base = [g for g in w if g['x1'] - g['x0'] > 0.2] or w
    return sum(g['red'] for g in base) * 2 >= len(base)   # a word's « » may be black


# 2. hadith starts: a red number, then "-"
start = {}
for i, w in enumerate(words[:-1]):
    if code(w).isdigit() and all(g['red'] for g in w) and code(words[i + 1]) == '-':
        start[int(code(w))] = i
assert sorted(start) == list(range(1, 415)), 'hadith numbers not all found'
pdf = {n: words[start[n]:start.get(n + 1, len(words))] for n in range(1, 415)}

# 3. the text's words (some joined, as the book draws them as one glyph)
text = {h['n']: h['text'] for h in json.loads(TEXT.read_text(encoding='utf-8'))}


def text_words(t):
    sp = t.split()
    out, i = [], 0
    while i < len(sp):
        w, nx = bare(sp[i]), [bare(x) for x in sp[i + 1:i + 3]]
        if w == 'رضي' and len(nx) == 2 and nx[0] == 'الله' and nx[1].startswith('عن'):
            out.append((i, i + 3)); i += 3; continue
        if w == 'عز' and nx and nx[0].startswith('وجل'):
            out.append((i, i + 2)); i += 2; continue
        out.append((i, i + 1)); i += 1
    return out


tw = {n: text_words(text[n]) for n in text}
learn = collections.defaultdict(collections.Counter)
for n in text:
    if len(tw[n]) == len(pdf[n]):
        sp = text[n].split()
        for (a, b), w in zip(tw[n], pdf[n]):
            learn[' '.join(sp[a:b])][key(w)] += 1

NARR = re.compile(r'^[فو]?(?:قال|قالت|قلت|قالوا|قلنا)[:،]?$')
red = {}
exact = 0
for n in range(1, 415):
    sp, tws, pw = text[n].split(), tw[n], pdf[n]
    toks = [' '.join(sp[a:b]) for a, b in tws]
    if len(tws) == len(pw):
        flags = [is_red(w) for w in pw]
        exact += 1
    else:
        flags = [None] * len(tws)
        tk = [learn[t].most_common(1)[0][0] if learn[t] else f'?{i}' for i, t in enumerate(toks)]
        sm = difflib.SequenceMatcher(None, tk, [key(w) for w in pw], autojunk=False)
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            if tag == 'equal' or (tag == 'replace' and i2 - i1 == j2 - j1):
                for k in range(i2 - i1):
                    flags[i1 + k] = is_red(pw[j1 + k])
    flags[0] = flags[1] = False          # the number and its "-"
    i = 0
    while i < len(flags):
        if flags[i] is not None:
            i += 1; continue
        j = i
        while j < len(flags) and flags[j] is None:
            j += 1
        l, r = flags[i - 1], (flags[j] if j < len(flags) else None)
        run = range(i, j)
        if l == r or r is None and not l:
            v = [bool(l)] * len(run)
        elif not l:                       # black -> red: red starts at « or after ":"
            s = next((k for k in run if toks[k].startswith('«') or (k > i and toks[k - 1].endswith(':'))), None)
            v = [s is not None and k >= s for k in run]
        else:                             # red -> black or red -> end
            e = None
            for k in run:
                if NARR.match(bare(toks[k])):
                    e = k; break
                if r is False and toks[k].rstrip('.').endswith(('»', '؟', '!')):
                    e = k + 1; break
            v = [e is None or k < e for k in run]
        flags[i:j] = v
        i = j
    spans, k = [], 0
    while k < len(flags):
        if flags[k]:
            a = k
            while k < len(flags) and flags[k]:
                k += 1
            spans.append([tws[a][0], tws[k - 1][1]])
        else:
            k += 1
    red[str(n)] = spans

OUT.write_text(json.dumps(red, ensure_ascii=False, separators=(',', ':')).replace('],"', '],\n"') + '\n', encoding='utf-8')
print(f'{exact} hadith matched word for word, {414 - exact} lined up; '
      f'{sum(1 for s in red.values() if s)} hadith have red words -> {OUT.relative_to(ROOT)}')
