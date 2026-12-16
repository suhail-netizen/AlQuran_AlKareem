#!/usr/bin/env python3
"""Build the optional tafsir / translation downloads for the Quran reader, and verify them.

Each work is taken from a primary source and checked, ayah by ayah, against a second source
that was published independently (a different organisation's copy). The script writes:

  viewer/tafsir/<id>.json      the text the reader downloads: {"id", "v", "s": [[ayah texts] x 114]}
  viewer/tafsir/catalog.json   names, credits, licence notes, sizes and SHA-256 checksums
  tools/tafsir_report.md       the verification report: sources, versions, checksums, and every
                               ayah where the two sources differ, for a scholar to spot-check

Sources are pinned to exact commits / versions so the build is repeatable. Run:
    python3 tools/build_tafsir.py
Nothing in the text is changed except trimming whitespace; the Muyassar surah introductions that
the King Fahd Complex added in its newer edition are not part of the shipped (Tanzil) text.
"""
import hashlib
import io
import json
import os
import re
import sys
import tarfile
import time
import unicodedata
import urllib.error
import urllib.request
from difflib import SequenceMatcher

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'viewer', 'tafsir')
REPORT = os.path.join(ROOT, 'tools', 'tafsir_report.md')

SPA5K = 'https://raw.githubusercontent.com/spa5k/tafsir_api/311a038bf532fa84566ca1bb2cdbeb210da3d5ed'
FAWAZ = 'https://raw.githubusercontent.com/fawazahmed0/quran-api/93e6f64925ae76273520d636fcaaf061129f2316'
QURAN_JSON = 'https://registry.npmjs.org/quran-json/-/quran-json-3.1.2.tgz'
QURANENC = 'https://quranenc.com/api/v1/translation/sura'   # the publisher's live copy (not pinned: SHA-256 recorded)
INDEX = os.path.join(ROOT, 'viewer', 'data', 'app_index.js')

AYAHS = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
         112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53,
         89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12,
         12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26,
         30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6]

_cache = {}
DISK_CACHE = os.environ.get('TAFSIR_CACHE')   # optional folder to keep downloads between runs


def fetch(url):
    if url not in _cache:
        disk = os.path.join(DISK_CACHE, hashlib.sha1(url.encode()).hexdigest()) if DISK_CACHE else None
        if disk and os.path.exists(disk):
            with open(disk, 'rb') as f:
                _cache[url] = f.read()
        else:
            req = urllib.request.Request(url, headers={'User-Agent': 'tafsir-build'})
            for attempt in range(8):
                try:
                    with urllib.request.urlopen(req, timeout=120) as r:
                        _cache[url] = r.read()
                    break
                except urllib.error.HTTPError as e:   # GitHub rate-limits many quick requests: wait and retry
                    if e.code not in (429, 502, 503) or attempt == 7:
                        raise
                    time.sleep(15 * (attempt + 1))
            if disk:
                os.makedirs(DISK_CACHE, exist_ok=True)
                with open(disk, 'wb') as f:
                    f.write(_cache[url])
    return _cache[url]


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def blank():
    return [[''] * n for n in AYAHS]


def from_fawaz(edition):
    url = f'{FAWAZ}/editions/{edition}.min.json'
    raw = fetch(url)
    out = blank()
    for v in json.loads(raw)['quran']:
        out[v['chapter'] - 1][v['verse'] - 1] = v['text'].strip()
    return out, [(url, sha256(raw))]


def from_spa5k(slug):
    out, inputs = blank(), []
    for s in range(1, 115):
        url = f'{SPA5K}/tafsir/{slug}/{s}.json'
        raw = fetch(url)
        inputs.append((url, sha256(raw)))
        for v in json.loads(raw):
            out[v['surah'] - 1][v['ayah'] - 1] = v['text'].strip()
    combined = sha256(''.join(h for _, h in inputs).encode())
    return out, [(f'{SPA5K}/tafsir/{slug}/{{1..114}}.json', f'{combined} (SHA-256 of the 114 file hashes)')]


def from_quran_json(lang):
    raw = fetch(QURAN_JSON)
    with tarfile.open(fileobj=io.BytesIO(raw)) as t:
        data = json.load(t.extractfile(f'package/dist/quran_{lang}.json'))
    out = blank()
    for ch in data:
        for v in ch['verses']:
            out[ch['id'] - 1][v['id'] - 1] = v['translation'].strip()
    return out, [(QURAN_JSON, sha256(raw))]


