"""Sets the pauses of new takes (tempo.py), measures recordings with ear.py and keeps the numbers in media/tts/ear.pkl.  judge/bin/python measure.py now            the files in the game before the new round, media/tts/old_vo (key now/<id>)
                                                                                 judge/bin/python measure.py dir/<id>_*.wav ...   takes (key dir/name)"""
import glob, os, re, sys
import soundfile as sf
from ear import Ear, ROOT, T, words
from fit import load_store, save_store
from cast import act, full, script, spoken
from direct import D
from tempo import tempo

def run(todo, ear=None, log=True):
    """todo: [(key, file, text)]"""
    S = load_store(); todo = [q for q in todo if q[0] not in S]
    if not todo: return S
    ear = ear or Ear()
    for n, (k, f, t) in enumerate(todo):
        if k[:4] != 'now/' and isinstance(t, dict):  # a take as it came from the voice: t is the line
            x, sr = sf.read(f, dtype='float32'); a = act(t) if k[:4] == 'act/' or words(spoken(t)) == words(full(t)) else full(t).replace(' ... ', ' [pause 0.7s] '); y = tempo(ear, x, sr, a, D[t['id']]['pace']); len(y) != len(x) and sf.write(f, y, sr); t = re.sub(r'\[[^]]*\]', ' ', a)
        S[k] = ear(f, t)
        if n % 25 == 24 or n == len(todo) - 1: save_store(S); log and print(n + 1, 'of', len(todo), flush=True)
    return S

if __name__ == '__main__':
    L = {l['id']: l for l in script()}
    if sys.argv[1] == 'now': run([(f'now/{i}', next(f for f in q if os.path.exists(f)), l['text']) for i, l in L.items() if any(map(os.path.exists, q := [f'{T}/old_vo/{i}.mp3', f'{ROOT}/public/audio/vo/{i}.mp3']))])
    else: run([(f'{os.path.basename(os.path.dirname(f))}/{os.path.basename(f)[:-4]}', f, L[os.path.basename(f).rsplit('_', 1)[0]]) for f in sys.argv[1:]])
