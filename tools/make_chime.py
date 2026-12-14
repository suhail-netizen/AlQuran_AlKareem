"""Makes launcher/prayer/sounds/chime.mp3, the prayer-time alert sound (made here, no licence needed).

Three soft bell strikes (a rising major triad), each a few harmonics with an exponential decay.
Run: python3 tools/make_chime.py   (needs numpy and ffmpeg)
"""
import pathlib
import subprocess
import wave

import numpy as np

RATE = 44100
OUT = pathlib.Path(__file__).resolve().parent.parent / 'launcher' / 'prayer' / 'sounds' / 'chime.mp3'


def bell(freq, length, amp):
    t = np.arange(int(RATE * length)) / RATE
    # Bell-like partials (ratio, level, decay per second)
    parts = [(1.0, 1.0, 1.6), (2.0, 0.45, 2.6), (3.0, 0.18, 3.8), (4.2, 0.08, 5.0), (5.4, 0.04, 6.5)]
    s = sum(l * np.exp(-d * t) * np.sin(2 * np.pi * freq * r * t) for r, l, d in parts)
    attack = np.minimum(1, t / 0.008)          # 8 ms soft attack, no click
    return amp * s * attack


def main():
    total = np.zeros(int(RATE * 4.2))
    for i, f in enumerate([659.25, 830.61, 987.77]):   # E5, G#5, B5
        start = int(RATE * 0.55 * i)
        b = bell(f, 4.2 - 0.55 * i, 0.9 if i < 2 else 1.0)
        total[start:start + len(b)] += b
    fade = np.ones_like(total)
    n = int(RATE * 0.4)
    fade[-n:] = np.linspace(1, 0, n)
    total = total * fade
    total = total / np.max(np.abs(total)) * 0.8
    tmp = OUT.with_suffix('.wav')
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(tmp), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes((total * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(tmp), '-codec:a', 'libmp3lame', '-b:a', '96k', str(OUT)], check=True)
    tmp.unlink()
    print(OUT, OUT.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
