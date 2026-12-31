"""Story clips (see clips.py): conversation, phone, drink, collapse, getting up again, kneeling, sitting.

Motion-captured takes and library clips carry the weight; what they lack (hands to the head, a claw on the ground, a pen on
paper) is keyed here on top of them with the same bone turns and two-bone IK as the game (src/render/chars/rig.ts).
"""
import numpy as np

import rig
from rig import IDX, NCORE, PARENT

LIMBS = [('LeftArm', 'LeftForeArm', 'LeftHand'), ('RightArm', 'RightForeArm', 'RightHand'), ('LeftUpLeg', 'LeftLeg', 'LeftFoot'), ('RightUpLeg', 'RightLeg', 'RightFoot')]
LA, RA, LL, RL = range(4)
BIND = rig.BIND_M[:NCORE]


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def frame(a, b):
    a = unit(a)
    b = unit(b - a * (a * b).sum(-1, keepdims=True))
    return np.stack([a, b, np.cross(a, b)], -1)


def smooth(x, a, b):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def keys(t, *k):
    """Eased interpolation through (time, value or vector) keys."""
    ts = [q[0] for q in k]
    v = np.array([np.atleast_1d(q[1]) for q in k], float)
    i = np.clip(np.searchsorted(ts, t, 'right') - 1, 0, len(ts) - 2)
    a, b = np.array(ts)[i], np.array(ts)[i + 1]
    u = np.clip((t - a) / (b - a), 0, 1)
    u = (u * u * (3 - 2 * u))[:, None]
    r = v[i] * (1 - u) + v[i + 1] * u
    return r[:, 0] if r.shape[1] == 1 else r


class Take:
    """All frames of a clip as local rotations; `turn` and `ik` work on every frame at once."""

    def __init__(self, D, hips, fps):
        self.L, self.h, self.fps = rig.to_local(D), np.array(hips, float), fps
        self.n = len(self.L)
        self.t = np.arange(self.n) / fps
        self.fk()

    def fk(self):
        self.D = rig.to_model(self.L)
        self.P = np.empty((self.n, NCORE, 3))
        self.P[:, 0] = self.h
        for i in range(1, NCORE):
            k = PARENT[i]
            self.P[:, i] = self.P[:, k] + self.D[:, k] @ (BIND[i] - BIND[k])

    def turn(self, bone, x=0, y=0, z=0):
        """Radians in the parent's axes, order of rig.ts qeuler (yaw, pitch, roll)."""
        x, y, z = (np.broadcast_to(np.asarray(v, float), (self.n,)) for v in (x, y, z))
        c, s, o, i = np.cos, np.sin, np.zeros(self.n), np.ones(self.n)
        m = lambda *r: np.stack([np.stack(q, -1) for q in r], -2)
        R = m((c(y), o, s(y)), (o, i, o), (-s(y), o, c(y))) @ m((i, o, o), (o, c(x), -s(x)), (o, s(x), c(x))) @ m((c(z), -s(z), o), (s(z), c(z), o), (o, o, i))
        self.L[:, IDX[bone]] = R @ self.L[:, IDX[bone]]

    def mix(self, o, w, bones=None):
        """Blend towards another take (w per frame)."""
        w = np.broadcast_to(np.asarray(w, float), (self.n,))
        a, b = rig.m2q(self.L), rig.m2q(o.L)
        b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b)
        q = rig.q2m(a + (b - a) * w[:, None, None])
        ix = range(NCORE) if bones is None else [IDX[b] for b in bones]
        self.L[:, list(ix)] = q[:, list(ix)]
        if bones is None or 'Hips' in bones:
            self.h += (o.h - self.h) * w[:, None]
        self.fk()

    def ik(self, limb, target, pole, w=1.0, hand=None, hand_w=1.0):
        a, b, c = (IDX[n] for n in LIMBS[limb])
        w = np.broadcast_to(np.asarray(w, float), (self.n,))[:, None]
        T = np.broadcast_to(np.asarray(target, float), (self.n, 3))
        P, D = self.P, self.D
        T = P[:, c] * (1 - w) + T * w
        pole = unit(np.broadcast_to(np.asarray(pole, float), (self.n, 3)))
        pole = unit(P[:, b] - P[:, a]) * (1 - w) + pole * w
        o1, o2 = BIND[b] - BIND[a], BIND[c] - BIND[b]
        lu, lf = np.linalg.norm(o1), np.linalg.norm(o2)
        h0 = np.cross(o1, o2)
        d = T - P[:, a]
        l = np.clip(np.linalg.norm(d, axis=-1, keepdims=True), abs(lu - lf) + 0.02, (lu + lf) * 0.998)
        d = unit(d)
        pole = unit(pole - d * (pole * d).sum(-1, keepdims=True))
        ca = np.clip((lu * lu + l * l - lf * lf) / (2 * lu * l), -1, 1)
        u = d * ca + pole * np.sqrt(1 - ca * ca)
        mid, end = P[:, a] + u * lu, P[:, a] + d * l
        hx = -np.cross(d, pole)
        rel = np.swapaxes(D[:, b], -1, -2) @ D[:, c]
        D[:, a] = frame(u, hx) @ frame(o1, h0).T
        D[:, b] = frame(end - mid, hx) @ frame(o2, h0).T
        D[:, c] = D[:, b] @ rel
        if hand is not None:
            q0, q1 = rig.m2q(D[:, c]), rig.m2q(np.broadcast_to(hand, (self.n, 3, 3)))
            q1 = np.where((q0 * q1).sum(-1, keepdims=True) < 0, -q1, q1)
            D[:, c] = rig.q2m(q0 + (q1 - q0) * w * np.broadcast_to(np.asarray(hand_w, float), (self.n,))[:, None])
        for i in (a, b, c):
            self.L[:, i] = np.swapaxes(D[:, PARENT[i]], -1, -2) @ D[:, i]
        self.fk()

    def out(self, loop=False):
        import clips
        return clips.Clip(rig.to_model(self.L), self.h, self.fps, loop)


