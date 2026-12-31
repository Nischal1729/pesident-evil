"""Hand painting on the baked texels of a body (build_bodies.py): cleaned uniforms, infected gore, special infected.

Every texel knows where it sits on the body (`pt`, bind pose, metres), so marks are placed in space, not on the sheet.
`gore` returns the field the game's shader opens up per infected: ~0.4 spatter that only the messiest show, ~0.7 blood
nearly all show, 1.0 the middle of an open wound.
"""
import numpy as np


def bump(d, r):
    """1 at the centre, 0 at distance r, smooth."""
    x = np.clip(1 - d / r, 0, 1)
    return x * x * (3 - 2 * x)


def near(pt, p):
    return np.linalg.norm(pt - np.asarray(p), axis=1)


def seg(pt, a, b):
    """Distance to the segment a-b and the position along it."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    t = np.clip(((pt - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(pt - a - t[:, None] * d, axis=1), t


def clean(col, c):
    """Badges, flags, prints: `clean=[(x, y, z, r), ...]` (bind pose, metres) are painted over with the cloth around them."""
    pt = c['pt']
    for x, y, z, r in c['cfg']['clean']:
        d = near(pt, (x, y, z))
        ring = (d > r) & (d < r * 1.5)
        k = np.clip((r - d) / (0.1 * r) + 0.5, 0, 1)[:, None]
        if ring.sum() > 20:
            col[:] = col * (1 - k) + np.median(col[ring], 0) * k


def before(c):
    """Colour changes made before the cloth and skin are neutralised."""
    if not c['inf']:
        return
    pt, J, col, skin = c['pt'], c['J'], c['col'], c['skin']
    n = c['noise3'](pt, 60, seed=3)
    face = c['faceisl'] & (skin > 0.3)
    # sunken, bruised eye sockets; hollow cheeks; dark cracked lips
    k = np.zeros(len(pt))
    for s in 'LR':
        e = J[s + 'Eye']
        k = np.maximum(k, bump(near(pt * [1, 1.15, 1], np.array(e) * [1, 1.15, 1] + [0, -0.004, 0.012]), 0.036) * 0.95)
        ch = np.array(J[s + 'Cheek'])
        k = np.maximum(k, bump(near(pt, ch + [0.012 if s == 'L' else -0.012, -0.035, -0.012]), 0.034) * 0.42)
        k = np.maximum(k, bump(near(pt, np.array(e) + [0.035 if s == 'L' else -0.035, 0.015, -0.03]), 0.035) * 0.3)
    m = (np.array(J['LMouthCorner']) + np.array(J['RMouthCorner'])) / 2
    lips = bump(np.linalg.norm((pt - m - [0, 0, 0.008]) * [0.8, 2.0, 1], axis=1), 0.034)
    k = np.clip(k * (0.8 + 0.5 * n), 0, 1) * face
    col *= (1 - k[:, None] * np.array([0.62, 0.74, 0.66]))
    col *= (1 - (lips * face)[:, None] * np.array([0.55, 0.68, 0.62]))


def gore(c):
    pt, J, zone, rng = c['pt'], c['J'], c['gt'], c['rng']
    noise = c['noise3']
    n1, n2 = noise(pt, 22, seed=5), noise(pt, 70, seed=6)
    f = np.zeros(len(pt))
    H = {k: np.array(v) for k, v in J.items()}
    m = (H['LMouthCorner'] + H['RMouthCorner']) / 2 + [0, 0, 0.01]
    front = np.clip((pt[:, 2] - H['Neck'][2] + 0.02) / 0.05, 0, 1)
    # ---- the mouth, what ran down the chin and throat, and the bib on the chest
    f = np.maximum(f, 0.92 * bump(np.linalg.norm((pt - m) * [0.75, 1, 0.8], axis=1), 0.062))
    chin = m + [0, -0.05, -0.01]
    chest = np.array([0, H['Spine2'][1] + 0.05, 0])
    w = 0.03 + 0.10 * np.clip((chin[1] - pt[:, 1]) / 0.3, 0, 1)
    down = np.clip(1 - (chin[1] - pt[:, 1]) / 0.52, 0, 1) * (pt[:, 1] < chin[1] + 0.02)
    streak = noise(pt * [1, 0.16, 1], 55, seed=9)
    f = np.maximum(f, down * np.clip(1.15 - np.abs(pt[:, 0]) / w, 0, 1) * front * (0.45 + 0.75 * streak) * 0.95)
    # ---- hands and forearms they feed with
    P = c['parts']
    hand, fore = zone[:, P.index('hand')], zone[:, P.index('forearm')]
    f = np.maximum(f, hand * (0.30 + 0.75 * n1 + 0.25 * (n2 - 0.5)))
    f = np.maximum(f, fore * (0.12 + 0.62 * n1))
    # ---- spatter over the clothes, heavier in front
    f = np.maximum(f, 0.16 + 0.34 * np.clip((n1 - 0.42) * 2.4, 0, 1) * (0.6 + 0.4 * front) + 0.12 * n2)
    # ---- wounds: bites and tears, each with torn edges and a run of blood below it
    sp = []
    side = 1 if rng.random() < 0.5 else -1
    S, O = ('L', 'R') if side > 0 else ('R', 'L')
    ax = lambda a, b, t: H[a] * (1 - t) + H[b] * t
    sp.append((ax(S + ' Forearm', S + ' Hand', 0.45) + [0, 0.02, 0.03], 0.06))
    sp.append((ax(O + ' UpperArm', O + ' Forearm', 0.35) + [0.03 * -side, 0.02, 0.03], 0.055))
    sp.append((H['Neck'] + [0.055 * side, 0.02, 0.02], 0.05))
    sp.append((H['Spine2'] + [0.09 * -side, -0.02, 0.11], 0.06))
    sp.append((H['Spine'] + [0.10 * side, 0.06, 0.08], 0.07))
    sp.append((ax(O + ' Thigh', O + ' Calf', 0.45) + [0, 0, 0.07], 0.065))
    sp.append((H['Spine2'] + [0.05 * side, 0.03, -0.12], 0.06))
    sp.append((H['Head'] + [0.06 * -side, 0.105, 0.05], 0.034))
    sp.append((H[S + 'Cheek'] + [0.02 * side, -0.02, 0], 0.024))
    for p, r in sp:
        # snap to the nearest point of the surface
        q = pt[np.argmin(near(pt, p))]
        d = near(pt, q) * (0.75 + 0.6 * n2)
        f = np.maximum(f, 1.0 * bump(d, r) ** 0.6)
        f = np.maximum(f, 0.75 * bump(d, r * 1.9))
        run = (pt[:, 1] < q[1]) * np.clip(1 - (q[1] - pt[:, 1]) / (r * 5), 0, 1) * bump(np.linalg.norm((pt - q)[:, [0, 2]], axis=1), r * 1.1)
        f = np.maximum(f, run * (0.35 + 0.6 * streak))
    if 'mark' in c:
        f = np.maximum(f, c['mark'] * (0.75 + 0.3 * n1))
    if c.get('glow') is not None:
        f *= 1 - 0.9 * np.clip(c['glow'] * 2, 0, 1)
    # eyes keep out of it
    for s in 'LR':
        f *= 1 - 0.8 * bump(near(pt, H[s + 'Eye'] + [0, 0, 0.012]), 0.022)
    return np.clip(f, 0, 1)


# ------------------------------------------------------------------------------------------------ special infected
def flesh(c, w, tone, seed=21, rough=None):
    """Turn cloth texels (weight w) into bare flesh: `tone` relative to the body's own skin."""
    pt = c['pt']
    ref = np.median(c['col'][c['skin'] > 0.7], 0) if (c['skin'] > 0.7).sum() > 200 else np.array([0.7, 0.52, 0.42])
    n1, n2 = c['noise3'](pt, 14, seed=seed), c['noise3'](pt, 60, seed=seed + 1)
    base = ref * np.asarray(tone) * (0.72 + 0.36 * n1 + 0.20 * n2)[:, None]
    k = np.clip(w, 0, 1)[:, None]
    c['col'][:] = c['col'] * (1 - k) + np.clip(base, 0, 1) * k
    c['skin'][:] = np.maximum(c['skin'], np.clip(w, 0, 1))
    c['tint'][:] = c['tint'] * (1 - np.clip(w, 0, 1))
    c['nrm'][:] = c['nrm'] * (1 - k * 0.85) + np.array([0.5, 0.5, 1.0]) * k * 0.85
    c['spec'][:] = c['spec'] * (1 - k[:, 0]) + (0.35 + 0.25 * n2) * k[:, 0]


