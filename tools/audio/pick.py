"""
Keeps the best take of every line and masters it: public/audio/vo/<id>.mp3 (24 kHz mono, dry: radio, hall and door are added by the
game) and the lengths in public/audio/vo.json. Nothing is played: ear.py measures the takes, fit.py compares them with the actors' script.

  media/tts/judge/bin/python tools/audio/pick.py [--dry] [id ...]      (after voices.py)

The file that is in the game already takes part as one more candidate: a line that did not get better stays as it is.
--dry only lists. media/tts/chosen.json remembers what was taken and why.
"""
import shutil, collections, glob, json, os, subprocess, sys
import numpy as np, soundfile as sf
from scipy import signal
from cast import CAST, VOICE, script
from direct import D, caption
from fit import Fit, load_store
from measure import ROOT, T, run
OUT = f'{ROOT}/public/audio/vo'; TAKES = f'{T}/takes2'
LEVEL = dict(whisper=.06, low=.09, talk=.11, raised=.125, shout=.14)
MARGIN = .35  # so much better must a new take be than the file in the game

def edges(x, sr):
    e = np.sqrt(np.convolve(x * x, np.ones(480) / 480, 'same')); on = np.nonzero(e > max(.0025, e.max() * .018))[0]
    if not len(on): return 0, len(x) - 1
    a = on[0]; gap = np.nonzero(np.diff(on) > .3 * sr)[0]
    if len(gap) and on[gap[0]] - a < 1.2 * sr and e[a:on[gap[0]] + 1].max() < e.max() * .05: a = on[gap[0] + 1]  # a breath nobody would hear, then nothing: start with the word
    return a, on[-1]

def persona(l): return VOICE.get(l['id'], CAST[l['who']]['v'])

def judge(L, S, clap):
    """Fit, calibrated on the lines in the game and on all takes of each persona."""
    pop = {i: S[f'now/{i}'] for i in L if f'now/{i}' in S}
    f = Fit(pop, L, clap); by = collections.defaultdict(list)
    for k, r in S.items():
        w, n = k.split('/'); i = n if w == 'now' else n.rsplit('_', 1)[0]
        if i in L and w not in ('vox', 'vox3') and L[i]['who'] != 'proctor' and CAST[L[i]['who']].get('tape', 1) * (w == 'now') in (0, 1): by[persona(L[i])].append((r, D[i]))
    for v, rs in by.items(): f.persona(v, rs)
    return f

def captions(L):
    from ear import Clap
    c = f'{T}/captions.npz'; t = {i: caption(l) for i, l in L.items()}; old = dict(np.load(c, allow_pickle=True)['d'].item()) if os.path.exists(c) else {}
    if any(old.get(i, ('',))[0] != q for i, q in t.items()): v = Clap().text(list(t.values())); old = {i: (q, e) for (i, q), e in zip(t.items(), v)}; np.savez(c, d=np.array(old, dtype=object))
    return {i: old[i][1] for i in t}

def master(l, x, sr):
    i, d = l['id'], D[l['id']]
    if sr != 24000: g = np.gcd(sr, 24000); x = signal.resample_poly(x, 24000 // g, sr // g); sr = 24000
    a, b = edges(x, sr); x = x[max(0, a - 500): min(len(x), b + 2600)]; tape = CAST[l['who']].get('tape', 1)
    if tape != 1: x = signal.resample_poly(x, 200, round(200 * tape))
    x = signal.sosfilt(signal.butter(2, 60, 'high', fs=sr, output='sos'), x)
    e = np.sqrt(np.convolve(x * x, np.ones(1200) / 1200, 'same')); y = x * LEVEL[d['loud']] / np.sqrt(np.mean(e[e > e.max() * .25] ** 2)); pk = np.abs(y).max()
    if pk > .89: t = .6; o = np.abs(y) > t; y[o] = np.sign(y[o]) * (t + (.89 - t) * np.tanh((np.abs(y[o]) - t) / (.89 - t)))  # only the peaks are rounded off
    n = min(240, len(y) // 4); y[:n] *= np.linspace(0, 1, n); m = min(1400, len(y) // 4); y[-m:] *= np.linspace(1, 0, m) ** 1.5
    return y, sr

def write(l, y, sr):
    wav = f'{T}/master.wav'; sf.write(wav, y, sr)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '56k', '-ac', '1', f"{OUT}/{l['id']}.mp3"], check=True); return round(len(y) / sr, 2)