def take(c, fps=None):
    c = c.resample(fps) if fps and fps != c.fps else c
    return Take(c.D, c.hips, c.fps)


def warp(c, times, fps):
    """Play clip c at the given source times (seconds, one per output frame)."""
    x = np.clip(np.asarray(times, float) * c.fps, 0, c.n - 1)
    i = np.minimum(x.astype(int), c.n - 2)
    f = (x - i)[:, None]
    q = rig.m2q(rig.to_local(c.D))
    a, b = q[i], q[i + 1]
    b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b)
    return Take(rig.to_model(rig.q2m(a + (b - a) * f[..., None])), c.hips[i] * (1 - f) + c.hips[i + 1] * f, fps)


def noise(t, seed, rate=1.0):
    """Smooth wander in -1..1 that does not repeat."""
    r = np.random.default_rng(seed)
    p = r.uniform(0, 6.28, 4)
    return (np.sin(t * rate * 1.0 + p[0]) + 0.6 * np.sin(t * rate * 1.73 + p[1]) + 0.4 * np.sin(t * rate * 2.9 + p[2]) + 0.25 * np.sin(t * rate * 5.1 + p[3])) / 2.25


def periodic(t, dur, seed, n=3):
    """The same, but it closes after `dur` seconds."""
    r = np.random.default_rng(seed)
    return sum(np.sin(2 * np.pi * (k + 1) * t / dur + r.uniform(0, 6.28)) / (k + 1) ** 0.7 for k in range(n)) / 1.9


def talking(clips, name, a, b, fps=15):
    return clips.ground(clips.rocket(name).cut(a, b + 16).seamless(16)).resample(fps)


def phone(clips):
    c = clips.ground(clips.rocket('m_cell_phone_textmessage').cut(417, 711 + 16).seamless(16)).resample(15)
    k = take(c)
    k.turn('Neck', 0.16)
    k.turn('Head', 0.2, 0.05)
    k.fk()
    d = c.n / 15
    # both eyes and one thumb on the screen; the free hand hangs
    k.ik(RA, k.P[:, IDX['RightHand']] * [0.55, 1, 1] + np.stack([0.004 * periodic(k.t, d, 3, 6), 0.02 + 0.004 * periodic(k.t, d, 4, 7), 0 * k.t + 0.05], -1), (-0.6, -1, -0.2), 1)
    return close(k)


