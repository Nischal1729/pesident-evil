"""
`auto_rickshaw`: the four-stroke rear-engined three-wheeler every Bengaluru street is full of, in the city's gas livery:
green body, yellow cowl and belt, yellow rexine hood. Measured from side, front and rear photographs of real ones (Wikimedia
Commons, looked at only): 2630 x 1300 x 1690 mm, wheelbase 2000, 4.00-8 tyres. What makes it one: the screen leans back 17
degrees and its top stands 25 cm behind the front axle; the hood is a taut flat sheet with a fold along the eaves and a slope
at the back, not a cushion; single lamp on a deep front mudguard; black cover down the nose; round scoop of a doorway between
the battery box and the tail; ribs pressed into the flanks; engine lid with two columns of louvres; yellow bumper, wide flaps.
Vehicle frame (u forward, s left, z up).

Two things move per vehicle in the game (src/world/Props.ts, attribute `_st`): 1 = what turns with the handlebar, 0.5 = the
engine lid, hinged along its upper edge.
"""
import math
import random
from mathutils import Vector
import lib
import vlib
from lib import V, Mat, Proj
from vlib import curve, lin, rect, rounded
from two_wheelers import plate_mat

FW, RW, RT = 1.07, -0.93, 0.203
GREEN, YELLOW, HOOD = '#146f49', '#eba31a', '#efcd44'
BELT = 0.945          # green below, yellow above on the cowl
BAND = 0.812          # the same at the rear body
TOP = 0.905           # upper edge of the rear body
STEER = ((0.90, 0.62), (-0.4226, 0.9063))       # a point of the steering axis and its direction (u, z): also in Props.ts
LID = (-1.248, 0.868)                           # hinge line of the engine lid (u, z)


def M(c, rough=0.4, metal=0.0, tint=0.0):
    return Mat(c, rough, metal, tint)


# ------------------------------------------------------------------------------------------------ the sheet metal
# centre line of the cowl from the edge of the floor round the chin and up the screen to the roof
NOSE = [(0.53, 0.235), (0.665, 0.256), (0.765, 0.300), (0.845, 0.370), (0.915, 0.470), (0.975, 0.580), (1.018, 0.700), (1.036, 0.830), (1.030, 0.945), (0.998, 1.060), (0.985, 1.095), (0.925, 1.300), (0.845, 1.565), (0.815, 1.640)]
_b = [0.0]
for _i in range(1, len(NOSE)):
    _b.append(_b[-1] + math.dist(NOSE[_i], NOSE[_i - 1]))
NB = _b[-1]
UB, ZB, BZ = curve([(b, p[0]) for b, p in zip(_b, NOSE)]), curve([(b, p[1]) for b, p in zip(_b, NOSE)]), curve([(p[1], b) for b, p in zip(_b, NOSE)])
UR = curve([(0.235, 0.522), (0.50, 0.535), (0.90, 0.566), (1.20, 0.602), (1.60, 0.668), (1.64, 0.674)])      # rear edge, the driver's door
WF = curve([(0.235, 0.385), (0.30, 0.430), (0.42, 0.482), (0.60, 0.527), (0.80, 0.556), (0.95, 0.566), (1.12, 0.562), (1.35, 0.538), (1.57, 0.490), (1.64, 0.470)])
SQ = curve([(0.235, 2.0), (0.60, 2.35), (0.95, 2.7), (1.12, 3.1), (1.64, 3.3)])        # how square the plan is


def _plan(a, w, d, n):
    c, s = math.cos(a), math.sin(a)
    return math.copysign(abs(s) ** (2 / n), s) * w, max(0.0, c) ** (2 / n) * d


_ang = [math.pi / 2 * (k / 400) ** 1.0 for k in range(401)]
_arc = [0.0]
for _i in range(1, 401):
    _arc.append(_arc[-1] + math.dist(_plan(_ang[_i], 0.555, 0.37, 2.9), _plan(_ang[_i - 1], 0.555, 0.37, 2.9)))


def _turn(t):
    """t 0 … 1 (share of the way round to the door edge, by length) -> angle"""
    x, lo, hi = min(1.0, abs(t)) * _arc[-1], 0, 400
    while hi - lo > 1:
        m = (lo + hi) // 2
        lo, hi = (m, hi) if _arc[m] <= x else (lo, m)
    f = (x - _arc[lo]) / max(1e-9, _arc[hi] - _arc[lo])
    return math.copysign(_ang[lo] + (_ang[hi] - _ang[lo]) * f, t)


def cowl(t, b):
    """t -1 … 1 round the front from the right door edge to the left one, b along the centre line from the floor up."""
    z = ZB(b)
    z -= 0.034 * max(0.0, (z - 1.575) / 0.065) * t ** 4          # the forehead drops to the corners, under the hood
    s, d = _plan(_turn(t), WF(z), UB(b) - UR(z), SQ(z))
    return V(UR(z) + d, s, z)


def cz(t, z):
    return (t, BZ(z))


def t_at(val, z, axis=1):
    """t > 0 where the cowl passes s = val (axis 1) or u = val (axis 0) at the height z."""
    lo, hi = 0.0, 1.0
    b = BZ(z)
    for _ in range(40):
        m = (lo + hi) / 2
        p = cowl(m, b)
        if (p.x < val) if axis else (-p.y > val):
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


class Path:
    """Plan curve by arc length, measured from its middle."""

    def __init__(self, pts):
        self.p = [Vector(q) for q in pts]
        self.l = [0.0]
        for i in range(1, len(self.p)):
            self.l.append(self.l[-1] + (self.p[i] - self.p[i - 1]).length)
        self.half = self.l[-1] / 2

    def __call__(self, a):
        x = max(0.0, min(self.l[-1], a + self.half))
        i = 1
        while i < len(self.l) - 1 and self.l[i] < x:
            i += 1
        f = (x - self.l[i - 1]) / max(1e-9, self.l[i] - self.l[i - 1])
        return self.p[i - 1].lerp(self.p[i], f)

    def at_u(self, u, side):
        """arc length where the curve passes u on that side (+1 left)"""
        best = min((abs(q.x - u) + (0 if q.y * side > 0.3 else 9), k) for k, q in enumerate(self.p))[1]
        lo, hi = (0.0, self.half) if self(-self.half).y * side > 0 else (self.half, self.l[-1])
        f = lambda x: self(x - self.half).x - u
        for _ in range(40):
            m = (lo + hi) / 2
            if (f(lo) > 0) == (f(m) > 0):
                lo = m
            else:
                hi = m
        return (lo + hi) / 2 - self.half if best is not None else 0.0


def ushape(u0, u1, w, r):
    c = [(u0, w), (u1, w), (u1, -w), (u0, -w)]
    return [c[0]] + vlib.rounded([c[0], c[1], c[2], c[3]], [0, r, r, 0], 5)[1:-1] + [c[3]]


TUB = Path(ushape(-0.10, -1.250, 0.612, 0.085))


def tub(a, z):
    p = TUB(a)
    k = 1.0 - 0.016 * max(0.0, (0.62 - z) / 0.2) ** 1.5
    return V(-1.0 + (p.x + 1.0) * k, p.y * (1.0 - 0.016 * max(0.0, (0.60 - z) / 0.2)), z)


BACK = Path(ushape(-0.685, -1.252, 0.624, 0.13))
BULGE = curve([(0.89, 1.000), (0.95, 1.006), (1.15, 1.004), (1.36, 0.990), (1.50, 0.962)])


def back(a, z):
    """The canvas closing the tail, drawn in a little between its hems."""
    p, k = BACK(a), BULGE(z)
    if z > 1.30:                                                  # it ends under the hood, which comes down low at the tail
        z = 1.30 + (z - 1.30) * (1 - 0.64 * max(0.0, min(1.0, (-0.93 - p.x) / 0.12)))
    w = 0.0035 * math.sin(a * 9.0) * math.sin((z - 0.89) / 0.56 * math.pi) + (0.005 * math.sin(a * 21.0) if z < 0.90 else 0.0)
    return V(-1.0 + (p.x + 1.0) * (1 + (k - 1) * 2.2 if p.x < -1.0 else 1.0) - (w if p.x < -1.2 else 0), p.y * k + (math.copysign(w, p.y) if p.x > -1.2 else 0), z)


