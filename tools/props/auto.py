"""
`auto_rickshaw`: the Bajaj RE class three-wheeler every Bengaluru street is full of, in the city's gas livery: green
lower body, yellow band and cowl, yellow rexine hood. Proportions measured from side photographs of real ones
(2635 x 1300 x 1700 mm, wheelbase 2000, 4.00-8 tyres): head lamp on the front mudguard, deep cowl with a wrap-round
screen, driver's saddle right behind the handlebar, battery box and curved partition behind him, one bench for the
passengers under a stitched hood that closes the back with a small window. Open sides, bars on the off side.
Vehicle frame (u forward, s left, z up).
"""
import math
from mathutils import Vector
import lib
import vlib
from lib import V, Mat, Proj
from vlib import curve, lin, rect, rounded
from two_wheelers import plate_mat, arc_part

FW, RW, RT = 1.07, -0.93, 0.212
GREEN, YELLOW, HOOD = '#0d6a42', '#eda80f', '#efc71a'
BELT = 0.985          # green below, yellow above on the cowl
BAND = 0.845          # the same at the rear body


def M(c, rough=0.4, metal=0.0, tint=0.0):
    return Mat(c, rough, metal, tint)


# ------------------------------------------------------------------------------------------------ the sheet metal
UF = curve([(0.27, 0.60), (0.33, 0.72), (0.40, 0.83), (0.50, 0.94), (0.60, 1.03), (0.70, 1.075), (0.85, 1.10), (0.99, 1.115), (1.06, 1.125), (1.15, 1.10), (1.35, 1.05), (1.60, 0.985), (1.66, 0.95)])
UR = curve([(0.27, 0.47), (0.50, 0.485), (0.75, 0.51), (0.99, 0.575), (1.15, 0.625), (1.30, 0.66), (1.55, 0.70), (1.66, 0.715)])
WF = curve([(0.27, 0.42), (0.40, 0.47), (0.60, 0.53), (0.80, 0.565), (0.99, 0.585), (1.15, 0.58), (1.35, 0.555), (1.60, 0.515), (1.66, 0.50)])


def cowl(t, z):
    """t -1 … 1 round the front from the right door edge to the left one."""
    a = max(-1.0, min(1.0, t)) * math.pi / 2
    c, s = math.cos(a), math.sin(a)
    e = 2 / 3.1
    return V(UR(z) + (UF(z) - UR(z)) * max(0.0, c) ** e, math.copysign(abs(s) ** e, s) * WF(z), z)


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
    out = [c[0]]
    for i, (sx, sy) in ((1, (1, 0)), (2, (0, 0))):
        pass
    return [c[0]] + vlib.rounded([c[0], c[1], c[2], c[3]], [0, r, r, 0], 5)[1:-1] + [c[3]]


TUB = Path(ushape(-0.49, -1.285, 0.612, 0.07))


def tub(a, z):
    p = TUB(a)
    k = 1.0 - 0.012 * max(0.0, (0.60 - z) / 0.2)
    return V(-1.0 + (p.x + 1.0) * k, p.y * (1.0 - 0.02 * max(0.0, (0.55 - z) / 0.2)), z)


BACK = Path(ushape(-0.735, -1.275, 0.608, 0.11))
BULGE = curve([(0.92, 1.0), (1.05, 1.018), (1.25, 1.024), (1.45, 1.012), (1.56, 0.99)])


def back(a, z):
    p, k = BACK(a), BULGE(z)
    return V(-1.0 + (p.x + 1.0) * (1 + (k - 1) * 1.6 if p.x < -1.0 else 1.0), p.y * k, z)


CROWN = curve([(0.74, 1.672), (0.60, 1.69), (0.30, 1.702), (-0.40, 1.71), (-0.98, 1.70), (-1.12, 1.675), (-1.22, 1.615), (-1.285, 1.53), (-1.305, 1.475)])
HOODW = curve([(0.74, 0.515), (0.60, 0.585), (0.35, 0.618), (-0.98, 0.628), (-1.15, 0.622), (-1.25, 0.605), (-1.305, 0.585)])
HEM = curve([(0.74, 1.585), (0.45, 1.545), (0.0, 1.535), (-0.73, 1.52), (-1.10, 1.47), (-1.305, 1.44)])


def hood(u, q):
    """q 0 … 1 from the left hem over the roof to the right hem"""
    a = q * math.pi
    c, s = math.cos(a), math.sin(a)
    e = 2 / 4.2
    sag = 0.010 * math.cos(u * 2 * math.pi / 0.47)          # the rexine sinks a little between the hoops
    return V(u, math.copysign(abs(c) ** e, c) * HOODW(u), HEM(u) + (CROWN(u) + sag * max(0.0, s) - HEM(u)) * max(0.0, s) ** e)