def main():
    a = sys.argv[1:]; margin = float(next((x[9:] for x in a if x.startswith('--margin=')), MARGIN)); dry = '--dry' in a; only = {x for x in a if x[0] != '-'}; L = {l['id']: l for l in script()}
    take = collections.defaultdict(list)
    for f in sorted(glob.glob(f'{TAKES}/*/*.wav')): take[os.path.basename(f).rsplit('_', 1)[0]].append(f)
    S = run([(f'{os.path.basename(os.path.dirname(f))}/{os.path.basename(f)[:-4]}', f, L[i]) for i in take if i in L and (not only or i in only) for f in take[i]])
    F = judge(L, S, captions(L)); man_path = f'{ROOT}/public/audio/vo.json'; man = json.load(open(man_path)); chosen = json.load(open(f'{T}/chosen.json')) if os.path.exists(f'{T}/chosen.json') else {}; rep = []
    for i, l in L.items():
        if (only and i not in only) or not take[i] or (chosen.get(i, {}).get('by') == 'hand' and '--all' not in a): continue  # chosen by hand stays
        v = persona(l); c = [(*F(i, S[k], v), k, f) for f in take[i] if (k := f'{os.path.basename(os.path.dirname(f))}/{os.path.basename(f)[:-4]}') in S]; c.sort(key=lambda q: q[0])
        now = F(i, S[f'now/{i}'], v) if f'now/{i}' in S and i in man else (99, {}); best = c[0]; keep = best[0] > now[0] - margin
        rep.append((i, now, best, keep))
        if dry: continue
        if keep:
            if i in chosen and os.path.exists(old := f'{T}/old_vo/{i}.mp3'): shutil.copy(old, f'{OUT}/{i}.mp3'); man[i] = round(float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', old], capture_output=True, text=True).stdout), 2); del chosen[i]  # an earlier round had replaced it
            continue
        x, sr = sf.read(best[3]); x = x if i != 'in_news2' else x[:int((S[best[2]]['al'][-1][1] - .03) * sr)]  # cut off before the last word
        man[i] = write(l, *master(l, x, sr)); chosen[i] = dict(take=best[2], score=round(best[0], 2), before=round(now[0], 2))
    if not dry:
        order = {i: n for n, i in enumerate(L)}
        json.dump(dict(sorted(((k, v) for k, v in man.items() if k in order), key=lambda e: order[e[0]])), open(man_path, 'w'), separators=(',', ':')); json.dump(chosen, open(f'{T}/chosen.json', 'w'), indent=0)
        for f in os.listdir(OUT):
            if f[:-4] not in order: print('no longer in the script:', f)
    for i, now, best, keep in sorted(rep, key=lambda q: -q[2][0]):
        top = lambda p: ' '.join(f'{k} {v:.1f}' for k, v in sorted(p.items(), key=lambda e: -e[1])[:4] if v > .2); print(f"{'KEEP' if keep else 'new '} {i:22s} {now[0]:5.1f} -> {best[0]:5.1f} {best[2].split('/')[0]:5s}| {top(best[1]):50s} | {S[best[2]]['h'][:60]}")
    print(len(rep), 'lines,', sum(q[3] for q in rep), 'kept; mean', *(round(float(np.mean([min(20, q[k][0]) for q in rep])), 2) for k in (1, 2)))

if __name__ == '__main__': main()
