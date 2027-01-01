"""Step 2b (numpy): source clips -> one small animation file for the shared skeleton.

    python tools/characters/clips.py

Motion capture from Rocketbox and clips from the Quaternius libraries are turned into model-space rotations relative to our
bind pose, resampled to 30 fps, made seamless, and written to public/models/characters/clips.bin (header JSON + int16).
The story clips (talking, phone, collapse, rise, kneel ...) are made in author.py on top of them, with the same IK as the game.
"""
import json
import os
import struct

import numpy as np

import rig
from rig import IDX, NCORE

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'models', 'characters')
FPS = 30

DEF = {'Hips': 'DEF-hips', 'Spine': 'DEF-spine.001', 'Spine1': 'DEF-spine.002', 'Spine2': 'DEF-spine.003', 'Neck': 'DEF-neck', 'Head': 'DEF-head'}
UE = {'Hips': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_02', 'Spine2': 'spine_03', 'Neck': 'neck_01', 'Head': 'Head'}
for S, s, t in (('Left', 'L', 'l'), ('Right', 'R', 'r')):
    DEF.update({S + 'Shoulder': f'DEF-shoulder.{s}', S + 'Arm': f'DEF-upper_arm.{s}', S + 'ForeArm': f'DEF-forearm.{s}', S + 'Hand': f'DEF-hand.{s}',
                S + 'UpLeg': f'DEF-thigh.{s}', S + 'Leg': f'DEF-shin.{s}', S + 'Foot': f'DEF-foot.{s}', S + 'ToeBase': f'DEF-toe.{s}'})
    UE.update({S + 'Shoulder': f'clavicle_{t}', S + 'Arm': f'upperarm_{t}', S + 'ForeArm': f'lowerarm_{t}', S + 'Hand': f'hand_{t}',
               S + 'UpLeg': f'thigh_{t}', S + 'Leg': f'calf_{t}', S + 'Foot': f'foot_{t}', S + 'ToeBase': f'ball_{t}'})


class Clip:
    """D: (frames, 23, 3, 3) model rotations; hips: (frames, 3) metres on the male skeleton; fps; loop; speed m/s."""

    def __init__(self, D, hips, fps=FPS, loop=False, speed=0.0):
        self.D, self.hips, self.fps, self.loop, self.speed = D, hips, fps, loop, speed

    @property
    def n(self):
        return len(self.D)

    def cut(self, a, b):
        return Clip(self.D[a:b].copy(), self.hips[a:b].copy(), self.fps, False, self.speed)

    def resample(self, fps, n=None):
        n = n or int(round((self.n - 1) / self.fps * fps)) + 1
        t = np.linspace(0, self.n - 1, n)
        i = np.minimum(t.astype(int), self.n - 2)
        f = (t - i)
        q = rig.m2q(self.D)
        a, b = q[i], q[i + 1]
        b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b)
        D = rig.q2m(a + (b - a) * f[:, None, None])
        h = self.hips[i] + (self.hips[i + 1] - self.hips[i]) * f[:, None]
        return Clip(D, h, fps, self.loop, self.speed)

    def seamless(self, blend):
        """Crossfade the tail into the frames before the start so that a cut from a long take loops."""
        n = self.n - blend
        q = rig.m2q(rig.to_local(self.D))
        out = q[:n + 1].copy()
        h = self.hips[:n + 1].copy()
        for k in range(blend + 1):
            w = k / blend
            w = w * w * (3 - 2 * w)
            i = n - blend + k  # fades from the take's own tail to the run-up of its start
            if i < 0:
                continue
            j = k + 0
            src = q[min(n + k, self.n - 1)]
            # the start of the loop blends from the continuation of its end
            a, b = src, q[k]
            b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b)
            m = a + (b - a) * w
            out[j] = m / np.linalg.norm(m, axis=-1, keepdims=True)
            h[j] = self.hips[min(n + k, self.n - 1)] * (1 - w) + self.hips[k] * w
        out[n] = out[0]
        h[n] = h[0]
        return Clip(rig.to_model(rig.q2m(out)), h, self.fps, True, self.speed)

    def close(self, k=4):
        """Remove the small first/last mismatch of an already cyclic clip."""
        q = rig.m2q(rig.to_local(self.D))
        a, b = q[0], q[-1]
        b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b)
        h = self.hips.copy()
        dh = h[0] - h[-1]
        for i in range(k + 1):
            w = (1 - i / k) * 0.5 if k else 0
            f = q[-1 - i]
            f = np.where((f * a).sum(-1, keepdims=True) < 0, -f, f)
            g = f + (a - b) * w
            q[-1 - i] = g / np.linalg.norm(g, axis=-1, keepdims=True)
            g = q[i] + (b - a) * w * (1 if i else 1)
            q[i] = g / np.linalg.norm(g, axis=-1, keepdims=True)
            h[-1 - i] += dh * w
            h[i] -= dh * w
        return Clip(rig.to_model(rig.q2m(q)), h, self.fps, True, self.speed)