# ------------------------------------------------------------------------------------------------ paint
def livery(proj):
    green, yellow, black = M(GREEN, 0.3), M(YELLOW, 0.3), M('#141414', 0.5)
    dkg, ltg, white = M('#094b2f', 0.35), M('#1f8658', 0.28), M('#eceae2', 0.4)
    views = {}
    for view in ('L', 'R'):
        c = proj.canvas(view, 300, bg=green)
        c.rect(0.40, BELT, 1.40, 1.80, yellow)
        c.rect(0.40, BELT - 0.006, 1.40, BELT + 0.004, black)
        c.rect(-1.40, BAND, -0.40, 1.00, yellow)
        c.rect(-1.40, BAND - 0.005, -0.40, BAND + 0.003, black)
        for z in (0.775, 0.70):                                    # pressed ribs of the rear flank
            c.line(-1.26, z, -0.68, z, dkg, 0.012)
            c.line(-1.26, z + 0.008, -0.68, z + 0.008, ltg, 0.005)
        for z in (0.64, 0.56, 0.48):                               # battery box
            c.line(-0.15, z, 0.02, z, dkg, 0.010)
            c.line(-0.15, z + 0.007, 0.02, z + 0.007, ltg, 0.004)
        c.text(-0.93, 0.735, 'SEATING CAPACITY 3+1', 0.022, white, font='arialb')
        c.text(-1.05, 0.895, 'L P G', 0.040, M('#0d5a36', 0.35), font='arialb')
        c.rect(-0.95, 0.865, -0.78, 0.925, M('#e9e9e4', 0.35), r=0.006)      # permit plate
        c.text(-0.865, 0.907, 'DL 4721 / 09', 0.013, black, font='arialb')
        c.text(-0.865, 0.882, 'BENGALURU CITY', 0.012, M('#1d3f8c', 0.35), font='arialb')
        views[view] = c.save(f'auto_{view}', noise=0.010)
    f = proj.canvas('F', 420, bg=green)
    f.rect(-0.70, BELT, 0.70, 1.80, yellow)
    f.rect(-0.70, BELT - 0.006, 0.70, BELT + 0.004, black)
    f.line(-0.30, 0.94, -0.16, 0.50, dkg, 0.010)                    # pressed edges either side of the wheel bulge
    f.line(0.30, 0.94, 0.16, 0.50, dkg, 0.010)
    f.line(-0.292, 0.94, -0.152, 0.50, ltg, 0.005)
    f.line(0.292, 0.94, 0.152, 0.50, ltg, 0.005)
    for z in (0.60, 0.565, 0.53):
        f.line(-0.09, z, 0.09, z, M('#0a0c0b', 0.7), 0.012)         # louvres
    f.stext(0.0, 1.075, 'ನಮ್ಮ ಆಟೋ', 0.075, M('#a8161c', 0.35))
    f.text(-0.36, 0.76, 'LPG', 0.04, M('#eef2ee', 0.4), font='arialb')
    views['F'] = f.save('auto_F', noise=0.010)
    b = proj.canvas('B', 420, bg=green)
    b.rect(-0.70, BAND, 0.70, 1.00, yellow)
    b.rect(-0.70, BAND - 0.005, 0.70, BAND + 0.003, black)
    b.rect(-0.375, 0.545, 0.375, 0.925, M('#0a3a25', 0.5), r=0.012)          # engine lid: shadow line and panel
    b.rect(-0.368, 0.552, 0.368, 0.918, green, r=0.010)
    b.rect(-0.368, BAND, 0.368, 0.918, yellow, r=0.008)
    b.text(0.470, 0.885, 'LPG AUTO', 0.026, black, font='arialb') # not its number: those differ from auto to auto (src/world/plates.ts)
    b.text(-0.465, 0.568, 'STOP', 0.026, M('#f2efe6', 0.4), font='arialblack')
    views['B'] = b.save('auto_B', noise=0.010)
    t = proj.canvas('T', 120, bg=yellow)
    views['T'] = t.save('auto_T', noise=0.015)
    return lib.proj_material('auto_body', proj, views, sharp=6.0, uv_weight=1.7, grime=0.50, grime_z=(0.22, 0.62), grime_col='#7b6a52')


def hood_paint(proj):
    """Yellow rexine with its seams; the back carries a hand-painted blessing round the window."""
    y, seam, edge = M(HOOD, 0.52), M('#8a7110', 0.7), M('#d8b112', 0.5)
    views = {}
    for view in ('L', 'R'):
        c = proj.canvas(view, 260, bg=y)
        for u in (0.30, -0.17, -0.64, -1.06):
            c.line(u, 1.50, u, 1.80, seam, 0.004)
            c.line(u + 0.012, 1.50, u + 0.012, 1.80, edge, 0.010)
        c.polyline([(0.74, 1.60), (0.45, 1.563), (0.0, 1.553), (-0.73, 1.538), (-1.02, 1.50)], seam, 0.003)
        c.line(-1.35, 0.962, -0.70, 0.962, seam, 0.004)
        for k in range(5):
            c.ellipse(-1.22 + k * 0.115, 0.948, 0.006, 0.006, M('#c9ccd0', 0.2, 1.0))
        c.polyline([(-0.80, 1.00), (-0.80, 1.45), (-1.18, 1.45), (-1.18, 1.00), (-0.80, 1.00)], M('#d9b414', 0.55), 0.010)
        views[view] = c.save(f'hood_{view}', noise=0.012)
    b = proj.canvas('B', 420, bg=y)
    b.line(-0.70, 0.962, 0.70, 0.962, seam, 0.004)
    for k in range(9):
        b.ellipse(-0.54 + k * 0.135, 0.948, 0.006, 0.006, M('#c9ccd0', 0.2, 1.0))
    b.stext(0.0, 1.055, 'ಅಮ್ಮನ ಆಶೀರ್ವಾದ', 0.105, M('#a8161c', 0.4))
    b.line(-0.70, 1.455, 0.70, 1.455, seam, 0.003)
    views['B'] = b.save('hood_B', noise=0.012)
    t = proj.canvas('T', 200, bg=y)
    for u in (0.30, -0.17, -0.64, -1.06):
        t.line(-0.7, u, 0.7, u, seam, 0.004)
        t.line(-0.7, u + 0.012, 0.7, u + 0.012, edge, 0.010)
    for s in (-0.46, 0.46):
        t.line(s, -1.35, s, 0.80, seam, 0.004)
    views['T'] = t.save('hood_T', noise=0.02)
    views['F'] = views['B']
    return lib.proj_material('auto_hood', proj, views, sharp=5.0, uv_weight=1.15, grime=0.35, grime_z=(0.90, 1.25), grime_col='#8d7638')