def from_quranenc(key):
    out, inputs = blank(), []
    for s in range(1, 115):
        url = f'{QURANENC}/{key}/{s}'
        raw = fetch(url)
        inputs.append((url, sha256(raw)))
        for v in json.loads(raw)['result']:
            out[int(v['sura']) - 1][int(v['aya']) - 1] = v['translation'].strip()
    combined = sha256(''.join(h for _, h in inputs).encode())
    return out, [(f'{QURANENC}/{key}/{{1..114}}', f'{combined} (SHA-256 of the 114 file hashes)')]


def page_ranges():
    """[(first surah, first ayah, last surah, last ayah)] for the 604 Mushaf pages, from the reader's index."""
    text = open(INDEX, encoding='utf-8').read()
    data = json.loads(text[text.index('{'):text.rindex('}') + 1])
    return [(*p['first'], *p['last']) for p in data['pages']]


def ayahs_on(r):
    s, a, s2, a2 = r
    while (s, a) <= (s2, a2):
        yield s, a
        a += 1
        if a > AYAHS[s - 1]:
            s, a = s + 1, 1


# ---- Comparison ----
AR_MARKS = re.compile('[ؐ-ًؚ-ٰٟۖ-ۭـ]')


def norm(text, arabic):
    """Letters and digits only: ignores punctuation, spacing, brackets and (Arabic) diacritics."""
    t = unicodedata.normalize('NFKC', text)
    if arabic:
        t = AR_MARKS.sub('', t)
        t = re.sub('[إأآٱ]', 'ا', t).replace('ى', 'ي').replace('ة', 'ه')
    t = t.lower()
    return re.sub(r'[\W_]+', '', t)


def muyassar_body(text):
    """The newer edition puts a surah introduction before the first ayah's tafsir, ending at [التفسير]."""
    return text.split('[التفسير]', 1)[1] if '[التفسير]' in text else text


def compare(primary, secondary, arabic, body=lambda t: t):
    """body() takes the comparable part of the second source's text. An ayah whose second-source text is
    the same as the next or previous ayah's is marked 'grouped': that source explains several ayahs together."""
    same, close, diff = 0, [], []
    for s in range(114):
        for a in range(AYAHS[s]):
            p = norm(primary[s][a], arabic)
            q = norm(body(secondary[s][a]), arabic)
            if p == q:
                same += 1
                continue
            grouped = any(0 <= b < AYAHS[s] and secondary[s][b] == secondary[s][a] for b in (a - 1, a + 1))
            if grouped:
                # The group's text should contain this ayah's tafsir from the primary source.
                ratio = SequenceMatcher(None, p, q, autojunk=False).find_longest_match(0, len(p), 0, len(q)).size / max(1, len(p))
            else:
                ratio = SequenceMatcher(None, p, q, autojunk=False).ratio()
            (close if ratio >= 0.97 else diff).append((s + 1, a + 1, ratio, grouped))
    return same, close, diff


def words(text):
    t = unicodedata.normalize('NFKC', text)
    t = AR_MARKS.sub('', t)
    t = re.sub('[إأآٱ]', 'ا', t).replace('ى', 'ي').replace('ة', 'ه').lower()
    return re.findall(r'[^\W_]+', t)


def compare_words(primary, secondary, arabic, body=lambda t: t):
    """For works whose copies order a sentence differently or quote the ayah in another script (Jalalayn):
    the share of the primary text's 3-word sequences that also occur in the second copy of that ayah (or of
    its group). 100% means every phrase is found; spelling and punctuation are ignored."""
    same, close, diff = 0, [], []
    for s in range(114):
        for a in range(AYAHS[s]):
            pw = words(primary[s][a])
            qw = words(body(secondary[s][a]))
            if pw == qw:
                same += 1
                continue
            A = {tuple(pw[i:i + 3]) for i in range(max(1, len(pw) - 2))}
            B = {tuple(qw[i:i + 3]) for i in range(max(1, len(qw) - 2))}
            grouped = any(0 <= b < AYAHS[s] and secondary[s][b] == secondary[s][a] for b in (a - 1, a + 1))
            ratio = len(A & B) / max(1, len(A))
            if ratio == 1:
                same += 1
            else:
                (close if ratio >= 0.9 else diff).append((s + 1, a + 1, ratio, grouped))
    return same, close, diff


