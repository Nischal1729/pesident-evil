"""Which recording becomes which sound. Ids are recordings on freesound.org (numbers) or iNaturalist (gb…); a, b = seconds.

Layer options: g dB, at s (start inside the clip), pitch, hp / lp Hz, ls / hs dB (shelf under 200 Hz / over 4 kHz), eq [(Hz, dB)],
dn (amount of hiss removed), fi / fo (fades, s). Sound options: lufs (level of the loudest moment), hp, ls, hs, eq, kbps, loop (crossfade, s).
"""
CREDITS_HEAD = '''# Audio credits

Written by `tools/audio/build.py` from the recipe and the licence of each download; do not edit by hand.

Every sound in the game starts from one of these recordings. All were changed: cut, levelled, equalised, some layered or slowed
down. Pieces of music are excerpts, faded and levelled. The spoken lines are generated speech: see [Voices](#voices).
'''

VOICE_CREDITS = """
## Voices

Every spoken line is synthetic speech, made once on a local machine and shipped as a file. No real person's voice was cloned: each
role is one of the made-up Indian personas that ship with Maya 2, or a blend of two of them.

| Model | By | Licence | Used for |
|---|---|---|---|
| [Maya 2 Native](https://huggingface.co/maya-research/maya2-native) | Maya Research | Apache-2.0 | the personas, and the lines acted from a marked-up text |
| [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2) | OpenBMB | Apache-2.0 | lines whose acting is described in words, with the same personas (a Maya recording is the example) |
| [Moshiko, its codec Mimi only](https://huggingface.co/kyutai/moshiko-pytorch-bf16) | Kyutai | CC BY 4.0 | turns what Maya writes into sound |

All lines were recorded with Maya 2, and the weaker half again with both models; the best take is in the game. Takes are compared by
machines, none of which is heard in the game: faster-whisper small.en and wav2vec2-base-960h (the words and when they are said),
Praat (melody, effort), BUD-E-Whisper with Empathic Insight Voice and VoiceCLAP by LAION (feeling, fit to the direction),
Distill-MOS (clean sound), WavLM (is it the same person), an accent classifier by dima806. `tools/audio/direction.txt` is the script
they are compared with.
"""


def c(i, a=0, b=None, **o): return [dict(id=i, a=a, b=b, **o)]
def mix(*layers): return [q for l in layers for q in l]
def hits(i, n, secs, **o): return ('hits', i, n, secs, o)
def S(*clips, **o):
    flat = []
    for q in clips: flat += q if isinstance(q, list) and q and isinstance(q[0], (list, tuple)) else [q]
    return dict(clips=flat, **o)


# ---- weapons ---------------------------------------------------------------------------------------------------------------
P99 = [.38, 1.56, 2.54]                       # Walther P99, outdoors
UZI = [.02, .80, 1.72, 2.29, 2.49]            # Uzi, single shots
M16 = [.59, 3.50, 7.25, 10.50, 13.41]         # M16, outdoors, with the echo of the range
ROSSI = [3.21, 16.41, 18.09, 19.46]           # Rossi .357
SG = [.06, 1.82, 4.50, 5.53]                  # pump shotgun
low = dict(lp=160, g=-7)