def close(k):
    """A take whose last frame repeats its first."""
    k.L[-1], k.h[-1] = k.L[0], k.h[0]
    return k.out(True)


def drink(clips):
    """Can held at the chest, lifted, a long swallow, down again (9 s, repeats)."""
    c = clips.rocket('m_drink_drinking').cut(60, 345)  # 2.0 s .. 11.5 s
    c = clips.ground(c.seamless(20)).resample(15)
    k = take(c)
    up = smooth(k.P[:, IDX['RightHand'], 1], 1.42, 1.54)
    k.turn('Neck', -0.10 * up)
    k.turn('Head', -0.24 * up)
    k.fk()
    return close(k)


def collapse(clips):
    """Standing; pain; both hands to the skull, doubled over, reeling; the knees go; on the back, two spasms, still. 6.4 s."""
    fps, n = 30, 193
    t = np.arange(n) / fps
    idle = clips.ground(clips.rocket('m_idle_drunk_01').cut(120, 120 + n))
    k = Take(idle.D, idle.hips, fps)
    fall0 = 2.7
    fall = warp(clips.ual('UAL1_Death01'), np.clip(t - fall0, 0, None) * 1.0 + 0.10, fps)
    # it lands with the legs kicked out: the pose the getting-up clip starts from
    lay = warp(clips.ual('UAL2_LayToIdle'), 0 * t, fps)
    slide = smooth(t, fall0 + 0.62, fall0 + 1.15)
    fall.h[:, 2] += 0.30 * slide
    fall.fk()
    s = smooth(t, 0.35, 1.0) * (1 - smooth(t, fall0 + 0.5, fall0 + 0.95))  # the pain
    sh = s * np.sin(t * 41) * 0.018
    k.turn('Spine', 0.30 * s + sh, 0.18 * noise(t, 1, 2.2) * s, 0.10 * noise(t, 2, 2.6) * s)
    k.turn('Spine1', 0.32 * s, 0.10 * noise(t, 3, 2.4) * s)
    k.turn('Spine2', 0.26 * s + sh)
    k.turn('Neck', 0.22 * s)
    k.turn('Head', 0.18 * s, 0.32 * noise(t, 4, 3.4) * s, 0.25 * noise(t, 5, 3.1) * s)
    k.h[:, 1] -= 0.10 * s
    feet = [idle.hips * 0 + p for p in (Take(idle.D, idle.hips, fps).P[:, IDX['LeftFoot']], Take(idle.D, idle.hips, fps).P[:, IDX['RightFoot']])]
    k.fk()
    # two unsteady steps to where the fall starts from
    f0 = fall.P[0]
    st = lambda a, p0, p1: p0 + (p1 - p0) * smooth(t, a, a + 0.34)[:, None] + np.array([0, 0.09, 0]) * (np.sin(np.pi * np.clip((t - a) / 0.34, 0, 1)))[:, None]
    lf = st(1.15, feet[0][0], f0[IDX['LeftFoot']])
    rf = st(1.75, feet[1][0], f0[IDX['RightFoot']])
    k.ik(LL, lf, (0.25, 0.1, 1))
    k.ik(RL, rf, (-0.25, 0.1, 1))
    k.mix(fall, smooth(t, fall0 - 0.45, fall0 + 0.1))
    k.turn('Head', 0.10 * s, 0.2 * noise(t, 6, 5) * s)
    k.fk()
    # hands clamped to the sides of the head; they let go on the way down
    g = smooth(t, 0.55, 1.05) * (1 - smooth(t, fall0 + 0.42, fall0 + 0.8))
    H = k.D[:, IDX['Head']]
    for limb, sx in ((LA, 1), (RA, -1)):
        at = k.P[:, IDX['Head']] + np.einsum('nij,j->ni', H, np.array([sx * 0.15, 0.10, 0.02]))
        pole = np.einsum('nij,j->ni', H, np.array([sx * 1.0, -0.45, 0.55]))
        inward = np.einsum('nij,jk->nik', H, hand_pose(sx))
        k.ik(limb, at, pole, g, inward)
    # the last of it: spasms that arch the back
    T = fall0 + 1.45
    sp = np.exp(-((t - T) / 0.13) ** 2) + 0.7 * np.exp(-((t - T - 0.75) / 0.11) ** 2) + 0.3 * np.exp(-((t - T - 1.35) / 0.09) ** 2)
    k.mix(lay, smooth(t, fall0 + 1.05, fall0 + 2.9))
    j = np.sin(t * 55) * sp
    k.turn('Spine1', -0.16 * sp + 0.02 * j)
    k.turn('Spine2', -0.12 * sp)
    k.turn('Head', -0.2 * sp, 0.10 * j)
    k.turn('LeftArm', 0, 0, 0.10 * sp)
    k.turn('RightForeArm', -0.35 * sp)
    k.turn('RightLeg', 0.16 * sp)
    k.turn('RightUpLeg', -0.10 * sp)
    k.fk()
    e = smooth(t, 6.0, 6.4)
    k.mix(lay, e)
    return k.out()


