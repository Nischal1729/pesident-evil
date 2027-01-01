"""Gestures for cutscenes and for people standing about -> public/models/characters/acting.bin (loaded after the start).

    blender -b --factory-startup -P tools/characters/dump_anims.py -- <take> ...     (raw takes, see ACT below)
    python tools/characters/acting.py

Same format and skeleton as clips.bin (clips.py). Long takes are cut where the pose after about `want` seconds comes back
closest to where it was, and the ends are blended, so they loop without a jump.
"""
import os
import sys

import numpy as np

import clips as K
import rig

# name: (take, seconds of the loop or 0 = played once, frames per second, (left, right) hand closed)
ACT = {
    'phoneM': ('m_cell_phone_talk_01', 8, 15, (.25, .8)), 'phoneF': ('f_cell_phone_talk_01', 8, 15, (.25, .8)),
    'clapM': ('m_claphands_01', 5, 24, None), 'clapF': ('f_claphands_01', 5, 24, None),
    'cheerM': ('m_cheer_01', 7, 20, (.7, .7)), 'cheerM2': ('m_cheer_02', 7, 20, (.7, .7)), 'cheerF': ('f_cheer_01', 7, 20, (.7, .7)), 'hooray': ('f_cheer_03', 0, 20, (.7, .7)),
    'danceM': ('m_dancing_neutral', 12, 20, None), 'danceM2': ('m_dancing_cool', 12, 20, None), 'danceF': ('f_dancing_neutral', 12, 20, None), 'danceF2': ('f_dancing_cool', 12, 20, None), 'danceF3': ('f_dancing_affective', 12, 20, None),
    'laughM': ('m_gestic_laugh_loud', 7, 20, None), 'laughF': ('f_gestic_laugh_loud', 7, 20, None), 'giggleF': ('f_gestic_laugh_low', 7, 15, None),
    'hearSadM': ('m_gestic_listen_sad_01', 9, 15, None), 'hearSadF': ('f_gestic_listen_sad_01', 9, 15, None), 'hearAfraidM': ('m_gestic_listen_nervous_01', 9, 15, None), 'hearAfraidF': ('f_gestic_listen_nervous_01', 9, 15, None),
    'sadM': ('m_gestic_talk_sad_01', 10, 15, None), 'sadF': ('f_gestic_talk_sad_01', 10, 15, None), 'angryM': ('m_gestic_talk_angry_01', 10, 15, None), 'angryF': ('f_gestic_talk_angry_01', 10, 15, None),
    'excitedF': ('f_gestic_talk_excited_01', 9, 15, None), 'stressF': ('f_gestic_talk_femalestressed_01', 11, 15, None), 'afraidM': ('m_gestic_talk_nervous_01', 9, 15, None), 'afraidF': ('f_gestic_talk_nervous_01', 9, 15, None),
    'easyM': ('m_gestic_talk_relaxed_01', 9, 15, None), 'listM': ('m_documents_check', 8, 15, (.75, .3)), 'noteM': ('m_documents_note', 7, 15, (.75, .7)),
    'waitM': ('m_idle_waiting_01', 11, 12, None), 'waitF': ('f_idle_waiting_01', 11, 12, None), 'uneasyF': ('f_idle_nervous_01', 9, 15, None),
    'crouchTalkF': ('f_crouch_gestic', 8, 15, None), 'crouchF': ('f_crouch_idle', 7, 12, None),
    'sitF': ('f_sit_chair_idle_neutral_01', 10, 12, None), 'sitF2': ('f_sit_chair_idle_relaxed_01', 10, 12, None), 'sitTableF': ('f_sit_table_idle_neutral_01', 10, 12, None), 'sitTableF2': ('f_sit_table_idle_relaxed_01', 10, 12, None), 'sitTableM': ('m_sit_table_idle_relaxed_01', 10, 12, None),
    'leanF': ('f_social_loafing_left', 12, 12, None), 'workM': ('m_work_table', 8, 15, (.5, .5)), 'phonesF': ('f_headphones_idle', 9, 12, None),
    'nodM': ('m_gestic_listen_accept_01', 0, 15, None), 'nodF': ('f_gestic_listen_accept_01', 0, 15, None), 'shrugM': ('m_gestic_shrug_01', 0, 15, None), 'shrugF': ('f_gestic_shrug_01', 0, 15, None),
    'thinkM': ('m_gestic_thoughtful_01', 0, 15, None), 'thinkF': ('f_gestic_thoughtful_01', 0, 15, None), 'lookM': ('m_idle_look_around_01', 0, 15, None), 'lookF': ('f_idle_look_around_01', 0, 15, None),
    'photoM': ('m_take_picture', 0, 15, (.8, .8)), 'photoF': ('f_take_picture', 0, 15, (.8, .8)), 'knockM': ('m_knock_door', 0, 20, (.3, .9)), 'stretchM': ('m_idle_stretch_arms_01', 0, 15, None), 'hairF': ('f_idle_touch_hair_01', 0, 15, None), 'inviteM': ('m_invite_sit', 0, 15, None), 'handleM': ('m_try_door_inwards', 0, 15, (.3, .8)),
}
GAIT = {'strollM': 'm_walk_stroll_02', 'strollF': 'f_walk_stroll_01', 'proudF': 'f_walk_self-assured', 'briskM': 'm_walk_neutral_03', 'briskF': 'f_walk_neutral_03', 'slowF': 'f_walk_slow_01'}


