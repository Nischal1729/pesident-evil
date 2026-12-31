"""
Records every spoken line of the game with Maya 2 Native (Apache-2.0, Indian-English voices, run locally on the GPU) and keeps
all takes in media/tts/takes. pick.py then listens to them, keeps the best one and writes public/audio/vo. Nothing is played.

  node tools/audio/dump.mjs > media/tts/lines.json
  media/tts/q3/bin/python tools/audio/voices.py [--takes 5] [id ...]
  media/tts/judge/bin/python tools/audio/pick.py [id ...]

The voices are synthetic personas that ship with the model; nobody's voice is cloned.
"""
import hashlib, json, os, sys, time
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
T = f'{ROOT}/media/tts'
os.environ['HF_HOME'] = f'{T}/hf'; os.environ['HF_HUB_OFFLINE'] = '1'
sys.path.insert(0, os.path.dirname(__file__))
from cast import job, script

def main():
    a = sys.argv[1:]
    n = int(a[a.index('--takes') + 1]) if '--takes' in a else 5
    only = {x for k, x in enumerate(a) if not x.startswith('--') and (k == 0 or a[k - 1] != '--takes')}
    import numpy as np, soundfile as sf, mlx.core as mx
    from mlx_audio.tts.utils import load
    m = load('maya-research/maya2-native')
    os.makedirs(f'{T}/takes', exist_ok=True)
    t0, made = time.time(), 0
    for l in script():
        if only and l['id'] not in only: continue
        voice, text, temp = job(l)
        key = hashlib.sha1(json.dumps([voice, text, temp]).encode()).hexdigest()[:10]
        for s in range(n):
            f = f"{T}/takes/{l['id']}_{key}_{s}.wav"
            if os.path.exists(f): continue
            mx.random.seed(1000 + s)
            # a take that will not stop is cut and thrown out by pick.py
            r = next(m.generate(text, voice=voice, lang_code='en', temperature=temp, max_tokens=int(40 + 9 * len(text.split()) + 25 * text.count('...'))))
            sf.write(f, np.asarray(r.audio), r.sample_rate); made += 1
        print(l['id'], voice, made, f'{time.time() - t0:.0f}s', flush=True)

main()
