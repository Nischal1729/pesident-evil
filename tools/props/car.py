"""
`car_hatchback` (3.85 m five-door hatch, the car every second Bengaluru household has), `car_sedan` (its 4 m saloon
sister) and, on the same atlas, `car_open` (both front doors open) and `car_burnt` (gutted: no tyres, glass or plastics,
bonnet sprung). Nobody's badge: an oval of its own.

The body is a set of curved surfaces: `L(a, z)` runs round the car below the windows (a = metres along the plan outline
from the middle of the nose, left side positive), `G(a, b)` round the windows from the belt to the roof rail, plus roof,
bonnet and boot lid. Doors, lamps, grille and windows are outlines cut in them, so gaps, panes and pillars are real, and
the doors carry a face group each (1 front left, 2 front right, 5 and 6 their plastics; 3 what else burns away; 4 bonnet).
Vehicle frame (u forward, s left, z up).
"""
import math
import os
from mathutils import Matrix, Vector
import lib
import vlib
from lib import V, Mat, Proj
from vlib import curve, lin, rect, rounded
from two_wheelers import plate_mat

FA, RA, RT = 1.18, -1.27, 0.305          # axles, tyre radius
W = 0.865                                # half width of the sheet metal
SILL = 0.262                             # bottom of the doors
UB = -0.150                              # the middle (B) pillar at the belt
G_DOOR_L, G_DOOR_R, G_SOFT, G_BONNET, G_TRIM_L, G_TRIM_R = 1, 2, 3, 4, 5, 6
PAINT = os.environ.get('PAINT', '#ececea')


class Plan:
    """Plan outline round the car; a = metres from the middle of the nose, + on the left."""

    def __init__(self, nose, tail, uf, ur, nf=2.9, nr=3.6):
        half = []
        N = 260
        for k in range(N + 1):
            t = k / N * math.pi / 2
            half.append((uf + (nose - uf) * math.cos(t) ** (2 / nf), W * math.sin(t) ** (2 / nf)))
        half += [(uf + (ur - uf) * k / 120, W) for k in range(1, 121)]
        for k in range(1, N + 1):
            t = (1 - k / N) * math.pi / 2
            half.append((ur + (tail - ur) * math.cos(t) ** (2 / nr), W * math.sin(t) ** (2 / nr)))
        self.p, self.l = [Vector(half[0])], [0.0]
        for q in half[1:]:
            q = Vector(q)
            d = (q - self.p[-1]).length
            if d > 1e-5:
                self.p.append(q)
                self.l.append(self.l[-1] + d)
        self.half = self.l[-1]

    def __call__(self, a):
        x, i = min(abs(a), self.half), 0
        lo, hi = 0, len(self.l) - 1
        while hi - lo > 1:
            m = (lo + hi) // 2
            lo, hi = (m, hi) if self.l[m] <= x else (lo, m)
        f = (x - self.l[lo]) / (self.l[hi] - self.l[lo])
        q = self.p[lo].lerp(self.p[hi], f)
        return Vector((q.x, q.y if a >= 0 else -q.y))

    def n(self, a):
        h = 0.012
        t = self(min(self.half, abs(a) + h)) - self(max(0.0, abs(a) - h))
        q = Vector((t.y, -t.x)).normalized()                   # outward on the left half
        if abs(a) < h:
            q = Vector((1, 0)).lerp(q, abs(a) / h).normalized()
        if abs(a) > self.half - h:
            q = Vector((-1, 0)).lerp(q, (self.half - abs(a)) / h).normalized()
        return q if a >= 0 else Vector((q.x, -q.y))

    def at_u(self, u):
        return self._solve(lambda p: p.x > u)

    def at_s(self, s, front):
        n = len(self.p)
        rng = range(0, n) if front else range(n - 1, -1, -1)
        for i in rng:
            if self.p[i].y >= s:
                j = i - 1 if front else i + 1
                if not 0 <= j < n:
                    return self.l[i]
                f = (s - self.p[j].y) / max(1e-9, self.p[i].y - self.p[j].y)
                return self.l[j] + (self.l[i] - self.l[j]) * f
        return self.half / 2

    def _solve(self, ahead):
        lo, hi = 0.0, self.half
        for _ in range(40):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if ahead(self(m)) else (lo, m)
        return (lo + hi) / 2


ell = lambda x, e=2 / 2.4: (max(0.0, math.cos(x * math.pi / 2)) ** e, math.copysign(abs(math.sin(x * math.pi / 2)) ** e, x))


class Shape:
    def __init__(self, kind):
        self.kind = kind
        sedan = kind == 'sedan'
        self.tail = -2.055 if sedan else -1.905
        self.R = Plan(1.935, self.tail, 1.22, -1.52 if sedan else -1.38)
        H = self.H = self.R.half
        # offsets of the sheet metal from the plan outline: flank, nose, tail
        self.DS = curve([(0.17, -0.050), (0.24, -0.022), (0.335, 0.002), (0.40, -0.006), (0.52, -0.025), (0.64, -0.022), (0.735, -0.006), (0.772, 0.004), (0.786, 0.000), (0.83, -0.014), (0.90, -0.025), (0.965, -0.038), (1.03, -0.058)])
        self.DF = curve([(0.17, -0.120), (0.24, -0.060), (0.34, -0.014), (0.46, 0.0), (0.56, -0.008), (0.64, -0.026), (0.70, -0.052), (0.745, -0.085), (0.80, -0.135), (0.88, -0.22)])
        if sedan:
            self.DR = curve([(0.20, -0.085), (0.30, -0.020), (0.42, 0.0), (0.56, -0.006), (0.605, -0.018), (0.625, -0.036), (0.80, -0.034), (0.92, -0.026), (0.985, -0.030), (1.01, -0.050)])
            self.ztop = curve([(-2.055, 0.985), (-1.9, 0.992), (-1.5, 1.008), (-1.0, 1.008), (0.0, 0.985), (0.72, 0.962), (1.18, 0.912), (1.40, 0.876), (1.60, 0.828), (1.75, 0.788), (1.85, 0.762), (1.935, 0.745)])
        else:
            self.DR = curve([(0.20, -0.085), (0.30, -0.020), (0.42, 0.0), (0.56, -0.006), (0.605, -0.018), (0.625, -0.040), (0.75, -0.044), (0.92, -0.062), (1.03, -0.082)])
            self.ztop = curve([(-1.905, 1.02), (-1.5, 1.025), (-1.0, 1.015), (0.0, 0.988), (0.72, 0.962), (1.18, 0.912), (1.40, 0.876), (1.60, 0.828), (1.75, 0.788), (1.85, 0.762), (1.935, 0.745)])
        self.aA = self.R.at_u(0.72)                                   # A pillar
        self.aB = self.R.at_u(UB)
        self.aD = self.R.at_u(-1.035)                                 # end of the rear door
        self.aC = self.R.at_u(-1.17)                                  # saloon: C pillar, where the rear screen's ring begins
        self.pA, self.pC = self.L(self.aA, self.zt0(self.aA)), self.L(self.aC, self.zt0(self.aC))
        # belt u -> roof rail u
        self.U = curve([(-1.905, -1.545), (-1.60, -1.36), (-1.0, -0.90), (UB, -0.205), (0.35, 0.00), (0.72, 0.055)] if not sedan else
                       [(-1.17, -0.93), (-1.0, -0.86), (UB, -0.205), (0.35, 0.00), (0.72, 0.055)])
        self.zroof = curve([(0.22, 1.430), (0.05, 1.472), (-0.20, 1.503), (-0.55, 1.512), (-0.95, 1.492), (-1.30, 1.445), (-1.56, 1.385)])
        self.wr = 0.725                                               # roof rail : belt width

    zt0 = lambda self, a: self.ztop(self.R(a).x)
    zbot = lambda self, a: 0.195 + 0.03 * max(0.0, self.R.n(a).x) ** 2 + 0.055 * max(0.0, -self.R.n(a).x) ** 2

    def L(self, a, z):
        p, n = self.R(a), self.R.n(a)
        wf, wb = max(0.0, n.x) ** 2, max(0.0, -n.x) ** 2
        d = (1 - wf - wb) * self.DS(z) + wf * self.DF(z) + wb * self.DR(z)
        for uc in (FA, RA):                                           # lips of the wheel arches
            r = math.hypot(p.x - uc, z - RT - 0.01)
            if r < 0.56:
                k = min(1.0, max(0.0, (0.52 - r) / 0.13))
                d += 0.020 * k * k * (3 - 2 * k) * (1 - wf - wb)
        return V(p.x + n.x * d, p.y + n.y * d, z)

    # ---- windows: bottom ring, top ring
    def B(self, a):
        aA, aC, sg = self.aA, self.aC, 1 if a >= 0 else -1
        if abs(a) <= aA:
            c, s = ell(a / aA)
            return V(self.pA_u + (0.985 - self.pA_u) * c, s * self.pA_s, self.pA.z + (0.945 - self.pA.z) * c)
        if self.kind == 'sedan' and abs(a) >= aC:
            c, s = ell((self.H - abs(a)) / (self.H - aC))
            return V(self.pC_u + (-1.415 - self.pC_u) * c, sg * abs(s) * self.pC_s, self.pC.z + (1.012 - self.pC.z) * c)
        return self.L(a, self.zt0(a))

    pA_u = property(lambda self: -self.pA.y)
    pA_s = property(lambda self: self.pA.x)
    pC_u = property(lambda self: -self.pC.y)
    pC_s = property(lambda self: self.pC.x)

    def T(self, a):
        aA, aC, sg = self.aA, self.aC, 1 if a >= 0 else -1
        if abs(a) <= aA:
            c, s = ell(a / aA)
            return V(self.U(0.72) + 0.165 * c, s * self.pA_s * self.wr, 1.400 + 0.032 * c)
        if self.kind == 'sedan' and abs(a) >= aC:
            c, s = ell((self.H - abs(a)) / (self.H - aC))
            return V(-0.93 - 0.075 * c, sg * abs(s) * self.pC_s * self.wr, 1.402 + 0.040 * c)
        b = self.B(a)
        u = -b.y
        side = 1.400 + 0.026 * math.sin(math.pi * min(1.0, max(0.0, (0.72 - u) / 1.9)))
        if self.kind == 'hatch':
            side += (1.385 - side) * min(1.0, max(0.0, (-1.45 - u) / 0.45)) ** 2
        return V(self.U(u), b.x * self.wr, side)

    BH = 0.47                                                          # b runs 0 … BH up the windows

    def G(self, a, b):
        t = b / self.BH
        p, q = self.B(a), self.T(a)
        r = p.lerp(q, t)
        n = self.R.n(a)
        o = 0.020 * 4 * t * (1 - t)
        if t > 0.86:
            o -= 0.020 * ((t - 0.86) / 0.14) ** 2
        return r + V(n.x * o, n.y * o, 0)

    def k(self, a, t):
        """metres per unit of a on the window ring at height t"""
        h = 0.02
        return max(0.12, (self.G(a + h, t * self.BH) - self.G(a - h, t * self.BH)).length / (2 * h))

    def off(self, a, t, d):
        """a moved by d metres along the ring at height t (small steps, the scale changes)"""
        for _ in range(6):
            a += d / 6 / self.k(a, t)
        return a

    def roof(self, a, k):
        q = self.G(a, self.BH)
        us = max(-1.18 if self.kind == 'hatch' else -0.80, min(-0.12, -q.y))
        u, s = -q.y + (us + q.y) * k, q.x * (1 - k)
        zc = self.zroof(u)
        return V(u, s, q.z + (zc - q.z) * (1 - (1 - k) ** 2.5))

    # ---- bonnet and boot: height over (u, s)
    def deck(self, front):
        if not hasattr(self, '_d'):
            self._d = {}
        if front not in self._d:
            a0, a1 = (0.0, self.aA) if front else (self.H, self.aC)
            tab = []
            for i in range(241):
                p = self.L(a0 + (a1 - a0) * i / 240, self.zt0(a0 + (a1 - a0) * i / 240))
                tab.append((-p.y, p.x, p.z))
            self._d[front] = tab
        tab = self._d[front]
        zc = curve([(0.72, 0.985), (0.985, 0.952), (1.25, 0.922), (1.50, 0.878), (1.70, 0.826), (1.80, 0.782), (1.86, 0.744)]) if front else \
            curve([(-1.17, 1.018), (-1.42, 1.024), (-1.70, 1.022), (-1.90, 1.012), (-2.03, 0.986)])

        def f(u, s):
            sg = 1 if front else -1
            i = 0
            while i < len(tab) - 2 and (tab[i + 1][0] - u) * sg > 0:
                i += 1
            u0, w0, z0 = tab[i]
            u1, w1, z1 = tab[i + 1]
            g = min(1.0, max(0.0, (u - u0) / (u1 - u0))) if abs(u1 - u0) > 1e-9 else 0.0
            w, z = w0 + (w1 - w0) * g, z0 + (z1 - z0) * g
            x = min(1.0, abs(s) / max(0.02, w))
            c = zc(u)
            return V(u, s, z + (c - z) * (1 - x ** 2.6))
        return f