def raw(name):
    d = np.load(os.path.join(rig.ANIMS, name + '.npz'))
    return {k: d[k] for k in d.files}


def rocket(name, keep=False):
    """A Rocketbox take; its travel is taken out unless `keep` (then speed is 0 and the hips move)."""
    d = raw(name)
    b = list(d['bones'])
    ix = [b.index(rig.BIP[n]) if rig.BIP[n] in b else -1 for n in rig.NAMES[:NCORE]]
    M = d['M'].astype(float)
    n = len(M)
    D = np.empty((n, NCORE, 3, 3))
    for i, k in enumerate(ix):
        D[:, i] = rig.rot(M[:, k]) @ rig.REST[i].T if k >= 0 else D[:, IDX['Head']]
    root = d['root'] - d['root'][0]
    hips = M[:, ix[0], :3, 3] - (0 if keep else root * [1, 0, 1])
    if name.startswith('f_'):  # hips height of the female rig -> ours
        hips = hips * [1, rig.HIP / rig._bf[0][1], 1]
    dur = (n - 1) / float(d['fps'])
    return Clip(D, hips, float(d['fps']), False, 0.0 if keep else float(np.hypot(*(root[-1] - root[0])[[0, 2]]) / dur))


_corr = {}


def ual(name):
    """Quaternius rig (T-pose bind) -> ours: carry the rotations over after lining the two bind poses up bone by bone."""
    d = raw(name)
    b = list(d['bones'])
    mp = DEF if name.startswith('UAL1') else UE
    has = [mp.get(n) in b for n in rig.NAMES[:NCORE]]
    rest = d['rest']
    if name[:4] not in _corr:
        J = lambda n: rest[b.index(mp[n])][:3, 3]
        Q = np.tile(np.eye(3), (NCORE, 1, 1))
        for S in ('Left', 'Right'):
            chain = [(S + 'Arm', S + 'ForeArm'), (S + 'ForeArm', S + 'Hand')]
            prev = np.eye(3)
            for a, c in chain:
                t = prev @ (rig.BIND_M[IDX[c]] - rig.BIND_M[IDX[a]])
                prev = rig.between(t, J(c) - J(a)) @ prev
                Q[IDX[a]] = prev
            Q[IDX[S + 'Hand']] = prev
            for a, c in ((S + 'UpLeg', S + 'Leg'), (S + 'Leg', S + 'Foot')):
                Q[IDX[a]] = rig.between(rig.BIND_M[IDX[c]] - rig.BIND_M[IDX[a]], J(c) - J(a))
        leg = J('LeftUpLeg')[1] - J('LeftFoot')[1]
        _corr[name[:4]] = (Q, (rig.BIND_M[IDX['LeftUpLeg']][1] - rig.BIND_M[IDX['LeftFoot']][1]) / leg, J('Hips'))
    Q, k, hip = _corr[name[:4]]
    M = d['M'].astype(float)
    n = len(M)
    D = np.empty((n, NCORE, 3, 3))
    for i, bn in enumerate(rig.NAMES[:NCORE]):
        if has[i]:
            j = b.index(mp[bn])
            D[:, i] = rig.rot(M[:, j]) @ rig.rot(rest[j]).T @ Q[i]
        else:
            D[:, i] = D[:, rig.PARENT[i]]
    hips = (M[:, b.index(mp['Hips']), :3, 3] - hip) * k + rig.BIND_M[0]
    return Clip(D, hips, float(d['fps']))


def posed(c, i):
    return rig.fk(c.D[i], c.hips[i], rig.BIND_M[:NCORE])


def foot_speed(c):
    """Median backward speed of the planted foot (what the body must move at for the feet not to slide)."""
    P = np.array([posed(c, i) for i in range(c.n)])
    v = []
    for f in ('LeftToeBase', 'RightToeBase'):
        p = P[:, IDX[f]]
        lo = p[:, 1].min()
        for i in range(1, c.n):
            if p[i, 1] < lo + 0.03 and p[i - 1, 1] < lo + 0.03:
                v.append(-(p[i, 2] - p[i - 1, 2]) * c.fps)
    return float(np.median(v)) if len(v) > 3 else 0.0


def step_phase(c):
    """Phase (0..1) at which the left foot is furthest ahead: gaits are blended in step."""
    z = [(lambda P: P[IDX['LeftToeBase'], 2] - P[IDX['RightToeBase'], 2])(posed(c, i)) for i in range(c.n - 1)]
    f = np.fft.rfft(z)[1]
    return float((-np.angle(f) / (2 * np.pi)) % 1)


