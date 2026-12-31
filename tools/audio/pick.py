"""
Listens to the takes of voices.py without playing them, keeps the best one of each line and masters it: public/audio/vo/<id>.mp3
(24 kHz mono, dry: radio, hall and door are added by the game) and the lengths in public/audio/vo.json.

A take loses for words that are not in the script, for sounding like somebody else than the character does elsewhere, for an
accent that is not Indian, for a rushed or dragging pace and for a flat melody; it is thrown out when it does not end cleanly.
"""
import collections, glob, json, os, re, subprocess, sys, warnings
warnings.filterwarnings('ignore')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); T = f'{ROOT}/media/tts'; OUT = f'{ROOT}/public/audio/vo'
os.environ['HF_HOME'] = f'{T}/hf'; os.environ['HF_HUB_OFFLINE'] = '1'
sys.path.insert(0, T)
import numpy as np, soundfile as sf
from scipy import signal
from cast import CAST, job, script
import hashlib

NUM = dict(zip('0 1 2 3 4 5 6 7 8 9 10 11 20 22 30 40 41 42 45 50 85 90 94 99 100 141 802 830 90.4 5:41 8:02 8:30 8:00'.split(),
  'zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twenty|twenty two|thirty|forty|forty one|forty two|forty five|fifty|eighty five|ninety|ninety four|ninety nine|one hundred|one four one|eight oh two|eight thirty|ninety point four|five forty one|eight oh two|eight thirty|eight oclock'.split('|')))
def words(s):
    s = re.sub(r'\[[^]]*\]', ' ', s.lower())
    s = ' '.join(NUM.get(w.strip('.,!?%'), w) for w in s.split())
    return re.sub(r'[^a-z ]', '', re.sub(r"[-–.]", ' ', s).replace("'", '')).split()
def wer(a, b):
    a, b = ''.join(a), ''.join(b)  # by letter: names are spelled a dozen ways
    d = np.arange(len(b) + 1)
    for i, x in enumerate(a, 1):
        p, d = d, np.zeros(len(b) + 1, int); d[0] = i
        for j, y in enumerate(b, 1): d[j] = min(p[j] + 1, d[j - 1] + 1, p[j - 1] + (x != y))
    return d[-1] / max(1, len(a))

def edges(x, sr):
    e = np.sqrt(np.convolve(x * x, np.ones(480) / 480, 'same')); on = np.nonzero(e > max(.0025, e.max() * .018))[0]
    return (on[0], on[-1], e) if len(on) else (0, len(x) - 1, e)

