"""Kit "room": indoor furniture and lived-in things: classrooms, safe room, labs, auditorium, kitchen, hostel. See kit.py."""
import math, random
from mathutils import Vector, Matrix
import lib
from kit import *
from kit import _label_obj
from kit_dress import n3, fabric, pole, paper_sheet

ITEMS = {}


def item(w=1.0):
    def deco(fn):
        ITEMS[fn.__name__] = (fn, w)
        return fn
    return deco


def build(only=None):
    K = Kit('room')
    for name, (fn, w) in ITEMS.items():
        if only and name not in only:
            continue
        fn(K.item(name, w))
    K.finish()


def steel():
    return M('rm_steel', '#b3b7ba', 0.32, 0.9, wear=0.1, dirt=0.35)


def kitchen():  # bright stainless steel of plates and tumblers: half diffuse, or it mirrors the dark ground and looks black
    return M('rm_kitchen', '#d2d5d6', 0.26, 0.5, var=0.04, wear=0.05, dirt=0.25)


def tumbler(loc):
    return lathe([(0.0, 0.0), (0.0262, 0.0), (0.0335, 0.0830), (0.0348, 0.0860), (0.0338, 0.0868), (0.0322, 0.0830), (0.0250, 0.0040), (0.0, 0.0040)], 18, kitchen(), loc, cap=False)


def dark():
    return M('rm_dark', '#1c1d20', 0.6, dirt=0.3)


def lam():      # white laminate with brown edges showing at the corners
    return M('rm_lam', '#d8d3c6', 0.45, var=0.05, wear=0.35, wear_col='#6d4a2c', wear_metal=0, dirt=0.35, stain=0.2)


def ply():
    return M('rm_ply', '#a57a49', 0.62, color2='#8f6338', var=0.12, scale=5, wear=0.2, wear_col='#c9a574', wear_metal=0, dirt=0.4)


# ------------------------------------------------------------------------------------------------ classrooms
def shell_chair(c, legs):
    """Moulded plastic shell on a bent steel tube frame (classrooms, labs); seat 0.44 m."""
    prof = [(-0.215, 0.425), (-0.20, 0.445), (-0.10, 0.435), (0.05, 0.43), (0.15, 0.445), (0.19, 0.50), (0.215, 0.62), (0.235, 0.74), (0.25, 0.83)]

    def fn(u, v):
        t = v * (len(prof) - 1)
        i = min(int(t), len(prof) - 2)
        f = t - i
        y, z = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f
        x = (u - 0.5) * 2
        w = 0.215 - 0.02 * max(0, v - 0.75) * 4
        up = 0.028 * abs(x) ** 3
        return (x * w, y - (up if v > 0.55 else 0) * 1.0, z + (up if v < 0.6 else 0))
    P = [sheet(4, 10, fn, c, 0, 50)]
    for sx in (-1, 1):
        P.append(tube([(sx * 0.20, -0.21, 0.0), (sx * 0.175, -0.17, 0.42), (sx * 0.175, 0.13, 0.42), (sx * 0.20, 0.21, 0.0)], 0.011, legs, 5))
    for y in (-0.12, 0.1):
        P.append(tube([(-0.175, y, 0.42), (0.175, y, 0.42)], 0.009, legs, 4))
    return P


@item(0.9)
def chair(it):
    it.add(*shell_chair(M('ch_blue', '#1f3f6e', 0.45, var=0.05, wear=0.12, wear_col='#7f94b4', wear_metal=0, dirt=0.35, dust=0.25), steel()))


@item(0.9)
def chair_orange(it):
    it.add(*shell_chair(M('ch_orange', '#c2541d', 0.45, var=0.05, wear=0.12, wear_col='#e0a582', wear_metal=0, dirt=0.35, dust=0.25), steel()))


@item(0.9)
def stool(it):         # lab stool: round wooden seat on four legs with a foot ring
    s = M('so_paint', '#4d5358', 0.5, 0.3, wear=0.35, dirt=0.4)
    P = [cyl(0.165, 0.028, (0, 0, 0.625), ply(), segs=20)]
    for k in range(4):
        a = pi / 4 + k * pi / 2
        P.append(tube([(0.12 * math.cos(a), 0.12 * math.sin(a), 0.61), (0.19 * math.cos(a), 0.19 * math.sin(a), 0.0)], 0.011, s, 6))
    P.append(tube([(0.163 * math.cos(k * pi / 6), 0.163 * math.sin(k * pi / 6), 0.23) for k in range(12)], 0.008, s, 5, closed=True))
    it.add(*P)


@item(0.75)
def desk(it):          # two-seat classroom bench-desk of a Bengaluru engineering college: laminate top, book shelf, steel frame
    f = M('ds_frame', '#3a4046', 0.5, 0.4, wear=0.3, dirt=0.4)
    P = [box((1.2, 0.42, 0.025), (0, 0, 0.755), lam(), 0.004), box((1.12, 0.32, 0.012), (0, 0.03, 0.60), ply(), 0.002), box((1.14, 0.012, 0.30), (0, 0.17, 0.56), ply(), 0.002)]
    for sx in (-1, 1):
        x = sx * 0.55
        P += [box((0.03, 0.03, 0.74), (x, -0.17, 0.37), f), box((0.03, 0.03, 0.74), (x, 0.17, 0.37), f), box((0.03, 0.34, 0.03), (x, 0, 0.12), f), box((0.03, 0.34, 0.03), (x, 0, 0.73), f)]
    P.append(box((1.1, 0.03, 0.03), (0, 0.0, 0.12), f))
    it.add(*P)


@item(0.75)
def desk_exam(it):
    desk(it)
    it.add(paper_sheet('sheet_a', -0.28, -0.02, 0.1, 1, 0.7695), paper_sheet('sheet_b', 0.26, -0.03, -0.14, 2, 0.7695), paper_sheet('sheet_c', 0.31, 0.03, 0.3, 3, 0.7710))
    it.add(tube([(-0.12, -0.08, 0.772), (-0.02, -0.02, 0.772)], 0.004, M('pen', '#1d3f9a', 0.4), 6))


@item(0.7)
def bench_seat(it):    # the matching long seat
    f = M('ds_frame', '#3a4046', 0.5, 0.4)
    P = [box((1.2, 0.27, 0.025), (0, 0, 0.445), ply(), 0.004)]
    for sx in (-1, 1):
        P += [box((0.03, 0.03, 0.43), (sx * 0.5, -0.1, 0.215), f), box((0.03, 0.03, 0.43), (sx * 0.5, 0.1, 0.215), f), box((0.03, 0.2, 0.03), (sx * 0.5, 0, 0.42), f)]
    P.append(box((1.0, 0.03, 0.03), (0, 0, 0.12), f))
    it.add(*P)


@item(0.7)
def table(it):         # 1.5 x 0.75 folding table, used everywhere
    f = M('ds_frame', '#3a4046', 0.5, 0.4)
    P = [box((1.5, 0.75, 0.03), (0, 0, 0.735), lam(), 0.005), box((1.4, 0.03, 0.05), (0, -0.32, 0.70), f), box((1.4, 0.03, 0.05), (0, 0.32, 0.70), f)]
    for sx in (-1, 1):
        P.append(tube([(sx * 0.64, -0.32, 0.0), (sx * 0.64, -0.32, 0.70)], 0.014, f, 6))
        P.append(tube([(sx * 0.64, 0.32, 0.0), (sx * 0.64, 0.32, 0.70)], 0.014, f, 6))
        P.append(tube([(sx * 0.64, -0.32, 0.12), (sx * 0.64, 0.32, 0.12)], 0.010, f, 5))
    it.add(*P)


@item(0.7)
def school_desk(it):
    it.add(ph('SchoolDesk_01', 700))


@item(0.7)
def office_desk(it):
    it.add(ph('metal_office_desk', 900))


@item(0.6)
def barricade_pile(it):      # desks and chairs jammed into a doorway: 2.3 m wide, 1.9 m high, 1.1 m deep
    f = M('ds_frame', '#3a4046', 0.5, 0.4)
    c = M('ch_blue', '#1f3f6e', 0.45)
    o2 = M('ch_orange', '#c2541d', 0.45)

    class L:
        def __init__(s): s.o = []
        def add(s, *a): s.o += [x for x in a if x is not None]

    def grab(fn, *a):
        t = L()
        fn(t, *a) if fn is not shell_chair else t.add(*shell_chair(*a))
        return lib.join([q for q in t.o if not q.get('label')], 'g')
    def at(o, loc, rot):      # about the middle of the piece
        return move(move(o, (0, 0, -0.4)), loc, rot)
    ch = lambda col_: grab(shell_chair, col_, steel())
    it.add(move(grab(desk), (-0.56, 0.05, 0.0), (0, 0, 0.12)), move(grab(desk), (0.60, 0.12, 0.0), (0, 0, -0.10)),
           at(grab(desk), (0.0, 0.02, 1.17), (pi, 0.05, 0.06)), at(grab(desk), (0.2, -0.42, 0.36), (1.42, 0.08, 0.12)),
           at(ch(c), (-0.72, 0.0, 1.18), (0.4, 2.5, 0.5)), at(ch(o2), (0.85, -0.02, 1.06), (-1.2, 0.3, 2.4)),
           at(ch(c), (-0.92, -0.42, 0.40), (0.35, 0.25, 2.7)), at(ch(c), (0.1, 0.02, 1.62), (0.5, 1.9, 1.4)))
    w = M('pl_wood', '#a07c50', 0.9, color2='#7a6244', var=0.14, scale=5, dirt=0.5, stain=0.3, bevel=0.003)
    it.add(box((2.3, 0.03, 0.16), (0, -0.12, 1.2), w, 0.004, (0, 0.10, 0.02)), box((2.3, 0.03, 0.16), (0.03, 0.42, 0.95), w, 0.004, (0, -0.16, -0.02)))


@item(0.7)
def boards(it):        # planks nailed over a 1.2 m door
    w = M('pl_wood', '#a07c50', 0.9, color2='#7a6244', var=0.14, scale=5, dirt=0.5, stain=0.3, bevel=0.003)
    n = M('bd_nail', '#77797a', 0.4, 0.9)
    R = random.Random(9)
    P = []
    for k in range(5):
        a = R.uniform(-0.16, 0.16)
        z = 0.35 + k * 0.40
        P.append(box((1.5 + R.random() * 0.25, 0.028, 0.16), (R.uniform(-0.05, 0.05), 0.0 - 0.012 * (k % 2), z), w, 0.004, (0, a, 0)))
        for sx in (-1, 1):
            for q in (-0.03, 0.035):
                P.append(cyl(0.006, 0.006, (sx * 0.66, -0.018 - 0.012 * (k % 2), z - sx * a * 0.66 + q), n, 'Y', 6))
    it.add(*P)


@item(1.0)
def whiteboard(it, key='whiteboard'):    # on a wheeled stand; the plan of the campus
    s = steel()
    d = dark()
    P = [box((1.86, 0.03, 1.26), (0, 0, 1.33), s, 0.006), box((1.4, 0.07, 0.02), (0, -0.05, 0.69), s, 0.004)]
    for sx in (-1, 1):
        x = sx * 0.96
        P.append(box((0.035, 0.035, 1.9), (x, 0, 1.0), s, 0.004))
        P.append(box((0.04, 0.62, 0.04), (x, 0, 0.09), s, 0.004))
        for sy in (-1, 1):
            P.append(cyl(0.035, 0.025, (x, sy * 0.28, 0.036), d, 'X', 10))
    P.append(box((1.9, 0.03, 0.035), (0, 0, 0.3), s))
    for k, c in enumerate(('#1a4fa0', '#b3261e', '#17803c')):
        P.append(tube([(-0.4 + k * 0.16, -0.055, 0.708), (-0.28 + k * 0.16, -0.05, 0.708)], 0.008, M(f'mk_{k}', c, 0.4), 6))
    it.add(*P)
    it.add(label(key, 1.78, 1.18, (0, -0.0165, 1.33)))