WEAPONS = {
    'pistol': S(*[c(162434, t, t + .42, fo=.15, hs=1) for t in P99], c(162433, .78, 1.2, fo=.15, ls=-7), lufs=-13),
    'revolver': S(*[mix(c(162432, t, t + .5, fo=.2, ls=-5), c(231248, 2.02, 2.75, g=-3, fo=.3, pitch=p)) for t, p in zip(ROSSI, (.97, 1, 1.03, .985))], lufs=-12),
    'smg': S(*[c(162435, t, t + .24, fo=.09, ls=-8, hs=1) for t in UZI], lufs=-14),
    'rifle': S(*[mix(c(255217, t, t + .5, fo=.25, hs=-1), c(522282, .01, .3, pitch=1.35, lp=220, g=-5)) for t in M16], lufs=-13),
    'shotgun': S(*[mix(c(162431, t, t + .55, fo=.3, ls=-6), c(522282, .01, .7, lp=300, hp=45, g=-12, pitch=p)) for t, p in zip(SG, (.95, 1, 1.05, .9))], lufs=-12),
    'lmg': S(*[mix(c(i, t, t + .32, fo=.15, ls=-3, hs=-2), c(162404, .01, .25, g=-6, pitch=p)) for i, t, p in ((522529, .10, .8), (522358, .06, .84), (522357, .15, .78), (522529, .10, .88))], lufs=-13),
    'crossbow': S(c(85019, 2.09, 2.4), c(85019, 6.71, 7.0), c(85019, 11.15, 11.5), c(534941, .25, .5), lufs=-15),
    'tail': S(c(255217, 3.62, 4.4, fi=.05, fo=.6, lp=3500), c(255217, 10.62, 11.6, fi=.05, fo=.7, lp=3500), c(255217, 13.53, 14.8, fi=.05, fo=.9, lp=3500), c(522356, .12, 2.2, fi=.05, fo=1.4, hp=80), lufs=-18),
    'far_shot': S(*[c(i, 0, 1.6, fo=.8) for i in (522542, 522418, 522448, 522522, 522520)], lufs=-17, kbps=48),
    'dry': S(c(588733, .07, .3, ls=-6), *[c(i, 0, .3) for i in (522416, 522450, 522413)], lufs=-16),
    'mag_out': S(c(17132, .14, .5), c(17132, .39, .69), c(162430, .30, .75), c(162535, .82, 1.2), lufs=-16),
    'mag_in': S(c(17131, .28, .62), c(174057, .04, .55), c(162430, 3.04, 3.5), c(17131, 1.15, 1.7), lufs=-16),
    'rack_pistol': S(*[c(i, 0, .5) for i in (522490, 522489, 522488)], c(588735, .18, .65), hs=-4, lufs=-16),
    'rack_rifle': S(c(17130, .27, .95), c(543595, 0, .8), *[c(i, 0, .7) for i in (522365, 522366)], lufs=-16),
    'pump': S(c(449613, 0, .8), c(579508, 0, .9), c(543591, 0, .8), c(522485, 0, .8), lufs=-15),
    'shell_in': S(*[c(i, 0, .55) for i in (522283, 522288, 522289, 522494)], lufs=-16),
    'belt': S(c(522335, 0, 1.0), c(522471, 0, .9), lufs=-16),
    'clean': S(mix(c(174057, .04, .5), c(17131, .47, .75, g=-4)), mix(c(17131, .28, .6), c(588735, .18, .45, g=-5, at=.02)), lufs=-14),
    'fumble': S(c(17132, .14, .95), c(162430, 2.92, 3.6), lufs=-16),
    'casing': S(*[c(i, 0, .7, fo=.3) for i in (522391, 522459, 522294, 522458, 522500)], hs=-5, lufs=-17),
    'shell_drop': S(c(516549, 0, .8, fo=.3), c(522303, 0, .8, fo=.3), lufs=-17),
    'ricochet': S(c(522553, 0, .9), lufs=-17),
    'hit_concrete': S(*[c(i, 0, .4) for i in (522402, 522401, 522409, 522407, 522405)], lufs=-16, ls=-5, hs=2),
    'hit_metal': S(*[c(i, 0, .5) for i in (522510, 522507, 522509)], lufs=-16, hs=-3),
    'hit_wood': S(c(522548, 0, .4, ls=-6), c(352201, .56, .8), c(349273, .45, .9, fo=.2), c(96166, 2.09, 2.36), lufs=-16),
    'hit_dirt': S(*[c(i, 0, .45) for i in (522277, 522389, 522390, 522387)], lufs=-16, ls=-6),
    'hit_flesh': S(*[c(i, 0, .35) for i in (522316, 522308, 522315, 522502, 522504)], lufs=-16, ls=-7),
    'hit_head': S(mix(c(522502, 0, .3), c(144159, .16, .45, g=-7)), mix(c(522315, 0, .3), c(334393, .63, .75, g=-6)), mix(c(522316, 0, .3), c(264480, 11.5, 11.75, g=-7)), lufs=-14, ls=-5),
}

