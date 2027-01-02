"""Who sounds like whom, and how a line is meant: shared by voices.py (records) and pick.py (chooses and masters)."""
import json, os, re
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))

# who -> persona of the model; tape: 0.9 plays the recording slower and deeper by that much, the way tape does (no artefacts)
CAST = {
    'meera': dict(v='Kayal'), 'ananya': dict(v='Tanushree'), 'rahul': dict(v='Shaunak'), 'manjunath': dict(v='Sreekar', tape=.95),
    'basavaraj': dict(v='Anirban', tape=.95), 'kamath': dict(v='Siddhant', tape=.97), 'divya': dict(v='Ahana'), 'arjun': dict(v='Satvik'),
    'leela': dict(v='Jahnavi', tape=.97), 'shanthamma': dict(v='Malini', tape=.94), 'zoya': dict(v='Nivedita'), 'kiran': dict(v='Nakul'), 'irfan': dict(v='Ritvik'), 'nasreen': dict(v='Ishwari'), 'hegde': dict(v='Abhay', tape=.91),
    'student': dict(v='Akshat'), 'news': dict(v='Vaidehi'), 'pa': dict(v='Charvi'), 'invigilator': dict(v='Vasant', tape=.95),
    'proctor': dict(v='Vasant', tape=.8), 'infected': dict(v='Abhay', tape=.94), 'player_m': dict(v='Akshat'), 'player_f': dict(v='Vaidehi'),
}
# the infected are many people
VOICE = {'mu_doubt': 'Abhay', 'mu_seat': 'Tanushree', 'mu_notes': 'Vrinda', 'mu_proxy': 'Nakul', 'mu_dosa': 'Vaidehi', 'mu_floor': 'Anirban', 'mu_nine': 'Akshat', 'mu_here': 'Nivedita',
         'op_y1': 'Sreekar', 'op_y2': 'Jahnavi', 'op_y3': 'Vasant', 'op_y4': 'Malini', 'op_y5': 'Anirban', 'op_y6': 'Nivedita', 'op_a2': 'Malini',
         'yes_six': 'Satvik', 'in_jeans': 'Nakul', 'af_jeans': 'Nakul', 'af_adi': 'Nakul', 'lo_amma': 'Vrinda', 'in_film': 'Satvik', 'air_sheet': 'Nakul', 'air_sheet2': 'Vrinda', 'b_infected_present_0': 'Abhay', 'b_infected_present_1': 'Vrinda', 'b_infected_present_2': 'Anirban', 'b_infected_present_3': 'Ahana',
         'b_infected_present_4': 'Jahnavi', 'b_infected_present_5': 'Akshat', 'b_infected_present_6': 'Nakul', 'b_infected_present_7': 'Sreekar'}
def script():
    """Story lines (dump.mjs) and the short calls (calls.txt)."""
    out = json.load(open(f'{ROOT}/media/tts/lines.json'))
    for r in open(f'{ROOT}/tools/audio/calls.txt'):
        if r.strip():
            i, who, text, how = (q.strip() for q in r.split('|')); out.append(dict(id=i, who=who, text=text, how=how))
    return out

def say(t):
    for a, b in (('I D', 'ID'), ('C S', 'CS'), ('G J B', 'GJB'), ('M R D', 'MRD'), ('P I L', 'PIL'), ('B E Block', 'BE Block'), (" ... ", ' [pause 0.7s] ')): t = t.replace(a, b)
    return t

def act(l):
    """The acted text (acts.txt), or the line as written."""
    return ACT.get(l['id'], say(l['text']))

def full(l):
    """The text a voice reads: a broadcast that is cut off is read to the end and cut by pick.py."""
    return l['text'] + ' doors!' if l['id'] == 'in_news2' else l['text']

def cue(l):
    """What Maya gets: the acted text without the pause marks (it reads one in five aloud); tempo.py sets the silences afterwards."""
    return re.sub(r'\s*\[pause [^]]*\]', '', act(l))

def spoken(l):
    """What is really said, without tags: a repeated word or an "ugh" may be more than the subtitle."""
    return re.sub(r'\s*\[[^]]*\]\s*', ' ', act(l)).strip()

ACT = {r.split('|')[0].strip(): r.split('|', 1)[1].strip() for r in open(f'{ROOT}/tools/audio/acts.txt') if r.strip() and r[0] != '#'}