def hand_pose(sx):
    """Hand flat against the side of the head, fingers up and back (in the head's axes)."""
    s = 'Left' if sx > 0 else 'Right'
    along = unit(BIND[IDX[s + 'Hand']] - BIND[IDX[s + 'ForeArm']])  # bind direction of the hand
    palm = unit(np.array([-0.6 * sx, -0.55, -0.55]))
    A = frame(along, palm)
    B = frame(np.array([-0.18 * sx, 0.92, -0.25]), np.array([-1.0 * sx, 0, 0]))
    return B @ A.T


def rise(clips):
    """From the floor to its feet, wrongly: the chest is pulled up first, the head hangs behind and snaps upright last. 5 s."""
    fps, n = 30, 151
    t = np.arange(n) / fps
    # stalls and lurches instead of one smooth effort
    src = keys(t, (0, 0), (0.55, 0.0), (0.8, 0.10), (1.15, 0.12), (1.45, 0.36), (2.05, 0.42), (2.35, 0.74), (2.95, 0.82), (3.45, 1.2), (3.6, 1.24), (4.0, 1.5), (5.0, 1.5))
    k = warp(clips.ual('UAL2_LayToIdle'), src, fps)
    stand = clips.ground(clips.rocket('m_idle_drunk_01').cut(120, 120 + n))
    stand = Take(stand.D, stand.hips, fps)
    foot = [k.P[:, IDX['LeftFoot']].copy(), k.P[:, IDX['RightFoot']].copy()]
    u = smooth(t, 3.5, 4.5)
    k.mix(stand, 0.85 * u)
    k.ik(LL, foot[0], (0.25, 0.1, 1), u)
    k.ik(RL, foot[1], (-0.35, 0.1, 1), u)
    tw = np.exp(-((t - 0.45) / 0.10) ** 2) + 0.8 * np.exp(-((t - 0.95) / 0.08) ** 2) + np.exp(-((t - 1.75) / 0.09) ** 2) + 0.8 * np.exp(-((t - 2.7) / 0.09) ** 2) + 0.7 * np.exp(-((t - 3.75) / 0.08) ** 2)
    sg = np.sin(t * 7.3)
    up = smooth(t, 1.0, 1.7) * (1 - smooth(t, 4.18, 4.34))  # the head left hanging until the end
    k.turn('Spine1', -0.14 * tw, 0.10 * tw * sg)
    k.turn('Spine2', -0.10 * tw, 0, 0.12 * tw * sg)
    k.turn('Neck', -0.42 * up + 0.12 * tw, 0.10 * up, 0.22 * up)
    k.turn('Head', -0.40 * up, 0.25 * up + 0.35 * tw * sg, 0.30 * up)
    end = smooth(t, 4.2, 4.36)  # snaps up, a little to one side, and looks
    over = np.exp(-((t - 4.42) / 0.07) ** 2)
    k.turn('Neck', 0.10 * end + 0.18 * over)
    k.turn('Head', -0.06 * end + 0.10 * over, 0.16 * end, -0.20 * end)
    for s, sx in (('Left', 1), ('Right', -1)):
        k.turn(s + 'Shoulder', 0, 0, sx * 0.10 * tw)
        k.turn(s + 'ForeArm', -0.30 * tw * (0.5 + 0.5 * sx * sg))
    k.turn('Spine', 0.16 * end)
    k.turn('Spine1', 0.10 * end, 0.1 * end)
    k.fk()
    return k.out()