# ------------------------------------------------------------------------------------------------ materials
def materials(lod, kind):
    keys = ('paint', 'black', 'dark', 'gloss', 'gap', 'under', 'tyre', 'rim', 'chrome', 'mirror', 'refl', 'red', 'amber', 'white', 'trim', 'seat', 'head', 'dash', 'mesh', 'lens', 'disc', 'metal', 'bolt')
    if lod:
        m = lib.pbr('car_lod', '#808080')
        return {k: m for k in keys}
    w = lambda k: {'uv_weight': k}
    beige = kind == 'sedan'
    return {
        'paint': lib.pbr('car_paint', PAINT, 0.13, var=0.02, var_scale=6, tint=1.0, grime=0.80, grime_z=(0.14, 0.66), grime_col='#94836a', rough_var=0.05),
        'black': lib.pbr('car_black', '#17181a', 0.62, var=0.06, grime=0.5, grime_z=(0.12, 0.5), grime_col='#6b5d4a', **w(0.6)),
        'gloss': lib.solid('car_gloss', '#0b0c0d', 0.22), 'gap': lib.solid('car_gap', '#070707', 0.9),
        'dark': lib.pbr('car_dark', '#1c1d1f', 0.75, var=0.08, **w(0.3)),
        'under': lib.pbr('car_under', '#1f2021', 0.85, var=0.1, grime=0.6, grime_z=(0.0, 0.4), **w(0.3)),
        'tyre': lib.pbr('car_tyre', '#1b1b1c', 0.9, var=0.04, grime=0.55, grime_z=(0.0, 0.3), grime_col='#7a6a55', **w(0.45)),
        'rim': lib.pbr('car_rim', '#b4b7ba', 0.38, 0.25, var=0.03, grime=0.35, grime_z=(0.0, 0.5), grime_col='#6b5d4a', **w(0.7)),
        'disc': lib.solid('car_disc', '#55585b', 0.4, 0.8), 'metal': lib.solid('car_metal', '#3d4043', 0.55, 0.6), 'bolt': lib.solid('car_bolt', '#8f9396', 0.35, 0.9),
        'chrome': lib.solid('car_chrome', '#d6d8da', 0.14, 1.0), 'mirror': lib.solid('car_mirror', '#c2c9ce', 0.04, 1.0),
        'refl': lib.solid('car_refl', '#c9ced3', 0.16, 0.9), 'lens': lib.solid('car_lens', '#dfe6ea', 0.05, 0.3),
        'red': lib.solid('car_red', '#8c0d12', 0.10), 'amber': lib.solid('car_amber', '#d9780c', 0.12), 'white': lib.solid('car_white', '#d9dad6', 0.12),
        'trim': lib.pbr('car_trim', '#a89f8b' if beige else '#4a4b4d', 0.75, var=0.04, **w(0.35)),
        'head': lib.pbr('car_head', '#cfcabb', 0.85, var=0.03, **w(0.3)),
        'seat': lib.pbr('car_seat', '#9a907a' if beige else '#2e3034', 0.85, var=0.10, var_scale=90, **w(0.45)),
        'dash': lib.pbr('car_dash', '#25262a', 0.65, var=0.05, **w(0.4)), 'mesh': lib.solid('car_mesh', '#0c0c0d', 0.7),
    }