def ridge(c, freq, seed, sharp=7):
    """Thin branching lines, 0..1."""
    n = c['noise3'](c['pt'], freq, seed=seed, octaves=3)
    return np.clip(1 - np.abs(n - 0.5) * 2 * sharp, 0, 1)


def special(c):
    import deform
    kind = c['cfg'].get('deform')
    c['glow'] = np.zeros(len(c['pt']))
    if not kind:
        return
    pt, J, zone, P, noise, glow = c['pt'], c['J'], c['gt'], c['parts'], c['noise3'], c['glow']
    z = lambda n: zone[:, P.index(n)]
    n1 = noise(pt, 30, seed=31)
    for q, r, _ in deform.sores(kind, J, pt[::7]):
        d = deform.sore_dist(kind, pt, q) * (0.85 + 0.35 * n1)
        glow[:] = np.maximum(glow, bump(d, r) ** 0.8)
        k = (bump(d, r * 2.1) * 0.75)[:, None]
        c['col'][:] = c['col'] * (1 - k) + c['col'] * [0.72, 0.42, 0.40] * k  # inflamed round it
    if kind == 'bloater':
        a, y = np.arctan2(pt[:, 0], pt[:, 2] - J['Spine'][2]), pt[:, 1]
        lo, hi = J['Pelvis'][1] - 0.02, J['Spine2'][1] + 0.09
        mid, half = (lo + hi) / 2, (hi - lo) / 2
        e = 1 - np.hypot((y - mid) / half, a / 1.25) + 0.42 * (n1 - 0.5) + 0.5 * (noise(pt, 9, seed=33) - 0.5)
        body = np.clip(z('torso') + z('upleg'), 0, 1) * (z('arm') < 0.25) * ~c['faceisl']
        w = np.clip(e * 9, 0, 1) * body
        c['col'][:] *= (1 - 0.55 * np.clip(1 - np.abs(e + 0.03) / 0.05, 0, 1) * body)[:, None]  # soaked, frayed edge
        flesh(c, w, [1.22, 1.10, 0.92])
        v = ridge(c, 13, 35, 9) * w
        c['col'][:] *= 1 - v[:, None] * [0.42, 0.55, 0.36]
        st = ridge(c, 7, 36, 16) * w * np.clip((mid - y) / 0.2 + 0.6, 0, 1)
        c['col'][:] *= 1 - st[:, None] * [0.12, 0.42, 0.40]  # stretch marks
    elif kind == 'spitter':
        d = near(pt, np.array(J['Neck']) + [0, 0.03, 0.05])
        k = bump(d, 0.17) * c['skin']
        c['col'][:] *= 1 - k[:, None] * [0.10, 0.12, 0.42]
        v = ridge(c, 30, 41, 7) * k
        c['col'][:] *= 1 - v[:, None] * [0.5, 0.42, 0.5]
        glow[:] = np.maximum(glow, 0.55 * k * np.clip(1.3 - 1.6 * noise(pt, 34, seed=43), 0, 1))
        # acid down the front of the apron
        run = noise(pt * [1, 0.14, 1], 42, seed=44)
        top = J['Neck'][1]
        f = np.clip(1 - (top - pt[:, 1]) / 0.75, 0, 1) * np.clip(1.25 - np.abs(pt[:, 0]) / (0.05 + 0.10 * np.clip((top - pt[:, 1]) / 0.5, 0, 1)), 0, 1) * (pt[:, 2] > J['Neck'][2]) * (c['skin'] < 0.4)
        k = np.clip((f * (0.35 + 1.1 * run) - 0.42) * 5, 0, 1)
        c['tint'][:] *= 1 - 0.8 * k
        c['col'][:] = c['col'] * (1 - 0.8 * k[:, None]) + np.array([0.36, 0.42, 0.10]) * (0.55 + 0.6 * n1[:, None]) * 0.8 * k[:, None]
        glow[:] = np.maximum(glow, 0.35 * np.clip(k * 2 - 1, 0, 1) * run)
    elif kind == 'brute':
        arm = np.clip(z('arm') + z('forearm') + z('hand'), 0, 1) * (pt[:, 0] < 0)
        # the vest has split over the hump and the chest
        t = noise(pt, 11, seed=51) + 0.35 * bump(near(pt, np.array(J['Spine2']) + [-0.12, 0.1, -0.08]), 0.25) + 0.12 * n1
        w = np.clip((t - 0.66) * 14, 0, 1) * z('torso') * ~c['faceisl'] * (c['skin'] < 0.5)
        c['col'][:] *= (1 - 0.5 * np.clip(1 - np.abs(t - 0.65) / 0.03, 0, 1) * z('torso') * ~c['faceisl'])[:, None]
        flesh(c, w, [0.98, 0.80, 0.74])
        raw = arm * np.clip(0.25 + 1.3 * (noise(pt, 12, seed=52) - 0.35), 0, 1)
        c['col'][:] *= 1 - raw[:, None] * [0.22, 0.55, 0.52]
        v = ridge(c, 16, 53, 8) * np.clip(arm + 0.5 * z('torso'), 0, 1) * c['skin']
        c['col'][:] *= 1 - v[:, None] * [0.40, 0.50, 0.32]
    elif kind == 'proctor':
        # shirt and tie inside the coat keep colours of their own (the coat is tinted)
        y = pt[:, 1] - J['Neck'][1]
        half = np.interp(y, [-0.50, -0.40, -0.12, 0.0, 0.08], [0.0, 0.018, 0.045, 0.070, 0.085])
        inner = (pt[:, 2] > J['Neck'][2] + 0.03) * (np.abs(pt[:, 0]) < half) * (y > -0.5) * (z('torso') > 0.5) * (c['skin'] < 0.5) * ~c['faceisl'] > 0
        l = c['col'].mean(1)
        tie = inner & (np.abs(pt[:, 0]) < 0.034) & (l < 0.62)
        c['col'][inner] = l[inner][:, None] * [0.80, 0.77, 0.68]
        c['col'][tie] = (0.25 + 0.75 * l[tie] / 0.5)[:, None] * [0.30, 0.055, 0.065]
        c['tint'][inner] = 0
        right = pt[:, 0] < 0
        L = np.array(J['R Hand']) - J['R Forearm']
        t = ((pt - J['R Forearm']) @ L) / (L @ L)
        e = t + 0.22 * (n1 - 0.5) + 0.25 * (noise(pt, 13, seed=61) - 0.5)
        w = np.clip((e + 0.05) * 12, 0, 1) * right * np.clip(z('forearm') + z('hand') + z('arm') * 0.8, 0, 1)
        flesh(c, w * (c['skin'] < 0.6), [0.52, 0.36, 0.33])
        arm = w
        c['col'][:] *= 1 - arm[:, None] * [0.45, 0.62, 0.60] * np.clip(0.4 + noise(pt, 18, seed=62), 0, 1)[:, None]
        c['tint'][:] *= 1 - arm
        cr = ridge(c, 21, 63, 9) * arm * np.clip(1.6 * noise(pt, 9, seed=64) - 0.35, 0, 1)
        glow[:] = np.maximum(glow * 0.9, cr)
        c['col'][:] *= 1 - (ridge(c, 21, 63, 4) * arm)[:, None] * 0.6
    elif kind == 'riot':
        v = np.array(['opacity' in m for m in c['mats']])[c['mt']]
        c['col'][v] = c['col'][v] * 0.42 * [0.92, 1.0, 1.05]  # smoked, scratched
        c['spec'][v] = 0.62
        c['alpha'][v] = 1
        c['mark'] = 0.72 * bump(near(pt * [0.6, 1, 1], np.array(J['Head']) * [0.6, 1, 1] + [0.03, 0.06, 0.17]), 0.10) * v
    elif kind == 'screamer':
        k = np.clip(z('hand') + 0.6 * z('forearm'), 0, 1) * c['skin'] * np.clip(0.3 + n1, 0, 1)
        c['col'][:] *= 1 - k[:, None] * [0.42, 0.55, 0.42]  # frost-bitten fingers
    elif kind == 'crawler':
        for s, k0, k1 in (('R', 0.10, 0.22), ('L', 0.30, 0.45)):
            a = np.array(J[s + ' Foot']) - J[s + ' Calf']
            t = ((pt - J[s + ' Calf']) @ a) / (a @ a) + 0.16 * (n1 - 0.5)
            side = (pt[:, 0] < 0) if s == 'R' else (pt[:, 0] > 0)
            leg = np.clip(z('leg') + z('foot'), 0, 1) * side
            w = np.clip((t - k0) / (k1 - k0), 0, 1) * leg * (1 if s == 'R' else np.clip(1.4 - np.abs(t - 0.45) / 0.18, 0, 1))
            flesh(c, w, [0.55, 0.16, 0.15], seed=70)
            c['mark'] = np.maximum(c.get('mark', 0), w)
    glow[c['rt'] == 4] = 0  # hats
