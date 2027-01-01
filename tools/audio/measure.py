"""Measures recordings with ear.py and keeps the numbers in media/tts/ear.pkl.  judge/bin/python measure.py now            the files in the game (key now/<id>)
                                                                                 judge/bin/python measure.py dir/<id>_*.wav ...   takes (key dir/name)"""
import glob, os, sys
from ear import Ear, ROOT, T
from fit import load_store, save_store
from cast import script

def run(todo, ear=None, log=True):
    """todo: [(key, file, text)]"""
    S = load_store(); todo = [q for q in todo if q[0] not in S]
    if not todo: return S
    ear = ear or Ear()
    for n, (k, f, t) in enumerate(todo):
        S[k] = ear(f, t)
        if n % 25 == 24 or n == len(todo) - 1: save_store(S); log and print(n + 1, 'of', len(todo), flush=True)
    return S

if __name__ == '__main__':
    L = {l['id']: l for l in script()}
    if sys.argv[1] == 'now': run([(f'now/{i}', f'{ROOT}/public/audio/vo/{i}.mp3', l['text']) for i, l in L.items()])
    else: run([(f'{os.path.basename(os.path.dirname(f))}/{os.path.basename(f)[:-4]}', f, L[os.path.basename(f).rsplit('_', 1)[0]]['text']) for f in sys.argv[1:]])
