"""Kit "dress": what people dropped, wrecked and left behind (used all over the campus). See kit.py."""
import math, os, random
from mathutils import Vector, Matrix, noise
import lib
from kit import *

ITEMS = {}


def item(w=1.0):
    def deco(fn):
        ITEMS[fn.__name__] = (fn, w)
        return fn
    return deco


def build(only=None):
    K = Kit('dress')
    for name, (fn, w) in ITEMS.items():
        if only and name not in only:
            continue
        fn(K.item(name, w))
    K.finish()


def n3(x, y, z=0.0, s=1.0):
    return noise.noise(Vector((x * s, y * s, z * s)))


# ------------------------------------------------------------------------------------------------ bags and clothes
def fabric(name, c, **k):
    return M(name, c, 0.88, var=0.12, scale=7, dirt=0.5, weave=0.35, bevel=0.006, **k)


@item(1.9)
def backpack(it):
    f = fabric('bp_fabric', '#c9c9c9', tint=1.0, stain=0.25)
    d = fabric('bp_dark', '#1b1c20')
    z = M('bp_zip', '#8d9094', 0.35, 0.8, dirt=0.2)

    def ring(z0, w, dp, y=0.0):
        return [Vector((x, yy + y, z0)) for x, yy in lib.superellipse(w / 2, dp / 2, 14, 3.4)]
    P = [lib.loft('body', [ring(0.0, 0.27, 0.13), ring(0.02, 0.31, 0.17), ring(0.2, 0.33, 0.185, -0.004), ring(0.34, 0.31, 0.16, 0.0), ring(0.42, 0.25, 0.11, 0.008), ring(0.455, 0.12, 0.05, 0.015)], f, cap0=True, cap1=True, smooth_angle=60)]
    P.append(lib.loft('pocket', [ring(0.03, 0.22, 0.05, -0.1), ring(0.05, 0.25, 0.075, -0.1), ring(0.19, 0.245, 0.07, -0.098), ring(0.225, 0.2, 0.03, -0.09)], f, cap0=True, cap1=True, smooth_angle=60))
    P.append(box((0.21, 0.008, 0.012), (0, -0.137, 0.19), z, 0.002))
    arc = []
    for k in range(9):                  # main zip: an arch hugging the front
        a = (k / 8 - 0.5) * 2.7
        zz = 0.30 + 0.095 * math.cos(a)
        f2 = (zz - 0.30) / 0.12
        w2, d2 = 0.157 * (1 - 0.13 * f2), 0.088 - 0.026 * f2
        c, sn = math.cos(a), math.sin(a)
        r = (abs(c) ** 3.4 + abs(sn) ** 3.4) ** (-1 / 3.4)
        arc.append((sn * r * w2 * 1.005, -c * r * d2 * 1.02, zz))
    P.append(tube(arc, 0.0045, z, 4))
    for s in (-1, 1):
        P.append(sheet(1, 7, lambda u, v, s=s: (s * (0.075 + 0.03 * math.sin(v * pi)) + (u - 0.5) * 0.055, 0.08 + 0.075 * math.sin(v * pi) ** 0.7, 0.42 - v * 0.38), d, 0.012))
    P.append(tube([(-0.04, 0.05, 0.44), (-0.03, 0.05, 0.485), (0.03, 0.05, 0.485), (0.04, 0.05, 0.44)], 0.009, d, 5))
    it.add(*P)


@item(1.6)
def duffel(it):        # sports bag: end panels, zip, webbing that runs round it, side pocket; sagging where it is not full
    f = fabric('df_fabric', '#c9c9c9', tint=1.0, stain=0.25)
    d, z = fabric('df_web', '#1b1c20'), M('bp_zip', '#8d9094', 0.35, 0.8, dirt=0.2)

    def sec(x, k):                                       # rounded box section, flat below, sagging on top
        sg = 0.030 * math.cos(x * 9.0) * k - 0.018 * n3(x * 3, 0.4, 2.0, 2.0)
        w, h = 0.137 * (0.72 + 0.28 * k), (0.275 - sg) * (0.80 + 0.20 * k)
        return [Vector((x, w * math.copysign(abs(math.cos(a)) ** 0.72, math.cos(a)), max(0.0, h / 2 + h / 2 * math.copysign(abs(math.sin(a)) ** 0.72, math.sin(a))))) for a in [2 * pi * q / 20 for q in range(20)]]
    X = [(-0.300, 0.55), (-0.296, 0.86), (-0.280, 0.97), (-0.22, 1.0), (-0.14, 0.97), (-0.05, 1.0), (0.05, 0.98), (0.14, 0.97), (0.22, 1.0), (0.280, 0.97), (0.296, 0.86), (0.300, 0.55)]
    S = [sec(x, k) for x, k in X]
    body = lib.loft('df', S, f, cap0=True, cap1=True, smooth_angle=60)
    it.add(body)
    top = lambda x: max(v.z for sc in [min(S, key=lambda q: abs(q[0].x - x))] for v in sc)
    for sx in (-1, 1):                                   # piping of the end panels, webbing bands
        it.add(tube(sec(sx * 0.286, 0.975), 0.0055, d, 4, closed=True))
        band = sec(sx * 0.13, 0.975)
        it.add(lib.loft('web', [[Vector((sx * 0.13 + e, v.y * 1.02, 0.003 + v.z * 1.012)) for v in band] for e in (-0.016, 0.016)], d, cap0=False, cap1=False, smooth_angle=60))
        it.add(tube([(sx * 0.13, sx * 0.0 + 0.10, 0.235), (sx * 0.12, 0.085, 0.31), (sx * 0.05, 0.04, 0.355), (-sx * 0.0, 0.02, 0.36)], 0.0085, d, 5, fil=0.03), tube([(sx * 0.13, -0.10, 0.235), (sx * 0.12, -0.10, 0.30), (sx * 0.06, -0.115, 0.315), (0.0, -0.12, 0.318)], 0.0085, d, 5, fil=0.03))
    it.add(tube([(x, 0.0, top(x) + 0.001) for x in (-0.27, -0.2, -0.1, 0.0, 0.1, 0.2, 0.27)], 0.005, z, 4), box((0.012, 0.010, 0.022), (0.255, 0.0, top(0.27) + 0.008), z, 0.002))
    it.add(sheet(8, 5, lambda u, w: ((u - 0.5) * 0.20, -0.141 - 0.018 * math.sin(u * pi) ** 0.5 * math.sin(w * pi) ** 0.5, 0.055 + w * 0.13), f, 0.0), tube([(-0.09, -0.156, 0.172), (0.0, -0.160, 0.174), (0.09, -0.156, 0.172)], 0.0038, z, 4))


@item(1.2)
def trolley(it):
    m = M('tr_shell', '#c8c8c8', 0.38, tint=1.0, var=0.06, wear=0.35, wear_col='#d0d0cc', wear_metal=0.0, dirt=0.4, bevel=0.008)
    d = M('tr_dark', '#17181b', 0.55, bevel=0.003)
    s = M('tr_steel', '#a9adb1', 0.28, 0.95, dirt=0.2)
    P = [box((0.42, 0.24, 0.58), (0, 0, 0.35), m, 0.045, seg=2)]
    for k in range(6):
        P.append(box((0.022, 0.25, 0.46), (-0.15 + k * 0.06, 0, 0.35), m, 0.006))
    P.append(box((0.43, 0.012, 0.59), (0, 0, 0.35), d, 0.004))
    for sx in (-1, 1):
        P.append(tube([(sx * 0.11, 0.09, 0.6), (sx * 0.11, 0.09, 0.97)], 0.009, s, 6))
        for sy in (-1, 1):
            P.append(cyl(0.028, 0.022, (sx * 0.17, sy * 0.08, 0.028), d, 'X', 10))
    P.append(box((0.25, 0.03, 0.028), (0, 0.09, 0.98), d, 0.008))
    P.append(tube([(-0.07, -0.0, 0.645), (-0.05, 0, 0.675), (0.05, 0, 0.675), (0.07, 0, 0.645)], 0.008, d, 5))
    it.add(*P)


@item(2.0)
def helmet(it):        # full-face motorcycle helmet, visor up a little
    m = M('hm_shell', '#cfcfcf', 0.2, tint=1.0, var=0.04, wear=0.25, wear_col='#e8e6e0', wear_metal=0.0, dirt=0.3, bevel=0.002)
    d = M('hm_in', '#17181a', 0.92, bump=0.2, bump_scale=60)
    v, t = M('hm_visor', '#0d1015', 0.06, 0.0, var=0.02, dirt=0.12), M('hm_trim', '#1b1c1f', 0.5)

    def pt(th, z, k=1.0):                                # th from the front, z 0 rim .. 1 crown
        a = math.asin(max(-1.0, min(1.0, (z - 0.46) / 0.54))) if z > 0.46 else (z - 0.46) * 1.05
        rr = math.cos(a) ** 0.82
        chin = 0.030 * max(0.0, math.cos(th)) ** 2 * max(0.0, 1 - abs(z - 0.18) / 0.35)
        return Vector((0.122 * k * rr * math.sin(th), -(0.152 * k * rr + chin) * math.cos(th) , 0.012 + 0.245 * z + (k - 1) * 0.10 * (z - 0.4)))
    Z = [0.0, 0.03, 0.17, 0.335, 0.46, 0.58, 0.70, 0.80, 0.90, 0.965, 1.0]
    nth = 24
    def shell(k, mat, flip=False):
        o = sheet(nth, len(Z) - 1, lambda u, w: pt((u - 0.5) * 2 * pi * (-1 if flip else 1), Z[round(w * (len(Z) - 1))], k), mat, smooth=60)
        lib.delete_faces(o, lambda c, n: 0.33 < (c.z - 0.012) / 0.245 < 0.70 and abs(math.atan2(c.x, -c.y)) < 1.18)
        return o
    it.add(shell(1.0, m), shell(0.90, d, True))
    # edge of the eye port and of the neck opening, both closed between shell and lining
    port = [(th, 0.335) for th in [(-1.18 + 2.36 * k / 8) for k in range(9)]] + [(th, 0.70) for th in [(1.18 - 2.36 * k / 8) for k in range(9)]]
    ring = [[pt(a, z, k) for a, z in port] for k in (1.012, 0.90)]
    it.add(lib.loft('port', ring, t, cap0=False, cap1=False, smooth_angle=40))
    neck = [[pt(2 * pi * q / 24, 0.0, k) for q in range(24)] for k in (1.015, 0.90)]
    it.add(lib.loft('neck', neck, t, cap0=False, cap1=False, smooth_angle=40))
    vis = sheet(10, 3, lambda u, w: pt((u - 0.5) * 2.5, 0.455 + 0.33 * w, 1.035) + Vector((0, -0.004, 0)), v, 0.002)
    it.add(vis, *[cyl(0.019, 0.010, pt(sx * 1.30, 0.60, 1.03), t, axis='X', segs=9) for sx in (-1, 1)])
    it.add(*[box((0.034, 0.012, 0.008), pt(sx * 0.33, 0.14, 1.02), t, 0.002, rot=(0, 0, sx * 0.3)) for sx in (-1, 1)], box((0.05, 0.02, 0.010), pt(0, 0.90, 1.0) + Vector((0, 0, 0.004)), t, 0.003, rot=(-0.7, 0, 0)))
    it.add(tube([(0.095, -0.03, 0.03), (0.07, -0.07, 0.006), (0.03, -0.10, 0.006), (0.01, -0.13, 0.008)], 0.006, d, 4))


@item(2.6)
def slippers(it):
    s = M('sl_sole', '#c9c9c9', 0.8, tint=1.0, dirt=0.5, stain=0.4, bevel=0.002)
    t = M('sl_strap', '#1b2a55', 0.55, bevel=0.002)
    P = []
    for i, (x, y, r) in enumerate(((-0.08, 0.02, 0.25), (0.1, -0.05, -0.7))):
        out = [(0.037 * math.sin(a) * (1 + 0.22 * math.cos(a)), 0.127 * math.cos(a)) for a in [k * pi / 8 for k in range(16)]]
        o = [lib.prism('sole', out, 'Z', 0, 0.02, s, 0.004)]
        for sx in (-1, 1):
            o.append(tube([(0, 0.065, 0.021), (sx * 0.018, 0.03, 0.045), (sx * 0.036, -0.035, 0.02)], 0.0065, t, 4, fil=0.03))
        P.append(move(lib.join(o, 's'), (x, y, 0), (0, 0, r)))
    it.add(*P)


