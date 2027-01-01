"""
Two-wheelers: `bike` (110 cc family scooter, the most common two-wheeler on an Indian campus) and `motorbike` (100 cc
commuter motorcycle), without their makers' names. Both are tinted per instance (paint = alpha of the albedo) and ship a
`_mid` and a `_lod` variant (a few hundred triangles) for rows of parked bikes.

Real dimensions: Activa 6G 1833 x 697 x 1156 mm, wheelbase 1260, seat 692, tyres 90/90-12 front, 90/100-10 rear.
Splendor+ 2000 x 720 x 1052 mm, wheelbase 1236, seat 785, tyres 2.75-18.
Vehicle frame (u forward, s left, z up), origin at the base centre, front = -Y in Blender (+Z in glTF).
"""
import math
import os
from mathutils import Vector
import lib
from lib import V, Mat, Proj
import vlib
from vlib import curve, lin


def ring_us(u_f, u_r, w, z, n=16, e_front=2.2, e_rear=3.6):
    """Horizontal D-ish section at height z: superellipse in (u, s), sharper rounding at the rear."""
    uc, a, b = (u_f + u_r) / 2, (u_f - u_r) / 2, w / 2
    pts = []
    for k in range(n):
        t = 2 * math.pi * k / n
        c, s = math.cos(t), math.sin(t)
        e = e_front if c >= 0 else e_rear
        u = uc + a * math.copysign(abs(c) ** (2 / e), c)
        ss = b * math.copysign(abs(s) ** (2 / e), s)
        pts.append(V(u, ss, z))
    return pts


def ring_sz(u, w, zb, zt, n=16, e=3.0, zc_bias=0.0, top_e=None):
    """Vertical section at u: superellipse in (s, z); top_e: different exponent for the upper half."""
    zc, a, b = (zb + zt) / 2, w / 2, (zt - zb) / 2
    pts = []
    for k in range(n):
        t = 2 * math.pi * k / n - math.pi / 2
        c, s = math.cos(t), math.sin(t)
        ee = top_e if (top_e and s > 0) else e
        ss = a * math.copysign(abs(c) ** (2 / ee), c)
        z = zc + b * math.copysign(abs(s) ** (2 / ee), s)
        pts.append(V(u, ss, z))
    return pts


def arc_part(name, uc, zc, r_in, r_out, width, th0, th1, segs, mat, s0=0.0, lip=0.0):
    """Fender-like shell around an axle (axis = s): angles th (deg) measured from +u going up."""
    hw = width / 2
    prof = [(r_in, s0 - hw), (r_out, s0 - hw * 0.96), (r_out + lip, s0), (r_out, s0 + hw * 0.96), (r_in, s0 + hw)]
    a0, a1 = math.radians(270 - th1), math.radians(270 - th0)
    ob = lib.lathe(name, prof, segs, mat, axis='Z', cap=False, arc=(a0, a1), smooth_angle=60)
    ob.data.transform(lib.Matrix.Rotation(math.pi / 2, 4, 'Y'))
    lib.xform(ob, loc=V(uc, 0, zc))
    lib.clean(ob)
    return ob


