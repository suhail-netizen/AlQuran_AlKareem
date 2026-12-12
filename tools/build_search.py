#!/usr/bin/env python3
"""Build the reader's offline search data (word, root and surah search), and verify it.

Writes:
  viewer/data/search_data.js   bundled with the reader (works offline):
                               - the Tanzil "Simple" Quran text, verbatim, for word search
                               - the root of every word, from the Quranic Arabic Corpus 0.4
  tools/search_report.md       where the data came from (pinned versions, SHA-256), the licences,
                               and the cross-check of the roots against an independent root list

Sources (pinned, so the build is repeatable):
  1. Tanzil Quran Text (Simple, version 1.0.2), (C) Tanzil.net, CC BY 3.0, verbatim.
     Primary copy: npm package ar.tanzil.quran-simple.txt 1.0.0.
     Checked letter for letter against a second copy: fawazahmed0/quran-api (from api.alquran.cloud).
  2. Quranic Arabic Corpus, morphology version 0.4 (2011), Kais Dukes, University of Leeds,
     GNU GPL, "can be used in any website or application, provided its source is clearly
     indicated, and a link is made to http://corpus.quran.com". Read from the Text-Fabric copy
     q-ran/quran (Roorda and van Lit, CC BY 4.0), which keeps every annotation of the 0.4 file.
     Only the root of each word is used, unchanged.
  3. For verification only (not shipped, not shown): the Quran Roots/Stems List 0.9.1 by the
     Computer Research Center of Islamic Sciences (CRCIS, noorsoft.org), recompiled by Tanzil and
     Zekr. It was compiled independently of the Corpus. Its licence does not allow using it inside
     an app, so this script only compares against it and writes the totals to the report.

Run:  python3 tools/build_search.py
"""
import hashlib
import io
import json
import os
import re
import sys
import tarfile
import urllib.request
from collections import defaultdict
from difflib import SequenceMatcher

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_JS = os.path.join(ROOT, 'viewer', 'data', 'search_data.js')
REPORT = os.path.join(ROOT, 'tools', 'search_report.md')
APP_TEXT = os.path.join(ROOT, 'source_data', 'quran-full-tashkeel.json')

TANZIL_NPM = 'https://registry.npmjs.org/ar.tanzil.quran-simple.txt/-/ar.tanzil.quran-simple.txt-1.0.0.tgz'
FAWAZ = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/93e6f64925ae76273520d636fcaaf061129f2316/editions/ara-quransimple.min.json'
QRAN = 'https://raw.githubusercontent.com/q-ran/quran/bb97fe4b03e5a923aab0491f3d917c3c5f94f1fc/tf/0.4'
CRCIS = 'https://raw.githubusercontent.com/AbstractThinker0/quran-roots/2296e90a84f76beee43cb9c23146dbd801fc57b7/txt/quran-root.txt'

AYAHS = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
         112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53,
         89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12,
         12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26,
         30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6]
VERSION = 1      # bump when the data format changes

# Buckwalter transliteration used by the Corpus, to Arabic letters (roots only use letters).
BW = {"'": 'ء', '>': 'أ', '&': 'ؤ', '<': 'إ', '}': 'ئ', 'A': 'ا', 'b': 'ب', 'p': 'ة', 't': 'ت',
      'v': 'ث', 'j': 'ج', 'H': 'ح', 'x': 'خ', 'd': 'د', '*': 'ذ', 'r': 'ر', 'z': 'ز', 's': 'س',
      '$': 'ش', 'S': 'ص', 'D': 'ض', 'T': 'ط', 'Z': 'ظ', 'E': 'ع', 'g': 'غ', 'f': 'ف', 'q': 'ق',
      'k': 'ك', 'l': 'ل', 'm': 'م', 'n': 'ن', 'h': 'ه', 'w': 'و', 'Y': 'ى', 'y': 'ي', '{': 'ٱ'}

_cache = {}
inputs = []      # (what, url, sha256) for the report


def fetch(url, what):
    if url not in _cache:
        req = urllib.request.Request(url, headers={'User-Agent': 'quran-search-build'})
        with urllib.request.urlopen(req, timeout=180) as r:
            _cache[url] = r.read()
        inputs.append((what, url, hashlib.sha256(_cache[url]).hexdigest()))
    return _cache[url]