HOODW = curve([(0.725, 0.520), (0.60, 0.560), (0.40, 0.594), (0.0, 0.612), (-0.95, 0.630), (-1.10, 0.628), (-1.20, 0.618), (-1.262, 0.606)])
CROWN = curve([(0.725, 1.652), (0.60, 1.668), (0.30, 1.680), (-0.40, 1.688), (-0.95, 1.684), (-1.02, 1.664), (-1.12, 1.585), (-1.20, 1.480), (-1.245, 1.402), (-1.262, 1.374)])
HEM = curve([(0.725, 1.500), (0.50, 1.486), (0.0, 1.474), (-0.70, 1.462), (-0.92, 1.452), (-0.985, 1.392), (-1.05, 1.378), (-1.262, 1.370)])
# half of the roof's section: share of the width, share of the height between hem and crown
SEC = [(1.000, 0.00), (1.000, 0.20), (0.985, 0.44), (0.955, 0.66), (0.905, 0.825), (0.830, 0.925), (0.700, 0.972), (0.440, 0.992), (0.0, 1.0)]
SEC2 = [(1.000, 0.00), (0.992, 0.20), (0.968, 0.40), (0.930, 0.58), (0.875, 0.735), (0.795, 0.865), (0.665, 0.955), (0.430, 0.992), (0.0, 1.0)]        # the same where the roof slopes to the tail
SEC, SEC2 = (S + [(-a, b) for a, b in reversed(S[:-1])] for S in (SEC, SEC2))
HOOPS = (0.30, -0.17, -0.64)


def hood(u, i):
    """i 0 … 16 along SEC from the left hem over the roof to the right hem"""
    k = max(0, min(15, int(math.floor(i))))
    f = i - k
    w = max(0.0, min(1.0, (-0.93 - u) / 0.22))
    a, b = ((SEC[k][j] + (SEC[k + 1][j] - SEC[k][j]) * f) * (1 - w) + (SEC2[k][j] + (SEC2[k + 1][j] - SEC2[k][j]) * f) * w for j in (0, 1))
    near = min(abs(u - h) for h in HOOPS)
    sag = 0.017 * min(1.0, near / 0.235) ** 1.4 if -0.9 < u < 0.55 else 0.0          # the sheet sinks a little between the hoops
    h = CROWN(u) - HEM(u)
    return V(u, a * (HOODW(u) - 0.25 * sag), HEM(u) + b * h - sag * b)


# ------------------------------------------------------------------------------------------------ paint
def scuffs(c, R, a0, b0, a1, b1, n, cols, long=0.07, width=0.0016, lie=0.25):
    """Scratches and rubbed streaks: short thin strokes, mostly along the vehicle."""
    for _ in range(n):
        a, b = R.uniform(a0, a1), R.uniform(b0, b1)
        l, d = R.uniform(0.25, 1.0) * long, R.gauss(0, lie)
        c.line(a, b, a + l * math.cos(d), b + l * math.sin(d), R.choice(cols), width * R.uniform(0.6, 1.5))


def chips(c, R, pts, n, cols, size=0.006, spread=0.01):
    """Paint knocked off along an edge: small irregular spots near a line."""
    for _ in range(n):
        i = R.randrange(len(pts) - 1)
        f = R.random()
        a, b = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f + R.gauss(0, spread), pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f + R.gauss(0, spread)
        k = R.uniform(0.4, 1.0) * size
        c.poly([(a + k * R.uniform(0.5, 1.3) * math.cos(q), b + k * R.uniform(0.3, 1.0) * math.sin(q)) for q in (0.2, 1.3, 2.4, 3.4, 4.6, 5.5)], R.choice(cols))


DOOR = [(-0.683, TOP), (-0.650, 0.862), (-0.604, 0.805), (-0.560, 0.720), (-0.530, 0.610), (-0.498, 0.505), (-0.445, 0.425), (-0.370, 0.375), (-0.290, 0.352), (-0.130, 0.348)]


def livery(proj):
    T = 0.30            # how much of a vehicle's own tint the painted sheet takes
    green, yellow, black = M(GREEN, 0.30, 0, T), M(YELLOW, 0.30, 0, T), M('#141414', 0.5)
    dkg, ltg, white = M('#0b4a30', 0.4), M('#2f8a63', 0.3), M('#e6e3d8', 0.42)
    primer, steel, rubg = M('#6d5a4a', 0.75), M('#84817a', 0.55, 0.3), M('#3d8a68', 0.45)
    R = random.Random(41)
    views = {}
    for view in ('L', 'R'):
        c = proj.canvas(view, 320, bg=green)
        c.rect(0.40, BELT, 1.40, 1.80, yellow)
        c.rect(0.40, BELT - 0.020, 1.40, BELT + 0.002, black)
        c.rect(0.40, BELT - 0.007, 1.40, BELT - 0.003, white)
        c.rect(0.40, BELT - 0.016, 1.40, BELT - 0.012, white)
        c.rect(-1.262, BAND, -0.40, 1.00, yellow)
        c.rect(-1.262, BAND - 0.006, -0.40, BAND + 0.002, black)
        c.rect(-1.40, 0.30, -1.266, 0.46, M('#d9a51d', 0.4))                    # end of the bumper
        scuffs(c, R, -1.22, 0.42, -0.62, 0.80, 34, [ltg, rubg, dkg, dkg], width=0.0012)
        scuffs(c, R, 0.56, 0.30, 0.95, 0.90, 24, [ltg, rubg, dkg, dkg], lie=0.9, width=0.0012)
        scuffs(c, R, 0.56, 0.96, 0.90, 1.10, 14, [M('#f5c463', 0.4), M('#b87a10', 0.5)], lie=0.6)
        chips(c, R, DOOR[1:], 46, [primer, steel, dkg], 0.007, 0.006)
        chips(c, R, [(0.53, 0.25), (0.545, 0.6), (0.575, 0.92)], 26, [primer, dkg, steel], 0.007, 0.007)
        chips(c, R, [(-1.22, 0.42), (-1.24, 0.75)], 18, [primer, steel], 0.008, 0.008)
        c.text(-0.905, 0.777, 'SEATING CAPACITY 3+1', 0.023, white, font='arialb')
        # permit plate and a round badge on the belt
        c.rect(-1.190, 0.826, -1.030, 0.893, M('#dedcd2', 0.35), r=0.005)
        c.text(-1.110, 0.873, 'DL 4721', 0.022, black, font='arialb')
        c.text(-1.110, 0.845, 'BENGALURU', 0.016, M('#1d3f8c', 0.35), font='arialb')
        c.ellipse(-0.985, 0.858, 0.020, 0.020, M('#9a9c9c', 0.3, 0.8))
        c.ellipse(-0.985, 0.858, 0.014, 0.014, M('#c9551c', 0.25))
        # gas mark low on the cowl
        g = (0.79, 0.560)
        c.poly([(g[0] - 0.062, g[1]), (g[0], g[1] + 0.050), (g[0] + 0.062, g[1]), (g[0], g[1] - 0.050)], white)
        c.poly([(g[0] - 0.052, g[1]), (g[0], g[1] + 0.042), (g[0] + 0.052, g[1]), (g[0], g[1] - 0.042)], M('#14814f', 0.35))
        c.text(g[0], g[1], 'LPG', 0.024, white, font='arialb')
        views[view] = c.save(f'auto_{view}', noise=0.010)
    f = proj.canvas('F', 440, bg=green)
    f.rect(-0.70, BELT, 0.70, 1.80, yellow)
    f.rect(-0.70, BELT - 0.020, 0.70, BELT + 0.002, black)
    f.rect(-0.70, BELT - 0.007, 0.70, BELT - 0.003, white)
    f.rect(-0.70, BELT - 0.016, 0.70, BELT - 0.012, white)
    scuffs(f, R, -0.50, 0.30, 0.42, 0.90, 36, [ltg, rubg, dkg, dkg], long=0.05, lie=0.8, width=0.0012)
    scuffs(f, R, -0.50, 0.97, 0.42, 1.07, 20, [M('#f5c463', 0.4), M('#b87a10', 0.5)], lie=0.5)
    chips(f, R, [(-0.36, 0.34), (0.0, 0.42), (0.36, 0.34)], 30, [primer, steel, dkg], 0.008, 0.02)
    f.stext(-0.235, 1.022, 'ನಮ್ಮ ಆಟೋ', 0.058, M('#9c1a1c', 0.4))
    for k, q in enumerate(('#e0ad17', '#b3211f')):                             # the state's yellow and red
        f.rect(-0.400, 0.790 + 0.022 * (1 - k), -0.300, 0.812 + 0.022 * (1 - k), M(q, 0.4))
    views['F'] = f.save('auto_F', noise=0.010)
    b = proj.canvas('B', 440, bg=green)
    b.rect(-0.70, BAND, 0.70, 1.00, yellow)
    b.rect(-0.70, BAND - 0.006, 0.70, BAND + 0.002, black)
    b.rect(-0.70, 0.30, 0.70, 0.452, M('#d9a51d', 0.4))                         # bumper: yellow with a worn reflecting band
    b.rect(-0.60, 0.372, 0.60, 0.402, M('#a81d18', 0.3))
    for k in range(7):
        b.rect(-0.55 + k * 0.17, 0.372, -0.47 + k * 0.17, 0.402, M('#d8d5cc', 0.3))
    scuffs(b, R, -0.55, 0.335, 0.50, 0.44, 40, [M('#8b6a1a', 0.7), M('#5d5140', 0.8)], long=0.05)
    scuffs(b, R, -0.55, 0.47, 0.50, 0.79, 30, [ltg, rubg, dkg, dkg], long=0.05, lie=0.6, width=0.0012)
    chips(b, R, [(-0.335, 0.455), (0.335, 0.455)], 26, [primer, steel], 0.008, 0.008)
    b.rect(-0.245, 0.640, 0.245, 0.668, M('#1b4b7c', 0.35))                     # sticker across the louvres
    b.rect(-0.245, 0.640, -0.120, 0.668, M('#1f7f62', 0.35))
    b.text(0.06, 0.654, 'LPG  4S', 0.021, white, font='arialb')
    b.text(0.475, 0.535, 'STOP', 0.024, M('#e2dfd4', 0.45), font='arialblack')
    views['B'] = b.save('auto_B', noise=0.010)
    t = proj.canvas('T', 120, bg=yellow)
    views['T'] = t.save('auto_T', noise=0.015)
    return lib.proj_material('auto_body', proj, views, sharp=6.0, uv_weight=1.7, grime=0.62, grime_z=(0.24, 0.72), grime_col='#84735b')