def wheel(name, uc, r, width, rim_r, m, spokes=5, pair=0.0, segs=20):
    """Alloy wheel seen from both sides: tyre, rim, bars from the hub to the rim (`pair`: half angle of split ones)."""
    hw = width / 2
    P = [lib.tyre(name + '_tyre', r, width, rim_r, m['tyre'], segs=segs, axis='X', loc=V(uc, 0, r), low=True)]
    rim = lib.lathe(name + '_rim', [(rim_r + 0.010, -hw * 0.86), (rim_r - 0.012, -hw * 0.78), (rim_r - 0.018, 0.0), (rim_r - 0.012, hw * 0.78), (rim_r + 0.010, hw * 0.86)], segs, m['rim'], axis='Z', cap=False, smooth_angle=30)
    rim.data.transform(lib.Matrix.Rotation(math.pi / 2, 4, 'Y'))
    lib.xform(rim, V(uc, 0, r))
    vlib.orient(rim, V(uc, 0, r))
    bm = lib.bmesh.new()
    bm.from_mesh(rim.data)
    lib.bmesh.ops.reverse_faces(bm, faces=bm.faces)          # it shows its inner side
    bm.to_mesh(rim.data)
    bm.free()
    P.append(rim)
    for i in range(spokes):
        for d in ((-pair, pair) if pair else (0.0,)):
            a0, a1 = 2 * math.pi * i / spokes + d * 0.4 + 0.3, 2 * math.pi * i / spokes + d + 0.3
            pt = lambda a, q, w, h: V(uc + math.cos(a) * q - math.sin(a) * w, h, r + math.sin(a) * q + math.cos(a) * w)
            w0, w1, h0, h1 = (0.013, 0.010, 0.030, 0.024) if pair else (0.019, 0.013, 0.034, 0.026)
            vs = [pt(a0, 0.030, sw * w0, sh * h0) for sw, sh in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [pt(a1, rim_r - 0.008, sw * w1, sh * h1) for sw, sh in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            sp = lib.new_obj(name + '_spoke', vs, [(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k) for k in range(4)], m['rim'])
            vlib.orient(sp, sum(vs, Vector()) / 8)
            lib.flat(sp)
            P.append(sp)
    return P


def plate_mat(name, text, w, h, uc, zc, facing='B', s_c=0.0, font='arialb', color='#f2f2ee', ink='#111111'):
    """Number plate material: a small drawing projected along u onto the plate face."""
    p = Proj(uc - 0.05, uc + 0.05, s_c - w / 2, s_c + w / 2, zc - h / 2, zc + h / 2)
    c = p.canvas(facing, 900, bg=Mat(color, 0.35, 0.0))
    c.rect(s_c - w / 2 + 0.004, zc - h / 2 + 0.004, s_c + w / 2 - 0.004, zc + h / 2 - 0.004, Mat(ink, 0.4), r=0.006)
    c.rect(s_c - w / 2 + 0.007, zc - h / 2 + 0.007, s_c + w / 2 - 0.007, zc + h / 2 - 0.007, Mat(color, 0.35), r=0.005)
    lines = text.split('\n')
    lh = (h - 0.02) / len(lines)
    for i, ln in enumerate(lines):
        size = min(lh * 0.62, (w - 0.03) / max(1, len(ln)) * 1.25)
        c.text(s_c, zc + h / 2 - 0.01 - lh * (i + 0.5), ln, size, Mat(ink, 0.4), font=font, stretch=0.92)
    lay = c.save(name, noise=0.02)
    return lib.proj_material(name, p, {facing: lay}, sharp=4.0, uv_weight=2.5)


# ================================================================================================ materials
def materials(lod, tag):
    keys = ('paint', 'dark', 'black', 'gloss', 'seat', 'chrome', 'alu', 'rim', 'tyre', 'muffler', 'red', 'amber', 'mirror', 'glass', 'spring', 'lens', 'refl', 'cable', 'steel', 'gap', 'mat', 'silver', 'fins')
    if lod:
        x = lib.pbr(tag + '_lod', '#808080')
        return {k: x for k in keys}
    w = lambda k: {'uv_weight': k}
    M = {
        'paint': lib.pbr(tag + '_paint', os.environ.get('PAINT', '#e9e9e6'), 0.24, var=0.012, tint=1.0, grime=0.35, grime_z=(0.15, 0.55), grime_col='#85745c', rough_var=0.05, **w(1.2)),
        'dark': lib.pbr(tag + '_dark', '#1f2022', 0.6, var=0.05, grime=0.45, grime_z=(0.1, 0.5), **w(0.7)),
        'black': lib.pbr(tag + '_black', '#121314', 0.5, var=0.04, grime=0.35, grime_z=(0.0, 0.5), **w(0.6)),
        'mat': lib.pbr(tag + '_mat', '#161616', 0.85, var=0.08, grime=0.6, grime_z=(0.25, 0.32), stripes=(1, 0.022, 0.3, '#0b0b0b'), **w(0.8)),
        'seat': lib.pbr(tag + '_seat', '#141516', 0.52, var=0.06, var_scale=120, rough_var=0.12, **w(0.9)),
        'alu': lib.pbr(tag + '_alu', '#8b8e91', 0.45, 0.6, var=0.08, grime=0.6, grime_z=(0.05, 0.38), grime_col='#4a4136', **w(0.8)),
        'tyre': lib.pbr(tag + '_tyre', '#1b1b1c', 0.9, var=0.04, grime=0.55, grime_z=(0.0, 0.25), grime_col='#7a6a55', **w(0.6)),
        'muffler': lib.pbr(tag + '_muffler', '#18191a', 0.45, 0.4, var=0.06, grime=0.3, grime_z=(0.2, 0.35), **w(0.7)),
        'spring': lib.pbr(tag + '_spring', '#8f1717' if tag == 'sc' else '#c4c7ca', 0.35, 0.4, stripes=(2, 0.018, 0.55, '#1a1a1a'), **w(0.8)),
        'fins': lib.pbr(tag + '_fins', '#17181a', 0.55, 0.2, stripes=(0, 0.013, 0.42, '#7d8084'), **w(1.0)),
        'gloss': lib.solid(tag + '_gloss', '#0b0c0d', 0.2), 'chrome': lib.solid(tag + '_chrome', '#d6d7d9', 0.14, 1.0),
        'rim': lib.pbr(tag + '_rim', '#26282a' if tag == 'mb' else '#8f9397', 0.42, 0.35, var=0.03, grime=0.4, grime_z=(0.0, 0.5), **w(0.6)),
        'red': lib.solid(tag + '_red', '#9c0f12', 0.1), 'amber': lib.solid(tag + '_amber', '#e0801a', 0.12), 'mirror': lib.solid(tag + '_mirror', '#b9c0c6', 0.05, 1.0),
        'glass': lib.solid(tag + '_glass', '#0b0d10', 0.06), 'lens': lib.solid(tag + '_lens', '#dfe7ec', 0.05, 0.35), 'refl': lib.solid(tag + '_refl', '#b9bfc5', 0.15, 0.9),
        'cable': lib.solid(tag + '_cable', '#0d0d0e', 0.6), 'steel': lib.solid(tag + '_steel', '#7d8185', 0.35, 0.8), 'gap': lib.solid(tag + '_gap', '#080808', 0.9), 'silver': lib.solid(tag + '_silver', '#b6babd', 0.35, 0.5),
    }
    return M


def shifted(secs, ds):
    for sec in secs:
        for v in sec:
            v.x += ds
    return secs


def bar_ends(P, m, uf, zf, s0, s1, us, zs, mirror_w, mirror_s, zm):
    """Grips, levers, mirrors on their stalks, brake cables: the same on both kinds."""
    for sg in (-1, 1):
        P.append(lib.tube('grip', [V(uf, sg * s0, zf), V(uf - 0.012, sg * s1, zf - 0.004)], 0.0175, 8, m['black']))
        P.append(lib.cyl('barend', 0.019, 0.016, loc=V(uf - 0.012, sg * (s1 + 0.007), zf - 0.004), mat=m['steel'], axis='X', segs=8))
        P.append(lib.tube('lever', [V(uf + 0.052, sg * (s0 - 0.015), zf + 0.008), V(uf + 0.058, sg * (s0 + 0.05), zf + 0.006), V(uf + 0.036, sg * (s1 - 0.01), zf + 0.002)], 0.0058, 5, m['silver']))
        P.append(lib.box('switch', (0.045, 0.04, 0.042), loc=V(uf + 0.008, sg * (s0 - 0.022), zf), mat=m['black'], bev=0.008))
        P.append(lib.tube('stalk', [V(us, sg * (s0 - 0.02), zs), V(us + 0.006, sg * (s0 + 0.012), (zs + zm) / 2), V(us - 0.012, sg * mirror_s * 0.96, zm - 0.03)], 0.0065, 6, m['black']))
        c = V(us - 0.020, sg * mirror_s, zm)
        oval = lambda k, du, q: [c + V(du, q * k * mirror_w * 0.5 * math.copysign(abs(math.cos(t)) ** 0.75, math.cos(t)), k * mirror_w * 0.33 * math.copysign(abs(math.sin(t)) ** 0.75, math.sin(t))) for t in [2 * math.pi * i / 12 for i in range(12)]]
        sh = lib.loft('mirrorhead', [oval(0.45, 0.026, 1), oval(0.85, 0.018, 1), oval(1.0, 0.0, 1)], m['black'], cap0=True, cap1=False, smooth_angle=60)
        vlib.orient(sh, c + V(-0.03, 0, 0))
        P.append(sh)
        g = lib.new_obj('mirrorglass', oval(0.95, 0.001, 1), [tuple(range(12))], m['mirror'])
        vlib.orient(g, ('dir', V(-1, 0, 0)))
        P.append(g)


def steered(P, names, u0):
    """What turns with the handlebar, by name, if it lies ahead of u0 (the same names are used at the tail)."""
    for o in P:
        if o.name.split('.')[0].startswith(names) and -sum((o.matrix_basis @ v.co).y for v in o.data.vertices) / len(o.data.vertices) > u0:
            vlib.moves([o])
    return P


BAR = ('grip', 'barend', 'lever', 'switch', 'stalk', 'mirror', 'fw', 'fguard', 'fork', 'lampring', 'dial', 'lgrip', 'lmirror', 'lstalk')
SC_BAR = BAR + ('head', 'neck', 'lamp', 'fhub', 'faxle', 'fcable', 'steer')
MB_BAR = BAR + ('w', 'nut', 'stay', 'gaiter', 'yoke', 'cowl', 'headlens', 'bulb', 'visor', 'clocks', 'bar', 'ind', 'lfork', 'lbar', 'llamp')


# ================================================================================================ scooter
def build_scooter(lod=False):
    m = materials(lod, 'sc')
    P = []
    n = 6 if lod else 16
    paint, dark, black = m['paint'], m['dark'], m['black']
    fr, rr, FW, RW = 0.233, 0.217, 0.63, -0.63

    # ---- rear body: rises from the floorboard, sweeps up and in towards the tail lamp
    st = [(0.118, 0.300, 0.350, 0.18), (0.105, 0.290, 0.440, 0.245), (0.080, 0.286, 0.545, 0.285), (0.045, 0.290, 0.612, 0.312), (-0.03, 0.300, 0.636, 0.338), (-0.13, 0.322, 0.648, 0.358),
          (-0.26, 0.352, 0.655, 0.372), (-0.40, 0.386, 0.661, 0.376), (-0.53, 0.424, 0.667, 0.366), (-0.65, 0.464, 0.670, 0.342), (-0.75, 0.505, 0.671, 0.305), (-0.835, 0.545, 0.668, 0.252), (-0.895, 0.580, 0.660, 0.185), (-0.922, 0.603, 0.645, 0.11)]
    if lod:
        st = [st[i] for i in (0, 3, 7, 10, 13)]
    P.append(lib.loft('body', [ring_sz(u, w, zb, zt, n=n, e=2.7, top_e=3.6) for u, zb, zt, w in st], paint, cap0=True, cap1=True, smooth_angle=60))

    # ---- seat with a step for the pillion
    se = [(0.062, 0.15, 0.628, 0.668), (0.035, 0.235, 0.632, 0.702), (-0.04, 0.292, 0.640, 0.722), (-0.17, 0.322, 0.650, 0.722), (-0.31, 0.334, 0.655, 0.724), (-0.40, 0.334, 0.658, 0.742), (-0.52, 0.326, 0.663, 0.757),
          (-0.64, 0.302, 0.667, 0.759), (-0.715, 0.255, 0.668, 0.746), (-0.752, 0.17, 0.668, 0.715)]
    if lod:
        se = [se[i] for i in (0, 3, 6, 9)]
    P.append(lib.loft('seat', [ring_sz(u, w, zb, zt, n=n, e=2.3, top_e=3.2) for u, w, zb, zt in se], m['seat'], cap0=True, cap1=True, smooth_angle=60))

    # ---- floorboard and the dark front of the leg well
    fl = []
    for u in (0.385, 0.26, 0.11, -0.03) if not lod else (0.385, -0.03):
        fl.append([V(u, 0.115, 0.165), V(u, 0.168, 0.235), V(u, 0.172, 0.278), V(u, 0.155, 0.292), V(u, -0.155, 0.292), V(u, -0.172, 0.278), V(u, -0.168, 0.235), V(u, -0.115, 0.165)])
    floor = lib.loft('floor', fl, dark, cap0=True, cap1=True, smooth_angle=35)
    if not lod:
        lib.assign_faces(floor, m['mat'], lambda c, q: q.z > 0.9)
    P.append(floor)
    ls = [(0.180, 0.392, 0.350, 0.270), (0.290, 0.398, 0.352, 0.320), (0.42, 0.405, 0.352, 0.345), (0.56, 0.42, 0.352, 0.372), (0.72, 0.415, 0.348, 0.378), (0.85, 0.400, 0.338, 0.345), (0.925, 0.385, 0.325, 0.27)]
    if lod:
        ls = [ls[0], ls[3], ls[6]]
    P.append(lib.loft('shield', [ring_us(uf, ur, w, z, n=n, e_front=3.0, e_rear=4.0) for z, uf, ur, w in ls], dark, cap0=True, cap1=True, smooth_angle=50))

    # ---- apron: a curved shell that bulges over the front wheel and runs down either side of the leg well
    UF = curve([(0.40, 0.470), (0.50, 0.560), (0.57, 0.622), (0.64, 0.628), (0.72, 0.606), (0.80, 0.570), (0.88, 0.525), (0.945, 0.470)])
    UE = curve([(0.28, 0.402), (0.50, 0.418), (0.64, 0.415), (0.80, 0.398), (0.945, 0.368)])
    HW = curve([(0.28, 0.172), (0.40, 0.186), (0.52, 0.200), (0.64, 0.208), (0.78, 0.200), (0.88, 0.176), (0.945, 0.135)])

    def shell(t, z):
        a = abs(t)
        s = math.copysign(HW(z) * math.sin(min(1.0, a) * math.pi / 2) ** 0.92, t)
        return V(UE(z) + (UF(z) - UE(z)) * max(0.0, math.cos(min(1.0, a) * math.pi / 2)) ** 0.82, s, z)
    ir = V(0.36, 0, 0.6)
    scale = 0.30                                              # outline in metres: x = t * scale
    f = lambda x, z: shell(x / scale, z)
    if lod:
        P += vlib.backed(vlib.grid('apron', shell, lin(-1, 1, 6), [0.50, 0.64, 0.80, 0.945], paint, ref=ir))
    else:
        cut = [(0.30, 0.285), (0.30, 0.945), (-0.30, 0.945), (-0.30, 0.285), (-0.258, 0.285), (-0.236, 0.400), (-0.190, 0.500), (-0.105, 0.538), (0.105, 0.538), (0.190, 0.500), (0.236, 0.400), (0.258, 0.285)]
        P.append(vlib.panel('apron', f, cut, [], paint, step=(0.045, 0.07), ref=ir, thick=0.012, lining=dark, rim=paint, smooth=60, even=False))
        # indicators let into its shoulders, chrome chevron, emblem, joint of the centre piece
        for sg in (-1, 1):
            ind = [(sg * x, z) for x, z in ((0.088, 0.868), (0.176, 0.905), (0.196, 0.880), (0.186, 0.838), (0.110, 0.826))]
            P.append(vlib.panel('ind', vlib.offset(f, 0.0035, ir), vlib.rounded(ind, 0.008, 2), [], m['amber'], step=0.04, ref=ir, thick=0.004))
            P.append(vlib.ribbon('indedge', f, vlib.rounded(ind, 0.008, 2), 0.006, m['gloss'], ref=ir, closed=True, step=0.03))
            P.append(vlib.ribbon('seam', f, [(sg * 0.098, 0.812), (sg * 0.090, 0.70), (sg * 0.062, 0.545)], 0.0035, m['gap'], ref=ir, step=0.03))
        P.append(vlib.ribbon('chevron', f, [(-0.074, 0.826), (0, 0.822), (0.074, 0.826)], 0.007, m['chrome'], ref=ir, step=0.02, out=0.004))
        P.append(vlib.ribbon('chevron', f, [(-0.072, 0.813), (0, 0.809), (0.072, 0.813)], 0.014, m['gloss'], ref=ir, step=0.02, out=0.003))
        P.append(vlib.ribbon('badge', f, [(-0.034, 0.780), (0, 0.779), (0.034, 0.780)], 0.010, m['chrome'], ref=ir, step=0.02, out=0.003))
        # inside of the shield: glove box, key, hook
        P.append(lib.box('glovebox', (0.20, 0.012, 0.13), loc=V(0.343, 0.045, 0.640), mat=black, bev=0.004, rot=(math.radians(0), 0, 0)))
        P.append(lib.cyl('key', 0.016, 0.02, loc=V(0.334, -0.115, 0.80), mat=m['steel'], axis='Y', segs=10))
        P.append(lib.tube('hook', [V(0.345, 0, 0.745), V(0.315, 0, 0.735), V(0.312, 0, 0.76)], 0.005, 5, m['steel']))

    # ---- handlebar cowl with the head lamp
    hs = [(0.545, 0.17, 0.915, 0.985), (0.530, 0.235, 0.900, 1.004), (0.485, 0.300, 0.898, 1.018), (0.42, 0.380, 0.906, 1.022), (0.36, 0.385, 0.918, 1.016), (0.315, 0.31, 0.930, 1.000), (0.292, 0.20, 0.942, 0.985)]
    if lod:
        hs = [hs[1], hs[3], hs[6]]
    head = lib.loft('head', [ring_sz(u, w, zb, zt, n=n, e=2.5) for u, w, zb, zt in hs], paint, cap0=True, cap1=True, smooth_angle=60)
    if not lod:
        lib.assign_faces(head, black, lambda c, q: -c.y < 0.40 and q.z > 0.2 and q.y > 0.0)
    P.append(head)
    if not lod:
        P.append(lib.loft('neck', [ring_us(0.455 - 0.02 * k, 0.375, 0.17, z, n=10) for k, z in ((0, 0.86), (1, 0.93))], black, cap0=False, cap1=False))
        lamp = lambda k, u: [V(u, k * 0.104 * math.copysign(abs(math.cos(t)) ** 0.8, math.cos(t)), 0.948 + k * 0.046 * math.copysign(abs(math.sin(t)) ** 0.8, math.sin(t))) for t in [2 * math.pi * i / 18 for i in range(18)]]
        P.append(lib.loft('lampring', [lamp(1.10, 0.533), lamp(1.08, 0.549), lamp(0.98, 0.549)], m['gloss'], cap0=False, cap1=False, smooth_angle=30))
        P.append(lib.loft('lamp', [lamp(0.99, 0.549), lamp(0.80, 0.560), lamp(0.45, 0.566)], m['lens'], cap0=False, cap1=True, smooth_angle=60))
        P.append(lib.box('lampbar', (0.10, 0.004, 0.006), loc=V(0.5665, 0, 0.948), mat=m['refl']))
        P.append(lib.box('dial', (0.15, 0.075, 0.006), loc=V(0.395, 0, 1.0195), mat=m['glass'], bev=0.002, rot=(math.radians(-6), 0, 0)))
        P.append(lib.box('dialface', (0.09, 0.045, 0.004), loc=V(0.395, 0, 1.0232), mat=lib.solid('sc_face', '#c8ccc6', 0.4), rot=(math.radians(-6), 0, 0)))
        bar_ends(P, m, 0.352, 0.968, 0.200, 0.336, 0.385, 1.005, 0.125, 0.275, 1.140)

    # ---- front wheel, mudguard, fork
    if lod:
        P.append(lib.cyl('fw', fr, 0.09, loc=V(FW, 0, fr), mat=m['tyre'], axis='X', segs=9))
        P.append(lib.cyl('rw', rr, 0.10, loc=V(RW, 0, rr), mat=m['tyre'], axis='X', segs=8))
        P.append(arc_part('fguard', FW, fr, 0.235, 0.262, 0.125, 15, 130, 3, paint, lip=0.010))
    else:
        P += wheel('fw', FW, fr, 0.090, 0.155, m, spokes=5, segs=22)
        g = lib.lathe('fguard', [(0.196, -0.060), (0.236, -0.063), (0.257, -0.048), (0.268, 0.0), (0.257, 0.048), (0.236, 0.063), (0.196, 0.060)], 14, paint, axis='Z', cap=False, arc=(math.radians(270 - 134), math.radians(270 - 13)), smooth_angle=60)
        g.data.transform(lib.Matrix.Rotation(math.pi / 2, 4, 'Y'))
        lib.xform(g, loc=V(FW, 0, fr))
        vlib.orient(g, V(FW, 0, fr))
        vlib.thicken(g, 0.004, black, paint, even=False)
        lib.smooth(g, 55)
        P.append(g)
        for sg in (-1, 1):
            P.append(lib.tube('fork', [V(FW + 0.004, sg * 0.072, fr - 0.012), V(0.590, sg * 0.072, 0.40)], 0.021, 8, m['silver']))
            P.append(lib.tube('fork2', [V(0.594, sg * 0.072, 0.38), V(0.545, sg * 0.070, 0.60)], 0.015, 8, m['chrome']))
        P.append(lib.cyl('fhub', 0.052, 0.100, loc=V(FW, 0, fr), mat=m['alu'], axis='X', segs=14))
        P.append(lib.cyl('faxle', 0.012, 0.185, loc=V(FW, 0, fr), mat=m['steel'], axis='X', segs=6))
        P.append(lib.tube('fcable', [V(FW - 0.02, 0.060, fr + 0.05), V(0.53, 0.092, 0.40), V(0.45, 0.075, 0.58)], 0.0045, 4, m['cable']))
        P.append(lib.cyl('steer', 0.030, 0.42, loc=V(0.475, 0, 0.70), mat=black, axis='Z', segs=8, rot=(math.radians(-26), 0, 0)))

        # ---- rear wheel on its pressed disc, drive case left, engine, silencer right
        P += [q for q in vlib.steel_wheel('rw', RW, 0.0, rr, 0.100, 0.129, m['tyre'], black, segs=20, out=-1, dish=0.012, face=0.020)]
        P.append(lib.cyl('rdrum', 0.070, 0.09, loc=V(RW, 0.012, rr), mat=m['alu'], axis='X', segs=14))
        case = shifted([ring_sz(u, 0.088, zb, zt, n=12, e=2.6) for u, zb, zt in ((-0.02, 0.215, 0.315), (-0.06, 0.170, 0.352), (-0.16, 0.150, 0.366), (-0.28, 0.156, 0.336), (-0.44, 0.152, 0.312), (-0.60, 0.132, 0.302), (-0.70, 0.148, 0.282), (-0.735, 0.180, 0.252))], 0.142)
        P.append(lib.loft('case', case, m['alu'], cap0=True, cap1=True, smooth_angle=55))
        cover = shifted([ring_sz(u, 0.022, zb, zt, n=12, e=2.4) for u, zb, zt in ((-0.055, 0.200, 0.320), (-0.16, 0.176, 0.340), (-0.30, 0.182, 0.312), (-0.46, 0.180, 0.290), (-0.60, 0.170, 0.276), (-0.66, 0.190, 0.256))], 0.188)
        P.append(lib.loft('casecover', cover, black, cap0=True, cap1=True, smooth_angle=55))
        P.append(lib.tube('kick', [V(-0.40, 0.196, 0.232), V(-0.40, 0.222, 0.232), V(-0.62, 0.226, 0.262), V(-0.625, 0.275, 0.268)], 0.0085, 6, m['steel']))
        P.append(vlib.pad('airbox', (0.095, 0.27, 0.115), V(-0.42, 0.128, 0.392), black, r=0.025, rot=(math.radians(-6), 0, 0)))
        P.append(lib.box('engine', (0.21, 0.30, 0.20), loc=V(-0.16, -0.01, 0.275), mat=m['alu'], bev=0.03, seg=1))
        P.append(lib.box('cooling', (0.05, 0.19, 0.19), loc=V(-0.20, -0.125, 0.270), mat=black, bev=0.02))
        muf = shifted([ring_sz(u, 0.100, zc - 0.056, zc + 0.056, n=14, e=2.2) for u, zc in ((-0.345, 0.252), (-0.37, 0.256), (-0.55, 0.284), (-0.76, 0.318), (-0.845, 0.332), (-0.862, 0.335))], -0.168)
        for i, k in ((0, 0.55), (5, 0.60)):                    # rounded ends
            c = sum(muf[i], Vector()) / len(muf[i])
            muf[i] = [c + (v - c) * k for v in muf[i]]
        P.append(lib.loft('muffler', muf, m['muffler'], cap0=True, cap1=True, smooth_angle=60))
        hsld = shifted([ring_sz(u, 0.018, zc - 0.046, zc + 0.048, n=10, e=2.6) for u, zc in ((-0.44, 0.268), (-0.47, 0.274), (-0.72, 0.314), (-0.755, 0.320))], -0.218)
        P.append(lib.loft('heatshield', hsld, m['silver'], cap0=True, cap1=True, smooth_angle=50))
        P.append(lib.tube('header', [V(-0.10, -0.10, 0.20), V(-0.22, -0.150, 0.196), V(-0.36, -0.166, 0.254)], 0.014, 6, m['steel']))
        P.append(lib.cyl('tip', 0.016, 0.05, loc=V(-0.878, -0.175, 0.342), mat=m['gap'], axis='Y', segs=8, rot=(math.radians(9), 0, 0)))
        P.append(lib.cyl('spring', 0.026, 0.26, loc=V(-0.615, 0.118, 0.405), mat=m['spring'], axis='Z', segs=8, rot=(math.radians(-14), 0, 0)))
        # hugger, tail guard with the plate, grab rail, tail lamp
        P.append(arc_part('hugger', RW, rr, rr + 0.018, rr + 0.024, 0.115, 62, 158, 7, black, lip=0.003))
        fe = [ring_sz(u, w, zb, zt, n=10, e=2.8) for u, w, zb, zt in ((-0.80, 0.19, 0.520, 0.600), (-0.885, 0.175, 0.462, 0.585), (-0.940, 0.165, 0.405, 0.540), (-0.968, 0.155, 0.365, 0.470), (-0.976, 0.15, 0.355, 0.400))]
        P.append(lib.loft('tailguard', fe, black, cap0=True, cap1=True, smooth_angle=50))
        plate = lib.box('plate', (0.20, 0.008, 0.10), loc=V(-0.989, 0, 0.440), mat=None, rot=(math.radians(-14), 0, 0))
        lib.set_material(plate, plate_mat('sc_plate_m', 'KA 05\nHK 4827', 0.20, 0.10, -0.989, 0.440, 'B'))
        P.append(plate)
        rail = [V(-0.46, 0.186, 0.662), V(-0.60, 0.190, 0.694), V(-0.78, 0.165, 0.716), V(-0.90, 0.085, 0.722), V(-0.90, -0.085, 0.722), V(-0.78, -0.165, 0.716), V(-0.60, -0.190, 0.694), V(-0.46, -0.186, 0.662)]
        P.append(lib.tube('rail', lib.fillet(rail, 0.05, 3), 0.0125, 8, m['silver']))
        P.append(lib.box('railfoot', (0.12, 0.10, 0.03), loc=V(-0.80, 0, 0.690), mat=black, bev=0.008))
        P.append(vlib.pad('taillamp', (0.155, 0.055, 0.062), V(-0.905, 0, 0.628), m['red'], r=0.018))
        for sg in (-1, 1):
            P.append(vlib.pad('tailind', (0.050, 0.075, 0.046), V(-0.868, sg * 0.104, 0.627), m['amber'], r=0.014, rot=(0, 0, -sg * 0.62)))
        P.append(lib.box('reflector', (0.07, 0.006, 0.022), loc=V(-0.980, 0, 0.375), mat=m['red']))
        # joints of the body, drawn on the loft's own flank
        flank = section_curve(st)
        for sg in (-1, 1):
            P.append(vlib.ribbon('seam', lambda a, b, sg=sg: flank(a, b, sg), [(0.070, 0.62), (-0.10, 0.60), (-0.36, 0.64), (-0.62, 0.70), (-0.86, 0.72)], 0.0035, m['gap'], ref=V(-0.4, 0, 0.5), step=0.05))
            P.append(vlib.ribbon('strip', lambda a, b, sg=sg: flank(a, b, sg), [(-0.30, 0.40), (-0.55, 0.42), (-0.72, 0.44)], 0.012, m['silver'], ref=V(-0.4, 0, 0.5), step=0.05, out=0.002))
        P.append(lib.tube('sidestand', [V(-0.03, 0.115, 0.185), V(-0.10, 0.215, 0.034)], 0.010, 6, m['steel']))
        P.append(lib.box('standfoot', (0.05, 0.035, 0.008), loc=V(-0.103, 0.222, 0.031), mat=m['steel']))
        for sg in (-1, 1):
            P.append(lib.tube('mainstand', [V(-0.20, sg * 0.080, 0.165), V(-0.36, sg * 0.130, 0.105)], 0.010, 6, black))
            P.append(lib.box('ppeg', (0.05, 0.07, 0.014), loc=V(-0.27, sg * 0.200, 0.292), mat=black))
    if lod:
        P.append(lib.box('lgrip', (0.70, 0.035, 0.035), loc=V(0.35, 0, 0.97), mat=paint))
        for sg in (-1, 1):
            P.append(lib.box('lmirror', (0.115, 0.03, 0.075), loc=V(0.365, sg * 0.275, 1.14), mat=paint))
            P.append(lib.box('lstalk', (0.015, 0.015, 0.13), loc=V(0.385, sg * 0.23, 1.06), mat=paint))
        P.append(lib.box('lcase', (0.09, 0.70, 0.15), loc=V(-0.38, 0.150, 0.235), mat=paint))
        P.append(lib.box('lmuffler', (0.09, 0.50, 0.10), loc=V(-0.60, -0.17, 0.292), mat=paint, rot=(math.radians(-9), 0, 0)))
        P.append(lib.box('lplate', (0.16, 0.05, 0.20), loc=V(-0.95, 0, 0.46), mat=paint))
    return P


def section_curve(st):
    """(u, v) -> point on the flank of the loft over the stations (u, z bottom, z top, width); v = height 0 … 1"""
    S = sorted((u, zb, zt, w) for u, zb, zt, w in st)
    B, T, W = (curve([(q[0], q[i]) for q in S]) for i in (1, 2, 3))

    def f(u, v, sg):
        zb, zt, w = B(u), T(u), W(u)
        x = 2 * v - 1
        e = 3.6 if x > 0 else 2.7
        return V(u, sg * w / 2 * max(0.0, 1 - abs(x) ** e) ** (1 / e), (zb + zt) / 2 + x * (zt - zb) / 2)
    return f


MID = dict(ratio=0.16, error=0.012, keep='ind|chevron|lamp|plate|taillamp|tailind|mirrorhead|mirrorglass|headlens|rind|stripe|badge',
           drop='indedge|emblem|glovebox|key|hook|neck|lampring|lampbar|dialface|lever|switch|barend|faxle|fcable|steer|rw_back|rw_nut|cooling|engine|header|tip|hugger|railfoot|reflector|sidestand|standfoot|mainstand|ppeg|seam|carb|cable|chain|sprocket|peg|horn|magneto2|filler|nut')


def scooter():
    bk = lib.Baker('bike', tex=1024, orm=512, ao_dist=0.35, tinted=True, lod_tex=256)
    bk.add(*steered(build_scooter(), SC_BAR, 0.30))
    return bk.finish(lod=lambda: steered(build_scooter(lod=True), SC_BAR, 0.30), mid=MID)


# ================================================================================================ motorcycle
def build_moto(lod=False):
    m = materials(lod, 'mb')
    P = []
    n = 16 if not lod else 6
    paint, dark, black, alu = m['paint'], m['dark'], m['black'], m['alu']
    R, FW, RW = 0.300, 0.618, -0.618

    # ---- tank: high and rounded in front, pinched where the knees go
    tk = [(0.372, 0.10, 0.800, 0.878), (0.350, 0.185, 0.765, 0.912), (0.300, 0.255, 0.738, 0.938), (0.220, 0.296, 0.722, 0.947), (0.130, 0.300, 0.716, 0.940), (0.045, 0.268, 0.716, 0.918), (-0.025, 0.222, 0.722, 0.885), (-0.070, 0.178, 0.732, 0.850)]
    if lod:
        tk = [tk[i] for i in (0, 3, 7)]
    P.append(lib.loft('tank', [ring_sz(u, w, zb, zt, n=n, e=2.7, top_e=2.3) for u, w, zb, zt in tk], paint, cap0=True, cap1=True, smooth_angle=60))
    # ---- long flat seat
    se = [(0.012, 0.16, 0.760, 0.818), (-0.030, 0.225, 0.750, 0.830), (-0.12, 0.264, 0.744, 0.831), (-0.26, 0.278, 0.744, 0.836), (-0.40, 0.278, 0.748, 0.846), (-0.53, 0.264, 0.754, 0.852), (-0.625, 0.237, 0.762, 0.848), (-0.668, 0.16, 0.770, 0.828)]
    if lod:
        se = [se[i] for i in (0, 3, 7)]
    P.append(lib.loft('seat', [ring_sz(u, w, zb, zt, n=n, e=2.4, top_e=3.6) for u, w, zb, zt in se], m['seat'], cap0=True, cap1=True, smooth_angle=60))
    # ---- side covers and tail piece
    sp = [(0.045, 0.150, 0.620, 0.735), (0.000, 0.215, 0.555, 0.752), (-0.10, 0.264, 0.505, 0.757), (-0.22, 0.270, 0.512, 0.757), (-0.31, 0.235, 0.572, 0.750)]
    tl = [(-0.24, 0.20, 0.672, 0.752), (-0.38, 0.234, 0.664, 0.760), (-0.54, 0.224, 0.676, 0.768), (-0.66, 0.192, 0.692, 0.774), (-0.735, 0.150, 0.708, 0.774), (-0.762, 0.110, 0.722, 0.766)]
    if lod:
        sp, tl = [sp[0], sp[2], sp[4]], [tl[0], tl[2], tl[5]]
    P.append(lib.loft('sidecover', [ring_sz(u, w, zb, zt, n=n, e=3.2) for u, w, zb, zt in sp], paint, cap0=True, cap1=True, smooth_angle=55))
    P.append(lib.loft('tail', [ring_sz(u, w, zb, zt, n=n, e=2.8) for u, w, zb, zt in tl], paint, cap0=True, cap1=True, smooth_angle=55))
    # ---- engine block, cylinder lying forward
    cc = [(0.205, 0.17, 0.270, 0.420), (0.150, 0.235, 0.222, 0.458), (0.02, 0.255, 0.205, 0.470), (-0.10, 0.240, 0.222, 0.452), (-0.165, 0.17, 0.262, 0.420)]
    if lod:
        cc = [cc[0], cc[2], cc[4]]
    P.append(lib.loft('crankcase', [ring_sz(u, w, zb, zt, n=n, e=3.0) for u, w, zb, zt in cc], alu, cap0=True, cap1=True, smooth_angle=45))
    if lod:
        for uc in (FW, RW):
            P.append(lib.cyl('w', R, 0.08, loc=V(uc, 0, R), mat=m['tyre'], axis='X', segs=10))
        P.append(arc_part('fguard', FW, R, R + 0.012, R + 0.026, 0.090, 22, 118, 3, paint, lip=0.004))
        P.append(arc_part('rguard', RW, R, R + 0.026, R + 0.034, 0.115, 62, 168, 3, black, lip=0.003))
        P.append(lib.box('lcyl', (0.15, 0.24, 0.13), loc=V(0.30, 0, 0.455), mat=black, rot=(math.radians(-14), 0, 0)))
        for sg in (-1, 1):
            P.append(lib.box('lfork', (0.04, 0.05, 0.60), loc=V(0.53, sg * 0.075, 0.58), mat=paint, rot=(math.radians(-24), 0, 0)))
            P.append(lib.box('lmirror', (0.11, 0.03, 0.06), loc=V(0.375, sg * 0.318, 1.02), mat=paint))
        P.append(lib.box('lbar', (0.74, 0.04, 0.03), loc=V(0.385, 0, 0.985), mat=paint))
        P.append(lib.box('llamp', (0.21, 0.14, 0.20), loc=V(0.505, 0, 0.885), mat=paint))
        P.append(lib.box('lmuff', (0.09, 0.62, 0.095), loc=V(-0.56, -0.170, 0.292), mat=paint, rot=(math.radians(-5), 0, 0)))
        P.append(lib.box('lswing', (0.20, 0.50, 0.05), loc=V(-0.38, 0, 0.335), mat=paint, rot=(math.radians(-7), 0, 0)))
        P.append(lib.box('lplate', (0.20, 0.03, 0.14), loc=V(-0.925, 0, 0.545), mat=paint))
        return P

    # ---- wheels, mudguards
    for nm, uc in (('fw', FW), ('rw', RW)):
        P += wheel(nm, uc, R, 0.078, 0.229, m, spokes=5, pair=0.17, segs=26)
        P.append(lib.cyl(nm + '_hub', 0.062, 0.105, loc=V(uc, 0, R), mat=alu, axis='X', segs=14))
        P.append(lib.cyl('nut', 0.012, 0.215, loc=V(uc, 0, R), mat=m['steel'], axis='X', segs=6))
    for nm, uc, a0, a1, r0, w, mt in (('fguard', FW, 20, 122, R + 0.010, 0.048, paint), ('rguard', RW, 58, 170, R + 0.022, 0.060, black)):
        g = lib.lathe(nm, [(r0 - 0.026, -w), (r0 + 0.006, -w * 0.96), (r0 + 0.016, -w * 0.5), (r0 + 0.018, 0.0), (r0 + 0.016, w * 0.5), (r0 + 0.006, w * 0.96), (r0 - 0.026, w)], 14, mt, axis='Z', cap=False, arc=(math.radians(270 - a1), math.radians(270 - a0)), smooth_angle=50)
        g.data.transform(lib.Matrix.Rotation(math.pi / 2, 4, 'Y'))
        lib.xform(g, loc=V(uc, 0, R))
        vlib.orient(g, V(uc, 0, R))
        vlib.thicken(g, 0.003, black, mt, even=False)
        lib.smooth(g, 50)
        P.append(g)
    for sg in (-1, 1):                                              # stays of the front one
        P.append(lib.tube('stay', [V(FW - 0.005, sg * 0.058, R + 0.02), V(FW - 0.11, sg * 0.052, R + 0.285)], 0.005, 5, m['steel']))

    # ---- tank graphics, filler, badges
    top = section_curve([(u, zb, zt, w) for u, w, zb, zt in tk])
    side_f = section_curve([(u, zb, zt, w) for u, w, zb, zt in sp])
    tail_f = section_curve([(u, zb, zt, w) for u, w, zb, zt in tl])
    red2, grey2 = lib.solid('mb_stripe1', '#c9ccd0', 0.3, 0.3), lib.solid('mb_stripe2', '#b3222a', 0.3)
    for sg in (-1, 1):
        t = lambda a, b, sg=sg: top(a, b, sg)
        rf = V(0.15, 0, 0.8)
        P.append(vlib.ribbon('stripe', t, [(0.325, 0.60), (0.20, 0.50), (0.06, 0.40), (-0.035, 0.34)], 0.020, red2, ref=rf, step=0.04, out=0.002))
        P.append(vlib.ribbon('stripe', t, [(0.325, 0.47), (0.20, 0.375), (0.07, 0.29), (-0.02, 0.25)], 0.008, grey2, ref=rf, step=0.04, out=0.002))
        P.append(vlib.ribbon('badge', t, [(0.255, 0.70), (0.13, 0.66)], 0.016, m['chrome'], ref=rf, step=0.04, out=0.003))
        q = lambda a, b, sg=sg: side_f(a, b, sg)
        P.append(vlib.ribbon('stripe', q, [(-0.02, 0.40), (-0.12, 0.50), (-0.24, 0.58)], 0.018, red2, ref=V(-0.1, 0, 0.65), step=0.04, out=0.002))
        P.append(vlib.ribbon('stripe', q, [(-0.03, 0.27), (-0.12, 0.37), (-0.24, 0.45)], 0.007, grey2, ref=V(-0.1, 0, 0.65), step=0.04, out=0.002))
        w = lambda a, b, sg=sg: tail_f(a, b, sg)
        P.append(vlib.ribbon('stripe', w, [(-0.30, 0.46), (-0.50, 0.52), (-0.70, 0.62)], 0.014, red2, ref=V(-0.5, 0, 0.73), step=0.05, out=0.002))
    P.append(lib.lathe('filler', [(0.030, -0.006), (0.030, 0.007), (0.022, 0.011), (0.0, 0.012)], 14, m['chrome'], axis='Z', loc=V(0.215, 0, 0.947), cap=False))

    # ---- engine details
    d = (V(0.40, 0, 0.485) - V(0.15, 0, 0.42)).normalized()
    fin_ax = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    for k in range(7):                                               # finned barrel
        c = V(0.17, 0, 0.425) + d * (0.018 + k * 0.021)
        o = lib.box('fin', (0.150, 0.135, 0.007), mat=black)
        o.data.transform(lib.Matrix.Translation(c) @ fin_ax)
        P.append(o)
    for nm, size, at, mt in (('barrel', (0.10, 0.10, 0.20), 0.09, black), ('chead', (0.125, 0.135, 0.075), 0.195, alu)):
        o = lib.box(nm, size, mat=mt, bev=0.016, seg=1)
        o.data.transform(lib.Matrix.Translation(V(0.17, 0, 0.425) + d * at) @ fin_ax)
        P.append(o)
    P.append(lib.lathe('magneto', [(0.092, -0.02), (0.092, 0.016), (0.080, 0.028), (0.040, 0.032), (0.0, 0.032)], 18, alu, axis='Z', cap=False))
    P[-1].data.transform(lib.Matrix.Translation(V(0.045, 0.128, 0.335)) @ lib.Matrix.Rotation(math.pi / 2, 4, 'Y'))
    P.append(lib.lathe('clutch', [(0.104, -0.02), (0.104, 0.020), (0.092, 0.034), (0.050, 0.038), (0.0, 0.038)], 18, alu, axis='Z', cap=False))
    P[-1].data.transform(lib.Matrix.Translation(V(0.030, -0.128, 0.335)) @ lib.Matrix.Rotation(-math.pi / 2, 4, 'Y'))
    vlib.orient(P[-1], V(0.03, 0.0, 0.335))
    vlib.orient(P[-2], V(0.045, 0.0, 0.335))
    P.append(lib.box('carb', (0.08, 0.10, 0.09), loc=V(0.13, 0, 0.555), mat=m['steel'], bev=0.015))
    P.append(lib.tube('inlet', [V(0.13, 0, 0.555), V(0.27, 0, 0.535)], 0.020, 7, black))
    P.append(vlib.pad('airbox', (0.17, 0.17, 0.15), V(-0.02, 0, 0.615), black, r=0.03))
    P.append(lib.tube('cable', [V(0.42, 0.06, 0.93), V(0.38, 0.09, 0.72), V(0.16, 0.05, 0.60)], 0.0045, 4, m['cable']))
    P.append(lib.tube('cable', [V(0.42, -0.06, 0.93), V(0.36, -0.10, 0.66), V(0.08, -0.13, 0.47)], 0.0045, 4, m['cable']))

    # ---- frame, swing arm, chain case, shocks
    P.append(lib.tube('frame', lib.fillet([V(0.44, 0, 0.84), V(0.10, 0, 0.67), V(-0.13, 0, 0.55), V(-0.15, 0, 0.36)], 0.07), 0.024, 8, black))
    P.append(lib.tube('down', [V(0.432, 0, 0.80), V(0.30, 0, 0.60), V(0.285, 0, 0.34), V(0.18, 0, 0.215)], 0.020, 7, black))
    for sg in (-1, 1):
        P.append(lib.tube('subframe', [V(-0.12, sg * 0.10, 0.60), V(-0.44, sg * 0.105, 0.72), V(-0.70, sg * 0.09, 0.745)], 0.012, 6, black))
        P.append(lib.tube('swing', [V(-0.13, sg * 0.085, 0.355), V(RW, sg * 0.090, R)], 0.018, 6, black))
        P.append(lib.cyl('shock', 0.024, 0.24, loc=V(-0.548, sg * 0.122, 0.515), mat=m['spring'], axis='Z', segs=9, rot=(math.radians(-10), 0, 0)))
        P.append(lib.tube('damper', [V(-0.590, sg * 0.120, 0.300), V(-0.505, sg * 0.122, 0.720)], 0.011, 6, m['steel']))
    cg = shifted([ring_sz(u, 0.034, zc - h, zc + h, n=10, e=3.0) for u, zc, h in ((-0.10, 0.352, 0.030), (-0.16, 0.352, 0.056), (-0.40, 0.330, 0.056), (-0.60, 0.306, 0.062), (-0.675, 0.302, 0.034))], 0.118)
    P.append(lib.loft('chaincase', cg, black, cap0=True, cap1=True, smooth_angle=45))
    # ---- guard for a sari's hem on the left, grab rail
    P.append(lib.tube('sareeguard', lib.fillet([V(-0.40, 0.150, 0.715), V(-0.50, 0.172, 0.640), V(-0.72, 0.176, 0.560), V(-0.79, 0.170, 0.430), V(-0.62, 0.150, 0.395)], 0.05), 0.0085, 6, black))
    for k in range(4):
        P.append(lib.tube('sareewire', [V(-0.52 - k * 0.055, 0.173, 0.632 - k * 0.018), V(-0.60 - k * 0.050, 0.166, 0.405 + k * 0.007)], 0.0045, 4, black))
    rail = [V(-0.42, 0.150, 0.772), V(-0.56, 0.160, 0.800), V(-0.72, 0.130, 0.832), V(-0.765, 0.0, 0.838), V(-0.72, -0.130, 0.832), V(-0.56, -0.160, 0.800), V(-0.42, -0.150, 0.772)]
    P.append(lib.tube('rail', lib.fillet(rail, 0.05, 3), 0.0115, 8, m['silver']))
    # ---- tail lamp, plate on its arm, winkers
    P.append(vlib.pad('taillamp', (0.135, 0.060, 0.060), V(-0.772, 0, 0.748), m['red'], r=0.016))
    P.append(lib.box('platearm', (0.10, 0.20, 0.014), loc=V(-0.850, 0, 0.645), mat=black, rot=(math.radians(-42), 0, 0)))
    plate = lib.box('plate', (0.20, 0.008, 0.10), loc=V(-0.932, 0, 0.545), mat=None, rot=(math.radians(-10), 0, 0))
    lib.set_material(plate, plate_mat('mb_plate_m', 'KA 03\nJM 7719', 0.20, 0.10, -0.932, 0.545, 'B'))
    P.append(plate)
    P.append(lib.box('flap', (0.115, 0.006, 0.16), loc=V(-0.925, 0, 0.405), mat=black, rot=(math.radians(-6), 0, 0)))
    for sg in (-1, 1):
        for nm, c in (('rind', V(-0.775, sg * 0.165, 0.728)), ('ind', V(0.505, sg * 0.185, 0.850))):
            P.append(lib.tube('indarm', [V(-c.y, sg * 0.07, c.z), V(-c.y, sg * 0.145, c.z)], 0.008, 5, black))
            P.append(vlib.pad(nm, (0.062, 0.050, 0.042), c, m['amber'], r=0.014))
    # ---- exhaust on the right with its chrome shield
    ex = [V(0.375, -0.045, 0.420), V(0.385, -0.075, 0.300), V(0.26, -0.135, 0.185), V(-0.08, -0.158, 0.188), V(-0.28, -0.166, 0.240)]
    P.append(lib.tube('header', lib.fillet(ex, 0.07, 3), 0.0175, 8, m['chrome']))
    muf = shifted([ring_sz(u, 0.090, zc - 0.050, zc + 0.050, n=14, e=2.1) for u, zc in ((-0.250, 0.234), (-0.300, 0.246), (-0.50, 0.280), (-0.78, 0.322), (-0.865, 0.334), (-0.885, 0.337))], -0.170)
    for i, k in ((0, 0.45), (5, 0.60)):
        c = sum(muf[i], Vector()) / len(muf[i])
        muf[i] = [c + (v - c) * k for v in muf[i]]
    P.append(lib.loft('muffler', muf, m['muffler'], cap0=True, cap1=True, smooth_angle=60))
    hs = shifted([ring_sz(u, 0.018, zc - 0.040, zc + 0.042, n=10, e=2.6) for u, zc in ((-0.36, 0.256), (-0.39, 0.262), (-0.68, 0.306), (-0.715, 0.312))], -0.214)
    P.append(lib.loft('heatshield', hs, m['chrome'], cap0=True, cap1=True, smooth_angle=50))
    P.append(lib.cyl('tip', 0.014, 0.05, loc=V(-0.895, -0.172, 0.340), mat=m['gap'], axis='Y', segs=8, rot=(math.radians(9), 0, 0)))
    # ---- leg guard, foot pegs, levers, stands
    for sg in (-1, 1):
        g = [V(0.395, sg * 0.03, 0.640), V(0.390, sg * 0.17, 0.600), V(0.370, sg * 0.262, 0.500), V(0.330, sg * 0.262, 0.360), V(0.255, sg * 0.180, 0.232), V(0.18, sg * 0.05, 0.215)]
        P.append(lib.tube('legguard', lib.fillet(g, 0.06, 3), 0.0125, 8, m['chrome']))
        P.append(lib.tube('peg', [V(-0.045, sg * 0.10, 0.262), V(-0.050, sg * 0.262, 0.262)], 0.015, 7, black))
        P.append(lib.tube('ppeg', [V(-0.36, sg * 0.10, 0.390), V(-0.40, sg * 0.150, 0.400), V(-0.41, sg * 0.245, 0.404)], 0.011, 6, black))
    P.append(lib.tube('gearlever', [V(0.03, 0.150, 0.262), V(0.13, 0.172, 0.250), V(0.13, 0.215, 0.250)], 0.007, 5, m['steel']))
    P.append(lib.tube('brakelever', [V(-0.03, -0.165, 0.245), V(0.12, -0.185, 0.240), V(0.125, -0.225, 0.240)], 0.007, 5, m['steel']))
    P.append(lib.tube('kick', [V(-0.09, -0.135, 0.330), V(-0.09, -0.185, 0.335), V(-0.135, -0.200, 0.500), V(-0.135, -0.255, 0.505)], 0.0085, 6, m['steel']))
    P.append(lib.tube('sidestand', [V(-0.06, 0.115, 0.215), V(-0.145, 0.255, 0.046)], 0.010, 6, black))
    P.append(lib.box('standfoot', (0.05, 0.035, 0.008), loc=V(-0.148, 0.262, 0.043), mat=black))

    # ---- fork, head lamp in its square cowl, clocks, handlebar
    for sg in (-1, 1):
        P.append(lib.tube('forklow', [V(FW + 0.006, sg * 0.082, R - 0.018), V(0.552, sg * 0.082, 0.500)], 0.0255, 9, m['silver']))
        P.append(lib.tube('fork', [V(0.555, sg * 0.082, 0.490), V(0.430, sg * 0.082, 0.905)], 0.0165, 9, m['chrome']))
        P.append(lib.tube('gaiter', [V(0.540, sg * 0.082, 0.545), V(0.508, sg * 0.082, 0.645)], 0.0245, 9, black, r_end=0.021))
    P.append(lib.box('yoke', (0.215, 0.055, 0.030), loc=V(0.505, 0, 0.665), mat=black, bev=0.008, rot=(math.radians(-17), 0, 0)))
    P.append(lib.box('yoke', (0.215, 0.055, 0.026), loc=V(0.437, 0, 0.900), mat=m['silver'], bev=0.008, rot=(math.radians(-17), 0, 0)))
    cw = lambda k, u, dz=0.0: [V(u, k * 0.112 * math.copysign(abs(math.cos(t)) ** 0.55, math.cos(t)), 0.868 + dz + k * 0.092 * math.copysign(abs(math.sin(t)) ** 0.55, math.sin(t))) for t in [2 * math.pi * i / 20 for i in range(20)]]
    P.append(lib.loft('cowl', [cw(0.80, 0.440, 0.010), cw(1.0, 0.480, 0.006), cw(1.02, 0.545), cw(0.93, 0.580)], paint, cap0=True, cap1=False, smooth_angle=55))
    P.append(lib.loft('lampring', [cw(0.94, 0.578), cw(0.92, 0.588), cw(0.84, 0.586)], m['gloss'], cap0=False, cap1=False, smooth_angle=30))
    P.append(lib.loft('headlens', [cw(0.85, 0.586), cw(0.66, 0.600), cw(0.34, 0.608)], m['lens'], cap0=False, cap1=True, smooth_angle=60))
    P.append(lib.cyl('bulb', 0.018, 0.006, loc=V(0.610, 0, 0.868), mat=m['refl'], axis='Y', segs=10))
    scr = lambda x, k: V(0.545 - 0.085 * k - 0.05 * abs(x / 0.12) ** 2, x * (1 - 0.18 * k), 0.958 + 0.085 * k)
    P.append(vlib.grid('visor', scr, lin(-0.112, 0.112, 8), lin(0, 1, 3), m['glass'], ref=V(0.40, 0, 0.95), thick=0.004, even=False))
    P.append(vlib.pad('clocks', (0.205, 0.075, 0.075), V(0.430, 0, 0.985), black, r=0.02, rot=(math.radians(28), 0, 0)))
    for s in (-0.052, 0.052):
        c = lib.cyl('dial', 0.040, 0.004, mat=lib.solid('mb_dialface', '#d9dbd4', 0.35), axis='Z', segs=14)
        c.data.transform(lib.Matrix.Translation(V(0.4110, s, 1.0210)) @ lib.Matrix.Rotation(math.radians(28), 4, 'X'))
        P.append(c)
    bar = [V(0.352, 0.345, 0.990), V(0.392, 0.235, 0.990), V(0.428, 0.110, 0.945), V(0.428, -0.110, 0.945), V(0.392, -0.235, 0.990), V(0.352, -0.345, 0.990)]
    P.append(lib.tube('bar', lib.fillet(bar, 0.05, 3), 0.011, 7, m['chrome']))
    bar_ends(P, m, 0.366, 0.992, 0.262, 0.366, 0.398, 0.995, 0.110, 0.318, 1.020)
    return P


def motorbike():
    bk = lib.Baker('motorbike', tex=1024, orm=512, ao_dist=0.35, tinted=True, lod_tex=256)
    bk.add(*steered(build_moto(), MB_BAR, 0.34))
    return bk.finish(lod=lambda: steered(build_moto(lod=True), MB_BAR, 0.34), mid=MID)


PROPS = {'bike': scooter, 'motorbike': motorbike}
