"""Sculpting of the special infected (numpy, on the baked geometry, bind pose).

`bones` changes proportions (joints move along, so every clip still fits), `swell` and `lumps` push the surface, the rest
adds pieces. Marks shared with the painter (paint.py) are given on the undeformed body, whose positions `geo['src']` keeps.
"""
import numpy as np

import accessory
import hair
import rig

I = rig.IDX
CHILD = {'Hips': 'Spine', 'Spine': 'Spine1', 'Spine1': 'Spine2', 'Spine2': 'Neck', 'Neck': 'Head'}
for S in ('Left', 'Right'):
    CHILD.update({S + 'Shoulder': S + 'Arm', S + 'Arm': S + 'ForeArm', S + 'ForeArm': S + 'Hand', S + 'UpLeg': S + 'Leg', S + 'Leg': S + 'Foot', S + 'Foot': S + 'ToeBase'})


def bump(d, r):
    x = np.clip(1 - np.asarray(d) / r, 0, 1)
    return x * x * (3 - 2 * x)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def surface_normals(P, T):
    """Smooth normals of the closed surface (seams welded by position)."""
    _, w = np.unique(np.round(P * 20000).astype(np.int64), axis=0, return_inverse=True)
    w = w.ravel()
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    N = np.zeros((w.max() + 1, 3))
    for c in range(3):
        np.add.at(N, w[T[:, c]], fn)
    N = N[w]
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-20)


def move(geo, P):
    """New positions; the authored normals turn with the surface."""
    a, b = surface_normals(geo['pos'], geo['tris']), surface_normals(P, geo['tris'])
    ax = np.cross(a, b)
    c = (a * b).sum(1, keepdims=True)
    n = geo['nrm']
    geo['nrm'] = n * c + np.cross(ax, n) + ax * (ax * n).sum(1, keepdims=True) / np.maximum(1 + c, 1e-3)
    geo['nrm'] /= np.linalg.norm(geo['nrm'], axis=1, keepdims=True) + 1e-20
    geo['pos'] = P
    return geo


def stretch(d, along, across):
    """Scale matrix: `along` the direction d, `across` it."""
    d = np.asarray(d, float) / np.linalg.norm(d)
    return np.eye(3) * across + np.outer(d, d) * (along - across)


def bones(geo, W, S):
    """S: {bone: (along, across) | 3x3}. Every bone's flesh is scaled about its joint and the joints below move along."""
    J = np.asarray(geo['bind'], float)
    n = len(J)
    M = np.tile(np.eye(3), (n, 1, 1))
    for b, s in S.items():
        i = I[b]
        M[i] = s if isinstance(s, np.ndarray) else np.eye(3) * s[0] if len(s) == 1 else stretch(J[I[CHILD[b]]] - J[i], *s)
    K = J.copy()
    for i in range(1, n):
        p = rig.PARENT[i]
        K[i] = K[p] + M[p] @ (J[i] - J[p])
    P = np.zeros_like(geo['pos'])
    for b in range(n):
        P += W[:, b:b + 1] * ((geo['pos'] - J[b]) @ M[b].T + K[b])
    move(geo, P)
    # back onto the floor
    dy = P[:, 1].min()
    geo['pos'][:, 1] -= dy
    K[:, 1] -= dy
    geo['bind'] = K
    return geo


def snap(pts, q):
    return pts[np.argmin(((pts - np.asarray(q)) ** 2).sum(1))]