def siraj_body(text):
    """The fawazahmed0 copy prints the ayah, then its word meanings in brackets; an ayah with no
    difficult words has no brackets."""
    m = re.search(r'\((.*)\)\s*$', text, re.S)
    return m.group(1) if m else ''


WORKS = [
    {
        'id': 'ar-muyassar',
        'kind': 'tafsir',
        'lang': 'ar',
        'name': {'ar': 'التفسير الميسر', 'en': 'Al-Tafsir Al-Muyassar (Arabic)'},
        'short': {'ar': 'الميسر', 'en': 'Muyassar'},
        'by': {'ar': 'مجمع الملك فهد لطباعة المصحف الشريف', 'en': 'King Fahd Glorious Quran Printing Complex'},
        # Tanzil's copy is the one shipped: one tafsir per ayah, as printed. The Quran.com/QUL copy (a newer
        # edition with surah introductions) is the cross-check; it explains some ayahs in groups and has
        # gaps (e.g. 87:10 repeats 87:9), which the report lists.
        'primary': ('Tanzil.net ar.muyassar, via fawazahmed0/quran-api', lambda: from_fawaz('ara-kingfahadquranc')),
        'secondary': ('Quran.com / QUL (tarteel.ai) resource 38, via spa5k/tafsir_api', lambda: from_spa5k('ar-tafsir-muyassar')),
        'shown': {'ar': 'المصدر: Tanzil.net · رُوجع مع نسخة Quran.com', 'en': 'Source: Tanzil.net · checked against Quran.com'},
        'arabic': True,
        'body': muyassar_body,
        'licence': {
            'ar': 'من إصدار مجمع الملك فهد لطباعة المصحف الشريف. يُعرض كما هو دون تعديل، مع ذكر المصدر.',
            'en': 'Published by the King Fahd Glorious Quran Printing Complex. Shown unchanged, with attribution.',
        },
    },
    {
        'id': 'ar-mukhtasar',
        'kind': 'tafsir',
        'lang': 'ar',
        'name': {'ar': 'المختصر في تفسير القرآن الكريم', 'en': 'Al-Mukhtasar in Interpreting the Noble Quran (Arabic)'},
        'short': {'ar': 'المختصر', 'en': 'Mukhtasar'},
        'by': {'ar': 'مركز تفسير للدراسات القرآنية', 'en': 'Tafsir Center for Quranic Studies'},
        # The publisher's own copy (QuranEnc.com) is the one shipped; Quran.com/QUL is the cross-check.
        'primary': ('QuranEnc.com arabic_mokhtasar (the publisher\'s site)', lambda: from_quranenc('arabic_mokhtasar')),
        'secondary': ('Quran.com / QUL (tarteel.ai), via spa5k/tafsir_api', lambda: from_spa5k('ar-tafsir-al-mukhtasar')),
        'shown': {'ar': 'المصدر: QuranEnc.com · رُوجع مع نسخة Quran.com', 'en': 'Source: QuranEnc.com · checked against Quran.com'},
        'arabic': True,
        'body': lambda t: t,
        'licence': {
            'ar': 'من إصدار مركز تفسير للدراسات القرآنية عبر موسوعة القرآن الكريم (QuranEnc.com)، التي تأذن بإعادة نشره دون تعديل مع ذكر الناشر والمصدر.',
            'en': 'Published by the Tafsir Center for Quranic Studies on QuranEnc.com, which allows republishing without changes, naming the publisher and the source.',
        },
    },
    {
        'id': 'ar-jalalayn',
        'kind': 'tafsir',
        'lang': 'ar',
        'name': {'ar': 'تفسير الجلالين', 'en': 'Tafsir Al-Jalalayn (Arabic)'},
        'short': {'ar': 'الجلالين', 'en': 'Jalalayn'},
        'by': {'ar': 'جلال الدين المحلي وجلال الدين السيوطي', 'en': 'Jalal al-Din al-Mahalli and Jalal al-Din al-Suyuti'},
        # Tanzil's copy (one text per ayah, ayah words in «») is shipped; QUL's copy quotes the ayah fully
        # vowelled in ﴿﴾ and sometimes orders a phrase differently, so it is compared phrase by phrase.
        'primary': ('Tanzil.net ar.jalalayn, via fawazahmed0/quran-api', lambda: from_fawaz('ara-jalaladdinalmah')),
        'secondary': ('Quran.com / QUL (tarteel.ai), via spa5k/tafsir_api', lambda: from_spa5k('ar-tafsir-al-jalalayn')),
        'shown': {'ar': 'المصدر: Tanzil.net · رُوجع مع نسخة Quran.com', 'en': 'Source: Tanzil.net · checked against Quran.com'},
        'arabic': True,
        'method': 'words',
        'body': lambda t: t,
        'licence': {
            'ar': 'تفسير تراثي (القرن التاسع الهجري) في الملك العام. النص الرقمي من Tanzil.net، يُعرض كما هو مع ذكر المصدر.',
            'en': 'A classical tafsir (15th century), in the public domain. Digital text from Tanzil.net, shown unchanged with attribution.',
        },
    },
    {
        'id': 'ar-siraj',
        'kind': 'words',
        'lang': 'ar',
        'name': {'ar': 'السراج في بيان غريب القرآن', 'en': 'Al-Siraj: meanings of difficult words (Arabic)'},
        'short': {'ar': 'معاني الكلمات', 'en': 'Word meanings'},
        'by': {'ar': 'د. محمد بن عبد العزيز الخضيري', 'en': 'Dr. Muhammad ibn Abdulaziz al-Khudairi'},
        'primary': ('QuranEnc.com arabic_seraj (the publisher\'s site)', lambda: from_quranenc('arabic_seraj')),
        'secondary': ('Tanzil-style copy of QuranEnc Siraj, via fawazahmed0/quran-api', lambda: from_fawaz('ara-sirajtafseer')),
        'shown': {'ar': 'المصدر: QuranEnc.com · رُوجع مع نسخة fawazahmed0', 'en': 'Source: QuranEnc.com · checked against the fawazahmed0 copy'},
        'arabic': True,
        'allow_empty': True,   # an ayah with no difficult words has no entry
        'body': siraj_body,
        'licence': {
            'ar': 'منشور في موسوعة القرآن الكريم (QuranEnc.com)، التي تأذن بإعادة نشره دون تعديل مع ذكر الناشر والمصدر.',
            'en': 'Published on QuranEnc.com, which allows republishing without changes, naming the publisher and the source.',
        },
    },
    {
        'id': 'en-sahih',
        'kind': 'translation',
        'lang': 'en',
        'name': {'ar': 'صحيح انترناشونال (ترجمة إنجليزية)', 'en': 'Saheeh International (English translation)'},
        'short': {'ar': 'ترجمة إنجليزية', 'en': 'Saheeh Intl.'},
        'by': {'ar': 'صحيح انترناشونال، دار أبي القاسم', 'en': 'Saheeh International, Dar Abul-Qasim'},
        'primary': ('Tanzil.net en.sahih, via fawazahmed0/quran-api', lambda: from_fawaz('eng-ummmuhammad')),
        'secondary': ('QuranEnc.com English Saheeh, via the quran-json npm package 3.1.2', lambda: from_quran_json('en')),
        'shown': {'ar': 'المصدر: Tanzil.net · رُوجع مع نسخة QuranEnc.com', 'en': 'Source: Tanzil.net · checked against QuranEnc.com'},
        'arabic': False,
        'body': lambda t: t,
        'licence': {
            'ar': '© صحيح انترناشونال. للاستخدام غير التجاري مع ذكر المصدر ودون تعديل (شروط Tanzil.net).',
            'en': '© Saheeh International. Non-commercial use with attribution and without changes (Tanzil.net terms).',
        },
    },
]


