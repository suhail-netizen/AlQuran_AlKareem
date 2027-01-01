#!/usr/bin/env python3
"""Completes the vowel marks in the text of موسوعة الأحاديث as the cards show it (Suhail, 1 Jan 2027).

    python3 tools/vowel_enc_text.py        then: python3 tools/build_hadeethenc.py

HadeethEnc leaves about 1,100 of its hadith almost without vowel marks, and single words in 1,400 more. This writes
source_data/hadith/enc-vowelled.json, {id: text}, for every hadith it changes. Only marks are added or replaced: the
letters, spaces and punctuation stay HadeethEnc's (checked below). A word is touched only when a mark is missing, or
when enc-corrections.json says its marks were a slip. The marks are those of the text the computer voice reads
(tools/build_enc_spoken.py); a word before a stop keeps its real ending, not the silent one. Endings that text does
not give are in enc-endings.json {id: {number of the word in the hadith: word}}.
"""
import difflib
import itertools
import json
import re
import sys

import arabic_endings
import build_enc_spoken as e

s = e.s
DIR = s.ROOT / 'source_data/hadith'
M = e.M
FIXED_END = ['قَالَ', 'فَقَالَ', 'وَقَالَ', 'قَالَتْ', 'وَقَالَتْ', 'فَقَالَتْ', 'نَعَمْ', 'مَرْفُوعًا', 'عَنْهُ', 'مِنْهُ', 'إِلَيْهِ', 'عَلَيْهِ', 'فِيهِ', 'بِهِ', 'عَنْهُمْ', 'مِنْهُمْ', 'ثُمَّ', 'هُوَ', 'هِيَ', 'وَهِيَ', 'فَهِيَ', 'وَهُوَ', 'فَهُوَ', 'ذَلِكَ', 'عَنْهُنَّ', 'لَهُ', 'كَذَلِكَ', 'مَاجَهْ']     # always end so
ROOT_H = {'الله', 'لله', 'والله', 'بالله', 'اله', 'الاله', 'وجه', 'الوجه', 'فقه', 'الفقه', 'كره', 'شبه', 'الشبه', 'نبيه', 'فقيه', 'وجوه', 'الوجوه', 'المياه', 'مياه', 'كاره', 'السفيه', 'سفيه', 'بالوجه', 'يكره', 'اكره', 'تكره', 'ماجه'}   # ه of the word itself
ILLA = {'إلا', 'وإلا'}
WHOLE = {'5832': 'عَنْ أَنَسِ بْنِ مَالِكٍ رَضِيَ اللَّهُ عَنْهُ مَرْفُوعًا: «مَا مِنْ نَبِيٍّ إِلَّا وَقَدْ أَنْذَرَ أُمَّتَهُ الْأَعْوَرَ الْكَذَّابَ، أَلَا إِنَّهُ أَعْوَرُ، وَإِنَّ رَبَّكُمْ - عَزَّ وَجَلَّ - لَيْسَ بِأَعْوَرَ، مَكْتُوبٌ بَيْنَ عَيْنَيْهِ ك ف ر»'}      # not in the voice's text
LETTERS = {'الم', 'يس', 'طه', 'حم', 'ص', 'ق', 'ن', 'المص', 'الر'}            # letters at the start of suras
W = re.compile(f'[\u0621-\u064a{M}]+')
SALLA = 'صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ'
LET = re.compile(f'([\u0621-\u063a\u0641-\u064a])([{M}\u0640]*)')
load = lambda n: json.loads((DIR / n).read_text(encoding='utf-8')) if (DIR / n).exists() else {}
marks = lambda v: ''.join(sorted(v.replace('\u0640', '')))


def words(t):
    return [(m.start(), m.end(), m[0]) for m in W.finditer(t) if e.bare(m[0])]


def pairs(t):
    return [[m[1], marks(m[2])] for m in LET.finditer(t)]


def align(src, tgt):
    """For each letter of src, the marks of the same letter in tgt (None where the letters differ)."""
    a, b = pairs(src), pairs(s.nfc(tgt))
    x, y = ''.join(c for c, _ in a), ''.join(c for c, _ in b).replace('ٱ', 'ا')
    out = [None] * len(a)
    if x == y:
        return [v for _, v in b]
    for i, j, n in difflib.SequenceMatcher(None, x, y, autojunk=False).get_matching_blocks():
        if n >= 3:
            for k in range(n):
                out[i + k] = b[j + k][1]
    return out