# ------------------------------------------------------------------------------------------------ safe room
def matt(it, c1, c2, z0=0.0):
    f = M('mt_' + c1[1:], c1, 0.93, stripes=(0, 0.055, 0.42, c2), var=0.07, dirt=0.4, stain=0.3, weave=0.3, bevel=0.0)

    def side(s):
        def fn(u, v):
            x, y = (u - 0.5) * 0.86, (v - 0.5) * 1.88
            e = min(u, 1 - u) * 0.86, min(v, 1 - v) * 1.88
            r = min(1.0, min(e) / 0.07)
            puff = 0.055 * math.sqrt(max(0.0, 1 - (1 - r) ** 2))
            tuft = 0.012 * (math.cos(x * 2 * pi / 0.29) + math.cos(y * 2 * pi / 0.31)) * (r > 0.9)
            return (x + 0.015 * n3(y, 1, z0, 2), y + 0.01 * n3(x, 3, z0, 3), z0 + 0.06 + s * (puff + tuft * 0.5) + (0.006 * n3(x, y, 3, 4) if s > 0 else 0))
        return fn
    a, b = sheet(12, 22, side(1), f, smooth=70), sheet(6, 8, lambda u, v: side(-1)(1 - u, v), f, smooth=70)
    it.add(a, b)


def pillow(c, x, y, z, a, st=0.35):
    f = M('pw_' + c[1:], c, 0.93, stain=st, dirt=0.35, weave=0.25, bevel=0.0)

    def sd(s):
        def fn(u, v):
            px, py = (u - 0.5) * 2, (v - 0.5) * 2
            t = max(0.0, (1 - px ** 4) * (1 - py ** 4)) ** 0.5
            return (px * 0.29 * (1 - 0.06 * (1 - py * py)), py * 0.19 * (1 - 0.08 * (1 - px * px)), s * 0.065 * t + 0.008 * n3(px, py, 2, 2) * t)
        return fn
    o = lib.join([sheet(8, 6, sd(1), f, smooth=80), sheet(8, 6, lambda u, v: sd(-1)(1 - u, v), f, smooth=80)], 'pw')
    return move(o, (x, y, z + 0.065), (0, 0, a))


def quilt(c, c2, W, L, x0, y0, seed, z0=0.125, stripes=None, over=0.12):
    f = M('ql_' + c[1:], c, 0.95, color2=c2, scale=5, var=0.1, dirt=0.4, stripes=stripes, weave=0.35, bevel=0.0)

    def fn(u, v):
        x, y = x0 + (u - 0.5) * W, y0 + (v - 0.5) * L
        ov = max(0.0, abs(x) - 0.43)
        z = z0 + 0.03 + 0.045 * n3(x, y, seed, 5) + 0.05 * abs(n3(x, y, seed + 4, 2.6)) + 0.012 * n3(x, y, seed, 16)
        if ov > 0:
            z = max(0.012, z - ov * 1.4)
            x = math.copysign(0.43 + ov * 0.55, x)
        return (x + 0.04 * n3(y, 2, seed, 3), y + 0.05 * n3(x, 5, seed, 2.4), z)
    return sheet(14, 16, fn, f, smooth=85)


@item(0.8)
def mattress(it):
    matt(it, '#c9c2ae', '#7c3b3b')


@item(0.8)
def bed_a(it):
    matt(it, '#c9c2ae', '#7c3b3b')
    it.add(pillow('#d9d3c2', 0.02, 0.72, 0.115, 0.1), quilt('#7b2d3a', '#4a2b56', 0.98, 1.15, 0.06, -0.25, 2.0))


@item(0.8)
def bed_b(it):
    matt(it, '#b9c3cc', '#36506e')
    it.add(pillow('#a9bccb', -0.05, 0.74, 0.115, -0.2), quilt('#3f5d50', '#6f7a48', 1.05, 0.9, -0.1, -0.45, 6.0, stripes=(1, 0.24, 0.2, '#c7b27a')))


@item(0.8)
def bed_c(it):         # on two pallets of folded blankets: pushed aside in a hurry
    matt(it, '#c9c2ae', '#7c3b3b')
    it.add(pillow('#c9a08a', 0.1, 0.66, 0.115, 0.5), quilt('#b07a2f', '#8c3f22', 0.7, 0.8, 0.28, 0.12, 9.0))


@item(0.9)
def mat_roll(it):      # rolled sleeping mat (chaape) with cords
    m = M('mr_mat', '#b59a5e', 0.9, stripes=(0, 0.16, 0.18, '#7a2d3f'), var=0.1, dirt=0.4)
    P = [cyl(0.095, 0.95, (0, 0, 0.095), m, 'X', 16)]
    for x in (-0.28, 0.28):
        P.append(tube([(x, 0.099 * math.cos(k * pi / 6), 0.095 + 0.099 * math.sin(k * pi / 6)) for k in range(12)], 0.004, M('mr_cord', '#e0d6b8', 0.9), 4, closed=True))
    it.add(*P)


@item(1.0)
def blankets(it):      # folded stack
    P = []
    cs = ['#6d2430', '#3e4a63', '#5e6b45', '#a88a55', '#4f3a4f']
    for k in range(5):
        P.append(box((0.52 - k * 0.012, 0.38 - 0.01 * (k % 2), 0.052), (0.006 * (k % 3), 0.004 * k, 0.026 + k * 0.054), fabric(f'fb_{k}', cs[k], stripes=(0, 0.17, 0.16, '#cbbd97') if k % 2 == 0 else None), 0.022, (0, 0, 0.04 * ((k * 7) % 3 - 1)), 2))
    it.add(*P)


@item(1.6)
def lantern(it):       # hurricane lantern: oil tank, burner, side tubes that carry the air, hood, wire guard, bail (its clear glass is not drawn)
    g = M('ln_green', '#2c4a3c', 0.45, 0.2, var=0.10, wear=0.5, wear_col='#8a7f70', wear_metal=0.6, dirt=0.5, stain=0.3)
    w, b = M('ln_wire', '#8b8d8c', 0.4, 0.6, dirt=0.4), M('ln_brass', '#9a783a', 0.4, 0.8, dirt=0.4)
    it.add(lathe([(0.0, 0.003), (0.050, 0.003), (0.054, 0.0), (0.059, 0.006), (0.060, 0.030), (0.054, 0.047), (0.036, 0.056), (0.030, 0.060), (0.030, 0.068), (0.0, 0.070)], 18, g, cap=False))
    it.add(lathe([(0.016, 0.066), (0.024, 0.074), (0.036, 0.080), (0.037, 0.086), (0.024, 0.092), (0.012, 0.106), (0.007, 0.128)], 14, b, cap=False), cyl(0.0035, 0.045, (0.028, -0.018, 0.076), w, 'X', 5, rot=(0, 0, -0.5)), cyl(0.0085, 0.004, (0.049, -0.029, 0.076), w, 'X', 8, rot=(0, 0, -0.5)), cyl(0.010, 0.010, (-0.024, -0.030, 0.056), b, segs=8))
    # hood: glass holder, slotted chimney, cap with its ring
    it.add(lathe([(0.030, 0.196), (0.037, 0.198), (0.037, 0.206), (0.028, 0.214), (0.028, 0.226), (0.047, 0.234), (0.049, 0.239), (0.030, 0.252), (0.026, 0.264), (0.036, 0.270), (0.034, 0.277), (0.012, 0.285), (0.0, 0.286)], 16, g, cap=False), lathe([(0.0, 0.215), (0.028, 0.213)], 10, g, cap=False))
    for q in range(6):
        a = 2 * pi * q / 6 + 0.3
        it.add(box((0.008, 0.002, 0.008), (math.cos(a) * 0.0283, math.sin(a) * 0.0283, 0.220), M('ln_dark', '#141413', 0.9), rot=(0, 0, a + pi / 2)))
    it.add(tube([(math.cos(a) * 0.010, 0, 0.293 + math.sin(a) * 0.010) for a in [2 * pi * q / 10 for q in range(10)]], 0.0016, w, 4, closed=True))
    for s in (-1, 1):
        it.add(tube([(s * 0.047, 0, 0.040), (s * 0.066, 0, 0.056), (s * 0.068, 0, 0.190), (s * 0.052, 0, 0.226), (s * 0.026, 0, 0.243)], 0.0075, g, 7, fil=0.018), cyl(0.0045, 0.008, (s * 0.077, 0, 0.176), w, 'X', 6))
    # guard: two hoops and four wires round the glass
    for z, q in ((0.122, 0.043), (0.160, 0.043)):
        it.add(tube([(math.cos(a) * q, math.sin(a) * q, z) for a in [2 * pi * i / 14 for i in range(14)]], 0.0011, w, 3, closed=True))
    for q in range(4):
        a = pi / 4 + q * pi / 2
        it.add(tube([(math.cos(a) * u, math.sin(a) * u, z) for u, z in ((0.036, 0.086), (0.043, 0.122), (0.043, 0.160), (0.036, 0.198))], 0.0011, w, 3))
    it.add(tube([(math.cos(a) * 0.080, 0, 0.176 + math.sin(a) * 0.170) for a in [pi * i / 14 for i in range(15)]], 0.0019, w, 4))
    it.lamp('flame', lathe([(0.0, 0.0), (0.009, 0.010), (0.011, 0.020), (0.005, 0.042), (0.0, 0.055)], 8, None, (0, 0, 0.126), cap=False))


@item(1.4)
def candles(it):       # five stubs on a steel plate, wax run down
    w = M('cd_wax', '#e9dfc4', 0.35, var=0.05, dirt=0.15)
    p = steel()
    k_ = M('cd_wick', '#1d1a17', 0.9)
    it.add(lathe([(0.0, 0.004), (0.12, 0.004), (0.135, 0.014), (0.138, 0.014), (0.122, 0.0), (0.0, 0.0)], 20, p, cap=False))
    fl = []
    for x, y, h, r in ((0, 0, 0.13, 0.019), (0.055, 0.03, 0.085, 0.017), (-0.05, 0.035, 0.06, 0.019), (0.02, -0.06, 0.045, 0.018), (-0.055, -0.04, 0.10, 0.016)):
        it.add(lathe([(r * 1.7, 0.005), (r * 1.25, 0.011), (r, 0.02), (r * 0.98, h), (r * 0.6, h - 0.004), (0.0, h - 0.006)], 10, w, (x, y, 0), cap=False), cyl(0.0014, 0.012, (x, y, h + 0.002), k_, segs=4))
        fl.append(lathe([(0.0, 0.0), (0.0048, 0.008), (0.005, 0.014), (0.002, 0.03), (0.0, 0.038)], 6, None, (x, y, h + 0.003), cap=False))
    it.lamp('flame', *fl)


@item(0.8)
def stringlights(it):  # 6 m of warm bulbs, ends at x = ±3, origin at the ends' height
    c = M('sl_cord', '#1d2a1f', 0.7)
    sag = lambda x: -0.42 * (1 - (x / 3) ** 2)
    it.add(tube([(-3 + k * 0.4, 0, sag(-3 + k * 0.4)) for k in range(16)], 0.0045, c, 4))
    P = []
    for k in range(20):
        x = -2.85 + k * 0.3
        it.add(cyl(0.011, 0.03, (x, 0, sag(x) - 0.017), c, segs=6))
        P.append(lathe([(0.0, -0.058), (0.012, -0.052), (0.018, -0.036), (0.012, -0.012), (0.008, 0.0)], 7, None, (x, 0, sag(x) - 0.03), cap=False))
    it.lamp('bulbs', *P)


@item(1.0)
def examboard(it):     # the same stand in the exam hall
    whiteboard(it, 'exam_board')


@item(1.2)
def booklets(it):      # two stacks of answer booklets, string round one of them
    R = random.Random(8)
    pg = M('bk_paper', '#e6e0cf', 0.9, var=0.04, dirt=0.25, stripes=(2, 0.0045, 0.35, '#c3bba6'))
    for x, n, h in ((-0.13, 5, 0.021), (0.13, 3, 0.021)):
        for k in range(n):
            a, dx, dy = R.uniform(-0.05, 0.05), R.uniform(-0.006, 0.006), R.uniform(-0.006, 0.006)
            it.add(box((0.21, 0.297, h - 0.001), (x + dx, dy, (k + 0.5) * h), pg, 0, (0, 0, a)))
        it.add(label('sheet_a' if n > 3 else 'sheet_c', 0.205, 0.29, (x + dx, dy, n * h + 0.001), (-pi / 2, 0, a)))
    it.add(tube([(-0.24, 0.0, 0.0), (-0.24, 0.0, 0.106), (-0.02, 0.0, 0.106), (-0.02, 0.0, 0.0)], 0.0018, M('bk_string', '#b89a5e', 0.95), 4))