@item(2.2)
def shoe(it):          # canvas trainer, one of a pair (some 300 of them lie about: every triangle counts)
    m = M('sh_upper', '#d8d8d8', 0.78, tint=1.0, dirt=0.5, stain=0.3, bevel=0.003, weave=0.2)
    w, d = M('sh_sole', '#e6e2d8', 0.7, dirt=0.65), M('sh_in', '#1b1b1d', 0.95, bevel=0.0)
    # sections from heel to toe: y, width, height of the edge, how far the opening cuts in (0 = closed over)
    S = [(0.1475, 0.014, 0.034, 0.0), (0.143, 0.050, 0.076, 0.0), (0.118, 0.071, 0.078, 1.0), (0.070, 0.073, 0.070, 1.0), (0.020, 0.080, 0.071, 0.9), (-0.022, 0.089, 0.065, 0.4),
         (-0.070, 0.096, 0.051, 0.0), (-0.115, 0.086, 0.041, 0.0), (-0.142, 0.054, 0.031, 0.0), (-0.1525, 0.014, 0.013, 0.0)]
    n = 8
    ang = [0.0, 0.42, 0.90, 1.22, pi / 2, pi - 1.22, pi - 0.90, pi - 0.42, pi]
    secs = [[Vector((wd / 2 * math.copysign(abs(math.cos(a)) ** 0.62, math.cos(a)), y, 0.022 + h * max(0.0, math.sin(a)) ** 0.62)) for a in ang] for y, wd, h, op in S]
    up = lib.loft('u', secs, m, closed=False, cap0=True, cap1=True, smooth_angle=75)
    lib.delete_faces(up, lambda c, nn: -0.02 < c.y < 0.135 and abs(c.x) < 0.024 and c.z > 0.06)
    inner = dup(up)                                      # the inside, seen through the opening only
    lib.delete_faces(inner, lambda c, nn: c.y < -0.03 or c.y > 0.146)
    inner.data.flip_normals()
    for v in inner.data.vertices:
        v.co.x *= 0.95
    inner.data.materials.clear()
    inner.data.materials.append(d)
    side = [(wd / 2 + 0.004, y + math.copysign(0.004, y)) for y, wd, _, _ in S]
    it.add(up, inner, lib.prism('so', side + [(-x, y) for x, y in reversed(side)], 'Z', 0, 0.026, w), sheet(1, 1, lambda u, q: ((u - 0.5) * 0.066, 0.130 - q * 0.16, 0.030), d))
    it.add(sheet(2, 3, lambda u, q: ((u - 0.5) * (0.050 - 0.006 * q), 0.034 - q * 0.066, 0.092 - 0.020 * q - 0.008 * (2 * u - 1) ** 2), m))    # tongue
    for k in range(3):
        y, z = 0.014 - k * 0.018, 0.0925 - k * 0.0062
        it.add(sheet(2, 1, lambda u, q, y=y, z=z: ((u - 0.5) * 0.062, y + (0.5 - q) * 0.007 - u * 0.006, z - 0.010 * (2 * u - 1) ** 2), w))


@item(1.5)
def clothes(it):
    f = fabric('cl_fabric', '#cccccc', tint=1.0, stain=0.35)

    def fn(u, v):
        x, y = (u - 0.5) * 0.62, (v - 0.5) * 0.5
        a = math.atan2(y, x)
        r = math.hypot(x, y) * (0.85 + 0.3 * n3(math.cos(a) * 2, math.sin(a) * 2, 3.1))
        e = max(0.0, 1 - max(abs(u - 0.5), abs(v - 0.5)) * 2)
        z = 0.004 + min(1, e * 4) * (0.045 + 0.05 * n3(x, y, 1.0, 9) + 0.035 * abs(n3(x, y, 5.0, 17)))
        return (math.cos(a) * r, math.sin(a) * r, max(0.004, z))
    it.add(sheet(14, 12, fn, f, smooth=80))


# ------------------------------------------------------------------------------------------------ Smriti+
def can_parts(al, r=0.033, h=0.115):
    return [lathe([(0.024, 0.0), (0.029, 0.004), (r, 0.010), (r, h - 0.014), (0.0275, h - 0.004), (0.0275, h), (0.025, h - 0.003), (0.0, h - 0.004)], 14, al, cap=False),
            label_wrap('can', r + 0.0006, h - 0.024, 14, (0, 0, h / 2 - 0.002))]


def alu():
    return M('can_alu', '#c9ccd0', 0.28, 0.95, var=0.04, dirt=0.25, w=2.2)


@item(1.6)
def can(it):
    it.add(*can_parts(alu()))


@item(1.4)
def cans(it):
    a = alu()
    R = random.Random(4)
    for k in range(6):
        c = can_parts(a)
        ya, yb, px, py = R.random() * 6.28, R.random() * 6.28, (R.random() - 0.5) * 0.75, (R.random() - 0.5) * 0.6
        for o in c:
            if k in (3, 5):      # crushed
                for v in o.data.vertices:
                    v.co.y *= 0.5
                    v.co.x += 0.010 * math.sin(v.co.z * 70)
            if k > 0:            # lying
                move(o, (0, 0.057, 0.0335 if k not in (3, 5) else 0.018), (pi / 2, 0, 0))
            move(o, (px, py, 0), (0, 0, ya))
        it.add(*c)


@item(0.8)
def carton(it):
    c = M('ct_card', '#b98f5b', 0.9, var=0.07, dirt=0.4, bevel=0.002, stain=0.2, stain_col='#8a6539')
    t = M('ct_tape', '#d9c9a0', 0.35, dirt=0.2)
    it.add(box((0.40, 0.27, 0.26), (0, 0, 0.13), c, 0.003), box((0.402, 0.05, 0.262), (0, 0, 0.131), t))
    it.add(label('carton', 0.36, 0.235, (0, -0.1365, 0.13)), label('carton', 0.36, 0.235, (0, 0.1365, 0.13), (0, 0, pi)),
           label('logo', 0.2, 0.2, (0.2012, 0, 0.13), (0, 0, pi / 2)), label('logo', 0.2, 0.2, (-0.2012, 0, 0.13), (0, 0, -pi / 2)))


@item(0.7)
def carton_open(it):
    c = M('ct_card', '#b98f5b', 0.9)
    d = M('ct_in', '#8d6c43', 0.95)
    P = [box((0.40, 0.008, 0.25), (0, sy * 0.131, 0.125), c) for sy in (-1, 1)] + [box((0.008, 0.27, 0.25), (sx * 0.196, 0, 0.125), c) for sx in (-1, 1)]
    P.append(box((0.39, 0.26, 0.01), (0, 0, 0.006), d))
    for sy, a in ((-1, 0.5), (1, -0.25)):
        P.append(box((0.40, 0.13, 0.005), (0, sy * (0.135 + 0.06 * math.cos(a)), 0.25 - abs(math.sin(a)) * 0.062), c, rot=(sy * -a * -1, 0, 0)))
    for sx, a in ((-1, 0.8), (1, 0.3)):
        P.append(box((0.10, 0.26, 0.005), (sx * (0.198 + 0.05 * math.cos(a)), 0, 0.25 - math.sin(a) * 0.05), c, rot=(0, sx * a, 0)))
    it.add(*P)
    it.add(label('carton', 0.36, 0.225, (0, -0.1365, 0.125)), label('carton', 0.36, 0.225, (0, 0.1365, 0.125), (0, 0, pi)))
    al = alu()
    for i in range(5):
        for j in range(3):
            if (i * 3 + j) % 4 == 1:
                continue
            for o in can_parts(al):
                move(o, (-0.145 + i * 0.072, -0.08 + j * 0.08, 0.012))
                it.add(o)


@item(0.9)
def umbrella(it):
    a = M('um_teal', '#0f8f8a', 0.6, var=0.05, stain=0.2)
    b = M('um_white', '#e9efec', 0.6, var=0.05, stain=0.35)
    s = M('um_steel', '#8f9397', 0.35, 0.9)
    k = M('um_handle', '#5b3418', 0.5)
    P = []
    for i in range(8):
        def fn(u, v, i=i):
            t = (i + u) / 8 * 2 * pi
            r = v * 0.56 * (1 - 0.06 * math.sin(u * pi) * v)
            return (r * math.cos(t), r * math.sin(t), 0.62 + 0.24 * (1 - (v * 0.98) ** 2) - 0.02 * math.sin(u * pi) * v + 0.02 * n3(r * math.cos(t), r * math.sin(t), 2, 4))
        P.append(sheet(3, 4, fn, a if i % 2 else b, 0.004))
    P.append(tube([(0, 0, 0.9), (0, 0, 0.1), (0.0, 0, 0.03), (0.04, 0, 0.0), (0.08, 0, 0.03), (0.08, 0, 0.07)], 0.007, s, 6, fil=0.03))
    P.append(tube([(0, 0, 0.12), (0.0, 0, 0.03), (0.04, 0, 0.0), (0.08, 0, 0.03), (0.08, 0, 0.07)], 0.012, k, 6, fil=0.03))
    o = lib.join(P, 'u')       # lying on its side
    move(o, (0, 0, 0), (1.95, 0, 0))
    mn = min(v.co.z for v in o.data.vertices)
    it.add(move(o, (0, -0.2, -mn)))


def pole(p0, p1, r, m, segs=8):
    return tube([p0, p1], r, m, segs)


@item(0.34)
def stall_up(it):
    st = M('st_pole', '#c3c7ca', 0.35, 0.85, wear=0.2, dirt=0.4)
    a = M('st_teal', '#118d88', 0.75, var=0.08, stain=0.25, weave=0.2)
    b = M('st_white', '#e8ebe6', 0.75, var=0.08, stain=0.35, weave=0.2)
    w = M('st_board', '#eef1ee', 0.5, stain=0.4, wear=0.3, wear_col='#7a6a50', wear_metal=0)
    P = []
    W, D, H = 1.5, 1.1, 2.15
    for x in (-W, W):
        for y in (-D, D):
            P.append(pole((x, y, 0), (x, y, H), 0.02, st))
            P.append(box((0.12, 0.12, 0.01), (x, y, 0.005), st))
    for y in (-D, D):
        P.append(pole((-W, y, H), (W, y, H), 0.016, st, 6))
    for x in (-W, W):
        P.append(pole((x, -D, H), (x, D, H), 0.016, st, 6))
    for k in range(8):            # striped canopy, pyramid roof with sag
        def fn(u, v, k=k):
            x = -W - 0.06 + (k + u) / 8 * (2 * W + 0.12)
            y = (v - 0.5) * (2 * D + 0.12)
            t = min(1 - abs(x) / (W + 0.06), 1 - abs(y) / (D + 0.06))
            return (x, y, H + 0.03 + t * 0.55 - 0.10 * math.sin(max(0, t) * pi) + 0.012 * n3(x, y, 0, 3))
        P.append(sheet(1, 8, fn, a if k % 2 else b, 0.006, 40))
    for sy in (-1, 1):
        for k in range(12):
            P.append(box((0.252, 0.006, 0.2), (-W + (k + 0.5) * 0.25 - 0.0, sy * (D + 0.055), H - 0.07), a if k % 2 else b))
    P.append(box((2.7, 0.04, 0.86), (0, -D + 0.12, 0.43), w, 0.004))
    P.append(box((2.8, 0.6, 0.04), (0, -D + 0.38, 0.88), w, 0.006))
    it.add(*P)
    it.add(label('banner_smriti', 2.6, 0.65, (0, -D + 0.095, 0.44)), label('stall_sign', 2.4, 0.36, (0, -D - 0.07, H + 0.02)))


@item(0.34)
def stall_fallen(it):
    st = M('st_pole', '#c3c7ca', 0.35, 0.85)
    a = M('st_teal', '#118d88', 0.75)
    b = M('st_white', '#e8ebe6', 0.75)
    w = M('st_board', '#eef1ee', 0.5)
    P = []
    # canopy frame down on one side: the back edge still leans on two bent poles, the front lies over the counter
    P += [tube([(-1.5, 1.1, 0), (-1.52, 1.05, 0.9), (-1.35, 0.8, 1.5)], 0.02, st, 6, fil=0.2), tube([(1.5, 1.1, 0), (1.56, 0.98, 0.8), (1.6, 0.7, 1.25)], 0.02, st, 6, fil=0.2)]
    P += [pole((-1.7, -0.3, 0.05), (0.4, -1.3, 0.03), 0.02, st, 6), pole((0.9, -1.55, 0.03), (1.9, 0.1, 0.05), 0.02, st, 6)]
    for k in range(8):
        def fn(u, v, k=k):
            x = -1.6 + (k + u) / 8 * 3.2
            y = -1.45 + v * 2.35
            back = 1.5 - 0.1 * (x + 1.5)
            z = max(0.0, back * (v ** 1.35)) + 0.03
            ridge = 0.92 * math.exp(-((y + 0.42) / 0.36) ** 2) * (1 if abs(x) < 1.35 else 0.35)
            z = max(z, ridge) + 0.10 * n3(x, y, 1.0, 2.2) + 0.05 * n3(x, y, 4.0, 5.0)
            return (x + 0.08 * n3(y, x, 2, 1.5), y, max(0.02, z))
        P.append(sheet(2, 16, fn, a if k % 2 else b, 0.006, 60))
    P.append(box((2.7, 0.04, 0.8), (0.05, -0.62, 0.4), w, 0.004, (0.12, 0, 0.04)))
    it.add(*P)
    it.add(label('banner_smriti', 2.6, 0.65, (0.05, -0.655, 0.42), (0.12, 0, 0.04)))
    it.add(label('stall_sign', 2.4, 0.36, (-0.4, -1.75, 0.03), (-pi / 2 + 0.04, 0, 0.3), nx=8, fn=lambda x, z: (0, -0.03 * math.sin(x * 3), 0)))