def hood_paint(proj):
    """Yellow rexine: seams, tape along the doorway, rain streaks and dust where it lies flat. Takes the vehicle's tint."""
    T = 1.0
    y, seam, edge = M(HOOD, 0.50, 0, T), M('#9a7d1e', 0.7, 0, T), M('#dcb936', 0.5, 0, T)
    dirt, pale, worn = M('#dfbf45', 0.58, 0, T), M('#f4d85c', 0.46, 0, T), M('#cbae48', 0.64, 0, T)
    R = random.Random(7)
    views = {}

    def streaks(c, a0, a1, b0, b1, n):
        for _ in range(n):
            a = R.uniform(a0, a1)
            h = R.uniform(0.1, 0.5) * (b1 - b0)
            z = R.uniform(b0 + h, b1)
            c.polyline([(a, z), (a + R.gauss(0, 0.006), z - h * 0.5), (a + R.gauss(0, 0.010), z - h)], R.choice([dirt, dirt, pale]), R.uniform(0.002, 0.007))

    def stitches(c, pts, d=0.0075, gap=0.0055, w=0.0022):
        """A row of stitches: short dashes with the thread's own shade."""
        for (a0, b0), (a1, b1) in zip(pts, pts[1:]):
            l = math.hypot(a1 - a0, b1 - b0)
            for k in range(int(l / (d + gap))):
                p, q = k * (d + gap) / l, (k * (d + gap) + d) / l
                c.line(a0 + (a1 - a0) * p, b0 + (b1 - b0) * p, a0 + (a1 - a0) * q, b0 + (b1 - b0) * q, thread, w)

    def sleeve(c, pts, n):
        """The sleeve a hoop runs in: a raised band with a row of stitches down each side and its shadow on one of them. n: across it"""
        at = lambda k: [(a + n[0] * k, b + n[1] * k) for a, b in pts]
        c.polyline(at(0.030), M('#a98720', 0.66, 0, T), 0.013)
        c.polyline(at(-0.030), M('#c09c2c', 0.66, 0, T), 0.009)
        c.polyline(pts, pale, 0.044)
        for k in (-0.024, 0.024):
            c.polyline(at(k), seam, 0.0018)
            stitches(c, at(k * 0.78))

    def creases(c, a, b, da, db, n, l):
        """Pulled folds fanning out from a fastening: a dark line with a light one beside it."""
        for k in range(n):
            q = (k / max(1, n - 1) - 0.5) * 1.5
            L = l * R.uniform(0.55, 1.0)
            ca, cb = da - db * q, db + da * q
            m = math.hypot(ca, cb)
            e = (a + ca / m * L, b + cb / m * L)
            mid = ((a + e[0]) / 2 + R.gauss(0, 0.006), (b + e[1]) / 2 + R.gauss(0, 0.006))
            c.polyline([(a, b), mid, e], fold, 0.0042)
            c.polyline([(a + 0.006, b + 0.004), (mid[0] + 0.006, mid[1] + 0.004), e], pale, 0.0035)
    thread, fold = M('#6e5614', 0.85, 0, T), M('#a07f22', 0.66, 0, T)
    for view in ('L', 'R'):
        c = proj.canvas(view, 300, bg=y)
        streaks(c, -1.24, -0.70, 0.92, 1.46, 26)
        streaks(c, -1.20, 0.70, 1.47, 1.66, 34)
        for u in HOOPS:
            sleeve(c, [(u, 1.44), (u, 1.80)], (1, 0))
            for d in (-1, 1):
                creases(c, u + d * 0.03, 1.490, d, 0.9, 3, 0.11)
        stitches(c, [(0.72, 1.524), (0.50, 1.510), (0.0, 1.498), (-0.70, 1.486), (-0.92, 1.476), (-0.985, 1.416), (-1.262, 1.394)])
        c.polyline([(0.725, 1.512), (0.50, 1.498), (0.0, 1.486), (-0.70, 1.474), (-0.92, 1.464), (-0.985, 1.404), (-1.262, 1.382)], seam, 0.003)
        c.line(-1.35, 0.922, -0.70, 0.922, seam, 0.004)
        for k in range(5):
            c.ellipse(-1.20 + k * 0.115, 0.909, 0.006, 0.006, M('#a9acae', 0.3, 0.9))
        c.rect(-0.718, 0.89, -0.682, 1.47, M('#7e8285', 0.4, 0.5))            # the tape laced along the doorway
        for k in range(29):
            c.line(-0.716, 0.90 + k * 0.02, -0.684, 0.91 + k * 0.02, M('#33373a', 0.6), 0.004)
        c.polyline([(-1.00, 0.95), (-0.99, 1.20), (-1.02, 1.44)], dirt, 0.014)      # creases over the bar inside
        c.polyline([(-1.016, 0.95), (-1.006, 1.20), (-1.036, 1.44)], pale, 0.010)
        views[view] = c.save(f'hood_{view}', noise=0.012, blur=0.9)
    b = proj.canvas('B', 420, bg=y)
    streaks(b, -0.60, 0.60, 0.91, 1.40, 40)
    for s in (-0.30, 0.30):                                                # water marks running from the window
        b.polyline([(s, 1.13), (s * 1.02, 1.04), (s * 1.01, 0.95)], worn, 0.010)
    b.line(-0.70, 0.922, 0.70, 0.922, seam, 0.004)
    for k in range(9):
        b.ellipse(-0.54 + k * 0.135, 0.909, 0.006, 0.006, M('#a9acae', 0.3, 0.9))
    b.line(-0.70, 1.392, 0.70, 1.392, seam, 0.003)
    for s in (-0.245, 0.245):                                              # the roof's joints run on down the slope of the tail
        b.line(s + 0.017, 1.38, s + 0.017, 1.72, M('#a98720', 0.66, 0, T), 0.008)
        b.line(s, 1.38, s, 1.72, pale, 0.026)
        for d in (-0.008, 0.007):
            stitches(b, [(s + d, 1.38), (s + d, 1.72)])
    stitches(b, [(-0.60, 1.400), (0.60, 1.400)])
    for s in (-0.44, -0.36, -0.12, 0.05, 0.15, 0.39, 0.50):                # rain runs off the roof here and takes the dust along
        z = 1.66 - R.uniform(0, 0.05)
        b.polyline([(s, z), (s + R.gauss(0, 0.008), z - 0.10), (s + R.gauss(0, 0.014), 1.40)], R.choice([fold, worn]), R.uniform(0.004, 0.010))
    for s in (-0.60, 0.60):
        creases(b, s * 0.98, 1.41, -math.copysign(1, s), 0.9, 4, 0.20)
    views['B'] = b.save('hood_B', noise=0.012, blur=0.8)
    t = proj.canvas('T', 400, bg=y)
    for _ in range(90):                                                     # dust settles in the hollows between the hoops
        u, s = R.choice([0.06, -0.41, -0.80]) + R.gauss(0, 0.07), R.uniform(-0.5, 0.5)
        t.ellipse(s, u, R.uniform(0.02, 0.07), R.uniform(0.008, 0.03), R.choice([dirt, M('#d8b944', 0.58, 0, T), dirt]))
    for u in HOOPS:
        sleeve(t, [(-0.7, u), (0.7, u)], (0, 1))
        for s in (-0.42, -0.13, 0.17, 0.45):
            for d in (-1, 1):
                creases(t, s + R.gauss(0, 0.05), u + d * 0.03, 0.15, d, 2, 0.10)
    # three widths of canvas: lapped joints with two rows of stitches along the roof
    for s in (-0.245, 0.245):
        t.line(s + 0.017, -1.35, s + 0.017, 0.80, M('#a98720', 0.66, 0, T), 0.009)
        t.line(s, -1.35, s, 0.80, pale, 0.026)
        t.line(s + 0.013, -1.35, s + 0.013, 0.80, seam, 0.0018)
        for d in (-0.008, 0.007):
            stitches(t, [(s + d, -1.30), (s + d, 0.72)])
    for s in (-0.545, 0.545):
        t.line(s, -1.35, s, 0.80, seam, 0.0025)
        stitches(t, [(s * 0.975, -1.30), (s * 0.975, 0.72)])
    t.line(-0.56, -0.985, 0.56, -0.985, fold, 0.005)
    t.line(-0.56, -0.978, 0.56, -0.978, pale, 0.006)
    for s0, u0, r in ((0.10, 0.07, 0.085), (-0.33, -0.40, 0.11), (0.36, -0.80, 0.07), (-0.05, -0.82, 0.10)):    # tide marks where rain stood
        q = [(s0 + r * 1.5 * math.cos(a) * (1 + 0.16 * math.sin(3 * a + r * 50)), u0 + r * 0.72 * math.sin(a) * (1 + 0.14 * math.cos(2 * a + r * 30))) for a in [2 * math.pi * k / 26 for k in range(27)]]
        t.polyline(q, M('#c7a83e', 0.75, 0, T), 0.0045)
        t.polyline([(s0 + (a - s0) * 0.9, u0 + (b - u0) * 0.9) for a, b in q], dirt, 0.007)
    # a patch somebody sewed on
    pq = [(-0.475, -0.315), (-0.335, -0.300), (-0.325, -0.215), (-0.465, -0.225)]
    t.poly(pq, M('#d3b038', 0.6, 0, T))
    stitches(t, [(a * 0.985, b) for a, b in pq] + [(pq[0][0] * 0.985, pq[0][1])], w=0.0028)
    views['T'] = t.save('hood_T', noise=0.02, blur=0.5)
    views['F'] = views['B']
    return lib.proj_material('auto_hood', proj, views, sharp=5.0, uv_weight=1.3, grime=0.45, grime_z=(0.89, 1.20), grime_col='#9a8450', film=(0.80, '#a48a55', 0.60, '#f3e3a0'))