@item(1.3)
def jug(it):           # bell-shaped steel water jug with its tumbler upside down on top
    s = kitchen()
    it.add(lathe([(0.0, 0.0), (0.086, 0.0), (0.093, 0.008), (0.093, 0.020), (0.090, 0.024), (0.090, 0.040), (0.080, 0.096), (0.064, 0.146), (0.042, 0.184), (0.033, 0.208), (0.035, 0.232), (0.042, 0.245), (0.0, 0.245)], 26, s, cap=False))
    it.add(lathe([(0.0455, 0.224), (0.0465, 0.226), (0.0455, 0.230), (0.035, 0.316), (0.031, 0.320), (0.0, 0.319)], 20, s, cap=False))
    it.add(tumbler((0.14, -0.05, 0)))


@item(1.0)
def wallclock(it):     # hall clock, 0.6 m, hangs on a wall (origin at its centre on the wall)
    k = dark()
    it.add(lathe([(0.0, 0.0), (0.30, 0.0), (0.305, 0.02), (0.30, 0.055), (0.285, 0.06), (0.28, 0.045), (0.0, 0.045)], 28, k, axis='Y', cap=False, rot=(0, 0, pi)))
    import bmesh
    vs, fs, x0, y0 = [(0, -0.047, 0)], [], *LABELS['clock'][:2]
    n = 28
    for i in range(n):
        a = i / n * 2 * pi
        vs.append((0.282 * math.cos(a), -0.047, 0.282 * math.sin(a)))
        fs.append((0, i + 1, (i + 1) % n + 1))
    uv = lambda p: ((x0 + 100 + p[0] / 0.282 * 95) / 2048, 1 - (y0 + 100 - p[2] / 0.282 * 95) / 2048)
    it.add(_label_obj(vs, fs, [uv(v) for v in vs], (0, 0, 0), (0, 0, 0)))


@item(1.0)
def watercan(it):      # 20 l drinking-water jar, blue
    b = M('wc_pc', '#3f86b8', 0.16, var=0.06, dirt=0.25, wear=0.1, wear_col='#a8c8dc', wear_metal=0)
    r = 0.135
    pr = [(0.0, 0.0), (0.12, 0.0), (r, 0.015)]
    for k in range(4):
        z = 0.06 + k * 0.072
        pr += [(r, z), (r - 0.012, z + 0.012), (r - 0.012, z + 0.03), (r, z + 0.042)]
    pr += [(r, 0.36), (0.09, 0.43), (0.03, 0.46), (0.028, 0.49), (0.0, 0.49)]
    it.add(lathe(pr, 18, b, cap=False), cyl(0.032, 0.03, (0, 0, 0.495), M('wc_cap', '#e8e8e4', 0.4), segs=12))


@item(0.9)
def dispenser(it):     # the jar upside down on a steel stand with a tap, steel tumblers
    s = steel()
    b = M('wc_pc', '#3f86b8', 0.16)
    it.add(box((0.36, 0.36, 0.03), (0, 0, 0.78), s, 0.004), box((0.30, 0.30, 0.14), (0, 0, 0.87), M('dp_white', '#dcdcd6', 0.4, dirt=0.4), 0.02, seg=2))
    for sx in (-1, 1):
        for sy in (-1, 1):
            it.add(box((0.028, 0.028, 0.78), (sx * 0.16, sy * 0.16, 0.39), s))
    r = 0.135
    it.add(lathe([(0.03, 0.93), (0.09, 0.99), (r, 1.05), (r, 1.12), (r - 0.012, 1.135), (r - 0.012, 1.15), (r, 1.165), (r, 1.25), (r - 0.012, 1.265), (r - 0.012, 1.28), (r, 1.295), (r, 1.38), (0.12, 1.40), (0.0, 1.40)], 18, b, cap=False))
    it.add(tube([(0, -0.15, 0.86), (0, -0.2, 0.86), (0, -0.2, 0.82)], 0.01, M('dp_tap', '#1c5fae', 0.4), 6))
    for k in range(3):
        it.add(lathe([(0.0, 0.0), (0.026, 0.0), (0.033, 0.085), (0.031, 0.085), (0.025, 0.004)], 12, s, (-0.1 + k * 0.08, -0.12, 0.795), cap=False))


@item(1.0)
def bucket(it):
    b = M('bk_blue', '#2563a8', 0.4, var=0.05, wear=0.15, wear_col='#86a8cc', wear_metal=0, dirt=0.4, stain=0.2)
    it.add(lathe([(0.0, 0.004), (0.11, 0.0), (0.145, 0.27), (0.158, 0.275), (0.156, 0.255), (0.14, 0.26), (0.105, 0.012), (0.0, 0.012)], 20, b, cap=False), tube([(-0.155, 0, 0.26), (-0.15, -0.06, 0.18), (0, -0.16, 0.14), (0.15, -0.06, 0.18), (0.155, 0, 0.26)], 0.004, steel(), 4, fil=0.06))
    m = lathe([(0.0, 0.0), (0.045, 0.0), (0.055, 0.11), (0.052, 0.11), (0.042, 0.006), (0.0, 0.006)], 12, M('bk_mug', '#b03a2e', 0.4), cap=False)
    it.add(move(m, (0.22, -0.1, 0.05), (pi / 2 - 0.1, 0, 0.8)))


@item(0.75)
def almirah(it):       # steel cupboard, one door ajar
    g = M('al_green', '#5c6f66', 0.45, 0.25, var=0.05, wear=0.35, dirt=0.45, dust=0.4)
    d = M('al_in', '#3b4541', 0.7)
    s = steel()
    P = [box((0.9, 0.02, 1.9), (0, 0.23, 0.98), d), box((0.02, 0.48, 1.9), (-0.44, 0, 0.98), g, 0.003), box((0.02, 0.48, 1.9), (0.44, 0, 0.98), g, 0.003), box((0.9, 0.48, 0.02), (0, 0, 1.93), g, 0.003), box((0.9, 0.48, 0.08), (0, 0, 0.06), g, 0.003)]
    for z in (0.5, 0.9, 1.3, 1.62):
        P.append(box((0.86, 0.44, 0.015), (0, 0.0, z), d))
    P.append(box((0.445, 0.02, 1.82), (-0.222, -0.245, 0.995), g, 0.004))
    P.append(move(box((0.445, 0.02, 1.82), (-0.222, 0, 0.995), g, 0.004), (0.445, -0.245, 0), (0, 0, 1.0)))
    P.append(box((0.02, 0.03, 0.12), (-0.04, -0.262, 1.02), s, 0.003))
    it.add(*P)
    R = random.Random(8)
    cs = ['#7a2422', '#254a78', '#2d5e3a', '#a88428', '#3a3a42', '#8a5a9a']
    for z in (0.508, 0.908, 1.308):
        x = -0.38
        while x < 0.36:
            w = 0.03 + R.random() * 0.045
            h = 0.24 + R.random() * 0.08
            if R.random() < 0.8:
                it.add(box((w - 0.003, 0.2, h), (x + w / 2, -0.06 + R.random() * 0.03, z + h / 2), M(f'bk_{R.randrange(6)}r', cs[R.randrange(6)], 0.7, dirt=0.3), 0.002, (0, 0.12 if R.random() < 0.15 else 0, 0)))
            x += w


@item(0.8)
def lockers(it):       # bank of 2 x 3 steel lockers
    g = M('lk_grey', '#8a9298', 0.45, 0.25, var=0.05, wear=0.3, dirt=0.45, dust=0.4)
    f = M('lk_door', '#4d6a86', 0.45, 0.2, var=0.05, wear=0.35, dirt=0.4)
    d = M('lk_in', '#23272a', 0.8)
    it.add(box((0.94, 0.45, 1.84), (0, 0.01, 0.94), g, 0.004), box((0.86, 0.38, 0.06), (0, 0, 0.03), d))
    for i in range(3):
        for j in range(2):
            x, z = -0.305 + i * 0.305, 0.485 + j * 0.90
            if i == 2 and j == 1:      # forced open
                it.add(box((0.28, 0.01, 0.86), (x, -0.217, z), d), move(box((0.285, 0.015, 0.865), (0.1425, 0, 0), f, 0.004), (x - 0.142, -0.225, z), (0, 0.02, -1.9)))
                continue
            it.add(box((0.288, 0.016, 0.87), (x, -0.222, z), f, 0.004), box((0.02, 0.02, 0.06), (x + 0.11, -0.236, z), steel(), 0.003))
            for q in range(4):
                it.add(box((0.14, 0.006, 0.008), (x, -0.231, z + 0.27 + q * 0.028), d))


@item(0.75)
def rack(it):
    it.add(ph('worn_metal_rack', 900))


@item(0.75)
def rack_loaded(it):   # the ration shelf
    it.add(ph('worn_metal_rack', 700))
    R = random.Random(12)
    s = steel()
    cs = [('#b98f5b', 0.9), ('#a8322a', 0.5), ('#d8c9a0', 0.8), ('#2d5e8a', 0.5), ('#3c6b3a', 0.6)]
    for z in (0.43, 0.92, 1.41):
        x = -0.36
        while x < 0.34:
            k = R.randrange(4)
            if k == 0:
                w, h = 0.2, 0.16 + R.random() * 0.1
                it.add(box((w, 0.26, h), (x + w / 2, -0.02, z + h / 2), M('ct_card', '#b98f5b', 0.9, var=0.07, dirt=0.4), 0.004))
            elif k == 1:
                w, h = 0.09, 0.17
                for y in (-0.12, 0.03):
                    it.add(cyl(0.043, h, (x + w / 2, y, z + h / 2), M(f'tin_{R.randrange(3)}', ['#a8322a', '#2d5e8a', '#caa23a'][R.randrange(3)], 0.4, 0.3, wear=0.2), segs=12))
            elif k == 2:
                w, h = 0.13, 0.20
                it.add(lathe([(0.0, 0.0), (0.058, 0.002), (0.06, 0.15), (0.045, 0.165), (0.045, 0.2), (0.0, 0.2)], 12, s, (x + w / 2, -0.06, z), cap=False))
            else:
                w, h = 0.24, 0.12
                it.add(move(pillow('#cfc4a6', 0, 0, 0, 0), (x + w / 2, -0.03, z), (0, 0, 0), (0.42, 0.75, 0.9)))
            x += w + 0.02


@item(0.9)
def sacks(it):         # rice / onion sacks
    j = M('sk_jute', '#a98b5c', 0.95, var=0.12, dirt=0.4, stain=0.2, weave=0.5, bevel=0.0)
    w = M('sk_poly', '#d9d6c9', 0.75, var=0.06, dirt=0.4, stripes=(0, 0.45, 0.10, '#1f7a4a'), weave=0.35, bevel=0.0)

    def sack(m, x, y, z, a, s=1.0):
        def fn(u, v):
            t = u * 2 * pi
            yy = (v - 0.5) * 2
            e = max(0.0, 1 - abs(yy) ** 5) ** 0.5
            ct, st = math.cos(t), math.sin(t)
            q = (abs(ct) ** 3 + abs(st) ** 3) ** (-1 / 3)
            return (ct * q * 0.21 * s * (0.55 + 0.45 * e), yy * 0.36 * s, 0.11 * s + st * q * 0.115 * s * max(0.10, e) * (0.8 if st < 0 else 1) + 0.012 * n3(ct, yy, z + a, 3))
        return move(sheet(16, 10, fn, m, smooth=85), (x, y, z), (0, 0, a))
    it.add(sack(w, -0.24, 0, 0, 0.1), sack(j, 0.24, 0.03, 0, -0.12), sack(w, 0.0, 0.0, 0.205, 1.45, 0.98))