def sores(kind, J, pts):
    """[(centre on the undeformed body, radius, height)] of the glowing swellings."""
    a = lambda n, *d: np.array(J[n], float) + (d or 0)
    rng = np.random.default_rng(len(kind) * 7)
    out = []
    if kind == 'bloater':
        for ang, y, r in ((12, -0.02, 0.040), (-34, 0.08, 0.034), (48, 0.10, 0.030), (-8, -0.12, 0.030), (-62, -0.03, 0.036), (75, -0.06, 0.032), (-24, -0.20, 0.026), (150, 0.12, 0.040), (-160, 0.02, 0.034), (28, 0.20, 0.028), (-20, 0.24, 0.032), (110, 0.16, 0.030)):
            t = np.radians(ang)
            out.append((snap(pts, a('Spine1', 0.15 * np.sin(t), y, 0.13 * np.cos(t))), r, 0.030))
        out.append((snap(pts, a('Neck', 0.05, 0.03, 0.02)), 0.026, 0.02))
        out.append((snap(pts, a('L UpperArm', 0.06, 0.02, 0.05)), 0.030, 0.022))
        out.append((snap(pts, a('R Forearm', -0.02, 0.02, 0.05)), 0.026, 0.02))
    if kind == 'spitter':
        for dx, dy, r in ((0.03, 0.035, 0.022), (-0.034, 0.02, 0.026), (0.0, -0.005, 0.020), (0.055, 0.0, 0.018), (-0.06, 0.05, 0.018), (0.012, 0.062, 0.016)):
            out.append((snap(pts, a('Neck', dx, dy, 0.09)), r, 0.012))
    if kind == 'proctor':
        for t, dx, r in ((0.15, 0.02, 0.026), (0.35, -0.03, 0.022), (0.55, 0.03, 0.026), (0.72, -0.02, 0.022), (0.9, 0.02, 0.020)):
            p = a('R Forearm') * (1 - t) + a('R Hand') * t
            out.append((snap(pts, p + [dx, 0.02, 0.045]), r, 0.010))
    del rng
    return out


def sore_dist(kind, pts, c):
    """Distance to a sore; what the belly stretches sideways is measured short here, so that they end up round."""
    k = np.array([1.9, 1.15, 1.9]) if kind == 'bloater' else 1.0
    return np.linalg.norm((pts - c) * k, axis=1)


def swell_sores(geo, kind, J):
    P = geo['pos'].copy()
    n = surface_normals(P, geo['tris'])
    for c, r, h in sores(kind, J, geo['src']):
        P += n * (bump(sore_dist(kind, geo['src'], c), r * 1.25) ** 0.7 * h)[:, None]
    return move(geo, P)


def lumps(geo, w, amp, freq, seed, noise):
    n = surface_normals(geo['pos'], geo['tris'])
    k = noise(geo['src'], freq, seed=seed) * 1.6 - 0.5
    return move(geo, geo['pos'] + n * (w * amp * k)[:, None])


def claws(geo, info, side, k, thin, spread=0.0):
    """Fingers of a hand drawn out into claws: k times as long, thinning to a point."""
    J, W, names = info['J'], info['rawW'], info['names']
    s = side[0]
    P = geo['pos'].copy()
    H = np.asarray(geo['bind'])[I[side + 'Hand']]
    src = geo['src']
    mid = J[f'{s} Finger2'] - J[f'{s} Hand']
    for f in range(5):
        ids = [i for i, n in enumerate(names) if n.startswith(f'Bip01 {s} Finger{f}')]
        w = W[:, ids].sum(1)
        q = w > 0.3
        base, tip = J[f'{s} Finger{f}'], J[f'{s} Finger{f}2'] if f'{s} Finger{f}2' in J else J[f'{s} Finger{f}1']
        d = tip - base
        L = np.linalg.norm(d) * 1.35
        d = d / np.linalg.norm(d)
        t = np.clip((src[q] - base) @ d / L, 0, 1.1)
        # the deformed finger's own axis, from its vertices
        P0 = P[q]
        lo, hi = P0[t < 0.25].mean(0), P0[t > 0.8].mean(0)
        ax = (hi - lo) / np.linalg.norm(hi - lo)
        c = lo + np.outer((P0 - lo) @ ax, ax)
        out = c + (P0 - c) * (1 - (1 - thin) * t[:, None])
        grow = np.linalg.norm(hi - lo) * (k - 1)
        out += ax * (grow * t ** 1.2 * w[q])[:, None]
        # hooked
        out += np.array([0, -1, 0]) * (0.035 * k * t ** 2.5)[:, None]
        P[q] = out
    del H, mid, spread
    return move(geo, P)


