#!/usr/bin/env python3
"""Second check of the app's own hadith translations with Google Gemini.

The Arabic is the original. Gemini reads each hadith's Arabic (with HadeethEnc's
Arabic explanation and word meanings as context) next to the Tasāmā English and
reports where the English departs from the Arabic: meaning errors, omissions,
additions, wrong names, wrong person or tense. It only flags; nothing it says is
written back into the translations. A person decides on every flag.

Input
  source_data/hadith/hadeethenc/hadeeths-ar.json           {id: {"title", "hadeeth", "explanation", "words_meanings", ...}}
  source_data/hadith/hadeethenc/hadeeths-en-tasama.json    {id: {"t": title, "h": hadith}}

Output
  tools/gemini_check/results.jsonl    one line per hadith, kept between runs so a stopped run resumes
  tools/gemini_check/Gemini check.xlsx  review sheet: Arabic, our English, Gemini's verdict, issues,
                                        suggested wording, and empty columns for the reviewer's decision

Usage
  export GEMINI_API_KEY=...            # from Google AI Studio (aistudio.google.com/apikey)
  python3 tools/gemini_check_translations.py                 # check everything not yet checked
  python3 tools/gemini_check_translations.py --limit 20      # try a few first
  python3 tools/gemini_check_translations.py --ids 3057,65228 --recheck
  python3 tools/gemini_check_translations.py --sheet-only    # rebuild the sheet from results.jsonl

  # From Saudi Arabia Google Cloud billing goes through CNTXT, which does not take individuals.
  # OpenRouter (openrouter.ai, prepaid credit) resells Gemini instead; with its key set it is used:
  export OPENROUTER_API_KEY=...
  python3 tools/gemini_check_translations.py --recheck-other-models --workers 4

The model is chosen with --model or GEMINI_MODEL. By default: with OPENROUTER_API_KEY, google/gemini-3.1-pro-preview;
otherwise the newest "pro" model the Gemini key can use (a free-tier key has no Pro quota: pass a flash model).
Only the Python standard library is needed to run the check; openpyxl is needed for the sheet.
"""

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'source_data' / 'hadith' / 'hadeethenc'
OUT = ROOT / 'tools' / 'gemini_check'
API = 'https://generativelanguage.googleapis.com/v1beta'

SYSTEM = """You are a careful reviewer of English translations of hadith for a Muslim reading app.
The ARABIC IS THE ORIGINAL AND THE AUTHORITY. Judge the English only by how faithfully it renders the Arabic.
Do not judge the Arabic, its chain or its grade, and do not bring in other versions of the hadith from memory:
if the English is faithful to THIS Arabic text, it is correct.

House style (not errors): honorifics are written out, e.g. "(may Allah be pleased with him)",
"(may Allah's peace and blessings be upon him)"; "Allah" for الله; names transliterated
(e.g. ‘Ā’ishah, Abu Hurayrah); words added in [square brackets] for clarity are allowed when they do not change the meaning.

Report only real problems, by severity:
- "major": the meaning is changed, reversed or wrong; a ruling, number, person, or who-said-what is wrong;
  a clause of the Arabic is missing, or the English adds something not in the Arabic.
- "minor": a word choice that is imprecise or misleading but keeps the overall meaning; a missing nuance
  (e.g. emphasis, restriction like إنما/إلا); a transliteration of a name that is wrong.
Do not report style preferences, punctuation, capitals, British/American spelling, or honorific wording.
If there are no real problems, return verdict "ok" with an empty issues list.
Write explanations in English, quote the Arabic words exactly as in the text, and keep each explanation short.
When the verdict is not "ok", give a corrected full English hadith text that changes only what is needed."""

ITEM_SCHEMA = {
    'type': 'OBJECT',
    'properties': {
        'id': {'type': 'STRING'},
        'verdict': {'type': 'STRING', 'enum': ['ok', 'minor', 'major']},
        'issues': {
            'type': 'ARRAY',
            'items': {
                'type': 'OBJECT',
                'properties': {
                    'severity': {'type': 'STRING', 'enum': ['minor', 'major']},
                    'part': {'type': 'STRING', 'enum': ['title', 'hadith']},
                    'arabic': {'type': 'STRING'},
                    'english': {'type': 'STRING'},
                    'problem': {'type': 'STRING'},
                    'suggestion': {'type': 'STRING'},
                },
                'required': ['severity', 'part', 'arabic', 'english', 'problem', 'suggestion'],
            },
        },
        'corrected_hadith': {'type': 'STRING'},
        'corrected_title': {'type': 'STRING'},
    },
    'required': ['id', 'verdict', 'issues'],
}
SCHEMA = {'type': 'ARRAY', 'items': ITEM_SCHEMA}


