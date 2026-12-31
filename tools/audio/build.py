#!/usr/bin/env python3
"""Build the game's sound packs from openly licensed recordings.

  python -I tools/audio/build.py [--only name,name --wav dir] [--credits]

Reads tools/audio/recipe.py (which recording, which part of it, how it is cleaned and layered) and the raw files in
media/_downloads/fs/<id>/ (see tools/audio/fetch.py), writes
  public/audio/core.bin + core.json    everything a fight needs, loaded before play
  public/audio/world.bin + world.json  the place: beds, birds, traffic, rain; loaded while playing
  docs/AUDIO_CREDITS.md                every file used, with author, page and licence
A pack is the MP3 files one after another; the JSON says where each one starts. Nothing is ever played by this tool.
"""
import argparse, hashlib, importlib.util, json, os, subprocess, sys, tempfile, textwrap
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.signal import butter, resample_poly, sosfilt, sosfiltfilt

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
RAW = os.path.join(ROOT, 'media', '_downloads', 'fs')
SR = 44100


def source(i):
    d = os.path.join(RAW, str(i))
    f = [x for x in sorted(os.listdir(d)) if x != 'meta.json' and not x.startswith('.')]
    return os.path.join(d, f[0])


_cache = {}
def load(i, ch=1):
    k = (i, ch)
    if k not in _cache:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', source(i), '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
        _cache[k] = np.frombuffer(r.stdout, np.float32).astype(np.float64)
    return _cache[k]


def db(v): return 10 ** (v / 20)
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
def shelf(x, f, g, high):
    """gentle shelf made of a zero-phase split"""
    lo = sosfiltfilt(butter(1, f, 'low', fs=SR, output='sos'), x)
    return lo + (x - lo) * db(g) if high else lo * db(g) + (x - lo)
def bell(x, f, g, width=1.0):
    lo, hi = f * 2 ** (-width / 2), min(f * 2 ** (width / 2), SR * .47)
    b = sosfiltfilt(butter(1, [lo, hi], 'band', fs=SR, output='sos'), x)
    return x + b * (db(g) - 1)


def denoise(x, amount):
    """spectral gate against steady hiss: the quietest tenth of the frames is the noise"""
    n, h = 1024, 256
    w = np.hanning(n + 1)[:-1]
    y = np.pad(x, (n, n * 2)); k = (len(y) - n) // h
    F = np.fft.rfft(np.stack([y[i * h:i * h + n] * w for i in range(k)]), axis=1)
    m = np.abs(F); e = m.mean(1); q = m[e <= np.percentile(e[e > 1e-9], 15)] if (e > 1e-9).any() else m
    floor = np.median(q, 0) * 2.0
    g = np.clip((m - floor * amount) / (m + 1e-9), db(-22), 1)
    g = (g + np.roll(g, 1, 0) + np.roll(g, -1, 0)) / 3
    out = np.zeros(len(y)); nrm = np.zeros(len(y))
    for i, f in enumerate(np.fft.irfft(F * g, axis=1)):
        out[i * h:i * h + n] += f * w; nrm[i * h:i * h + n] += w * w
    return (out / np.maximum(nrm, 1e-3))[n:n + len(x)]


def tame(x, room):
    """for beds: nothing stands out by more than `room` dB over what its frequency usually has, so the loop has no landmarks"""
    n, h = 2048, 512; w = np.hanning(n + 1)[:-1]
    y = np.pad(x, (n, n * 2)); k = (len(y) - n) // h
    F = np.fft.rfft(np.stack([y[i * h:i * h + n] * w for i in range(k)]), axis=1); m = np.abs(F)
    cap = np.convolve(np.median(m, 0), np.ones(9) / 9, 'same') * db(room)
    g = np.minimum(1, cap / (m + 1e-9)); g = (g + np.roll(g, 1, 0) + np.roll(g, -1, 0)) / 3
    out = np.zeros(len(y)); nrm = np.zeros(len(y))
    for i, f in enumerate(np.fft.irfft(F * g, axis=1)): out[i * h:i * h + n] += f * w; nrm[i * h:i * h + n] += w * w
    return (out / np.maximum(nrm, 1e-3))[n:n + len(x)]


