#!/usr/bin/env python3
"""Download HadeethEnc (موسوعة الأحاديث النبوية المترجمة, https://hadeethenc.com) for the Hadith app.

Uses the site's public API (https://hadeethenc.com/api/v1/, documented at
https://documenter.getpostman.com/view/5211979/TVev3j7q). Its terms allow storing the content for
offline use, as long as HadeethEnc.com is credited, the meaning is not changed, and the hadith are
not put behind a paywall.

Writes source_data/hadith/hadeethenc/:
  categories-ar.json, categories-en.json   every category {id, title, hadeeths_count, parent_id}
  members.json                             {category_id: [hadeeth ids in the site's order]}
  hadeeths-ar.json, hadeeths-en.json        {id: the API's full record}
Already downloaded records are kept, so the script can be re-run to resume or to pick up new hadith.
Run: python3 tools/fetch_hadeethenc.py
"""
import concurrent.futures as cf
import json
import pathlib
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'source_data/hadith/hadeethenc'
API = 'https://hadeethenc.com/api/v1/'
LANGS = ('ar', 'en')


def get(path):
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, headers={'User-Agent': 'curl/8'}), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            if attempt == 4 or getattr(e, 'code', 0) == 404:   # 404: no translation in this language
                raise
            time.sleep(2 * (attempt + 1))


def save(name, data):
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=0, sort_keys=True) + '\n', encoding='utf-8')


def load(name):
    p = OUT / name
    return json.loads(p.read_text(encoding='utf-8')) if p.exists() else {}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for lang in LANGS:
        save(f'categories-{lang}.json', get(f'categories/list/?language={lang}'))
    cats = json.loads((OUT / 'categories-ar.json').read_text(encoding='utf-8'))

    def members(cid):
        ids, page = [], 1
        while True:
            d = get(f'hadeeths/list/?language=ar&category_id={cid}&page={page}&per_page=100')
            ids += [h['id'] for h in d['data']]
            if page >= int(d['meta']['last_page']):
                return cid, ids
            page += 1

    with cf.ThreadPoolExecutor(4) as ex:
        mem = dict(ex.map(members, [c['id'] for c in cats]))
    save('members.json', mem)
    ids = sorted({i for v in mem.values() for i in v}, key=int)
    print(len(cats), 'categories,', len(ids), 'hadith')

    for lang in LANGS:
        have = load(f'hadeeths-{lang}.json')
        todo = [i for i in ids if i not in have]

        def one(i):
            try:
                return i, get(f'hadeeths/one/?language={lang}&id={i}')
            except Exception as e:
                print(lang, i, 'failed:', e)
                return i, None

        with cf.ThreadPoolExecutor(6) as ex:
            for n, (i, rec) in enumerate(ex.map(one, todo), 1):
                if rec:
                    have[i] = rec
                if n % 250 == 0:
                    print(lang, n, '/', len(todo), flush=True)
                    save(f'hadeeths-{lang}.json', have)
        save(f'hadeeths-{lang}.json', have)
        print(lang, len(have), 'records')


if __name__ == '__main__':
    main()