def join(geo, parts, joints_of=None):
    """Append pieces dict(V, N, uv, T, reg, bone | near)."""
    for q in parts:
        n0, n = len(geo['pos']), len(q['V'])
        if 'bone' in q:
            jt, wt = np.zeros((n, 4), geo['joints'].dtype), np.zeros((n, 4), np.float32)
            for i, (b, w) in enumerate(q['bone'].items()):
                jt[:, i], wt[:, i] = I[b], w
        else:
            m = np.nonzero(q['near'])[0]
            i = m[np.argmin(((q['V'][:, None] - geo['pos'][m][None]) ** 2).sum(-1), 1)]
            jt, wt = geo['joints'][i], geo['weights'][i]
        for k, v in (('pos', q['V']), ('nrm', q['N']), ('uv', q['uv']), ('joints', jt), ('weights', wt), ('reg', np.full(n, q['reg'], np.uint8)),
                     ('grp', np.zeros((n, geo['grp'].shape[1]))), ('src', q['V']), ('tris', q['T'] + n0)):
            geo[k] = np.r_[geo[k], v]
    return geo


def sheet(fn, nu, nv, rect, reg, two=0.0015):
    """A two-sided sheet from fn(u, v) -> point, u, v in 0..1."""
    V = np.array([[fn(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)])
    du, dv = np.gradient(V, axis=1), np.gradient(V, axis=0)
    N = np.cross(dv, du)
    N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-12
    q = lambda i, j: j * (nu + 1) + i
    T = np.array([t for j in range(nv) for i in range(nu) for t in ((q(i, j), q(i, j + 1), q(i + 1, j)), (q(i + 1, j), q(i, j + 1), q(i + 1, j + 1)))])
    V, N = V.reshape(-1, 3), N.reshape(-1, 3)
    fnm = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if (fnm * N[T[:, 0]]).sum() < 0:
        T = T[:, ::-1]
    u = np.array([[i / nu, j / nv] for j in range(nv + 1) for i in range(nu + 1)])
    U = accessory.uv(rect, u[:, 0], u[:, 1])
    m = len(V)
    return dict(V=np.r_[V + N * two / 2, V - N * two / 2], N=np.r_[N, -N], uv=np.r_[U, U], T=np.r_[T, T[:, ::-1] + m], reg=reg)


# ------------------------------------------------------------------------------------------------ the seven
def proctor(geo, x):
    """The invigilator: two metres and more, narrow and drawn out, one arm grown into something else, exam papers on him."""
    J, noise = x['J'], x['noise3']
    g = geo['grp']
    bones(geo, x['W'], {
        'Spine': (1.04, 0.92), 'Spine1': (1.06, 0.90), 'Spine2': (1.06, 0.95), 'Neck': (1.45, 0.80), 'Head': (0.95, 0.95),
        'LeftArm': (1.16, 0.84), 'LeftForeArm': (1.2, 0.82), 'LeftHand': (1.12,),
        'RightShoulder': (1.10, 1.25), 'RightArm': (1.22, 1.25), 'RightForeArm': (1.38, 1.55), 'RightHand': (1.5,),
        'LeftUpLeg': (1.1, 0.86), 'RightUpLeg': (1.1, 0.86), 'LeftLeg': (1.12, 0.86), 'RightLeg': (1.12, 0.86)})
    arm = x['side'](geo, 'Right') * np.clip(g[:, x['P'].index('forearm')] + g[:, x['P'].index('hand')] + 0.5 * g[:, x['P'].index('arm')], 0, 1)
    lumps(geo, arm, 0.022, 26, 4, noise)
    claws(geo, x, 'Right', 2.6, 0.35)
    claws(geo, x, 'Left', 1.35, 0.7)
    swell_sores(geo, 'proctor', J)
    # ---- answer sheets: a bundle in the left hand, some pinned to the coat
    B = np.asarray(geo['bind'])
    sc = 1.14
    h, e = B[I['LeftHand']], B[I['LeftForeArm']]
    d = (h - e) / np.linalg.norm(h - e)
    out = np.array([0.25, 0, 0.97])
    out -= d * (out @ d)
    out /= np.linalg.norm(out)
    n = np.cross(d, out)
    rng = np.random.default_rng(5)
    parts = []
    for k in range(7):
        r = rng.normal(0, 0.10) + (k - 3) * 0.05
        a, b = np.cos(r) * out + np.sin(r) * d, -np.sin(r) * out + np.cos(r) * d
        o = h + d * (0.085 + 0.01 * rng.normal()) + out * (0.02 + 0.012 * rng.normal()) - n * (0.018 + 0.0035 * (k - 3))
        bend, tw = rng.uniform(0.02, 0.05), rng.normal(0, 0.03)
        fn = lambda u, v, o=o, a=a, b=b, bend=bend, tw=tw: o + a * ((v - 0.18) * 0.30 * sc) + b * ((u - 0.5) * 0.21 * sc) - n * (bend * v * v + tw * (u - 0.5) * v)
        parts.append(dict(sheet(fn, 2, 4, accessory.PACK, 6), bone={'LeftHand': 1}))
    S = accessory.Surface(geo, x['P'], np.zeros(len(geo['pos']), bool))
    near = np.isin(geo['reg'], [0, 1]) & (g[:, x['P'].index('arm')] < 0.3) & (g[:, x['P'].index('forearm')] < 0.1)
    y0, y1 = B[I['Hips']][1], B[I['Spine2']][1]
    for ang, y, roll in ((52, y0 - 0.02, 0.14), (166, y1 - 0.14, -0.10), (-40, y0 - 0.20, -0.16), (-172, y0 - 0.10, 0.24)):
        pts = {}
        def fn(u, v, ang=ang, y=y, roll=roll):
            su, sv = (u - 0.5) * 0.21 * sc, (0.5 - v) * 0.29 * sc
            su, sv = su * np.cos(roll) - sv * np.sin(roll), su * np.sin(roll) + sv * np.cos(roll)
            t = np.radians(ang) + su / 0.19
            p, nn = S.hit([0, y + sv, B[I['Spine']][2]], [np.sin(t), 0, np.cos(t)])
            if p is None:
                p, nn = np.array([0.17 * np.sin(t), y + sv, B[I['Spine']][2] + 0.17 * np.cos(t)]), np.array([np.sin(t), 0, np.cos(t)])
            return p + np.array([np.sin(t), 0, np.cos(t)]) * (0.006 + 0.045 * max(0, v - 0.45) ** 2 * (1 + u))
        del pts
        parts.append(dict(sheet(fn, 3, 4, accessory.PACK, 6), near=near))
    return join(geo, parts)


def brute(geo, x):
    """Sports student grown into a wall of flesh: right arm like a battering ram, head sunk between the shoulders."""
    g, P, noise = geo['grp'], x['P'], x['noise3']
    xz = lambda a, b, c: np.diag([a, b, c]).astype(float)
    bones(geo, x['W'], {
        'Hips': xz(1.32, 1.0, 1.25), 'Spine': xz(1.38, 1.0, 1.42), 'Spine1': xz(1.55, 1.05, 1.55), 'Spine2': xz(1.72, 1.12, 1.62), 'Neck': xz(1.75, 0.45, 1.6), 'Head': (0.98,),
        'LeftShoulder': (1.05, 1.5), 'LeftArm': (1.05, 1.75), 'LeftForeArm': (1.08, 1.7), 'LeftHand': (1.4,),
        'RightShoulder': (1.25, 1.9), 'RightArm': (1.22, 2.35), 'RightForeArm': (1.28, 2.5), 'RightHand': (2.05,),
        'LeftUpLeg': (0.94, 1.45), 'RightUpLeg': (0.94, 1.45), 'LeftLeg': (0.92, 1.45), 'RightLeg': (0.92, 1.45), 'LeftFoot': (1.25,), 'RightFoot': (1.25,)})
    B = np.asarray(geo['bind'])
    # the hump over the right shoulder
    q = geo['pos'].copy()
    c = B[I['Spine2']] + [-0.16, 0.16, -0.10]
    d = q - c
    w = bump(np.linalg.norm(d * [0.8, 1, 1], axis=1), 0.36) * np.clip(1 - g[:, P.index('head')] * 2, 0, 1)
    q += np.array([-0.25, 0.72, -0.65]) * (w * 0.17)[:, None]
    move(geo, q)
    arm = x['side'](geo, 'Right') * np.clip(g[:, P.index('forearm')] + g[:, P.index('arm')] + g[:, P.index('hand')] * 0.6, 0, 1)
    body = np.clip(g[:, P.index('torso')], 0, 1)
    lumps(geo, np.clip(arm + 0.5 * w, 0, 1), 0.055, 15, 3, noise)
    lumps(geo, np.clip(body * 0.6 + 0.4 * x['side'](geo, 'Left') * g[:, P.index('arm')], 0, 1), 0.03, 13, 8, noise)
    claws(geo, x, 'Right', 1.35, 0.6)
    return geo


def bloater(geo, x):
    """Swollen until the shirt gave way."""
    g, P, noise, J = geo['grp'], x['P'], x['noise3'], x['J']
    xz = lambda a, b, c: np.diag([a, b, c]).astype(float)
    bones(geo, x['W'], {
        'Hips': xz(1.5, 1.0, 1.35), 'Spine': xz(1.25, 1.0, 1.2), 'Spine1': xz(1.2, 1.0, 1.2), 'Spine2': xz(1.25, 1.0, 1.25), 'Neck': xz(1.8, 0.7, 1.7), 'Head': xz(1.12, 1.0, 1.08),
        'LeftShoulder': (1.35, 1.35), 'RightShoulder': (1.35, 1.35), 'LeftArm': (0.97, 1.6), 'RightArm': (0.97, 1.6), 'LeftForeArm': (0.95, 1.5), 'RightForeArm': (0.95, 1.5), 'LeftHand': (1.22,), 'RightHand': (1.22,),
        'LeftUpLeg': (0.92, 1.45), 'RightUpLeg': (0.92, 1.45), 'LeftLeg': (0.9, 1.45), 'RightLeg': (0.9, 1.45), 'LeftFoot': (1.2,), 'RightFoot': (1.2,)})
    B = np.asarray(geo['bind'])
    q = geo['pos'].copy()
    c = (B[I['Spine']] + B[I['Spine1']]) / 2
    body = np.clip(g[:, P.index('torso')] + g[:, P.index('upleg')] * smooth(-0.30, -0.02, q[:, 1] - c[1]) - g[:, P.index('arm')], 0, 1)
    d = q - [0, 0, c[2]]
    r = np.hypot(d[:, 0], d[:, 2]) + 1e-6
    fr = d[:, 2] / r
    y = q[:, 1] - c[1]
    prof = np.where(y > 0, bump(y, 0.46), bump(-y, 0.36))
    k = body * prof * (0.60 + 0.40 * fr)
    q[:, 0] += d[:, 0] / r * k * 0.21
    q[:, 2] += d[:, 2] / r * k * 0.25
    q[:, 1] -= 0.07 * k * np.clip(fr, 0, 1)
    move(geo, q)
    lumps(geo, np.clip(body * prof + 0.6 * g[:, P.index('arm')] + 0.4 * g[:, P.index('forearm')], 0, 1), 0.028, 13, 6, noise)
    return swell_sores(geo, 'bloater', J)


def spitter(geo, x):
    """Canteen cook with a throat sac fuller than her head."""
    g, P, J = geo['grp'], x['P'], x['J']
    bones(geo, x['W'], {'Neck': (1.25, 1.1), 'Spine2': (1.0, 1.06), 'LeftArm': (1.05, 0.9), 'RightArm': (1.05, 0.9), 'LeftForeArm': (1.1, 0.85), 'RightForeArm': (1.1, 0.85), 'Jaw': (1.28,)})
    B = np.asarray(geo['bind'])
    q = geo['pos'].copy()
    c = B[I['Neck']] + [0, 0.035, 0.015]
    d = q - c
    l = np.linalg.norm(d * [0.85, 1, 1], axis=1) + 1e-6
    fr = np.clip(d[:, 2] / l * 0.75 + 0.45, 0, 1)
    head = np.clip(g[:, P.index('head')], 0, 1)
    low = 1 - smooth(0.05, 0.12, q[:, 1] - B[I['Head']][1] + 0.05) * head
    w = bump(l, 0.23) ** 0.6 * fr * low
    q += d / l[:, None] * (w * 0.125)[:, None]
    q[:, 1] -= 0.045 * w
    q[:, 2] += 0.03 * w
    move(geo, q)
    return swell_sores(geo, 'spitter', J)


def screamer(geo, x):
    """A thin first-year, hair fallen over the face."""
    bones(geo, x['W'], {
        'Spine': (1.0, 0.88), 'Spine1': (1.0, 0.86), 'Spine2': (1.0, 0.9), 'Neck': (1.35, 0.85), 'Head': (1.02,),
        'LeftArm': (1.12, 0.74), 'RightArm': (1.12, 0.74), 'LeftForeArm': (1.2, 0.72), 'RightForeArm': (1.2, 0.72), 'LeftHand': (1.12,), 'RightHand': (1.12,),
        'LeftUpLeg': (1.04, 0.76), 'RightUpLeg': (1.04, 0.76), 'LeftLeg': (1.06, 0.74), 'RightLeg': (1.06, 0.74)})
    claws(geo, x, 'Left', 1.6, 0.55)
    claws(geo, x, 'Right', 1.6, 0.55)
    B = np.asarray(geo['bind'])
    head = B[I['Head']]
    q = geo['grp'][:, x['P'].index('head')] > 0.6
    top, zf, zb = geo['pos'][q][:, 1].max(), geo['pos'][q][:, 2].max(), geo['pos'][q][:, 2].min()
    zc = (zf + zb) / 2
    rng = np.random.default_rng(9)
    parts = []
    # locks from the parting over the face and shoulders to the chest
    for i, a in enumerate(np.radians([-104, -84, -66, -50, -36, -23, -11, 0, 12, 24, 37, 51, 67, 85, 105, 3, -18, 20])):
        far = 1.0 + (0.10 if i >= 15 else 0) + rng.uniform(-0.02, 0.05)
        L = rng.uniform(0.40, 0.52) - 0.05 * (i >= 15)
        w = rng.uniform(0.045, 0.062)
        tw = rng.normal(0, 0.10)
        def fn(u, v, a=a, far=far, L=L, w=w, tw=tw):
            # over the crown, then straight down with a little sway
            r = 0.098 * far + 0.010
            arc = 0.13 / L
            if v < arc:
                t = v / arc * np.pi / 2
                rr, y = r * np.sin(t), top + 0.004 - (0.085) * (1 - np.cos(t))
            else:
                k = (v - arc) / (1 - arc)
                rr, y = r + 0.012 * np.sin(k * 4 + a * 3) - 0.018 * k, top - 0.081 - (L - 0.13) * k
            side = (u - 0.5) * w * min(1, 0.25 + v * 2.5) * (1 - 0.45 * max(0, v - 0.7) / 0.3)
            aa = a + tw * v
            c = np.array([np.sin(aa) * rr, y, zc + np.cos(aa) * rr * (0.112 / 0.098)])
            return c + np.array([np.cos(aa), 0, -np.sin(aa)]) * side + np.array([np.sin(aa), 0, np.cos(aa)]) * (-(u - 0.5) ** 2 * 0.03)
        parts.append(dict(sheet(fn, 2, 7, (hair.X0 + hair.W + (i % 3) * 30 + 2, hair.Y0, 32, hair.H), 3, two=0.0008), bone={'Head': 1}))
    del head
    return join(geo, parts)


def riot(geo, x):
    """Riot constable: broad, everything strapped on."""
    return bones(geo, x['W'], {
        'Hips': np.diag([1.08, 1, 1.05]), 'Spine1': (1.0, 1.08), 'Spine2': (1.03, 1.12), 'LeftShoulder': (1.18, 1.1), 'RightShoulder': (1.18, 1.1), 'Neck': (0.95, 1.2),
        'LeftArm': (1.05, 1.18), 'RightArm': (1.05, 1.18), 'LeftForeArm': (1.05, 1.15), 'RightForeArm': (1.05, 1.15), 'LeftHand': (1.12,), 'RightHand': (1.12,),
        'LeftUpLeg': (1.02, 1.12), 'RightUpLeg': (1.02, 1.12), 'LeftLeg': (1.03, 1.12), 'RightLeg': (1.03, 1.12), 'LeftFoot': (1.1,), 'RightFoot': (1.1,)})


def crawler(geo, x):
    """Lost one leg below the knee, the other is dragged along, broken."""
    J, noise = x['J'], x['noise3']
    bones(geo, x['W'], {'LeftArm': (1.05, 0.92), 'RightArm': (1.05, 0.92), 'LeftForeArm': (1.1, 0.9), 'RightForeArm': (1.1, 0.9), 'LeftUpLeg': (1.0, 0.86), 'RightUpLeg': (1.0, 0.86), 'LeftLeg': (1.05, 0.72)})
    B = np.asarray(geo['bind'])
    q, s = geo['pos'].copy(), geo['src']
    # right leg: everything below a hand's breadth under the knee is drawn into a ragged stump
    k, a = B[I['RightLeg']], B[I['RightFoot']]
    d = (a - k) / np.linalg.norm(a - k)
    W = x['W']
    w = W[:, I['RightLeg']] + W[:, I['RightFoot']] + W[:, I['RightToeBase']]
    t = (q - k) @ d
    end = 0.11 + 0.05 * noise(s, 45, seed=2)
    over = (w > 0.5) & (t > end)
    c = k + np.outer(t, d)
    pull = np.clip((t - end) / 0.05, 0, 1)
    f = np.where(over, 1, 0)[:, None]
    tip = k + np.outer(end + 0.03 * pull + 0.02 * noise(s, 60, seed=7) * pull, d)
    q = q * (1 - f) + (tip + (q - c) * (1 - 0.88 * pull)[:, None]) * f
    # left shin: broken half way, the foot turned out
    k2, a2 = B[I['LeftLeg']], B[I['LeftFoot']]
    w2 = W[:, I['LeftLeg']] + W[:, I['LeftFoot']] + W[:, I['LeftToeBase']]
    d2 = (a2 - k2) / np.linalg.norm(a2 - k2)
    t2 = np.clip(((q - k2) @ d2) / np.linalg.norm(a2 - k2), 0, 1.2)
    bend = smooth(0.42, 0.52, t2) * w2
    m = k2 + (a2 - k2) * 0.45
    R = rig.euler(24, 38, 16)
    q = q * (1 - bend[:, None]) + ((q - m) @ R.T + m) * bend[:, None]
    del J
    return move(geo, q)


def apply(kind, geo, info):
    import build_bodies
    P = build_bodies.PARTS
    x = dict(info, P=P, noise3=build_bodies.noise3)
    x['side'] = lambda g, s: ((g['src'][:, 0] < 0) if s == 'Right' else (g['src'][:, 0] > 0)).astype(float)
    return globals()[kind](geo, x)
