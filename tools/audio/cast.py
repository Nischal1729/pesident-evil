"""Who sounds like whom, and how a line is meant: shared by voices.py (records) and pick.py (chooses and masters)."""
import json, os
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
         'yes_six': 'Satvik', 'in_jeans': 'Nakul', 'in_film': 'Satvik', 'air_sheet': 'Nakul', 'air_sheet2': 'Vrinda', 'b_infected_present_0': 'Abhay', 'b_infected_present_1': 'Vrinda', 'b_infected_present_2': 'Anirban', 'b_infected_present_3': 'Ahana',
         'b_infected_present_4': 'Jahnavi', 'b_infected_present_5': 'Akshat', 'b_infected_present_6': 'Nakul', 'b_infected_present_7': 'Sreekar'}
# how the text is handed to the voice where the subtitle alone would be read flat
ACT = {
    'in_label': "May cause thirst. Rahul... it's a drink.",
    'in_sip': "One sip. [pause 0.6s] Okay, no. No, no. That tastes like a lab accident.",
    'in_news2': 'If somebody near you keeps repeating themselves, do not go to them. Lock the doors.',  # pick.py cuts the last word
    'c1_fall': 'Leave it! Leave the gate! GJB lobby! Go, go, go!',
    'pr_mal': 'Malpractice!',
    'pr_talk': 'No talking.',
    'rc_shout': 'Attendance!!',
    'op_b1': 'Okay. ... Okay. She would say the same thing. First see that the child eats. Then sit and cry.',
    'op_wake': "They're up! They're up! They are coming over the seats!",
}
# the only tags the voice acts on (measured): a real whisper, a slower and heavier reading, a breath before it starts
TAG = {i: '[whispers]' for i in 'dv_new bell_walk sq_proctor b_rahul_spotted_0 b_kiran_upgrade_0 mu_doubt mu_seat mu_proxy mu_here air_sheet air_sheet2 air_exam air_keys air_keys2 air_hand air_give rc_ask b_infected_present_1 b_infected_present_4 b_infected_present_6'.split()}
TAG |= {i: '[sad]' for i in 'dv_card dv_alone c4_ten c4_hard booth_show ar_name dv_lost c4_told c4_sat end_radio sq_you lab_truth c4_kamath end_know b_ananya_kill_1 mu_notes mu_nine in_late ar_late'.split()}
TAG |= {i: '[whispers]' for i in 'op_deaf op_who op_slide op_loud op_last2'.split()}
TAG |= {i: '[sad]' for i in 'op_last op_last3 op_a2 op_a3 op_a5 op_b1 op_b3 yes_hegde roll_hegde2'.split()}
TAG |= {i: '[sighs]' for i in 'c1_shut c1_lounge c2_dark lab_sip2 c4_ready c5_grey_m b_manjunath_downed_1 sq_blue'.split()}
TAG |= {i: '[laughs]' for i in 'bus_free c2_on air_done'.split()}

# here the voice read the pause mark aloud: the full stop is pause enough
PLAIN = {'b_manjunath_hurt_0', 'air_keys', 'air_keys2', 'b_infected_present_3', 'end_short'}

def script():
    """Story lines (dump.mjs) and the short calls (calls.txt)."""
    out = json.load(open(f'{ROOT}/media/tts/lines.json'))
    for r in open(f'{ROOT}/tools/audio/calls.txt'):
        if r.strip():
            i, who, text, how = (q.strip() for q in r.split('|')); out.append(dict(id=i, who=who, text=text, how=how))
    return out

def say(t):
    for a, b in (('I D', 'ID'), ('C S', 'CS'), ('G J B', 'GJB'), ('M R D', 'MRD'), ('B E Block', 'BE Block'), (" ... ", ' [pause 0.5s] ')): t = t.replace(a, b)
    return t

def job(l):
    i, c = l['id'], CAST[l['who']]
    t = ACT.get(i, l['text'])
    if i in PLAIN: t = t.replace(' ... ', ' ')
    return VOICE.get(i, c['v']), (TAG.get(i, '') + ' ' + say(t)).strip(), .9
