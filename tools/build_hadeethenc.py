#!/usr/bin/env python3
"""Build the Hadith app's «موسوعة الأحاديث» section from HadeethEnc (https://hadeethenc.com).

Source: source_data/hadith/hadeethenc/, downloaded by tools/fetch_hadeethenc.py from the site's API.
HadeethEnc's terms allow offline use when HadeethEnc.com is credited and the meaning is not changed,
so the words are copied as they are; only spaces at the ends are trimmed. Vowel marks the site leaves out are
added to the hadith text from source_data/hadith/enc-vowelled.json (tools/vowel_enc_text.py, run it first).

Output: launcher/hadith/data/enc/
  index.json        the topic tree: [{"id", "p" (parent id or null), "ar", "en", "n" (hadith in the topic and
                    its sub-topics)}], in the site's order, plus "count" and "fetched"
  core-ar.json      every hadith as the card shows it: [{"id", "t" title, "h" hadith text, "a" who reported
                    it (متفق عليه …), "g" grade, "c" [topic ids], "w" 1 if it has word meanings,
                    "q" [[start, end]] where the Prophet's own words are, see tools/hadeethenc_colour.py}], by id
  core-en.json      {id: {"t", "h", "a", "g"}} for the hadith that have an English translation; "own": 1 marks
                    the app's own translation (source_data/hadith/hadeethenc/hadeeths-en-tasama.json, made
                    Dec 2026 for the 1,246 hadith HadeethEnc has no English for; not HadeethEnc's words)
  det-ar-NN.json    loaded when a button on a card is pressed: {id: {"x" explanation, "b" [benefits],
                    "w" [[word, meaning]], "r" references}} for the hadith in core-ar.json[NN*CHUNK …]
  det-en-NN.json    the same for English: {"x", "b"}
Run: python3 tools/build_hadeethenc.py
"""
import json
import re
import sys
import pathlib
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
from hadeethenc_colour import spans_for  # noqa: E402
SRC = ROOT / 'source_data/hadith/hadeethenc'
OUT = ROOT / 'launcher/hadith/data/enc'
CHUNK = 150


def load(name):
    return json.loads((SRC / name).read_text(encoding='utf-8'))


def dump(name, data):
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def clean(t):
    return (t or '').replace('\r\n', '\n').replace('\r', '\n').strip()


MARK = re.compile('[\u064b-\u0652\u0670\u0640]')


def places(a, b):
    """Where each position of a is in b, a text that differs only in its vowel marks."""
    at, j = {}, 0
    for i, c in enumerate(a):
        if MARK.match(c):
            at[i] = j
            continue
        while MARK.match(b[j]):
            j += 1
        assert b[j] == c, (a[:i], b[:j])
        at[i] = j
        j += 1
        while j < len(b) and MARK.match(b[j]):
            j += 1
    at[len(a)] = len(b)
    return at


# The app's own English: who reported the hadith and its grade, from HadeethEnc's Arabic.
BOOKS = {'البخاري': 'al-Bukhāri', 'مسلم': 'Muslim', 'أبو داود': 'Abu Dāwūd', 'الترمذي': 'at-Tirmidhi',
         'النسائي': 'an-Nasā’i', 'النسائي في الكبرى': 'an-Nasā’i in al-Kubra', 'ابن ماجه': 'Ibn Mājah',
         'أحمد': 'Ahmad', 'مالك': 'Mālik', 'الدارمي': 'ad-Dārimi', 'الحاكم': 'al-Hākim', 'ابن حبان': 'Ibn Hibbān',
         'ابن خزيمة': 'Ibn Khuzaymah', 'الطبراني': 'at-Tabarāni', 'الطبراني في الدعاء': 'at-Tabarāni in ad-Du‘ā’',
         'ابن أبي شيبة': 'Ibn Abi Shaybah', 'الضياء المقدسي': 'ad-Diyā’ al-Maqdisi', 'أبو نعيم': 'Abu Nu‘aym',
         'عبد الرزاق': '‘Abdur-Razzāq', 'عبد الله بن أحمد': '‘Abdullāh ibn Ahmad', 'البخاري تعليقا': 'al-Bukhāri (mu‘allaq)'}