def main():
    only = set(sys.argv[1:]); store = f'{T}/scores.json'
    S = json.load(open(store)) if os.path.exists(store) else {}
    L = [l for l in script()]
    want = {}
    for l in L:
        k = hashlib.sha1(json.dumps(list(job(l))).encode()).hexdigest()[:10]
        want[l['id']] = sorted(glob.glob(f"{T}/takes/{l['id']}_{k}_*.wav"))
    todo = [(l, f) for l in L for f in want[l['id']] if os.path.basename(f) not in S]
    if todo:
        from faster_whisper import WhisperModel
        from voicecheck import Check
        W = WhisperModel('small.en', device='cpu', compute_type='int8', download_root=f'{T}/hf', cpu_threads=4); C = Check()
        for n, (l, f) in enumerate(todo):
            x, sr = sf.read(f, dtype='float32'); a, b, e = edges(x, sr)
            y = signal.resample_poly(x, 2, 3).astype(np.float32)
            seg = list(W.transcribe(y, beam_size=4, condition_on_previous_text=False, word_timestamps=True)[0])
            h = ' '.join(s.text.strip() for s in seg); c = C((x, sr))
            loud = e[e > e.max() * .12]
            S[os.path.basename(f)] = dict(h=h, wer=round(float(wer(words(job(l)[1]), words(h))), 3), ind=c['acc']['indian'], emb=[round(float(v), 4) for v in c['emb']], f0=c['f0'], move=c['move'],
                dur=(b - a) / sr, tail=float(e[-600:].max() / (e.max() + 1e-9)), dyn=float(20 * np.log10(np.percentile(loud, 95) / np.percentile(loud, 20))), last=float(seg[-1].words[-1].start) if seg and seg[-1].words else 0)
            if n % 40 == 39: json.dump(S, open(store, 'w')); print(n + 1, 'of', len(todo), flush=True)
        json.dump(S, open(store, 'w'))
    # what each persona sounds like on the whole
    cen = {}
    for l in L:
        for f in want[l['id']]:
            r = S[os.path.basename(f)]
            if r['dur'] > 1.5 and '[whispers]' not in job(l)[1]: cen.setdefault(job(l)[0], []).append(r['emb'])
    cen = {k: (lambda m: m / np.linalg.norm(m))(np.mean(v, 0)) for k, v in cen.items()}
    man_path = f'{ROOT}/public/audio/vo.json'; man = json.load(open(man_path)) if os.path.exists(man_path) else {}
    os.makedirs(OUT, exist_ok=True); rep = []
    for l in L:
        i, fs = l['id'], want[l['id']]
        if (only and i not in only) or not fs: continue
        voice, text, _ = job(l); whisper = '[whispers]' in text
        rs = [S[os.path.basename(f)] for f in fs]; med = np.median([r['dur'] for r in rs])
        def score(r):
            sim = float(np.dot(r['emb'], cen[voice])) if voice in cen else 1
            v = -5 * r['wer'] + (0 if whisper else 1.2 * r['ind'] + 2.5 * sim) + .12 * min(6, r['move']) + .02 * min(20, r['dyn'])
            v -= 1.5 * abs(np.log(r['dur'] / med)) + (3 if r['tail'] > .12 else 0)
            return v
        k = int(np.argmax([score(r) for r in rs])); r = rs[k]; f = fs[k]
        x, sr = sf.read(f); a, b, _ = edges(x, sr)
        if i == 'in_news2': b = int(r['last'] * sr) - 300  # the broadcast is cut off before the last word
        x = x[max(0, a - 500): min(len(x), b + (0 if i == 'in_news2' else 2600))]
        tape = CAST[l['who']].get('tape', 1)
        if tape != 1:
            up = 200; x = signal.resample_poly(x, up, round(up * tape))
        x = signal.sosfilt(signal.butter(2, 60, 'high', fs=sr, output='sos'), x)
        e = np.sqrt(np.convolve(x * x, np.ones(1200) / 1200, 'same')); lvl = np.sqrt(np.mean(e[e > e.max() * .25] ** 2))
        y = x * (.06 if whisper else .11) / lvl
        pk = np.abs(y).max()
        if pk > .89: # only the peaks are rounded off
            t = .6; o = np.abs(y) > t; y[o] = np.sign(y[o]) * (t + (.89 - t) * np.tanh((np.abs(y[o]) - t) / (.89 - t)))
        n = min(240, len(y) // 4); y[:n] *= np.linspace(0, 1, n); m = 60 if i == 'in_news2' else min(1400, len(y) // 4); y[-m:] *= np.linspace(1, 0, m) ** 1.5
        wav = f'{T}/master.wav'; sf.write(wav, y, sr)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '56k', '-ac', '1', f'{OUT}/{i}.mp3'], check=True)
        man[i] = round(len(y) / sr, 2); rep.append((r['wer'], i, voice, os.path.basename(f)[-5], man[i], r['ind'], r['move'], l['text'], r['h']))
    order = {l['id']: n for n, l in enumerate(L)}
    json.dump(dict(sorted(((k, v) for k, v in man.items() if k in order), key=lambda e: order[e[0]])), open(man_path, 'w'), separators=(',', ':'))
    if not only:
        for f in os.listdir(OUT):
            if f[:-4] not in order: print('no longer in the script:', f)
    print(f"{len(rep)} lines, {np.mean([r[0] for r in rep]) * 100:.1f}% letters heard wrong, Indian accent {np.mean([r[5] for r in rep]) * 100:.0f}%, melody ±{np.mean([r[6] for r in rep]):.1f} st, {sum(man.values()):.0f} s")
    for r in sorted(rep, reverse=True)[:int(os.environ.get('WORST', 30))]: print(f'{r[0]:.2f} {r[1]} {r[2]} take {r[3]} {r[4]}s ind {r[5]:.2f} | {r[7][:80]} | {r[8][:90]}')

main()