def swap(t, a, b):
    """Replaces the phrase a in t, whatever the order of a letter's marks; returns the text and how many times."""
    pat = ''.join(f'{re.escape(c)}(?:{"|".join({"".join(p) for p in itertools.permutations(m)})})(?![{M}])' if c else re.escape(o)
                  for c, m, o in re.findall(f'([\u0621-\u063a\u0641-\u064a])([{M}]*)|(.)', s.nfc(a)))
    return re.subn(f'(?<![\u0621-\u0652]){pat}(?![\u0621-\u0652])', b, t)


def main():
    joined, FIXED, ENDS = e.main(ends=True), load('enc-corrections.json'), load('enc-endings.json')
    TEXT = load('enc-text-corrections.json')               # wrong marks, {id: [[as written, corrected]]}
    spoken = {str(h['n']): h['text'] for h in load('enc-spoken.json')}
    out, need, count, partial = {}, {}, 0, {}
    for h in e.source():
        i, t = h['id'], h['h']
        if i not in spoken:
            if i in WHOLE:
                assert e.bare(WHOLE[i]) == e.bare(t), i
                out[i] = WHOLE[i]
            else:
                partial[i] = ['(not recorded)']
            continue
        t0 = s.nfc(t) if s.nfc(t) == t else t
        J = align(t0, joined.get(i, '').replace('ﷺ', ' ' + SALLA + ' '))
        S = align(t0, spoken[i].replace('هْ', 'هْ'))
        fixed = {e.bare(x[1]) for x in FIXED.get(i, [])}
        refs = [m.span() for m in re.finditer(r'[\[(][^\[\]()]*[0-9٠-٩]+[^\[\]()]*[\])]', t0)]      # [البقرة: 255] stays as it is
        res, last, k, n = [], 0, 0, 0
        W0, n = words(t0), 0
        for a, b, w in W0:
            prev, n = (res[-1] if last and last == W0[n - 1][1] else W0[n - 1][2]) if n else '', n + 1      # the word before, as completed
            P = pairs(w)
            if len(P) > 1 and P[-1][0] in 'اى' and '\u064b' in P[-1][1]:      # مرفوعاً: its mark belongs to the letter before
                P[-2][1], P[-1][1] = marks(P[-2][1].replace('\u064e', '') + '\u064b'), ''
            js, ss = J[k:k + len(P)], S[k:k + len(P)]
            k += len(P)
            nxt = t0[b:]
            stop = bool(re.match(r'\s*[»)﴾"”}\]]*\s*(?:[،.؛:؟!,;-]|$)', nxt))
            bare = e.bare(w).replace('\u0640', '')
            if any(x <= a < y for x, y in refs) or bare in LETTERS:
                continue
            gap = bare == w and len(w) > 1 or e.gaps(e.norm(w), False) or bare in ILLA and '\u0651' not in w
            if not gap and bare not in fixed:
                continue
            res.append(t0[last:a])
            last = b
            given = ENDS.get(i, {}).get(str(n))
            new, open_end = [], False
            G = [v for _, v in pairs(given)] if given else None
            end = len(P) - 1                                   # the letter that carries the ending
            while end > 0 and P[end][0] == 'ا' and not P[end][1]:
                end -= 1
            for q, (c, v) in enumerate(P):
                x, y = ss[q], js[q]
                if G:
                    u = G[q]
                elif q >= end and (stop or (x == '\u0652' and y != x and v != x)):     # silent in the recording
                    u = v                                     # what the source leaves out is asked for: enc-endings.json
                    if q == end and not set(v) - {'\u0651'}:
                        if end < len(P) - 1:                  # …ا
                            u = '\u064b' if y and '\u064b' in y and not re.search('(ها|نا|هما|كما)$', bare) else '\u064e' if re.search('(ها|نا|ما|ذا|لا|يا)$', bare) else (x or '') if bare.endswith('وا') else ''
                        if '\u0651' in (x or '') + (y or '') + v and '\u0651' not in u:
                            u = '\u0651' + u
                        open_end = not set(u) - {'\u0651'} and not bare.endswith('وا') and (end < len(P) - 1 or '\u0651' in u or not (c in 'اىآ' or c in 'وي' and q and ('\u0650' if c == 'ي' else '\u064f') in new[-1]))
                else:
                    u = x if x is not None else (y if y is not None else v)
                    u = u or y or v
                    if q == end and '\u064b' in (y or '') + v and '\u064e' in (x or '') and '\u064b' not in u:
                        u = u.replace('\u064e', '\u064b')                            # {…تَرْتِيلًا}: read as a long a in the recording
                u = u or v
                nx = P[q + 1] if q + 1 < len(P) else None
                if not u and not (open_end and q == end) and nx and nx[0] in 'اى' and not nx[1] and c not in 'اىآ' and not (c == 'و' and q + 2 == len(P) and q > 1):
                    if q > 0 or c not in 'وفبكل' or bare in ('لا', 'كان', 'كانت', 'كانوا', 'كانا'):
                        u = '\u064e'
                if c == 'ا' and u in ('\u064e', '\u064b'):
                    u = ''
                new.append(c + ''.join(sorted(u, key=lambda z: z != '\u0651')))
            r = s.nfc(''.join(new))
            g = e.gaps(r, False)
            if open_end and end not in g and not [x for x in g if x != end]:
                g = [end]
            if bare in ILLA:
                r, g = s.nfc(('وَ' if bare[0] == 'و' else '') + 'إِلَّا'), []
            if g == [end] and not given and P[end][0] == 'ه' and bare not in ROOT_H and len(P) > 2:      # the pronoun: بيته، به
                v = ''.join(pairs(r)[-2][1])
                v = v if set(v) - {'\u0651'} else {'ي': '\u0650', 'و': '\u064f', 'ا': '\u064f'}.get(P[-2][0], '')
                if set(v) & set('\u064e\u064f\u0650') or P[-2][0] in 'يوا':
                    r, g = r + ('\u0650' if '\u0650' in v or P[-2][0] == 'ي' else '\u064f'), []
            if g == [end] and bare == 'وسلم' and re.search('عليه $', e.bare(t0[:a])):
                r, g = s.nfc('وَسَلَّمَ'), []
            if g == [end] and not given and end == len(P) - 1:
                v = arabic_endings.ending(r, prev, nxt, e.bare)
                if v:
                    r, g = s.nfc(r + v), []
            if g == [end] and not given:
                x = [s.nfc(x) for x in FIXED_END if e.bare(x) == bare]
                if x:
                    r, g = x[0], []
            if g:
                (need if g == [end] else partial).setdefault(i, {})[str(n)] = [w, r, t0[max(0, a - 60):a], t0[b:b + 40]]
            count += r != s.nfc(w)
            res.append(r if r != s.nfc(w) else w)
        res.append(t0[last:])
        r = ''.join(res)
        r = re.sub('(?<![\u0621-\u0652])((?:[وفبك][\u064e\u0650]?)?ال(?!ت[\u064e\u0650](?:ق|ف|م|ح)))([ثدذرزسشصضطظنت])([\u064b-\u0650])(?!\u0651)', '\\1\\2\u0651\\3', r)      # النَبي: النَّبي
        r = re.sub('(?<![\u0621-\u0652])([وف]\u064e)?ه(\u064fو|\u0650ي)(?![\u0621-\u0652])', '\\1ه\\2\u064e', r)      # هُو: هُوَ
        for a, b in TEXT.get(i, []):
            r, c = swap(r, a, b)
            if not c and not swap(r, b, b)[1]:
                print('text correction not applied', i, a)
        if r != t0:
            assert e.bare(r).replace('\u0640', '') == e.bare(t0).replace('\u0640', ''), i
            out[i] = r
    (DIR / 'enc-vowelled.json').write_text(json.dumps(out, ensure_ascii=False, indent=0) + '\n', encoding='utf-8')
    print(len(out), 'hadith changed,', count, 'words;', sum(map(len, need.values())), 'endings still missing in', len(need), 'hadith; other gaps', sum(map(len, partial.values())), 'in', len(partial))
    return need, partial


if __name__ == '__main__':
    need, partial = main()
    if '--need' in sys.argv:
        print(json.dumps([need, partial], ensure_ascii=False))
