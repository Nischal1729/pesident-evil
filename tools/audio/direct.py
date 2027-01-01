"""The actors' script (direction.txt) as data: what voices.py asks the voice for and what pick.py listens for."""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
KEYS = 'loud energy mood pace stress end how why'.split()
# spoken words per second without the pauses (Indian English on stage, measured on the takes the models give without direction: 2.9)
PACE = dict(slow=2.2, easy=2.9, quick=3.4, rush=3.9)
AGE = {'meera': 'A young Indian woman', 'ananya': 'A young Indian woman', 'divya': 'A young Indian woman', 'zoya': 'A young Indian woman', 'nasreen': 'An Indian woman', 'leela': 'An Indian woman', 'news': 'An Indian woman', 'pa': 'A young Indian woman',
       'player_f': 'A young Indian woman', 'shanthamma': 'An elderly Indian woman', 'rahul': 'A young Indian man', 'arjun': 'A young Indian man', 'kiran': 'A young Indian man', 'irfan': 'An Indian man', 'student': 'A young Indian man', 'player_m': 'A young Indian man',
       'manjunath': 'An elderly Indian man', 'basavaraj': 'An older Indian man', 'kamath': 'An elderly Indian man', 'hegde': 'An elderly Indian man', 'invigilator': 'An elderly Indian man', 'proctor': 'A man with a very deep voice', 'infected': 'A person'}
LOUD = dict(whisper='whispering', low='speaking quietly', talk='speaking', raised='with a raised voice', shout='shouting')

def read(path=f'{HERE}/direction.txt'):
    out = {}
    for r in open(path):
        if not r.strip() or r[0] == '#': continue
        i, *v = (q.strip() for q in r.split('|'))
        d = dict(zip(KEYS, v)); d['energy'] = int(d['energy']); d['mood'] = int(d['mood']); d['stress'] = [s.strip().lower() for s in d['stress'].split(',')]
        out[i] = d
    return out
D = read()

def caption(l):
    """The line's direction as the sentence a listener would use."""
    d = D[l['id']]; return f"{'A young Indian girl' if l['id'] == 'lo_amma' else AGE[l['who']]} {LOUD[d['loud']]}: {d['how']}"