def kneel(clips):
    """A heavy man beaten down on one knee: forearm across the raised knee, the other hand on the ground, breathing. Loops, 4 s."""
    fps, n, dur = 20, 81, 4.0
    t = np.arange(n) / fps
    k = warp(clips.ual('UAL1_Fixing_Kneeling'), 0 * t + 1.0, fps)
    br = 0.5 - 0.5 * np.cos(2 * np.pi * t / 2.0)  # a breath every two seconds, in faster than out
    br = br ** 1.4
    sw = np.sin(2 * np.pi * t / dur)
    foot = [k.P[:, IDX['LeftFoot']].copy(), k.P[:, IDX['RightFoot']].copy()]
    k.h[:, 1] += 0.012 * br
    k.h[:, 0] += 0.008 * sw
    k.turn('Hips', -0.05, 0.05)
    k.turn('Spine', -0.02 - 0.05 * br, 0, 0.02 * sw)
    k.turn('Spine1', 0.02 - 0.07 * br)
    k.turn('Spine2', 0.05 - 0.06 * br, -0.10, 0.03 * sw)
    k.turn('Neck', 0.18 + 0.10 * br)
    k.turn('Head', 0.12 + 0.08 * br, 0.05 * sw, 0.06)
    for s, sx in (('Left', 1), ('Right', -1)):
        k.turn(s + 'Shoulder', 0, 0, sx * 0.10 * br)
    k.fk()
    k.ik(LL, foot[0] + [0.02, 0, 0.06], (0.25, 0.4, 1))
    k.ik(RL, foot[1], (-0.12, -0.5, 1))
    knee = k.P[:, IDX['LeftLeg']]
    k.ik(LA, knee + [-0.10, 0.07, 0.10], (1, 0.1, -0.1))
    k.ik(RA, k.P[:, IDX['RightArm']] * [0, 0, 0] + [-0.30, 0.10, 0.44], (-1, 0.1, -0.35))
    return close(k)


def sit_chair(clips):
    """On a chair at a desk (top 0.77 m), writing: lines across the page, a pause to read it over, a look up. Loops, 12 s."""
    fps, n, dur = 15, 181, 12.0
    t = np.arange(n) / fps
    c = clips.rocket('m_sit_table_idle_neutral_01').cut(280, 280 + 376).seamless(16)
    c = c.resample(fps, n)
    k = Take(c.D, c.hips, fps)
    k.h[:, 1] += 0.485 - k.h[:, 1].mean()  # the seat the scenes use
    k.h[:, 2] -= 0.06
    look = smooth(t, 7.2, 7.8) * (1 - smooth(t, 9.4, 10.0))  # thinks
    w = 1 - look
    k.turn('Spine', 0.05 * w)
    k.turn('Spine1', 0.05 * w, -0.03)
    k.turn('Spine2', 0.05 * w)
    k.turn('Neck', 0.24 * w - 0.05 * look, 0.05 * w + 0.16 * look)
    k.turn('Head', 0.26 * w - 0.08 * look, 0.04 * w + 0.22 * look, 0.05 * look)
    k.fk()
    k.ik(LL, (0.13, 0.102, 0.37), (0.18, 0.5, 1))
    k.ik(RL, (-0.15, 0.102, 0.33), (-0.2, 0.5, 1))
    # the pen: four lines, lifted between them
    line, x, z, lift = 1.75, np.zeros(n), np.zeros(n), np.zeros(n)
    for i, q in enumerate(t):
        q = q % dur
        if q < 7.0:
            u = (q / line) % 1
            r = int(q / line)
            x[i] = -0.22 + 0.17 * min(u / 0.86, 1) if u < 0.86 else -0.05 - 0.17 * smooth(u, 0.86, 1)
            lift[i] = 0.016 * np.sin(np.pi * np.clip((u - 0.86) / 0.14, 0, 1))
            z[i] = 0.415 - 0.012 * (r + float(smooth(u, 0.86, 1)))
        else:
            a = float(smooth(q, 10.6, 11.8))
            x[i], z[i], lift[i] = -0.22, 0.367 + 0.048 * a, 0.02 * np.sin(np.pi * a)
    busy = (1 - look) * (lift < 0.003)
    k.ik(RA, np.stack([x + 0.006 * np.sin(t * 2 * np.pi * 4.25) * busy, 0.838 + lift + 0.004 * np.sin(t * 2 * np.pi * 5.5) * busy, z + 0.007 * np.sin(t * 2 * np.pi * 5.0 + 1) * busy], -1), (-0.95, -0.45, -0.35))
    k.ik(LA, np.stack([0.20 + 0.01 * periodic(t, dur, 8), 0 * t + 0.832, 0.36 + 0.012 * periodic(t, dur, 9)], -1), (0.95, -0.45, -0.35))
    return close(k)