# ---- bodies ----------------------------------------------------------------------------------------------------------------
STEPS = {
    'step_concrete': S(hits(378586, 8, .34, hs=-4), lufs=-17, hp=70),
    'step_tile': S(hits(384100, 5, .32, hs=-2), hits(152901, 2, .32, hs=-2), hits(213298, 3, .32, hs=-3, to=3.2), lufs=-17, hp=90),
    'step_grass': S(hits(429802, 6, .36, hs=-3), hits(370931, 4, .32, hs=-9), lufs=-17, hp=80),
    'step_drag': S(hits(367178, 6, .5, dn=1, hs=-5), lufs=-17, hp=70),
    'shoe': S(hits(118985, 7, .45), lufs=-16),
    'land': S(c(232358, 7.31, 7.8, hs=-4), c(232358, .46, .9, hs=-4), lufs=-16, ls=-4),
    'cloth': S(*[c(68752, t, t + .35, hs=-6, fi=.03, fo=.1) for t in (5.02, 5.3)], c(388477, 5.2, 5.6, hs=-6, fi=.03, fo=.1), lufs=-20),
    'fall': S(c(346692, .48, 1.1), c(235929, .44, 1.35, hs=3), c(344149, .07, .65), c(389630, 0, .58, dn=1), lufs=-16, hp=45),
    'swing': S(c(394413, .1, .55), c(394420, .08, .5), c(394456, .3, .8), c(352719, .03, .4), c(273843, 2.5, 2.8), lufs=-17, hp=60),
    'throw': S(c(395418, 0, .39), c(243752, .85, 1.15), c(243752, 2.85, 3.15), lufs=-18, hs=-3),
    'handle': S(c(68752, 5.02, 5.35, hs=-8, fo=.1), c(522471, 0, .4, hs=-5), c(17132, .54, .84, hs=-5), lufs=-18),
    'bat_hit': S(mix(c(522315, 0, .35, ls=-6), c(561608, 0, .2, g=-3)), mix(c(522316, 0, .35, ls=-6), c(144159, .16, .5, g=-6)), mix(c(522504, 0, .35, ls=-6), c(334393, .63, .75, g=-4)), mix(c(522308, 0, .35, ls=-6), c(119452, .49, .8, g=-9)), lufs=-14),
    'blow': S(c(522502, 0, .4), c(522504, 0, .4), c(346692, .48, .85), lufs=-15, hp=60),
}

