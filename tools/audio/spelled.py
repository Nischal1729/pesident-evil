"""
Finds words that a voice reads letter by letter: "since the S I P". Words in capitals carry the weight of a line (acts.txt), and a short one
is now and then taken for an abbreviation. Whisper repairs that silently, so this listens with wav2vec2, which writes down what it hears.

  media/tts/judge/bin/python tools/audio/spelled.py [--all] [id or .wav ...]     (nothing is played; no ids: every recording in the game)
"""
import glob, json, os, re, sys
import torch
from transformers import Wav2Vec2ForCTC
from cast import script, act
from ear import load, snap
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
REAL = {'ID', 'PIL', 'GJB', 'MRD', 'BE', 'CS', 'PESU'}  # these are meant to be spelled

def letters(files):
    """What is heard, in capitals, without a language model."""
    dev = 'mps' if torch.backends.mps.is_available() else 'cpu'; p = snap('facebook/wav2vec2-base-960h')
    m = Wav2Vec2ForCTC.from_pretrained(p).eval().to(dev); voc = {v: k for k, v in json.load(open(p + 'vocab.json')).items()}
    for f in files:
        x = load(f); x = (x - x.mean()) / (x.std() + 1e-6)
        with torch.no_grad(): a = m(torch.tensor(x)[None].to(dev)).logits[0].argmax(-1).tolist()
        yield ''.join(voc[c] for c, b in zip(a, [-1] + a) if c != b and voc[c] != '<pad>').replace('|', ' ').strip()

def align(a, b):
    """Where each letter of `a` is found in `b`."""
    n, m = len(a), len(b); D = [[i + j if i * j == 0 else 0 for j in range(m + 1)] for i in range(n + 1)]
    for i in range(1, n + 1):
        for j in range(1, m + 1): D[i][j] = min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] != b[j - 1]) * 1.5)
    P = [0] * (n + 1); P[n] = m; i, j = n, m
    while i > 0:
        if j > 0 and D[i][j] == D[i - 1][j - 1] + (a[i - 1] != b[j - 1]) * 1.5: i -= 1; j -= 1; P[i] = j
        elif D[i][j] == D[i - 1][j] + 1: i -= 1; P[i] = j
        else: j -= 1
    P[0] = 0; return P

def suspects(text, heard, every=False):
    """(how odd, word, what is heard there) for the short words in capitals, or for every short word."""
    words = re.findall(r"[A-Za-z']+", re.sub(r'\[[^\]]*\]', '', text)); P = align(' '.join(words).upper(), heard); k = 0
    for w in words:
        a, b = k, k + len(w); k = b + 1; W = w.upper()
        if W in REAL or "'" in w or not 2 <= len(w) <= 5 or not (every or w.isupper()): continue
        s = heard[P[a]:P[b]].strip()
        yield len(s.replace(' ', '')) - len(w) + 2 * (1 - sum(c in s for c in W) / len(w)) + 2 * (' ' in s), w, f'{heard[max(0, P[a] - 12):P[a]].lower()}[{s}]{heard[P[b]:P[b] + 12].lower()}'

def main():
    every = '--all' in sys.argv; ids = [a for a in sys.argv[1:] if a[:2] != '--'] or sorted(os.path.basename(f)[:-4] for f in glob.glob(f'{ROOT}/public/audio/vo/*.mp3'))
    L = {l['id']: l for l in script()}; of = lambda i: i if i in L else max((k for k in L if os.path.basename(i).startswith(k + '_')), key=len, default=None)
    ids = [i for i in ids if of(i)]; rows = []
    for i, h in zip(ids, letters([i if i.endswith('.wav') else f'{ROOT}/public/audio/vo/{i}.mp3' for i in ids])):
        rows += [(s, os.path.basename(i), w, c) for s, w, c in suspects(act(L[of(i)]), h, every)]
    for s, i, w, c in sorted(rows, reverse=True):
        if s >= 1: print(f'{s:5.2f}  {i:26s} {w:6s} {c}')
    print(len(ids), 'recordings heard; from 2 up it is worth looking')

if __name__ == '__main__': main()