# ------------------------------------------------------------------------------------------------ build
def materials(lod):
    if lod:
        m = lib.pbr('auto_lod', '#808080')
        return {k: m for k in ('body', 'hood', 'seat', 'mat', 'dark', 'black', 'chrome', 'tyre', 'rim', 'cream', 'steel', 'grey', 'green', 'flap', 'rib')}
    proj = Proj(-1.36, 1.36, -0.72, 0.72, 0.0, 1.80)
    w = lambda k: {'uv_weight': k}
    dust = dict(grime_col='#84735b')
    return {
        'body': livery(proj), 'hood': hood_paint(proj),
        'rib': lib.solid('auto_rib', '#25815a', 0.55),
        'green': lib.pbr('auto_green', GREEN, 0.34, var=0.06, grime=0.6, grime_z=(0.08, 0.58), scratch=0.35, tint=0.3, **dust, **w(0.6)),
        'seat': lib.pbr('auto_seat', '#2a1715', 0.40, var=0.14, var_scale=26, stripes=(0, 0.116, 0.035, '#120a09'), **w(0.6)),
        'mat': lib.pbr('auto_mat', '#1d1d1c', 0.88, var=0.10, grime=0.9, grime_z=(0.30, 0.60), stripes=(0, 0.024, 0.45, '#111212'), **dust, **w(0.7)),
        'dark': lib.pbr('auto_dark', '#1a1b1b', 0.62, var=0.08, grime=0.6, grime_z=(0.05, 0.55), **dust, **w(0.35)),
        'flap': lib.pbr('auto_flap', '#1c1c1b', 0.85, var=0.08, grime=0.95, grime_z=(0.02, 0.48), **dust, **w(0.5)),
        'black': lib.pbr('auto_black', '#111213', 0.38, var=0.05, grime=0.3, grime_z=(0.3, 0.9), **dust, **w(0.45)),
        'chrome': lib.pbr('auto_chrome', '#c3c5c6', 0.20, 1.0, var=0.06, **w(0.4)),
        'tyre': lib.pbr('auto_tyre', '#1e1e1e', 0.92, var=0.06, grime=0.75, grime_z=(0.0, 0.30), **dust, **w(0.7)),
        'rim': lib.pbr('auto_rim', '#a9aaa6', 0.48, 0.25, var=0.10, grime=0.75, grime_z=(0.02, 0.38), **dust, **w(0.8)),
        'cream': lib.pbr('auto_lining', '#9f9072', 0.85, var=0.14, var_scale=9, **w(0.35)),
        'steel': lib.pbr('auto_steel', '#1d2124', 0.42, 0.5, var=0.06, **w(0.35)),
        'grey': lib.pbr('auto_grey', '#56595a', 0.55, 0.5, var=0.12, grime=0.5, grime_z=(0.1, 0.6), grime_col='#3a3128', **w(0.45)),
    }


def arch_grid(name, uc, zc, sec, t0, t1, n, mat, ref, thick):
    """Mudguard: section points (s, radius) swept round an axle."""
    f = lambda a, j: (lambda q: V(uc + math.cos(math.radians(a)) * q[1], q[0], zc + math.sin(math.radians(a)) * q[1]))(sec(a)[int(round(j))])
    return vlib.grid(name, f, lin(t0, t1, n), list(range(len(sec(t0)))), mat, ref=ref, thick=thick, smooth=60, even=False)