def key():
    k = os.environ.get('GEMINI_API_KEY') or os.environ.get('GOOGLE_API_KEY')
    if not k:
        sys.exit('Set GEMINI_API_KEY (Google AI Studio key) first.')
    return k


def call(method, path, body=None, tries=6):
    req = urllib.request.Request(
        f'{API}/{path}', method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={'Content-Type': 'application/json', 'x-goog-api-key': key()})
    for n in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:500]
            if e.code in (429, 500, 502, 503, 504) and n < tries - 1:
                wait = 2 ** n * 5
                print(f'  HTTP {e.code}, retrying in {wait}s', file=sys.stderr)
                time.sleep(wait)
                continue
            sys.exit(f'Gemini API error {e.code}: {msg}')
        except (urllib.error.URLError, TimeoutError) as e:
            if n < tries - 1:
                time.sleep(2 ** n * 5)
                continue
            sys.exit(f'Network error: {e}')


def pick_model():
    """The newest stable 'pro' model that supports generateContent, else the newest 'flash'."""
    models = []
    token = ''
    while True:
        r = call('GET', 'models?pageSize=1000' + (f'&pageToken={token}' if token else ''))
        models += r.get('models', [])
        token = r.get('nextPageToken')
        if not token:
            break
    names = [m['name'].split('/', 1)[1] for m in models
             if 'generateContent' in m.get('supportedGenerationMethods', [])]

    def ver(n):
        m = re.match(r'gemini-(\d+(?:\.\d+)?)-(pro|flash)(.*)$', n)
        if not m:
            return None
        tail = m.group(3)
        stable = not re.search(r'preview|exp|lite|image|tts|audio|live|thinking', tail)
        return (m.group(2) == 'pro', stable, float(m.group(1)), tail == '')

    ranked = sorted((v, n) for n in names if (v := ver(n)))
    if not ranked:
        sys.exit('No Gemini pro/flash model available to this key. Pass --model.')
    return ranked[-1][1]


def clean(s):
    return re.sub(r'\s+', ' ', (s or '')).strip()


def item_text(i, ar, en):
    words = '; '.join(f"{clean(w.get('word'))}: {clean(w.get('meaning'))}" for w in ar.get('words_meanings') or [])
    return (f'### id {i}\n'
            f'ARABIC TITLE: {clean(ar.get("title"))}\n'
            f'ARABIC HADITH: {clean(ar.get("hadeeth"))}\n'
            f'ARABIC EXPLANATION (context only, not translated): {clean(ar.get("explanation"))[:2500]}\n'
            f'ARABIC WORD MEANINGS (context only): {words[:1200]}\n'
            f'ENGLISH TITLE: {clean(en.get("t"))}\n'
            f'ENGLISH HADITH: {clean(en.get("h"))}\n')


OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions'
OPENROUTER_MODEL = 'google/gemini-3.1-pro-preview'


def use_openrouter():
    """OpenRouter resells Gemini for people who cannot open Google Cloud billing (e.g. in KSA)."""
    return bool(os.environ.get('OPENROUTER_API_KEY')) and not os.environ.get('GEMINI_API_KEY_ONLY')


def json_schema(s):
    """Gemini's schema (upper-case types) as standard JSON Schema for OpenRouter."""
    out = {'type': s['type'].lower()}
    if 'enum' in s:
        out['enum'] = s['enum']
    if 'items' in s:
        out['items'] = json_schema(s['items'])
    if 'properties' in s:
        out['properties'] = {k: json_schema(v) for k, v in s['properties'].items()}
        out['required'] = s.get('required', list(s['properties']))
        out['additionalProperties'] = False
    return out