def loop(c, want):
    """The stretch of about `want` seconds whose end is most like its beginning, in pose and in movement."""
    k = int(round(c.fps / 3)); blend = int(round(c.fps * .6)); q = rig.m2q(rig.to_local(c.D))
    lo, hi = int(want * .75 * c.fps), int(min(want * 1.25 * c.fps, c.n - blend - 2)); lo = min(lo, hi - 1); best = (1e9, 0, hi)
    for a in range(k, c.n - lo - blend - 1, 3):
        for b in range(a + lo, min(a + hi, c.n - blend - 1), 2):
            d = 0.0
            for o in (-k, 0, k):
                u, v = q[a + o], q[min(b + o, c.n - 1)]; d += float((1 - np.abs((u * v).sum(-1))).sum()) + float(np.abs(c.hips[a + o] - c.hips[min(b + o, c.n - 1)]).sum()) * .4
            if d < best[0]: best = (d, a, b)
    d, a, b = best
    return c.cut(a, b + blend + 1).seamless(blend), d, a / c.fps, b / c.fps


def main():
    only = set(sys.argv[1:]); C = {}
    for k, (take, want, fps, grip) in ACT.items():
        if only and k not in only: continue
        c = K.rocket(take)
        if want: c, d, a, b = loop(c, want); note = f'{a:5.1f}..{b:5.1f}  gap {d:.3f}'
        else: note = 'once'
        loops = c.loop; c = c.resample(fps); c.loop = loops; c.speed = 0.0; c = K.ground(c) if not k.startswith(('sit', 'crouch')) else c; c.grip = grip
        C[k] = c; print(f'{k:12s} {take:34s} {(c.n - 1) / c.fps:5.1f} s {note}  hips {c.hips[:, 1].min():.2f}..{c.hips[:, 1].max():.2f}')
    for k, take in GAIT.items():
        if only and k not in only: continue
        C[k] = K.ground(K.rocket(take).close()); fs = K.foot_speed(C[k]); print(f'{k:12s} {take:34s} {(C[k].n - 1) / C[k].fps:5.2f} s  speed {C[k].speed:.2f} foot {fs:.2f}')
        if fs > .2 and abs(fs - C[k].speed) < .25 * C[k].speed: C[k].speed = .5 * (fs + C[k].speed)
    if not only: K.write(C, 'acting.bin')


main()