def ground(c, off=0.0):
    """Shift a clip so that its lowest foot joint touches the floor like in the bind pose."""
    P = np.array([posed(c, i) for i in range(c.n)])
    lo = P[:, [IDX['LeftToeBase'], IDX['RightToeBase']], 1].min()
    c.hips = c.hips + [0, rig.BIND_M[IDX['LeftToeBase']][1] - lo + off, 0]
    return c


def table():
    import author
    C = {}
    loop = lambda n: ground(rocket(n).close())
    # ---- infected
    for k, n in dict(zWalkA='m_walk_bruised', zWalkB='m_walk_drunk', zWalkC='f_walk_injured', zWalkD='f_walk_bruised', zWalkE='f_walk_drunk', zWalkF='m_walk_slow_01',
                     zRunA='m_run_injured', zRunB='f_run_injured', zRunC='m_run_fast_01', zRunD='m_run_funny_02',
                     walkM='m_walk_neutral', walkF='f_walk_neutral_01', runM='m_run_neutral_01', runF='f_run_neutral_01', sprintM='m_run_fast_01', sprintF='f_run_fast_01').items():
        C[k] = loop(n)
    for k, (n, a, b) in dict(zIdleA=('m_idle_drunk_01', 120, 420), zIdleB=('f_idle_drunk_01', 90, 380), zIdleC=('m_idle_drunk_02', 200, 500), idleM=('m_idle_breathe_01', 0, 83),
                             idleF=('f_idle_breathe_01', 0, 81), zEatBase=('m_crouch_gestic', 40, 250), crouch=('m_crouch_idle', 0, 200)).items():
        c = rocket(n).cut(a, min(b, 10 ** 6))
        C[k] = ground(c.seamless(16) if b - a > 100 else c.close())
    C['wave'] = ground(rocket('m_wave_01'))
    C['cough'] = ground(rocket('m_idle_cough_01'))
    for k, n in dict(roll='UAL1_Roll', jumpStart='UAL1_Jump_Start', jumpLoop='UAL1_Jump_Loop', jumpLand='UAL1_Jump_Land', deathBack='UAL1_Death01', climb='UAL2_ClimbUp_1m', getUp='UAL2_LayToIdle',
                     knockback='UAL2_Hit_Knockback', fix='UAL1_Fixing_Kneeling', zScratch='UAL2_Zombie_Scratch').items():
        C[k] = ual(n).resample(FPS)
    C.update(author.make(C))
    return C


def write(C, name='clips.bin'):
    head = {'bones': rig.NAMES, 'parents': rig.PARENT.tolist(), 'core': NCORE, 'bind': np.round(rig.BIND_M, 5).tolist(), 'clips': {}}
    blob = b''
    for k, c in C.items():
        q = rig.m2q(rig.to_local(c.D))
        for i in range(1, len(q)):  # hemisphere continuity, so the game can lerp
            s = (q[i] * q[i - 1]).sum(-1, keepdims=True) < 0
            q[i] = np.where(s, -q[i], q[i])
        a = np.round(q * 32767).astype('<i2').reshape(len(q), -1)
        h = np.round(np.clip(c.hips / 2, -1, 1) * 32767).astype('<i2')
        head['clips'][k] = dict(o=len(blob) // 2, n=len(q), b=q.shape[1], fps=c.fps, loop=int(c.loop), speed=round(c.speed, 3), phase=round(step_phase(c), 3) if c.speed else 0)
        if getattr(c, 'grip', None):
            head['clips'][k]['grip'] = list(c.grip)
        blob += np.concatenate([a, h], 1).astype('<i2').tobytes()
    js = json.dumps(head, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name), 'wb') as f:
        f.write(struct.pack('<4sI', b'PECL', len(js)) + js + blob)
    print(f'{name} {(len(js) + len(blob)) / 1024:.0f} KB, {len(C)} clips')


if __name__ == '__main__':
    C = table()
    for k, c in C.items():
        fs = foot_speed(c) if c.speed else 0
        d = np.abs(rig.m2q(rig.to_local(c.D))[[0, -1]]).ptp(0).max() if hasattr(np.ndarray, 'ptp') else np.ptp(np.abs(rig.m2q(rig.to_local(c.D))[[0, -1]]), axis=0).max()
        print(f'{k:10s} {c.n:4d} f  {(c.n - 1) / c.fps:5.2f} s  speed {c.speed:.2f}  foot {fs:.2f}  loop gap {d:.3f}  hips y {c.hips[:, 1].min():.2f}..{c.hips[:, 1].max():.2f}')
        if c.speed and fs > 0.2:
            c.speed = 0.5 * (fs + c.speed) if abs(fs - c.speed) < 0.25 * c.speed else c.speed
    write(C)