def call_openrouter(body, tries=6):
    req = urllib.request.Request(
        OPENROUTER, method='POST', data=json.dumps(body).encode(),
        headers={'Content-Type': 'application/json',
                 'Authorization': 'Bearer ' + os.environ['OPENROUTER_API_KEY'],
                 'X-Title': 'Tasama translation check'})
    for n in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:500]
            if e.code in (408, 429, 500, 502, 503, 504) and n < tries - 1:
                wait = 2 ** n * 5
                print(f'  HTTP {e.code}, retrying in {wait}s', file=sys.stderr)
                time.sleep(wait)
                continue
            sys.exit(f'OpenRouter error {e.code}: {msg}')
        except (urllib.error.URLError, TimeoutError) as e:
            if n < tries - 1:
                time.sleep(2 ** n * 5)
                continue
            sys.exit(f'Network error: {e}')


def check_batch_openrouter(model, batch, prompt):
    wrapped = {'type': 'OBJECT', 'properties': {'results': SCHEMA}, 'required': ['results']}
    body = {
        'model': model, 'temperature': 0,
        'messages': [{'role': 'system', 'content': SYSTEM}, {'role': 'user', 'content': prompt}],
        'response_format': {'type': 'json_schema', 'json_schema': {
            'name': 'translation_check', 'strict': False, 'schema': json_schema(wrapped)}},
    }
    r = call_openrouter(body)
    try:
        text = r['choices'][0]['message']['content']
        text = re.sub(r'^```(?:json)?\s*|\s*```$', '', text.strip())
        out = json.loads(text)
        out = out['results'] if isinstance(out, dict) else out
    except (KeyError, IndexError, TypeError, json.JSONDecodeError):
        print(f'  unreadable answer for {batch}: {json.dumps(r)[:400]}', file=sys.stderr)
        return []
    usage = r.get('usage', {})
    return [dict(o, model=model, tokens_in=usage.get('prompt_tokens'),
                 tokens_out=usage.get('completion_tokens'), cost=usage.get('cost'))
            for o in out if o.get('id') in batch]


def check_batch(model, batch, ar, en):
    prompt = ('Check each of the following translations. Return one result per id, in the same order.\n\n'
              + '\n'.join(item_text(i, ar[i], en[i]) for i in batch))
    if use_openrouter():
        return check_batch_openrouter(model, batch, prompt)
    body = {
        'systemInstruction': {'parts': [{'text': SYSTEM}]},
        'contents': [{'role': 'user', 'parts': [{'text': prompt}]}],
        'generationConfig': {'temperature': 0, 'responseMimeType': 'application/json',
                             'responseSchema': SCHEMA},
    }
    r = call('POST', f'models/{model}:generateContent', body)
    try:
        text = ''.join(p.get('text', '') for p in r['candidates'][0]['content']['parts'])
        out = json.loads(text)
    except (KeyError, IndexError, json.JSONDecodeError):
        print(f'  unreadable answer for {batch}: {json.dumps(r)[:400]}', file=sys.stderr)
        return []
    usage = r.get('usageMetadata', {})
    return [dict(o, model=model, tokens_in=usage.get('promptTokenCount'),
                 tokens_out=usage.get('candidatesTokenCount')) for o in out if o.get('id') in batch]


def load_results(path):
    res = {}
    if path.exists():
        for line in path.read_text(encoding='utf-8').splitlines():
            if line.strip():
                o = json.loads(line)
                res[o['id']] = o
    return res