def layer(L):
    i, a, b = L['id'], L.get('a', 0), L.get('b')
    x = load(i)
    if not a and not L.get('raw'):  # a whole file: begin where its sound begins, and count b from there
        m = np.abs(x); a = float(np.argmax(m > m.max() * L.get('open', .08))) / SR; b = b and a + b
    s = max(0, int((a - L.get('pre', .002)) * SR)); x = x[s:int(b * SR) if b else None].copy()
    p = L.get('pitch', 1)
    if p != 1: x = resample_poly(x, 1000, int(round(1000 * p)))
    if L.get('dn'): x = denoise(x, L['dn'])
    if L.get('hp'): x = filt(x, 'high', L['hp'])
    if L.get('lp'): x = filt(x, 'low', L['lp'])
    if L.get('ls'): x = shelf(x, 200, L['ls'], False)
    if L.get('hs'): x = shelf(x, 4000, L['hs'], True)
    for f, g in L.get('eq', []): x = bell(x, f, g)
    if L.get('tame'): x = tame(x, L['tame'])
    fi, fo = int(L.get('fi', .001) * SR), int(L.get('fo', .03) * SR)
    if fi and len(x) > fi: x[:fi] *= np.linspace(0, 1, fi)
    if fo and len(x) > fo: x[-fo:] *= np.linspace(1, 0, fo) ** 1.5
    pk = np.abs(x).max() + 1e-12
    return x / pk * db(L.get('g', 0)), int(L.get('at', 0) * SR)


def loud(x):
    """level of the loudest 80 ms, roughly as the ear weighs it (rumble and air count less)"""
    y = filt(filt(x, 'high', 120, 1), 'low', 9000, 1)
    n = min(len(y), int(.08 * SR)); c = np.cumsum(np.concatenate([[0], y * y]))
    return np.sqrt(((c[n:] - c[:-n]) / n).max()) + 1e-9


def limit(x, top=.93):
    """soft knee above 70 % so that levelling never clips"""
    k = .7; a = np.abs(x); o = a > k
    y = x.copy(); y[o] = np.sign(x[o]) * (k + (top - k) * np.tanh((a[o] - k) / (top - k)))
    return y


def seamless(x, secs):
    """crossfade the end into the start with equal power, so the loop has no seam"""
    n = int(secs * SR); body = x[:-n].copy(); t = np.linspace(0, np.pi / 2, n)
    body[:n] = x[:n] * np.sin(t) + x[-n:] * np.cos(t)
    return body


def hits(i, n, secs, o):
    """n separate single hits out of a recording that has many (steps, knocks, shots): the ones of ordinary loudness, not the odd ones"""
    lo, hi = o.pop('from', 0), o.pop('to', None); gap = o.pop('gap', .12); thr = o.pop('thr', 12)
    x = load(i); y = filt(x, 'high', 90, 1); h = 220; k = len(y) // h
    e = 10 * np.log10((y[:k * h].reshape(k, h) ** 2).mean(1) + 1e-12); top = np.percentile(e, 99.7); on = []
    for j in range(2, k):
        t = j * h / SR
        if t < lo or (hi and t > hi) or e[j] < top - 20: continue
        if e[j] - e[max(0, j - 7):j].min() > thr and (not on or t - on[-1][0] > gap): on.append((t, e[j:j + 16].max()))
    if len(on) < n: raise ValueError(f'only {len(on)} hits in {i}')
    med = np.median([q[1] for q in on])
    best = sorted(sorted(on, key=lambda q: abs(q[1] - med - 1))[:n])
    ends = {q[0]: (on[a + 1][0] if a + 1 < len(on) else 1e9) for a, q in enumerate(on)}
    return [[dict(id=i, a=t, b=min(t + secs, ends[t] - .015), **{'pre': .006, 'fo': .06, **o})] for t, _ in best]