# ---------------------------------------------------------------- Tanzil Simple text
def tanzil_simple():
    tgz = fetch(TANZIL_NPM, 'Tanzil Simple 1.0.2 (npm)')
    with tarfile.open(fileobj=io.BytesIO(tgz)) as t:
        ayahs = json.load(t.extractfile('package/content.json'))
        licence = t.extractfile('package/license.txt').read().decode('utf-8')
    if len(ayahs) != 6236:
        raise SystemExit(f'Tanzil: {len(ayahs)} ayahs, expected 6236')
    second = [v['text'] for v in json.loads(fetch(FAWAZ, 'Tanzil Simple, second copy (fawazahmed0)'))['quran']]
    diff = [i for i, (a, b) in enumerate(zip(ayahs, second)) if a.strip() != b.strip()]
    return ayahs, licence, len(second), diff


# ---------------------------------------------------------------- Quranic Arabic Corpus 0.4 (Text-Fabric copy)
def tf_lines(name):
    raw = fetch(f'{QRAN}/{name}.tf', f'Quranic Arabic Corpus 0.4, {name}.tf (q-ran/quran)').decode('utf-8')
    head, _, body = raw.partition('\n\n')
    return head, body.split('\n')


def tf_node_values(name):
    _, lines = tf_lines(name)
    vals, n = {}, 0
    for line in lines:
        if '\t' in line:
            k, v = line.split('\t', 1)
            if '-' in k:            # "a-b<tab>value": the same value for a range of nodes
                a, b = map(int, k.split('-'))
                for x in range(a, b + 1):
                    vals[x] = v
                n = b
                continue
            n = int(k) if k else n + 1
        else:
            n, v = n + 1, line
        if v:
            vals[n] = v
    return vals


def tf_slots():
    _, lines = tf_lines('oslots')
    out, n = {}, 0
    for line in lines:
        if not line:
            continue
        if '\t' in line:
            k, v = line.split('\t')
            n = int(k)
        else:
            n, v = n + 1, line
        sl = []
        for part in v.split(','):
            if '-' in part:
                a, b = map(int, part.split('-'))
                sl.extend(range(a, b + 1))
            else:
                sl.append(int(part))
        out[n] = sl
    return out


def corpus_roots():
    """Per ayah (0..6235): list of words (space-separated units) each with its root or None."""
    head, lines = tf_lines('otype')
    ranges = {}
    for line in lines:
        if line:
            r, t = line.split('\t')
            a, b = map(int, r.split('-'))
            ranges[t] = (a, b)
    slots = tf_slots()
    root = tf_node_values('root')
    uni = tf_node_values('unicode')
    aya_a, aya_b = ranges['aya']
    if aya_b - aya_a + 1 != 6236:
        raise SystemExit('Corpus: unexpected ayah count')
    seg2aya = {}
    for i, n in enumerate(range(aya_a, aya_b + 1)):
        for w in slots[n]:
            seg2aya[w] = i
    words = [[] for _ in range(6236)]
    g_a, g_b = ranges['group']
    for n in range(g_a, g_b + 1):
        segs = slots[n]
        rs = [root[s] for s in segs if s in root]
        r = ''.join(BW[c] for c in rs[0]) if rs else None
        words[seg2aya[segs[0]]].append((''.join(uni.get(s, '') for s in segs), r))
    return words, head


# ---------------------------------------------------------------- normalising (same rules as app.js normalize())
DIAC = re.compile('[ؐ-ًؚ-ٰٟۖ-ۭـ]')


def norm_word(w):
    w = w.replace('ٱ', 'ا')
    w = DIAC.sub('', w)
    w = re.sub('[أإآٲٳ]', 'ا', w).replace('ؤ', 'و').replace('ئ', 'ي').replace('ى', 'ي').replace('ة', 'ه').replace('ء', '')
    return re.sub('[^ء-ي]', '', w)


def root_key(r):
    """Roots are compared and searched with every hamza form and alif as one letter."""
    r = re.sub('[اأإآءؤئٱ]', 'ا', r).replace('ى', 'ي')
    return r