def write_sheet(results, ar, en, path):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill

    wb = Workbook()
    ws = wb.active
    ws.title = 'Gemini check'
    ws.sheet_view.rightToLeft = False
    head = ['ID', 'Verdict', 'Arabic hadith (original)', 'Our English', 'Issues found by Gemini',
            'Gemini suggested English', 'Reviewer decision (accept / reject / edit)', 'Reviewer notes', 'Model']
    ws.append(head)
    order = {'major': 0, 'minor': 1, 'ok': 2}
    fills = {'major': 'F4C7C3', 'minor': 'FCE8B2', 'ok': 'D9EAD3'}
    ids = sorted(results, key=lambda i: (order.get(results[i]['verdict'], 3), int(i)))
    for i in ids:
        o = results[i]
        issues = '\n\n'.join(
            f"[{x['severity']}, {x['part']}] {x['arabic']} → “{x['english']}”\n{x['problem']}\nSuggest: {x['suggestion']}"
            for x in o.get('issues', []))
        sug = o.get('corrected_hadith', '') if o['verdict'] != 'ok' else ''
        if o['verdict'] != 'ok' and o.get('corrected_title'):
            sug = f"Title: {o['corrected_title']}\n\n{sug}"
        ws.append([int(i), o['verdict'], clean(ar[i]['hadeeth']), clean(en[i]['h']), issues, sug, '', '', o.get('model', '')])
        ws.cell(ws.max_row, 2).fill = PatternFill('solid', fgColor=fills.get(o['verdict'], 'FFFFFF'))
    for c in ws[1]:
        c.font = Font(bold=True)
    for col, w in zip('ABCDEFGHI', [8, 9, 60, 60, 60, 60, 22, 30, 18]):
        ws.column_dimensions[col].width = w
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(wrap_text=True, vertical='top')
        row[2].alignment = Alignment(wrap_text=True, vertical='top', horizontal='right', readingOrder=2)
    ws.freeze_panes = 'C2'
    ws.auto_filter.ref = ws.dimensions
    counts = {v: sum(1 for o in results.values() if o['verdict'] == v) for v in ('major', 'minor', 'ok')}
    s = wb.create_sheet('Summary')
    s.append(['Arabic is the original; Gemini only flags. Nothing here has been applied to the app.'])
    for v in ('major', 'minor', 'ok'):
        s.append([v, counts[v]])
    s.append(['checked', len(results)])
    wb.save(path)
    return counts


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--model', default=os.environ.get('GEMINI_MODEL'))
    ap.add_argument('--batch', type=int, default=8, help='hadith per request (default 8)')
    ap.add_argument('--limit', type=int, help='check at most this many new hadith')
    ap.add_argument('--ids', help='comma-separated ids to check')
    ap.add_argument('--recheck', action='store_true', help='check again even if already in results')
    ap.add_argument('--recheck-other-models', action='store_true',
                    help='check again the hadith whose last result came from a different model')
    ap.add_argument('--workers', type=int, default=1, help='requests in parallel (default 1)')
    ap.add_argument('--sheet-only', action='store_true')
    ap.add_argument('--out', default=str(OUT))
    a = ap.parse_args()

    ar = json.loads((SRC / 'hadeeths-ar.json').read_text(encoding='utf-8'))
    en = json.loads((SRC / 'hadeeths-en-tasama.json').read_text(encoding='utf-8'))
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    rpath = out / 'results.jsonl'
    results = load_results(rpath)

    if not a.sheet_only:
        ids = a.ids.split(',') if a.ids else sorted(en, key=int)
        model = a.model or (OPENROUTER_MODEL if use_openrouter() else pick_model())

        def needed(i):
            if a.recheck or i not in results:
                return True
            return a.recheck_other_models and results[i].get('model') != model
        todo = [i for i in ids if i in en and i in ar and needed(i)]
        if a.limit:
            todo = todo[:a.limit]
        via = 'OpenRouter' if use_openrouter() else 'Gemini API'
        print(f'Model {model} via {via}; {len(todo)} to check, {len(results)} already in results.')
        batches = [todo[n:n + a.batch] for n in range(0, len(todo), a.batch)]

        def run(batch):
            got = check_batch(model, batch, ar, en)
            # A batch that came back incomplete is retried one hadith at a time.
            missing = [i for i in batch if i not in {o['id'] for o in got}]
            for i in missing:
                got += check_batch(model, [i], ar, en)
            return got

        done = 0
        with rpath.open('a', encoding='utf-8') as f, ThreadPoolExecutor(max_workers=a.workers) as pool:
            for got in pool.map(run, batches):
                for o in got:
                    results[o['id']] = o
                    f.write(json.dumps(o, ensure_ascii=False) + '\n')
                f.flush()
                done += 1
                flagged = sum(1 for o in got if o['verdict'] != 'ok')
                print(f'  {min(done * a.batch, len(todo))}/{len(todo)}  ({flagged} flagged in this batch)', flush=True)

    counts = write_sheet(results, ar, en, out / 'Gemini check.xlsx')
    print(f"Sheet: {out / 'Gemini check.xlsx'}  major {counts['major']}, minor {counts['minor']}, ok {counts['ok']}")


if __name__ == '__main__':
    main()
