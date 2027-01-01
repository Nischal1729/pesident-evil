"""
Records the spoken lines of the game on the local GPU as the actors' script (direction.txt) and the acted texts (acts.txt) want them, and
keeps all takes in media/tts/takes2/<way>. pick.py then measures them and puts the best one into public/audio/vo. Nothing is played.

  node tools/audio/dump.mjs > media/tts/lines.json
  media/tts/q3/bin/python tools/audio/voices.py --way act,tag,vox [--n 6] [--more 1] [id ...]
  media/tts/judge/bin/python tools/audio/pick.py [id ...]

act   Maya 2 with the acted text        tag   Maya 2 with the line as written and one tag        vox   VoxCPM2: the same persona's voice, the acting described in words
The voices are synthetic personas that ship with Maya 2; nobody's voice is cloned.
"""
import hashlib, os, sys, time
import soundfile as sf
from cast import CAST, VOICE, cue, full, say, script
from direct import D
from stage import Maya, Vox, T

def tag(d): return '[whispers] ' if d['loud'] == 'whisper' else '[excited] ' if d['energy'] >= 7 and (d['mood'] >= -2 or d['loud'] in ('raised', 'shout')) else '[sad] ' if d['mood'] <= -3 and d['energy'] <= 4 else ''

SAMPLE = 'So listen. The last bus leaves from the main gate at half past six only. After that you have to walk till the signal and catch an auto, and those people will ask for double.'
def refs(voices):
    """VoxCPM2 learns a persona from an example: a plain reading by Maya, media/tts/refs/<persona>.wav. Missing ones are made here (a better reading may take its place by hand)."""
    todo = [v for v in sorted(voices) if not os.path.exists(f'{T}/refs/{v}.wav')]
    if not todo: return
    os.makedirs(f'{T}/refs', exist_ok=True); M = Maya()
    for v in todo: sf.write(f'{T}/refs/{v}.wav', M.takes(SAMPLE, v, n=1, seed=50, max_s=14)[0], M.sr)

def main():
    a = sys.argv[1:]; opt = {k[2:]: a[a.index(k) + 1] for k in a if k.startswith('--')}; skip = {n + 1 for n, k in enumerate(a) if k.startswith('--')}; only = [x for n, x in enumerate(a) if n not in skip and x[:2] != '--']
    n, rounds = int(opt.get('n', 6)), int(opt.get('more', 0)); L = {l['id']: l for l in script()}; ids = only or list(L); t0, made = time.time(), 0
    if 'vox' in opt.get('way', ''): refs({VOICE.get(i, CAST[L[i]['who']]['v']) for i in ids})
    for way in opt.get('way', 'act').split(','):
        M = None; os.makedirs(f'{T}/takes2/{way}', exist_ok=True)
        for i in ids:
            l, d = L[i], D[i]; v = VOICE.get(i, CAST[l['who']]['v']); text = cue(l) if way == 'act' else tag(d) + say(full(l).replace(' ... ', ' ')) if way == 'tag' else full(l).replace(' ... ', '... ').replace('I D ', 'ID ').replace('C S', 'C-S')
            if way == 'tag' and text == cue(l) and os.path.isdir(f'{T}/takes2/act'): continue  # the same words as the acted way
            h = hashlib.sha1(f"{v}{text}{d['how'] if way == 'vox' else ''}".encode()).hexdigest()[:4]; cap = 3.5 + .62 * len(l['text'].split()) + .7 * text.count('...')
            for r in range(rounds + 1):
                name = lambda k: f'{T}/takes2/{way}/{i}_{h}{r}{k}.wav'
                if os.path.exists(name(0)): continue
                M = M or (Vox() if way == 'vox' else Maya()); kw = dict(n=n, seed=100 * r + 7, max_s=cap)
                got = M.takes(text, v, **kw) if way != 'vox' else [x for c in (2., 3.) for x in M.takes(text, f'{T}/refs/{v}.wav', how=d['how'], cfg=c, **{**kw, 'n': (n + 1) // 2})]  # close to the persona, close to the description
                for k, x in enumerate(got): sf.write(name(k), x, M.sr); made += 1
                print(way, i, made, f'{time.time() - t0:.0f}s', flush=True)
        del M

if __name__ == '__main__': main()
