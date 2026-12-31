#!/usr/bin/env python3
"""Build the data of the scholars' review page (launcher/review/hadith/): the sets of 25 hadith and the text as read.

    python3 tools/build_review_sets.py

Reads source_data/hadith/<book>-spoken.json (what the voice was given), the books' chapters from
launcher/hadith/data/, and source_data/hadith/review-points.json (places to check first).
Writes launcher/review/hadith/data/index.json and data/<book>.json.

The page itself shows only the hadith listed in launcher/hadith/data/audio.json, so newly published
recordings join the review without running this again. Run it when a -spoken.json or the points change.
Sets are cut from the whole book, so they keep their numbers when recordings are added later. Never
change SIZE or a book's order once a review has started: saved work is stored by set.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'source_data/hadith'
APP = ROOT / 'launcher/hadith/data'
OUT = ROOT / 'launcher/review/hadith/data'
SIZE = 25


def load(p):
    return json.loads(p.read_text(encoding='utf-8'))


def ordered(book):
    """-> name, [(n, printed number, chapter)] in reading order"""
    if book == 'enc':                       # by the 7 main topics, as in the app; each hadith once
        cats = {c['id']: c for c in load(APP / 'enc/index.json')['cats']}

        def root(c):
            while cats[c]['p']:
                c = cats[c]['p']
            return c
        roots = [c for c in cats if not cats[c]['p']]
        rows = [(min(roots.index(root(c)) for c in h['c']), int(h['id'])) for h in load(APP / 'enc/core-ar.json')]
        return {'ar': 'موسوعة الأحاديث', 'en': 'Hadith Encyclopedia'}, [(n, str(n), cats[roots[r]]['ar']) for r, n in sorted(rows)]
    d = load(APP / f'{book}.json')

    def chapter(n):
        return next((b['name'] for b in d.get('books', []) if b['from'] <= n <= b['to']), '')
    return d['name'], [(h['n'], h.get('label') or str(h['n']), chapter(h['n'])) for h in d['hadith']]


def main():
    points = load(SRC / 'review-points.json')
    OUT.mkdir(parents=True, exist_ok=True)
    index = []
    for book in ('nawawi', 'umdah', 'bulugh', 'enc'):
        src = SRC / f'{book}-spoken.json'
        if not src.exists():
            continue
        spoken = {h['n']: h for h in load(src)}
        name, rows = ordered(book)
        texts, sets = {}, []
        for n, label, _ in rows:
            if n not in spoken:
                continue
            h = {'l': label, 't': spoken[n]['text']}
            if spoken[n].get('changes'):
                h['c'] = spoken[n]['changes']
            if points.get(book, {}).get(str(n)):
                h['p'] = points[book][str(n)]
            texts[n] = h
        for i in range(0, len(rows), SIZE):
            part = [r for r in rows[i:i + SIZE] if r[0] in texts]
            printed = {str(r[0]): r[1] for r in part if r[1] != str(r[0])}      # printed number, where it differs
            sets.append({'id': f'{book}-{i // SIZE + 1}', 'n': [r[0] for r in part],
                         'c': list(dict.fromkeys(r[2] for r in part if r[2])),
                         'q': [r[0] for r in part if 'p' in texts[r[0]] or 'c' in texts[r[0]]],
                         **({'l': printed} if printed else {})})
        index.append({'id': book, 'ar': name['ar'], 'en': name['en'], 'sets': sets})
        (OUT / f'{book}.json').write_text(json.dumps(texts, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print(book, len(texts), 'hadith,', len(sets), 'sets,', sum(len(s['q']) for s in sets), 'to check first')
    (OUT / 'index.json').write_text(json.dumps(index, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


if __name__ == '__main__':
    main()
