#!/usr/bin/env python3
"""The computer voice for the Hadith app's Listen button: record, check, and list the approved ones.

    GEMINI_API_KEY=... python3 tools/build_hadith_audio.py record --voice Iapetus --out <dir> [--only 1,2]
    GEMINI_API_KEY=... python3 tools/build_hadith_audio.py check --out <dir> [--only 1,2]
    python3 tools/build_hadith_audio.py approve --out <dir> --numbers 1-50

Each step takes --section (nawawi when left out, umdah, bulugh or enc).

record   reads source_data/hadith/<section>-spoken.json with Google Gemini TTS into <dir>/wav/NNN.wav and
         <dir>/NNN.webm (Opus 24 kbps mono, silence trimmed, even loudness). Files already there are kept,
         so a run stopped by the free tier's daily limit goes on where it stopped.
check    has another Gemini model write down what it hears and compares it with the text, word by word, into
         <dir>/check.json. It can miss a wrong vowel, since it knows these texts: it does not replace the scholar.
approve  writes launcher/hadith/data/audio.json with the approved numbers; only those get the button. Upload the .webm files to the R2 bucket tasama-audio as hadith/<folder>/NNN.webm first.
<dir>'s name is the folder on the server (e.g. nawawi-iapetus-1); use a new one for changed recordings.
"""
import argparse
import array
import base64
import difflib
import json
import os
import re
import subprocess
import time
import unicodedata
import urllib.error
import urllib.request
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SPOKEN = ROOT / 'source_data/hadith'
MANIFEST = ROOT / 'launcher/hadith/data/audio.json'
API = 'https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent'
TTS = 'gemini-3.8-flash-tts'
# Gemini 3.8 TTS reads everything in "text" aloud, instructions included: only the hadith may go there.
# How to read it goes in speech_metadata.style, kept short.
STYLE = 'calm, clear and dignified, like a teacher reading a hadith to students; no melody'
HEAR = ('Transcribe this whole audio from its first second exactly as heard, including anything '
        'said before the hadith, with full diacritics for every vowel actually pronounced, '
        'including case endings. Where the speaker stops on a word, listen closely to its end: write sukun if no vowel '
        'is heard, the vowel if one is heard, and tanween only if the n is heard. Do not correct the speaker '
        'toward any known text. Output only the transcription.')
MARKS = '\u064b-\u0652\u0670'


class Quota(Exception):
    pass


def call(model, body, tries=4):
    for k in range(tries):
        req = urllib.request.Request(API.format(model), json.dumps(body).encode(),
                                     {'x-goog-api-key': os.environ['GEMINI_API_KEY'], 'Content-Type': 'application/json'})
        try:
            return json.load(urllib.request.urlopen(req, timeout=180))['candidates'][0]['content']['parts']
        except urllib.error.HTTPError as e:
            msg = e.read().decode()
            if e.code == 429 and 'per day' in msg.lower() or 'PerDay' in msg:
                raise Quota(msg[:300])
            if e.code not in (429, 500, 503):
                raise SystemExit(f'{e.code} {msg[:400]}')
        except (KeyError, IndexError, TimeoutError, urllib.error.URLError):
            pass
        time.sleep(22 * (k + 1))
    raise Quota(f'{model}: no answer after {tries} tries')