V = dict(kbps=48)
VOICES = {
    'z_groan': S(c(344680, .54, 1.55, pitch=.94), c(176240, 22.43, 22.95, fo=.1), c(176240, 20.63, 21.67, fo=.15), c(442123, 14.81, 15.71), c(445994, .07, 2.33), c(426409, .59, 3.3, dn=1), c(166124, .36, 3.63, dn=1), c(500555, 41.55, 43.58), c(482828, .87, 2.29), c(128772, 8.55, 9.86, pitch=.93), lufs=-18, hp=80, **V),
    'z_breath': S(c(394941, 13.11, 14.75), c(394941, 15.02, 16.57), c(394941, 20.04, 21.54), c(394941, 21.82, 22.88), c(426229, .26, 2.83, dn=1), c(426229, 7.08, 9.22, dn=1), c(128772, 5.56, 6.94), c(128772, 0, 1.09, raw=1), c(377337, 13.84, 15.77, hs=-5), lufs=-19, hp=90, **V),
    'z_snarl': S(c(500555, 39.06, 40.65), c(500555, 36.83, 37.86), c(445995, .04, 1.39), c(442123, 6.63, 8.89), c(330533, .41, .87, pitch=.9), c(330533, 7.61, 7.96, pitch=.85), lufs=-17, hp=80, **V),
    'z_attack': S(c(402645, 1.16, 2.4, pitch=.93, fo=.2), c(353086, 1.79, 2.69, pitch=.93), c(381805, .1, .78, pitch=.93, hs=-3), c(220657, .07, 1.0, pitch=.9, hs=-4, fo=.2), c(343915, .01, .62, pitch=.9, hs=-5), c(45604, .01, .37, pitch=.85), c(45603, .02, .41, pitch=.88), lufs=-16, hp=80, hs=-2, **V),
    'z_pain': S(c(209164, .02, .38, pitch=.93), c(218894, 10.56, 11.17), c(218894, 6.14, 6.69, pitch=.95), c(222671, 0, .53, pitch=.95), c(220660, .14, .68), c(128772, 10.15, 10.52), lufs=-17, hp=80, **V),
    'z_death': S(c(344680, 18.11, 20.2, fo=.5, pitch=.95), c(128772, 1.53, 3.69), c(104030, .95, 2.9, fo=.5), c(184871, 3.34, 4.6), c(330533, 9.37, 10.11, pitch=.9), lufs=-17, hp=80, **V),
    'z_scream': S(c(110139, .16, 1.07), c(169811, .34, 1.64), c(353294, .11, .92), c(367307, .46, 1.25), c(343879, .09, 1.5, fo=.3), lufs=-17, hs=-4, eq=[(3200, -3)], **V),
    'z_horde': S(c(176240, 13.47, 17.14, fo=.6, fi=.1), c(176240, 5.6, 11.9, fo=.8, fi=.1), mix(c(445994, .07, 2.33), c(166124, .36, 3.63, dn=1, at=.7), c(500555, 41.55, 43.58, at=1.6), c(426409, .59, 3.3, at=2.0, dn=1), c(128772, 8.55, 9.86, at=.3, g=-3)), lufs=-18, hp=80, **V),
    'z_retch': S(c(157835, 14.43, 16.3), c(157835, 17.38, 18.19), c(330533, 2.98, 3.59), c(330533, 5.42, 6.21), lufs=-17, hs=-3, **V),
    'hurt_m': S(c(218894, 4.07, 4.47), c(218894, .01, .53), c(218894, 8.06, 8.27), c(218894, 9.21, 9.46), lufs=-17, **V),
    'hurt_f': S(c(213292, 6.84, 7.21), c(213292, 3.93, 4.42), c(213292, 2.29, 2.92), lufs=-17, hs=-2, **V),
    'heart': S(mix(c(585265, .14, .3, raw=1), c(585265, .81, .95, g=-4, at=.28)), lufs=-20, **V),
    'gasp': S(c(341908, .36, .65), c(250679, 6.06, 6.51, dn=1), c(318088, .09, 1.39), lufs=-19, **V),
}