ATTR = {'متفق عليه': 'Agreed upon (al-Bukhāri and Muslim)',
        'متفق عليه بجميع رواياته': 'Agreed upon (al-Bukhāri and Muslim) in all its versions',
        'متفق عليه، واللفظ للبخاري': 'Agreed upon (al-Bukhāri and Muslim); this is al-Bukhāri’s wording',
        'متفق عليه. الرواية الأولى لفظ البخاري، والثانية لفظ مسلم': 'Agreed upon (al-Bukhāri and Muslim); the first version is al-Bukhāri’s wording and the second is Muslim’s',
        'متفق عليه، والحديث الثاني رواه مسلم.': 'Agreed upon (al-Bukhāri and Muslim); the second hadith narrated by Muslim',
        'روه البخاري': 'Narrated by al-Bukhāri', 'رواهما مسلم': 'Both narrated by Muslim',
        'رواه مسلم.\nحديث عائشة رواه مسلم': 'Narrated by Muslim; the hadith of ‘Ā’ishah narrated by Muslim',
        'رواه الترمذي\nوأحمد': 'Narrated by at-Tirmidhi and Ahmad',
        'حديث ابن عمر رضي الله عنه متفق عليه.\nحديث أبي موسى رضي الله عنه رواه البخاري': 'The hadith of Ibn ‘Umar: agreed upon (al-Bukhāri and Muslim); the hadith of Abu Mūsa: narrated by al-Bukhāri',
        'رواه عبد الرزاق، أصله متفق عليه': 'Narrated by ‘Abdur-Razzāq; its origin is agreed upon (al-Bukhāri and Muslim)',
        'الرواية الأولى: رواها مسلم\nالرواية الثانية: رواها مسلم\nالرواية الثالثة: متفق عليها': 'First version: narrated by Muslim; second version: narrated by Muslim; third version: agreed upon (al-Bukhāri and Muslim)',
        'رواه أبو داود، وأصله في صحيح مسلم': 'Narrated by Abu Dāwūd; its origin is in Sahīh Muslim'}
GRADES = {'صحيح': 'Authentic', 'حسن': 'Good (hasan)', 'حسن لغيره': 'Good due to supporting narrations',
          'صحيح لغيره': 'Authentic due to supporting narrations', 'صحيح بشواهده': 'Authentic due to supporting narrations',
          'حسن لطرقه': 'Good due to its several chains', 'حسن لشواهده': 'Good due to supporting narrations',
          'صحيح إلا (نصف يوم من)': 'Authentic, except for the words “half a day of”',
          'صحيح وحديث جابر حسن': 'Authentic; the hadith of Jābir is good (hasan)'}


def attr_en(a):
    if a in ATTR:
        return ATTR[a]
    if a.startswith('رواه '):
        parts = [p.strip() for p in a[5:].replace('،', ' و').split(' و')]
        if all(p in BOOKS for p in parts):
            b = [BOOKS[p] for p in parts]
            return 'Narrated by ' + (b[0] if len(b) == 1 else ' and '.join(b) if len(b) == 2 else ', '.join(b[:-1]) + ', and ' + b[-1])
    raise SystemExit(f'No English for the attribution {a!r}: add it to ATTR')


def grade_en(g):
    if g in GRADES:
        return GRADES[g]
    raise SystemExit(f'No English for the grade {g!r}: add it to GRADES')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob('*.json'):
        f.unlink()
    cats_ar, cats_en = load('categories-ar.json'), {c['id']: c['title'] for c in load('categories-en.json')}
    ar, en = load('hadeeths-ar.json'), load('hadeeths-en.json')
    own = load('hadeeths-en-tasama.json')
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

    vowelled = json.loads((SRC.parent / 'enc-vowelled.json').read_text(encoding='utf-8'))   # tools/vowel_enc_text.py
    core, core_en = [], {}
    for i in ids:
        h = ar[i]
        rec = {'id': i, 't': clean(h['title']), 'h': clean(h['hadeeth']), 'a': clean(h['attribution']),
               'g': clean(h['grade']), 'c': [str(c) for c in h['categories']]}
        if h['words_meanings']:
            rec['w'] = 1
        q = spans_for(i, rec['h'])
        if i in vowelled:                                 # the same letters with more vowel marks: move the spans along
            at = places(rec['h'], vowelled[i])
            rec['h'], q = vowelled[i], [(at[a], at[e]) for a, e in q]
        rec['q'] = [[a, e] for a, e in q]
        core.append(rec)
        e = en.get(i)
        if e and e.get('hadeeth'):
            core_en[i] = {'t': clean(e['title']), 'h': clean(e['hadeeth']), 'a': clean(e.get('attribution')),
                          'g': clean(e.get('grade'))}
        elif i in own:
            core_en[i] = {'t': own[i]['t'], 'h': own[i]['h'], 'a': attr_en(clean(h['attribution'])),
                          'g': grade_en(clean(h['grade'])), 'own': 1}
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
    print(len(index), 'topics,', len(core), 'hadith,', len(core_en), 'in English (',
          sum(1 for e in core_en.values() if e.get('own')), 'our own),', -(-len(ids) // CHUNK), 'detail chunks')


if __name__ == '__main__':
    main()