def openrouter(tts, voice, text):
    """The same Google model paid through OpenRouter (no daily limit): raw 24 kHz mono PCM."""
    # The cloud environment puts the real key in the header; elsewhere set OPENROUTER_API_KEY.
    body = {'model': f'google/{tts}', 'input': text, 'voice': voice, 'response_format': 'pcm'}
    k, waited = 0, 0
    while k < 8:
        req = urllib.request.Request('https://openrouter.ai/api/v1/audio/speech', json.dumps(body).encode(), {
            'Authorization': 'Bearer ' + os.environ.get('OPENROUTER_API_KEY', 'dummy'), 'Content-Type': 'application/json'})
        try:
            r = urllib.request.urlopen(req, timeout=180)
            raw = r.read()
            if r.headers.get_content_type() == 'audio/pcm' and raw:
                return raw
        except urllib.error.HTTPError as e:
            msg = e.read().decode()
            if 'in_flight' in msg and waited < 1800:          # the credit left is held by the recordings under way
                time.sleep(4)
                waited += 4
                continue
            if e.code not in (408, 429, 500, 502, 503) and 'in_flight' not in msg:
                raise SystemExit(f'{e.code} {msg[:400]}')
        except (TimeoutError, urllib.error.URLError):
            pass
        time.sleep(min(5 * 2 ** k, 40))
        k += 1
    raise Quota(f'{tts} through OpenRouter: no answer')


def record(h, voice, out, tts, via):
    wav, webm = out / 'wav' / f'{h["n"]:03}.wav', out / f'{h["n"]:03}.webm'
    if not wav.exists():
        if via == 'openrouter':
            raw = openrouter(tts, voice, h['text'])
        else:
            parts = call(tts, {'contents': [{'role': 'user', 'parts': [{'text': h['text'], 'speech_metadata': {'style': STYLE}}]}],
                               'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {
                                   'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}}})
            raw = base64.b64decode(parts[0]['inlineData']['data'])
        if raw[:4] == b'RIFF':
            wav.write_bytes(raw)
        else:
            with wave.open(str(wav), 'wb') as w:
                w.setnchannels(1), w.setsampwidth(2), w.setframerate(24000)
                w.writeframes(raw)
    # Trim here, not with ffmpeg's silenceremove + areverse, which hung on some files and left them cut short.
    with wave.open(str(wav)) as w:
        rate, pcm = w.getframerate(), array.array('h', w.readframes(w.getnframes()))
    loud = [i for i in range(0, len(pcm), 240) if max(map(abs, pcm[i:i + 240])) > 100]
    pcm = pcm[max(0, loud[0] - rate * 15 // 100):loud[-1] + 240 + rate * 15 // 100]
    tmp = webm.with_suffix('.part')
    subprocess.run(['ffmpeg', '-nostdin', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(rate), '-ac', '1', '-i', '-',
                    '-af', 'loudnorm=I=-18:TP=-2', '-ar', '48000', '-ac', '1', '-c:a', 'libopus', '-b:a', '24k',
                    '-vbr', 'constrained', '-application', 'voip', '-f', 'webm', str(tmp)],
                   input=pcm.tobytes(), check=True, timeout=60)
    tmp.replace(webm)
    if abs(seconds(webm) - len(pcm) / rate) > 0.5:
        webm.unlink()
        raise SystemExit(f'{webm.name}: cut short while converting')


def seconds(f):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)],
                                capture_output=True, text=True, check=True).stdout)


def words(t):
    return re.findall(f'[\u0621-\u064a{MARKS}]+', unicodedata.normalize('NFC', t).replace('ٱ', 'ا'))


def bare(w):
    return re.sub(f'[{MARKS}]', '', w).translate(str.maketrans('أإآىة', 'ااايه'))


def sound(w):
    """The vowels that matter: without sukun, the vowel implied by a long letter, or the article's marks."""
    w = re.sub('^((?:[وفبك][\u064e\u0650])?)الْ', r'\1ال', w).replace('\u0670', '')
    w = re.sub('\u064e(\u0651?)(?=[اى](?![\u064b-\u0652]))', r'\1', w)
    w = re.sub('\u0650(\u0651?)(?=ي(?![\u064b-\u0652]))', r'\1', w)
    w = re.sub('\u064f(\u0651?)(?=و(?![\u064b-\u0652]))', r'\1', w)
    return w.replace('ة', 'ه').replace('إِ', 'إ').replace('ًا', 'اً').replace('ًى', 'ىً').replace('\u0652', '')


