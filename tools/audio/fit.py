"""
How well a take (measured by ear.py) does what the actors' script (direction.txt) asks. Every part is 0 (as directed) and up (worse), the sum decides.
The feeling models give numbers on their own scale: the targets are set by what they give for known takes (a flat reading 0.8 arousal, a
real shout 2.3), the mood and the description of the voice are compared with all other lines of the game.
"""
import json, math, os, pickle, re
import numpy as np
from cast import spoken
from direct import D, PACE, caption
from ear import T, words
STORE = os.environ.get('EAR_STORE') or f'{T}/ear.pkl'
WEIGHT = dict(words=9, energy=1.1, mood=.7, style=.7, voice=1.2, high=.6, pace=.8, stress=.6, end=.5, breaks=.7, flat=.8, who=2.0, accent=2.2, clean=1.0, tail=3, long=2)
LIMIT = {'booth_who': 6.3, 'lo_gate': 5, 'lo_water': 4.5, 'lo_amma': 6, 'af_jeans': 3.2, 'af_ask': 1, 'af_adi': 1.6, 'af_once': 3.6, 'af_meera': 11, 'in_sip': 8.3, 'in_card': 3.5, 'in_jeans': 1.9, 'in_jeans2': 2.0, 'in_film': 2.4, 'in_had': 4.5, 'in_twice': 3.7, 'in_morning': 8.2, 'in_fest': 6.9, 'pa_jingle': 7.3, 'in_free': 2.0, 'in_label': 5.4, 'in_exam': 6.9, 'in_late': 4.9, 'in_ten': 4.4, 'in_news1': 8.8, 'in_news2': 5.4, 'in_lock': 3.8, 'in_sense': 2.7, 'in_new': 7.3}  # seconds: lines of the opening have a place to fit in (scenes.ts)

def breaks(text):
    """After which words (numbered as ear.words gives them) the script has a break: 2 full stop or dots, 1 comma; 0 none."""
    out = []
    for t in text.split():
        n = len(words(t))
        if not n:
            if out and '.' in t: out[-1] = 2
            continue
        out += [0] * n; c = t.rstrip('"”’)')[-1:]; out[-1] = 2 if c in '.!?:;' else 1 if c in ',' else 0
    return out

def feel(e):
    """One number for the mood from the feeling heads that react to these voices: glad above, sad and afraid below 0."""
    return e['Elation'] + e['Amusement'] + .5 * e['Valence'] + .5 * e['Warm_vs._Cold'] - e['Sadness'] - .7 * e['Distress'] - .5 * e['Shame'] - .6 * e['Fear']

def hinge(x, a, b): return 0. if x <= a else (x - a) / (b - a)