# ------------------------------------------------------------------------------------------------ build
def materials(lod):
    if lod:
        m = lib.pbr('auto_lod', '#808080')
        return {k: m for k in ('body', 'hood', 'seat', 'mat', 'dark', 'black', 'chrome', 'tyre', 'rim', 'cream', 'steel', 'grey', 'green')}
    proj = Proj(-1.36, 1.36, -0.72, 0.72, 0.0, 1.80)
    w = lambda k: {'uv_weight': k}
    return {
        'body': livery(proj), 'hood': hood_paint(proj),
        'green': lib.pbr('auto_green', GREEN, 0.32, var=0.05, grime=0.55, grime_z=(0.20, 0.66), grime_col='#7b6a52', **w(0.55)),
        'seat': lib.pbr('auto_seat', '#173a63', 0.42, var=0.10, var_scale=60, **w(0.6)),
        'mat': lib.pbr('auto_mat', '#1d1e1e', 0.85, var=0.10, grime=0.8, grime_z=(0.36, 0.62), stripes=(0, 0.024, 0.45, '#111212'), **w(0.7)),
        'dark': lib.pbr('auto_dark', '#191b1b', 0.6, var=0.08, grime=0.5, grime_z=(0.05, 0.5), **w(0.35)),
        'black': lib.pbr('auto_black', '#101112', 0.35, var=0.03, **w(0.4)),
        'chrome': lib.pbr('auto_chrome', '#d2d4d6', 0.14, 1.0, var=0.02, **w(0.4)),
        'tyre': lib.pbr('auto_tyre', '#1b1b1c', 0.9, var=0.04, grime=0.6, grime_z=(0.0, 0.25), grime_col='#7a6a55', **w(0.7)),
        'rim': lib.pbr('auto_rim', '#3b3e40', 0.45, 0.6, var=0.05, grime=0.5, grime_z=(0.0, 0.3), **w(0.7)),
        'cream': lib.pbr('auto_lining', '#cfc6ac', 0.8, var=0.08, var_scale=12, **w(0.35)),
        'steel': lib.pbr('auto_steel', '#20262a', 0.4, 0.5, var=0.04, **w(0.35)),
        'grey': lib.pbr('auto_grey', '#4d5355', 0.5, 0.3, var=0.06, **w(0.45)),
    }