def compare(text, heard):
    a, b = words(text), words(heard)
    out = []
    for op, i, j, k, l in difflib.SequenceMatcher(None, [bare(x) for x in a], [bare(x) for x in b], autojunk=False).get_opcodes():
        if op == 'equal':
            for x, y in zip(a[i:j], b[k:l]):
                p, q = sound(x), sound(y)
                # Stopping on a word drops its last vowel, which is correct reading.
                if p != q and re.sub(f'[\u064b-\u0650]$', '', p) != q:
                    out.append(['vowel', x, y])
        else:
            out.append(['word', ' '.join(a[i:j]), ' '.join(b[k:l])])
    return out


def check(h, out, model):
    data = base64.b64encode((out / f'{h["n"]:03}.webm').read_bytes()).decode()
    parts = call(model, {'contents': [{'parts': [{'inlineData': {'mimeType': 'audio/webm', 'data': data}}, {'text': HEAR}]}],
                         'generationConfig': {'temperature': 0}})
    heard = ''.join(p.get('text', '') for p in parts if not p.get('thought'))
    return {'model': model, 'heard': heard, 'differences': compare(h['text'], heard)}


def numbers(s):
    out = []
    for p in s.split(','):
        a, _, b = p.partition('-')
        out += range(int(a), int(b or a) + 1)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('step', choices=['record', 'check', 'approve'])
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--section', default='nawawi', choices=['nawawi', 'umdah', 'bulugh', 'enc'])
    ap.add_argument('--jobs', type=int, default=1, help='recordings made at the same time')
    ap.add_argument('--voice', default='Iapetus')
    ap.add_argument('--tts', default=TTS, help='the model that reads')
    ap.add_argument('--via', choices=['google', 'openrouter'], default='google', help='who is paid for the reading')
    ap.add_argument('--model', default='gemini-3.5-flash', help='the model that listens in "check"')
    ap.add_argument('--only', type=numbers)
    ap.add_argument('--numbers', type=numbers)
    a = ap.parse_args()
    hs = [h for h in json.loads((SPOKEN / f'{a.section}-spoken.json').read_text(encoding='utf-8')) if not a.only or h['n'] in a.only]
    (a.out / 'wav').mkdir(parents=True, exist_ok=True)
    if a.step == 'approve':
        missing = [n for n in a.numbers or [] if not (a.out / f'{n:03}.webm').exists()]
        if missing or not a.numbers:
            raise SystemExit(f'no recording for: {missing}')
        m = json.loads(MANIFEST.read_text(encoding='utf-8'))
        m[a.section] = {'v': a.out.name, 'n': sorted(a.numbers)}
        MANIFEST.write_text(json.dumps(m, separators=(',', ':')) + '\n', encoding='utf-8')
        return
    log = a.out / 'check.json'
    done = json.loads(log.read_text(encoding='utf-8')) if log.exists() else {}

    def one(h):
        f = a.out / f'{h["n"]:03}.webm'
        if not f.exists():
            record(h, a.voice, a.out, a.tts, a.via)
            s = seconds(f)
            print(h['n'], f'{s:.0f} s, {len(h["text"].split()) / s * 60:.0f} words a minute', flush=True)

    try:
        if a.step == 'record':
            with ThreadPoolExecutor(a.jobs) as pool:
                try:
                    for job in [pool.submit(one, h) for h in hs]:
                        job.result()
                except BaseException:
                    pool.shutdown(wait=False, cancel_futures=True)
                    raise
            return
        for h in hs:
            f = a.out / f'{h["n"]:03}.webm'
            if f.exists() and str(h['n']) not in done:
                done[str(h['n'])] = check(h, a.out, a.model)
                log.write_text(json.dumps(done, ensure_ascii=False, indent=1), encoding='utf-8')
                print(h['n'], done[str(h['n'])]['differences'] or 'matches', flush=True)
    except Quota as e:
        print('Stopped, run again later:', e)


if __name__ == '__main__':
    main()