THINGS = {
    'explode': S(mix(c(80498, 0, 2.4, raw=1, fo=.8), c(522284, .01, 1, g=-5)), mix(c(268555, 0, 2.9, raw=1, fo=1), c(522282, .01, 1, g=-5)), c(390182, 0, 1.23, raw=1, fo=.3), lufs=-11),
    'explode_gas': S(mix(c(80498, 0, 2.4, raw=1, fo=.8, pitch=.85), c(219587, .01, 1.79, g=-7, at=.05), c(387924, 9.5, 11.7, g=-6, at=.05, fo=1)), lufs=-10),
    'far_boom': S(c(522356, .01, 3, fo=1.5), c(522470, 0, 2.5, fo=1), lufs=-14, kbps=48),
    'smash': S(c(71947, .33, 1.1), c(42903, .11, .9), c(179234, 2.81, 3.5), lufs=-16),
    'ignite': S(c(387924, 4.73, 5.61, fi=.05, fo=.3), mix(c(421881, 0, 1.9, fo=.7, g=-2), c(387924, 13.21, 13.98, fo=.3, g=-3)), lufs=-16),
    'pin': S(c(522249, 0, .4), c(405432, 0, .26), lufs=-17),
    'bounce': S(c(54264, 0, .7, fo=.2), c(516549, 0, .4, pitch=.6), c(360510, 14.26, 14.9, pitch=.7), lufs=-17),
    'helmet': S(mix(c(522510, 0, .5), c(522502, 0, .3, g=-4)), mix(c(522507, 0, .5), c(522504, 0, .3, g=-4)), lufs=-15, hs=-3),
    'z_burst': S(mix(c(522316, 0, .35), c(173938, 26.56, 27.47, g=-3, pitch=.8), c(405407, .01, .9, g=-14)), mix(c(522315, 0, .35), c(173938, 4.86, 6.15, g=-3, pitch=.75), c(90143, 0, .8, raw=1, g=-15)), lufs=-14),
    'keys': S(c(182713, .08, 1.1, fo=.2), c(182713, 13.99, 14.9, fo=.2), c(433673, 3.52, 4.3, fo=.2), c(192057, 2.13, 3.1, fo=.2), lufs=-18, hs=-10),
    'cane': S(mix(c(138295, 0, .2), c(178991, .19, .4, g=-8)), mix(c(138295, 0, .2, pitch=.95), c(178991, 4.22, 4.4, g=-8)), mix(c(138295, 0, .2, pitch=1.06), c(178991, 8.1, 8.3, g=-8)), lufs=-15),
    'slam': S(mix(c(339369, .16, 2.0, fo=.6), c(80498, 0, 1.0, raw=1, lp=400, g=-4, fo=.5)), mix(c(379916, .67, 1.73, fo=.3), c(268555, 0, 1.2, raw=1, lp=400, g=-4, fo=.6)), lufs=-13),
    'gate_hit': S(c(219587, .01, .8, raw=1, fo=.3), c(219587, 3.02, 3.9, fo=.3), c(426586, 1.1, 1.58), c(481104, .42, 1.4, fo=.3), c(379916, .67, 1.4, fo=.3), lufs=-15, hs=-3),
    'gate_break': S(mix(c(219587, .01, 1.79, raw=1, fo=.4), c(339369, .16, 2.3, fo=.6, g=-2), c(367826, 10.74, 12.0, g=-6)), lufs=-12),
    'door': S(c(377891, .75, 1.9, fo=.4), c(172364, 3.0, 4.42, fo=.3), c(426585, .67, 1.62), lufs=-16),
    'door_metal': S(c(383828, 1.2, 4.2, fo=.8), c(233064, .02, 3.4, fo=.8), c(144241, .3, 3.2, fo=.6), lufs=-16),
    'hammer': S(hits(337814, 4, .4), lufs=-15, hs=-2),
    'wood': S(c(96166, 2.09, 2.36), c(349273, .45, 1.22), c(349270, .07, .6), c(352201, .56, .9), lufs=-16),
    'latch': S(c(203139, 0, 1.0, fo=.4), c(192057, .3, .9, hs=-5), lufs=-17),
    'bang': S(c(379916, .67, 1.1, fo=.15), c(178991, .19, .45), c(426586, 1.1, 1.45), c(219587, .01, .4, raw=1, lp=2500), lufs=-15),
    'paw': S(c(178991, 4.22, 4.4, lp=1200), c(389630, 0, .4, dn=1), c(344149, .07, .4), lufs=-17),
    'ammo': S(c(588734, 0, .6), mix(c(588734, 0, .6, pitch=.9), c(522249, 0, .4, g=-8, at=.12)), c(522471, 0, .7, hs=-2), lufs=-17, hs=-2),
    'gear': S(mix(c(68752, 5.02, 5.6, g=-6, hs=-5), c(522249, 0, .5, g=-2)), c(522365, 0, .8), lufs=-17),
    'medkit': S(c(388477, 5.2, 5.83, hs=-4), c(68752, 5.02, 5.78, hs=-5), lufs=-18),
    'bandage': S(mix(c(159619, .05, .69), c(388477, 7.83, 8.23, at=.75, g=-5)), lufs=-18, hs=-4),
    'paper': S(c(390172, 1.0, 1.7, dn=1, fo=.2), c(398897, .17, .9, dn=1, fo=.2), c(199346, .18, 1.0, fo=.2), lufs=-18, hs=-3),
    'keyring': S(c(258074, 0, .6, raw=1), c(234866, 6.86, 7.5, fo=.2), lufs=-18, hs=-9),
    'steel': S(c(377044, 1.01, 1.66), c(71809, .02, 1.0, fo=.3), c(36268, .05, .75), c(535851, 4.9, 5.64), lufs=-17, hs=-3),
    'gulp': S(c(422263, 7.66, 9.2, fo=.2), mix(c(422263, 2.51, 2.8), c(422263, 1.39, 1.68, at=.55)), lufs=-18),
    'breaker': S(mix(c(191904, .61, .9), c(32161, .05, .5, g=-4)), mix(c(191904, 2.5, 2.86), c(522249, 0, .4, g=-5, pitch=.7)), lufs=-14),
    'pour': S(c(173938, .47, 2.62, fo=.3), c(173938, 32.41, 34.3, fo=.3), lufs=-18),
    'toolbox': S(c(460828, .11, 1.4, dn=1, fo=.2), c(460828, 5.79, 7.2, dn=1, fo=.2), lufs=-17),
    'squelch': S(c(203255, 3.0, 3.13, hp=300, lp=4500, fo=.05), lufs=-18, kbps=48),
    'static': S(c(203255, 5, 9.6, hp=200, lp=6500), lufs=-26, loop=.6, kbps=48),
    'can_open': S(c(413692, .3, 1.7), c(445239, .24, 1.4), lufs=-15, hs=-3),
    'slurp': S(c(568037, .4, 1.18), c(239007, 1.0, 2.1), c(239007, 5.85, 6.43, dn=1), lufs=-18),
    'can_hiss': S(c(388707, 0, 4.2, hs=-3), lufs=-24, loop=.8, kbps=48),
    'gas': S(c(66364, 2.2, 7.2, hs=-7), lufs=-22, loop=.8, kbps=48),
    'alarm': S(c(403430, .16, 4.21), lufs=-20, hs=-4, eq=[(3000, -4)], loop=.05),
    'siren': S(c(96973, .99, 8.6), lufs=-20, hs=-5, loop=.6, kbps=48),
    'fire': S(c(17782, 8, 17.5), lufs=-24, loop=1.5, kbps=48),
    'gen_start': S(c(516759, 0, 4.2, raw=1, fo=1.2), lufs=-15, kbps=48),
    'genset': S(c(516759, 40, 48), lufs=-20, loop=1.0, kbps=48),
    'arcgun': S(c(39643, .41, .95, fo=.15, lp=5500), c(39639, .25, .8, fo=.15, lp=6000), c(39645, .0, .55, raw=1, fo=.15, lp=6000), lufs=-15, hs=-4),
    'bell': S(c(580573, .04, 4.0, fo=1.0), lufs=-14, hs=-4, eq=[(3100, -3)]),
    # a whole round of applause in a real hall, from the first hands to the last: the Opera House plays exactly this one every time
    'applause': S(c(478414, .55, 12.1, raw=1, fi=.15, fo=.8), lufs=-17, kbps=64),
    'bell_long': S(c(466652, .54, 4.8, raw=1, pitch=.55, fo=3.5, dn=.6), lufs=-14),
    'lift_ding': S(c(119448, 2.24, 3.75, hp=380, dn=1, fo=.5), lufs=-18, hs=-3),
    'lift_open': S(c(556699, .72, 3.2, fo=.5), lufs=-18, hs=-2),
    'lift_shut': S(c(556699, 11.42, 13.35, fo=.5), lufs=-18, hs=-2),
    'lift_run': S(c(263829, 6.2, 15.2, hp=38), lufs=-21, loop=1.0, kbps=48),
    'lift_thud': S(mix(c(556699, 12.55, 13.5, pitch=.62, g=3), c(233064, .02, 1.4, g=-7, pitch=.8)), lufs=-15, hs=-3),
    'ui_click': S(c(206007, .565, .66, fo=.03), c(191904, 2.59, 2.72, hs=-3, fo=.05), c(32161, .05, .2, hs=-3, fo=.06), lufs=-18, hs=-4, hp=120),
    'ui_page': S(c(390172, .65, 1.1, dn=1, fo=.15), c(398897, .06, .55, dn=1, fo=.15), lufs=-18, hs=-4),
    'ui_stamp': S(c(478648, 15.24, 15.6), c(478648, 6.69, 7.06), lufs=-15),
    'ui_tick': S(hits(388904, 2, .12), lufs=-19),
}

