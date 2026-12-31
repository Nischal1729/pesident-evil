"""Listens to the voice files without playing them: a local speech recogniser writes down what it hears, compared with the script."""
import json, os, re, sys
import numpy as np, soundfile as sf
from scipy import signal
from faster_whisper import WhisperModel
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); T = f'{ROOT}/media/tts'
os.environ.setdefault('HF_HOME', f'{T}/hf')
NUM = dict(zip('0 1 2 3 4 5 6 7 8 9 10 20 22 40 41 45 50 90 94 100'.split(), 'zero one two three four five six seven eight nine ten twenty twentytwo forty fortyone fortyfive fifty ninety ninetyfour onehundred'.split()))
words = lambda s: [NUM.get(w, w) for w in re.sub(r"[^a-z0-9 ]", '', s.lower().replace('-', ' ').replace("'", '')).split()]
def wer(a, b):
    d = np.arange(len(b) + 1)
    for i, x in enumerate(a, 1):
        p, d = d, np.zeros(len(b) + 1, int); d[0] = i
        for j, y in enumerate(b, 1): d[j] = min(p[j] + 1, d[j - 1] + 1, p[j - 1] + (x != y))
    return d[-1] / max(1, len(a))
m = WhisperModel('small.en', device='cpu', compute_type='int8', download_root=f'{T}/hf')
only = set(sys.argv[1:]); rows = []
for l in json.load(open(f'{T}/lines.json')):
    f = f'{ROOT}/public/audio/vo/{l["id"]}.mp3'
    if (only and l['id'] not in only) or not os.path.exists(f): continue
    x, sr = sf.read(f); dur = len(x) / sr
    seg, _ = m.transcribe(signal.resample_poly(x, 16000 // 8000, sr // 8000).astype(np.float32), beam_size=5, condition_on_previous_text=False, vad_filter=False)
    h = ' '.join(s.text.strip() for s in seg)
    rows.append((wer(words(l['text']), words(h)), l['id'], l['who'], dur, len(words(l['text'])) / dur, float(np.sqrt(np.mean(x * x))), float(np.abs(x).max()), l['text'], h))
who = {}
for r in rows: who.setdefault(r[2], []).append(r)
for w, rs in sorted(who.items()): print(f'{w:12} lines {len(rs):3} heard wrong {np.mean([r[0] for r in rs]) * 100:4.0f}%  words/s {np.mean([r[4] for r in rs]):.1f}  rms {np.mean([r[5] for r in rs]):.3f} peak {max(r[6] for r in rs):.2f}')
for r in sorted(rows, reverse=True)[:int(os.environ.get('WORST', 30))]: print(f'{r[0]:.2f} {r[1]} {r[3]:.1f}s | {r[7][:90]} | {r[8][:90]}')