def expand(S):
    out = []
    for c in S['clips']: out += hits(c[1], c[2], c[3], dict(c[4])) if isinstance(c, tuple) and c[0] == 'hits' else [c]
    return {**S, 'clips': out}


def render(clip, S):
    parts = [layer(L if isinstance(L, dict) else dict(id=L[0], a=L[1], b=L[2], **(L[3] if len(L) > 3 else {}))) for L in clip]
    x = np.zeros(max(o + len(p) for p, o in parts))
    for p, o in parts: x[o:o + len(p)] += p
    if S.get('hp'): x = filt(x, 'high', S['hp'])
    if S.get('hs'): x = shelf(x, 4000, S['hs'], True)
    if S.get('ls'): x = shelf(x, 200, S['ls'], False)
    for f, g in S.get('eq', []): x = bell(x, f, g)
    if S.get('loop'): x = seamless(x, S['loop'])
    x = x * (db(S.get('lufs', -16)) / loud(x)) if not S.get('loop') else x * (db(S.get('lufs', -24)) / np.sqrt((filt(x, 'high', 100, 1) ** 2).mean()))
    return limit(x)


def encode(x, kbps):
    with tempfile.TemporaryDirectory(dir=os.path.join(ROOT, 'media', 'scratch')) as d:
        f = os.path.join(d, 'a.mp3')
        rate = '44100' if kbps >= 48 else '24000'  # MPEG-2 rates hold up better at low bit rates
        subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', rate, '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-write_xing', '0', '-id3v2_version', '0', '-bitexact', f], input=x.astype(np.float32).tobytes(), check=True)
        return open(f, 'rb').read()


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--only'); ap.add_argument('--wav'); ap.add_argument('--credits', action='store_true'); a = ap.parse_args()
    sp = importlib.util.spec_from_file_location('recipe', os.path.join(ROOT, 'tools', 'audio', 'recipe.py'))
    R = importlib.util.module_from_spec(sp); sp.loader.exec_module(R)
    only = set(a.only.split(',')) if a.only else None
    R.PACKS = {p: {n: expand(S) for n, S in d.items() if not only or n in only} for p, d in R.PACKS.items()}
    if a.credits: return credits(R)
    if a.wav: os.makedirs(a.wav, exist_ok=True)
    for pack, sounds in R.PACKS.items():
        jobs = [(n, k, c, S) for n, S in sounds.items() if not only or n in only for k, c in enumerate(S['clips'])]
        def one(j):
            n, k, c, S = j
            try: x = render(c, S)
            except Exception as e: raise RuntimeError(f'{n}.{k}: {e}') from e
            if a.wav:
                import wave
                with wave.open(os.path.join(a.wav, f'{n}.{k}.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
            kb = S.get('kbps', 64)
            return n, len(x) / SR, encode(x, kb) if not only else b'', round(1105 / (44100 if kb >= 48 else 24000), 4)
        with ThreadPoolExecutor(4) as ex: out = list(ex.map(one, jobs))
        seen = {}
        for n, k, c, S in jobs:
            if len(c) == 1:
                q = layer(c[0])[0][:4000]; q = hash((q * 500).round().astype(int).tobytes())
                if q in seen: print(f'  same audio twice: {n}.{k} and {seen[q]}')
                seen[q] = f'{n}.{k}'
        if only: continue
        blob, idx = bytearray(), {}
        for n, d, b, dl in out: idx.setdefault(n, []).append([len(blob), len(b), round(d, 3), dl]); blob += b
        open(os.path.join(ROOT, 'public', 'audio', f'{pack}.bin'), 'wb').write(blob)
        json.dump({'v': hashlib.sha1(blob).hexdigest()[:10], 'clips': idx}, open(os.path.join(ROOT, 'public', 'audio', f'{pack}.json'), 'w'), separators=(',', ':'))
        print(f'{pack}: {len(idx)} sounds, {len(out)} clips, {sum(o[1] for o in out):.0f} s, {len(blob) / 1e6:.2f} MB')
    if not only: music(R); credits(R)


def music(R):
    """excerpts for the score: faded, one loudness, stereo"""
    out = os.path.join(ROOT, 'public', 'audio', 'music'); os.makedirs(out, exist_ok=True); total = 0
    for name, m in R.MUSIC.items():
        src, d = os.path.join(ROOT, 'media', '_downloads', 'music', m['file']), m['b'] - m['a']
        cut = f"afade=t=in:d={m.get('fi', .05)},afade=t=out:st={d - m.get('fo', 6)}:d={m.get('fo', 6)}"
        r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-ss', str(m['a']), '-t', str(d), '-i', src, '-af', cut + ',ebur128', '-f', 'null', '-'], capture_output=True, text=True, check=True)
        i = float(r.stderr.rsplit('I:', 1)[1].split('LUFS')[0])
        f = os.path.join(out, f'{name}.mp3')
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', str(m['a']), '-t', str(d), '-i', src, '-af', f'{cut},volume={-20 - i}dB,alimiter=limit=0.9:level=0', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '64k', '-joint_stereo', '1', f], check=True)
        total += os.path.getsize(f)
    print(f'music: {len(R.MUSIC)} pieces, {total / 1e6:.2f} MB')


def credits(R):
    use = {}
    for sounds in R.PACKS.values():
        for n, S in sounds.items():
            for c in S['clips']:
                for L in c: use.setdefault(L['id'] if isinstance(L, dict) else L[0], set()).add(n)
    rows = []
    for i, names in use.items():
        m = json.load(open(os.path.join(RAW, str(i), 'meta.json')))
        rows.append((m['lic'], str(m['user']), str(m['title']), m['page'], ', '.join(sorted(names))))
    esc = lambda s: s.replace('|', '/').replace('\n', ' ').strip()
    rows.sort(key=lambda r: (r[0].startswith('CC0'), r[1].lower(), r[2].lower()))
    deed = lambda l: f"[{l}](https://creativecommons.org/{'publicdomain/zero/1.0' if l.startswith('CC0') else 'licenses/by/' + l.split()[-1]}/)"
    tab = '\n'.join(f"| [{m['title']}]({m['page']}) | {m['by']} | {m['lic']} | {n} |" for n, m in R.MUSIC.items())
    open(os.path.join(ROOT, 'docs', 'AUDIO_CREDITS.md'), 'w').write(
        R.CREDITS_HEAD + '\n## Recordings\n\n| Recording | Author | Licence | Used for |\n|---|---|---|---|\n'
        + '\n'.join(f'| [{esc(t)}]({pg}) | {esc(u)} | {deed(l)} | {n} |' for l, u, t, pg, n in rows)
        + '\n\n## Music\n\n| Piece | Composer | Licence | Used as |\n|---|---|---|---|\n' + tab + '\n')
    # the names a CC BY licence asks for, in the README too
    by = sorted({esc(u) for l, u, *_ in rows if not l.startswith('CC0')}, key=str.lower)
    p = os.path.join(ROOT, 'README.md'); old = open(p).read(); x, y = '<!-- sound credits, written by tools/audio/build.py -->\n', '<!-- /sound credits -->'
    if x in old: open(p, 'w').write(old.split(x)[0] + x + textwrap.fill(f"  CC BY recordings by {', '.join(by)}.", 118, subsequent_indent='  ', break_long_words=False, break_on_hyphens=False) + '\n' + y + old.split(y)[1])
    print('credits:', len(rows), 'recordings')


if __name__ == '__main__': main()