# ---- Bangalore -------------------------------------------------------------------------------------------------------------
B = dict(kbps=48)
WORLD = {
    'bed_day': S(c(404900, 8, 50, hp=170, hs=2, dn=.8, tame=8), lufs=-24, loop=4, **B),
    'bed_dusk': S(c(509929, 26, 58, hp=140, hs=-3, tame=10), lufs=-24, loop=3, **B),
    'bed_night': S(c(482687, 8, 46, hp=110, eq=[(2600, -17), (5200, -5)], tame=10), lufs=-24, loop=3, **B),
    'road': S(c(509932, 70, 108, hp=110, tame=8), lufs=-24, loop=4, kbps=40),
    'fan': S(c(327449, 24, 44, hp=70, hs=-4, tame=8), lufs=-24, loop=2, kbps=40),
    'rain_open': S(c(214901, 0, 25, raw=1, hp=90, hs=-2), lufs=-24, loop=3, **B),
    'rain_tin': S(c(398581, 8, 34, hp=90, hs=-4), lufs=-24, loop=3, **B),
    'rain_leaf': S(c(530101, 48, 74, hp=90, hs=-3), lufs=-24, loop=3, **B),
    'crow': S(c(136259, 0, 1.19, raw=1), c(136259, 2.72, 4.03), c(136259, 19.13, 20.14), c('gb814714', .99, 3.51), c('gb814714', 3.97, 5.01), c('gb2162763', 3.81, 5.76, dn=1), c('gb2162763', 7.51, 8.76, dn=1), c(289657, 2.64, 5.28, dn=1), lufs=-17, hs=-3, eq=[(2600, -2)], **B),
    'myna': S(c('gb969993', 3.71, 6.57), c('gb969993', 8.83, 9.3), c('gb57793', 21.61, 24.44, dn=1), c('gb57793', 15.28, 16.38, dn=1), lufs=-18, hs=-2, **B),
    'koel': S(c('gb1417034', 16.17, 16.59), c('gb1417034', 18.01, 18.61), c('gb1417034', 19.13, 19.89), c('gb667198', 4.98, 6.04, dn=1), c('gb130182', .03, 2.08), lufs=-18, lp=None, **B),
    'kite': S(c('gb1417592', .39, 1.15, dn=1), c('gb1224039', 2.15, 3.66, dn=1), c('gb1652791', 17.55, 19.62, dn=1), lufs=-18, hp=500, **B),
    'parakeet': S(c('gb135430', 8.85, 10.47), c('gb135430', 14.96, 17.02), c('gb1241480', 9.25, 10.91, dn=1), lufs=-18, hs=-4, hp=400, **B),
    'squirrel': S(c('gb570464', 3.19, 5.81), c('gb570464', 6.22, 7.35), c(564639, 41.83, 43.93, dn=1), c(564639, 45.37, 48.18, dn=1), lufs=-18, hs=-4, hp=600, **B),
    'bulbul': S(c('gb1591182', .42, 1.72), c('gb1591183', 0, .84, raw=1), c('gb1591183', 3.66, 5.06), c('gb1369441', 11.03, 13.92, dn=1, hp=400), lufs=-18, hs=-2, hp=300, **B),
    'barbet': S(c('gb1998461', 8.02, 10.08, dn=1), c('gb1998461', 11.51, 16.0, dn=1), c('gb1901448', 8.29, 9.68, dn=1), lufs=-18, hp=300, **B),
    'lapwing': S(c('gb1394965', 1.87, 4.41, dn=1), c('gb1394965', 7.15, 9.48, dn=1), c('gb1394965', 4.82, 5.76, dn=1), lufs=-18, hs=-3, hp=500, **B),
    'owlet': S(c('gb343428', 0, 2.27, raw=1), c('gb264693', 30.49, 33.9), c('gb264693', .39, 4.69), lufs=-18, hs=-5, hp=300, **B),
    'gecko': S(c(149924, 5.23, 5.88), c(149924, 7.28, 7.9), c(149924, 11.38, 12.11), lufs=-18, hp=300, **B),
    'dogs': S(c(72261, 1.72, 2.78), c(72261, 28.57, 29.77), c(72261, 42.35, 43.4), c(130457, 24.37, 33, dn=.6, fo=1), lufs=-18, hp=120, **B),
    'horn': S(c(451319, .08, 1.33), c(451321, .19, 1.8), c(563346, .5, 1.62), c(451320, 3.0, 5.2, fi=.2, fo=.4), lufs=-17, hs=-4, eq=[(3000, -3)], **B),
    'auto': S(c(261066, 9, 24, fi=2, fo=3), c(353664, 10, 24, fi=2, fo=4), c(261065, 9, 20, fi=1.5, fo=4), lufs=-18, hs=-3, **B),
    'bus': S(c(525293, 94, 108, fi=3, fo=4), lufs=-18, **B),
    'bike': S(c(451460, 12.85, 15.73, fi=.2, fo=.6), c(451461, 1.0, 9.3, fi=.2, fo=2.5), lufs=-18, **B),
    'temple': S(c(466652, .54, 3.4, raw=1, fo=1.5), mix(c(466652, .54, 3.4, raw=1, fo=1.2), c(466652, .54, 3.4, raw=1, at=1.3, g=-2, fo=1.5), c(466652, .54, 3.4, raw=1, at=2.7, g=-1, fo=1.5)), lufs=-18, **B),
    'ambulance': S(c(261053, 2, 19, fi=3, fo=5, eq=[(200, -6)]), lufs=-18, hp=350, lp=None, **B),
    'cooker': S(c(536520, 1.67, 3.82), c(536520, 20.65, 21.51), c(536520, 7.2, 8.29), lufs=-18, hs=-6, **B),
    'vessels': S(c(80135, 0, 3.0, raw=1, fo=.8), c(397270, 11.18, 14, fo=.8), c(535851, 4.9, 5.64), lufs=-18, hs=-4, **B),
    'broom': S(c(125866, 9.57, 13.41, dn=.7, lp=6000), c(125866, 14.24, 19.6, dn=.7, lp=6000), lufs=-18, hs=-9, **B),
    'thunder': S(c(332115, .18, 7.0, fo=3), c(53671, 1.94, 8.3, fo=3), c(58252, 1.52, 9.3, fo=3), lufs=-14, **B),
    'thunder_far': S(c(584124, 16.2, 24.5, fi=.4, fo=4, lp=900), c(24952, 4, 16, fi=.3, fo=5, lp=900), c(251631, .05, 5.5, fo=3), lufs=-17, **B),
}
for d in (WEAPONS, STEPS, VOICES, THINGS, WORLD):
    for q in d.values(): q.setdefault('kbps', 56)

PACKS = {'core': {**WEAPONS, **STEPS, **VOICES, **THINGS}, 'world': WORLD}
