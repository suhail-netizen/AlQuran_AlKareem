#!/usr/bin/env python3
"""Build the Hadith app's «موسوعة الأحاديث» section from HadeethEnc (https://hadeethenc.com).

Source: source_data/hadith/hadeethenc/, downloaded by tools/fetch_hadeethenc.py from the site's API.
HadeethEnc's terms allow offline use when HadeethEnc.com is credited and the meaning is not changed,
so the words are copied as they are; only spaces at the ends are trimmed.

Output: launcher/hadith/data/enc/
  index.json        the topic tree: [{"id", "p" (parent id or null), "ar", "en", "n" (hadith in the topic and
                    its sub-topics)}], in the site's order, plus "count" and "fetched"
  core-ar.json      every hadith as the card shows it: [{"id", "t" title, "h" hadith text, "a" who reported
                    it (متفق عليه …), "g" grade, "c" [topic ids], "w" 1 if it has word meanings}], by id
  core-en.json      {id: {"t", "h", "a", "g"}} for the hadith that have an English translation
  det-ar-NN.json    loaded when a button on a card is pressed: {id: {"x" explanation, "b" [benefits],
                    "w" [[word, meaning]], "r" references}} for the hadith in core-ar.json[NN*CHUNK …]
  det-en-NN.json    the same for English: {"x", "b"}
Run: python3 tools/build_hadeethenc.py
"""
import json
import pathlib
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'source_data/hadith/hadeethenc'
OUT = ROOT / 'launcher/hadith/data/enc'
CHUNK = 150


def load(name):
    return json.loads((SRC / name).read_text(encoding='utf-8'))


def dump(name, data):
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def clean(t):
    return (t or '').replace('\r\n', '\n').replace('\r', '\n').strip()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob('*.json'):
        f.unlink()
    cats_ar, cats_en = load('categories-ar.json'), {c['id']: c['title'] for c in load('categories-en.json')}
    ar, en = load('hadeeths-ar.json'), load('hadeeths-en.json')
    ids = sorted(ar, key=int)

    # Topic sizes: the hadith filed under a topic or any topic below it, each counted once.
    kids = {}
    for c in cats_ar:
        kids.setdefault(c['parent_id'], []).append(c['id'])
    direct = {}
    for i in ids:
        for c in ar[i]['categories']:
            direct.setdefault(str(c), set()).add(i)

    def under(cid):
        s = set(direct.get(cid, ()))
        for k in kids.get(cid, ()):
            s |= under(k)
        return s

    index = [{'id': c['id'], 'p': c['parent_id'], 'ar': clean(c['title']), 'en': clean(cats_en.get(c['id'], '')),
              'n': len(under(c['id']))} for c in cats_ar]
    index = [c for c in index if c['n']]
    dump('index.json', {'count': len(ids), 'chunk': CHUNK, 'fetched': datetime.now(timezone.utc).strftime('%Y-%m-%d'),
                        'cats': index})

    core, core_en = [], {}
    for i in ids:
        h = ar[i]
        rec = {'id': i, 't': clean(h['title']), 'h': clean(h['hadeeth']), 'a': clean(h['attribution']),
               'g': clean(h['grade']), 'c': [str(c) for c in h['categories']]}
        if h['words_meanings']:
            rec['w'] = 1
        core.append(rec)
        e = en.get(i)
        if e and e.get('hadeeth'):
            core_en[i] = {'t': clean(e['title']), 'h': clean(e['hadeeth']), 'a': clean(e.get('attribution')),
                          'g': clean(e.get('grade'))}
    dump('core-ar.json', core)
    dump('core-en.json', core_en)

    for n in range(0, len(ids), CHUNK):
        part = ids[n:n + CHUNK]
        det = {}
        for i in part:
            h = ar[i]
            d = {'x': clean(h['explanation']), 'b': [clean(b) for b in h['hints'] if clean(b)],
                 'r': clean(h['reference'])}
            if h['words_meanings']:
                d['w'] = [[clean(w['word']), clean(w['meaning'])] for w in h['words_meanings']]
            det[i] = d
        dump(f'det-ar-{n // CHUNK:02d}.json', det)
        det_en = {}
        for i in part:
            e = en.get(i)
            if e and (e.get('explanation') or e.get('hints')):
                det_en[i] = {'x': clean(e.get('explanation')), 'b': [clean(b) for b in e.get('hints') or [] if clean(b)]}
        dump(f'det-en-{n // CHUNK:02d}.json', det_en)
    print(len(index), 'topics,', len(core), 'hadith,', len(core_en), 'in English,', -(-len(ids) // CHUNK), 'detail chunks')


if __name__ == '__main__':
    main()