def build_auto(lod=False):
    m = materials(lod)
    P, G, S, L = [], [], [], []          # parts, panes, what steers, what opens with the lid
    body, dark, black = m['body'], m['dark'], m['black']
    inn = V(0.45, 0, 0.9)

    # ---- cowl with its wrap-round screen
    ws = rounded([(-0.885, BZ(1.150)), (-0.5, BZ(1.108)), (0, BZ(1.100)), (0.5, BZ(1.108)), (0.885, BZ(1.150)), (0.905, BZ(1.33)), (0.860, BZ(1.562)), (0, BZ(1.568)), (-0.860, BZ(1.562)), (-0.905, BZ(1.33))],
                 [0.13, 0.2, 0, 0.2, 0.13, 0.1, 0.09, 0, 0.09, 0.1], 4)
    if lod:
        P += vlib.backed(vlib.grid('cowl', cowl, lin(-1, 1, 6), [0, BZ(0.35), BZ(0.62), BZ(0.945), BZ(1.10), NB], body, ref=inn))
    else:
        P.append(vlib.panel('cowl', cowl, rect(-1, 0, 1, NB), [ws], body, step=(0.090, 0.085), ref=inn, thick=0.016, lining=dark, rim=body))
        G.append((vlib.pane('screen', cowl, ws, step=(0.09, 0.15), ref=inn), 0.20))
        P.append(vlib.seal('screen_seal', cowl, ws, 0.0135, black, ref=inn, segs=5, step=(0.11, 0.16)))
        for sg in (-1, 1):
            P.append(lib.tube('mullion', [vlib.offset(cowl, 0.002, inn)(sg * 0.400, b) for b in lin(BZ(1.103), BZ(1.566), 3)], 0.0115, 6, black))
        wp = lambda x, z, o: vlib.offset(cowl, o, inn)(x, BZ(z))
        P.append(lib.tube('wiper', [wp(0.02, 1.16, 0.022), wp(-0.06, 1.33, 0.020), wp(-0.14, 1.50, 0.018)], 0.006, 5, black))
        P.append(lib.tube('wiperarm', [wp(0.05, 1.065, 0.006), wp(0.05, 1.075, 0.026), wp(-0.045, 1.30, 0.026)], 0.0065, 5, black))
        # chrome bead along the belt, black cover down the nose with its slots, knobs of the cover
        P.append(lib.tube('beltbead', [vlib.offset(cowl, 0.002, inn)(t, BZ(BELT - 0.027)) for t in lin(-0.995, 0.995, 20)], 0.005, 4, m['chrome']))
        nose = [(-0.056, 0.880), (0.056, 0.880), (0.074, 0.70), (0.098, 0.50), (-0.098, 0.50), (-0.074, 0.70)]
        nt = [(math.copysign(t_at(abs(s), z), s), BZ(z)) for s, z in nose]
        P.append(vlib.panel('nose', vlib.offset(cowl, 0.022, inn), rounded(nt, [0.03, 0.03, 0.0, 0.03, 0.03, 0.0], 3), [], black, step=(0.10, 0.10), ref=inn, thick=0.022, even=False))
        for z in (0.580, 0.556, 0.532):
            P.append(lib.tube('slot', [vlib.offset(cowl, 0.022, inn)(math.copysign(t_at(0.045, z), s), BZ(z)) for s in (-1, 1)], 0.005, 4, dark))
        P.append(lib.cyl('badge', 0.022, 0.008, loc=vlib.offset(cowl, 0.025, inn)(0.0, BZ(0.832)), mat=m['chrome'], axis='Y', segs=12))
    # the tin forehead over it runs back under the hood
    cap = lambda t, k: (lambda p: V(-p.y * (1 - k) + 0.60 * k, p.x * (1 + 0.02 * k), p.z + 0.007 * math.sin(k * math.pi) - 0.016 * k - 0.07 * (abs(p.x) / 0.5) ** 4 * k))(cowl(t, NB))
    P.append(vlib.grid('peak', cap, lin(-1, 1, 14 if not lod else 6), lin(0, 1, 3 if not lod else 1), body, ref=V(0.5, 0, 1.0), thick=0.0 if lod else 0.012, lining=dark, rim=body, even=False))

    # ---- rear body: flanks with the round doorway and the wheel arches, and the tail, in one sheet
    A = lambda u, sd: (TUB.at_u(u, sd))
    ac = (-0.955, 0.300)
    arch = [(ac[0] + 0.262 * math.cos(math.radians(d)), ac[1] + 0.262 * math.sin(math.radians(d))) for d in (2, 22, 45, 67, 90, 113, 135, 155)]
    side = DOOR + [(-0.130, 0.285)] + [(-0.55, 0.285)] + arch + [(-1.215, 0.405)] if not lod else [DOOR[0], DOOR[3], DOOR[5], DOOR[9], (-0.13, 0.285)] + [arch[0], arch[2], arch[4], arch[6]] + [(-1.215, 0.405)]
    lo = [(A(u, 1), z) for u, z in side]
    ro = [(A(u, -1), z) for u, z in side]
    sg = 1 if lo[-1][0] < 0 else -1
    outline = lo + [(-0.50 * sg, 0.405), (0.50 * sg, 0.405)] + list(reversed(ro))
    tr = V(-0.8, 0, 0.8)
    bay = rect(-0.322, 0.465, 0.322, 0.862)
    P.append(vlib.panel('tub', tub, outline, [] if lod else [bay], body, step=(0.14, 0.12) if not lod else (0.5, 0.35), ref=tr, thick=0.0 if lod else 0.014, lining=dark))
    if lod:
        P += vlib.backed(P.pop())
    # mudguards standing off the flanks, with a rolled edge
    for sd in (-1, 1):
        r = 0.286
        sec = (lambda a, q=sd: [(q * 0.590, r), (q * 0.628, r), (q * 0.650, r - 0.008), (q * 0.655, r - 0.040)]) if not lod else (lambda a, q=sd: [(q * 0.59, r), (q * 0.655, r), (q * 0.655, r - 0.05)])
        g = arch_grid('mudguard', ac[0], ac[1], sec, 4, 160, 10 if not lod else 3, m['green'], V(ac[0], sd * 0.60, ac[1]), 0.006 if not lod else 0.0)
        P += [g] if not lod else vlib.backed(g)
        if not lod:
            P.append(lib.box('flap', (0.190, 0.012, 0.300), loc=V(-1.262, sd * 0.540, 0.205), mat=m['flap'], rot=(math.radians(-5), 0, 0)))
    P.append(lib.box('bumper', (1.290, 0.050, 0.085), loc=V(-1.302, 0, 0.390), mat=body, bev=0.0 if lod else 0.014))
    if not lod:
        for sd in (-1, 1):       # bead round the doorway, ribs pressed into the flank
            P.append(lib.tube('bead', [vlib.offset(tub, 0.003, tr)(A(u, sd), z) for u, z in DOOR], 0.009, 5, black))
            for z, u0 in ((0.752, -0.600), (0.675, -0.572), (0.598, -0.555)):
                a0, a1 = A(u0, sd), A(-1.235, sd)
                a1 = math.copysign(0.520, a0) if z > 0.60 else A(-0.715, sd)
                if z == 0.598:
                    a1 = A(-0.700, sd)
                P.append(lib.tube('rib', [vlib.offset(tub, 0.001, tr)(a0 + (a1 - a0) * k / 7, z) for k in range(8)], 0.0055, 4, m['rib']))
        # the engine lid: a shallow box with two columns of louvres, yellow where the belt crosses it
        lid = lib.box('lid', (0.680, 0.014, 0.428), loc=V(-1.2585, 0, 0.654), mat=body, bev=0.006, seg=2)
        L.append(lid)
        for z in (0.775, 0.722, 0.590, 0.537, 0.484):
            for s in (-0.165, 0.165):
                w = 0.118
                L.append(lib.new_obj('louvre', [V(-1.2655, s - w, z - 0.014), V(-1.2655, s + w, z - 0.014), V(-1.2655, s + w, z + 0.013), V(-1.2655, s - w, z + 0.013), V(-1.279, s - w * 0.95, z - 0.011), V(-1.279, s + w * 0.95, z - 0.011)],
                                     [(4, 5, 2, 3), (1, 0, 4, 5)[::-1], (0, 3, 4), (1, 5, 2)], lib.solid('auto_louvre', '#1b7a50', 0.62)))
                vlib.orient(L[-1], V(-1.0, s, z))
        for s in (-0.25, 0.25):
            P.append(lib.box('hinge', (0.055, 0.018, 0.020), loc=V(-1.262, s, 0.874), mat=m['steel']))
        L.append(lib.cyl('lock', 0.015, 0.024, loc=V(-1.270, 0.300, 0.655), mat=m['chrome'], axis='Y', segs=10))
        # what stands behind it: a sooty bay with the engine, its cooling shroud and the air filter
        bw = [(-0.70, 0.33), (-1.235, 0.33), (-1.235, 0.875), (-0.70, 0.875)]
        for s in (-0.345, 0.345):
            P.append(lib.new_obj('bay', [V(u, s, z) for u, z in bw], [(0, 1, 2, 3)], dark))
            vlib.orient(P[-1], ('dir', V(0, -s, 0)))
        P.append(lib.new_obj('bay', [V(-0.72, -0.345, 0.33), V(-0.72, 0.345, 0.33), V(-0.72, 0.345, 0.875), V(-0.72, -0.345, 0.875)], [(0, 1, 2, 3)], dark))
        vlib.orient(P[-1], ('dir', V(-1, 0, 0)))
        P.append(lib.new_obj('bay', [V(-0.72, -0.345, 0.872), V(-0.72, 0.345, 0.872), V(-1.235, 0.345, 0.872), V(-1.235, -0.345, 0.872)], [(0, 1, 2, 3)], dark))
        vlib.orient(P[-1], ('dir', V(0, 0, -1)))
        P.append(lib.box('engine', (0.40, 0.34, 0.26), loc=V(-0.99, 0.02, 0.34), mat=m['grey'], bev=0.04, seg=2))
        for k in range(5):
            P.append(lib.box('fin', (0.22, 0.20, 0.010), loc=V(-1.02, 0.03, 0.490 + k * 0.026), mat=m['grey']))
        P.append(lib.cyl('fan', 0.115, 0.07, loc=V(-1.15, -0.155, 0.545), mat=black, axis='Y', segs=16))
        P.append(lib.cyl('fanhub', 0.045, 0.085, loc=V(-1.15, -0.155, 0.545), mat=m['steel'], axis='Y', segs=10))
        P.append(lib.cyl('filter', 0.062, 0.20, loc=V(-1.10, 0.235, 0.700), mat=black, axis='Z', segs=12))
        P.append(lib.tube('hose', [V(-1.10, 0.20, 0.62), V(-1.16, 0.10, 0.68), V(-1.12, 0.03, 0.62)], 0.016, 6, lib.pbr('auto_hose', '#7c2a1c', 0.6)))
        for sd in (-1, 1):       # tail lamps
            P.append(lib.box('lamp_base', (0.088, 0.034, 0.160), loc=V(-1.262, sd * 0.470, 0.655), mat=dark, bev=0.010))
            for z, col_, h in ((0.697, '#8c100e', 0.062), (0.641, '#b0600f', 0.038), (0.598, '#b5b5ac', 0.032)):
                P.append(lib.box('lens', (0.072, 0.020, h), loc=V(-1.280, sd * 0.470, z), mat=lib.pbr('auto_l' + col_[1:], col_, 0.14, var=0.05, var_scale=160)))
        rp = lib.box('rplate', (0.24, 0.008, 0.13), loc=V(-1.256, -0.470, 0.505))
        lib.set_material(rp, plate_mat('auto_rplate_m', 'KA 05 AB\n4721', 0.24, 0.13, -1.256, 0.505, 'B', s_c=-0.470, color='#f0c51c'))
        P.append(rp)

    # ---- floor: driver's pan with its sill, round footwell for the passengers, battery box
    P.append(lib.box('pan', (0.98, 0.72, 0.045), loc=V(0.215, 0, 0.268), mat=m['green'], bev=0.0 if lod else 0.010))
    box_ = lib.box('box', (1.170, 0.190, 0.445), loc=V(-0.055, 0, 0.510), mat=m['green'], bev=0.0 if lod else 0.012)
    P.append(box_)
    if not lod:
        P.append(lib.box('panmat', (0.90, 0.60, 0.010), loc=V(0.27, 0, 0.295), mat=m['mat']))
        well = [(-0.152, 0.600), (-0.156, 0.440), (-0.180, 0.388), (-0.230, 0.366), (-0.380, 0.366), (-0.440, 0.395), (-0.480, 0.450), (-0.500, 0.640)]
        P.append(vlib.grid('well', lambda k, s: V(well[int(k)][0], s, well[int(k)][1]), list(range(8)), [-0.604, 0.604], m['mat'], ref=('dir', V(0, 0, 1)), thick=0.008, smooth=50, even=False))
        P.append(lib.cyl('silencer', 0.055, 0.40, loc=V(-1.08, -0.27, 0.235), mat=dark, axis='X', segs=12))
        P.append(lib.tube('tailpipe', [V(-1.10, -0.06, 0.225), V(-1.20, 0.02, 0.215), V(-1.27, 0.09, 0.235), V(-1.31, 0.16, 0.245)], 0.017, 7, lib.pbr('auto_rust', '#5b4434', 0.8, var=0.2)))
        P.append(lib.cyl('axle', 0.026, 1.06, loc=V(RW, 0, RT), mat=dark, axis='X', segs=8))
        for sd in (-1, 1):
            P.append(lib.tube('arm', [V(-0.55, sd * 0.36, 0.290), V(RW, sd * 0.47, RT)], 0.028, 6, dark))
            P.append(lib.cyl('damper', 0.036, 0.26, loc=V(RW + 0.07, sd * 0.455, 0.365), mat=m['grey'], axis='Z', segs=8))
            P.append(lib.tube('sill', [V(0.545, sd * 0.392, 0.262), V(0.42, sd * 0.530, 0.255), V(0.05, sd * 0.585, 0.268), V(-0.14, sd * 0.598, 0.292)], 0.014, 6, black))
            P.append(lib.new_obj('tread', [V(0.53, sd * 0.35, 0.270), V(0.42, sd * 0.525, 0.266), V(0.04, sd * 0.58, 0.278), V(0.04, sd * 0.35, 0.285)], [(0, 1, 2, 3)], m['green']))
            vlib.orient(P[-1], ('dir', V(0, 0, 1)))
            q = lib.dup(P[-1])
            vlib.orient(q, ('dir', V(0, 0, -1)))
            lib.xform(q, V(0, 0, -0.006))
            P.append(q)
            for z in (0.640, 0.560, 0.480, 0.400):                  # ribs pressed into the ends of the box
                P.append(lib.box('boxrib', (0.010, 0.135, 0.012), loc=V(-0.055, sd * 0.586, z), mat=m['rib']))
        P.append(lib.box('chassis', (0.50, 1.20, 0.055), loc=V(-0.05, 0, 0.245), mat=dark))
    else:
        P.append(lib.box('wells', (0.98, 0.72, 0.45), loc=V(-0.90, 0, 0.42), mat=dark))
        P.append(lib.box('step', (1.18, 0.34, 0.03), loc=V(-0.33, 0, 0.35), mat=dark))

    # ---- partition behind the driver, the two seats
    part = rounded([(-0.555, 0.725), (0.555, 0.725), (0.545, 0.925), (-0.545, 0.925)], [0, 0, 0.07, 0.07], 4)
    P.append(vlib.panel('partition', lambda s, z: V(-0.072 - (z - 0.725) * 0.20, s, z), part, [], m['green'], step=0.5, ref=V(-0.5, 0, 0.8), thick=0.022 if not lod else 0.0))
    if lod:
        P += vlib.backed(P.pop())
    back_pad = dict(size=(0.40, 0.065, 0.235), loc=V(-0.055, 0, 1.005), rot=(math.radians(-10), 0, 0))
    if lod:
        P += [lib.box('dback', **back_pad, mat=m['seat']), lib.box('dseat', (0.46, 0.44, 0.10), loc=V(0.275, 0, 0.685), mat=m['seat']), lib.box('dbase', (0.34, 0.34, 0.36), loc=V(0.235, 0, 0.46), mat=dark),
              lib.box('bench', (1.16, 0.46, 0.13), loc=V(-0.735, 0, 0.705), mat=m['seat']), lib.box('bback', (1.14, 0.09, 0.52), loc=V(-1.01, 0, 1.03), mat=m['seat'], rot=(math.radians(-9), 0, 0))]
    else:
        P.append(vlib.pad('dback', mat=m['seat'], r=0.028, **back_pad))
        for s in (-0.13, 0.13):
            P.append(lib.tube('dbackpost', [V(-0.120, s, 0.86), V(-0.085, s, 1.03)], 0.010, 6, m['steel']))
        P.append(vlib.pad('dseat', (0.46, 0.46, 0.085), V(0.280, 0, 0.695), m['seat'], r=0.032, crown=0.016))
        P.append(lib.box('dframe', (0.43, 0.43, 0.022), loc=V(0.280, 0, 0.645), mat=m['steel']))
        # a knitted cover over the driver's seat, as on most of them
        P.append(lib.box('cover', (0.36, 0.30, 0.012), loc=V(0.270, 0, 0.752), mat=lib.pbr('auto_knit', '#8a8471', 0.95, var=0.25, var_scale=55, **{'uv_weight': 0.8})))
        for u in (0.10, 0.47):
            for s in (-0.20, 0.20):
                P.append(lib.tube('dleg', [V(u, s, 0.295), V(u, s, 0.640)], 0.012, 6, m['steel']))
        P.append(lib.box('batt', (0.27, 0.19, 0.21), loc=V(0.300, -0.03, 0.405), mat=black))
        P.append(lib.box('toolbox', (0.34, 0.12, 0.16), loc=V(0.145, 0.0, 0.380), mat=lib.pbr('auto_tool', '#4f4636', 0.7, var=0.2)))
        P.append(lib.cyl('extinguisher', 0.042, 0.24, loc=V(0.085, 0.36, 0.425), mat=lib.pbr('auto_red', '#8f171a', 0.35), axis='Z', segs=10))
        P.append(vlib.pad('bench', (1.17, 0.47, 0.13), V(-0.730, 0, 0.710), m['seat'], r=0.038, crown=0.016))
        P.append(lib.box('riser', (1.17, 0.02, 0.10), loc=V(-0.515, 0, 0.630), mat=dark))
        P.append(vlib.pad('bback', (1.15, 0.10, 0.53), V(-1.015, 0, 1.035), m['seat'], r=0.042, rot=(math.radians(-9), 0, 0)))
        for z in (0.965, 1.125):                                  # welts across the back rest
            P.append(lib.tube('welt', [V(-0.952 - (z - 1.035) * 0.158, -0.54, z), V(-0.952 - (z - 1.035) * 0.158, 0.54, z)], 0.006, 5, lib.pbr('auto_welt', '#57463a', 0.5)))
        P.append(lib.box('shelf', (1.08, 0.17, 0.015), loc=V(-1.125, 0, 0.965), mat=dark))
        for sd in (-1, 1):
            P.append(lib.tube('pole', [V(-0.105, sd * 0.560, 0.72), V(-0.115, sd * 0.575, 1.10), V(-0.120, sd * 0.585, 1.525)], 0.0115, 8, m['steel']))
            P.append(lib.tube('post', [V(-0.700, sd * 0.600, 0.88), V(-0.700, sd * 0.602, 1.520)], 0.012, 8, m['steel']))
            P.append(lib.tube('edge', [vlib.offset(back, 0.002, V(-0.8, 0, 1.2))(sd * BACK.half * 0.999, z) for z in lin(0.895, 1.48, 5)], 0.008, 6, black))
            P.append(lib.tube('fpole', [V(0.650, sd * 0.480, 1.49), V(0.52, sd * 0.535, 1.530)], 0.011, 6, m['steel']))
        P.append(lib.tube('rail', [V(-0.150, -0.50, 0.90), V(-0.165, -0.48, 0.985), V(-0.165, 0.48, 0.985), V(-0.150, 0.50, 0.90)], 0.012, 8, m['chrome']))
        for z in (0.80, 0.97, 1.14):                            # off side closed by bars
            P.append(lib.tube('bar', [V(-0.11, -0.575, z), V(-0.700, -0.600, z)], 0.010, 6, m['steel']))
        # rain curtain rolled up under the near eave, tied twice
        roll = lib.pbr('auto_roll', '#2b2f2c', 0.6, var=0.15, grime=0.0, **{'uv_weight': 0.5})
        P.append(lib.tube('curtain', [V(-0.12, 0.585, 1.425), V(-0.28, 0.592, 1.418), V(-0.42, 0.596, 1.424), V(-0.56, 0.600, 1.414), V(-0.695, 0.604, 1.422)], 0.030, 8, roll))
        for u in (-0.25, -0.55):
            P.append(lib.tube('tie', [V(u, 0.594 + math.cos(q) * 0.034, 1.420 + math.sin(q) * 0.034) for q in lin(0, 2 * math.pi, 8)[:-1]], 0.006, 4, black, closed=True))
        # hoops and stringers that carry the hood
        for u in HOOPS:
            P.append(lib.tube('hoop', [(lambda p: V(-p.y, p.x * 0.965, p.z - 0.016))(hood(u, q)) for q in (1, 2.5, 4, 5.5, 8, 10.5, 12, 13.5, 15)], 0.009, 5, m['steel']))
        for sd in (-1, 1):
            P.append(lib.tube('stringer', [V(0.66, sd * 0.470, 1.540), V(0.3, sd * 0.560, 1.530), V(-0.70, sd * 0.585, 1.515), V(-1.06, sd * 0.560, 1.50)], 0.009, 5, m['steel']))

    # ---- the hood: a taut roof folded down at the eaves, and the closed back with its window
    hr = V(-0.3, 0, 1.0)
    P.append(vlib.grid('hood', hood, [0.725, 0.60, 0.45, 0.30, 0.19, 0.065, -0.06, -0.17, -0.285, -0.405, -0.525, -0.64, -0.78, -0.92, -0.985, -1.03, -1.08, -1.14, -1.20, -1.24, -1.262] if not lod else [0.725, -0.92, -1.03, -1.262],
                       list(range(17)) if not lod else [0, 3, 5, 8, 11, 13, 16], m['hood'], ref=hr, thick=0.0 if lod else 0.006, lining=m['cream'], rim=m['hood'], smooth=75, even=False))
    if lod:
        P += vlib.backed(P.pop())
    win = rect(-0.262, 1.105, 0.262, 1.320, 0.104, 5)
    br = V(-0.8, 0, 1.2)
    if lod:
        P.append(vlib.panel('back', back, rect(-BACK.half, 0.89, BACK.half, 1.46), [], m['hood'], step=(0.55, 0.6), ref=br))
    else:
        P.append(vlib.panel('back', back, rect(-BACK.half, 0.885, BACK.half, 1.50), [win], m['hood'], step=(0.115, 0.115), ref=br, thick=0.006, lining=m['cream'], rim=m['hood'], smooth=60, even=False))
        G.append((vlib.pane('backglass', back, win, ref=br), 0.45))
        P.append(vlib.seal('backseal', back, win, 0.0125, black, ref=br, segs=6, step=0.1))
        hem = vlib.offset(hood, 0.003, hr)
        for q in (0, 16):
            P.append(lib.tube('piping', [hem(u, q) for u in (0.725, 0.45, 0.06, -0.41, -0.78, -0.92, -0.985, -1.05, -1.18, -1.262)], 0.0055, 4, m['hood']))
        P.append(lib.tube('piping', [hem(-1.262, q) for q in (0, 1, 3, 5, 8, 11, 13, 15, 16)], 0.0055, 5, m['hood']))
        P.append(lib.tube('piping', [back(a, 0.886) + (back(a, 0.886) - V(-0.9, 0, 0.886)).normalized() * 0.003 for a in lin(-BACK.half, BACK.half, 16)], 0.006, 3, m['hood']))

    # ---- front wheel: deep mudguard with the head lamp on it, trailing link and spring
    def fsec(a):
        r, w = 0.286, 0.100 * min(1.0, 0.62 + max(0.0, a - 32) / 60)
        d = 0.085 * min(1.0, 0.35 + max(0.0, a - 32) / 50)
        return [(-w, r - d), (-w * 0.99, r - d * 0.45), (-w * 0.80, r - 0.012), (-w * 0.35, r), (w * 0.35, r), (w * 0.80, r - 0.012), (w * 0.99, r - d * 0.45), (w, r - d)]
    fs = fsec if not lod else (lambda a: [fsec(a)[k] for k in (0, 2, 5, 7)])
    fg = arch_grid('fguard', FW, RT, fs, 32, 152, 10 if not lod else 3, m['green'], V(FW, 0, RT), 0.006 if not lod else 0.0)
    S += [fg] if not lod else vlib.backed(fg)
    lamp = [(0.0, -0.165), (0.040, -0.150), (0.066, -0.095), (0.078, -0.02), (0.080, 0.045)]
    lx, lz = 1.212, 0.506
    fwd = (math.radians(86), 0, 0)
    S.append(lib.lathe('nacelle', lamp if not lod else [lamp[0], lamp[3], (0.0, 0.06)], 16 if not lod else 6, m['green'], axis='Z', cap=not lod, smooth_angle=60))
    lib.xform(S[-1], V(lx, 0, lz), fwd)
    if not lod:
        lens = lib.pbr('auto_lens', '#d6dcde', 0.06, 0.55, var=0.05, var_scale=120)
        S.append(lib.lathe('ring', [(0.064, 0.046), (0.083, 0.042), (0.086, 0.056), (0.073, 0.070), (0.064, 0.064)], 18, m['chrome'], cap=False))
        lib.xform(S[-1], V(lx, 0, lz), fwd)
        S.append(lib.lathe('headlamp', [(0.0, 0.080), (0.036, 0.075), (0.070, 0.062), (0.070, 0.040)], 18, lens, cap=False))
        lib.xform(S[-1], V(lx, 0, lz), fwd)
        S.append(lib.box('fflap', (0.185, 0.008, 0.150), loc=V(0.800, 0, 0.265), mat=m['flap'], rot=(math.radians(-16), 0, 0)))
        S.append(lib.tube('link', [V(FW, 0.088, RT), V(FW - 0.11, 0.094, 0.285), V(0.945, 0.060, 0.45), V(0.910, 0.0, 0.60)], 0.020, 7, dark))
        S.append(lib.cyl('spring', 0.034, 0.20, loc=V(1.035, 0.118, 0.350), mat=lib.pbr('auto_spring', '#8b8f92', 0.4, 0.8, stripes=(2, 0.022, 0.5, '#26282a')), axis='Z', segs=10, rot=(math.radians(14), 0, 0)))
        S.append(lib.cyl('faxle', 0.018, 0.20, loc=V(FW, 0.02, RT), mat=m['chrome'], axis='X', segs=8))
    # ---- driver's place: dash shelf, column, handlebar, meter, mirrors
    if not lod:
        bd = BZ(0.995)
        ring = [cowl(t, bd) for t in lin(-0.80, 0.80, 12)]
        ring = [(p.x * 0.965, p.y + 0.026) for p in ring]
        P.append(lib.prism('dash', ring + [(0.40, -0.80), (-0.40, -0.80)], 'Z', 0.975, 1.005, black))
        ax = lambda z: (STEER[0][0] + STEER[1][0] / STEER[1][1] * (z - STEER[0][1]))
        S.append(lib.tube('column', [V(ax(0.56), 0, 0.56), V(ax(1.00), 0, 1.00)], 0.024, 10, dark))
        hu, hz = ax(1.02), 1.02
        S.append(lib.box('headset', (0.19, 0.11, 0.075), loc=V(hu, 0, hz), mat=m['green'], bev=0.022, seg=2))
        S.append(lib.cyl('clock', 0.043, 0.012, loc=V(hu - 0.012, 0, hz + 0.042), mat=lib.pbr('auto_dial', '#bdbdb4', 0.3), axis='Z', segs=14))
        bar = [V(hu - 0.165, 0.365, hz - 0.01), V(hu - 0.085, 0.24, hz + 0.008), V(hu, 0.09, hz), V(hu, -0.09, hz), V(hu - 0.085, -0.24, hz + 0.008), V(hu - 0.165, -0.365, hz - 0.01)]
        S.append(lib.tube('handlebar', lib.fillet(bar, 0.05, 3), 0.0125, 8, m['chrome']))
        for sd in (-1, 1):
            S.append(lib.tube('grip', [V(hu - 0.168, sd * 0.370, hz - 0.011), V(hu - 0.092, sd * 0.251, hz + 0.007)], 0.019, 8, black))
            S.append(lib.tube('lever', [V(hu - 0.055, sd * 0.235, hz), V(hu - 0.070, sd * 0.30, hz), V(hu - 0.115, sd * 0.385, hz - 0.012)], 0.006, 5, m['chrome']))
            mu, ms, mz = 0.640, sd * 0.655, 1.335
            P.append(lib.tube('mstalk', [V(0.640, sd * 0.535, 1.225), V(0.648, sd * 0.600, 1.245), V(mu + 0.01, ms, mz - 0.05)], 0.0065, 6, m['steel']))
            P.append(lib.lathe('mirror', [(0.0, 0.026), (0.040, 0.022), (0.058, 0.006), (0.060, 0.0), (0.0, -0.001)], 12, black, axis='Z'))
            lib.xform(P[-1], V(mu, ms, mz), (math.radians(90), 0, math.radians(sd * -12)))
            P.append(lib.cyl('mglass', 0.053, 0.004, loc=V(mu - 0.003, ms, mz), mat=m['chrome'], axis='Y', segs=12, rot=(0, 0, math.radians(sd * -12))))
            t0, t1 = t_at(0.935, 0.872, 0), t_at(0.755, 0.872, 0)
            ind = [(sd * a, BZ(z)) for a, z in ((t0, 0.838), (t1, 0.838), (t1, 0.898), (t0, 0.898))]
            ind = rounded(ind if sd > 0 else ind[::-1], 0.012, 2)
            P.append(vlib.panel('indbase', vlib.offset(cowl, 0.012, inn), vlib.shrink(ind, -0.010), [], black, step=(0.08, 0.08), ref=inn, thick=0.014))
            P.append(vlib.panel('ind', vlib.offset(cowl, 0.026, inn), ind, [], lib.pbr('auto_amber', '#c9640b', 0.14, var=0.08, var_scale=90), step=(0.08, 0.08), ref=inn, thick=0.016))
        p0, p1 = t_at(0.088, 0.83), t_at(0.318, 0.83)
        pc = rect(p0, BZ(0.765), p1, BZ(0.895))
        fp = vlib.panel('fplate', vlib.offset(cowl, 0.012, inn), pc, [], plate_mat('auto_fplate_m', 'KA 05\nAB 4721', 0.235, 0.135, 1.00, 0.830, 'F', s_c=0.203, color='#f0c51c'), step=(0.09, 0.2), ref=inn, thick=0.008, lining=black)
        P.append(fp)
        # where the printed plates and the strip over the glass lie, for src/world/plates.ts: [x, z at the lower edge, z at the upper edge, x at the upper edge]
        g = vlib.offset(cowl, 0.0145, inn)
        row = lambda t, a, b, h=g: [round(h(t, a).x, 4), round(-h(t, a).y, 4), round(-h(t, b).y, 4), round(h(t, b).x, 4)]
        lib.log('PLATE front', [row(t, BZ(0.765), BZ(0.895)) for t in lin(p0, p1, 6)])
        g2 = vlib.offset(cowl, 0.004, inn)
        lib.log('STRIP front', [row(t, BZ(1.492), BZ(1.556), g2) for t in lin(-0.56, 0.56, 10)])
        g3 = vlib.offset(back, 0.004, br)
        lib.log('BACK text', [[round(g3(a, 0.955).x, 4), round(-g3(a, 0.955).y, 4), round(-g3(a, 1.055).y, 4), round(g3(a, 1.055).x, 4)] for a in lin(-0.46, 0.46, 6)])
        # fare meter on the near-side pole, its display towards the passengers
        P.append(lib.box('meter', (0.17, 0.095, 0.125), loc=V(-0.060, 0.455, 1.160), mat=black, bev=0.012))
        P.append(lib.box('meterarm', (0.06, 0.03, 0.03), loc=V(-0.105, 0.55, 1.150), mat=m['steel']))
        P.append(lib.prism('meterfoot', [(0.03, 1.10), (0.10, 1.10), (0.115, 0.925), (0.085, 0.925)], 'X', 0.42, 0.49, dark))
        mp = Proj(-0.20, -0.05, 0.37, 0.54, 1.095, 1.225)
        c = mp.canvas('B', 900, bg=M('#0a0a0a', 0.2))
        c.text(0.455, 1.175, '30.00', 0.040, M('#d8331c', 0.3), font='din')
        c.text(0.455, 1.125, 'FARE Rs', 0.015, M('#a9a9a0', 0.4), font='arialb')
        P.append(lib.box('meterface', (0.150, 0.004, 0.100), loc=V(-0.110, 0.455, 1.160), mat=lib.proj_material('auto_meter', mp, {'B': c.save('meter')}, uv_weight=4.0)))
        fl = Proj(-0.1, 0.1, 0.37, 0.54, 1.22, 1.29)
        c = fl.canvas('F', 900, bg=M('#9c1a1c', 0.4))
        c.text(0.455, 1.255, 'FOR HIRE', 0.021, M('#eee9dc', 0.4), font='arialb')
        P.append(lib.box('flag', (0.15, 0.006, 0.050), loc=V(-0.045, 0.455, 1.252), mat=lib.proj_material('auto_flag', fl, {'F': c.save('flag'), 'B': c.save('flag')}, uv_weight=4.0)))
        # marigolds along the glass, a towel over the bar: every one of them has something
        gold = lib.pbr('auto_gold', '#c9740c', 0.9, var=0.35, var_scale=120, stripes=(0, 0.031, 0.35, '#8c4a0a'), **{'uv_weight': 0.8})
        P.append(lib.tube('garland', [vlib.offset(cowl, -0.045, inn)(-0.44 + 0.88 * k / 18, BZ(1.530 - 0.045 * abs(math.sin(k * math.pi / 6)))) for k in range(19)], 0.014, 4, gold))
        cloth = lib.pbr('auto_cloth', '#8c2f22', 0.95, var=0.18, var_scale=30, stripes=(0, 0.045, 0.16, '#c9a77a'), **{'uv_weight': 0.7})
        fold = lambda a, b: V(hu - 0.045 + 0.020 * math.sin(b * 1.1) * (1 if a < 0.5 else 1) + (0.026 if a > 0.5 else -0.026) * min(1, abs(a - 0.5) * 9) + 0.010 * math.sin(a * 5 + b * 2.3) * abs(a - 0.5), -0.205 + b * 0.030 + 0.012 * math.sin(a * 3 + b), hz + 0.022 - abs(a - 0.5) * 2 * (0.235 + 0.03 * math.sin(b * 1.7)))
        S.append(vlib.grid('towel', fold, [0, 0.15, 0.32, 0.46, 0.5, 0.54, 0.68, 0.85, 1.0], [-2, -1, 0, 1, 2], cloth, ref=('dir', V(1, 0, 0.2)), thick=0.004, smooth=70, even=False))
    # ---- wheels
    if lod:
        for uc, s in ((FW, 0.0), (RW, 0.575), (RW, -0.575)):
            P.append(lib.cyl('tyre', RT, 0.10, loc=V(uc, s, RT), mat=m['tyre'], axis='X', segs=9))
    else:
        hole = lib.pbr('auto_hole', '#0c0c0c', 0.9)
        for uc, s, o, D in ((FW, 0.0, 1, S), (RW, 0.575, 1, P), (RW, -0.575, -1, P)):
            D += vlib.steel_wheel('wheel', uc, s, RT, 0.104, 0.118, m['tyre'], m['rim'], hole_m=hole, hub_m=m['steel'], segs=18, holes=5, out=o, dish=0.014, face=0.016)
        S.append(lib.lathe('fdisc', [(0.128, -0.036), (0.112, -0.038), (0.100, -0.020), (0.045, -0.026), (0.040, -0.044), (0.0, -0.046)], 20, m['rim'], axis='Z', cap=False, smooth_angle=32))
        S[-1].data.transform(lib.Matrix.Rotation(math.pi / 2, 4, 'Y'))
        lib.xform(S[-1], V(FW, 0, RT))
        vlib.orient(S[-1], ('dir', V(0, -1, 0)))
    if lod:
        return P + S
    vlib.moves(S, 1.0)
    vlib.moves(L, 0.5)
    return P + S + L, G


def auto():
    bk = lib.Baker('auto_rickshaw', tex=1536, orm=768, ao_dist=0.55, tinted=True, lod_tex=256)
    parts, panes = build_auto()
    bk.add(*parts)
    for g, a in panes:
        bk.glass(g, alpha=a)
    return bk.finish(lod=lambda: build_auto(lod=True), mid=dict(ratio=0.10, error=0.010, keep='lens|ind|headlamp|meterface|flag|mirror|rplate|fplate|lamp_base|lid',
                     drop='wheel_nut|wheel_hole|hinge|lock|clock|lever|batt|dleg|dframe|dbackpost|axle|arm|damper|silencer|boxrib|spring|faxle|stringer|mglass|headset|column|chassis|welt|shelf|wiperarm|pan|fin|fan|fanhub|filter|hose|bay|engine|tie|meterarm|meterfoot|badge|slot|garland|toolbox|cover|tailpipe|beltbead'))


PROPS = {'auto_rickshaw': auto}