def alloy(uc, s, sg, m, burnt_only=False):
    """Fifteen-inch wheel: tyre, rim barrel with its lip, five pairs of spokes, brake disc and bolts behind them."""
    P, rr = [], 0.193
    tyre = lib.tyre('tyre', RT, 0.185, rr, m['tyre'], segs=24, axis='X', loc=V(uc, s, RT), low=True)
    lib.set_group(tyre, G_SOFT)
    P.append(tyre)
    turn = lib.Matrix.Rotation(math.pi / 2, 4, 'Y') if sg > 0 else lib.Matrix.Rotation(-math.pi / 2, 4, 'Y')
    lip = lib.lathe('rimlip', [(rr + 0.013, 0.078), (rr + 0.004, 0.084), (rr - 0.008, 0.078), (rr - 0.016, 0.040), (rr - 0.020, -0.07)], 24, m['rim'], axis='Z', cap=False, smooth_angle=40)
    lib.clean(lip)
    lip.data.transform(turn)
    lib.xform(lip, V(uc, s, RT))
    vlib.orient(lip, ('dir', V(0, sg, 0)))
    P.append(lip)
    P.append(lib.cyl('brake', 0.135, 0.02, loc=V(uc, s - sg * 0.02, RT), mat=m['disc'], axis='X', segs=20))
    P.append(lib.cyl('backplate', rr - 0.014, 0.01, loc=V(uc, s - sg * 0.045, RT), mat=m['gap'], axis='X', segs=20))
    P.append(lib.box('caliper', (0.05, 0.07, 0.13), loc=V(uc - 0.10, s - sg * 0.004, RT + 0.02), mat=m['metal'], bev=0.01))
    hub = lib.lathe('hub', [(0.062, 0.030), (0.058, 0.052), (0.040, 0.062), (0.030, 0.060), (0.028, 0.066), (0.0, 0.068)], 12, m['rim'], axis='Z', cap=False, smooth_angle=40)
    hub.data.transform(turn)
    lib.xform(hub, V(uc, s, RT))
    vlib.orient(hub, ('dir', V(0, sg, 0)))
    P.append(hub)
    for i in range(5):
        for d in (-0.165, 0.165):
            a = 2 * math.pi * i / 5 + d
            c, q = math.cos(a), math.sin(a)
            r0, r1, w0, w1 = 0.045, rr - 0.012, 0.013, 0.010
            pr = lambda r, w, h: (V(uc, s, RT) + V(c * r - q * w, 0, q * r + c * w) + V(0, sg * h, 0))
            # each spoke: a bar with a flat face and sloping flanks, leaning out towards the rim
            top = [pr(r0, -w0 * 0.7, 0.056), pr(r0, w0 * 0.7, 0.056), pr(r1, w1 * 0.7, 0.070), pr(r1, -w1 * 0.7, 0.070)]
            bot = [pr(r0, -w0 * 1.3, 0.020), pr(r0, w0 * 1.3, 0.020), pr(r1, w1 * 1.5, 0.034), pr(r1, -w1 * 1.5, 0.034)]
            sp = lib.new_obj('spoke', top + bot, [(0, 1, 2, 3), (0, 4, 5, 1), (2, 6, 7, 3), (1, 5, 6, 2), (3, 7, 4, 0)], m['rim'])
            vlib.orient(sp, pr(0.12, 0, 0.0))
            lib.flat(sp)
            P.append(sp)
        a = 2 * math.pi * (i + 0.5) / 5
        P.append(lib.cyl('bolt', 0.008, 0.012, loc=V(uc + math.cos(a) * 0.040, s + sg * 0.060, RT + math.sin(a) * 0.040), mat=m['bolt'], axis='X', segs=5))
    return P


def seat(uc, s, m, w=0.50, soft=True):
    out = [vlib.pad('cushion', (w, 0.50, 0.15), V(uc, s, 0.50), m['seat'], r=0.05, rot=(math.radians(-7), 0, 0), crown=0.01),
           vlib.pad('squab', (w * 0.94, 0.13, 0.60), V(uc - 0.30, s, 0.83), m['seat'], r=0.05, rot=(math.radians(-17), 0, 0)),
           vlib.pad('headrest', (0.27, 0.09, 0.17), V(uc - 0.415, s, 1.205), m['seat'], r=0.04, rot=(math.radians(-10), 0, 0))]
    for d in (-1, 1):
        out.append(vlib.pad('bolster', (0.075, 0.15, 0.44), V(uc - 0.265, s + d * w * 0.44, 0.80), m['seat'], r=0.032, rot=(math.radians(-17), 0, 0)))
    for o in out:
        lib.set_group(o, G_SOFT)
    for d in (-0.06, 0.06):
        out.append(lib.tube('hrpost', [V(uc - 0.375, s + d, 1.08), V(uc - 0.40, s + d, 1.17)], 0.006, 5, m['bolt']))
    # frame under the cushion: what is left after a fire
    out.append(lib.tube('seatframe', [V(uc + 0.20, s - w * 0.4, 0.42), V(uc - 0.22, s - w * 0.4, 0.44), V(uc - 0.37, s - w * 0.36, 1.05), V(uc - 0.37, s + w * 0.36, 1.05), V(uc - 0.22, s + w * 0.4, 0.44), V(uc + 0.20, s + w * 0.4, 0.42)], 0.012, 5, m['metal'], closed=True))
    for d in (-1, 1):
        out.append(lib.box('rail', (0.03, 0.44, 0.12), loc=V(uc, s + d * w * 0.36, 0.36), mat=m['metal']))
    return out


