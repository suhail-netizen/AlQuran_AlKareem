"""Loudness of a reciter's ayah files, for LEVELS in viewer/recite.js (every reciter plays at one level).

    python3 tools/measure_loudness.py measure huthaify.json huthaify-1.zip huthaify-2.zip
    python3 tools/measure_loudness.py levels huthaify.json [--per-surah]

"measure" runs ffmpeg's EBU R128 meter on every <reciter>/SSSAAA.webm in the zips (or folders) and
saves [name, LUFS, sample peak in dBFS, seconds] for each. A reciter takes about 6 minutes on 4 cores.
"levels" prints the change in dB that brings the recording to TARGET, how far its surahs are apart, and
the highest peak after the change (above 0 dBFS would distort).
"""
import json
import math
import re
import subprocess
import sys
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

TARGET = -19.4    # al-Husary Muallim, the quietest recording: the others come down to it
STEP = 3.0        # --per-surah also splits a surah where the recording itself steps by this many dB
CEILING = 0.0     # dBFS: a part's change is held back if its highest peak would pass this
MIN_SECONDS = 60  # and each side lasts at least this long


def measure_one(item):
    name, data = item
    log = subprocess.run(
        ['ffmpeg', '-hide_banner', '-nostats', '-threads', '1', '-i', '-',
         '-af', 'ebur128=peak=sample:framelog=quiet', '-f', 'null', '-'],
        input=data, capture_output=True).stderr.decode()
    lufs = float(re.search(r'I:\s+(\S+) LUFS', log)[1])
    peak = float(re.search(r'Peak:\s+(\S+) dBFS', log)[1])
    h, m, s = re.findall(r'time=(\d+):(\d+):(\d+\.\d+)', log)[-1]
    return [Path(name).name, lufs, peak, int(h) * 3600 + int(m) * 60 + float(s)]


def files(source):
    if Path(source).is_dir():
        for p in sorted(Path(source).glob('*.webm')):
            yield p.name, p.read_bytes()
    else:
        with zipfile.ZipFile(source) as z:
            for n in z.namelist():
                if n.endswith('.webm'):
                    yield n, z.read(n)


def measure(out, sources):
    rows, batch = [], []
    with ThreadPoolExecutor(4) as pool:
        def flush():
            rows.extend(pool.map(measure_one, batch))
            batch.clear()
        for source in sources:
            for item in files(source):
                batch.append(item)
                if len(batch) == 200:
                    flush()
        flush()
    Path(out).write_text(json.dumps(rows))
    print(len(rows), 'files')


def loudness(rows):
    """Mean of the files' loudness by energy and length; files too short or silent to measure are left out."""
    rows = [r for r in rows if r[1] > -60]
    return 10 * math.log10(sum(r[3] * 10 ** (r[1] / 10) for r in rows) / sum(r[3] for r in rows))


def split(rows):
    """Split one surah's ayat where the recording level steps by STEP dB or more, and stays there."""
    best = None
    for i in range(1, len(rows)):
        a, b = rows[:i], rows[i:]
        ta, tb = sum(r[3] for r in a), sum(r[3] for r in b)
        if min(ta, tb) < MIN_SECONDS:
            continue
        step = abs(loudness(a) - loudness(b))
        score = step * step * ta * tb / (ta + tb)
        if step >= STEP and (best is None or score > best[0]):
            best = (score, i)
    if not best:
        return [rows]
    return split(rows[:best[1]]) + split(rows[best[1]:])


def levels(path, per_surah):
    rows = sorted(json.loads(Path(path).read_text()))
    by = {}
    for r in rows:
        by.setdefault(int(r[0][:3]), []).append(r)
    whole = loudness(rows)
    each = {s: loudness(v) for s, v in by.items()}
    print(f'{len(rows)} files, {len(by)} surahs, {whole:.1f} LUFS; surahs {min(each.values()):.1f} to {max(each.values()):.1f}')
    parts = [p for v in by.values() for p in split(v)] if per_surah else [rows]
    gains = []
    for p in parts:
        want, room = TARGET - loudness(p), CEILING - max(r[2] for r in p)
        if want > room:
            print(f'{p[0][0]}: {want:.1f} dB held to {room:.1f} by its peak')
        gains.append(math.floor(min(want, room) * 10) / 10 if want > room else round(want, 1))
    after = max((r[2] + g, r[0]) for p, g in zip(parts, gains) for r in p)
    print('highest peak: before %.1f, after %.1f dBFS (%s)' % (max(r[2] for r in rows), *after))
    if per_surah:
        print(' '.join(f'{int(p[0][0][:3])}:{int(p[0][0][3:6])}={g:g}' for p, g in zip(parts, gains)))
    else:
        print(gains[0])


if __name__ == '__main__':
    if len(sys.argv) > 3 and sys.argv[1] == 'measure':
        measure(sys.argv[2], sys.argv[3:])
    elif len(sys.argv) > 2 and sys.argv[1] == 'levels':
        levels(sys.argv[2], '--per-surah' in sys.argv)
    else:
        sys.exit(__doc__)