@item(1.5)
def stove(it):         # two-burner gas stove, a pressure cooker on one ring and a kettle on the other
    s, d = kitchen(), dark()
    al = M('sv_alu', '#c0c2c3', 0.36, 0.5, var=0.08, dirt=0.5, stain=0.25, stain_col='#3a332d')
    br, k = M('sv_brass', '#8a6a2c', 0.45, 0.8, dirt=0.5), M('sv_bakelite', '#1a1a1c', 0.45, dirt=0.25)
    it.add(box((0.70, 0.36, 0.012), (0, 0, 0.089), s, 0.004), box((0.68, 0.34, 0.056), (0, 0, 0.055), s, 0.006), *[cyl(0.013, 0.028, (x, y, 0.014), k, segs=8) for x in (-0.31, 0.31) for y in (-0.14, 0.14)])
    for x in (-0.19, 0.19):
        it.add(cyl(0.023, 0.018, (x, -0.178, 0.055), k, 'Y', 14), box((0.008, 0.014, 0.040), (x, -0.192, 0.055), k, 0.002, (0, 0.4, 0)))
        it.add(lathe([(0.0, 0.112), (0.030, 0.112), (0.036, 0.106), (0.036, 0.096), (0.056, 0.094)], 16, br, (x, 0, 0), cap=False), lathe([(0.105, 0.0955), (0.090, 0.0975), (0.056, 0.0965)], 20, d, (x, 0, 0), cap=False))
        for q in range(4):
            a = q * pi / 2 + 0.6
            it.add(box((0.075, 0.006, 0.024), (x + 0.078 * math.cos(a), 0.078 * math.sin(a), 0.109), d, rot=(0, 0, a)))
    # pressure cooker: straight body, lid with its weight, long handles over each other
    c, z = (-0.19, 0, 0), 0.121
    it.add(lathe([(0.0, z), (0.085, z), (0.098, z + 0.010), (0.100, z + 0.030), (0.100, z + 0.128), (0.108, z + 0.131), (0.108, z + 0.140), (0.098, z + 0.146), (0.070, z + 0.158), (0.026, z + 0.163), (0.0, z + 0.163)], 26, al, c, cap=False))
    it.add(cyl(0.006, 0.022, (-0.19, 0, z + 0.172), br, segs=8), lathe([(0.0, 0.0), (0.012, 0.002), (0.013, 0.020), (0.008, 0.026), (0.0, 0.026)], 10, al, (-0.19, 0, z + 0.180), cap=False), cyl(0.007, 0.010, (-0.225, 0.02, z + 0.163), k, segs=8))
    for dz, ln in ((0.108, 0.150), (0.148, 0.155)):
        it.add(move(lib.loft('hd', [[Vector((x, sy * w, sz * h)) for sy, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for x, w, h in ((0.096, 0.010, 0.006), (0.115, 0.014, 0.009), (0.10 + ln * 0.8, 0.015, 0.010), (0.10 + ln, 0.010, 0.006))], k, cap0=True, cap1=True, smooth_angle=40), (-0.19, 0, z + dz), (0, 0, -2.2)))
    # kettle: round body, spout, lid, bail with a grip
    p = lathe([(0.0, 0.0), (0.075, 0.0), (0.088, 0.012), (0.090, 0.030), (0.078, 0.074), (0.054, 0.102), (0.038, 0.108), (0.036, 0.113), (0.018, 0.120), (0.0, 0.121)], 24, al, cap=False)
    sp = tube([(0.070, 0, 0.040), (0.110, 0, 0.062), (0.130, 0, 0.106), (0.144, 0, 0.112)], 0.010, al, 8, fil=0.03)
    it.add(move(lib.join([p, sp, cyl(0.009, 0.014, (0, 0, 0.127), k, segs=8), tube([(math.cos(a) * 0.066, 0, 0.088 + math.sin(a) * 0.092) for a in [pi * i / 10 for i in range(11)]], 0.0035, al, 5), tube([(math.cos(a) * 0.066, 0, 0.088 + math.sin(a) * 0.092) for a in [pi * i / 10 for i in range(3, 8)]], 0.009, k, 7)], 'kettle'), (0.19, 0, z), (0, 0, 0.7)))


def degchi():
    a = M('vs_alu', '#c4c6c7', 0.38, 0.5, var=0.06, wear=0.1, dirt=0.4, stain=0.2, stain_col='#4a433d')
    return a, [(0.0, 0.0), (0.19, 0.0), (0.225, 0.016), (0.245, 0.055), (0.250, 0.120), (0.250, 0.235), (0.242, 0.268), (0.234, 0.284), (0.262, 0.300), (0.265, 0.306), (0.260, 0.309), (0.226, 0.290), (0.236, 0.240)]


@item(1.1)
def vessel(it):        # aluminium degchi, 0.5 m, with sambar left in it and a ladle
    a, p = degchi()
    it.add(lathe(p + [(0.236, 0.158)], 30, a, cap=False))
    it.add(sheet(20, 3, lambda u, v: (math.cos(u * 2 * pi) * 0.237 * v, math.sin(u * 2 * pi) * 0.237 * v, 0.160 + 0.004 * v ** 6), M('vs_sambar', '#7a3e14', 0.28, var=0.25, color2='#94591d')))
    it.add(tube([(0.10, 0.03, 0.150), (0.20, 0.075, 0.262), (0.262, 0.100, 0.330), (0.35, 0.137, 0.450)], 0.006, a, 6, fil=0.03), tube([(0.35, 0.137, 0.450), (0.366, 0.144, 0.452), (0.374, 0.147, 0.436)], 0.005, a, 5))


@item(1.1)
def vessel_tipped(it): # the same, knocked over: it lies on its rim and belly, mouth towards -Y, what was left in it has run out
    a, p = degchi()
    o = move(lathe(p + [(0.238, 0.060), (0.215, 0.022), (0.0, 0.010)], 30, a, cap=False), (0, 0.15, 0), (pi / 2 - 0.080, 0, 0))
    it.add(move(o, (0, 0, -min(v.co.z for v in o.data.vertices))))
    R = random.Random(4)
    w = [0.55 + 0.95 * R.random() for _ in range(11)]
    ed = lambda t: (lambda k, f: w[k % 11] * (1 - f) + w[(k + 1) % 11] * f)(int(t * 11), 0.5 - 0.5 * math.cos(pi * (t * 11 - int(t * 11))))
    it.add(sheet(44, 2, lambda u, v: (0.03 + math.cos(u * 2 * pi) * 0.23 * v * ed(u % 1.0), -0.33 + math.sin(u * 2 * pi) * 0.25 * v * ed(u % 1.0), 0.004 * (1 - v ** 3) + 0.0008), M('vs_spill', '#5f2f10', 0.30, var=0.25, color2='#7c4817')))


@item(1.3)
def plates(it):        # steel thalis and tumblers
    s = kitchen()
    for k in range(6):
        p = [(0.0, 0.0035), (0.126, 0.0035), (0.134, 0.007), (0.141, 0.021), (0.147, 0.0215), (0.147, 0.0195), (0.134, 0.0)]
        it.add(lathe(p if k == 5 else p[3:], 26 if k == 5 else 22, s, (0.003 * (k % 3), 0.003 * (k % 2), k * 0.0085), cap=False))
    for x, y in ((0.21, 0.02), (0.25, -0.07), (0.17, -0.1)):
        it.add(tumbler((x, y, 0)))


@item(1.2)
def carrom(it):
    w = M('cr_ply', '#c79c5e', 0.35, var=0.06, dirt=0.25)
    f = M('cr_frame', '#5a2f1a', 0.45, wear=0.2, wear_col='#b98a5a', wear_metal=0)
    k_ = M('cr_line', '#241812', 0.6)
    it.add(box((0.74, 0.74, 0.014), (0, 0, 0.012), w), *[box((0.86, 0.06, 0.045), (0, sy * 0.4, 0.022), f, 0.006) for sy in (-1, 1)], *[box((0.06, 0.74, 0.045), (sx * 0.4, 0, 0.022), f, 0.006) for sx in (-1, 1)])
    for sx in (-1, 1):
        for sy in (-1, 1):
            it.add(cyl(0.024, 0.002, (sx * 0.338, sy * 0.338, 0.0195), k_, segs=12))
    it.add(tube([(0.085 * math.cos(k * pi / 10), 0.085 * math.sin(k * pi / 10), 0.0195) for k in range(20)], 0.0016, k_, 3, closed=True))
    for sg in (-1, 1):
        it.add(box((0.46, 0.004, 0.0015), (0, sg * 0.25, 0.0195), k_), box((0.004, 0.46, 0.0015), (sg * 0.25, 0, 0.0195), k_))
    R = random.Random(2)
    for k in range(13):
        it.add(cyl(0.0155, 0.008, (R.gauss(0, 0.1), R.gauss(0, 0.1), 0.0235), M(f'cm_{k % 2}', ['#1d1a18', '#d8c08c'][k % 2], 0.4) if k else M('cm_q', '#b3261e', 0.4), segs=10))


@item(1.0)
def cricket(it):       # bat, ball, three stumps leaning together
    w = M('ck_willow', '#cda66d', 0.55, var=0.08, wear=0.3, wear_col='#e2c79a', wear_metal=0, dirt=0.4)
    r = M('ck_red', '#8c1d17', 0.45, wear=0.3, wear_col='#c98a7a', wear_metal=0)
    g = M('ck_grip', '#1f4a8a', 0.85)
    it.add(lib.join([box((0.105, 0.035, 0.52), (0, 0, 0.27), w, 0.012, seg=2), box((0.03, 0.03, 0.46), (0, -0.025, 0.28), w, 0.01), cyl(0.016, 0.32, (0, 0, 0.68), g, segs=8)], 'b'))
    it.add(lathe([(0.0, 0.0)] + [(0.036 * math.sin(k * pi / 8), 0.036 - 0.036 * math.cos(k * pi / 8)) for k in range(1, 8)] + [(0.0, 0.072)], 12, r, (0.16, -0.08, 0), cap=False))
    for k in range(3):
        it.add(tube([(0.22 + k * 0.05, -0.02, 0.0), (0.12 + k * 0.05, 0.1, 0.71)], 0.016, w, 7))


# ------------------------------------------------------------------------------------------------ electronics, labs
def monitor(it, d):    # office monitor with its stand; from behind: bulged cover, vents, sockets, cable
    c = M('pc_vent', '#0e0f11', 0.8)
    it.add(box((0.53, 0.018, 0.32), (0, -0.006, 0.30), d, 0.005), lib.loft('mback', [[Vector((x * k, y, 0.30 + z * k)) for x, z in lib.superellipse(0.26, 0.155, 12, 8, phase=pi / 12)] for k, y in ((1.0, 0.002), (0.95, 0.018), (0.60, 0.036))], d, cap0=False, cap1=True, smooth_angle=35))
    it.add(*[box((0.20, 0.003, 0.004), (0, 0.030, 0.392 + q * 0.009), c, rot=(0.0, 0, 0)) for q in range(4)], box((0.10, 0.014, 0.10), (0, 0.040, 0.29), d), box((0.20, 0.006, 0.020), (0, 0.037, 0.225), c, 0.002))
    it.add(box((0.055, 0.020, 0.22), (0, 0.052, 0.14), d, 0.005, rot=(-0.06, 0, 0)), box((0.24, 0.18, 0.012), (0, 0.02, 0.006), d, 0.004))
    it.add(tube([(-0.05, 0.038, 0.222), (-0.055, 0.055, 0.17), (-0.03, 0.075, 0.06), (-0.04, 0.12, 0.008), (0.10, 0.20, 0.006)], 0.0035, c, 3), tube([(0.05, 0.038, 0.222), (0.05, 0.060, 0.15), (0.02, 0.08, 0.05), (0.03, 0.14, 0.008), (0.14, 0.19, 0.006)], 0.0035, c, 3))


def keyboard(it, d):
    it.add(box((0.44, 0.14, 0.016), (0.0, -0.22, 0.010), d, 0.004, rot=(0.05, 0, 0)), label('keys', 0.425, 0.115, (0.0, -0.22, 0.0192), (-pi / 2 + 0.05, 0, 0)))


@item(1.0)
def pc(it):            # monitor (dark), keyboard, mouse, tower
    d = M('pc_black', '#212327', 0.45, var=0.04, dirt=0.3, dust=0.4)
    g, c, s = M('pc_glass', '#0c0f14', 0.12, var=0.02, dirt=0.1), M('pc_vent', '#0e0f11', 0.8), steel()
    monitor(it, d)
    keyboard(it, d)
    it.add(box((0.505, 0.003, 0.288), (0, -0.0162, 0.303), g))
    it.add(lib.loft('mouse', [[Vector((0.30 + x * k, -0.22 + y * k, z)) for x, y in lib.superellipse(0.030, 0.052, 10, 2.4)] for k, z in ((0.97, 0.001), (1.0, 0.012), (0.70, 0.031))], d, cap0=True, cap1=True, smooth_angle=60), tube([(0.30, -0.17, 0.012), (0.31, -0.10, 0.004), (0.36, 0.06, 0.004), (0.30, 0.18, 0.004)], 0.002, c, 3))
    x, y = 0.46, 0.02                                    # tower: drive bay, button, perforated front; back plate with fan, cards, supply
    it.add(box((0.18, 0.40, 0.40), (x, y, 0.205), d, 0.004), box((0.176, 0.008, 0.392), (x, y - 0.203, 0.205), c), box((0.148, 0.004, 0.030), (x, y - 0.208, 0.362), d), box((0.148, 0.004, 0.15), (x, y - 0.208, 0.12), d), cyl(0.010, 0.005, (x + 0.05, y - 0.208, 0.315), s, axis='Y', segs=8), box((0.030, 0.004, 0.008), (x - 0.045, y - 0.208, 0.315), s))
    it.add(box((0.166, 0.004, 0.386), (x, y + 0.201, 0.205), s), box((0.150, 0.005, 0.085), (x, y + 0.203, 0.350), c), box((0.040, 0.006, 0.135), (x + 0.055, y + 0.203, 0.225), c), lathe([(0.042, 0.0), (0.040, 0.004), (0.0, 0.002)], 12, c, (x - 0.035, y + 0.203, 0.235), axis='Y', cap=False), *[box((0.10, 0.005, 0.012), (x - 0.02, y + 0.203, 0.040 + q * 0.021), c) for q in range(6)])
    it.add(tube([(x + 0.05, y + 0.206, 0.355), (x + 0.05, y + 0.245, 0.32), (x + 0.03, y + 0.23, 0.06), (x - 0.05, y + 0.25, 0.006), (x - 0.30, y + 0.20, 0.006)], 0.0038, c, 3))


@item(1.0)
def pc_on(it):
    d = M('pc_black', '#212327', 0.45)
    monitor(it, d)
    keyboard(it, d)
    o = label('screen_wave', 0.505, 0.288, (0, -0.0166, 0.303))
    it.kit.entries.append(dict(item='pc_on', node='screen', ob=o, kind='E', w=1, pivot=None, apart=None))


@item(1.1)
def laptop(it):
    d = M('lt_alu', '#7d8287', 0.4, 0.6, dirt=0.25)
    k_ = M('pc_key', '#33363b', 0.6)
    it.add(box((0.33, 0.23, 0.014), (0, 0, 0.007), d, 0.004), label('keys', 0.285, 0.105, (0, 0.03, 0.0146), (-pi / 2, 0, 0)), box((0.095, 0.058, 0.001), (0, -0.068, 0.0145), M('lt_pad', '#6a6f74', 0.3, 0.5)), move(box((0.33, 0.008, 0.22), (0, 0, 0.11), d, 0.003), (0, 0.115, 0.012), (-0.32, 0, 0)), move(box((0.31, 0.002, 0.195), (0, 0, 0.11), M('pc_glass', '#0c0f14', 0.12)), (0, 0.1095, 0.0135), (-0.32, 0, 0)))


@item(1.2)
def phones(it):        # eleven dead phones and one power strip
    d = M('ph_glass', '#0f1114', 0.1, var=0.02, dirt=0.15)
    cs = ['#22252b', '#b9bcc0', '#28406b', '#7a2333']
    R = random.Random(6)
    for k in range(9):
        o = lib.join([box((0.072, 0.15, 0.008), (0, 0, 0.004), M(f'ph_{k % 4}', cs[k % 4], 0.35), 0.003), box((0.066, 0.143, 0.001), (0, 0, 0.0085), d)], 'p')
        it.add(move(o, (-0.36 + k * 0.09, 0.02 + R.uniform(-0.03, 0.03), 0), (0, 0, R.uniform(-0.3, 0.3))))
        it.add(tube([(-0.36 + k * 0.09, 0.1, 0.004), (-0.34 + k * 0.088, 0.17, 0.006), (-0.24 + k * 0.06, 0.22, 0.02)], 0.002, M('ph_wire', '#dcdcd8', 0.6), 3))
    it.add(box((0.6, 0.06, 0.04), (0, 0.25, 0.02), M('ph_strip', '#d8d6cc', 0.5, dirt=0.4), 0.006))


@item(1.6)
def microscope(it):    # laboratory binocular microscope: horseshoe foot, arm, stage with a slide, turret, inclined eyepieces
    w = M('mi_cream', '#d6d5cc', 0.38, var=0.03, wear=0.12, wear_col='#8f908c', wear_metal=0, dirt=0.3)
    k, s, g = M('mi_black', '#1a1b1e', 0.45), steel(), M('mi_glass', '#0c1016', 0.05)
    foot = [(-0.085, 0.10), (-0.075, 0.12), (0.075, 0.12), (0.085, 0.10), (0.082, -0.10), (0.060, -0.115), (0.038, -0.10), (-0.038, -0.10), (-0.060, -0.115), (-0.082, -0.10)]
    it.add(lib.prism('foot', foot, 'Z', 0.0, 0.045, w, 0.010), cyl(0.030, 0.030, (0, -0.035, 0.058), k, segs=16), lathe([(0.021, 0.0), (0.021, 0.004), (0.0, 0.005)], 14, g, (0, -0.035, 0.073), cap=False))
    arm = [(0.115, 0.04), (0.060, 0.04), (0.052, 0.12), (0.056, 0.20), (0.030, 0.255), (-0.020, 0.268), (-0.060, 0.268), (-0.064, 0.312), (0.020, 0.318), (0.075, 0.290), (0.105, 0.225), (0.112, 0.13)]
    it.add(lib.prism('arm', arm, 'X', -0.022, 0.022, w, 0.007))
    it.add(box((0.150, 0.135, 0.012), (0, -0.030, 0.150), k, 0.003), box((0.05, 0.05, 0.016), (0, 0.045, 0.138), w, 0.003), box((0.026, 0.076, 0.0015), (0, -0.035, 0.1572), g, rot=(0, 0, pi / 2)), *[box((0.008, 0.045, 0.003), (sx * 0.032, -0.03, 0.159), s, 0.001, rot=(0, 0, sx * 0.2)) for sx in (-1, 1)])
    it.add(cyl(0.024, 0.040, (0, -0.035, 0.122), k, segs=14), *[cyl(0.024, 0.018, (sx * 0.036, 0.085, 0.085), k, axis='X', segs=16) for sx in (-1, 1)], *[cyl(0.014, 0.014, (sx * 0.052, 0.085, 0.085), s, axis='X', segs=12) for sx in (-1, 1)])
    it.add(lathe([(0.0, 0.0), (0.028, 0.004), (0.032, 0.018), (0.024, 0.030), (0.0, 0.030)], 18, k, (0, -0.030, 0.238), cap=False))
    for q in range(4):
        a = 2 * pi * q / 4
        o = lathe([(0.0, -0.046), (0.0045, -0.046), (0.0085, -0.036), (0.0095, -0.018), (0.0115, -0.016), (0.0115, 0.0)], 10, s if q % 2 else k, cap=False)
        it.add(move(o, (0.019 * math.sin(a), -0.030 - 0.019 * math.cos(a), 0.242), (math.cos(a) * 0.36 * -1, math.sin(a) * -0.36, 0)))
    it.add(move(box((0.075, 0.075, 0.055), (0, 0, 0), w, 0.012, seg=2), (0, -0.030, 0.338), (0.0, 0, 0)))
    for sx in (-1, 1):
        d = Vector((sx * 0.06, -0.70, 0.55)).normalized()
        a = Vector((sx * 0.026, -0.050, 0.345))
        it.add(tube([a, a + d * 0.075], 0.0155, w, 12), tube([a + d * 0.070, a + d * 0.105], 0.0175, k, 12), tube([a + d * 0.105, a + d * 0.106], 0.011, g, 10))
    it.add(tube([(0.0, 0.118, 0.03), (0.02, 0.16, 0.006), (0.09, 0.19, 0.005), (0.14, 0.15, 0.005)], 0.003, k, 5, fil=0.02))


def fridge_back(w, d, x0=0.30, y=0.285, z0=0.10, top=1.80):
    """The side nobody shows: condenser grid on its brackets, compressor in the open bay below, drain, cable, rating plate."""
    c, g = M('fr_comp', '#1a1b1d', 0.5, 0.3, dirt=0.5, dust=0.6), M('fr_wire', '#26292c', 0.5, 0.5, dirt=0.5, dust=0.5)
    P = [box((2 * x0 - 0.06, 0.006, 0.30), (0, y + 0.004, z0 + 0.17), d), box((2 * x0 - 0.02, 0.012, 0.018), (0, y + 0.008, z0 + 0.33), w, 0.003)]
    P += [move(lathe([(0.0, -0.085), (0.05, -0.080), (0.085, -0.045), (0.090, 0.02), (0.072, 0.065), (0.03, 0.082), (0.0, 0.084)], 16, c, cap=False), (0.10, y - 0.035, z0 + 0.12)), box((0.07, 0.05, 0.06), (0.21, y - 0.005, z0 + 0.12), c, 0.008)]
    P.append(box((2 * x0 - 0.05, 0.10, 0.012), (0, y - 0.03, z0 + 0.02), g))
    zs, X = [z0 + 0.42 + k * 0.066 for k in range(int((top - z0 - 0.62) / 0.066))], x0 - 0.075
    path = [(0.10, y + 0.004, z0 + 0.20), (-X - 0.02, y + 0.012, z0 + 0.36)]
    for k, z in enumerate(zs):
        s_ = -1 if k % 2 == 0 else 1
        path += [(s_ * X, y + 0.030, z), (-s_ * X, y + 0.030, z)]
    P.append(tube(path, 0.0045, g, 5, fil=0.02))
    P += [tube([(-X + 0.035 + k * (2 * X - 0.07) / 12, y + 0.036, zs[0] - 0.03), (-X + 0.035 + k * (2 * X - 0.07) / 12, y + 0.036, zs[-1] + 0.03)], 0.0018, g, 3) for k in range(13)]
    P += [box((0.022, 0.034, 0.03), (sx * (X + 0.02), y + 0.016, z), c, 0.003) for sx in (-1, 1) for z in (zs[1], zs[-2])]
    P.append(tube([(-0.20, y - 0.01, z0 + 0.13), (-0.24, y + 0.03, z0 + 0.06), (-0.26, y + 0.05, 0.012), (-0.12, y + 0.10, 0.008), (0.10, y + 0.07, 0.008), (0.22, y + 0.12, 0.010)], 0.0055, c, 5, fil=0.04))
    P += [box((0.045, 0.030, 0.028), (0.245, y + 0.128, 0.014), c, 0.006), move(label('rating', 0.105, 0.07), (0.18, y + 0.0115, top - 0.10), (0, 0, pi))]
    return P


@item(1.0)
def fridge(it):        # lab refrigerator with a glass door, racks of vials
    w = M('fr_white', '#dfe1de', 0.35, var=0.04, wear=0.1, wear_col='#9a9c98', wear_metal=0, dirt=0.35)
    d, k = M('fr_in', '#c9d2d4', 0.5), M('fr_gasket', '#3a3d40', 0.7)
    s = steel()
    P = [box((0.548, 0.02, 1.64), (0, 0.275, 1.0), w), box((0.03, 0.57, 1.75), (-0.29, 0, 0.9), w, 0.004), box((0.03, 0.57, 1.75), (0.29, 0, 0.9), w, 0.004), box((0.616, 0.576, 0.16), (0, 0, 1.75), w, 0.006), box((0.616, 0.42, 0.13), (0, -0.078, 0.105), w, 0.006)]
    P += [box((0.55, 0.012, 1.45), (0, 0.262, 0.93), d)]
    for z in (0.45, 0.75, 1.05, 1.35):
        P.append(box((0.55, 0.46, 0.008), (0, 0.02, z), s))
    P += [box((0.61, 0.03, 0.05), (0, -0.30, 1.645), w, 0.004), box((0.61, 0.03, 0.05), (0, -0.30, 0.185), w, 0.004), box((0.05, 0.03, 1.41), (-0.28, -0.30, 0.915), w, 0.004), box((0.05, 0.03, 1.41), (0.28, -0.30, 0.915), w, 0.004), box((0.025, 0.04, 0.3), (0.24, -0.33, 0.95), s, 0.006)]
    P += [box((0.565, 0.006, 0.012), (0, -0.285, 1.665), k), box((0.40, 0.006, 0.055), (0, -0.287, 0.095), k, 0.002)] + [box((0.38, 0.008, 0.006), (0, -0.291, 0.078 + q * 0.012), w) for q in range(4)]
    P += [box((0.05, 0.05, 0.045), (sx * 0.27, sy * 0.24, 0.022), k, 0.004) for sx in (-1, 1) for sy in (-1, 1)]
    it.add(*P, *fridge_back(w, d))
    R = random.Random(3)
    vs = [M('vi_teal', '#1a8f8a', 0.25), M('vi_red', '#8a1a14', 0.25), M('vi_amber', '#b0741c', 0.25)]
    for z in (0.454, 0.754, 1.054, 1.354):
        for q in range(8):
            if R.random() < 0.75:
                it.add(cyl(0.016, 0.09, (-0.23 + q * 0.065, -0.1 + R.random() * 0.1, z + 0.045), vs[R.randrange(3)], segs=7))
    it.add(label('biohaz', 0.13, 0.13, (0, -0.292, 1.77)))
    it.lamp('light', box((0.5, 0.02, 0.02), (0, -0.2, 1.64), None))


@item(1.0)
def visicooler(it):    # shop cooler for cold drinks, half looted, its glass door swung open
    w = M('vc_blue', '#1b4f9c', 0.32, var=0.04, wear=0.15, wear_col='#c9d3dd', wear_metal=0, dirt=0.4)
    d, k = M('fr_in', '#c9d2d4', 0.5), M('vc_black', '#17181b', 0.45, dirt=0.35)
    s = steel()
    it.add(box((0.548, 0.02, 1.70), (0, 0.275, 1.03), w), box((0.035, 0.57, 1.80), (-0.2925, 0, 0.95), w, 0.005), box((0.035, 0.57, 1.80), (0.2925, 0, 0.95), w, 0.005), box((0.624, 0.578, 0.05), (0, 0, 1.83), w, 0.006), box((0.630, 0.582, 0.16), (0, -0.004, 1.735), w, 0.006),
           box((0.626, 0.42, 0.19), (0, -0.078, 0.145), k, 0.006), box((0.55, 0.012, 1.42), (0, 0.262, 0.945), d), box((0.008, 0.50, 1.42), (-0.271, 0.0, 0.945), d), box((0.008, 0.50, 1.42), (0.271, 0.0, 0.945), d), box((0.55, 0.50, 0.012), (0, 0, 0.245), d))
    it.add(label('cooler_head', 0.575, 0.151, (0, -0.2962, 1.735)))
    it.add(*[box((0.46, 0.008, 0.007), (0, -0.288, 0.085 + q * 0.018), w) for q in range(7)], *[box((0.05, 0.05, 0.05), (sx * 0.27, sy * 0.24, 0.025), k, 0.004) for sx in (-1, 1) for sy in (-1, 1)])
    R = random.Random(11)
    liq = [M('vc_cola', '#2a120b', 0.12, bevel=0.0), M('vc_orange', '#d9660f', 0.12, bevel=0.0), M('vc_lime', '#7fae2c', 0.12, bevel=0.0), M('bo_pet', '#b3d2de', 0.10, bevel=0.0)]
    caps = [M('vc_cap1', '#b3170f', 0.4), M('bo_cap', '#1c5fae', 0.4)]
    for r, z in enumerate((0.25, 0.60, 0.92, 1.24)):
        if r:
            it.add(*[tube([(-0.268, y, z), (0.268, y, z)], 0.003, s, 4) for y in (-0.24, -0.16, -0.08, 0.0, 0.08, 0.16, 0.24)], *[tube([(x, -0.245, z), (x, 0.245, z)], 0.004, s, 4) for x in (-0.266, 0.0, 0.266)])
        for q in range(7):
            for y in (-0.13, 0.02):
                if R.random() < (0.75 if r in (0, 2) else 0.42):
                    a = (q // 2 + r) % 4
                    x, y1, tip = -0.225 + q * 0.075, y + R.random() * 0.03, z + 0.004
                    it.add(lathe([(0.030, 0.0), (0.031, 0.10), (0.029, 0.135), (0.012, 0.185), (0.012, 0.20)], 9, liq[a], (x, y1, tip), cap=False), cyl(0.0135, 0.016, (x, y1, tip + 0.206), caps[a % 2], segs=8))
    # the door, swung open on its right hinge: frame, gasket, handle, prices taped on
    door = [box((0.60, 0.028, 0.055), (-0.30, 0, z), k, 0.004) for z in (0.265, 1.625)] + [box((0.045, 0.028, 1.305), (x, 0, 0.945), k, 0.004) for x in (-0.5775, -0.0225)] + [box((0.022, 0.034, 0.34), (-0.572, -0.030, 1.0), s, 0.006), box((0.56, 0.006, 0.012), (-0.30, 0.017, 0.300), d)]
    lb = [label('menu_chai', 0.10, 0.142, (-0.46, -0.016, 0.90))]
    for o in door + lb:
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix()
        o.data.transform(Matrix.Translation((0.30, -0.302, 0)) @ Matrix.Rotation(1.95, 4, 'Z'))
        it.add(o)
    it.add(*fridge_back(w, d, 0.31, 0.285, 0.10, 1.86))
    it.lamp('light', box((0.5, 0.02, 0.02), (0, -0.2, 1.645), None))


@item(1.4)
def glassware(it):     # beakers, flask, tube rack, spilt
    g = M('gw_glass', '#b7ccd2', 0.08, var=0.03, dirt=0.1)
    t = M('gw_teal', '#169a92', 0.2)
    r = M('gw_red', '#8a1a14', 0.2)
    w = M('gw_rack', '#d9d4c4', 0.6)
    it.add(lathe([(0.0, 0.0), (0.04, 0.0), (0.041, 0.1), (0.045, 0.105), (0.038, 0.1), (0.037, 0.006), (0.0, 0.005)], 14, g, (-0.16, 0, 0), cap=False), cyl(0.036, 0.05, (-0.16, 0, 0.03), t, segs=14),
           lathe([(0.0, 0.0), (0.055, 0.004), (0.05, 0.03), (0.017, 0.1), (0.016, 0.15), (0.02, 0.155)], 14, g, (-0.03, 0.05, 0), cap=False), lathe([(0.0, 0.004), (0.05, 0.005), (0.042, 0.04), (0.0, 0.04)], 14, r, (-0.03, 0.05, 0), cap=False),
           move(lathe([(0.0, 0.0), (0.03, 0.0), (0.031, 0.08), (0.028, 0.08), (0.027, 0.005)], 12, g, cap=False), (0.02, -0.1, 0.031), (pi / 2, 0, 0.6)))
    it.add(box((0.2, 0.06, 0.008), (0.18, 0.02, 0.05), w), box((0.2, 0.06, 0.008), (0.18, 0.02, 0.01), w), *[box((0.008, 0.06, 0.06), (x, 0.02, 0.03), w) for x in (0.085, 0.275)])
    for k in range(6):
        it.add(cyl(0.007, 0.1, (0.105 + k * 0.03, 0.02, 0.065), [g, t, r][k % 3], segs=7))


@item(0.9)
def biobin(it):
    y = M('bb_yellow', '#dfae16', 0.5, var=0.05, wear=0.15, wear_col='#efd98a', wear_metal=0, dirt=0.4)
    it.add(box((0.29, 0.29, 0.5), (0, 0, 0.25), y, 0.02, seg=2), box((0.32, 0.32, 0.03), (0, 0, 0.5), y, 0.012), move(box((0.32, 0.32, 0.05), (0, 0, 0), y, 0.02), (0.02, 0.05, 0.56), (-0.25, 0.1, 0)))
    it.add(label('biohaz', 0.17, 0.17, (0, -0.146, 0.27)))


@item(0.8)
def cart(it):
    it.add(ph('industrial_storage_cart', 900))


@item(0.9)
def toolbox(it):
    it.add(ph('metal_toolbox', 700))


@item(0.9)
def suitcase(it):
    it.add(ph('vintage_suitcase', 600))


@item(0.9)
def crate(it):         # plastic crate (tea glasses, milk)
    it.add(ph('plastic_crate_02', 700))


@item(0.9)
def gallon(it):
    it.add(ph('plastic_bottle_gallon', 400))


@item(1.6)
def megaphone(it):     # lying on its side: horn, body with the pistol grip, sling
    w = M('mg_white', '#d8d9d5', 0.42, var=0.04, wear=0.25, wear_col='#8b8d8e', wear_metal=0, dirt=0.4)
    r, k = M('mg_red', '#b01d18', 0.4, dirt=0.35), M('mg_black', '#1b1c1f', 0.6)
    horn = [(0.118, 0.0), (0.122, 0.004), (0.118, 0.010), (0.100, 0.030), (0.078, 0.070), (0.060, 0.115), (0.048, 0.165), (0.043, 0.20)]
    ins = [(0.040, 0.20), (0.045, 0.165), (0.057, 0.115), (0.074, 0.070), (0.096, 0.030), (0.114, 0.006), (0.118, 0.0)]
    P = [lathe(horn, 26, w, cap=False), lathe(ins, 26, w, cap=False), lathe([(0.0, 0.055), (0.018, 0.060), (0.030, 0.085), (0.026, 0.125), (0.0, 0.130)], 14, k, cap=False), cyl(0.048, 0.095, (0, 0, 0.245), r, segs=20), lathe([(0.0480, 0.29), (0.050, 0.292), (0.050, 0.318), (0.044, 0.330), (0.0, 0.332)], 20, k, cap=False),
         box((0.030, 0.105, 0.036), (0, -0.095, 0.245), k, 0.010, seg=2), box((0.012, 0.030, 0.012), (0, -0.085, 0.222), r, 0.003), cyl(0.010, 0.012, (0.046, 0.0, 0.25), k, axis='X', segs=10),
         tube([(0, -0.146, 0.245), (0.03, -0.175, 0.21), (0.05, -0.20, 0.13), (0.03, -0.17, 0.05), (0.01, -0.135, 0.02)], 0.004, k, 5, fil=0.04)]
    for o in P:
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix()
        o.data.transform(Matrix.Translation((0, 0.17, 0.0)) @ Matrix.Rotation(-0.215, 4, 'X') @ Matrix.Translation((0, 0, 0.122)) @ Matrix.Rotation(pi / 2, 4, 'X') @ Matrix.Rotation(1.25, 4, 'Z'))
    lo = min(v.co.z for o in P for v in o.data.vertices)
    for o in P:
        o.data.transform(Matrix.Translation((0, 0, -lo)))
    it.add(*P)


@item(1.8)
def clipboard(it):     # hardboard, a steel clip, exam sheets with a curled corner
    b, s = M('cb_board', '#7a5232', 0.7, var=0.10, scale=14, wear=0.3, wear_col='#a98458', wear_metal=0, dirt=0.4), steel()
    it.add(box((0.23, 0.33, 0.004), (0, 0, 0.002), b, 0.0015))
    for k, (key, a) in enumerate((('sheet_c', 0.03), ('sheet_a', -0.015))):
        it.add(label(key, 0.205, 0.285, (0.002, -0.012, 0.006 + k * 0.0016), (-pi / 2, 0, a), nx=5, ny=6, fn=lambda x, z, k=k: (0, -0.030 * (1 + k) * max(0.0, x * 5 - z * 4 - 0.55) ** 2, 0)))
    it.add(box((0.115, 0.026, 0.005), (0, 0.142, 0.012), s, 0.002, rot=(0.12, 0, 0)), cyl(0.0045, 0.12, (0, 0.153, 0.010), s, axis='X', segs=8), box((0.05, 0.020, 0.0035), (0, 0.166, 0.018), s, 0.0015, rot=(0.55, 0, 0)))


# ------------------------------------------------------------------------------------------------ auditorium
@item(0.55)
def truss(it):         # 4 m of square lighting truss, lying; two par cans still clamped on
    a = M('tr_alu', '#b4b7ba', 0.35, 0.9, var=0.05, wear=0.1, dirt=0.35)
    s = 0.14
    P = []
    for y in (-s, s):
        for z in (0.03, 0.03 + 2 * s):
            P.append(tube([(-2, y, z), (2, y, z)], 0.025, a, 8))
    for k in range(9):
        x = -2 + k * 0.5
        for (y0, z0), (y1, z1) in (((-s, 0.03), (-s, 0.31)), ((s, 0.03), (s, 0.31)), ((-s, 0.03), (s, 0.03)), ((-s, 0.31), (s, 0.31))):
            P.append(tube([(x, y0, z0), (x, y1, z1)], 0.009, a, 5))
            if k < 8:
                P.append(tube([(x, y0, z0), (x + 0.5, y1, z1)], 0.009, a, 5))
    it.add(*P)


@item(1.0)
def parcan(it):        # stage light on its yoke, lying where it fell
    d = M('pcn_black', '#222327', 0.5, 0.3, wear=0.35, dirt=0.35)
    g, h, s = M('pcn_lens', '#9ba7ad', 0.10, 0.3, var=0.25, scale=60, dirt=0.3), M('pcn_ring', '#3a3c40', 0.4, 0.5), M('pcn_steel', '#a9adb0', 0.35, 0.7)
    c = lib.join([lathe([(0.0, 0.246), (0.060, 0.244), (0.076, 0.232), (0.080, 0.200), (0.100, 0.180), (0.105, 0.170), (0.105, 0.0), (0.114, -0.004), (0.114, -0.030), (0.104, -0.034), (0.100, -0.010)], 24, d, cap=False), sheet(18, 3, lambda u, v: (math.cos(u * 2 * pi) * 0.101 * v, math.sin(u * 2 * pi) * 0.101 * v, -0.022 + 0.012 * v * v), g),
                  lathe([(0.106, 0.060), (0.109, 0.063), (0.109, 0.072), (0.106, 0.075)], 24, h, cap=False), cyl(0.013, 0.045, (-0.118, 0, 0.09), s, 'X', 8), cyl(0.013, 0.045, (0.118, 0, 0.09), s, 'X', 8), cyl(0.020, 0.016, (0.146, 0, 0.09), d, 'X', 8),
                  tube([(-0.130, 0, 0.09), (-0.130, 0.135, 0.11), (-0.085, 0.190, 0.115), (0.085, 0.190, 0.115), (0.130, 0.135, 0.11), (0.130, 0, 0.09)], 0.0085, d, 6, fil=0.04), box((0.030, 0.045, 0.060), (0, 0.212, 0.115), s, 0.005), tube([(0.0, 0.03, 0.240), (0.02, 0.10, 0.262), (0.10, 0.16, 0.225), (0.16, 0.10, 0.250)], 0.005, d, 5, fil=0.04)], 'p')
    o = move(c, (0, 0, 0.115), (1.45, 0.2, 0.4))
    mn = min(v.co.z for v in o.data.vertices)
    it.add(move(o, (0, 0, -mn)))


@item(0.6)
def screen_fallen(it):  # 3 m projector screen that dropped off its hooks: roller case on the floor, the sheet spilling forward
    c = M('sf_case', '#c9cac6', 0.4, 0.2, dirt=0.35, wear=0.2)
    f = M('sf_sheet', '#dcdcd6', 0.8, var=0.04, stain=0.35, dirt=0.3, bevel=0.0)
    k_ = M('sf_black', '#1c1d20', 0.85, bevel=0.0)

    def fn(u, v):
        x, y = (u - 0.5) * 2.9, -0.05 - v * 1.35
        w = 0.22 * math.exp(-((v - 0.18) / 0.10) ** 2) + 0.12 * math.exp(-((v - 0.52) / 0.09) ** 2)
        return (x + 0.10 * v * math.sin(v * 5), y + 0.10 * (u - 0.5) * v, 0.012 + w * (0.8 + 0.5 * n3(u * 3, v, 1)) + 0.03 * abs(n3(u * 4, v * 4, 3)) * min(1, v * 6))
    it.add(box((3.1, 0.12, 0.12), (0, 0.02, 0.06), c, 0.01, (0, 0, 0)), sheet(16, 18, fn, f, smooth=80))
    it.add(sheet(16, 1, lambda u, v: (lambda p, q: (p[0] * (1 - v) + q[0] * v, p[1] * (1 - v) + q[1] * v, p[2] + 0.004))(fn(u, 0.955), fn(u, 1.0)), k_), tube([fn(k / 8, 1.0) for k in range(9)], 0.014, c, 6))


@item(0.8)
def tv(it):            # flat TV on a wheeled stand, dead
    d = dark()
    it.add(box((1.25, 0.05, 0.72), (0, 0, 1.45), d, 0.01), box((1.21, 0.004, 0.68), (0, -0.0265, 1.45), M('pc_glass', '#0c0f14', 0.12)), box((0.06, 0.04, 1.3), (-0.2, 0.05, 0.75), d), box((0.06, 0.04, 1.3), (0.2, 0.05, 0.75), d), box((0.8, 0.5, 0.03), (0, 0.03, 0.09), d, 0.006), box((0.6, 0.36, 0.02), (0, -0.02, 0.7), d, 0.005))
    for sx in (-1, 1):
        for sy in (-1, 1):
            it.add(cyl(0.035, 0.025, (sx * 0.36, 0.03 + sy * 0.2, 0.036), d, 'X', 10))


@item(1.0)
def flightcase(it):    # road case for the AV crew
    b = M('fc_ply', '#22262b', 0.6, wear=0.15, wear_col='#8a7a5a', wear_metal=0, dirt=0.35, dust=0.4)
    a = M('fc_alu', '#b8bbbe', 0.35, 0.9, wear=0.1, dirt=0.3)
    it.add(box((0.8, 0.55, 0.5), (0, 0, 0.33), b, 0.004))
    for sx in (-1, 1):
        for sy in (-1, 1):
            it.add(box((0.03, 0.03, 0.51), (sx * 0.395, sy * 0.27, 0.33), a, 0.004), cyl(0.04, 0.03, (sx * 0.32, sy * 0.2, 0.04), dark(), 'X', 10))
        for z in (0.085, 0.42, 0.575):
            it.add(box((0.03, 0.56, 0.03), (sx * 0.395, 0, z), a, 0.004))
    for sy in (-1, 1):
        for z in (0.085, 0.42, 0.575):
            it.add(box((0.8, 0.03, 0.03), (0, sy * 0.27, z), a, 0.004))
    it.add(*[box((0.10, 0.012, 0.09), (x, -0.287, 0.42), a, 0.003) for x in (-0.22, 0.22)], label('stencil', 0.36, 0.2, (0, -0.2762, 0.24)))


@item(1.0)
def cable(it):         # coil of cable
    c = M('cb_rubber', '#1a1a1c', 0.65, dirt=0.4)
    P = []
    for k in range(4):
        r = 0.17 + 0.018 * (k % 3)
        P.append(tube([(r * math.cos(a) + 0.012 * k, r * math.sin(a) * 0.94, 0.012 + k * 0.016 + 0.006 * math.sin(a * 2 + k)) for a in [q * pi / 9 for q in range(18)]], 0.0095, c, 5, closed=True))
    P.append(tube([(0.18, 0, 0.012), (0.32, -0.12, 0.011), (0.55, -0.05, 0.011), (0.75, -0.25, 0.011)], 0.0095, c, 5, fil=0.1))
    it.add(*P)


# ------------------------------------------------------------------------------------------------ hostel, yards, parking
@item(0.6)
def clothesline(it):   # 4 m rope between two poles with washing (shirts, towels, a lungi)
    p = M('cl_pole', '#8c8f8a', 0.6, 0.5, wear=0.3, dirt=0.5)
    r = M('cl_rope', '#cfc7b2', 0.9)
    sag = lambda x: 1.85 - 0.16 * (1 - (x / 2.0) ** 2)
    P = [tube([(-2.0, 0, 0), (-2.0, 0, 1.95)], 0.024, p, 7), tube([(2.0, 0, 0), (2.0, 0, 1.95)], 0.024, p, 7), tube([(-2.0 + k * 0.4, 0, sag(-2.0 + k * 0.4)) for k in range(11)], 0.004, r, 3)]
    cs = [('#c9c4b6', 0.46, 0.62), ('#7a2c3a', 0.5, 0.95), ('#3f6a8a', 0.42, 0.6), ('#c98f2e', 0.7, 0.9), ('#4f5f45', 0.44, 0.62), ('#d8d4ca', 0.5, 0.85)]
    x = -1.8
    for k, (c, w, h) in enumerate(cs):
        f = M(f'cw_{k}', c, 0.92, stain=0.15, dirt=0.3, weave=0.25, bevel=0.0, stripes=(2, 0.18, 0.3, '#e2d8c0') if k == 3 else None)

        def fn(u, v, x=x, w=w, h=h, k=k):
            px = x + u * w
            t = 1 - v
            return (px + 0.02 * t * math.sin(k), 0.045 * t * math.sin(u * 9 + k) + 0.05 * t * n3(u * 2, t * 2, k, 1), sag(px) + 0.004 - t * h)
        P.append(sheet(8, 5, fn, f, 0.004, 80))
        x += w + 0.09
    it.add(*P)


@item(0.5)
def cage(it):          # weld-mesh store panel, 2.4 x 2.2 m
    f = M('cg_frame', '#5d6468', 0.5, 0.5, wear=0.3, dirt=0.5)
    P = [box((2.4, 0.04, 0.04), (0, 0, z), f) for z in (0.04, 1.1, 2.18)] + [box((0.04, 0.04, 2.2), (x, 0, 1.1), f) for x in (-1.18, 0, 1.18)]
    for k in range(1, 24):
        P.append(box((0.006, 0.006, 2.14), (-1.2 + k * 0.1, 0, 1.1), f))
    for k in range(1, 22):
        P.append(box((2.36, 0.006, 0.006), (0, 0.006, k * 0.1), f))
    it.add(*P)


@item(0.9)
def toran(it):         # marigold and mango-leaf garland over a door, 2.4 m; origin at the ends' height
    o_ = M('tn_or', '#e07a10', 0.85, var=0.2, scale=60, bump=0.8, bump_scale=160)
    y_ = M('tn_ye', '#e8b51a', 0.85, var=0.2, scale=60, bump=0.8, bump_scale=160)
    g = M('tn_leaf', '#2f5a24', 0.55, var=0.12)
    sag = lambda x: -0.16 * abs(math.sin((x + 1.2) / 0.8 * pi))
    P = []

    def bead(x, z, m, r=0.034):
        P.append(lathe([(0.0, -r * 0.8), (r, 0.0), (0.0, r * 0.8)], 5, m, (x, 0, z), cap=False))
    for k in range(49):
        bead(-1.2 + k * 0.05, sag(-1.2 + k * 0.05), o_ if (k // 5) % 2 else y_)
    for k in range(25):
        x = -1.2 + k * 0.1
        L = 0.17
        P.append(lib.new_obj('lf', [(x - 0.022, 0, sag(x) - 0.02), (x + 0.022, 0, sag(x) - 0.02), (x + 0.012, 0.008, sag(x) - L), (x - 0.012, 0.008, sag(x) - L)], [(0, 1, 2, 3)], g))
    for x in (-1.2, 1.2):
        for k in range(19):
            bead(x, -0.05 - k * 0.05, y_ if k % 6 == 5 else o_)
    it.add(*P)


@item(0.9)
def balloons(it):      # a bunch, tied at the necks
    cs = ['#0f8f8a', '#e8ebe6', '#d8341c', '#e0a41a']
    P = []
    for k, (x, y, z, r) in enumerate(((0, 0, 0.0, 0.15), (0.2, 0.05, -0.08, 0.14), (-0.18, 0.04, -0.06, 0.15), (0.05, -0.12, -0.2, 0.13), (-0.1, 0.05, 0.2, 0.14), (0.14, 0.0, 0.18, 0.13))):
        m = M(f'bl_{k % 4}', cs[k % 4], 0.22, var=0.02, dirt=0.1)
        b = lathe([(0.10 * r, -1.30 * r), (0.055 * r, -1.20 * r), (0.30 * r, -1.02 * r), (0.70 * r, -0.62 * r), (0.95 * r, -0.12 * r), (r, 0.18 * r), (0.88 * r, 0.58 * r), (0.52 * r, 0.90 * r), (0.0, 1.03 * r)], 18, m, cap=False)
        P.append(move(b, (x, y, z), (y * 1.6, -x * 1.6, 0)))
    it.add(*P)


@item(0.8)
def fan(it):           # pedestal fan
    d = M('fn_grey', '#6d7378', 0.45, 0.3, dirt=0.4)
    b = M('fn_blade', '#2d5e8a', 0.4)
    P = [cyl(0.2, 0.03, (0, 0, 0.015), d, segs=18), tube([(0, 0, 0.03), (0, 0, 1.15)], 0.016, d, 7), cyl(0.06, 0.14, (0, 0.05, 1.22), d, 'Y', 12)]
    for r in (0.07, 0.13, 0.19, 0.22):
        P.append(tube([(r * math.cos(k * pi / 9), -0.07 - 0.03 * (1 - (r / 0.22) ** 2), 1.22 + r * math.sin(k * pi / 9)) for k in range(18)], 0.0028, d, 3, closed=True))
    for k in range(12):
        a = k * pi / 6
        P.append(tube([(0.03 * math.cos(a), -0.1, 1.22 + 0.03 * math.sin(a)), (0.22 * math.cos(a), -0.07, 1.22 + 0.22 * math.sin(a)), (0.2 * math.cos(a), 0.03, 1.22 + 0.2 * math.sin(a))], 0.0028, d, 3))
    for k in range(3):
        P.append(move(box((0.17, 0.004, 0.09), (0.1, 0, 0), b, 0.0), (0, -0.05, 1.22), (0.4, k * 2 * pi / 3, 0)))
    it.add(*P)


@item(0.8)
def notice(it):        # cork board with the college's own notices, hangs on a wall (origin: bottom centre)
    w = ply()
    c = M('nb_cork', '#a77f52', 0.95, var=0.12, scale=60, dirt=0.3)
    it.add(box((1.5, 0.03, 1.0), (0, 0.0, 0.5), w, 0.006), box((1.42, 0.01, 0.92), (0, -0.013, 0.5), c))
    R = random.Random(4)
    for k, (key, x, z, ww) in enumerate((('notice_safe', -0.45, 0.70, 0.36), ('poster_silence', 0.02, 0.72, 0.34), ('poster_missing', 0.45, 0.62, 0.24), ('sheet_a', -0.55, 0.28, 0.2), ('poster_fest', -0.22, 0.30, 0.28), ('note', 0.12, 0.28, 0.2), ('poster_missing', 0.55, 0.24, 0.17))):
        x0, y0, rw, rh = LABELS[key]
        it.add(label(key, ww, ww * rh / rw, (x, -0.0195 - 0.001 * k, z), (0, R.uniform(-0.08, 0.08), 0)))


# ------------------------------------------------------------------------------------------------ fire service
def fire_red():
    return M('fc_red', '#a81a14', 0.38, var=0.05, wear=0.3, wear_col='#d9b9b0', wear_metal=0, dirt=0.45, dust=0.35)


@item(1.1)
def hosebox(it):       # yard hose cabinet on two legs, 0.88 x 0.65 x 0.33 (it stands round the plain box of gjb/eastface.ts); origin = foot of the legs
    r, k, g = fire_red(), M('fc_black', '#1b1c1f', 0.6), M('fc_glass', '#1a2023', 0.06, var=0.02, dirt=0.25)
    h, s = M('fc_hose', '#cbbf9f', 0.85, dirt=0.4, weave=0.3), steel()
    z0, H, W, D = 0.295, 0.65, 0.88, 0.165
    zc = z0 + H / 2
    it.add(box((W, 2 * D, H), (0, 0, zc), r, 0.008), lib.prism('roof', [(-D - 0.03, z0 + H - 0.004), (D + 0.012, z0 + H - 0.004), (D + 0.012, z0 + H + 0.040), (-D - 0.03, z0 + H + 0.010)], 'X', -W / 2 - 0.02, W / 2 + 0.02, r, 0.003))
    y = -D
    it.add(box((W - 0.05, 0.014, H - 0.05), (0, y - 0.007, zc), r, 0.005))                                          # the door
    it.add(box((0.60, 0.004, 0.375), (-0.06, y - 0.0145, zc - 0.045), g))                                          # glass, the reel behind it
    for q in range(6):
        it.add(lathe([(0.052 + q * 0.021, 0.0), (0.060 + q * 0.021, -0.0045), (0.070 + q * 0.021, 0.0)], 30, h, (-0.10, y - 0.0162, zc - 0.045), axis='Y', cap=False))
    it.add(lathe([(0.0, -0.006), (0.030, -0.006), (0.048, 0.0)], 18, r, (-0.10, y - 0.0165, zc - 0.045), axis='Y', cap=False), tube([(0.055, y - 0.017, zc - 0.045), (0.110, y - 0.018, zc - 0.060), (0.150, y - 0.018, zc - 0.115)], 0.011, h, 6, fil=0.03), tube([(0.150, y - 0.018, zc - 0.113), (0.160, y - 0.018, zc - 0.165)], 0.0135, M('fc_brass', '#b08a3c', 0.35, 0.9), 8), tube([(0.160, y - 0.018, zc - 0.163), (0.168, y - 0.018, zc - 0.205)], 0.009, M('fc_brass', '#b08a3c', 0.35, 0.9), 8))
    for a, b in (((0.66, 0.020, 0.030), (-0.06, zc - 0.045 + 0.20)), ((0.66, 0.020, 0.030), (-0.06, zc - 0.045 - 0.20)), ((0.030, 0.020, 0.37), (-0.06 - 0.315, zc - 0.045)), ((0.030, 0.020, 0.37), (-0.06 + 0.315, zc - 0.045))):
        it.add(box(a, (b[0], y - 0.017, b[1]), r, 0.004))
    it.add(label('fire_hose', 0.36, 0.116, (-0.06, y - 0.0152, z0 + H - 0.090)))
    it.add(tube([(0.36, y - 0.012, zc - 0.05), (0.36, y - 0.045, zc - 0.05), (0.36, y - 0.045, zc + 0.05), (0.36, y - 0.012, zc + 0.05)], 0.007, s, 6, fil=0.01), cyl(0.012, 0.008, (0.36, y - 0.018, zc + 0.10), s, axis='Y', segs=12), *[cyl(0.009, 0.06, (-W / 2 + 0.018, y - 0.012, zc + o), k, segs=8) for o in (-0.22, 0.22)])
    it.add(*[box((0.40, 0.006, 0.008), (0, D + 0.002, zc + 0.10 + q * 0.030), k, 0.001) for q in range(5)], box((W - 0.10, 0.008, 0.02), (0, D + 0.003, zc - 0.16), r, 0.003), box((W - 0.10, 0.008, 0.02), (0, D + 0.003, zc + 0.26), r, 0.003))
    for sx in (-1, 1):
        it.add(box((0.066, 0.066, z0), (sx * 0.30, 0, z0 / 2), r, 0.004), box((0.13, 0.13, 0.010), (sx * 0.30, 0, 0.005), k, 0.002), *[cyl(0.009, 0.014, (sx * 0.30 + a * 0.048, b * 0.048, 0.015), s, segs=6) for a in (-1, 1) for b in (-1, 1)])
    it.add(tube([(0.12, 0.05, 0.0), (0.12, 0.05, z0 + 0.02)], 0.038, r, 12), cyl(0.056, 0.016, (0.12, 0.05, 0.16), r, segs=14), box((0.03, 0.03, 0.05), (0.12, 0.05, 0.24), k, 0.004))


@item(0.9)
def extbox(it):        # wall cabinet with an extinguisher behind glass, 0.58 x 0.93 x 0.32 (round the plain boxes on the podium's north face); origin = middle of its back edge, on the wall
    r, k, g = fire_red(), M('fc_black', '#1b1c1f', 0.6), M('fc_glass', '#1a2023', 0.06, var=0.02, dirt=0.25)
    s, w = steel(), M('fc_label', '#e9e4d6', 0.6)
    H, W, D = 0.93, 0.58, 0.32
    it.add(box((W, D, H), (0, -D / 2, 0), r, 0.008), box((W - 0.05, 0.014, H - 0.05), (0, -D - 0.007, 0), r, 0.005), box((0.36, 0.004, 0.62), (0, -D - 0.0145, -0.07), g))
    y = -D - 0.0165
    body = lathe([(0.0, -0.25), (0.070, -0.25), (0.078, -0.235), (0.078, 0.07), (0.060, 0.115), (0.024, 0.135), (0.020, 0.160)], 18, r, cap=False)
    body.data.transform(Matrix.Diagonal((1, 0.10, 1, 1)))
    it.add(move(body, (0, y + 0.001, -0.06)), box((0.095, 0.004, 0.105), (0, y - 0.0085, -0.13), w, 0.001), box((0.09, 0.008, 0.020), (0.018, y - 0.001, 0.112), k, 0.003, rot=(0, -0.25, 0)), tube([(-0.02, y, 0.095), (-0.095, y, 0.08), (-0.11, y, -0.05), (-0.10, y, -0.19)], 0.010, k, 6, fil=0.03))
    for a, b in (((0.42, 0.020, 0.030), (0, 0.255)), ((0.42, 0.020, 0.030), (0, -0.395)), ((0.030, 0.020, 0.62), (-0.195, -0.07)), ((0.030, 0.020, 0.62), (0.195, -0.07))):
        it.add(box(a, (b[0], -D - 0.017, b[1]), r, 0.004))
    it.add(label('fire_ext', 0.36, 0.151, (0, -D - 0.0152, 0.355)), box((0.02, 0.022, 0.10), (0.243, -D - 0.022, -0.05), s, 0.004), *[cyl(0.009, 0.06, (-W / 2 + 0.016, -D - 0.010, o), k, segs=8) for o in (-0.33, 0.33)])


@item(1.0)
def be_bench(it):      # desk and bench in one, three seats, 2.0 m: the class room rows of bblock.ts, for the few that were shoved about
    t = M('bb_wood', '#a48b75', 0.5, color2='#8f7762', var=0.08, scale=3.0, wear=0.25, wear_col='#c9b39c', wear_metal=0, dirt=0.35)
    s = M('bb_steel', '#d5d6d4', 0.45, wear=0.2, wear_col='#7a6f62', dirt=0.35)
    it.add(box((2.0, 0.45, 0.05), (0, 0.20, 0.745), t, 0.004), box((2.0, 0.05, 0.37), (0, 0.35, 0.535), t, 0.003), box((2.0, 0.30, 0.04), (0, -0.275, 0.44), t, 0.004))
    for x in (-0.82, 0.82):
        it.add(box((0.05, 0.07, 0.70), (x, 0.21, 0.375), s, 0.003), box((0.05, 0.07, 0.40), (x, -0.27, 0.22), s, 0.003), box((0.052, 0.86, 0.045), (x, -0.025, 0.0225), s, 0.003), box((0.046, 0.41, 0.04), (x, -0.03, 0.38), s))