def sit_down(clips):
    """A big tired man lets himself down on a step (seat 0.40 m, behind his feet), forearms on his knees, head low. 9 s, holds."""
    fps, n = 20, 181
    t = np.arange(n) / fps
    c = clips.rocket('m_sit_down_chair_01', keep=True)
    src = keys(t, (0, 0), (0.35, 0.05), (1.5, 0.62), (2.35, 1.02), (2.75, 1.36), (3.6, 1.75), (4.6, 2.9), (9, 2.9))
    k = warp(c, src, fps)
    foot = [k.P[:, IDX['LeftFoot']].copy(), k.P[:, IDX['RightFoot']].copy()]
    low = smooth(t, 1.6, 2.75)
    k.h[:, 1] -= 0.075 * low  # a step is lower than a chair
    drop = np.exp(-((t - 2.85) / 0.10) ** 2)
    k.h[:, 1] -= 0.012 * drop
    s = smooth(t, 3.0, 4.6)  # everything goes out of him
    br = (0.5 - 0.5 * np.cos(2 * np.pi * np.clip(t - 4.2, 0, None) / 2.4)) ** 1.3
    sigh = np.exp(-((t - 3.9) / 0.4) ** 2)
    k.turn('Hips', 0.14 * s)
    k.turn('Spine', 0.34 * s - 0.03 * br * s)
    k.turn('Spine1', 0.32 * s - 0.05 * br * s - 0.08 * sigh)
    k.turn('Spine2', 0.24 * s - 0.04 * br * s, 0.04 * s)
    k.turn('Neck', 0.02 * s)
    k.turn('Head', 0.12 * s + 0.03 * br * s - 0.12 * sigh, 0.10 * s * noise(t, 12, 0.6), 0.05 * s)
    for sd, sx in (('Left', 1), ('Right', -1)):
        k.turn(sd + 'Shoulder', 0, 0, sx * (0.07 * br * s + 0.10 * sigh - 0.05 * s))
    k.fk()
    k.ik(LL, foot[0] + np.outer(s, [0.05, 0, 0]), (0.45, 0.4, 1))
    k.ik(RL, foot[1] + np.outer(s, [-0.05, 0, 0.03]), (-0.45, 0.4, 1))
    # a hand on each knee to take the weight, then the forearms rest there and the hands hang between
    kl, kr = k.P[:, IDX['LeftLeg']], k.P[:, IDX['RightLeg']]
    push = smooth(t, 1.0, 1.7)
    k.ik(LA, kl + np.array([0.0, 0.07, -0.05]) + np.outer(s, [-0.12, 0.0, 0.14]), (1, -0.35, -0.6), push)
    k.ik(RA, kr + np.array([0.0, 0.07, -0.05]) + np.outer(s, [0.11, 0.02, 0.10]), (-1, -0.35, -0.6), push)
    return k.out()


def make(C):
    import clips
    R = dict(talkM=talking(clips, 'm_gestic_talk_excited_01', 105, 375), talkF=talking(clips, 'f_gestic_talk_neutral_03', 45, 363),
                listen=talking(clips, 'f_gestic_listen_neutral_02', 303, 633), phone=phone(clips), drink=drink(clips), collapse=collapse(clips), rise=rise(clips),
                kneel=kneel(clips), sitChair=sit_chair(clips), sitDown=sit_down(clips))
    for n, g in dict(phone=(0.35, 0.62), drink=(0.3, 0.8), collapse=(0.45, 0.45), rise=(0.55, 0.4), kneel=(0.45, 0.6), sitChair=(0.2, 0.95), sitDown=(0.4, 0.4)).items():
        R[n].grip = g
    return R