# ------------------------------------------------------------------------------------------------ the car
def build(kind='hatch', lod=False):
    S = Shape(kind)
    m = materials(lod, kind)
    R, H, aA, aB, aD, BH = S.R, S.H, S.aA, S.aB, S.aD, S.BH
    P, G = [], []
    sedan = kind == 'sedan'
    ref = V(-0.2, 0, 0.75)
    paint, black = m['paint'], m['black']
    L, Gf = S.L, S.G
    side = lambda pts, sg: [(sg * a, z) for a, z in pts]
    grp = lambda o, g: lib.set_group(o, g) if g else o

    def soft(o):
        P.append(lib.set_group(o, G_SOFT))
        return o

    # ---- below the windows
    zt = S.zt0
    arch_r = 0.352
    zc = RT + 0.012

    def arch(uc, n):
        zb = S.zbot(R.at_u(uc))
        a0 = math.degrees(math.asin((zb - zc) / arch_r))
        return [(R.at_u(uc + arch_r * math.cos(math.radians(t))), zc + arch_r * math.sin(math.radians(t))) for t in lin(a0, 180 - a0, n)]
    na = 5 if lod else 16
    bot = []
    for a in lin(0, H, 40 if not lod else 12):
        if min(abs(R(a).x - FA), abs(R(a).x - RA)) > arch_r + 0.04 or R(a).y < W * 0.8:
            bot.append((a, S.zbot(a)))
    bot = [p for p in bot if p[0] < R.at_u(FA)] + arch(FA, na) + [p for p in bot if R.at_u(FA) < p[0] < R.at_u(RA)] + arch(RA, na) + [p for p in bot if p[0] > R.at_u(RA)]
    a_front = lin(0, aA, 24 if not lod else 7)
    aD0 = aA + 0.030                                                   # where the front door begins
    a_rear = lin(aD, H, 22 if not lod else 7)
    # door cuts, left side, from the front edge down, along the sill and up the rear edge
    fdoor = [(aD0, zt(aD0)), (aD0 - 0.012, 0.80), (aD0 - 0.016, 0.60), (aD0 + 0.010, 0.40), (aD0 + 0.055, 0.30), (aD0 + 0.11, SILL)]
    r2 = arch_r + 0.045
    ang = [t for t in (4, 16, 28, 40, 50)]
    arc = [(R.at_u(RA + r2 * math.cos(math.radians(t))), zc + r2 * math.sin(math.radians(t))) for t in ang]
    rdoor = [(R.at_u(RA + r2 + 0.03), SILL)] + arc + [(aD - 0.012, 0.80), (aD, zt(aD))]
    if lod:
        top = [(a, zt(a)) for a in a_front + [aB] + a_rear]
    else:
        top = [(a, zt(a)) for a in a_front] + fdoor + rdoor + [(a, zt(a)) for a in a_rear[1:]]
    half_top = top
    outline = [(-a, z) for a, z in reversed(bot)][:-1] + bot + list(reversed(half_top)) + [(-a, z) for a, z in half_top[1:]]
    # the seam is in the middle of the tail; lamps and grille are holes
    hs = lambda s: R.at_s(s, True)
    lamp = [(hs(0.445), 0.655), (hs(0.60), 0.668), (hs(0.74), 0.692), (R.at_u(1.66), 0.728), (R.at_u(1.50), 0.792), (R.at_u(1.47), 0.815), (R.at_u(1.56), 0.806), (R.at_u(1.70), 0.776), (hs(0.66), 0.752), (hs(0.50), 0.722), (hs(0.44), 0.700)]
    lamp = rounded(lamp, 0.018, 2)
    grille = rounded([(-hs(0.375), 0.545), (hs(0.375), 0.545), (hs(0.415), 0.690), (-hs(0.415), 0.690)], 0.030, 3)
    intake = rounded([(-hs(0.50), 0.262), (hs(0.50), 0.262), (hs(0.44), 0.385), (-hs(0.44), 0.385)], 0.030, 3)
    fog = rounded([(hs(0.585), 0.285), (hs(0.715), 0.292), (hs(0.735), 0.392), (hs(0.60), 0.372)], 0.022, 2)
    tz = (0.795, 0.985) if not sedan else (0.775, 0.955)
    rs = lambda s: R.at_s(s, False)
    tail = rounded([(R.at_u(S.tail + 0.33), tz[1] - 0.055), (R.at_u(S.tail + 0.25), tz[0] + 0.03), (rs(0.62), tz[0]), (rs(0.50), tz[0] + 0.012), (rs(0.52), tz[1] - 0.02), (rs(0.64), tz[1])], 0.022, 2)
    holes = [] if lod else [lamp, side(lamp, -1), grille, intake, fog, side(fog, -1), tail, side(tail, -1)]
    low = [vlib.panel('low', L, outline, holes, paint, step=(0.13, 0.115) if not lod else (0.55, 0.30), ref=ref)]

    # ---- fender tops, bonnet, boot
    fr = S.deck(True)
    ring = lambda a: L(a, zt(a))
    plan = lambda p: (-p.y, p.x)
    edge = [plan(ring(a)) for a in [-x for x in reversed(a_front)][:-1] + a_front]          # right … nose … left
    scr = [plan(S.B(aA * x)) for x in lin(1, -1, 24 if not lod else 6)][1:-1]              # screen base, left to right

    def lid(front, a_max, base, d_side, d_tip, d_base, n):
        """outline of the bonnet / boot lid inside the ring"""
        pts = []
        for x in lin(-1, 1, n):
            a = a_max * x if front else (H - (H - a_max) * (1 - abs(x))) * (1 if x >= 0 else -1)
            pts.append(a)
        if not front:
            pts = [-(a_max + (H - a_max) * t) for t in lin(0, 1, n // 2)] + [a_max + (H - a_max) * t for t in lin(1, 0, n // 2)][1:]
        out = []
        for a in pts:
            p, q = ring(a), R.n(a)
            w = q.x ** 2
            d = d_side * (1 - w) + d_tip * w
            out.append((-p.y - q.x * d, p.x - q.y * d))
        return out
    un = 24 if not lod else 8
    bon = [p for p in lid(True, aA * 0.96, None, 0.085, 0.010, 0.08, un)]
    cut = lambda s: -S.B(aA * max(-1, min(1, (2 / math.pi) * math.asin(min(1, abs(s) / S.pA_s) ** 1.2)))).y + 0.075   # just ahead of the screen
    bon = [p for p in bon if p[0] > cut(p[1]) + 0.01]
    s0, s1 = bon[0][1], bon[-1][1]
    bon = bon + [(cut(s), s) for s in lin(s1, s0, 12 if not lod else 4)][0:]
    fouter = edge + scr
    if lod:
        low.append(vlib.panel('fender', fr, fouter, [], paint, step=0.45, ref=V(1.2, 0, 0)))
    else:
        low.append(vlib.panel('fender', fr, fouter, [vlib.shrink(bon, -0.004)], paint, step=0.14, ref=V(1.2, 0, 0)))
        fb = vlib.offset(fr, 0.002, V(1.2, 0, 0))
        P.append(grp(vlib.panel('bonnet', fb, bon, [], paint, step=0.13, ref=V(1.2, 0, 0), thick=0.014, lining=m['gap'], rim=paint), G_BONNET))
        # the black grating under the wipers
        cw = [(cut(s) - 0.006, s) for s in lin(-0.72, 0.72, 16)] + [(-S.B(aA * x).y + 0.004, S.B(aA * x).x) for x in lin(0.80, -0.80, 16)]
        soft(vlib.panel('cowl', vlib.offset(fr, 0.004, V(1.2, 0, 0)), cw, [], black, step=0.12, ref=V(1.2, 0, 0)))
        for s in lin(-0.52, 0.52, 26):
            soft(vlib.ribbon('grate', vlib.offset(fr, 0.004, V(1.2, 0, 0)), [(cut(s) - 0.018, s), (cut(s) - 0.052, s)], 0.010, m['gap'], ref=V(1.2, 0, 0)))
    if sedan:
        rr_ = S.deck(False)
        a_deck = lin(S.aC, H, 22 if not lod else 7)
        edge = [plan(ring(a)) for a in a_deck] + [plan(ring(-a)) for a in reversed(a_deck)][1:]
        bs = [plan(S.B(-(S.aC + (H - S.aC) * x))) for x in lin(0, 1, 12 if not lod else 4)][1:] + [plan(S.B(S.aC + (H - S.aC) * x)) for x in lin(1, 0, 12 if not lod else 4)][1:-1]
        boot = [p for p in lid(False, S.aC + 0.10, None, 0.085, 0.010, 0.08, un * 2)]
        bcut = lambda s: -S.B(H - (H - S.aC) * (2 / math.pi) * math.asin(min(1, abs(s) / S.pC_s) ** 1.2)).y - 0.045
        boot = [p for p in boot if p[0] < bcut(p[1]) - 0.01]
        s0, s1 = boot[0][1], boot[-1][1]
        boot = boot + [(bcut(s), s) for s in lin(s1, s0, 12)]
        dr = V(-1.6, 0, 0)
        low.append(vlib.panel('rdeck', rr_, edge + bs, [] if lod else [vlib.shrink(boot, -0.004)], paint, step=0.14 if not lod else 0.45, ref=dr))
        if not lod:
            P.append(vlib.panel('bootlid', vlib.offset(rr_, 0.002, dr), boot, [], paint, step=0.13, ref=dr, thick=0.012, lining=m['gap'], rim=paint))

    # ---- windows and roof
    def pt(a, t):
        return (a, t * BH)
    ts = 0.935
    fl = lambda t: S.off(aA, t, 0.030)                                 # line between A pillar and front door
    rl = lambda t: aD + 0.0 * t
    aT = lin(0, H, 40 if not lod else 12)
    # rear screen: half on either side of the seam
    if sedan:
        rsw = lambda t: S.off(S.aC, t, 0.125)
        r0, r1 = 0.07, 0.90
    else:
        rsw = lambda t: H - (0.655 - 0.03 * t)
        r0, r1 = 0.115, 0.86
    rwin = [pt(H, r0), pt(rsw(r0) + 0.03, r0), pt(rsw(r0 + 0.08), r0 + 0.08), pt(rsw(r1 - 0.12), r1 - 0.12), pt(rsw(r1) + 0.05, r1), pt(H, r1)]
    tops = [pt(a, 1.0) for a in aT]
    if lod:
        left = [pt(a, 0) for a in a_front + [aB] + a_rear] + list(reversed(tops))[:-1]
    else:
        left = [pt(a, 0) for a in a_front] + [pt(aD0, 0)] + [pt(fl(t), t) for t in (0.0, 0.25, 0.5, 0.75, ts)][1:] + [pt(rl(t), t) for t in (ts, 0.6, 0.3, 0.0)] + [pt(a, 0) for a in a_rear[1:]] + rwin + list(reversed(tops))[:-1]
    rightm = [(-a, b) for a, b in left[1:]]
    outline = left + [pt(0, 1.0)] + list(reversed(rightm))
    aw = lambda t: S.off(aA, t, -0.050)
    screen = [pt(aw(t), t) for t in (0.085, 0.3, 0.5, 0.7, 0.875)]
    screen = [pt(-aw(0.05) + 0.06, 0.05)] + [pt(aw(0.05) - 0.06, 0.05)] + screen + [pt(aw(0.92) - 0.10, 0.93)] + [pt(-aw(0.92) + 0.10, 0.93)] + [(-a, b) for a, b in reversed(screen)]
    q0, q1 = aD + 0.075, R.at_u(-1.40)
    quarter = rounded([pt(q0, 0.13), pt(q1 - 0.02, 0.17), pt(q1 - 0.10, 0.60), pt(q0 + 0.10, 0.80), pt(q0 + 0.005, 0.80)], [0.02, 0.05, 0.05, 0.03, 0.02], 3) if not sedan else None
    gh = [] if lod else [screen] + ([quarter, side(quarter, -1)] if quarter else [])
    up = [vlib.panel('up', Gf, outline, gh, paint, step=(0.13, 0.085) if not lod else (0.6, 0.25), ref=V(-0.4, 0, 1.15))]
    ks = [0, 0.05, 0.12, 0.26, 0.5, 0.78, 1.0] if not lod else [0, 0.15, 0.5, 1.0]
    aR = [-a for a in reversed(aT)][:-1] + aT
    up.append(vlib.grid('roof', S.roof, aR, ks, paint, ref=V(-0.4, 0, 1.0)))
    if lod:
        P.append(vlib.weld(low + up, 'body', 0.004, 50))
    else:
        b0 = vlib.weld(low, 'low', 0.003, 50)
        vlib.thicken(b0, 0.018, m['dark'], paint, even=False)
        lib.smooth(b0, 50)
        b1 = vlib.weld(up, 'up', 0.003, 50)
        vlib.thicken(b1, 0.030, m['head'], black, even=False)
        lib.smooth(b1, 50)
        P += [b0, b1]
    if lod:
        for uc in (FA, RA):
            for sg in (-1, 1):
                P.append(lib.cyl('tyre', RT, 0.185, loc=V(uc, sg * 0.755, RT), mat=m['tyre'], axis='X', segs=10))
        for sg in (-1, 1):
            P.append(lib.box('mirror', (0.15, 0.09, 0.12), loc=V(0.55, sg * 0.955, 1.045), mat=paint))
        P.append(lib.box('pan', (1.5, 3.2, 0.05), loc=V(-0.04, 0, 0.215), mat=m['under']))
        return P
    # screens: rubber, black edge, glass
    gr = V(-0.4, 0, 1.15)
    G.append((vlib.pane('screen', Gf, screen, step=(0.13, 0.10), ref=gr), 0.16, 0))
    soft(vlib.seal('screen_seal', Gf, screen, 0.007, m['gloss'], ref=gr, segs=4, step=(0.16, 0.14)))
    frit = vlib.offset(Gf, -0.009, gr)
    soft(vlib.ribbon('frit', frit, vlib.shrink(screen, 0.018), 0.040, m['gloss'], ref=gr, step=0.10, closed=True))
    Gr = lambda a, b: Gf(a - H if a > 0 else H + a, b)      # a = 0 in the middle of the tail
    rw = [(a - H, b) for a, b in rwin] + [(H - a, b) for a, b in reversed(rwin)][1:-1]
    G.append((vlib.pane('rscreen', Gr, rw, step=(0.13, 0.10), ref=gr), 0.45, 0))
    soft(vlib.seal('rseal', Gr, rw, 0.007, m['gloss'], ref=gr, segs=4, step=(0.16, 0.14)))
    soft(vlib.ribbon('rfrit', vlib.offset(Gr, -0.009, gr), vlib.shrink(rw, 0.014), 0.032, m['gloss'], ref=gr, step=0.10, closed=True))
    for t in lin(r0 + 0.16, r1 - 0.14, 6):                             # heating wires
        P.append(lib.set_group(vlib.ribbon('wire', vlib.offset(Gr, -0.008, gr), [(rsw(t) - H + 0.07, t * BH), (H - rsw(t) - 0.07, t * BH)], 0.003, lib.solid('car_wire', '#5b3a26', 0.6), ref=gr, step=0.16), G_SOFT))
    if quarter:
        for sg in (-1, 1):
            q = side(quarter, sg)
            G.append((vlib.pane('quarter', Gf, q, step=(0.13, 0.1), ref=gr), 0.50, 0))
            soft(vlib.seal('qseal', Gf, q, 0.007, m['gloss'], ref=gr, segs=4, step=(0.14, 0.14)))
    for sg in (-1, 1):                                                 # roof ditch
        soft(vlib.ribbon('ditch', S.roof, [(sg * a, 0.085) for a in lin(aA - 0.04, (S.aC if sedan else H - 0.72), 30)], 0.013, m['gloss'], ref=V(-0.4, 0, 1.0), step=0.2, out=0.002))

    # ---- doors
    def door(front, sg):
        g = (G_DOOR_L if sg > 0 else G_DOOR_R) if front else 0
        gs = (G_TRIM_L if sg > 0 else G_TRIM_R) if front else G_SOFT
        gap = 0.0025
        if front:
            lo = fdoor + [(aB + 0.004, SILL), (aB + 0.004, 0.55), (aB, zt(aB))] + [(aB + (aD0 - aB) * k / 6, zt(aB + (aD0 - aB) * k / 6)) for k in range(1, 6)]
            hi = [pt(fl(t), t) for t in (0.0, 0.25, 0.5, 0.75, ts)] + [pt(aB, t) for t in (ts, 0.5, 0.0)]
            win = rounded([pt(S.off(fl(0.05), 0.05, 0.055), 0.05), pt(S.off(fl(0.30), 0.30, 0.040), 0.30), pt(S.off(fl(0.60), 0.60, 0.038), 0.60), pt(S.off(fl(0.84), 0.84, 0.045), 0.84), pt(S.off(aB, 0.85, -0.052), 0.85), pt(S.off(aB, 0.05, -0.052), 0.05)], [0.015, 0, 0, 0.03, 0.02, 0.015], 3)
            cx, hand = R.at_u(0.0), (R.at_u(0.0), 0.800)
        else:
            lo = [(aB, zt(aB)), (aB + 0.004, 0.55), (aB + 0.004, SILL)] + rdoor + [(aD + (aB - aD) * k / 6, zt(aD + (aB - aD) * k / 6)) for k in range(1, 6)]
            hi = [pt(aB, t) for t in (0.0, 0.5, ts)] + [pt(rl(t), t) for t in (ts, 0.6, 0.3, 0.0)]
            win = rounded([pt(S.off(aB, 0.05, 0.052), 0.05), pt(S.off(aB, 0.85, 0.052), 0.85), pt(S.off(rl(0.85), 0.85, -0.060), 0.84), pt(S.off(rl(0.05), 0.05, -0.050), 0.05)], [0.015, 0.02, 0.05, 0.015], 3)
            hand = (R.at_u(-0.875), 0.820)
        lo, hi, win = [side(vlib.shrink(q, gap) if q is not win else q, sg) for q in (lo, hi, win)]
        skin = vlib.panel('dskin', L, lo, [], paint, step=(0.13, 0.10), ref=ref, thick=0.045, lining=m['trim'], rim=paint, even=False)
        frame = vlib.panel('dframe', Gf, hi, [win], paint, step=(0.13, 0.10), ref=gr, thick=0.026, lining=black, rim=black, even=False)
        P.extend([grp(skin, g), grp(frame, g)])
        G.append((vlib.pane('dglass', Gf, win, inset=0.010, step=(0.13, 0.12), ref=gr), 0.36 if front else 0.46, g))
        q = lambda o: P.append(grp(o, gs))
        q(vlib.ribbon('sash', Gf, vlib.shrink(win, -0.009), 0.019, m['gloss'], ref=gr, step=0.08, closed=True, out=0.0022))
        # blacked-out middle pillar, belt moulding
        lb = lin(0.02, 0.90, 5)
        e0 = [pt(S.off(aB, t, (-0.004 if front else 0.004)), t) for t in lb]
        e1 = [pt(S.off(aB, t, (-0.047 if front else 0.047)), t) for t in reversed(lb)]
        q(vlib.panel('sashB', vlib.offset(Gf, 0.0018, gr), side(e0 + e1, sg), [], m['gloss'], step=(0.1, 0.12), ref=gr))
        a0, a1 = (aD0 + 0.01, aB - 0.004) if front else (aB + 0.004, aD - 0.006)
        q(lib.tube('belt', [Gf(sg * a, 0.007) + V(0, sg * 0.003, 0) for a in lin(a0, a1, 9)], 0.0095, 5, m['gloss']))
        P.append(grp(lib.tube('beltin', [Gf(sg * a, 0.0) - V(0, sg * 0.040, 0.004) for a in lin(a0, a1, 6)], 0.012, 4, black), g))
        # handle over its dish
        ha, hz = hand
        dish = rounded([(ha - 0.075, hz - 0.026), (ha + 0.075, hz - 0.026), (ha + 0.075, hz + 0.024), (ha - 0.075, hz + 0.024)], 0.022, 3)
        q(vlib.panel('dish', vlib.offset(L, 0.0014, ref), side(dish, sg), [], m['gap'], step=(0.05, 0.1), ref=ref))
        hp = [vlib.offset(L, d, ref)(sg * (ha + x), hz) for x, d in ((-0.092, 0.006), (-0.075, 0.024), (0.0, 0.032), (0.075, 0.026), (0.096, 0.010))]
        P.append(grp(lib.tube('handle', hp, 0.0125, 6, paint), g))
        # inside: arm rest, pull, window winder panel, pocket
        uc = -0.0 + (0.30 if front else -0.55)
        P.append(grp(vlib.pad('armrest', (0.075, 0.46, 0.06), V(uc, sg * 0.752, 0.70), m['dash'], r=0.02), gs))
        P.append(grp(lib.box('pocket', (0.05, 0.44, 0.12), loc=V(uc, sg * 0.765, 0.40), mat=m['dash'], bev=0.012), gs))
        if front:                                                      # mirror on its foot in the corner of the window
            sail = [pt(S.off(fl(0.03), 0.03, 0.012), 0.03), pt(S.off(fl(0.34), 0.34, 0.012), 0.34), pt(S.off(fl(0.03), 0.03, 0.205), 0.03)]
            q(vlib.panel('sail', vlib.offset(Gf, 0.004, gr), side(sail, sg), [], black, step=0.1, ref=gr, thick=0.016))
            at = Gf(sg * S.off(fl(0.08), 0.08, 0.075), 0.08 * BH)
            c = V(-at.y - 0.005, sg * 0.955, 1.050)
            q(lib.tube('marm', [at, V(-at.y + 0.010, sg * 0.90, 1.010), c + V(0.01, -sg * 0.03, -0.035)], 0.022, 7, black))
            sh = lib.loft('mshell', [[c + V(du, 0, 0) + V(0, sg * 0.098 * k * math.copysign(abs(math.cos(t)) ** 0.7, math.cos(t)), 0.062 * k * math.copysign(abs(math.sin(t)) ** 0.7, math.sin(t))) for t in [2 * math.pi * i / 14 for i in range(14)]]
                                     for du, k in ((0.078, 0.35), (0.066, 0.70), (0.036, 0.94), (-0.010, 1.0), (-0.034, 0.97))], paint, cap0=True, cap1=False, smooth_angle=60)
            vlib.orient(sh, c + V(-0.02, 0, 0))
            q(sh)
            q(lib.new_obj('mback', [c + V(-0.030, 0, 0) + V(0, sg * 0.094 * math.copysign(abs(math.cos(t)) ** 0.7, math.cos(t)), 0.058 * math.copysign(abs(math.sin(t)) ** 0.7, math.sin(t))) for t in [2 * math.pi * i / 14 for i in range(14)]], [tuple(range(14))], m['gloss']))
            vlib.orient(P[-1], ('dir', V(-1, 0, 0)))
            q(lib.new_obj('mglass', [c + V(-0.032, 0, 0) + V(0, sg * 0.084 * math.copysign(abs(math.cos(t)) ** 0.7, math.cos(t)), 0.049 * math.copysign(abs(math.sin(t)) ** 0.7, math.sin(t))) for t in [2 * math.pi * i / 14 for i in range(14)]], [tuple(range(14))], m['mirror']))
            vlib.orient(P[-1], ('dir', V(-1, 0, 0)))
    for sg in (-1, 1):
        door(True, sg)
        door(False, sg)
        # what stands behind the gaps
        P.append(lib.tube('bpost', [V(UB, sg * 0.775, 0.26), V(UB - 0.005, sg * 0.785, 0.70), V(UB - 0.01, sg * 0.765, 0.98), V(-0.200, sg * 0.572, 1.375)], 0.030, 6, m['trim']))
        P.append(lib.box('sillbox', (0.10, 1.85, 0.075), loc=V(-0.10, sg * 0.775, 0.235), mat=paint, bev=0.012))
        P.append(lib.box('tread', (0.05, 1.70, 0.006), loc=V(-0.05, sg * 0.785, 0.2755), mat=black))
        soft(lib.tube('sill', [L(sg * a, 0.215) for a in lin(R.at_u(FA - 0.37), R.at_u(RA + 0.37), 6)], 0.018, 6, black))
        # indicator on the wing, filler flap on the near side
        a = R.at_u(0.965)
        soft(vlib.panel('ind', vlib.offset(L, 0.005, ref), side(rounded([(a - 0.032, 0.800), (a + 0.032, 0.800), (a + 0.032, 0.818), (a - 0.032, 0.818)], 0.007, 2), sg), [], m['amber'], step=0.05, ref=ref, thick=0.006))
        if sg > 0:
            a = R.at_u(-1.40)
            P.append(vlib.ribbon('filler', L, rounded([(a - 0.075, 0.795), (a + 0.075, 0.795), (a + 0.075, 0.930), (a - 0.075, 0.930)], 0.03, 4), 0.004, m['gap'], ref=ref, step=0.06, closed=True, out=0.006)) if not sedan else None

    # ---- joints of the plastic bumpers and the tail gate
    gapm = m['gap']
    for sg in (-1, 1):
        P.append(vlib.ribbon('fjoint', L, side([(R.at_u(FA + 0.31), 0.560), (R.at_u(1.555), 0.615), (R.at_u(1.60), 0.735)], sg), 0.0045, gapm, ref=ref, step=0.03, out=0.007))
        P.append(vlib.ribbon('rjoint', L, side([(R.at_u(RA - 0.34), 0.560), (R.at_u(S.tail + 0.22), 0.640), (R.at_u(S.tail + 0.21), tz[0] + 0.03)], sg), 0.0045, gapm, ref=ref, step=0.03, out=0.007))
    for sg in (-1, 1):
        P.append(vlib.ribbon('gate', L, side(([(H - 0.80, zt(H - 0.80)), (H - 0.80, tz[1] + 0.014), (rs(0.49), tz[1] + 0.014)] if not sedan else [(rs(0.49), zt(H))]) + [(rs(0.485), tz[0] + 0.03), (rs(0.485), 0.66), (rs(0.45), 0.634), (H, 0.634)], sg), 0.0045, gapm, ref=ref, step=0.05, out=0.002))
        if not sedan:
            top_a = [(S.off(H - 0.80, t, 0.0), t * BH) for t in (0.90, 0.6, 0.3, 0.0)]
            P.append(vlib.ribbon('gate2', Gf, side(top_a, sg), 0.0045, gapm, ref=gr))
    # spoiler lip over the hatch, high stop lamp, wipers, aerial
    if not sedan:
        lip = lambda x, k: S.roof(H + x if x <= 0 else x - H, 0.10 * (1 - k)) + V(-0.075 * k, 0, -0.012 * k * k)
        P.append(vlib.grid('spoiler', lip, lin(-0.62, 0.62, 14), [0, 0.35, 0.7, 1.0], paint, ref=V(-1.4, 0, 1.0), thick=0.014, lining=black, rim=paint, even=False))
        soft(lib.box('stop3', (0.20, 0.012, 0.016), loc=lip(0.0, 0.8) + V(-0.020, 0, -0.012), mat=m['red'], bev=0.004))
        w0 = Gr(0.0, 0.085 * BH)
        soft(lib.tube('rwiper', [w0 + V(-0.03, 0, -0.01), vlib.offset(Gr, 0.022, gr)(0.03, 0.16 * BH), vlib.offset(Gr, 0.014, gr)(0.34, 0.24 * BH)], 0.006, 5, m['gloss']))
        soft(lib.cyl('rwhub', 0.020, 0.03, loc=w0 + V(-0.02, 0, -0.012), mat=m['gloss'], axis='Y', segs=10))
    else:
        soft(lib.box('stop3', (0.22, 0.02, 0.014), loc=Gr(0.0, 0.12 * BH) + V(0.03, 0, 0.0), mat=m['red']))
    for s, e, t1 in ((0.10, 0.62, 0.30), (-0.46, 0.05, 0.34)):         # wipers parked along the screen
        g = vlib.offset(Gf, 0.020, gr)
        a0 = aA * (2 / math.pi) * math.asin(min(1, abs(s) / S.pA_s) ** 1.2) * (1 if s >= 0 else -1)
        a1 = aA * (2 / math.pi) * math.asin(min(1, abs(e) / S.pA_s) ** 1.2) * (1 if e >= 0 else -1)
        soft(lib.tube('warm', [g(a0, 0.005), g(a0 + (a1 - a0) * 0.45, 0.075 * BH)], 0.0065, 5, m['gloss']))
        soft(lib.tube('wblade', [vlib.offset(Gf, 0.010, gr)(a0 + (a1 - a0) * k, (0.055 + 0.045 * k) * BH) for k in lin(-0.05, 1.0, 5)], 0.0055, 5, m['gloss']))
    au = -1.12 if not sedan else -0.80
    P.append(lib.tube('aerial', [V(au, 0, S.zroof(au) - 0.005), V(au - 0.03, 0, S.zroof(au) + 0.022)], 0.010, 6, m['gloss'], r_end=0.006))
    P.append(lib.tube('aerial2', [V(au - 0.03, 0, S.zroof(au) + 0.020), V(au - 0.115, 0, S.zroof(au) + 0.090)], 0.003, 4, m['gloss']))

    # ---- lamps
    for sg in (-1, 1):
        lp = side(lamp, sg)
        soft(vlib.tunnel('hwall', L, lp, 0.0, -0.075, m['gloss'], ref=ref, step=0.10))
        soft(vlib.panel('hback', vlib.offset(L, -0.070, ref), vlib.shrink(lp, -0.004), [], lib.solid('car_bezel', '#2b2d30', 0.3, 0.5), step=(0.12, 0.10), ref=ref))
        for a, z, r in ((hs(0.545), 0.703, 0.036), (hs(0.70), 0.733, 0.030)):
            c, n = L(sg * a, z), vlib.normal(L, sg * a, z)
            n = n if n.dot(c - ref) > 0 else -n
            n = (n * 0.35 + V(1, 0, 0) * 0.65).normalized()
            q = n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
            for nm, prof, mt in (('bowl', [(r * 0.30, -0.050), (r * 0.72, -0.038), (r, -0.012), (r * 1.08, -0.010), (r * 1.10, -0.020)], m['refl']), ('bulb', [(r * 0.62, -0.045), (r * 0.60, -0.028), (r * 0.42, -0.017), (0.0, -0.013)], m['lens'])):
                o = lib.lathe(nm, prof, 12, mt, axis='Z', cap=False, smooth_angle=50)
                o.data.transform(Matrix.Translation(c - V(0.018, 0, 0)) @ q)
                vlib.orient(o, ('dir', n))
                soft(o)
        a = R.at_u(1.635)
        soft(vlib.panel('hind', vlib.offset(L, -0.030, ref), side(rounded([(a - 0.05, 0.742), (a + 0.075, 0.776), (a + 0.06, 0.794), (a - 0.055, 0.768)], 0.008, 2), sg), [], m['amber'], step=0.06, ref=ref))
        G.append((vlib.pane('hlens', L, lp, inset=0.002, step=(0.09, 0.08), ref=ref), 0.07, G_SOFT))
        soft(vlib.ribbon('hline', L, vlib.shrink(lp, -0.001), 0.005, gapm, ref=ref, closed=True, step=0.08))
        # fog lamp pocket
        fp = side(fog, sg)
        soft(vlib.tunnel('fwall', L, fp, 0.0, -0.04, black, ref=ref, step=0.10))
        soft(vlib.panel('fback', vlib.offset(L, -0.038, ref), vlib.shrink(fp, -0.004), [], black, step=(0.12, 0.10), ref=ref))
        c = L(sg * hs(0.655), 0.335) - V(0.028, 0, 0)
        soft(lib.cyl('fogring', 0.036, 0.022, loc=c, mat=m['gloss'], axis='Y', segs=16))
        soft(lib.cyl('fog', 0.029, 0.010, loc=c + V(0.012, 0, 0), mat=m['lens'], axis='Y', segs=16))
        # tail lamps: red over the corner, amber and clear strips
        tl = side(tail, sg)
        soft(vlib.panel('tback', vlib.offset(L, -0.012, ref), vlib.shrink(tl, -0.004), [], gapm, step=(0.12, 0.1), ref=ref))
        h3 = (tz[1] - tz[0])
        za, zb_ = tz[0] + h3 * 0.36, tz[0] + h3 * 0.60
        for nm, z0, z1, mt in (('tred', zb_ + 0.003, 2.0, m['red']), ('tamb', za + 0.003, zb_ - 0.003, m['amber']), ('twhite', 0.0, za - 0.003, m['white'])):
            poly = clip(vlib.shrink(tail, 0.003), z0, z1)
            inner = rs(0.60)
            if nm != 'tred':
                left_, right_ = clip_a(poly, inner, False), clip_a(poly, inner, True)
                for part, mt2 in ((left_, m['red']), (right_, mt)):
                    if len(part) > 2:
                        soft(vlib.panel(nm, vlib.offset(L, 0.003, ref), side(part, sg), [], mt2, step=(0.07, 0.07), ref=ref, thick=0.012))
            else:
                soft(vlib.panel(nm, vlib.offset(L, 0.004, ref), side(poly, sg), [], mt, step=(0.07, 0.07), ref=ref, thick=0.012))
        c = L(sg * rs(0.60), 0.335)
        soft(lib.box('reflector', (0.12, 0.012, 0.028), loc=c + V(-0.002, 0, 0), mat=m['red'], bev=0.004, rot=(0, 0, -sg * 0.10)))

    # ---- grille and lower intake
    for nm, hole, zs, mt in (('grille', grille, (0.575, 0.603, 0.631, 0.659), m['metal']), ('intake', intake, (0.292, 0.322, 0.352), m['mesh'])):
        soft(vlib.tunnel(nm + 'wall', L, hole, 0.0, -0.06, black, ref=ref, step=0.12))
        soft(vlib.panel(nm + 'back', vlib.offset(L, -0.055, ref), vlib.shrink(hole, -0.004), [], m['mesh'], step=(0.2, 0.2), ref=ref))
        half = max(a for a, z in hole)
        for z in zs:
            w_ = half - 0.012 - (0.02 if nm == 'grille' else 0.05) * abs(z - hole[0][1]) / 0.12 * (0 if nm == 'grille' else 1)
            pts = [vlib.offset(L, -0.016, ref)(a, z) for a in lin(-w_, w_, 10)]
            soft(lib.tube(nm + 'bar', pts, 0.0065, 4, mt))
        for a in lin(-half * 0.8, half * 0.8, 7 if nm == 'intake' else 9):
            z0_, z1_ = min(z for _, z in hole) + 0.004, max(z for _, z in hole) - 0.004
            soft(lib.tube(nm + 'rib', [vlib.offset(L, -0.024, ref)(a, z0_), vlib.offset(L, -0.024, ref)(a, z1_)], 0.0045, 4, m['mesh']))
    soft(vlib.ribbon('gchrome', L, vlib.shrink(grille, -0.006), 0.013, m['chrome'], ref=ref, closed=True, step=0.10, out=0.004))
    badge = lib.lathe('badge', [(0.050, 0.0), (0.050, 0.008), (0.040, 0.013), (0.030, 0.010), (0.0, 0.012)], 20, m['chrome'], axis='Z', cap=False)
    badge.data.transform(Matrix.Diagonal((1.0, 0.62, 1.0, 1.0)))
    b2 = lib.dup(badge)
    c = L(0, 0.622)
    badge.data.transform(Matrix.Translation(c - V(0.004, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    soft(vlib.orient(badge, ('dir', V(1, 0, 0))))
    zb = 0.935 if not sedan else 0.915
    c = L(H, zb)
    b2.data.transform(Matrix.Translation(c + V(-0.001, 0, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'))
    soft(vlib.orient(b2, ('dir', V(-1, 0, 0))))

    # ---- number plates, garnish, exhaust
    zf = 0.470
    uf = -L(0, zf).y
    fpl = lib.box('fplate', (0.50, 0.012, 0.115), loc=V(uf + 0.014, 0, zf))
    lib.set_material(fpl, plate_mat('car_fplate_m', 'KA 05 MN 2213' if not sedan else 'KA 41 P 6620', 0.50, 0.115, uf + 0.014, zf, 'F'))
    soft(fpl)
    zr = 0.805 if not sedan else 0.785
    ur = min(-L(H, zr + d).y for d in (-0.06, 0.06))
    soft(lib.box('rplateback', (0.54, 0.030, 0.150), loc=V(ur + 0.010, 0, zr), mat=black, bev=0.006))
    rpl = lib.box('rplate', (0.50, 0.010, 0.115), loc=V(ur - 0.010, 0, zr))
    lib.set_material(rpl, plate_mat('car_rplate_m', 'KA 05 MN 2213' if not sedan else 'KA 41 P 6620', 0.50, 0.115, ur - 0.010, zr, 'B'))
    soft(rpl)
    zg = zr + 0.098
    soft(lib.tube('garnish', [vlib.offset(L, 0.006, ref)(a - H if a > 0 else H + a, zg) for a in lin(-0.36, 0.36, 9)], 0.011, 6, m['chrome']))
    soft(vlib.panel('rlower', vlib.offset(lambda a, z: L(a - H if a > 0 else H + a, z), 0.009, V(-1.0, 0, 0.6)), rounded([(-0.52, 0.262), (0.52, 0.262), (0.44, 0.375), (-0.44, 0.375)], 0.03, 3), [], black, step=(0.07, 0.05), ref=V(-1.0, 0, 0.6), thick=0.010))
    P.append(lib.tube('exhaust', [V(-1.45, -0.42, 0.22), V(S.tail + 0.06, -0.42, 0.215)], 0.024, 10, m['metal']))
    P.append(lib.cyl('muffler', 0.075, 0.40, loc=V(-1.62, -0.38, 0.245), mat=m['under'], axis='X', segs=12, rot=(0, 0, 0)))

    # ---- underneath
    P.append(lib.box('pan', (1.46, 1.72, 0.05), loc=V(-0.045, 0, 0.215), mat=m['under']))
    P.append(lib.box('panf', (1.02, 0.86, 0.05), loc=V(1.24, 0, 0.235), mat=m['under']))
    P.append(lib.box('panr', (1.02, 0.90, 0.05), loc=V(RA - 0.02, 0, 0.260), mat=m['under']))
    for uc in (FA, RA):
        for sg in (-1, 1):
            P.append(vlib.well('liner', uc, zc, 0.362, sg, 0.508, lambda u, z: abs(L(R.at_u(u), z).x) - 0.010, -24, 204, 14, m['under']))
            P.append(lib.box('wellwall', (0.012, 0.74, 0.50), loc=V(uc, sg * 0.512, 0.46), mat=m['under']))
        P.append(lib.cyl('axle', 0.028, 1.40, loc=V(uc, 0, RT), mat=m['metal'], axis='X', segs=8))

    # ---- inside
    P.append(lib.box('floor', (1.50, 2.10, 0.03), loc=V(-0.12, 0, 0.285), mat=m['dark']))
    P.append(lib.box('firewall', (1.46, 0.03, 0.62), loc=V(0.80, 0, 0.58), mat=m['dark']))
    for sg in (-1, 1):                                                 # kick panels between the dash and the hinge posts
        P.append(lib.box('kick', (0.05, 0.22, 0.68), loc=V(0.685, sg * 0.775, 0.60), mat=m['trim']))
    P.append(lib.box('tunnel', (0.22, 1.50, 0.16), loc=V(0.0, 0, 0.36), mat=m['dark'], bev=0.03))
    dash = [(0.92, 0.925), (0.66, 0.955), (0.50, 0.935), (0.445, 0.880), (0.455, 0.800), (0.52, 0.700), (0.60, 0.620), (0.80, 0.600)]
    sec = [[V(u - 0.06 * k * k + 0.02, s, z) for u, z in dash] for s, k in ((-0.755, 1.0), (-0.50, 0.55), (0.0, 0.0), (0.50, 0.55), (0.755, 1.0))]
    soft(lib.loft('dash', sec, m['dash'], cap0=True, cap1=True, smooth_angle=50))
    soft(vlib.pad('binnacle', (0.34, 0.16, 0.09), V(0.50, -0.36, 0.960), m['dash'], r=0.035))
    face = Proj(0.3, 0.6, -0.60, 0.20, 0.60, 1.0)
    c = face.canvas('B', 700, bg=Mat('#0d0e10', 0.3))
    for s in (-0.43, -0.29):
        c.ellipse(s, 0.955, 0.052, 0.036, Mat('#c9c9c2', 0.4))
        c.ellipse(s, 0.955, 0.048, 0.032, Mat('#101114', 0.3))
        c.line(s, 0.955, s + 0.030, 0.968, Mat('#d8431f', 0.4), 0.004)
    c.rect(-0.11, 0.80, 0.11, 0.875, Mat('#1b2126', 0.1), r=0.008)
    c.text(0.0, 0.838, 'FM 94.3', 0.024, Mat('#7fb4c9', 0.3), font='arialb')
    c.rect(-0.11, 0.715, 0.11, 0.780, Mat('#191a1c', 0.5), r=0.006)
    for s in (-0.07, 0.0, 0.07):
        c.ellipse(s, 0.748, 0.021, 0.021, Mat('#8d8f92', 0.4))
        c.ellipse(s, 0.748, 0.016, 0.016, Mat('#1d1e20', 0.5))
    fm = lib.proj_material('car_face', face, {'B': c.save('car_face')}, uv_weight=1.6)
    soft(lib.box('clocks', (0.27, 0.010, 0.072), loc=V(0.418, -0.36, 0.957), mat=fm))
    soft(lib.box('radio', (0.24, 0.03, 0.20), loc=V(0.470, 0.0, 0.790), mat=fm, rot=(math.radians(8), 0, 0)))
    # steering wheel on the right: this is India
    ring_ = [(0.185 * math.cos(t), 0.185 * math.sin(t)) for t in [2 * math.pi * i / 28 for i in range(28)]]
    tilt = math.radians(24)
    wc = V(0.335, -0.36, 0.905)
    wp = lambda x, y, d=0.0: wc + V(y * math.sin(tilt) + d * math.cos(tilt), x, y * math.cos(tilt) - d * math.sin(tilt))
    soft(lib.tube('steer', [wp(x, y) for x, y in ring_], 0.0145, 6, m['dash'], closed=True))
    soft(vlib.pad('boss', (0.15, 0.05, 0.11), wp(0, -0.005, 0.02), m['dash'], r=0.022, rot=(-tilt, 0, 0)))
    for x, y in ((0.175, 0.01), (-0.175, 0.01), (0.0, -0.175)):
        soft(lib.tube('wspoke', [wp(x * 0.35, y * 0.35, 0.02), wp(x, y)], 0.012, 5, m['dash']))
    P.append(lib.tube('column', [wp(0, 0, 0.03), wp(0, 0, 0.30)], 0.024, 8, m['metal']))
    soft(vlib.pad('gaiter', (0.10, 0.12, 0.10), V(0.24, 0, 0.47), m['dash'], r=0.035))
    P.append(lib.tube('lever', [V(0.24, 0, 0.50), V(0.215, 0, 0.64)], 0.008, 6, m['bolt']))
    soft(lib.lathe('knob', [(0.0, -0.028), (0.020, -0.020), (0.026, 0.0), (0.018, 0.022), (0.0, 0.028)], 10, m['dash'], axis='Z', loc=V(0.215, 0, 0.655), cap=False))
    P.append(lib.tube('handbrake', [V(-0.12, 0.0, 0.47), V(0.06, 0.0, 0.53)], 0.013, 6, m['bolt']))
    P += seat(0.02, -0.355, m)
    P += seat(0.02, 0.355, m)
    soft(vlib.pad('rcushion', (1.26, 0.50, 0.17), V(-0.79, 0, 0.50), m['seat'], r=0.05, rot=(math.radians(-6), 0, 0)))
    soft(vlib.pad('rsquab', (1.24, 0.14, 0.60), V(-1.09, 0, 0.81), m['seat'], r=0.05, rot=(math.radians(-19), 0, 0)))
    P.append(lib.box('rframe', (1.20, 0.03, 0.62), loc=V(-1.165, 0, 0.77), mat=m['dark'], rot=(math.radians(-19), 0, 0)))
    for s in (-0.36, 0.36):
        soft(vlib.pad('rhead', (0.25, 0.08, 0.13), V(-1.205, s, 1.13), m['seat'], r=0.035, rot=(math.radians(-12), 0, 0)))
    soft(lib.box('shelf', (1.28, 0.46 if not sedan else 0.30, 0.02), loc=V(-1.47 if not sedan else -1.30, 0, 1.005 if not sedan else 0.995), mat=m['dark']))
    P.append(lib.box('bootfloor', (1.10, 0.62, 0.03), loc=V(-1.52, 0, 0.42), mat=m['dark']))
    p = Gf(0, 0.86 * BH)
    soft(vlib.pad('imirror', (0.22, 0.035, 0.065), p + V(-0.075, 0, -0.02), m['dash'], r=0.016))
    soft(lib.box('imglass', (0.195, 0.004, 0.048), loc=p + V(-0.0935, 0, -0.02), mat=m['mirror']))
    soft(lib.tube('imstalk', [p + V(-0.012, 0, 0.004), p + V(-0.06, 0, -0.012)], 0.007, 5, m['dash']))
    for s in (-0.33, 0.33):
        soft(vlib.pad('visor', (0.38, 0.15, 0.018), V(0.02, s, 1.395), m['head'], r=0.008, rot=(math.radians(-12), 0, 0)))
    # a marigold string or a hanging lemon-and-chilli would be too much; a tissue box is in every one
    soft(lib.box('tissues', (0.23, 0.12, 0.07), loc=V(-1.38 if not sedan else -1.28, 0.30, 1.052 if not sedan else 1.040), mat=lib.solid('car_tissue', '#4c7f8f', 0.7)))

    # ---- wheels
    for uc in (FA, RA):
        for sg in (-1, 1):
            P += vlib.moves(alloy(uc, sg * 0.755, sg, m), 1.0 if uc == FA else 0.0)
    return P, G


def clip(poly, z0, z1):
    for z, keep in ((z0, 1), (z1, -1)):
        out = []
        for i in range(len(poly)):
            p, q = poly[i - 1], poly[i]
            a, b = (p[1] - z) * keep, (q[1] - z) * keep
            if (a >= 0) != (b >= 0):
                t = a / (a - b)
                out.append((p[0] + (q[0] - p[0]) * t, z))
            if b >= 0:
                out.append(q)
        poly = out
    return poly


def clip_a(poly, a, above):
    return [(p[1], p[0]) for p in clip([(q[1], q[0]) for q in poly], a if above else -99, 99 if above else a)]


# ------------------------------------------------------------------------------------------------ other poses
def hinge(sg, deg):
    h = Matrix.Translation(V(0.735, sg * 0.825, 0))
    return h @ Matrix.Rotation(math.radians(-sg * deg), 4, 'Z') @ h.inverted()


MID = dict(ratio=0.10, error=0.010,
           keep='spoke|bowl|hind|tred|tamb|twhite|ind|fog|fplate|rplate|badge|mshell|handle|dish|stop3|reflector|headrest|marm|gate|gate2|filler|fjoint|rjoint',
           drop='wire|bolt|caliper|brake|axle|muffler|panf|panr|rail|hrpost|seatframe|gaiter|lever|knob|handbrake|imglass|imstalk|grate|pocket|tread|column|boss|wspoke|clocks|radio|visor|tissues|sillbox|bootfloor|wellwall|firewall|tunnel|kick|beltin|armrest|mglass|intakerib|grillerib|warm|rwhub|aerial2|bpost')


def variants(target, panes):
    """car_open and car_burnt: geometry only, on the hatchback's atlas."""
    o, g = lib.dup(target, 'car_open'), lib.dup(panes, 'car_open_glass')
    for q in (o, g):
        lib.pose_groups(q, {G_DOOR_L: hinge(1, 62), G_TRIM_L: hinge(1, 62), G_DOOR_R: hinge(-1, 46), G_TRIM_R: hinge(-1, 46)})
    lib.export_mid(o, os.path.join(lib.OUT, 'car_open_mid.glb'), MID)
    lib.export_nodes(os.path.join(lib.OUT, 'car_open.glb'), [(o, (0, 0, 0)), (g, (0, 0, 0))])
    b = lib.take_groups(target, {0, G_DOOR_L, G_DOOR_R, G_BONNET}, 'car_burnt')
    drop = Matrix.Translation(V(0, 0, -(RT - 0.206)))
    h = Matrix.Translation(V(0.95, 0, 0.94))
    pop = h @ Matrix.Rotation(math.radians(9), 4, 'X') @ Matrix.Rotation(math.radians(1.5), 4, 'Y') @ h.inverted()
    lib.pose_groups(b, {G_DOOR_L: hinge(1, 24), G_BONNET: pop})
    b.data.transform(drop)
    lib.export_mid(b, os.path.join(lib.OUT, 'car_burnt_mid.glb'), MID)
    lib.export_nodes(os.path.join(lib.OUT, 'car_burnt.glb'), [(b, (0, 0, 0))])


def make(name, kind):
    bk = lib.Baker(name, tex=1024, orm=512, ao_dist=0.45, tinted=True, lod_tex=256)
    parts, panes = build(kind)
    bk.add(*parts)
    for g, a, grp in panes:
        bk.glass(g, alpha=a, grp=grp)
    return bk.finish(lod=lambda: build(kind, lod=True), variants=variants if kind == 'hatch' else None, mid=MID)


PROPS = {'car_hatchback': lambda: make('car_hatchback', 'hatch'), 'car_sedan': lambda: make('car_sedan', 'sedan')}