def hung(key, w, h, nx, ny, pins, frames=60, wind=0.25, floor=None):
    """Printed banner as cloth: grid of the label hung by `pins` (points x, z of its flat shape), simulated, both sides."""
    front = label(key, w, h, (0, 0, 0), nx=nx, ny=ny, fn=lambda x, z: (0, 0.012 * math.sin(x * 3.1) + 0.02 * n3(x, z, 4.0, 1.7), 0))
    vg = front.vertex_groups.new(name='pin')
    for v in front.data.vertices:
        if any(math.hypot(v.co.x - px, v.co.z - pz) < 0.075 for px, pz in pins):
            vg.add([v.index], 1.0, 'REPLACE')
    sc = bpy.context.scene
    f0 = sc.frame_current
    md = front.modifiers.new('cl', 'CLOTH')
    st = md.settings
    st.quality, st.mass, st.air_damping, st.vertex_group_mass = 12, 0.35, 2.5, 'pin'
    st.tension_stiffness = st.compression_stiffness = 60.0
    st.shear_stiffness, st.bending_stiffness = 25.0, 4.0
    md.point_cache.frame_start, md.point_cache.frame_end = 1, frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
        bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(front.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    front.modifiers.clear()
    front.data = me
    sc.frame_set(f0)
    lib.smooth(front, 180)
    return front


def back_of(front, nx, ny, mat):
    """Woven back of a printed sheet (label grid nx x ny): its own surface 4 mm behind, the print only just showing through."""
    P = [v.co.copy() for v in front.data.vertices]
    N = [v.normal.copy() for v in front.data.vertices]
    b = sheet(nx, ny, lambda u, v: P[round(v * ny) * (nx + 1) + round(u * nx)] - N[round(v * ny) * (nx + 1) + round(u * nx)] * 0.004, mat, smooth=180)
    b.data.flip_normals()
    return b


def flex_back():
    return M('bn_back', '#8fa09d', 0.82, color2='#a9b4b0', var=0.05, scale=2.5, dirt=0.55, stain=0.25, weave=0.5, bevel=0.0)


@item(0.8)
def banner(it):        # hangs between two points 3.4 m apart; origin = middle of its top edge, y = 0 is the rope height
    r, ey = M('bn_rope', '#cfc7b2', 0.9), M('bn_eye', '#a7a9aa', 0.35, 0.8)
    sag = lambda x: -0.10 * (1 - (x / 1.7) ** 2)
    front = hung('banner_smriti', 3.2, 0.8, 30, 8, [(-1.6, 0.4), (1.6, 0.4), (-0.8, 0.4), (0.0, 0.4), (0.8, 0.4), (-1.6, -0.4), (1.6, -0.4)])
    for v in front.data.vertices:
        v.co.z += -0.45 + sag(v.co.x)
    it.add(front, back_of(front, 30, 8, flex_back()))
    top = [(-1.88, 0, 0.0)] + [(x, 0, sag(x) - 0.035) for x in (-1.6, -0.8, 0.0, 0.8, 1.6)] + [(1.88, 0, 0.0)]
    it.add(tube(top, 0.005, r, 5), *[tube([(sx * 1.6, 0, -0.85), (sx * 1.72, 0.0, -0.93), (sx * 1.88, 0, -0.98)], 0.004, r, 4) for sx in (-1, 1)])
    it.add(*[lathe([(0.008, -0.002), (0.016, -0.002), (0.016, 0.003), (0.008, 0.003)], 10, ey, (x, 0.004, sag(x) - 0.075), axis='Y', cap=False) for x in (-1.57, 1.57)])


@item(0.8)
def banner_torn(it):   # the eyelets of its right half have torn out, it hangs down
    r = M('bn_rope', '#cfc7b2', 0.9)
    front = hung('banner_smriti', 3.2, 0.8, 34, 9, [(-1.6, 0.4), (-0.98, 0.4), (-0.45, 0.4), (-1.6, -0.4)], frames=90)
    for v in front.data.vertices:
        v.co.z -= 0.45
    back = back_of(front, 34, 9, flex_back())
    it.add(front, back, tube([(-1.88, 0, 0.0), (-1.6, 0, -0.035), (-0.98, 0, -0.045), (-0.45, 0, -0.05), (-0.25, -0.02, -0.12), (-0.21, -0.02, -0.33)], 0.005, r, 5))


@item(1.0)
def standee(it):
    s = M('sd_alu', '#aeb2b5', 0.35, 0.85, dirt=0.3)
    it.add(box((0.72, 0.16, 0.07), (0, 0.02, 0.035), s, 0.01), tube([(0, 0.06, 0.05), (0, 0.06, 1.72)], 0.008, s, 5), box((0.66, 0.02, 0.025), (0, 0.045, 1.72), s))
    it.add(label('poster_smriti', 0.64, 1.62, (0, 0.03, 0.89), sub=(0, 0, 1, 1), ny=4, fn=lambda x, z: (0, 0.02 * math.cos(z * 1.9), 0)))
    b = label('swatch', 0.64, 1.62, (0, 0.034, 0.89), ny=4, fn=lambda x, z: (0, 0.02 * math.cos(z * 1.9), 0))
    b.data.flip_normals()
    it.add(b)


# ------------------------------------------------------------------------------------------------ papers
def paper_sheet(key, x, y, a, seed, z=0.004, w=0.21, h=0.297):
    R = random.Random(seed)
    c, k = R.random() * 6.28, 0.35 + R.random() * 0.9
    return label(key, w, h, (x, y, z), (-pi / 2, 0, a), nx=3, ny=3, fn=lambda px, pz: (0, -0.055 * k * max(0.0, (px * math.cos(c) + pz * math.sin(c)) * 6) ** 2 - 0.004 * abs(n3(px, pz, seed, 14)), 0))


@item(1.0)
def papers_a(it):
    R = random.Random(21)
    for k in range(11):
        it.add(paper_sheet(('sheet_a', 'sheet_b', 'sheet_c')[k % 3], R.gauss(0, 0.62), R.gauss(0, 0.5), R.random() * 6.28, k, 0.004 + k * 0.0012))


@item(1.0)
def papers_b(it):
    R = random.Random(35)
    for k in range(6):
        it.add(paper_sheet(('sheet_b', 'sheet_c', 'poster_missing', 'sheet_a')[k % 4], R.gauss(0, 0.42), R.gauss(0, 0.42), R.random() * 6.28, 40 + k, 0.004 + k * 0.0012))
    it.add(paper_sheet('notebook', 0.3, -0.2, 0.6, 3, 0.014, 0.17, 0.24))


@item(1.0)
def newspaper(it):
    it.add(paper_sheet('news', 0, 0, 0.3, 61, 0.006, 0.3, 0.4), paper_sheet('news', 0.16, 0.22, -0.5, 62, 0.004, 0.3, 0.4))


@item(1.5)
def books(it):
    cs = ['#7a2422', '#254a78', '#2d5e3a', '#a88428', '#3a3a42']
    pg = M('bk_pages', '#ddd2b4', 0.9, stain=0.3)
    P = []
    z = 0.0
    R = random.Random(5)
    for k in range(5):
        h = 0.022 + R.random() * 0.025
        m = M(f'bk_{k}', cs[k], 0.6, wear=0.4, wear_col='#cdbf9c', wear_metal=0)
        b = [box((0.18, 0.245, 0.004), (0, 0, 0.002), m), box((0.18, 0.245, 0.004), (0, 0, h - 0.002), m), box((0.005, 0.245, h), (-0.089, 0, h / 2), m), box((0.17, 0.232, h - 0.007), (0.003, 0, h / 2), pg)]
        P.append(move(lib.join(b, 'bk'), (R.uniform(-0.02, 0.02), R.uniform(-0.02, 0.02), z), (0, 0, R.uniform(-0.35, 0.35))))
        z += h
    it.add(*P)


# ------------------------------------------------------------------------------------------------ police, medical
@item(0.75)
def police_barrier(it):
    y = M('pb_yellow', '#e9b800', 0.5, stripes=((0, 2), 0.32, 0.5, '#16181b'), wear=0.5, dirt=0.5)
    s = M('pb_steel', '#caa21a', 0.5, 0.2, wear=0.6, dirt=0.5)
    P = [box((2.0, 0.03, 0.2), (0, 0, 0.38), y, 0.004)]
    for x in (-0.9, 0.9):
        for sy in (-1, 1):
            P.append(tube([(x, sy * 0.3, 0.02), (x, 0, 1.08)], 0.018, s, 6))
        P.append(tube([(x, -0.17, 0.47), (x, 0.17, 0.47)], 0.012, s, 5))
        P.append(tube([(x, -0.31, 0.02), (x, -0.27, 0.02)], 0.024, s, 6))
    P.append(tube([(-0.95, 0, 1.08), (0.95, 0, 1.08)], 0.02, s, 6))
    P.append(box((1.9, 0.02, 0.44), (0, 0, 0.82), s, 0.004))
    it.add(*P)
    it.add(label('police', 1.86, 0.42, (0, -0.0115, 0.82)), label('police', 1.86, 0.42, (0, 0.0115, 0.82), (0, 0, pi)))


@item(1.2)
def cone(it):
    o = M('cn_orange', '#e8480c', 0.6, stain=0.3, dirt=0.5)
    w = M('cn_white', '#e8e8e2', 0.45, dirt=0.4)
    it.add(box((0.36, 0.36, 0.03), (0, 0, 0.015), o, 0.01), lathe([(0.135, 0.03), (0.105, 0.2)], 14, o, cap=False), lathe([(0.105, 0.2), (0.079, 0.35)], 14, w, cap=False),
           lathe([(0.079, 0.35), (0.053, 0.5)], 14, o, cap=False), lathe([(0.053, 0.5), (0.036, 0.6)], 14, w, cap=False), lathe([(0.036, 0.6), (0.022, 0.68), (0.0, 0.68)], 14, o, cap=False))


def capsule(a, b, ra, rb, segs=10):
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    prof = [(ra * math.sin(t), -ra * math.cos(t)) for t in (0.3, 0.8, 1.2)] + [(ra, 0.0), (rb, L)] + [(rb * math.cos(t), L + rb * math.sin(t)) for t in (0.4, 0.8, 1.25)]
    ob = lathe([(0.0, -ra)] + prof + [(0.0, L + rb)], segs, None, cap=False)
    ob.data.transform(Matrix.Translation(a) @ Vector((0, 0, 1)).rotation_difference((b - a).normalized()).to_matrix().to_4x4())
    return ob


def ball(c, r, segs=14):
    ob = lathe([(math.sin(k * pi / 10), -math.cos(k * pi / 10)) for k in range(11)], segs, None, cap=False)
    ob.data.transform(Matrix.Translation(Vector(c)) @ Matrix.Diagonal((*r, 1.0)))
    return ob


def lying(arm=0.0, knee=0.0):
    """A person of 1.72 m on the back, head at +y, face up; arm: one hand on the belly, knee: one knee drawn up a little."""
    P = [ball((0.01, 0.755, 0.105), (0.080, 0.115, 0.100)), capsule((0.01, 0.80, 0.19), (0.01, 0.745, 0.205), 0.012, 0.016), capsule((0, 0.68, 0.085), (0, 0.58, 0.09), 0.052, 0.058),
         ball((0, 0.38, 0.115), (0.172, 0.27, 0.118)), ball((0, 0.05, 0.10), (0.165, 0.22, 0.100)), capsule((-0.165, 0.52, 0.085), (0.165, 0.52, 0.085), 0.060, 0.060)]
    for sx in (-1, 1):
        up = sx > 0 and arm
        el, ha = ((sx * 0.285, 0.24, 0.075), (0.05, 0.13, 0.225)) if up else ((sx * 0.265, 0.24, 0.05), (sx * 0.245, -0.03, 0.045))
        P += [capsule((sx * 0.20, 0.51, 0.075), el, 0.047, 0.038), capsule(el, ha, 0.038, 0.028), ball(ha, (0.042, 0.075, 0.030) if not up else (0.075, 0.042, 0.026), 8)]
        k = (sx * 0.115, -0.40, 0.085 + (knee if sx < 0 else 0.0))
        an = (sx * 0.12, -0.79 + (0.5 * knee if sx < 0 else 0.0), 0.05)
        P += [capsule((sx * 0.085, -0.02, 0.095), k, 0.082, 0.056), capsule(k, an, 0.056, 0.038), capsule(an, (sx * 0.155, an[1] - 0.045, 0.215), 0.042, 0.032)]
    return P


def draped(mat, W, L, seed, foot=0.0, tris=2200, mass=0.25, bend=0.6, turn=0.0, extra=(), side=0.0, **pose):
    """Cloth dropped over a person lying on the ground (cloth simulation), thinned out to `tris`."""
    sc = bpy.context.scene
    step = 0.026
    nx, ny = round(W / step), round(L / step)
    c, sn = math.cos(turn), math.sin(turn)

    def flat(u, v):
        x, y = (u - 0.5) * W, (v - 0.5) * L
        z = 0.30 + 0.035 * n3(x, y, seed, 2.6) + 0.02 * n3(x, y, seed + 5, 6.0)
        return (x * c - y * sn + side, x * sn + y * c + foot, z)
    ob = sheet(nx, ny, flat, mat, smooth=180)
    solid = [box((6, 6, 0.4), (0, 0, -0.2), None)] + lying(**pose) + [e() for e in extra]
    for q in solid:
        md = q.modifiers.new('c', 'COLLISION')
        q.collision.thickness_outer = 0.006
        q.collision.cloth_friction = 12.0
        q.collision.damping = 0.6
    md = ob.modifiers.new('cl', 'CLOTH')
    st = md.settings
    st.quality, st.mass, st.air_damping = 10, mass, 1.0
    st.tension_stiffness = st.compression_stiffness = 25.0
    st.shear_stiffness, st.bending_stiffness = 8.0, bend
    md.collision_settings.collision_quality = 4
    md.collision_settings.distance_min = 0.006
    md.collision_settings.use_self_collision = True
    md.collision_settings.self_distance_min = 0.006
    n = 70
    md.point_cache.frame_start, md.point_cache.frame_end = 1, n
    f0 = sc.frame_current
    for f in range(1, n + 1):
        sc.frame_set(f)
        bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    ob.modifiers.clear()
    ob.data = me
    for q in solid:
        bpy.data.objects.remove(q, do_unlink=True)
    sc.frame_set(f0)
    d = ob.modifiers.new('d', 'DECIMATE')
    d.ratio = tris / (nx * ny * 2)
    lib.apply_mods(ob)
    lo = min(v.co.z for v in ob.data.vertices)
    for v in ob.data.vertices:
        x, y, z = v.co
        # what lies flat: clear of the floor's grout and decals, and never quite smooth
        v.co.z = z - lo + 0.030 + 0.016 * max(0.0, 0.35 + n3(x, y, seed + 2, 6.5)) * max(0.0, 1 - (z - lo) / 0.05)
    lib.smooth(ob, 180)
    return ob


def feet(it, cloth, knee=0.0):
    """what sticks out at the end of the cloth: trouser legs and worn shoes, toes up"""
    t, up, so = M('bs_denim', '#27324a', 0.9, dirt=0.5, weave=0.3), M('bs_shoe', '#26262b', 0.6, dirt=0.55), M('bs_sole', '#b9b5a8', 0.75, dirt=0.7)
    for sx in (-1, 1):
        y = -0.79 + (0.5 * knee if sx < 0 else 0.0)
        it.add(tube([(sx * 0.118, y + 0.16, 0.052 + (knee * 0.35 if sx < 0 else 0)), (sx * 0.119, y + 0.10, 0.052 + (knee * 0.2 if sx < 0 else 0)), (sx * 0.121, y + 0.01, 0.054)], 0.046, t, 10))
        foot = Matrix.Translation((sx * 0.135, y - 0.045, 0.048)) @ Matrix.Rotation(sx * 0.32, 4, 'Y') @ Matrix.Rotation(math.radians(104), 4, 'X') @ Matrix.Rotation(pi, 4, 'Z')
        secs = []
        for k, w, h in ((-0.148, 0.030, 0.028), (-0.13, 0.068, 0.046), (-0.09, 0.092, 0.056), (-0.04, 0.094, 0.068), (0.01, 0.080, 0.094), (0.06, 0.074, 0.112), (0.115, 0.070, 0.108), (0.14, 0.040, 0.085)):
            secs.append([foot @ Vector((w / 2 * (abs(math.cos(a)) ** 0.75) * (1 if math.cos(a) >= 0 else -1), k - 0.075, 0.02 + max(0.0, math.sin(a)) ** 0.8 * h - 0.10)) for a in [q * pi / 9 for q in range(10)]])
        it.add(lib.loft('u', secs, up, closed=False, smooth_angle=70))
        sole = lib.prism('so', [(0.049 * math.sin(a) * (1 - 0.10 * math.cos(a)), 0.15 * math.cos(a)) for a in [q * pi / 8 for q in range(16)]], 'Z', 0, 0.026, so, 0.005)
        sole.data.transform(foot @ Matrix.Translation((0, -0.075, -0.10)))
        it.add(sole)


@item(1.3)
def body_sheet(it):
    f = M('bs_sheet', '#d9d6cc', 0.92, var=0.05, dirt=0.35, stain=1.0, stain_col='#3a0704', weave=0.2, bevel=0.0)
    it.add(draped(f, 1.30, 1.72, 3.0, foot=0.17, turn=0.04, arm=1.0, knee=0.05))
    feet(it, f, 0.05)


@item(1.2)
def body_blanket(it):
    f = M('bb_wool', '#6d2430', 0.95, color2='#5a2a3c', var=0.10, scale=4, dirt=0.5, stripes=(1, 0.42, 0.16, '#c0a874'), weave=0.4, bevel=0.0)
    it.add(draped(f, 1.45, 2.02, 8.0, foot=-0.02, mass=0.5, bend=3.0, turn=-0.05, knee=0.14))


@item(1.25)
def body_bag(it):      # (once a zipped bag) a green theatre sheet over someone; the shoes and one arm have come out from under it
    f = M('bg_drape', '#6f9187', 0.93, var=0.06, dirt=0.45, stain=0.75, stain_col='#3a0a06', weave=0.25, bevel=0.0)
    sk, sl = M('bg_skin', '#7b563f', 0.62, var=0.05, dirt=0.3, bevel=0.0), M('bg_sleeve', '#c9c2ae', 0.92, dirt=0.4, weave=0.3, bevel=0.0)
    S, E, H = (-0.20, 0.50, 0.075), (-0.43, 0.34, 0.048), (-0.655, 0.215, 0.036)
    it.add(draped(f, 1.16, 1.70, 21.0, foot=0.17, tris=1600, turn=-0.05, side=0.05, knee=0.10, extra=[lambda: capsule(S, E, 0.047, 0.040), lambda: capsule(E, H, 0.038, 0.028)]))
    feet(it, f, 0.10)
    e, h = Vector(E), Vector(H)
    d = (h - e).normalized()
    n = Vector((d.y, -d.x, 0))
    it.add(tube([e - d * 0.06, e + d * 0.05, e + d * 0.075], 0.044, sl, 9), tube([e + d * 0.03, e + d * 0.12, h - d * 0.005], 0.029, sk, 9))
    palm = lib.loft('palm', [[h + d * a + n * (w * math.cos(q * pi / 5)) + Vector((0, 0, -0.012 + t * math.sin(q * pi / 5))) for q in range(10)] for a, w, t in ((-0.015, 0.026, 0.022), (0.02, 0.033, 0.018), (0.06, 0.040, 0.015), (0.088, 0.036, 0.011))], sk, cap0=True, cap1=True, smooth_angle=70)
    it.add(palm)
    for k, (o, l) in enumerate(((-0.029, 0.058), (-0.010, 0.070), (0.010, 0.066), (0.028, 0.050))):
        a = h + d * 0.078 + n * o + Vector((0, 0, -0.012))
        it.add(tube([a, a + d * l * 0.55 + n * o * 0.25 + Vector((0, 0, 0.012)), a + d * l + n * o * 0.4 + Vector((0, 0, 0.0))], 0.0085, sk, 6))
    a = h + d * 0.025 - n * 0.030 + Vector((0, 0, -0.008))
    it.add(tube([a, a + d * 0.030 - n * 0.026, a + d * 0.062 - n * 0.030 - Vector((0, 0, 0.004))], 0.0095, sk, 6))


@item(0.8)
def stretcher(it):
    c = M('sr_canvas', '#c2601c', 0.85, stain=0.7, stain_col='#4a0d08', dirt=0.4, weave=0.35)
    s = M('sr_alu', '#a8acb0', 0.35, 0.9, dirt=0.4)
    P = [sheet(4, 12, lambda u, v: ((u - 0.5) * 0.5, (v - 0.5) * 1.85, 0.14 - 0.035 * math.sin(u * pi)), c, 0.006)]
    for sx in (-1, 1):
        P.append(tube([(sx * 0.25, -1.1, 0.145), (sx * 0.25, 1.1, 0.145)], 0.017, s, 7))
        for y in (-0.6, 0.6):
            P.append(tube([(sx * 0.25, y - 0.09, 0.14), (sx * 0.25, y - 0.07, 0.01), (sx * 0.25, y + 0.07, 0.01), (sx * 0.25, y + 0.09, 0.14)], 0.009, s, 5))
    it.add(*P)


@item(0.8)
def cot(it):
    s = M('ct_green', '#3c5a44', 0.5, 0.3, wear=0.5, dirt=0.4)
    c = M('ct_canvas', '#77805f', 0.9, dirt=0.45, stain=0.45, weave=0.35)
    p = M('ct_pillow', '#d5d1c5', 0.9, stain=0.4, stain_col='#4b140d')
    P = [sheet(4, 12, lambda u, v: ((u - 0.5) * 0.72, (v - 0.5) * 1.9, 0.42 - 0.04 * math.sin(u * pi) * (0.6 + 0.4 * math.sin(v * pi))), c, 0.01)]
    for sx in (-1, 1):
        P.append(tube([(sx * 0.36, -0.96, 0.42), (sx * 0.36, 0.96, 0.42)], 0.016, s, 6))
    for y in (-0.7, 0.0, 0.7):
        P.append(tube([(-0.34, y - 0.12, 0.0), (0.36, y + 0.0, 0.41)], 0.012, s, 5))
        P.append(tube([(0.34, y - 0.12, 0.0), (-0.36, y + 0.0, 0.41)], 0.012, s, 5))
    pl = box((0.46, 0.3, 0.10), (0, 0.74, 0.46), p, 0.045, (0.05, 0, 0.08), 3)
    it.add(*P, pl)


@item(0.8)
def iv_stand(it):
    s = M('iv_steel', '#c5c9cc', 0.25, 0.95, dirt=0.2)
    b = M('iv_bag', '#cfe0dc', 0.25, var=0.05, dirt=0.1)
    r = M('iv_red', '#7a0f0c', 0.3)
    P = [tube([(0, 0, 0.08), (0, 0, 1.85)], 0.011, s, 6), tube([(-0.12, 0, 1.79), (-0.12, 0, 1.85), (0.12, 0, 1.85), (0.12, 0, 1.79)], 0.006, s, 5)]
    for k in range(5):
        a = k * 2 * pi / 5
        P.append(tube([(0, 0, 0.1), (0.27 * math.cos(a), 0.27 * math.sin(a), 0.045)], 0.012, s, 5))
        P.append(cyl(0.022, 0.018, (0.27 * math.cos(a), 0.27 * math.sin(a), 0.022), M('iv_wheel', '#1a1a1c', 0.6), 'X', 8))
    P.append(box((0.10, 0.028, 0.2), (-0.12, 0, 1.68), b, 0.012))
    P.append(box((0.10, 0.028, 0.17), (0.12, 0, 1.69), r, 0.012))
    P.append(tube([(-0.12, 0, 1.58), (-0.1, -0.03, 1.2), (-0.02, -0.06, 0.7), (0.1, -0.1, 0.35), (0.25, -0.2, 0.02)], 0.0035, b, 4))
    it.add(*P)


@item(0.2)
def tent(it):          # triage tent 3.6 x 3.6 m, open front (-Y), walls on three sides
    s = M('tn_pole', '#c9cdcf', 0.35, 0.85, dirt=0.3)
    c = M('tn_cloth', '#dfe0d6', 0.85, var=0.06, dirt=0.4, stain=0.4, stain_col='#8b7a5a', weave=0.25, bevel=0.0)
    W, H = 1.8, 2.1
    P = []
    for x in (-W, W):
        for y in (-W, W):
            P.append(tube([(x, y, 0), (x, y, H)], 0.022, s, 6))
    P.append(tube([(0, -W, H + 0.62), (0, W, H + 0.62)], 0.018, s, 6))
    for y in (-W, W):
        P.append(tube([(-W, y, H), (0, y, H + 0.62), (W, y, H)], 0.018, s, 6))
    P.append(sheet(12, 8, lambda u, v: ((lambda x, y: (x, y, H + 0.03 + 0.62 * (1 - abs(x) / (W + 0.1)) - 0.05 * math.sin(v * pi) * math.sin(min(1, abs(x) / W) * pi) + 0.01 * n3(x, y, 0, 4)))((u - 0.5) * 2 * (W + 0.1), (v - 0.5) * 2 * (W + 0.1))), c, 0.006, 50))

    def wall(x0, y0, x1, y1, seed, rip=False):
        L = math.hypot(x1 - x0, y1 - y0)
        nx, ny = -(y1 - y0) / L, (x1 - x0) / L
        def fn(u, v):
            d = 0.05 * math.sin(u * 26) * (1 - v) + 0.07 * n3(u * 3, v * 2, seed, 1.0) * (1 - v)
            lift = 0.5 * max(0.0, u - 0.6) * (1 - v) if rip else 0
            return (x0 + (x1 - x0) * u + nx * (d + lift), y0 + (y1 - y0) * u + ny * (d + lift), 0.02 + lift * 0.8 + v * (H - 0.02))
        return sheet(18, 5, fn, c, 0.005, 70)
    P += [wall(-W, W, W, W, 1.0), wall(-W, -W, -W, W, 2.0), wall(W, W, W, -W, 3.0, True)]
    P.append(sheet(16, 1, lambda u, v: ((u - 0.5) * 2 * (W + 0.1), -W - 0.1 + 0.01 * math.sin(u * 60), H - 0.22 * (1 - v) + 0.02 * abs(math.sin(u * 25)) * (1 - v)), c, 0.004))
    it.add(*P)
    it.add(label('triage', 1.5, 0.34, (0, -W - 0.13, H + 0.12)))


@item(0.8)
def speaker(it):       # 15 inch PA box: horn over the woofer behind a steel grille, corner caps, handles, sockets at the back
    b = M('sp_black', '#1b1c1f', 0.66, var=0.05, wear=0.45, wear_col='#8a7a62', wear_metal=0, dirt=0.4, dust=0.35, bump=0.35, bump_scale=240)
    g = M('sp_grille', '#2d3034', 0.5, 0.5, stripes=(0, 0.012, 0.42, '#0c0d0e'), dirt=0.45)
    c, k = M('sp_cone', '#0b0b0c', 0.8), M('sp_h', '#4a4d52', 0.4, 0.7, wear=0.3)
    out = [(-0.23, -0.20), (0.23, -0.20), (0.17, 0.20), (-0.17, 0.20)]
    it.add(lib.prism('cab', out, 'Z', 0.012, 0.78, b, 0.012))
    it.add(sheet(10, 14, lambda u, w: ((u - 0.5) * 0.425, -0.206 - 0.016 * (1 - abs(2 * u - 1) ** 4) * (1 - abs(2 * w - 1) ** 6), 0.035 + w * 0.725), g, 0.0))
    it.add(*[box(s, l, k, 0.002) for s, l in (((0.44, 0.014, 0.014), (0, -0.206, 0.032)), ((0.44, 0.014, 0.014), (0, -0.206, 0.763)), ((0.014, 0.014, 0.73), (-0.213, -0.206, 0.397)), ((0.014, 0.014, 0.73), (0.213, -0.206, 0.397)))])
    it.add(lathe([(0.165, 0.0), (0.158, -0.006), (0.150, -0.003), (0.146, 0.0)], 24, k, (0, -0.2235, 0.27), axis='Y', cap=False), box((0.30, 0.004, 0.006), (0, -0.2235, 0.585), c), box((0.075, 0.004, 0.022), (0.14, -0.2235, 0.07), k, 0.001))
    for sx in (-1, 1):
        for y, w in ((-0.186, 0.216), (0.186, 0.160)):
            for z in (0.022, 0.768):
                it.add(box((0.042, 0.042, 0.036), (sx * w, y, z), c, 0.010))
        it.add(move(tube([(0, -0.07, 0.0), (0.030, -0.055, 0.0), (0.030, 0.055, 0.0), (0, 0.07, 0.0)], 0.009, k, 6, fil=0.012), (sx * 0.199, 0, 0.56), (0, 0, 0.149 if sx > 0 else pi - 0.149)))
        it.add(cyl(0.022, 0.014, (sx * 0.15, 0, 0.006), c, segs=10))
    it.add(box((0.20, 0.008, 0.26), (0, 0.203, 0.44), k, 0.003), *[cyl(0.017, 0.012, (-0.045 + 0.09 * (q % 2), 0.210, 0.52 - 0.07 * (q // 2)), c, axis='Y', segs=12) for q in range(4)], box((0.045, 0.010, 0.030), (0, 0.209, 0.36), c, 0.003),
           move(label('rating', 0.075, 0.05), (0, 0.2085, 0.65), (0, 0, pi)))


@item(0.7)
def bunting(it):       # 5 m of festival flags, origin at the middle of the rope line (y = 0)
    cs = ['#d8341c', '#f0b21a', '#1f8a4c', '#2360a8', '#e8e4d6', '#c2308a']
    r = M('bu_rope', '#d8d0bc', 0.9)
    P = [tube([(-2.5 + k * 0.5, 0, -0.32 * (1 - ((k - 5) / 5) ** 2)) for k in range(11)], 0.005, r, 3)]
    for k in range(18):
        x = -2.37 + k * 0.279
        z = -0.32 * (1 - (x / 2.5) ** 2)
        m = M(f'bu_{k % 6}', cs[k % 6], 0.8, var=0.08, bevel=0.0)
        s = math.sin(k * 2.1) * 0.05
        o = lib.new_obj('f', [(x - 0.1, 0, z), (x + 0.1, 0, z), (x + 0.02, s, z - 0.24), (x - 0.1, 0.004, z), (x + 0.1, 0.004, z), (x + 0.02, s + 0.004, z - 0.24)], [(0, 1, 2), (5, 4, 3)], m)
        P.append(o)
    it.add(*P)


@item(0.8)
def tape(it):          # 4 m of police tape, sagging, twisted; ends at x = ±2, origin at the ends' height
    for k in range(2):
        fn = lambda x, z: (0, 0.03 * math.sin(x * 3.1 + 0.6) + z * 0.5 * math.sin(x * 2.2), -0.16 * (1 - (x / 2) ** 2))
        o = label('tape', 4.0, 0.075, (0, 0.002 * k, 0), nx=20, fn=fn)
        if k:
            o.data.flip_normals()
        it.add(o)


@item(0.7)
def pallet(it):
    w = M('pl_wood', '#a07c50', 0.9, color2='#7a6244', var=0.14, scale=5, dirt=0.5, stain=0.3, bevel=0.003)
    P = [box((1.1, 0.1, 0.022), (0, -0.45 + k * 0.15, 0.125), w, 0.003) for k in range(7)] + [box((0.09, 1.0, 0.09), (x, 0, 0.065), w, 0.003) for x in (-0.5, 0, 0.5)] + [box((1.1, 0.1, 0.02), (0, y, 0.01), w) for y in (-0.45, 0, 0.45)]
    it.add(*P)


@item(0.5)
def bamboo(it):
    # one metre; the dresser scales it to the pole's height
    it.add(cyl(0.0105, 1.0, (0, 0, 0.5), M('bamboo', '#b08a4e', 0.75, color2='#7d6234', var=0.2, scale=9, dirt=0.4), segs=7))


@item(0.6)
def planks(it):
    w = M('pl_wood', '#a07c50', 0.9)
    R = random.Random(3)
    it.add(*[move(box((1.4 + R.random() * 0.8, 0.14, 0.025), (0, 0, 0), w, 0.003), (R.uniform(-0.2, 0.2), R.uniform(-0.3, 0.3), 0.013 + k * 0.024), (0, 0, R.uniform(-0.6, 0.6))) for k in range(5)])


@item(1.6)
def bottle(it):        # 1 l water bottle, on its side
    b, c = M('bo_pet', '#b3d2de', 0.10, var=0.04, dirt=0.12, bevel=0.0), M('bo_cap', '#1c5fae', 0.4)
    prof = [(0.0, 0.006), (0.020, 0.0), (0.033, 0.003), (0.0375, 0.016), (0.0375, 0.030)]
    for k in range(2):
        z = 0.040 + k * 0.026
        prof += [(0.0350, z + 0.003), (0.0350, z + 0.006), (0.0375, z + 0.010)]
    prof += [(0.0370, 0.098), (0.0370, 0.152), (0.0350, 0.166), (0.0378, 0.174), (0.0345, 0.196), (0.022, 0.226), (0.0150, 0.238), (0.0145, 0.252)]
    o = lib.join([lathe(prof, 12, b, cap=False), cyl(0.0160, 0.018, (0, 0, 0.260), c, segs=10)], 'b')
    w = label_wrap('neeru', 0.0388, 0.052, 12, (0, 0, 0.125))
    w.data.transform(Matrix.Rotation(pi / 12, 4, 'Z'))
    R = Matrix.Translation((0, 0.13, 0.0378)) @ Matrix.Rotation(pi / 2, 4, 'X') @ Matrix.Rotation(0.5, 4, 'Z')
    for q in (o, w):
        q.data.transform(q.matrix_world)
        q.matrix_world = Matrix()
        q.data.transform(R)
    it.add(o, w)


@item(1.0)
def lathi(it):
    it.add(tube([(-0.75, 0, 0.018), (0.75, 0.04, 0.018)], 0.016, M('la_cane', '#b98a4a', 0.55, var=0.12), 8))


# ------------------------------------------------------------------------------------------------ Poly Haven scans
@item(0.9)
def cardbox(it):
    it.add(ph('cardboard_box_01', 260, size=(0.52, 0.44, 0.38)))


@item(0.9)
def trashbag(it):
    it.add(ph('trashbag', 420, height=0.62))


@item(0.75)
def jersey(it):
    it.add(ph('concrete_road_barrier', 260, size=(1.9, 0.52, 0.86)))


@item(0.7)
def jersey_plain(it):
    it.add(ph('concrete_road_barrier_02', 240, size=(1.9, 0.5, 0.88)))


@item(1.0)
def tyre(it):          # worn car tyre lying on its side, hollow, with grooves and shoulder blocks
    k = M('ty_rubber', '#1d1d1e', 0.9, var=0.06, dirt=0.6, dirt_col='#5c5143', dust=0.6, bevel=0.002)
    R, r, hw = 0.315, 0.195, 0.092
    out = [(r, -0.066), (r + 0.012, -0.074), (r + 0.045, -0.088), (r + 0.075, -hw), (R - 0.020, -0.086), (R - 0.004, -0.070)]
    tread = []
    for z in (-0.045, 0.0, 0.045):
        tread += [(R, z - 0.018), (R - 0.008, z - 0.014), (R - 0.008, z - 0.008), (R, z - 0.004)]
    half = [(a, -b) for a, b in reversed(out)]
    ins = [(r + 0.006, 0.050), (r + 0.050, 0.074), (R - 0.030, 0.070), (R - 0.018, 0.0), (R - 0.030, -0.070), (r + 0.050, -0.074), (r + 0.006, -0.050), (r, -0.066)]
    o = lathe(out + tread + half + ins, 24, k, (0, 0, hw), cap=False)
    it.add(o)


@item(0.8)
def barrel_red(it):
    it.add(ph('Barrel_01', 640, height=0.88))


@item(0.8)
def barrel_blue(it):
    it.add(ph('barrel_03', 640, height=0.88))


@item(1.1)
def lpg(it):           # 14.2 kg household cylinder: foot ring, two welded halves, valve inside the cut-out collar
    r = M('lp_red', '#a3211c', 0.5, var=0.10, scale=5, wear=0.35, wear_col='#6b625c', wear_metal=0.4, dirt=0.55, stain=0.3)
    b, k = M('lp_brass', '#a07c36', 0.35, 0.85, dirt=0.3), M('lp_black', '#1c1c1e', 0.6)
    R, S = 0.160, 22
    it.add(lathe([(0.128, 0.0), (0.134, 0.0), (0.134, 0.052), (0.118, 0.060)], S, r, cap=False), lathe([(0.0, 0.030), (0.070, 0.036), (0.120, 0.056), (0.143, 0.080), (0.155, 0.108), (R, 0.145), (R, 0.268), (R + 0.004, 0.271), (R + 0.004, 0.281), (R, 0.284), (R, 0.398), (0.155, 0.432), (0.143, 0.461), (0.120, 0.485), (0.075, 0.505), (0.0, 0.512)], S, r, cap=False))
    ring = lambda a, z, q: (math.cos(a) * q, math.sin(a) * q, z)
    for j in range(3):   # collar: three curved plates under a rolled rim
        a0 = j * 2 * pi / 3 + 0.35
        it.add(sheet(6, 1, lambda u, v, a0=a0: ring(a0 + u * 1.32, 0.478 + v * 0.150, 0.104), r, 0.004))
    it.add(tube([ring(q * 2 * pi / 18, 0.628, 0.104) for q in range(18)], 0.0075, r, 5, closed=True))
    it.add(cyl(0.017, 0.062, (0, 0, 0.535), b, segs=10), cyl(0.012, 0.05, (0.024, 0, 0.545), b, 'X', 8), cyl(0.021, 0.026, (0, 0, 0.576), k, segs=10))


@item(2.2)
def wheelchair(it):    # folding hospital chair: chromed tube, rexine seat and back, spoked wheels with push rims, castors, foot plates
    c, r = M('wc_chrome', '#c3c7ca', 0.22, 0.6, var=0.05, wear=0.1, dirt=0.4), M('wc_rexine', '#1f4f5c', 0.5, var=0.08, dirt=0.4, stain=0.25, bevel=0.0)
    k, t = M('wc_black', '#17181a', 0.55, dirt=0.3), M('wc_tyre', '#2a2a2b', 0.85, dirt=0.45, dust=0.3)
    g = M('wc_grey', '#8a8d8f', 0.45, 0.2, dirt=0.4)
    X, AY = 0.232, 0.20
    circ = lambda x, y, z, q, n: [(x, y + math.cos(a) * q, z + math.sin(a) * q) for a in [2 * pi * i / n for i in range(n)]]
    for s in (-1, 1):
        x, w = s * X, s * 0.283
        # side frame: back post into the push handle, arm rest hoop, seat and lower rails
        it.add(tube([(x, AY, 0.115), (x, AY, 0.905), (x, AY + 0.125, 0.925)], 0.011, c, 7, fil=0.04), tube([(x, AY + 0.03, 0.910), (x, AY + 0.135, 0.927)], 0.0165, k, 8))
        it.add(tube([(x, AY, 0.700), (x, -0.235, 0.700), (x, -0.235, 0.115)], 0.011, c, 7, fil=0.05), tube([(x, AY, 0.125), (x, -0.235, 0.125)], 0.010, c, 6), tube([(x, AY, 0.478), (x, -0.245, 0.478)], 0.012, c, 6))
        it.add(box((0.050, 0.30, 0.028), (x, 0.0, 0.722), k, 0.008), box((0.005, 0.395, 0.185), (x - s * 0.004, -0.02, 0.590), r))
        # drive wheel
        it.add(tube(circ(w, AY, 0.30, 0.284, 26), 0.0155, t, 5, closed=True), tube(circ(w, AY, 0.30, 0.266, 20), 0.0065, c, 3, closed=True), tube(circ(w + s * 0.036, AY, 0.30, 0.247, 22), 0.0075, c, 4, closed=True))
        it.add(cyl(0.021, 0.056, (w, AY, 0.30), c, 'X', 10), cyl(0.0095, 0.07, (w - s * 0.030, AY, 0.30), c, 'X', 6))
        for q in range(14):
            a = 2 * pi * q / 14 + 0.1
            b = a + (0.32 if q % 2 else -0.32)
            it.add(tube([(w + (0.018 if q % 4 < 2 else -0.018), AY + math.cos(b) * 0.018, 0.30 + math.sin(b) * 0.018), (w, AY + math.cos(a) * 0.263, 0.30 + math.sin(a) * 0.263)], 0.0017, c, 3))
        for q in range(6):
            a = 2 * pi * q / 6
            it.add(tube([(w, AY + math.cos(a) * 0.264, 0.30 + math.sin(a) * 0.264), (w + s * 0.036, AY + math.cos(a) * 0.247, 0.30 + math.sin(a) * 0.247)], 0.004, c, 3))
        # castor in its fork, turned a little
        o = lib.join([cyl(0.086, 0.028, (0, 0.028, 0.087), t, 'X', 16), cyl(0.052, 0.031, (0, 0.028, 0.087), g, 'X', 12), box((0.005, 0.030, 0.105), (0.021, 0.018, 0.125), c), box((0.005, 0.030, 0.105), (-0.021, 0.018, 0.125), c), box((0.047, 0.036, 0.006), (0, 0.010, 0.178), c), cyl(0.012, 0.070, (0, 0, 0.205), c, segs=8)], 'castor')
        it.add(move(o, (x + s * 0.026, -0.235, 0), (0, 0, s * 0.35 + 0.2)), box((0.045, 0.030, 0.040), (x + s * 0.014, -0.235, 0.215), c, 0.004))
        # leg rest, foot plate, brake
        it.add(tube([(x, -0.235, 0.440), (x, -0.300, 0.420), (x, -0.420, 0.110)], 0.0105, c, 6, fil=0.05), box((0.165, 0.135, 0.010), (x - s * 0.080, -0.470, 0.112), k, 0.004, (0.22, 0, 0)))
        it.add(tube([(x + s * 0.02, -0.085, 0.478), (x + s * 0.03, -0.130, 0.560)], 0.006, c, 5), cyl(0.009, 0.036, (x + s * 0.03, -0.138, 0.574), k, segs=6, rot=(0.5, 0, 0)))
    it.add(tube([(-X, 0.045, 0.125), (X, 0.045, 0.470)], 0.010, c, 6), tube([(X, 0.018, 0.125), (-X, 0.018, 0.470)], 0.010, c, 6), cyl(0.010, 0.05, (0, 0.03, 0.2975), k, 'Y', 8))
    it.add(sheet(6, 4, lambda u, v: ((u - 0.5) * 2 * X, -0.235 + v * 0.42, 0.494 - 0.030 * math.sin(pi * u)), r, 0.008), sheet(6, 3, lambda u, v: ((u - 0.5) * 2 * (X + 0.004), AY - 0.013 + 0.032 * math.sin(pi * u), 0.520 + v * 0.350), r, 0.008))
    it.add(sheet(4, 1, lambda u, v: ((u - 0.5) * 2 * (X - 0.01), -0.335 + 0.020 * math.sin(pi * u), 0.285 + v * 0.075), r, 0.005))


@item(0.9)
def wetfloor(it):      # folding caution board
    y = M('wf_yellow', '#e9c200', 0.45, var=0.05, dirt=0.45, wear=0.1, wear_col='#f3e08a', wear_metal=0)
    d = M('wf_hinge', '#22252a', 0.5)
    for s in (-1, 1):
        out = [(-0.150, 0.0), (-0.085, 0.0), (-0.070, 0.055), (0.070, 0.055), (0.085, 0.0), (0.150, 0.0), (0.128, 0.60), (0.100, 0.625), (-0.100, 0.625), (-0.128, 0.60)]
        p = [lib.prism('leaf', [(x, z) for x, z in out], 'Y', -0.007, 0.007, y, 0.004)]
        lb = label('wet_floor', 0.205, 0.356, (0, -0.0078, 0.335))
        slot = box((0.085, 0.0165, 0.026), (0, 0, 0.585), d, 0.006)
        for o in p + [lb, slot]:
            o.data.transform(o.matrix_world)
            o.matrix_world = Matrix()
            o.data.transform(Matrix.Rotation(0 if s < 0 else pi, 4, 'Z') @ Matrix.Translation((0, -0.155, 0)) @ Matrix.Rotation(-0.235, 4, 'X'))
            it.add(o)
    it.add(cyl(0.010, 0.20, (0, 0, 0.612), d, axis='X', segs=8))


@item(1.7)
def small_gen(it):     # 3 kVA petrol set in its tube frame: tank on top, engine with the recoil starter, alternator, socket panel
    f, y = M('sg_frame', '#1d1e20', 0.45, 0.2, wear=0.35, dirt=0.45), M('sg_yellow', '#d59a12', 0.38, var=0.06, wear=0.2, wear_col='#8b8371', wear_metal=0.3, dirt=0.45, dust=0.35)
    e, k = M('sg_alloy', '#94979a', 0.5, 0.5, var=0.10, dirt=0.7), M('sg_black', '#19191b', 0.6, dirt=0.3)
    h, w = M('sg_hot', '#7d6a58', 0.55, 0.6, var=0.15, dirt=0.5), M('sg_white', '#dcdcd4', 0.5)
    for x in (-0.325, 0.325):
        it.add(tube([(x, 0.0, 0.028), (x, 0.215, 0.028), (x, 0.215, 0.505), (x, -0.215, 0.505), (x, -0.215, 0.028), (x, 0.0, 0.028)], 0.0135, f, 7, fil=0.05))
        it.add(*[box((0.05, 0.06, 0.026), (x * 0.93, sy * 0.15, 0.013), k, 0.006) for sy in (-1, 1)])
    for yy, z in ((-0.150, 0.040), (0.150, 0.040), (-0.170, 0.505), (0.170, 0.505)):
        it.add(tube([(-0.325, yy, z), (0.325, yy, z)], 0.011, f, 6))
    # tank: pressed halves with a seam, cap, gauge, tap
    rr = lambda z, a, b: [Vector((px, py, z)) for px, py in lib.superellipse(a, b, 20, 5.0)]
    it.add(lib.loft('tank', [rr(0.372, 0.225, 0.115), rr(0.386, 0.262, 0.150), rr(0.428, 0.270, 0.156), rr(0.430, 0.278, 0.163), rr(0.436, 0.278, 0.163), rr(0.438, 0.270, 0.156), rr(0.486, 0.262, 0.150), rr(0.503, 0.225, 0.115)], y, cap0=True, cap1=True, smooth_angle=40))
    it.add(cyl(0.036, 0.024, (-0.09, 0, 0.514), k, segs=14), cyl(0.022, 0.008, (-0.09, 0, 0.530), k, segs=10), cyl(0.020, 0.006, (0.12, 0.0, 0.505), w, segs=12))
    it.add(box((0.17, 0.0015, 0.046), (0.03, -0.1575, 0.462), k, rot=(0.10, 0, 0)), box((0.13, 0.0015, 0.012), (0.03, -0.1590, 0.462), y, rot=(0.10, 0, 0)))
    # engine: crankcase, finned barrel leaning back, starter housing with its slots and pull grip, air filter, plug lead
    it.add(box((0.170, 0.210, 0.150), (-0.150, 0.0, 0.135), e, 0.012), box((0.215, 0.255, 0.018), (-0.145, 0, 0.062), f))
    for q in range(7):
        it.add(box((0.150, 0.165 - 0.004 * q, 0.007), (-0.150, 0.045, 0.222 + q * 0.018), e))
    it.add(box((0.115, 0.125, 0.125), (-0.150, 0.045, 0.285), e, 0.006))
    it.add(lathe([(0.112, 0.0), (0.112, 0.030), (0.098, 0.047), (0.045, 0.054), (0.0, 0.054)], 20, y, (-0.235, 0, 0.165), (0, -pi / 2, 0), cap=False), cyl(0.040, 0.010, (-0.2925, 0, 0.165), k, 'X', 14))
    for q in range(10):
        a = 2 * pi * q / 10
        it.add(box((0.003, 0.010, 0.038), (-0.2872, -math.sin(a) * 0.070, 0.165 + math.cos(a) * 0.070), k, rot=(a, 0, 0)))
    it.add(box((0.022, 0.060, 0.016), (-0.290, -0.060, 0.268), k, 0.005), tube([(-0.283, -0.060, 0.262), (-0.272, -0.060, 0.235)], 0.003, w, 4))
    it.add(box((0.125, 0.070, 0.105), (-0.150, -0.135, 0.265), k, 0.012), tube([(-0.150, 0.045, 0.350), (-0.110, -0.060, 0.352), (-0.080, -0.100, 0.215)], 0.004, k, 5, fil=0.03))
    # silencer with its shield at the back
    it.add(box((0.190, 0.080, 0.130), (-0.145, 0.178, 0.255), h, 0.018), *[box((0.150, 0.003, 0.007), (-0.145, 0.2195, 0.215 + q * 0.020), k) for q in range(5)], tube([(-0.050, 0.180, 0.225), (-0.020, 0.180, 0.225), (-0.010, 0.205, 0.222)], 0.011, h, 8))
    # alternator: ribbed shell between two end bells, slots in the outer one
    it.add(cyl(0.098, 0.150, (0.050, 0, 0.165), e, 'X', 20), cyl(0.108, 0.040, (-0.040, 0, 0.165), e, 'X', 20), lathe([(0.108, 0.0), (0.108, 0.045), (0.094, 0.070), (0.0, 0.074)], 20, e, (0.125, 0, 0.165), (0, pi / 2, 0), cap=False))
    for q in range(12):
        a = 2 * pi * q / 12
        it.add(box((0.003, 0.012, 0.030), (0.1985, -math.sin(a) * 0.066, 0.165 + math.cos(a) * 0.066), k, rot=(a, 0, 0)))
        if q % 2 == 0:
            it.add(box((0.148, 0.006, 0.010), (0.050, -math.sin(a) * 0.101, 0.165 + math.cos(a) * 0.101), e, rot=(a, 0, 0)))
    it.add(box((0.060, 0.170, 0.030), (0.100, 0, 0.060), f))
    # panel
    it.add(box((0.250, 0.060, 0.170), (0.115, -0.178, 0.262), k, 0.008), box((0.232, 0.002, 0.152), (0.115, -0.2092, 0.262), M('sg_panel', '#c9cbc8', 0.45, dirt=0.35)))
    for px, pz in ((0.060, 0.225), (0.130, 0.225)):
        it.add(cyl(0.026, 0.010, (px, -0.213, pz), k, 'Y', 14), *[cyl(0.0035, 0.003, (px + dx, -0.2192, pz + dz), w, 'Y', 6) for dx, dz in ((0, 0.011), (-0.010, -0.007), (0.010, -0.007))])
    it.add(cyl(0.025, 0.006, (0.060, -0.212, 0.298), k, 'Y', 14), cyl(0.021, 0.002, (0.060, -0.2155, 0.298), w, 'Y', 14), box((0.002, 0.001, 0.016), (0.056, -0.2170, 0.302), M('sg_red', '#b3211a', 0.4), rot=(0, 0.5, 0)))
    it.add(box((0.034, 0.012, 0.046), (0.130, -0.215, 0.298), k, 0.003), box((0.018, 0.010, 0.022), (0.130, -0.223, 0.303), M('sg_red', '#b3211a', 0.4), 0.003), cyl(0.010, 0.014, (0.198, -0.215, 0.235), M('sg_brass', '#a5823b', 0.35, 0.85), 'Y', 6), box((0.040, 0.0015, 0.030), (0.198, -0.2105, 0.300), y))


@item(1.0)
def handtruck(it):     # sack barrow: bent tube frame, toe plate, rubber wheels on an axle behind it
    r = M('ht_red', '#9d2a1d', 0.5, var=0.10, wear=0.45, wear_col='#5a4a40', wear_metal=0.4, dirt=0.5, stain=0.35)
    t, s, k = M('ht_tyre', '#232325', 0.85, dirt=0.5, dust=0.35), M('ht_plate', '#6f6a63', 0.5, 0.6, var=0.15, wear=0.3, dirt=0.5, stain=0.4), M('ht_grip', '#161718', 0.7)
    lean = 0.12                                              # it stands leaning back a little on toe plate and wheels
    P = lambda x, u, z: (x, u + z * lean, z)
    for q in (-1, 1):
        x = q * 0.165
        it.add(tube([P(x, 0.0, 0.014), P(x, 0.0, 1.02), P(x, 0.10, 1.17), P(x, 0.23, 1.20)], 0.0135, r, 8, fil=0.06), tube([P(x, 0.13, 1.177), P(x, 0.245, 1.203)], 0.0185, k, 8))
        it.add(tube([P(x, 0.0, 0.52), P(x, 0.088, 0.40), (x, 0.150, 0.125), P(x, 0.0, 0.055)], 0.010, r, 6, fil=0.03))
        it.add(lathe([(0.060, -0.022), (0.105, -0.025), (0.125, -0.016), (0.125, 0.016), (0.105, 0.025), (0.060, 0.022)], 20, t, (q * 0.225, 0.150, 0.125), (0, pi / 2, 0), cap=False), cyl(0.062, 0.030, (q * 0.225, 0.150, 0.125), r, 'X', 14), cyl(0.020, 0.062, (q * 0.225, 0.150, 0.125), s, 'X', 8))
    it.add(cyl(0.010, 0.50, (0, 0.150, 0.125), s, 'X', 8))
    for z in (0.20, 0.47, 0.74, 1.00):
        it.add(tube([P(-0.165, 0.0, z), P(-0.09, 0.020, z), P(0.09, 0.020, z), P(0.165, 0.0, z)], 0.010, r, 6, fil=0.03))
    it.add(box((0.44, 0.235, 0.006), (0, -0.110, 0.005), s, 0.002), box((0.40, 0.006, 0.075), (0, 0.004, 0.040), s, 0.002, (-lean, 0, 0)))


@item(1.3)
def extinguisher(it):  # 6 kg dry powder: seamless red cylinder on a black foot, brass valve, squeeze grip, gauge, hose with its nozzle in the clip
    r = M('ex_red', '#a91712', 0.35, var=0.05, wear=0.25, wear_col='#d2b3a8', wear_metal=0, dirt=0.4, dust=0.25)
    k, b, w = M('ex_black', '#18181a', 0.6, dirt=0.3), M('ex_brass', '#a5823b', 0.35, 0.85, dirt=0.3), M('ex_white', '#e2dfd4', 0.55, dirt=0.3)
    s = M('ex_steel', '#b3b7ba', 0.32, 0.6, dirt=0.3)
    R = 0.080
    it.add(lathe([(0.0, 0.004), (R + 0.003, 0.0), (R + 0.005, 0.010), (R + 0.004, 0.032), (R, 0.034)], 20, k, cap=False), lathe([(R - 0.002, 0.034), (R, 0.040), (R, 0.385), (0.076, 0.412), (0.062, 0.438), (0.040, 0.455), (0.024, 0.462), (0.021, 0.482), (0.0, 0.482)], 20, r, cap=False))
    it.add(label_wrap('fire_ext', R + 0.0012, 0.070, 10, (0, 0, 0.330), arc=2.08), lathe([(R + 0.0011, 0.150), (R + 0.0011, 0.262)], 20, w, cap=False), lathe([(R + 0.0014, 0.234), (R + 0.0014, 0.248)], 20, k, cap=False))
    for q in range(3):                                       # pictures of how it is used
        a = -pi / 2 + (q - 1) * 0.55
        it.add(box((0.030, 0.0012, 0.040), (math.cos(a) * (R + 0.0015), math.sin(a) * (R + 0.0015), 0.200), M('ex_blue', '#29509a', 0.5), rot=(0, 0, a + pi / 2)))
    it.add(cyl(0.019, 0.034, (0, 0, 0.497), b, segs=12), box((0.026, 0.034, 0.030), (0, -0.002, 0.524), b, 0.004))
    # gauge towards the reader, carrying handle and lever to the back, pin
    it.add(cyl(0.017, 0.012, (0, -0.026, 0.503), s, 'Y', 12), cyl(0.0145, 0.002, (0, -0.033, 0.503), w, 'Y', 12), box((0.006, 0.001, 0.010), (0, -0.0345, 0.506), M('ex_green', '#2f8a3d', 0.4)))
    it.add(lib.loft('grip', [[Vector((sx * wd, y, z + sz * th)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, z, wd, th in ((-0.020, 0.536, 0.011, 0.004), (0.020, 0.538, 0.012, 0.004), (0.075, 0.530, 0.012, 0.004), (0.118, 0.514, 0.010, 0.004))], k, cap0=True, cap1=True, smooth_angle=40))
    it.add(lib.loft('lever', [[Vector((sx * wd, y, z + sz * th)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, z, wd, th in ((-0.028, 0.552, 0.010, 0.004), (0.010, 0.562, 0.012, 0.004), (0.070, 0.576, 0.012, 0.004), (0.112, 0.572, 0.010, 0.004))], k, cap0=True, cap1=True, smooth_angle=40))
    it.add(tube([(-0.020, 0.012, 0.549), (0.022, 0.012, 0.549)], 0.002, s, 4), tube([(0.030 + math.cos(a) * 0.010, 0.012, 0.549 + math.sin(a) * 0.010) for a in [2 * pi * q / 8 for q in range(8)]], 0.0015, s, 3, closed=True))
    it.add(tube([(0.012, 0.0, 0.522), (0.052, 0.0, 0.522), (0.106, 0.004, 0.470), (0.102, 0.008, 0.330), (0.096, 0.008, 0.170)], 0.0085, k, 7, fil=0.05), cyl(0.0135, 0.075, (0.0955, 0.008, 0.135), k, segs=8, r2=0.010), box((0.022, 0.030, 0.014), (0.088, 0.008, 0.215), s))


@item(0.7)
def crutches(it):
    it.add(ph('vintage_crutches_01', 260))


@item(0.36)
def coveredcar(it):
    it.add(ph('covered_car', 1400, recolor=('grey', '#8d99a3', 5.0)))


@item(0.8)
def trashcan(it):
    it.add(ph('metal_trash_can', 800, keep=lambda o: 'rust' not in o.name and 'lid' not in o.name, height=0.8))
    it.add(move(ph('metal_trash_can', 260, keep=lambda o: 'rust' not in o.name and 'lid' in o.name), (0.55, -0.25, 0.0), (0.12, 0, 0.6)))


@item(0.8)
def floodlight(it):

    s = M('fl_yellow', '#e0b000', 0.45, wear=0.4, dirt=0.4)
    d = M('fl_dark', '#1b1c1e', 0.5, 0.4)
    g = M('fl_glass', '#dfe4e6', 0.1, var=0.02, dirt=0.1)
    P = [tube([(0, 0, 0.45), (0, 0, 1.75)], 0.018, s, 7), tube([(-0.42, 0, 1.75), (0.42, 0, 1.75)], 0.016, s, 6), cyl(0.03, 0.06, (0, 0, 1.0), d, segs=8), cyl(0.034, 0.07, (0, 0, 0.5), d, segs=8)]
    for k in range(3):
        a = pi / 2 + k * 2 * pi / 3
        P.append(tube([(0, 0, 0.62), (0.42 * math.cos(a), 0.42 * math.sin(a), 0.015)], 0.013, s, 6))
        P.append(tube([(0, 0, 0.3), (0.24 * math.cos(a), 0.24 * math.sin(a), 0.27)], 0.008, s, 5))
    for x in (-0.28, 0.28):
        P.append(move(lib.join([box((0.32, 0.1, 0.24), (0, 0, 0), d, 0.012), box((0.28, 0.012, 0.2), (0, -0.052, 0), g), *[box((0.012, 0.03, 0.22), (-0.13 + k * 0.052, 0.062, 0), d) for k in range(6)], box((0.36, 0.02, 0.02), (0, -0.05, 0.125), s)], 'h'), (x, -0.02, 1.86), (0.22, 0, 0)))
    P.append(tube([(0.02, 0.03, 1.7), (0.05, 0.05, 1.1), (0.03, 0.05, 0.5), (0.25, 0.25, 0.012), (0.6, 0.4, 0.012), (0.85, 0.25, 0.012)], 0.007, d, 4))
    it.add(*P)


# ------------------------------------------------------------------------------------------------ props of the campus itself
def filled_bag(it, seed):   # one filled hessian bag, 0.62 x 0.35 x 0.17: flat below, sagging, a folded and a tied end
    f = M('sandbag', '#d8cdb0', 0.94, var=0.16, scale=9, dirt=0.35, dirt_col='#6b5a40', weave=0.5, bump=0.3, stain=0.35, stain_col='#8c7a58', tint=1.0, bevel=0.004)
    R = random.Random(seed)
    L, W, H = 0.62, 0.35, 0.175
    prof = [(-1.0, 0.78, 0.12), (-0.90, 0.86, 0.50), (-0.66, 1.0, 0.92), (0.0, 1.02, 1.04), (0.60, 1.0, 0.92), (0.88, 0.70, 0.50), (1.0, 0.50, 0.14)]
    secs = []
    for k, (t, sw, sh) in enumerate(prof):
        ring = []
        for y, z in lib.superellipse(W / 2 * sw, H / 2 * sh, 8, 2.9, phase=pi / 8):
            z = z * 0.72 if z < 0 else z * (1 + 0.10 * n3(t * 2, y * 7, seed))
            fold = 0.007 * math.sin(k * 2.3 + y * 26 + seed) * (1 if abs(t) > 0.7 else 0.35)
            ring.append(Vector((t * L / 2 + 0.012 * n3(y * 6, z * 8, seed + 3), y * (1 + 0.06 * n3(t * 3, 0, seed + 7)), H * 0.40 + z + fold + (0.02 * abs(t) ** 6))))
        secs.append(ring)
    it.add(lib.loft('bag', secs, f, cap0=True, cap1=True, smooth_angle=80))


@item(2.2)
def sandbag_a(it):
    filled_bag(it, 3)


@item(2.2)
def sandbag_b(it):
    filled_bag(it, 11)


@item(2.2)
def sandbag_c(it):
    filled_bag(it, 26)


def waste_bin(it, colr, key):    # 60 l swing-lid bin with its sticker and the liner folded over the rim
    b = M(f'bin_{key}', colr, 0.42, var=0.10, scale=6, wear=0.45, wear_col='#a9b4bf', wear_metal=0.0, dirt=0.75, dirt_col='#4b4336', dust=0.25, bevel=0.005, stain=0.25, stain_col='#3c3a34')
    ins = M('bin_in', '#0c0d0f', 0.8)
    lin = M('bin_liner', '#17181b', 0.28, bump=0.5, bump_scale=30)

    def ring(z, w, d, n=16, e=5.0, wob=0.0):
        return [Vector((x * (1 + wob * math.sin(k * 2.7)), y * (1 + wob * math.cos(k * 3.1)), z + wob * 0.22 * math.sin(k * 1.9))) for k, (x, y) in enumerate(lib.superellipse(w / 2, d / 2, n, e))]
    body = [ring(0.0, 0.33, 0.28), ring(0.015, 0.345, 0.295), ring(0.30, 0.378, 0.326), ring(0.305, 0.386, 0.334), ring(0.33, 0.388, 0.336), ring(0.335, 0.381, 0.329), ring(0.60, 0.408, 0.354), ring(0.605, 0.432, 0.378), ring(0.635, 0.434, 0.380), ring(0.64, 0.412, 0.358)]
    it.add(lib.loft('body', body, b, cap0=True, cap1=False, smooth_angle=32))
    it.add(lib.loft('liner', [ring(0.545, 0.418, 0.364, wob=0.012), ring(0.59, 0.424, 0.368, wob=0.006), ring(0.647, 0.424, 0.368), ring(0.65, 0.39, 0.335)], lin, smooth_angle=60))
    lid = [ring(0.632, 0.436, 0.382), ring(0.66, 0.440, 0.386), ring(0.665, 0.428, 0.374), ring(0.76, 0.412, 0.352), ring(0.84, 0.372, 0.300), ring(0.885, 0.300, 0.220), ring(0.90, 0.20, 0.13)]
    it.add(lib.loft('lid', lid, b, cap0=False, cap1=True, smooth_angle=32))
    # hood opening with the flap hanging a little inside
    it.add(box((0.285, 0.05, 0.135), (0, -0.160, 0.762), ins, 0, (0.22, 0, 0)))
    it.add(box((0.255, 0.012, 0.118), (0, -0.172, 0.755), b, 0, (0.42, 0, 0)))
    for sx in (-1, 1):
        it.add(box((0.022, 0.12, 0.028), (sx * 0.222, 0, 0.60), b, 0))
    x0, y0, rw, rh = LABELS[key]
    img = lib.load_image(os.path.join(lib.PROJECT, 'tools', 'props', '_work', 'labels.png'))
    lab = lib.image_mat(f'lab_{key}', img, lambda nb: _label_vec(nb, x0, y0, rw, rh), 0.5, uv_weight=2.2, grime=0.5, grime_z=(0.2, 0.7))
    it.add(box((0.17, 0.004, 0.17), (0, -0.1745, 0.468), lab, 0, (-0.052, 0, 0)))


def _label_vec(nb, x0, y0, rw, rh):   # object x -0.085..0.085, z 0.383..0.553 -> the label's pixels
    x, _, z = nb.xyz()    # the kit lays its items out on a 7 m grid before baking
    x = nb.math('SUBTRACT', nb.math('MULTIPLY', nb.math('FRACT', nb.math('DIVIDE', nb.math('ADD', x, 3.5), 7.0)), 7.0), 3.5)
    c = nb.n('ShaderNodeCombineXYZ')
    nb.set(c.inputs[0], nb.math('DIVIDE', nb.math('ADD', x0, nb.math('MULTIPLY', nb.math('ADD', x, 0.085), rw / 0.17)), LSIZE))
    nb.set(c.inputs[1], nb.math('SUBTRACT', 1.0, nb.math('DIVIDE', nb.math('ADD', y0, nb.math('MULTIPLY', nb.math('SUBTRACT', 0.553, z), rh / 0.17)), LSIZE)))
    return c.outputs[0]


@item(1.0)
def bin_blue(it):
    waste_bin(it, '#1f5196', 'bin_dry')


@item(1.0)
def bin_green(it):
    waste_bin(it, '#2c7040', 'bin_wet')


# ------------------------------------------------------------------------------------------------ supply stations
def olive():
    return M('sb_olive', '#4c5534', 0.55, 0.25, wear=0.55, dirt=0.5, dust=0.2)


def ammo_tin(s=1.0, loc=(0, 0, 0), rz=0.0):   # small steel ammunition tin with its lid clamp and handle
    o = olive()
    k = M('ar_dark', '#22252a', 0.45, 0.7, wear=0.3, dirt=0.4)
    P = [box((0.28, 0.15, 0.135), (0, 0, 0.0675), o, 0.004), box((0.292, 0.158, 0.026), (0, 0, 0.146), o, 0.004), box((0.05, 0.006, 0.07), (0.0, -0.080, 0.115), k, 0),
         tube([(-0.05, 0, 0.158), (-0.045, 0, 0.176), (0.045, 0, 0.176), (0.05, 0, 0.158)], 0.004, k, 4), box((0.12, 0.002, 0.035), (0.055, -0.0755, 0.06), M('sb_stencil', '#c9b24a', 0.7, dirt=0.6), 0)]
    return move(lib.join(P, 'tin'), loc, (0, 0, rz))


@item(1.1)
def armoury(it):       # security's steel weapon cupboard, doors folded back, tube light under the top
    p = M('ar_paint', '#c4c6c2', 0.42, 0.25, var=0.07, scale=5, tint=1.0, wear=0.6, dirt=0.6, dust=0.25, stain=0.25, stain_col='#6b4a30')
    w = M('ar_wall', '#a9aba6', 0.55, 0.2, tint=1.0, dirt=0.65, stripes=(2, 0.10, 0.09, '#141618'), wear=0.25)
    k = M('ar_dark', '#22252a', 0.45, 0.7, wear=0.3, dirt=0.4)
    r = M('ar_rubber', '#121315', 0.85)
    P = [box((1.34, 0.50, 0.10), (0, 0.0, 0.05), k, 0.004), box((1.28, 0.02, 1.84), (0, 0.24, 1.02), w), box((1.34, 0.52, 0.05), (0, 0, 1.965), p, 0.006), box((1.29, 0.45, 0.022), (0, 0.02, 0.715), p, 0.003), box((1.29, 0.02, 0.05), (0, -0.205, 0.70), p, 0.003), box((1.29, 0.45, 0.02), (0, 0.02, 0.11), p, 0)]
    for sx in (-1, 1):
        P.append(box((0.028, 0.50, 1.86), (sx * 0.655, 0.0, 1.02), p, 0.004))
        d = [box((0.022, 0.50, 1.80), (0, 0.25, 0.92), p, 0.004), box((0.026, 0.02, 0.14), (sx * 0.008, 0.44, 0.95), k, 0)]
        d += [box((0.026, 0.26, 0.012), (0, 0.25, z), k, 0) for z in (0.22, 0.27, 0.32, 1.56, 1.61, 1.66)]
        P.append(move(lib.join(d, 'door'), (sx * 0.682, -0.245, 0.11), (0, 0, -sx * 0.12)))
        P.append(tube([(sx * 0.34, 0.235, 1.19), (sx * 0.34, 0.06, 1.19), (sx * 0.34, 0.035, 1.25)], 0.011, r, 6))
    P += [ammo_tin(loc=(-0.32, -0.03, 0.727), rz=0.1), ammo_tin(loc=(-0.02, 0.02, 0.727), rz=-0.06), ammo_tin(loc=(-0.18, 0.0, 0.905), rz=0.2)]
    red = M('ar_red', '#9e2019', 0.4, 0.2, wear=0.4, dirt=0.4)
    P += [box((0.24, 0.18, 0.17), (0.36, 0.0, 0.812), red, 0.012), box((0.10, 0.002, 0.03), (0.36, -0.0915, 0.82), M('ar_white', '#e9e9e4', 0.5), 0), box((0.03, 0.002, 0.10), (0.36, -0.0920, 0.82), M('ar_white', '#e9e9e4', 0.5), 0)]
    cb = M('cb_card', '#a07a4c', 0.9, var=0.1, dirt=0.4)
    P += [box((0.42, 0.32, 0.26), (-0.34, 0.03, 0.25), cb, 0.004, (0, 0, 0.08)), box((0.34, 0.30, 0.20), (-0.36, 0.05, 0.48), cb, 0.004, (0, 0, -0.12)), ammo_tin(loc=(0.12, 0.0, 0.12), rz=0.5), ammo_tin(loc=(0.42, 0.04, 0.12), rz=1.4), ammo_tin(loc=(0.42, 0.04, 0.298), rz=1.6)]
    P.append(box((1.0, 0.06, 0.03), (0, -0.16, 1.925), k, 0))
    it.add(*P)
    it.lamp('tube', cyl(0.012, 0.92, (0, -0.16, 1.900), None, 'X', 6))


@item(1.0)
def medpost(it):       # first-aid table: steel, a stained sheet, dressings, a cross on a pole
    s = M('mp_steel', '#c6cacc', 0.32, 0.85, wear=0.2, dirt=0.45)
    c = M('mp_sheet', '#e6e4dc', 0.85, var=0.05, stain=0.5, stain_col='#7a2a20', weave=0.2, dirt=0.3)
    g = M('mp_amber', '#5a2a0c', 0.15, dirt=0.2)
    wh = M('mp_white', '#ecece6', 0.5, dirt=0.3)
    P = [tube([(x, -0.25, 0), (x, -0.25, 0.73), (x, 0.25, 0.73), (x, 0.25, 0)], 0.013, s, 6, fil=0.04) for x in (-0.44, 0.44)]
    P += [box((0.95, 0.56, 0.022), (0, 0, 0.742), s, 0.004), box((0.90, 0.50, 0.018), (0, 0, 0.2), s, 0.004)]
    P.append(sheet(16, 10, lambda u, v: _drape(u, v), c))
    P += [box((0.26, 0.17, 0.02), (0.30, 0.13, 0.77), s, 0.004), cyl(0.028, 0.10, (-0.38, 0.16, 0.81), g, segs=10), cyl(0.014, 0.03, (-0.38, 0.16, 0.875), wh, segs=8), cyl(0.024, 0.08, (-0.31, 0.19, 0.80), g, segs=10), cyl(0.013, 0.025, (-0.31, 0.19, 0.852), wh, segs=8)]
    P += [cyl(0.03, 0.06, (0.24 + 0.065 * k, 0.12 + 0.02 * (k % 2), 0.81), wh, 'Z', 10) for k in range(3)] + [cyl(0.03, 0.06, (0.275, 0.13, 0.87), wh, 'Z', 10)]
    P += [box((0.36, 0.30, 0.20), (-0.2, 0.02, 0.31), M('cb_card', '#a07a4c', 0.9), 0.004, (0, 0, 0.1)), box((0.30, 0.24, 0.16), (0.22, 0.03, 0.29), wh, 0.01, (0, 0, -0.1))]
    P += [tube([(0.32, 0.33, 0.0), (0.32, 0.33, 1.72)], 0.016, s, 8), box((0.46, 0.02, 0.46), (0.32, 0.315, 1.45), wh, 0.004), cyl(0.12, 0.02, (0.32, 0.33, 0.012), s, segs=14)]
    it.add(*P)
    it.add(label('relief_cross', 0.44, 0.44, (0.32, 0.3035, 1.45)))


def _drape(u, v):      # sheet over the table top, hanging 12 to 20 cm at the front, a little at the sides
    x, y = (u - 0.5) * 1.10, (v - 0.5) * 0.86 - 0.10
    z = 0.756 + 0.002 * n3(x, y, 1, 9)
    ox = max(0.0, abs(x) - 0.478)
    oy = max(0.0, -0.283 - y)
    if ox > 0:
        z -= ox * 1.0
        x = math.copysign(0.480 + ox * 0.10, x)
    if oy > 0:
        z -= oy * 1.0
        y = -0.285 - oy * 0.10 - 0.012 * (math.sin(x * 21) + 1) * min(1, oy * 8)
    return (x, y, z)


@item(1.2)
def fragcrate(it):     # wooden ammunition crate, lid off and leaning behind, foam tray on top
    o = M('fc_wood', '#66683f', 0.85, var=0.12, scale=6, wear=0.7, wear_col='#a98a5c', wear_metal=0.0, dirt=0.6, stripes=(2, 0.135, 0.035, '#1c1b12'), bevel=0.004)
    o2 = M('fc_batten', '#54562f', 0.85, wear=0.7, wear_col='#a98a5c', wear_metal=0.0, dirt=0.6)
    f = M('fc_foam', '#1b1c1a', 0.95, bump=0.3)
    k = M('ar_dark', '#22252a', 0.45, 0.7, wear=0.3, dirt=0.4)
    y = M('sb_stencil', '#c9b24a', 0.7, dirt=0.6)
    P = [box((0.84, 0.026, 0.40), (0, sy * 0.247, 0.20), o, 0.003) for sy in (-1, 1)] + [box((0.026, 0.47, 0.40), (sx * 0.407, 0, 0.20), o, 0.003) for sx in (-1, 1)]
    P += [box((0.055, 0.022, 0.41), (sx * 0.36, sy * 0.27, 0.205), o2, 0.003) for sx in (-1, 1) for sy in (-1, 1)] + [box((0.022, 0.42, 0.05), (sx * 0.43, 0, 0.26), o2, 0.003) for sx in (-1, 1)]
    P += [tube([(sx * 0.442, -0.10, 0.25), (sx * 0.485, -0.05, 0.19), (sx * 0.485, 0.05, 0.19), (sx * 0.442, 0.10, 0.25)], 0.009, M('fc_rope', '#a08a5c', 0.95), 5) for sx in (-1, 1)]
    P += [box((0.78, 0.46, 0.03), (0, 0, 0.395), f, 0), box((0.04, 0.012, 0.09), (-0.2, -0.265, 0.36), k, 0), box((0.04, 0.012, 0.09), (0.2, -0.265, 0.36), k, 0)]
    P += [box((0.30, 0.002, 0.045), (0, -0.2612, 0.25), y, 0), box((0.18, 0.002, 0.022), (-0.06, -0.2612, 0.19), y, 0)]
    P.append(move(lib.join([box((0.84, 0.52, 0.024), (0, 0, 0), o, 0.003), box((0.05, 0.46, 0.02), (-0.3, 0, 0.02), o2, 0.003), box((0.05, 0.46, 0.02), (0.3, 0, 0.02), o2, 0.003)], 'lid'), (0.05, 0.36, 0.262), (1.32, 0, 0.03)))
    it.add(*P)