# ---------------------------------------------------------------- CRCIS roots (verification only)
def crcis_roots():
    raw = fetch(CRCIS, 'CRCIS Quran Roots/Stems List 0.9.1 (verification only)').decode('utf-8')
    # CRCIS counts the basmala at the head of each surah (words 1-4 of its first ayah, except
    # Al-Fatiha, where it is ayah 1, and At-Tawba, which has none); the Corpus does not.
    basmala_ayahs, g = set(), 0
    for s, n in enumerate(AYAHS, 1):
        if s not in (1, 9):
            basmala_ayahs.add(g)
        g += n
    per_root = {}
    for line in raw.split('\n'):
        if not line.strip() or line.startswith('#'):
            continue
        parts = line.split('\t')
        if len(parts) < 3:
            continue
        r = parts[0].strip()
        ayahs = set()
        for item in parts[2].split(';'):
            if ':' not in item:
                continue
            a, ws = item.split(':')
            a = int(a)                                   # 0-based ayah number in the whole Quran
            if a in basmala_ayahs:
                ws = [w for w in ws.split(',') if int(w) > 4]
            if ws:
                ayahs.add(a)
        per_root.setdefault(root_key(r), set()).update(ayahs)
    return per_root


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    simple, tanzil_licence, n_second, text_diff = tanzil_simple()
    words, corpus_head = corpus_roots()

    # The app's own Uthmani text (shown in the results): map Corpus word numbers onto its words so
    # the matching word can be highlighted. They line up except in a few ayahs written as one word
    # in one text and two in the other (e.g. بعدما / بعد ما).
    app = json.load(open(APP_TEXT, encoding='utf-8'))
    app_words = [v['text'].split() for s in app for v in s['verses']]
    realigned = []
    word_map = []
    for i in range(6236):
        cw = [w for w, _ in words[i]]
        aw = app_words[i]
        if len(cw) == len(aw):
            word_map.append(list(range(len(cw))))
            continue
        sm = SequenceMatcher(None, [norm_word(w) for w in cw], [norm_word(w) for w in aw], autojunk=False)
        m = [None] * len(cw)
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            for k in range(i1, i2):
                m[k] = j1 + min(k - i1, j2 - j1 - 1) if j2 > j1 else None
        word_map.append(m)
        realigned.append(i)

    # Root index: root -> occurrences (ayah number 0..6235, word number in the app text).
    occ = defaultdict(list)
    no_root = 0
    for i, ws in enumerate(words):
        for k, (_, r) in enumerate(ws):
            if not r:
                no_root += 1
                continue
            j = word_map[i][k]
            occ[r].append((i, -1 if j is None else j))
    roots = sorted(occ, key=lambda r: (root_key(r), r))

    # ---- verification against CRCIS
    crcis = crcis_roots()
    corpus_by_key = defaultdict(set)
    for r in roots:
        corpus_by_key[root_key(r)].update(i for i, _ in occ[r])
    common = [k for k in corpus_by_key if k in crcis]
    only_corpus = sorted(k for k in corpus_by_key if k not in crcis)
    pairs_c = sum(len(corpus_by_key[k]) for k in common)
    agree = sum(len(corpus_by_key[k] & crcis[k]) for k in common)
    pairs_z = sum(len(crcis[k]) for k in common)
    identical = [k for k in common if corpus_by_key[k] == crcis[k]]
    rows = []
    for k in common:
        a, b = corpus_by_key[k], crcis[k]
        if a != b:
            rows.append((len(a ^ b), k, len(a), len(b), len(a - b), len(b - a)))
    rows.sort(reverse=True)

    # ---- write search_data.js
    def enc(lst):
        # delta-encoded ayah numbers with the word number: "ayahDelta.word" joined by spaces
        out, prev = [], 0
        for i, j in lst:
            out.append(f'{i - prev}.{j}' if j >= 0 else f'{i - prev}')
            prev = i
        return ' '.join(out)

    data = {
        'v': VERSION,
        'simple': '\n'.join(a.strip() for a in simple),
        'roots': roots,
        'occ': [enc(occ[r]) for r in roots],
    }
    with open(OUT_JS, 'w', encoding='utf-8') as f:
        f.write('// Generated by tools/build_search.py - do not edit by hand.\n')
        f.write('// "simple": Tanzil Quran Text (Simple, version 1.0.2), verbatim, one ayah per line.\n')
        for line in tanzil_licence.strip().split('\n'):
            f.write('// ' + line.lstrip('#').rstrip() + '\n')
        f.write('// "roots"/"occ": the root of each word, from the Quranic Arabic Corpus (morphology, version 0.4),\n')
        f.write('// Copyright (C) 2011 Kais Dukes, GNU General Public License, http://corpus.quran.com\n')
        f.write('window.QURAN_SEARCH = ')
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    size = os.path.getsize(OUT_JS)

    # ---- report
    pct = lambda a, b: f'{100 * a / b:.1f}%' if b else '-'
    L = []
    L.append('# Search data: sources and verification\n')
    L.append('Generated by `tools/build_search.py`. The reader bundles `viewer/data/search_data.js` '
             f'({size / 1048576:.2f} MB) so search works offline.\n')
    L.append('## Sources\n')
    L.append('| Data | Source | Licence |\n|---|---|---|')
    L.append('| Word search text | Tanzil Quran Text (Simple, version 1.0.2), tanzil.net, shipped verbatim | CC BY 3.0, verbatim copies only, source and link shown |')
    L.append('| Roots | Quranic Arabic Corpus, morphology 0.4 (2011), Kais Dukes, University of Leeds, corpus.quran.com; read from the Text-Fabric copy q-ran/quran (CC BY 4.0) | GNU GPL; may be used in any app if the source is shown with a link to corpus.quran.com |')
    L.append('| Roots, verification only | Quran Roots/Stems List 0.9.1, CRCIS (noorsoft.org), recompiled by Tanzil and Zekr | Not allowed inside an app without written permission, so it is only compared at build time and never shipped |')
    L.append('| Displayed ayah text | the app\'s own Uthmani text (source_data/quran-full-tashkeel.json) | unchanged |\n')
    L.append('### Pinned inputs (SHA-256)\n')
    for what, url, h in inputs:
        L.append(f'- {what}: `{url}`  \n  `{h}`')
    L.append('')
    L.append('## Check 1: the Tanzil text against a second copy\n')
    L.append(f'Second copy (fawazahmed0/quran-api, taken from api.alquran.cloud): {n_second} ayahs. '
             f'Ayahs that differ: **{len(text_diff)}**.\n')
    if text_diff:
        L.append('Differing ayahs (0-based): ' + ', '.join(map(str, text_diff[:50])) + '\n')
    L.append('## Check 2: Corpus roots against the independent CRCIS root list\n')
    L.append('Both lists give, for each root, the ayahs where a word from it occurs. They are compared '
             'ayah by ayah, writing every hamza form and alif as one letter (أ = ا = ء).\n')
    L.append(f'- Corpus: {len(roots)} roots, {sum(len(v) for v in occ.values())} words with a root '
             f'({no_root} words, mostly particles and pronouns, have none).')
    L.append(f'- Roots found in both lists: **{len(common)}** of {len(corpus_by_key)} '
             f'({pct(len(common), len(corpus_by_key))}). Roots with exactly the same ayahs in both: '
             f'**{len(identical)}** ({pct(len(identical), len(common))}).')
    L.append(f'- Root-ayah pairs: the Corpus lists {pairs_c}, CRCIS {pairs_z}, both agree on **{agree}** '
             f'({pct(agree, pairs_c)} of the Corpus pairs, {pct(agree, pairs_z)} of the CRCIS pairs).')
    L.append(f'- Corpus roots not in the CRCIS list ({len(only_corpus)}): ' + ' '.join(only_corpus) + '\n')
    L.append('Most differences come from the two lists analysing some words differently, not from '
             'errors. Checked by hand for the largest ones: CRCIS files الناس under انس (the Corpus: نوس), '
             'أحد under وحد (the Corpus: أحد), أولئك and آل under أول and إلى under أوي (the Corpus gives '
             'these particles and pronouns no root), ابن under ابن (the Corpus: بني), and يومئذ under يوم '
             '(the Corpus gives it no root). The CRCIS list also has misplaced word numbers in places '
             '(its own notice says it is "not verified to be accurate"). The roots with the most '
             'differing ayahs, for spot-checking:\n')
    L.append('| Root | Corpus ayahs | CRCIS ayahs | only Corpus | only CRCIS |\n|---|---|---|---|---|')
    for _, k, a, b, x, y in rows[:60]:
        L.append(f'| {k} | {a} | {b} | {x} | {y} |')
    L.append('')
    L.append('## Check 3: Corpus words against the app\'s Uthmani text\n')
    L.append(f'The Corpus words line up one to one with the app\'s text in {6236 - len(realigned)} of 6236 ayahs. '
             f'The other {len(realigned)} were aligned letter by letter (one text writes two words as one, '
             'e.g. بعدما / بعد ما): ' + ', '.join(str(i) for i in realigned) + '\n')
    with open(REPORT, 'w', encoding='utf-8') as f:
        f.write('\n'.join(L))

    print(f'search_data.js: {size} bytes, {len(roots)} roots; text diffs: {len(text_diff)}; '
          f'roots in both lists: {len(common)}/{len(corpus_by_key)}, identical: {len(identical)}; '
          f'pair agreement {pct(agree, pairs_c)} / {pct(agree, pairs_z)}; realigned ayahs: {len(realigned)}')


if __name__ == '__main__':
    main()