class Fit:
    """pop: {id: measures} of one take for every line, to know the scales."""
    def __init__(s, pop, lines, text):
        s.L = lines; ids = [i for i in pop if i in D]; s.ids = list(lines); s.text = text  # caption vectors by id
        g = lambda f: (lambda v: (float(np.mean(v)), float(np.std(v)) + 1e-6))([f(i) for i in ids])
        s.va = g(lambda i: feel(pop[i]['ser'])); s.mo = g(lambda i: D[i]['mood'])
        C = np.array([text[i] for i in s.ids]); s.C = C; A = np.array([pop[i]['clap'] for i in ids]); M = A @ C.T; s.cm = M.mean(0); s.cs = M.std(0); s.row = {i: k for k, i in enumerate(s.ids)}
        s.cen, s.f0, s.ef = {}, {}, {}
    def persona(s, name, rs):
        """rs: [(measures, direction)] of many takes of this persona."""
        m = np.mean([r['emb'] for r, d in rs if r['dur'] > 1.5] or [r['emb'] for r, _ in rs], 0); s.cen[name] = m / np.linalg.norm(m)
        v = [(r, d) for r, d in rs if r['f0'] and d['loud'] not in ('whisper',)] or rs
        s.f0[name] = float(np.median([r['f0'] or 150 for r, _ in v])); s.ef[name] = float(np.median([r['effort'] for r, _ in v]))
    def __call__(s, i, r, name):
        d, l = D[i], s.L[i]; p = {}; wh = d['loud'] == 'whisper'; M = (d['mood'] - s.mo[0]) / s.mo[1]
        p['words'] = max(0, r['wer'] - .04) + (.3 if re.search(r'\b(?:[A-Z]\.){3,}|\b[A-Z](?:-[A-Z]){2,}', r['h']) and l['id'] not in ('top_flash',) and not re.search(r'[A-Z] [A-Z] ', l['text']) or re.search(r'\b(?:[A-Z]\.){4,}', r['h']) else 0)  # capitals spelled as letters
        e = (r['ser']['Arousal'] - .65 - .15 * d['energy']) / .4; p['energy'] = 0 if wh else min(2.5, max(0, abs(e) - .3) * (1 if e < 0 or d['energy'] < 5 else .5))  # too tame is worse than too much
        v = (feel(r['ser']) - s.va[0]) / s.va[1]; p['mood'] = min(2.5, max(0, (M - v) if M > 0 else (v - M))) * min(1, abs(M))
        z = (np.array(r['clap']) @ s.C.T - s.cm) / s.cs; p['style'] = min(3, max(0, 1.5 - float(z[s.row[i]] - np.median(z))))  # fits its own direction better than it fits the others
        if wh: p['voice'] = hinge(r['voiced'], .25, .7) * 1.5
        else:
            e = r['effort'] - s.ef.get(name, r['effort']); want = dict(low=-3, talk=0, raised=3, shout=7)[d['loud']]; p['voice'] = min(2, abs(e - want) / 5 if (e - want) * want <= 0 or not want else 0) + (1 if r['voiced'] < .45 else 0)
        st = 12 * math.log2(max(40, r['f0'] or 150) / s.f0.get(name, r['f0'] or 150)); want = -1.5 + .7 * (d['energy'] - 3); p['high'] = 0 if wh else min(2, max(0, abs(st - want) - 1.5) / 3)
        p['pace'] = min(2, max(0, abs(math.log(r['rate'] / (PACE[d['pace']] * 1.35))) - .1) * 3)
        k = [n for n, (w, _, _) in enumerate(r['al']) for q in d['stress'] if w in words(q)]; best = []
        for q in d['stress']:
            c = [r['prom'][n] for n in k if r['al'][n][0] in words(q)]; best.append(max(c) if c else 0)
        p['stress'] = min(2, max(0, .9 - float(np.mean(best)))) if best and len(r['prom']) > 2 else 0
        want = d['end']; e, sl = r['end'], r['slope']
        p['end'] = 0 if wh or want in ('cut', 'fade') else min(2, hinge(e, -1.5, 3) if want == 'fall' else hinge(-sl, -1.5, 3) if want == 'rise' else hinge(abs(sl), 2.5, 6))
        al = r['al']; b = next((q for q in (breaks(spoken(l)), breaks(l['text'])) if len(q) == len(al)), []); gap = [al[n + 1][1] - al[n][2] for n in range(len(al) - 1)]
        if len(b) == len(al): p['breaks'] = min(2.5, sum(max(0, g - .22) * 3 for g, q in zip(gap, b) if not q) + sum(.5 for g, q in zip(gap, b) if q == 2 and g < .1 and d['pace'] != 'rush') + sum(max(0, g - 1.5) for g in gap))
        else: p['breaks'] = 0
        want = 1.6 + .28 * d['energy']; p['flat'] = 0 if wh or len(al) < 3 else min(2, max(0, want - r['move']) / 1.2)  # melody, in semitones around the middle
        sim = float(np.dot(r['emb'], s.cen[name])) if name in s.cen else 1; p['who'] = max(0, (.62 if wh else .84 if r['dur'] > 1.5 else .74) - sim) * 5
        p['accent'] = 0 if l['who'] in ('infected', 'proctor') else (1 - r['ind']) * min(1, r['dur'] / 2) * (.6 if wh else 1)  # Bangalore English first: VoxCPM2 loses it with some personas, most of all in shouts
        p['clean'] = max(0, 4.1 - r['mos']) * (.5 if wh or l['who'] in ('proctor', 'infected') or d['loud'] == 'shout' else 1)
        p['tail'] = 1 if r['tail'] > .14 else 0
        p['long'] = hinge(r['dur'], LIMIT.get(i, 99), LIMIT.get(i, 99) * 1.3) + max(0, r['dur'] / (len(al) / PACE[d['pace']] + 1.0 * sum(q == 2 for q in b) + (1.5 if len(al) > 2 else .6)) - 1.25)
        if len(al) < 3: p['energy'] *= .4; p['style'] *= .5; p['mood'] *= .5  # the feeling models know nothing about single words: effort, melody and sound decide
        return sum(WEIGHT[k] * v for k, v in p.items()), p

def load_store(): return pickle.load(open(STORE, 'rb')) if os.path.exists(STORE) else {}
def save_store(S): pickle.dump(S, open(STORE + '.new', 'wb')); os.replace(STORE + '.new', STORE)
