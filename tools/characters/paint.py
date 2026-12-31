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
    # eyes keep out of it
    for s in 'LR':
        f *= 1 - 0.8 * bump(near(pt, H[s + 'Eye'] + [0, 0, 0.012]), 0.022)
    return np.clip(f, 0, 1)