PAGES = page_ranges()


def main():
    os.makedirs(OUT, exist_ok=True)
    catalog, report = [], ['# Tafsir verification report', '',
                           'Generated by `tools/build_tafsir.py`. Each work is compared ayah by ayah with a second, '
                           'independently published copy. The comparison ignores punctuation, spacing and (for Arabic) '
                           'diacritics and hamza forms, so what is listed below are differences in wording.', '',
                           '**How to read it.** Saheeh International matches its second source on every ayah. For '
                           'Al-Muyassar the two copies are two editions of the King Fahd Complex text: Tanzil has the '
                           'first edition (shipped here, one tafsir per ayah); Quran.com/QUL has the revised edition, '
                           'which adds surah introductions, rewords some passages (for example 2:55, 4:36) and explains '
                           'some ayahs in groups. So a difference is usually an edition change, not an error. A scholar '
                           'can confirm by comparing a sample of the listed ayahs with the printed first edition.', '',
                           '**Al-Mukhtasar** and **Al-Siraj** are taken from the publisher\'s site (QuranEnc.com) and almost '
                           'every ayah matches the second copy; Al-Siraj has no entry for ayahs without difficult words. '
                           '**Al-Jalalayn** is compared phrase by phrase (the share of three-word phrases found in the second '
                           'copy), because Quran.com quotes the ayah fully vowelled and sometimes places a phrase earlier. '
                           'The differences listed are mostly small additions such as a salawat after the Prophet\'s name '
                           '(37:164) or «كما قال تعالى» (7:142), and spelling (89:6 «تر» / «ترى»).', '']
    for w in WORKS:
        primary, p_inputs = w['primary'][1]()
        secondary, s_inputs = w['secondary'][1]()
        empty = [(s + 1, a + 1) for s in range(114) for a in range(AYAHS[s]) if not primary[s][a]]
        if empty and not w.get('allow_empty'):
            sys.exit(f"{w['id']}: {len(empty)} empty ayahs, e.g. {empty[:5]}")
        same, close, diff = (compare_words if w.get('method') == 'words' else compare)(primary, secondary, w['arabic'], w['body'])
        total = sum(AYAHS)

        data = json.dumps({'id': w['id'], 'v': 1, 's': primary}, ensure_ascii=False, separators=(',', ':')).encode()
        path = os.path.join(OUT, f"{w['id']}.json")
        with open(path, 'wb') as f:
            f.write(data)
        # One small file per Mushaf page, so the reader fetches only what is read (tafsir/<id>/NNN.json).
        pdir = os.path.join(OUT, w['id'])
        os.makedirs(pdir, exist_ok=True)
        for n, r in enumerate(PAGES, 1):
            rows = [[s, a, primary[s - 1][a - 1]] for s, a in ayahs_on(r)]
            with open(os.path.join(pdir, f'{n:03d}.json'), 'w', encoding='utf-8') as f:
                json.dump({'id': w['id'], 'v': 1, 'p': n, 't': rows}, f, ensure_ascii=False, separators=(',', ':'))
        catalog.append({
            'id': w['id'], 'kind': w['kind'], 'lang': w['lang'], 'name': w['name'], 'short': w['short'], 'by': w['by'],
            'licence': w['licence'], 'shown': w['shown'], 'source': w['primary'][0], 'file': f"tafsir/{w['id']}.json",
            'pages': f"tafsir/{w['id']}", 'bytes': len(data), 'sha256': sha256(data), 'v': 1,
            'verified': {'against': w['secondary'][0], 'identical': same, 'nearly': len(close), 'different': len(diff)},
        })

        report += [f"## {w['name']['en']} (`{w['id']}`)", '',
                   f"- Primary source: {w['primary'][0]}"]
        report += [f'  - `{u}` sha256 `{h}`' for u, h in p_inputs]
        report += [f"- Checked against: {w['secondary'][0]}"]
        report += [f'  - `{u}` sha256 `{h}`' for u, h in s_inputs]
        report += [f"- Output: `viewer/tafsir/{w['id']}.json`, {len(data):,} bytes, sha256 `{sha256(data)}`",
                   f'- Result: {same:,} of {total:,} ayahs identical; {len(close)} nearly identical (97%+ of letters '
                   f'match, usually a word or spelling); {len(diff)} with larger differences '
                   f'({sum(1 for x in diff if x[3])} of them where the second source groups ayahs).', '']
        if close or diff:
            report += ['Letters matching: share of letters the two copies have in common. "Grouped" means the second '
                       'source explains this ayah together with its neighbours; the figure is then how much of the '
                       'shipped text is found inside that group.', '',
                       '| Surah:Ayah | Letters matching | Note |', '|---|---|---|']
            for s, a, r, g in sorted(diff + close):
                report.append(f"| {s}:{a} | {r:.1%} | {'grouped' if g else ''} |")
            report.append('')
        print(f"{w['id']}: {same}/{total} identical, {len(close)} nearly, {len(diff)} different "
              f"({sum(1 for x in diff if x[3])} grouped), {len(data):,} bytes")

    with open(os.path.join(OUT, 'catalog.json'), 'w', encoding='utf-8') as f:
        json.dump(catalog, f, ensure_ascii=False, indent=1)
    with open(REPORT, 'w', encoding='utf-8') as f:
        f.write('\n'.join(report) + '\n')


if __name__ == '__main__':
    main()