def build_auto(lod=False):
    m = materials(lod)
    P, G = [], []          # parts, panes
    body, dark, black = m['body'], m['dark'], m['black']
    inn = V(0.4, 0, 0.9)

    # ---- cowl with its wrap-round screen
    ws = rounded([(-0.86, 1.165), (0.86, 1.165), (0.80, 1.585), (-0.80, 1.585)], [0.07, 0.07, 0.10, 0.10], 4)
    if lod:
        P += vlib.backed(vlib.grid('cowl', cowl, lin(-1, 1, 8), [0.27, 0.50, 0.78, 0.985, 1.16, 1.60, 1.66], body, ref=inn))
    else:
        P.append(vlib.panel('cowl', cowl, rect(-1, 0.27, 1, 1.66), [ws], body, step=(0.075, 0.075), ref=inn, thick=0.018, lining=dark, rim=body))
        G.append((vlib.pane('screen', cowl, ws, step=(0.075, 0.15), ref=inn), 0.22))
        P.append(vlib.seal('screen_seal', cowl, ws, 0.013, black, ref=inn, segs=6, step=(0.07, 0.12)))
        for sg in (-1, 1):
            P.append(lib.tube('mullion', [cowl(sg * 0.645, z) for z in lin(1.165, 1.585, 4)], 0.011, 6, black))
        P.append(lib.tube('wiper', [vlib.offset(cowl, 0.022, inn)(x, z) for x, z in ((0.10, 1.15), (0.06, 1.30), (-0.20, 1.44))], 0.006, 5, black))
        P.append(lib.tube('wiperarm', [vlib.offset(cowl, 0.012, inn)(0.10, 1.12), vlib.offset(cowl, 0.022, inn)(0.10, 1.15)], 0.009, 5, black))
        # sun strip along the top of the glass
        sp = Proj(0.8, 1.2, -0.5, 0.5, 1.47, 1.60)
        c = sp.canvas('F', 700, bg=M('#173f8f', 0.35))
        c.rect(-0.5, 1.482, 0.5, 1.488, M('#f2c21a', 0.35))
        c.stext(0.0, 1.532, 'ಶ್ರೀ ಗಣೇಶ ಪ್ರಸನ್ನ', 0.07, M('#f6e9b8', 0.35))
        P.append(vlib.panel('strip', vlib.offset(cowl, 0.001, inn), rounded([(-0.60, 1.485), (0.60, 1.485), (0.60, 1.578), (-0.60, 1.578)], 0.0), [], lib.proj_material('auto_strip', sp, {'F': c.save('strip')}, uv_weight=2.0), step=(0.1, 0.1), ref=inn))
    # the peak over it runs back under the hood
    cap = lambda t, k: (lambda p: V(-p.y * (1 - k) + 0.64 * k, p.x * (1 - 0.04 * k), 1.66 + 0.030 * math.sin(k * math.pi / 2)))(cowl(t, 1.66))
    P.append(vlib.grid('peak', cap, lin(-1, 1, 14 if not lod else 6), lin(0, 1, 3 if not lod else 1), body, ref=V(0.5, 0, 1.0), thick=0.0 if lod else 0.012, lining=dark, rim=body, even=False))

    # ---- rear body: flanks with the wheel arches and the tail in one sheet
    a0, a1 = TUB.at_u(-0.735, 1), TUB.at_u(-1.0, 1)
    A = lambda u, sd: (TUB.at_u(u, sd))
    left = [(-0.735, 0.965), (-0.70, 0.86), (-0.655, 0.76), (-0.625, 0.62), (-0.585, 0.50), (-0.50, 0.42), (-0.492, 0.33), (-0.66, 0.33)]
    arch = [(RW + 0.285 * math.cos(math.radians(d)), RT + 0.02 + 0.285 * math.sin(math.radians(d))) for d in (24, 45, 67, 90, 113, 135, 156)]
    tail = [(-1.225, 0.36)]
    lo = [(A(u, 1), z) for u, z in left + arch + tail]
    ro = [(A(u, -1), z) for u, z in left + arch + tail]
    outline = lo + [(-0.50, 0.40), (0.50, 0.40)][::(1 if lo[-1][0] < 0 else -1)] + list(reversed(ro))
    tr = V(-0.9, 0, 0.8)
    P.append(vlib.panel('tub', tub, outline, [], body, step=(0.14, 0.12) if not lod else (0.5, 0.35), ref=tr, thick=0.0 if lod else 0.014, lining=dark))
    if not lod:
        for sg in (-1, 1):       # chrome bead round the door cut, flared mudguards
            P.append(lib.tube('bead', [vlib.offset(tub, 0.002, tr)(A(u, sg), z) for u, z in left[:6]], 0.011, 6, m['chrome']))
        for z in (0.80, 0.745, 0.69, 0.635):    # louvres pressed into the lid
            for sg in (-1, 1):
                P.append(lib.box('rib', (0.23, 0.012, 0.022), loc=V(-1.290, sg * 0.165, z), mat=body, bev=0.005))
        for sg in (-1, 1):       # tail lamps
            P.append(lib.box('lamp_base', (0.092, 0.03, 0.215), loc=V(-1.295, sg * 0.50, 0.70), mat=black, bev=0.012))
            for z, col_, h in ((0.765, '#b0120f', 0.075), (0.695, '#d9790c', 0.055), (0.633, '#dcdcd6', 0.05)):
                P.append(lib.box('lens', (0.074, 0.02, h), loc=V(-1.312, sg * 0.50, z), mat=lib.pbr('auto_l' + col_[1:], col_, 0.12, var=0.04, var_scale=160), bev=0.006))
        P.append(lib.box('hinge', (0.05, 0.02, 0.018), loc=V(-1.293, 0.25, 0.915), mat=m['chrome'], bev=0.004))
        P.append(lib.box('hinge', (0.05, 0.02, 0.018), loc=V(-1.293, -0.25, 0.915), mat=m['chrome'], bev=0.004))
        P.append(lib.cyl('lock', 0.014, 0.02, loc=V(-1.296, 0.0, 0.575), mat=m['chrome'], axis='Y', segs=10))
        rp = lib.box('rplate', (0.30, 0.010, 0.15), loc=V(-1.348, 0.0, 0.455))
        lib.set_material(rp, plate_mat('auto_rplate_m', 'KA 05 AB\n4721', 0.30, 0.15, -1.348, 0.455, 'B', color='#f0c51c'))
        P.append(rp)
    P.append(lib.box('bumper', (1.16, 0.045, 0.055), loc=V(-1.315, 0, 0.395), mat=black, bev=0.0 if lod else 0.012))
    n = 9 if not lod else 3
    for sg in (-1, 1):
        P.append(arc_part('mudguard', RW, RT + 0.02, 0.276, 0.290, 0.085, 18, 158, n, m['green'], s0=sg * 0.607, lip=0.008))
        if not lod:
            P.append(lib.box('flap', (0.13, 0.010, 0.24), loc=V(-1.235, sg * 0.575, 0.235), mat=black, rot=(math.radians(-4), 0, 0)))

    # ---- floor: driver's pan, step for the passengers
    P.append(lib.box('pan', (1.02, 1.17, 0.060), loc=V(0.065, 0, 0.305), mat=m['green'], bev=0.0 if lod else 0.012))
    if not lod:
        P.append(lib.box('panmat', (0.90, 0.60, 0.012), loc=V(0.33, 0, 0.340), mat=m['mat']))
        P.append(lib.box('step', (1.13, 0.36, 0.03), loc=V(-0.33, 0, 0.385), mat=dark, bev=0.008))
        P.append(lib.box('stepmat', (1.02, 0.32, 0.012), loc=V(-0.33, 0, 0.405), mat=m['mat']))
        P.append(lib.box('riser', (1.16, 0.02, 0.27), loc=V(-0.505, 0, 0.51), mat=dark))
        P.append(lib.box('wells', (0.98, 0.72, 0.30), loc=V(-0.90, 0, 0.47), mat=dark))        # engine bay seen through the arches
        P.append(lib.box('engine', (0.50, 0.42, 0.24), loc=V(-0.93, 0.02, 0.24), mat=m['grey'], bev=0.05, seg=2))
        P.append(lib.cyl('silencer', 0.055, 0.42, loc=V(-1.08, -0.30, 0.22), mat=dark, axis='Y', segs=12))
        P.append(lib.cyl('axle', 0.028, 1.10, loc=V(RW, 0, RT), mat=dark, axis='X', segs=8))
        for sg in (-1, 1):
            P.append(lib.tube('arm', [V(-0.62, sg * 0.34, 0.30), V(RW, sg * 0.46, RT)], 0.026, 6, dark))
            P.append(lib.cyl('damper', 0.034, 0.24, loc=V(RW + 0.06, sg * 0.46, 0.36), mat=m['grey'], axis='Z', segs=8))
        P.append(lib.box('chassis', (0.62, 1.30, 0.06), loc=V(0.0, 0, 0.255), mat=dark))
    else:
        P.append(lib.box('wells', (0.98, 0.72, 0.45), loc=V(-0.90, 0, 0.42), mat=dark))

    # ---- battery box behind the driver, curved partition on top, rail and poles
    P.append(lib.box('box', (1.10, 0.215, 0.365), loc=V(-0.070, 0, 0.515), mat=m['green'], bev=0.0 if lod else 0.014))
    prof = [(-0.170, 0.69), (-0.172, 0.80), (-0.135, 0.875), (-0.05, 0.925), (0.09, 0.945)]
    pf = lambda k, s: (lambda i, f: V(prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f, s, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f))(min(3, int(k)), k - min(3, int(k)))
    P.append(vlib.grid('partition', pf, [0, 1, 2, 3, 4] if not lod else [0, 2, 4], [-0.53, 0.53], m['grey'], ref=V(0.2, 0, 0.6), thick=0.010 if not lod else 0.0, smooth=50))
    if not lod:
        for sg in (-1, 1):                                      # closed ends
            P.append(lib.prism('cheek', [(-u, z) for u, z in prof] + [(-0.030, 0.69)], 'X', sg * 0.522 - 0.005, sg * 0.522 + 0.005, m['grey']))
    back_pad = dict(size=(0.40, 0.075, 0.24), loc=V(-0.015, 0, 1.065), rot=(math.radians(-6), 0, 0))
    if lod:
        P += [lib.box('dback', **back_pad, mat=m['seat']), lib.box('dseat', (0.52, 0.40, 0.10), loc=V(0.235, 0, 0.745), mat=m['seat']),
              lib.box('bench', (1.12, 0.46, 0.13), loc=V(-0.72, 0, 0.70), mat=m['seat']), lib.box('bback', (1.10, 0.09, 0.52), loc=V(-0.985, 0, 1.04), mat=m['seat'], rot=(math.radians(-9), 0, 0))]
    else:
        P.append(vlib.pad('dback', mat=m['seat'], r=0.03, **back_pad))
        for s in (-0.13, 0.13):
            P.append(lib.tube('dbackpost', [V(-0.05, s, 0.90), V(-0.035, s, 1.02)], 0.010, 6, m['steel']))
        P.append(vlib.pad('dseat', (0.54, 0.42, 0.085), V(0.235, 0, 0.755), m['seat'], r=0.03, crown=0.012))
        P.append(lib.box('dframe', (0.50, 0.40, 0.02), loc=V(0.235, 0, 0.708), mat=m['steel']))
        for u in (0.06, 0.41):
            for s in (-0.23, 0.23):
                P.append(lib.tube('dleg', [V(u, s, 0.335), V(u, s, 0.705)], 0.012, 6, m['steel']))
        P.append(lib.box('batt', (0.24, 0.18, 0.20), loc=V(0.20, -0.02, 0.445), mat=black, bev=0.01))
        P.append(lib.cyl('extinguisher', 0.045, 0.26, loc=V(0.10, 0.36, 0.48), mat=lib.pbr('auto_red', '#a3161a', 0.3), axis='Z', segs=12))
        P.append(vlib.pad('bench', (1.14, 0.47, 0.13), V(-0.715, 0, 0.705), m['seat'], r=0.035, crown=0.014))
        P.append(vlib.pad('bback', (1.12, 0.10, 0.54), V(-0.985, 0, 1.045), m['seat'], r=0.04, rot=(math.radians(-9), 0, 0)))
        for z in (0.99, 1.13):                                  # welts across the back rest, and its tricolour strip
            P.append(lib.tube('welt', [V(-0.925 - (z - 1.045) * 0.158, -0.53, z), V(-0.925 - (z - 1.045) * 0.158, 0.53, z)], 0.006, 5, lib.pbr('auto_welt', '#c9b98a', 0.5)))
        for sg in (-1, 1):                                      # bolsters in the corners
            P.append(vlib.pad('bolster', (0.06, 0.26, 0.42), V(-0.875, sg * 0.555, 1.02), m['seat'], r=0.025))
        P.append(lib.box('shelf', (1.14, 0.26, 0.015), loc=V(-1.14, 0, 0.955), mat=dark))
        for sg in (-1, 1):
            P.append(lib.tube('pole', [V(-0.175, sg * 0.545, 0.68), V(-0.185, sg * 0.575, 1.16), V(-0.19, sg * 0.585, 1.62)], 0.0125, 8, m['steel']))
            P.append(lib.tube('post', [V(-0.735, sg * 0.590, 0.93), V(-0.735, sg * 0.590, 1.60)], 0.013, 8, m['steel']))
            P.append(lib.tube('edge', [vlib.offset(back, 0.002, V(-0.8, 0, 1.2))(sg * BACK.half * 0.999, z) for z in lin(0.94, 1.55, 6)], 0.009, 6, black))
            P.append(lib.tube('sill', [V(0.565, sg * 0.512, 0.300), V(-0.435, sg * 0.512, 0.300)], 0.012, 6, black))
            for z in (0.63, 0.55, 0.47):                        # ribs pressed into the ends of the battery box
                P.append(lib.box('boxrib', (0.008, 0.16, 0.016), loc=V(-0.07, sg * 0.551, z), mat=m['green'], bev=0.0035))
            P.append(lib.tube('fpole', [V(0.70, sg * 0.525, 1.52), V(0.55, sg * 0.555, 1.625)], 0.011, 6, m['steel']))
        P.append(lib.tube('rail', [V(-0.178, -0.55, 0.985), V(-0.178, 0.55, 0.985)], 0.012, 8, m['chrome']))
        for z in (0.86, 1.02, 1.18):                            # off side closed by bars
            P.append(lib.tube('bar', [V(-0.18, -0.575, z), V(-0.735, -0.592, z)], 0.010, 6, m['steel']))
        # hoops and stringers that carry the hood
        for u in (0.30, -0.17, -0.64):
            P.append(lib.tube('hoop', [vlib.offset(hood, -0.016, V(-0.3, 0, 1.0))(u, q) for q in (0.02, 0.10, 0.16, 0.24, 0.36, 0.5, 0.64, 0.76, 0.84, 0.90, 0.98)], 0.0095, 6, m['steel']))
        for sg in (-1, 1):
            P.append(lib.tube('stringer', [V(0.70, sg * 0.50, 1.595), V(0.3, sg * 0.585, 1.585), V(-0.73, sg * 0.592, 1.57), V(-1.16, sg * 0.57, 1.55)], 0.0095, 6, m['steel']))

    # ---- the hood: roof with its valance, and the closed back with its window
    hr = V(-0.3, 0, 1.0)
    P.append(vlib.grid('hood', hood, [0.74, 0.66, 0.54, 0.42, 0.30, 0.18, 0.06, -0.06, -0.17, -0.29, -0.41, -0.53, -0.64, -0.78, -0.92, -1.04, -1.14, -1.21, -1.26, -1.29, -1.305] if not lod else [0.74, 0.45, -0.98, -1.18, -1.305],
                       [0, 0.05, 0.09, 0.13, 0.17, 0.22, 0.28, 0.36, 0.44, 0.5, 0.56, 0.64, 0.72, 0.78, 0.83, 0.87, 0.91, 0.95, 1] if not lod else [0, 0.13, 0.25, 0.5, 0.75, 0.87, 1], m['hood'], ref=hr, thick=0.0 if lod else 0.007, lining=m['cream'], rim=m['hood'], smooth=60, even=False))
    if lod:
        P += vlib.backed(P.pop())
    win = rect(-0.27, 1.145, 0.27, 1.375, 0.07, 5)
    br = V(-0.8, 0, 1.2)
    if lod:
        P.append(vlib.panel('back', back, rect(-BACK.half, 0.94, BACK.half, 1.53), [], m['hood'], step=(0.55, 0.6), ref=br))
    else:
        P.append(vlib.panel('back', back, rect(-BACK.half, 0.935, BACK.half, 1.56), [win], m['hood'], step=(0.13, 0.11), ref=br, thick=0.007, lining=m['cream'], rim=m['hood'], smooth=60, even=False))
        G.append((vlib.pane('backglass', back, win, ref=br), 0.45))
        P.append(vlib.seal('backseal', back, win, 0.011, m['hood'], ref=br, segs=6, step=0.1))
        hem = vlib.offset(hood, 0.004, hr)
        P.append(lib.tube('piping', [hem(u, 0.0) for u in lin(0.74, -1.305, 12)], 0.006, 5, m['hood']))
        P.append(lib.tube('piping', [hem(u, 1.0) for u in lin(0.74, -1.305, 12)], 0.006, 5, m['hood']))
        P.append(lib.tube('piping', [back(a, 0.940) + (back(a, 0.94) - V(-0.9, 0, 0.94)).normalized() * 0.004 for a in lin(-BACK.half, BACK.half, 26)], 0.0065, 5, black))

    # ---- front wheel: mudguard with the head lamp, trailing link and spring
    P.append(arc_part('fguard', FW, RT, 0.232, 0.242, 0.165, 8, 150, 10 if not lod else 4, m['green'], lip=0.012))
    lamp = [(0.0, -0.13), (0.045, -0.12), (0.070, -0.07), (0.082, 0.0), (0.084, 0.07)]
    P.append(lib.lathe('nacelle', [(r, h) for r, h in lamp] if not lod else [lamp[0], lamp[3], (0.0, 0.07)], 16 if not lod else 6, m['green'], axis='Z', cap=not lod, smooth_angle=60))
    lib.xform(P[-1], V(1.205, 0, 0.520), (math.radians(90), 0, 0))
    if not lod:
        lens = lib.pbr('auto_lens', '#e3e8ea', 0.05, 0.55, var=0.05, var_scale=120)
        P.append(lib.lathe('ring', [(0.066, 0.068), (0.086, 0.066), (0.089, 0.080), (0.074, 0.092), (0.066, 0.086)], 18, m['chrome'], cap=False))
        lib.xform(P[-1], V(1.205, 0, 0.520), (math.radians(90), 0, 0))
        P.append(lib.lathe('headlamp', [(0.0, 0.098), (0.04, 0.094), (0.072, 0.084), (0.072, 0.06)], 18, lens, cap=False))
        lib.xform(P[-1], V(1.205, 0, 0.520), (math.radians(90), 0, 0))
        P.append(lib.tube('link', [V(FW, 0.085, RT), V(FW - 0.10, 0.092, 0.30), V(0.93, 0.06, 0.50), V(0.90, 0.0, 0.60)], 0.020, 7, dark))
        P.append(lib.cyl('spring', 0.034, 0.20, loc=V(1.03, 0.115, 0.36), mat=lib.pbr('auto_spring', '#8b8f92', 0.4, 0.8, stripes=(2, 0.022, 0.5, '#26282a')), axis='Z', segs=10, rot=(math.radians(14), 0, 0)))
        P.append(lib.cyl('faxle', 0.018, 0.20, loc=V(FW, 0.02, RT), mat=m['chrome'], axis='X', segs=8))
    # ---- driver's place: dash shelf, column, handlebar, meter, mirrors
    if not lod:
        ring = [cowl(t, 1.0) for t in lin(-0.74, 0.74, 14)]
        ring = [(p.x * 0.965, p.y + 0.030) for p in ring]
        P.append(lib.prism('dash', ring + [(0.36, -0.88), (-0.36, -0.88)], 'Z', 0.985, 1.020, black))
        P.append(lib.tube('column', [V(0.90, 0, 0.58), V(0.775, 0, 1.03)], 0.026, 10, dark))
        P.append(lib.box('headset', (0.20, 0.10, 0.075), loc=V(0.765, 0, 1.045), mat=black, bev=0.02, seg=2))
        P.append(lib.cyl('clock', 0.045, 0.012, loc=V(0.765, 0, 1.088), mat=lib.pbr('auto_dial', '#d8d8d0', 0.3), axis='Z', segs=16))
        bar = [V(0.66, 0.36, 1.045), V(0.70, 0.22, 1.055), V(0.765, 0.08, 1.05), V(0.765, -0.08, 1.05), V(0.70, -0.22, 1.055), V(0.66, -0.36, 1.045)]
        P.append(lib.tube('handlebar', lib.fillet(bar, 0.05, 3), 0.0125, 8, m['chrome']))
        for sg in (-1, 1):
            P.append(lib.tube('grip', [V(0.655, sg * 0.375, 1.045), V(0.690, sg * 0.245, 1.054)], 0.019, 8, black))
            P.append(lib.tube('lever', [V(0.72, sg * 0.23, 1.05), V(0.735, sg * 0.30, 1.05), V(0.715, sg * 0.37, 1.045)], 0.006, 5, m['chrome']))
            P.append(lib.tube('mstalk', [cowl(sg * 0.985, 1.42), V(0.74, sg * 0.655, 1.44)], 0.007, 6, black))
            P.append(lib.cyl('mirror', 0.050, 0.022, loc=V(0.74, sg * 0.700, 1.44), mat=black, axis='Y', segs=16))
            P.append(lib.cyl('mglass', 0.045, 0.004, loc=V(0.728, sg * 0.700, 1.44), mat=m['chrome'], axis='Y', segs=16))
            ind = rect(0.50, 0.835, 0.66, 0.895, 0.012, 2) if sg > 0 else rect(-0.66, 0.835, -0.50, 0.895, 0.012, 2)
            P.append(vlib.panel('indbase', vlib.offset(cowl, 0.012, inn), vlib.shrink(ind, -0.008), [], black, step=(0.05, 0.08), ref=inn, thick=0.014))
            P.append(vlib.panel('ind', vlib.offset(cowl, 0.026, inn), ind, [], lib.pbr('auto_amber', '#d9760a', 0.12, var=0.05, var_scale=160), step=(0.05, 0.08), ref=inn, thick=0.016))
        fp = vlib.panel('fplate', vlib.offset(cowl, 0.010, inn), rect(0.10, 0.795, 0.36, 0.935), [], plate_mat('auto_fplate_m', 'KA 05\nAB 4721', 0.235, 0.14, 1.09, 0.865, 'F', s_c=0.2775, color='#f0c51c'), step=(0.09, 0.2), ref=inn, thick=0.008, lining=black)
        P.append(fp)
        # fare meter on the near-side pole, its display towards the passengers
        P.append(lib.box('meter', (0.17, 0.085, 0.13), loc=V(-0.155, 0.455, 1.20), mat=black, bev=0.012))
        P.append(lib.box('meterarm', (0.05, 0.03, 0.03), loc=V(-0.18, 0.55, 1.19), mat=m['steel']))
        mp = Proj(-0.30, -0.10, 0.37, 0.54, 1.135, 1.265)
        c = mp.canvas('B', 900, bg=M('#0a0a0a', 0.2))
        c.text(0.455, 1.215, '30.00', 0.042, M('#ff3b1f', 0.3), font='din')
        c.text(0.455, 1.165, 'FARE Rs', 0.016, M('#c9c9c0', 0.4), font='arialb')
        P.append(lib.box('meterface', (0.150, 0.004, 0.105), loc=V(-0.200, 0.455, 1.20), mat=lib.proj_material('auto_meter', mp, {'B': c.save('meter')}, uv_weight=4.0)))
        fl = Proj(-0.2, 0.0, 0.37, 0.54, 1.27, 1.33)
        c = fl.canvas('F', 900, bg=M('#b3171c', 0.4))
        c.text(0.455, 1.30, 'FOR HIRE', 0.021, M('#f5f1e6', 0.4), font='arialb')
        P.append(lib.box('flag', (0.15, 0.006, 0.050), loc=V(-0.125, 0.455, 1.30), mat=lib.proj_material('auto_flag', fl, {'F': c.save('flag'), 'B': c.save('flag')}, uv_weight=4.0)))
        # a horn bulb and a garland: every one of them has something
        gold, leaf = lib.pbr('auto_gold', '#e08a0a', 0.8, var=0.2, var_scale=200), lib.pbr('auto_leaf', '#2f5a22', 0.8)
        for k in range(15):
            x = -0.62 + 1.24 * k / 14
            p = vlib.offset(cowl, -0.045, inn)(x, 1.525 - 0.035 * abs(math.sin(k * math.pi / 3.5)))
            P.append(lib.cyl('flower', 0.017, 0.020, loc=p, mat=gold if k % 4 else leaf, axis='Z', segs=6))
    # ---- wheels
    if lod:
        for uc, s in ((FW, 0.0), (RW, 0.575), (RW, -0.575)):
            P.append(lib.cyl('tyre', RT, 0.10, loc=V(uc, s, RT), mat=m['tyre'], axis='X', segs=10))
    else:
        hole = lib.pbr('auto_hole', '#0c0c0c', 0.9)
        for uc, s, o in ((FW, 0.0, 1), (RW, 0.575, 1), (RW, -0.575, -1)):
            P += vlib.steel_wheel('wheel', uc, s, RT, 0.102, 0.112, m['tyre'], m['rim'], hole_m=hole, hub_m=m['chrome'], segs=20, holes=6, out=o, dish=0.016, face=0.022)
        P.append(lib.cyl('fdisc', 0.105, 0.03, loc=V(FW, -0.03, RT), mat=m['rim'], axis='X', segs=20))
    return P if lod else (P, G)


def auto():
    bk = lib.Baker('auto_rickshaw', tex=1536, orm=768, ao_dist=0.55, tinted=False, lod_tex=256)
    parts, panes = build_auto()
    bk.add(*parts)
    for g, a in panes:
        bk.glass(g, alpha=a)
    return bk.finish(lod=lambda: build_auto(lod=True), mid=dict(ratio=0.10, error=0.010, keep='lens|ind|headlamp|meterface|flag|mirror|rplate|fplate|extinguisher|lamp_base',
                     drop='wheel_nut|wheel_hole|hinge|lock|clock|lever|batt|dleg|dframe|dbackpost|axle|arm|damper|silencer|boxrib|spring|faxle|stringer|mglass|headset|column|chassis|welt|shelf|wiperarm|pan'))


PROPS = {'auto_rickshaw': auto}
