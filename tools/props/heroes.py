"""
The two-wheelers one can ride: each a type of its own that is recognised from afar among the rows of ordinary ones.
Invented makes, real kinds: `racer` (a 650 twin built as a café racer, "Toofan"), `classic` (a 350 single of the old
British school, "Sarathi"), `retro` (a steel-bodied geared scooter of the seventies, "Chameli").

Vehicle frame as in two_wheelers.py (u forward, s left, z up). Where hands, feet and seats are goes into
src/render/chars/mounted.ts, axles, steering axis, lamps and plates into src/world/vehicleParts.ts and plates.ts.
"""
import math
from mathutils import Vector
import lib
from lib import V, Mat, Proj
import vlib
from vlib import curve, lin
from two_wheelers import ring_us, ring_sz, arc_part, wheel, plate_mat, shifted, steered, section_curve, materials


def top_curve(st, e=2.4):
    """(u, k) -> point on the upper side of the loft over the stations (u, width, z bottom, z top); k = -1 … 1 across"""
    S = sorted(st)
    W, B, T = (curve([(q[0], q[i]) for q in S]) for i in (1, 2, 3))

    def f(u, k):
        zb, zt, w = B(u), T(u), W(u)
        return V(u, k * w / 2, (zb + zt) / 2 + (zt - zb) / 2 * max(0.0, 1 - abs(k) ** e) ** (1 / e))
    return f


def flank(st, lo=2.7, hi=2.4):
    """(u, v) -> point on the side of the same loft, v = height 0 … 1; `sg` which side"""
    S = sorted(st)
    W, B, T = (curve([(q[0], q[i]) for q in S]) for i in (1, 2, 3))

    def f(u, v, sg):
        zb, zt, w = B(u), T(u), W(u)
        x = 2 * v - 1
        e = hi if x > 0 else lo
        return V(u, sg * w / 2 * max(0.0, 1 - abs(x) ** e) ** (1 / e), (zb + zt) / 2 + x * (zt - zb) / 2)
    return f


def body(name, st, mat, n=20, e=2.7, top_e=2.4, smooth=60):
    return lib.loft(name, [ring_sz(u, w, zb, zt, n=n, e=e, top_e=top_e) for u, w, zb, zt in st], mat, cap0=True, cap1=True, smooth_angle=smooth)


def pipe(name, pts, radii, mat, segs=14, smooth=60):
    """Round pipe whose thickness changes along it."""
    P = [Vector(p) for p in pts]
    secs = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        a = d.cross(V(0, 1, 0))
        a = a.normalized() if a.length > 1e-4 else V(0, 0, 1)
        b = d.cross(a).normalized()
        secs.append([p + (a * math.cos(t) + b * math.sin(t)) * radii[i] for t in [2 * math.pi * k / segs for k in range(segs)]])
    return lib.loft(name, secs, mat, cap0=True, cap1=True, smooth_angle=smooth)


def turned(name, prof, segs, mat, uc, s, z, out=1, smooth=40):
    """Something round that faces sideways: profile [(radius, outwards)]."""
    ob = lib.lathe(name, prof, segs, mat, axis='Z', cap=False, smooth_angle=smooth)
    ob.data.transform(lib.Matrix.Translation(V(uc, s, z)) @ lib.Matrix.Rotation(out * math.pi / 2, 4, 'Y'))
    vlib.orient(ob, V(uc, s - out * 0.2, z))
    return ob


def fender(name, uc, z, r0, w, a0, a1, mat, lining, n=16, deep=0.026, crown=0.018):
    """Mudguard over a wheel: its section is a flat bow with sides `deep` long."""
    g = lib.lathe(name, [(r0 - deep, -w), (r0 + crown * 0.35, -w * 0.97), (r0 + crown * 0.85, -w * 0.6), (r0 + crown, 0.0), (r0 + crown * 0.85, w * 0.6), (r0 + crown * 0.35, w * 0.97), (r0 - deep, w)], n, mat, axis='Z', cap=False, arc=(math.radians(270 - a1), math.radians(270 - a0)), smooth_angle=50)
    g.data.transform(lib.Matrix.Rotation(math.pi / 2, 4, 'Y'))
    lib.xform(g, loc=V(uc, 0, z))
    vlib.orient(g, V(uc, 0, z))
    vlib.thicken(g, 0.003, lining, mat, even=False)
    lib.smooth(g, 50)
    return g


def spoked(name, uc, r, width, rim_r, m, n=18, hub=0.045, hub_w=0.10, segs=28):
    """Wire wheel: tyre, polished rim, hub with flanges, `n` pairs of crossed spokes."""
    P = [lib.tyre(name + '_tyre', r, width, rim_r, m['tyre'], segs=segs, axis='X', loc=V(uc, 0, r), low=True)]
    hw = width / 2
    rim = lib.lathe(name + '_rim', [(rim_r + 0.008, -hw * 0.82), (rim_r + 0.002, -hw * 0.80), (rim_r - 0.010, -hw * 0.5), (rim_r - 0.006, 0.0), (rim_r - 0.010, hw * 0.5), (rim_r + 0.002, hw * 0.80), (rim_r + 0.008, hw * 0.82)], segs, m['chrome'], axis='Z', cap=False, smooth_angle=50)
    rim.data.transform(lib.Matrix.Rotation(math.pi / 2, 4, 'Y'))
    lib.xform(rim, V(uc, 0, r))
    vlib.orient(rim, V(uc, 0, r))
    bm = lib.bmesh.new()
    bm.from_mesh(rim.data)
    lib.bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(rim.data)
    bm.free()
    P.append(rim)
    P.append(lib.cyl(name + '_hub', hub * 0.72, hub_w, loc=V(uc, 0, r), mat=m['alu'], axis='X', segs=14))
    for sg in (-1, 1):
        P.append(lib.cyl(name + '_hub', hub, 0.008, loc=V(uc, sg * hub_w * 0.42, r), mat=m['alu'], axis='X', segs=16))
    for i in range(n):
        for sg in (-1, 1):
            a = 2 * math.pi * (i + (0.25 if sg > 0 else -0.25)) / n
            b = a + sg * (1 if i % 2 else -1) * 0.42
            P.append(lib.tube(name + '_wire', [V(uc + math.cos(a) * hub * 0.95, sg * hub_w * 0.40, r + math.sin(a) * hub * 0.95), V(uc + math.cos(b) * (rim_r - 0.006), sg * 0.004, r + math.sin(b) * (rim_r - 0.006))], 0.0021, 3, m['chrome'], cap=False))
    return P


def lamp_round(P, m, u, z, r, depth, shell, *, ring=None, peak=False, n=24):
    """Round head lamp that looks forward: shell, ring, lens with its bulb."""
    C = lambda k, uu: [V(uu, k * r * math.cos(t), z + k * r * math.sin(t)) for t in [2 * math.pi * i / n for i in range(n)]]
    P.append(lib.loft('head', [C(0.30, u - depth), C(0.66, u - depth * 0.92), C(0.90, u - depth * 0.62), C(1.0, u - depth * 0.25), C(1.0, u)], shell, cap0=True, cap1=False, smooth_angle=60))
    P.append(lib.loft('lampring', [C(1.0, u - 0.006), C(1.07, u), C(1.06, u + 0.012), C(0.93, u + 0.014)], ring or m['chrome'], cap0=False, cap1=False, smooth_angle=50))
    P.append(lib.loft('headlens', [C(0.94, u + 0.011), C(0.72, u + 0.024), C(0.40, u + 0.031)], m['lens'], cap0=False, cap1=True, smooth_angle=60))
    P.append(lib.cyl('bulb', r * 0.17, 0.005, loc=V(u + 0.033, 0, z), mat=m['refl'], axis='Y', segs=10))
    if peak:
        g = vlib.grid('peak', lambda a, k: V(u + 0.012 + 0.045 * k * max(0.0, math.sin(a)) ** 0.6, r * 1.08 * math.cos(a), z + r * 1.08 * math.sin(a)), lin(0.35, math.pi - 0.35, 10), [0.0, 1.0], m['chrome'], ref=V(u, 0, z), thick=0.003, even=False)
        P.append(g)


def hands(P, m, uf, zf, s0, s1, *, drop=0.004, back=0.012, grip='black'):
    """Grips with their flanges, levers, switches."""
    for sg in (-1, 1):
        P.append(lib.tube('grip', [V(uf, sg * s0, zf), V(uf - back, sg * s1, zf - drop)], 0.0172, 9, m[grip]))
        P.append(lib.cyl('grip', 0.023, 0.006, loc=V(uf, sg * (s0 + 0.002), zf), mat=m[grip], axis='X', segs=10))
        P.append(lib.tube('lever', [V(uf + 0.050, sg * (s0 - 0.018), zf + 0.006), V(uf + 0.060, sg * (s0 + 0.045), zf + 0.004), V(uf + 0.034, sg * (s1 - 0.01), zf - drop)], 0.0056, 6, m['silver']))
        P.append(lib.cyl('barend', 0.0085, 0.014, loc=V(uf + 0.034, sg * (s1 - 0.008), zf - drop), mat=m['silver'], axis='X', segs=6))
        P.append(lib.box('switch', (0.046, 0.040, 0.040), loc=V(uf + 0.006, sg * (s0 - 0.026), zf), mat=m['black'], bev=0.010))
        P.append(lib.tube('lever', [V(uf + 0.014, sg * (s0 - 0.030), zf), V(uf + 0.050, sg * (s0 - 0.022), zf + 0.006)], 0.010, 6, m['black']))


def round_mirror(P, m, c, r, arm, shell='black'):
    """Mirror at `c` on its arm (points up to it)."""
    P.append(lib.tube('stalk', [V(*p) for p in arm], 0.0055, 6, m[shell]))
    C = lambda k, du: [V(c[0] + du, c[1] + k * r * math.cos(t), c[2] + k * r * math.sin(t)) for t in [2 * math.pi * i / 16 for i in range(16)]]
    o = lib.loft('mirrorhead', [C(0.35, 0.020), C(0.80, 0.013), C(1.0, 0.0), C(1.0, -0.006)], m[shell], cap0=True, cap1=False, smooth_angle=60)
    vlib.orient(o, V(c[0] - 0.05, c[1], c[2]))
    P.append(o)
    g = lib.new_obj('mirrorglass', C(0.94, -0.0055), [tuple(range(16))], m['mirror'])
    vlib.orient(g, ('dir', V(-1, 0, 0)))
    P.append(g)


def fins(P, mat, c, size, n, gap, tilt, name='fin', t=0.006, taper=0.0):
    """Cooling fins of a standing cylinder; size (across, along), stacked along its axis."""
    rot = lib.Matrix.Rotation(tilt, 4, 'X')
    for k in range(n):
        q = 1 - taper * k / max(1, n - 1)
        o = lib.box(name, (size[0] * q, size[1] * q, t), mat=mat, bev=0.0015)
        o.data.transform(lib.Matrix.Translation(V(*c)) @ rot @ lib.Matrix.Translation(Vector((0, 0, k * gap))))
        P.append(o)


def standing(name, c, size, mat, tilt, at, bev=0.012, seg=2):
    o = lib.box(name, size, mat=mat, bev=bev, seg=seg)
    o.data.transform(lib.Matrix.Translation(V(*c)) @ lib.Matrix.Rotation(tilt, 4, 'X') @ lib.Matrix.Translation(Vector((0, 0, at))))
    return o


def lettering(name, f, box, text, h, view, ink, paper, *, font='arialblack', ref=V(0, 0, 0.5), out=0.0012, stretch=1.0, ppm=2600, slant=0.0, extra=None):
    """Words on a curved flank: a thin sheet over `f(u, v)` inside box (u0, v0, u1, v1), printed from the side."""
    u0, v0, u1, v1 = box
    g = vlib.offset(f, out, ref)
    pts = [g(a, b) for a in lin(u0, u1, 6) for b in lin(v0, v1, 4)]
    z0, z1 = min(p.z for p in pts) - 0.004, max(p.z for p in pts) + 0.004
    p = Proj(u0 - 0.004, u1 + 0.004, -0.5, 0.5, z0, z1)
    c = p.canvas(view, ppm, bg=paper)
    if extra:
        extra(c, (u0 + u1) / 2, (z0 + z1) / 2)
    c.text((u0 + u1) / 2, (z0 + z1) / 2, text, h, ink, font=font, stretch=stretch)
    mt = lib.proj_material(name, p, {view: c.save(name)}, sharp=1.0, uv_weight=3.0)
    return vlib.grid('badge', g, lin(u0, u1, 10), lin(v0, v1, 5), mt, ref=ref)


def mats(tag, over=None, lod=False):
    """Materials of two_wheelers.py with other ones put in."""
    m = materials(lod, tag)
    if not lod:
        m.update({k: (v() if callable(v) else v) for k, v in (over or {}).items()})
    return m


# ================================================================================================ the café racer
RA = dict(FW=0.705, RW=-0.700, FR=0.300, RR=0.312)
RA_TANK = [(0.352, 0.11, 0.842, 0.900), (0.335, 0.190, 0.812, 0.940), (0.285, 0.280, 0.784, 0.984), (0.205, 0.330, 0.768, 1.004), (0.110, 0.322, 0.760, 0.998), (0.030, 0.268, 0.758, 0.965), (-0.040, 0.212, 0.762, 0.915), (-0.090, 0.165, 0.772, 0.868)]
RA_SEAT = [(-0.050, 0.140, 0.788, 0.838), (-0.090, 0.212, 0.783, 0.856), (-0.180, 0.254, 0.779, 0.856), (-0.320, 0.262, 0.782, 0.858), (-0.440, 0.256, 0.790, 0.868), (-0.545, 0.238, 0.802, 0.882), (-0.590, 0.200, 0.812, 0.878)]
RA_TAIL = [(-0.480, 0.170, 0.752, 0.800), (-0.560, 0.226, 0.762, 0.862), (-0.620, 0.232, 0.772, 0.924), (-0.690, 0.212, 0.790, 0.940), (-0.770, 0.166, 0.818, 0.928), (-0.830, 0.110, 0.846, 0.908), (-0.858, 0.056, 0.864, 0.892)]


def build_racer(lod=False):
    w = lambda k: {'uv_weight': k}
    m = mats('ra', {
        'seat': lambda: lib.pbr('ra_tan', '#6b3a1d', 0.52, var=0.10, var_scale=90, rough_var=0.10, grime=0.25, grime_z=(0.7, 0.9), grime_col='#2a170c', **w(1.1)),
        'rim': lambda: lib.pbr('ra_bronze', '#8a5a22', 0.34, 0.75, var=0.04, grime=0.35, grime_z=(0.0, 0.5), **w(0.8)),
        'gold': lambda: lib.pbr('ra_gold', '#b07d22', 0.26, 0.85, var=0.03, **w(0.8)),
        'alu': lambda: lib.pbr('ra_case', '#3a3c3f', 0.42, 0.55, var=0.06, grime=0.4, grime_z=(0.05, 0.4), grime_col='#2b2620', **w(0.9)),
        'polish': lambda: lib.pbr('ra_polish', '#b9bcbf', 0.22, 0.9, var=0.04, **w(0.8)),
        'muffler': lambda: lib.pbr('ra_pipe', '#9a948c', 0.30, 0.9, var=0.09, var_scale=16, grime=0.3, grime_z=(0.1, 0.35), grime_col='#5a3d1e', **w(0.9)),
        'spring': lambda: lib.pbr('ra_coil', '#e0aa10', 0.34, 0.1, stripes=(2, 0.021, 0.52, '#111111'), **w(0.9)),
        'cream': lambda: lib.solid('ra_cream', '#e9e3d2', 0.24), 'line': lambda: lib.solid('ra_line', '#141414', 0.25),
        'disc': lambda: lib.pbr('ra_disc', '#8d9093', 0.30, 0.9, var=0.05, **w(0.6)),
    }, lod)
    paint, black = m['paint'], m['black']
    FW, RW, FR, RR = RA['FW'], RA['RW'], RA['FR'], RA['RR']
    P = []
    if lod:
        pick = lambda st, k: [st[i] for i in k]
        P.append(body('tank', pick(RA_TANK, (0, 2, 3, 5, 7)), paint, n=8))
        P.append(body('seat', pick(RA_SEAT, (0, 2, 5)), m['seat'], n=6))
        P.append(body('tail', pick(RA_TAIL, (0, 2, 3, 6)), paint, n=6))
        for uc, r, wd in ((FW, FR, 0.112), (RW, RR, 0.155)):
            P.append(lib.cyl('w', r, wd, loc=V(uc, 0, r), mat=m['tyre'], axis='X', segs=12))
        P.append(arc_part('fguard', FW, FR, FR + 0.014, FR + 0.026, 0.11, 40, 125, 3, paint, lip=0.004))
        P.append(lib.box('lengine', (0.36, 0.36, 0.28), loc=V(0.04, 0, 0.365), mat=paint))
        P.append(lib.box('lcyl', (0.33, 0.20, 0.24), loc=V(0.16, 0, 0.60), mat=paint, rot=(math.radians(-9), 0, 0)))
        for sg in (-1, 1):
            P.append(lib.box('lfork', (0.05, 0.05, 0.68), loc=V(0.562, sg * 0.105, 0.610), mat=paint, rot=(math.radians(-24), 0, 0)))
            P.append(lib.box('lmuff', (0.10, 0.66, 0.10), loc=V(-0.53, sg * 0.19, 0.295), mat=paint, rot=(math.radians(-15), 0, 0)))
            P.append(lib.box('lpipe', (0.05, 0.10, 0.44), loc=V(0.34, sg * 0.125, 0.43), mat=paint))
            P.append(lib.box('lmirror', (0.09, 0.02, 0.09), loc=V(0.345, sg * 0.405, 1.035), mat=paint))
        P.append(lib.box('lbar', (0.72, 0.04, 0.03), loc=V(0.375, 0, 0.965), mat=paint))
        P.append(lib.cyl('llamp', 0.092, 0.15, loc=V(0.52, 0, 0.890), mat=paint, axis='Y', segs=10))
        P.append(lib.box('lswing', (0.24, 0.52, 0.05), loc=V(-0.44, 0, 0.335), mat=paint))
        P.append(lib.box('lplate', (0.20, 0.03, 0.12), loc=V(-0.935, 0, 0.600), mat=paint))
        return P

    # ---- tank with knee pads, stripe down the middle, name; seat in quilted leather; hump behind it
    tank, tail = flank(RA_TANK), flank(RA_TAIL)
    P.append(body('tank', RA_TANK, paint, n=28))
    P.append(body('seat', RA_SEAT, m['seat'], n=18, e=2.4, top_e=3.4))
    P.append(body('tail', RA_TAIL, paint, n=20))
    tt, ts, tl = top_curve(RA_TANK), top_curve(RA_SEAT, 3.4), top_curve(RA_TAIL)
    for f, a, b, half in ((tt, 0.315, -0.070, 1.0), (tl, -0.615, -0.845, 1.15)):
        ref = V((a + b) / 2, 0, 0.8)
        P.append(vlib.ribbon('stripe', lambda u, k, f=f: f(u, k), [(u, 0.0) for u in lin(a, b, 12)], 0.060 * half, m['cream'], ref=ref, out=0.0016))
        for k in (-1, 1):
            WT = lambda u, f=f: 2 * abs(f(u, 1.0).x)
            P.append(vlib.ribbon('stripe', lambda u, q, f=f, k=k: f(u, k * 0.043 * half / (WT(u) / 2)), [(u, 0.0) for u in lin(a, b, 12)], 0.007, m['line'], ref=ref, out=0.0018))
    for i in range(9):                                              # stitching
        u = -0.125 - i * 0.050
        P.append(vlib.ribbon('seam', ts, [(u, k) for k in lin(-0.93, 0.93, 10)], 0.0042, m['gap'], ref=V(u, 0, 0.7), out=0.0008))
    for sg in (-1, 1):
        t = lambda a, b, sg=sg: tank(a, b, sg)
        rf = V(0.12, 0, 0.86)
        pad = [(0.120, 0.16), (0.095, 0.46), (0.030, 0.62), (-0.045, 0.60), (-0.070, 0.40), (-0.050, 0.17)]
        P.append(vlib.panel('kneepad', vlib.offset(t, 0.004, rf), vlib.rounded(pad, 0.03, 3), [], black, step=(0.03, 0.12), ref=rf, thick=0.006))
        P.append(vlib.ribbon('stripe', t, [(u, 0.30 + 0.10 * (u - 0.12) / 0.2) for u in lin(0.322, 0.132, 6)], 0.0055, m['cream'], ref=rf, out=0.0016, step=0.03))
        view = 'L' if sg > 0 else 'R'
        P.append(lettering(f'ra_name{view}', t, (0.118, 0.47, 0.292, 0.66), 'TOOFAN', 0.026, view, Mat('#efe9d8', 0.25), Mat('#e9e9e6', 0.24, 0, 1.0), ref=rf, font='/System/Library/Fonts/Supplemental/Arial Black.ttf', stretch=1.05))
        q = lambda a, b, sg=sg: tail(a, b, sg)
        P.append(vlib.ribbon('stripe', q, [(u, 0.42) for u in lin(-0.575, -0.815, 8)], 0.0055, m['cream'], ref=V(-0.69, 0, 0.84), out=0.0016, step=0.03))
    P.append(lib.lathe('filler', [(0.036, -0.004), (0.036, 0.008), (0.030, 0.012), (0.012, 0.013), (0.0, 0.013)], 18, m['polish'], axis='Z', loc=V(0.215, 0, 1.003), cap=False))

    # ---- engine: two cylinders side by side, fins, polished covers
    cc = [(0.268, 0.200, 0.290, 0.430), (0.250, 0.262, 0.252, 0.470), (0.190, 0.290, 0.216, 0.508), (-0.060, 0.290, 0.212, 0.520), (-0.150, 0.270, 0.240, 0.512), (-0.200, 0.215, 0.280, 0.470)]
    P.append(body('crankcase', cc, m['alu'], n=20, e=5.0, top_e=5.0, smooth=35))
    gearbox = [(-0.105, 0.220, 0.470, 0.545), (-0.140, 0.235, 0.440, 0.580), (-0.185, 0.215, 0.430, 0.575), (-0.205, 0.160, 0.450, 0.545)]
    P.append(body('crankcase', gearbox, m['alu'], n=12, e=4.0, top_e=4.0, smooth=35))
    for sg, pts in ((-1, [(0.100, 0.405), (0.055, 0.468), (-0.035, 0.478), (-0.125, 0.435), (-0.150, 0.360), (-0.120, 0.272), (-0.030, 0.226), (0.062, 0.240), (0.108, 0.300)]),
                    (1, [(0.190, 0.390), (0.140, 0.450), (0.060, 0.455), (0.000, 0.415), (-0.110, 0.440), (-0.165, 0.390), (-0.160, 0.310), (-0.100, 0.275), (0.000, 0.268), (0.060, 0.240), (0.150, 0.252), (0.192, 0.310)])):
        pts = vlib.rounded(pts, 0.03, 3)
        for d0, d1, k in ((0.130, 0.170, 1.0), (0.170, 0.182, 0.93)):
            cu, cz = sum(q[0] for q in pts) / len(pts), sum(q[1] for q in pts) / len(pts)
            o = lib.prism('cover', [(-(cu + (a - cu) * k), cz + (b - cz) * k) for a, b in pts], 'X', sg * d0, sg * d1, m['alu'], bev=0.005, seg=1)
            P.append(o)
    for k in range(5):
        P.append(lib.box('rib', (0.20, 0.010, 0.016), loc=V(0.215 - k * 0.026, 0, 0.214 - 0.002 * k), mat=m['alu'], bev=0.003))
    tilt = math.radians(11)
    base = (0.110, 0.0, 0.500)
    fins(P, black, (0.114, 0.0, 0.510), (0.330, 0.205), 8, 0.0205, tilt)
    P.append(standing('barrel', base, (0.285, 0.155, 0.20), black, tilt, 0.095))
    P.append(standing('chead', base, (0.318, 0.190, 0.060), m['alu'], tilt, 0.200))
    P.append(standing('chead', base, (0.300, 0.150, 0.036), m['polish'], tilt, 0.244, bev=0.014))
    for s in (-0.075, 0.075):
        P.append(standing('chead', (base[0], s, base[2]), (0.085, 0.165, 0.016), m['alu'], tilt, 0.266, bev=0.006))
    P.append(turned('clutch', [(0.112, -0.020), (0.112, 0.016), (0.100, 0.030), (0.062, 0.034), (0.058, 0.028), (0.0, 0.028)], 24, m['polish'], -0.015, -0.186, 0.350, -1))
    P.append(turned('magneto', [(0.096, -0.020), (0.096, 0.014), (0.086, 0.028), (0.052, 0.033), (0.048, 0.027), (0.0, 0.027)], 24, m['polish'], 0.085, 0.186, 0.350, 1))
    P.append(turned('sprocketcover', [(0.070, -0.02), (0.070, 0.010), (0.058, 0.020), (0.0, 0.022)], 18, m['alu'], -0.105, 0.172, 0.365, 1))
    for a in range(6):
        t = 2 * math.pi * a / 6 + 0.3
        P.append(lib.cyl('nut', 0.006, 0.006, loc=V(-0.015 + math.cos(t) * 0.103, -0.212, 0.350 + math.sin(t) * 0.103), mat=m['steel'], axis='X', segs=6))
    for s in (-0.072, 0.072):                                       # throttle bodies, their filters
        P.append(lib.tube('carb', [V(0.050, s, 0.660), V(-0.045, s, 0.690)], 0.030, 10, m['steel']))
        P.append(pipe('filter', [V(-0.045, s, 0.690), V(-0.060, s, 0.694), V(-0.125, s * 1.1, 0.708), V(-0.135, s * 1.1, 0.710)], [0.030, 0.040, 0.034, 0.022], black, segs=12))
    P.append(lib.box('cooler', (0.215, 0.026, 0.105), loc=V(0.318, 0, 0.640), mat=m['fins'], rot=(math.radians(-12), 0, 0), bev=0.006))
    P.append(lib.box('sump', (0.17, 0.20, 0.05), loc=V(0.07, 0, 0.198), mat=m['alu'], bev=0.014))

    # ---- two pipes, two megaphones
    for sg in (-1, 1):
        ex = [V(0.235, sg * 0.082, 0.655), V(0.330, sg * 0.100, 0.625), V(0.388, sg * 0.122, 0.500), V(0.345, sg * 0.142, 0.290), V(0.185, sg * 0.168, 0.196), V(-0.060, sg * 0.184, 0.196), V(-0.235, sg * 0.190, 0.218)]
        P.append(lib.tube('header', lib.fillet(ex, 0.09, 4), 0.0205, 12, m['muffler']))
        P.append(lib.cyl('header', 0.030, 0.012, loc=V(0.245, sg * 0.084, 0.654), mat=m['polish'], axis='Y', segs=14, rot=(math.radians(-15), 0, 0)))
        d = V(-0.62, sg * 0.014, 0.172)
        o = V(-0.225, sg * 0.190, 0.217)
        P.append(pipe('muffler', [o + d * k for k in (0.0, 0.05, 0.14, 0.50, 0.90, 0.97, 1.0)], [0.022, 0.026, 0.036, 0.050, 0.058, 0.055, 0.046], m['muffler'], segs=18))
        P.append(pipe('tip', [o + d * 0.985, o + d * 1.004], [0.044, 0.040], m['gap'], segs=14))
        P.append(pipe('clamp', [o + d * 0.035, o + d * 0.075], [0.030, 0.032], m['polish'], segs=14))
        P.append(lib.tube('hanger', [o + d * 0.62 + V(0, 0, 0.045), V(-0.47, sg * 0.145, 0.520), V(-0.40, sg * 0.115, 0.735)], 0.0085, 6, black))

    # ---- frame: twin tubes over the engine, cradle under it, seat rails; box swing arm, yellow springs
    for sg in (-1, 1):
        P.append(lib.tube('frame', lib.fillet([V(0.398, sg * 0.030, 0.890), V(0.200, sg * 0.120, 0.765), V(-0.060, sg * 0.125, 0.745), V(-0.175, sg * 0.125, 0.610), V(-0.190, sg * 0.120, 0.330)], 0.08), 0.0185, 9, black))
        P.append(lib.tube('down', lib.fillet([V(0.392, sg * 0.028, 0.800), V(0.318, sg * 0.100, 0.600), V(0.300, sg * 0.120, 0.260), V(0.180, sg * 0.120, 0.180), V(-0.130, sg * 0.120, 0.180), V(-0.190, sg * 0.120, 0.300)], 0.07), 0.0165, 8, black))
        P.append(lib.tube('subframe', lib.fillet([V(-0.060, sg * 0.115, 0.750), V(-0.420, sg * 0.110, 0.762), V(-0.700, sg * 0.080, 0.800)], 0.06), 0.0135, 7, black))
        P.append(lib.tube('subframe', [V(-0.180, sg * 0.118, 0.520), V(-0.430, sg * 0.110, 0.755)], 0.0125, 7, black))
        arm = [ring_sz(u, 0.030, z - h, z + h, n=8, e=5) for u, z, h in ((-0.155, 0.362, 0.026), (-0.240, 0.358, 0.030), (-0.560, 0.330, 0.026), (-0.740, 0.312, 0.022), (-0.765, 0.310, 0.014))]
        P.append(lib.loft('swing', shifted(arm, sg * 0.118), m['polish'], cap0=True, cap1=True, smooth_angle=40))
        a, b = V(-0.585, sg * 0.150, 0.345), V(-0.455, sg * 0.138, 0.748)
        ax = math.atan2(0.130, 0.403)
        P.append(lib.cyl('spring', 0.030, 0.230, loc=a + (b - a) * 0.52, mat=m['spring'], axis='Z', segs=12, rot=(-ax, 0, 0)))
        P.append(lib.cyl('damper', 0.0165, 0.13, loc=a + (b - a) * 0.17, mat=m['polish'], axis='Z', segs=10, rot=(-ax, 0, 0)))
        P.append(lib.cyl('damper', 0.022, 0.030, loc=a + (b - a) * 0.84, mat=black, axis='Z', segs=10, rot=(-ax, 0, 0)))
        P.append(lib.cyl('reservoir', 0.019, 0.110, loc=a + (b - a) * 0.70 + V(-0.052, sg * 0.006, 0), mat=m['gold'], axis='Z', segs=12, rot=(-ax, 0, 0)))
        # round number boards
        c = V(-0.270, sg * 0.1285, 0.648)
        pr = Proj(c.y * -1 - 0.09, c.y * -1 + 0.09, -0.5, 0.5, c.z - 0.09, c.z + 0.09)
        cv = pr.canvas('L' if sg > 0 else 'R', 2400, bg=Mat('#e9e3d2', 0.3))
        cv.ellipse(-c.y, c.z, 0.082, 0.082, Mat('#141414', 0.3))
        cv.ellipse(-c.y, c.z, 0.076, 0.076, Mat('#e9e3d2', 0.3))
        cv.text(-c.y, c.z, '27', 0.082, Mat('#141414', 0.3), font='impact')
        nm = f'ra_board{"L" if sg > 0 else "R"}'
        P.append(turned('board', [(0.083, -0.012), (0.083, 0.004), (0.078, 0.008), (0.0, 0.010)], 24, lib.proj_material(nm, pr, {'L' if sg > 0 else 'R': cv.save(nm)}, sharp=2.0, uv_weight=2.2), -c.y, c.x, c.z, sg))
    P.append(lib.tube('necktube', [V(0.452, 0, 0.775), V(0.392, 0, 0.912)], 0.031, 12, black))
    P.append(lib.box('gusset', (0.050, 0.12, 0.055), loc=V(0.365, 0, 0.800), mat=black, bev=0.012, rot=(math.radians(20), 0, 0)))
    P.append(lib.box('battery', (0.15, 0.17, 0.17), loc=V(-0.270, 0, 0.650), mat=black, bev=0.02))
    P.append(lib.cyl('pivot', 0.020, 0.290, loc=V(-0.180, 0, 0.362), mat=m['steel'], axis='X', segs=10))
    # chain
    P.append(turned('sprocket', [(0.108, -0.003), (0.108, 0.003), (0.085, 0.004), (0.060, 0.004)], 30, m['disc'], RW, 0.088, RR, 1))
    for z0, z1 in ((0.405, RR + 0.104), (0.325, RR - 0.104)):
        P.append(lib.tube('chain', [V(-0.110, 0.090, z0), V(RW, 0.090, z1)], 0.0075, 4, m['gap']))
    P.append(lib.box('chainguard', (0.030, 0.36, 0.010), loc=V(-0.440, 0.096, 0.434), mat=black, bev=0.003, rot=(math.radians(1), 0, 0)))

    # ---- wheels, discs, guards
    P += wheel('fw', FW, FR, 0.112, 0.217, m, spokes=7, pair=0.11, segs=30)
    P += wheel('rw', RW, RR, 0.155, 0.217, m, spokes=7, pair=0.11, segs=30)
    for nm, uc, r, hw in (('fw', FW, FR, 0.125), ('rw', RW, RR, 0.165)):
        P.append(lib.cyl(nm + '_hub', 0.046, hw, loc=V(uc, 0, r), mat=m['rim'], axis='X', segs=16))
        P.append(lib.cyl('nut', 0.014, 0.255 if nm == 'fw' else 0.290, loc=V(uc, 0, r), mat=m['steel'], axis='X', segs=8))
    for s in (-0.078, 0.078):
        sg = 1 if s > 0 else -1
        P.append(turned('fdisc', [(0.096, -0.0025), (0.154, -0.0025), (0.156, 0.0), (0.154, 0.0025), (0.096, 0.0025)], 30, m['disc'], FW, s, FR, sg))
        P.append(lib.cyl('fw_hub', 0.100, 0.004, loc=V(FW, s * 0.93, FR), mat=m['rim'], axis='X', segs=20))
        P.append(lib.box('fcaliper', (0.040, 0.055, 0.105), loc=V(0.580, s * 1.06, 0.342), mat=m['gold'], bev=0.012, seg=2, rot=(math.radians(14), 0, 0)))
    P.append(turned('rdisc', [(0.070, -0.0025), (0.118, -0.0025), (0.118, 0.0025), (0.070, 0.0025)], 26, m['disc'], RW, -0.092, RR, -1))
    P.append(lib.box('rcaliper', (0.034, 0.080, 0.046), loc=V(-0.600, -0.101, 0.392), mat=m['gold'], bev=0.010))
    P.append(fender('fguard', FW, FR, FR + 0.014, 0.066, 42, 128, paint, black, n=12, deep=0.018))
    for sg in (-1, 1):
        P.append(lib.tube('stay', [V(0.650, sg * 0.072, 0.400), V(0.700, sg * 0.060, FR + 0.320)], 0.0055, 5, black))
    P.append(fender('hugger', RW, RR, RR + 0.016, 0.084, 62, 128, black, black, n=8, deep=0.008))
    # tail tidy with the plate, lamp under the hump
    P.append(lib.tube('platearm', lib.fillet([V(-0.700, 0, 0.785), V(-0.840, 0, 0.740), V(-0.915, 0, 0.660)], 0.05), 0.013, 7, black))
    plate = lib.box('plate', (0.20, 0.008, 0.10), loc=V(-0.938, 0, 0.600), mat=None, rot=(math.radians(-16), 0, 0))
    lib.set_material(plate, plate_mat('ra_plate_m', 'KA 05\nTF 0650', 0.20, 0.10, -0.938, 0.600, 'B'))
    P.append(plate)
    P.append(lib.box('platelamp', (0.050, 0.030, 0.018), loc=V(-0.932, 0, 0.664), mat=black, bev=0.005))
    P.append(vlib.pad('taillamp', (0.105, 0.030, 0.030), V(-0.852, 0, 0.876), m['red'], r=0.012))
    for sg in (-1, 1):
        P.append(lib.tube('indarm', [V(-0.790, sg * 0.060, 0.842), V(-0.800, sg * 0.125, 0.836)], 0.006, 5, black))
        P.append(vlib.pad('tailind', (0.040, 0.050, 0.030), V(-0.802, sg * 0.140, 0.836), m['amber'], r=0.012))

    # ---- fork: gold legs, two clamps; lamp, little screen, clip-ons, one clock
    up = lambda t, s: V(0.700 - 0.4067 * t, s, FR + 0.9135 * t)
    for sg in (-1, 1):
        s = sg * 0.106
        P.append(lib.tube('forklow', [up(-0.030, s), up(0.10, s)], 0.0255, 10, m['silver'], r_end=0.0225))
        P.append(lib.tube('fork', [up(0.08, s), up(0.26, s)], 0.0205, 10, m['chrome']))
        P.append(lib.tube('forkup', [up(0.235, s), up(0.705, s)], 0.0280, 12, m['gold']))
        P.append(lib.tube('forkup', [up(0.228, s), up(0.246, s)], 0.0305, 12, black))
        P.append(lib.cyl('forkcap', 0.017, 0.014, loc=up(0.711, s), mat=m['polish'], axis='Z', segs=10, rot=(math.radians(-24), 0, 0)))
    for t, h in ((0.46, 0.036), (0.68, 0.026)):
        c = up(t, 0)
        P.append(lib.box('yoke', (0.275, 0.078, h), loc=c + V(-0.012, 0, 0), mat=black, bev=0.012, seg=2, rot=(math.radians(-24), 0, 0)))
    lamp_round(P, m, 0.580, 0.890, 0.090, 0.145, black, ring=m['polish'])
    for sg in (-1, 1):
        P.append(lib.box('lampear', (0.010, 0.120, 0.040), loc=V(0.495, sg * 0.096, 0.880), mat=black, bev=0.004, rot=(math.radians(8), 0, 0)))
    scr = lambda x, k: V(0.588 - 0.145 * k - 0.085 * (x / 0.135) ** 2 - 0.02 * k * k, x * (1 - 0.30 * k * k), 0.965 + 0.150 * k - 0.055 * (x / 0.135) ** 2)
    P.append(vlib.grid('cowl', scr, lin(-0.135, 0.135, 12), lin(0, 0.52, 4), paint, ref=V(0.40, 0, 0.93), thick=0.004, lining=black, even=False))
    P.append(vlib.grid('visor', scr, lin(-0.135, 0.135, 12), lin(0.52, 1, 3), m['glass'], ref=V(0.40, 0, 0.93), thick=0.003, even=False))
    P.append(vlib.ribbon('cowledge', scr, [(x, 0.52) for x in lin(-0.128, 0.128, 10)], 0.008, m['cream'], ref=V(0.40, 0, 0.93), out=0.0025))
    clk = lib.Matrix.Translation(V(0.440, 0, 0.990)) @ lib.Matrix.Rotation(math.radians(34), 4, 'X')
    for nm, prof, mt in (('clocks', [(0.0, -0.035), (0.034, -0.030), (0.046, -0.010), (0.048, 0.006), (0.043, 0.008)], black), ('dial', [(0.044, 0.005), (0.0, 0.006)], lib.solid('ra_face', '#dcd8c8', 0.35))):
        o = lib.lathe(nm, prof, 20, mt, axis='Z', cap=False, smooth_angle=40)
        o.data.transform(clk)
        vlib.orient(o, clk @ Vector((0, 0, -0.2)) if nm == 'dial' else clk @ Vector((0, 0, 0.0)))
        P.append(o)
    for sg in (-1, 1):
        P.append(lib.tube('bar', lib.fillet([V(0.428, sg * 0.106, 0.915), V(0.405, sg * 0.165, 0.962), V(0.385, sg * 0.240, 0.970), V(0.345, sg * 0.372, 0.962)], 0.03, 3), 0.011, 8, black))
        round_mirror(P, m, (0.318, sg * 0.412, 1.036), 0.044, [(0.342, sg * 0.374, 0.962), (0.336, sg * 0.394, 0.975), (0.326, sg * 0.408, 1.000)])
        P.append(lib.tube('indarm', [V(0.520, sg * 0.085, 0.845), V(0.520, sg * 0.138, 0.840)], 0.006, 5, black))
        P.append(vlib.pad('ind', (0.040, 0.050, 0.030), V(0.520, sg * 0.150, 0.840), m['amber'], r=0.012))
    hands(P, m, 0.374, 0.968, 0.262, 0.366, back=0.030, drop=0.005)
    P.append(lib.tube('cable', [V(0.440, 0.16, 0.970), V(0.520, 0.07, 1.000), V(0.420, 0.040, 0.860), V(0.150, 0.060, 0.730)], 0.0045, 5, m['cable']))
    P.append(lib.tube('cable', [V(0.440, -0.16, 0.970), V(0.515, -0.09, 0.960), V(0.520, -0.110, 0.700), V(0.590, -0.098, 0.420)], 0.0045, 5, m['cable']))
    # ---- rear-set pegs, levers, stand
    for sg in (-1, 1):
        P.append(lib.box('pegplate', (0.010, 0.110, 0.120), loc=V(-0.235, sg * 0.143, 0.352), mat=m['polish'], bev=0.004, rot=(math.radians(18), 0, 0)))
        P.append(lib.tube('peg', [V(-0.235, sg * 0.145, 0.325), V(-0.240, sg * 0.255, 0.328)], 0.0125, 8, m['silver']))
        P.append(lib.tube('ppeg', [V(-0.470, sg * 0.145, 0.470), V(-0.480, sg * 0.240, 0.474)], 0.0115, 7, black))
        P.append(lib.tube('pedal', [V(-0.235, sg * 0.168, 0.322), V(-0.115, sg * 0.178, 0.312), V(-0.112, sg * 0.222, 0.312)], 0.0065, 6, m['silver']))
    P.append(lib.tube('sidestand', [V(-0.090, 0.135, 0.190), V(-0.190, 0.262, 0.038)], 0.0105, 7, black))
    P.append(lib.box('standfoot', (0.052, 0.036, 0.008), loc=V(-0.193, 0.268, 0.033), mat=black))
    return P


RA_BAR = ('grip', 'barend', 'lever', 'switch', 'stalk', 'mirror', 'fw', 'fguard', 'fork', 'lampring', 'dial', 'clocks', 'head', 'bulb', 'yoke', 'cowl', 'visor', 'bar', 'ind', 'fdisc', 'fcaliper', 'stay', 'nut', 'lampear',
          'lfork', 'lbar', 'llamp', 'lmirror', 'w')
MID = dict(ratio=0.20, error=0.010, keep='ind|lamp|plate|taillamp|tailind|mirrorhead|mirrorglass|headlens|stripe|badge|board|gold',
           drop='seam|lever|barend|switch|cable|nut|hanger|stay|clamp|pedal|pegplate|platearm|platelamp|cowledge|bulb|tip|sump|rcaliper|carb|filter|sidestand|standfoot|pivot|sprocket|chain|stalk|dial|indarm')


def baked(name, build, bar, mid):
    bk = lib.Baker(name, tex=1024, orm=1024, ao_dist=0.35, tinted=True, lod_tex=256)
    bk.add(*steered(build(), bar, 0.34))
    r = bk.finish(lod=lambda: steered(build(lod=True), bar, 0.34), mid=mid)
    for k in ('', '_mid', '_lod'):
        lib.pack(lib.os.path.join(lib.OUT, f'{name}{k}.glb'))
    return r


# ================================================================================================ the 350 single
CA = dict(FW=0.690, RW=-0.670, FR=0.322, RR=0.316)
CA_TANK = [(0.372, 0.085, 0.836, 0.886), (0.352, 0.165, 0.806, 0.922), (0.300, 0.245, 0.778, 0.962), (0.215, 0.292, 0.764, 0.984), (0.110, 0.288, 0.760, 0.978), (0.010, 0.240, 0.762, 0.944), (-0.065, 0.176, 0.768, 0.900), (-0.118, 0.110, 0.780, 0.858)]


def saddle(P, m, name, u0, u1, w0, w1, z, sag=0.018, h=0.055, mat='seat', rim='piping'):
    """Sprung saddle: narrow in front, wide behind, a little hollow, piping along its edge."""
    L = u0 - u1
    st = [(0.0, 0.45, -0.012, 0.018), (0.05, 0.72, -0.020, 0.032), (0.22, 0.90, -0.026, 0.040 - sag * 0.4), (0.50, 1.0, -0.028, 0.040 - sag), (0.78, 1.0, -0.028, 0.044 - sag * 0.3), (0.94, 0.90, -0.024, 0.044), (1.0, 0.62, -0.012, 0.028)]
    W = lambda k: w0 + (w1 - w0) * min(1.0, max(0.0, k / 0.62)) ** 1.3
    q = [(u0 - k * L, W(k) * a, z + lo, z + hi * h / 0.055) for k, a, lo, hi in st]
    P.append(body(name, q, m[mat], n=18, e=2.6, top_e=3.2))
    F = flank(q, 2.6, 3.2)
    for sg in (-1, 1):
        P.append(vlib.ribbon('seam', lambda u, v, sg=sg: F(u, v, sg), [(u, 0.52) for u in lin(u0 - 0.05 * L, u1 + 0.05 * L, 12)], 0.0075, m[rim], ref=V((u0 + u1) / 2, 0, z), out=0.0016, step=0.03))
    return q


def build_classic(lod=False):
    w = lambda k: {'uv_weight': k}
    m = mats('ca', {
        'seat': lambda: lib.pbr('ca_hide', '#2c1a10', 0.50, var=0.12, var_scale=80, rough_var=0.10, grime=0.3, grime_z=(0.75, 0.88), grime_col='#120a06', **w(1.0)),
        'piping': lambda: lib.solid('ca_piping', '#b9a27a', 0.55),
        'alu': lambda: lib.pbr('ca_case', '#8d8f90', 0.38, 0.75, var=0.07, grime=0.45, grime_z=(0.10, 0.42), grime_col='#3d352b', **w(0.9)),
        'polish': lambda: lib.pbr('ca_polish', '#c6c8ca', 0.18, 0.95, var=0.03, **w(0.8)),
        'chrome': lambda: lib.pbr('ca_plating', '#d2d3d5', 0.15, 1.0, var=0.03, grime=0.25, grime_z=(0.05, 0.45), grime_col='#5b4a38', **w(0.8)),
        'gold': lambda: lib.solid('ca_goldline', '#c79a34', 0.30, 0.3),
        'iron': lambda: lib.pbr('ca_iron', '#232425', 0.62, 0.2, var=0.08, grime=0.3, grime_z=(0.3, 0.6), **w(0.7)),
        'spring': lambda: lib.pbr('ca_coil', '#c9cbcd', 0.25, 0.9, stripes=(2, 0.019, 0.45, '#1b1b1b'), **w(0.9)),
    }, lod)
    paint, black, chrome = m['paint'], m['black'], m['chrome']
    FW, RW, FR, RR = CA['FW'], CA['RW'], CA['FR'], CA['RR']
    P = []
    if lod:
        pick = lambda st, k: [st[i] for i in k]
        P.append(body('tank', pick(CA_TANK, (0, 2, 4, 7)), paint, n=8))
        P.append(body('seat', [(-0.095, 0.10, 0.800, 0.850), (-0.24, 0.27, 0.795, 0.856), (-0.38, 0.27, 0.795, 0.862)], m['seat'], n=6))
        P.append(body('seat', [(-0.50, 0.18, 0.800, 0.850), (-0.60, 0.23, 0.795, 0.860), (-0.72, 0.22, 0.795, 0.862)], m['seat'], n=6))
        for uc, r, wd in ((FW, FR, 0.085), (RW, RR, 0.095)):
            P.append(lib.cyl('w', r, wd, loc=V(uc, 0, r), mat=m['tyre'], axis='X', segs=12))
        P.append(arc_part('fguard', FW, FR, FR + 0.020, FR + 0.042, 0.13, 25, 165, 4, paint, lip=0.03))
        P.append(arc_part('rguard', RW, RR, RR + 0.024, RR + 0.052, 0.17, 22, 165, 4, paint, lip=0.05))
        P.append(lib.box('lengine', (0.27, 0.37, 0.28), loc=V(0.01, 0, 0.350), mat=paint))
        P.append(lib.box('lcyl', (0.17, 0.19, 0.25), loc=V(0.085, 0, 0.610), mat=paint))
        P.append(lib.box('lbox', (0.30, 0.25, 0.22), loc=V(-0.265, 0, 0.600), mat=paint))
        P.append(lib.box('lmuff', (0.085, 0.70, 0.085), loc=V(-0.60, -0.170, 0.290), mat=paint, rot=(math.radians(-3), 0, 0)))
        P.append(lib.box('lpipe', (0.045, 0.06, 0.42), loc=V(0.28, -0.085, 0.45), mat=paint, rot=(math.radians(-14), 0, 0)))
        for sg in (-1, 1):
            P.append(lib.box('lfork', (0.055, 0.055, 0.66), loc=V(0.555, sg * 0.098, 0.640), mat=paint, rot=(math.radians(-24), 0, 0)))
            P.append(lib.box('lmirror', (0.10, 0.02, 0.09), loc=V(0.335, sg * 0.370, 1.185), mat=paint))
        P.append(lib.box('lguard', (0.50, 0.03, 0.03), loc=V(0.375, 0, 0.520), mat=paint))
        P.append(lib.box('lbar', (0.70, 0.05, 0.035), loc=V(0.330, 0, 1.055), mat=paint))
        P.append(body('head', [(0.380, 0.13, 0.890, 0.990), (0.500, 0.19, 0.840, 1.010), (0.560, 0.18, 0.835, 1.005)], paint, n=6))
        P.append(lib.box('lplate', (0.20, 0.05, 0.14), loc=V(-1.005, 0, 0.560), mat=paint))
        return P

    # ---- tank: chromed cheeks edged in gold, name, knee rubbers, a cap with its chain of pinstripes
    tank = flank(CA_TANK)
    P.append(body('tank', CA_TANK, paint, n=28))
    rf = V(0.14, 0, 0.86)
    for sg in (-1, 1):
        t = lambda a, b, sg=sg: tank(a, b, sg)
        cheek = vlib.rounded([(0.325, 0.50), (0.285, 0.70), (0.170, 0.76), (0.075, 0.66), (0.085, 0.36), (0.190, 0.22), (0.300, 0.26)], 0.045, 4)
        P.append(vlib.panel('cheek', vlib.offset(t, 0.0016, rf), cheek, [], chrome, step=(0.03, 0.12), ref=rf))
        P.append(vlib.ribbon('stripe', t, cheek + cheek[:1], 0.0055, m['gold'], ref=rf, out=0.0026, step=0.03))
        P.append(vlib.ribbon('stripe', t, [(0.345, 0.62), (0.300, 0.84), (0.170, 0.90), (0.050, 0.80), (-0.060, 0.62)], 0.0038, m['gold'], ref=rf, out=0.0016, step=0.03))
        pad = vlib.rounded([(0.062, 0.24), (0.056, 0.56), (-0.020, 0.58), (-0.062, 0.46), (-0.052, 0.25)], 0.03, 3)
        P.append(vlib.panel('kneepad', vlib.offset(t, 0.004, rf), pad, [], black, step=(0.03, 0.12), ref=rf, thick=0.007))
        view = 'L' if sg > 0 else 'R'
        P.append(lettering(f'ca_name{view}', t, (0.112, 0.38, 0.272, 0.60), 'Sarathi', 0.030, view, Mat('#c79a34', 0.3, 0.3), Mat('#7d1013', 0.24), ref=rf, font='/System/Library/Fonts/Supplemental/Brush Script.ttf', out=0.0032))
    P.append(lib.lathe('filler', [(0.034, -0.004), (0.036, 0.010), (0.030, 0.018), (0.012, 0.021), (0.0, 0.021)], 18, chrome, axis='Z', loc=V(0.215, 0, 0.983), cap=False))

    # ---- two sprung saddles
    saddle(P, m, 'seat', -0.080, -0.390, 0.130, 0.275, 0.815)
    saddle(P, m, 'seat', -0.490, -0.735, 0.190, 0.235, 0.812, sag=0.010)
    for u, s0 in ((-0.345, 0.085), (-0.560, 0.070), (-0.685, 0.070)):
        for sg in (-1, 1):
            P.append(lib.cyl('coil', 0.021, 0.085, loc=V(u, sg * s0, 0.742), mat=m['spring'], axis='Z', segs=10))
    P.append(lib.tube('strap', [*lib.fillet([V(-0.440, 0.112, 0.735), V(-0.442, 0.100, 0.884), V(-0.442, -0.100, 0.884), V(-0.440, -0.112, 0.735)], 0.045, 4)], 0.0085, 7, chrome))

    # ---- engine: tall iron-and-alloy single, round polished primary case, pushrod tubes
    cc = [(0.190, 0.150, 0.300, 0.420), (0.165, 0.215, 0.245, 0.470), (0.080, 0.235, 0.215, 0.498), (-0.040, 0.235, 0.215, 0.500), (-0.120, 0.215, 0.235, 0.500), (-0.160, 0.160, 0.285, 0.470)]
    P.append(body('crankcase', cc, m['alu'], n=20, e=4.0, top_e=4.0, smooth=40))
    for sg, pts in ((1, [(0.165, 0.335), (0.145, 0.420), (0.070, 0.455), (-0.010, 0.425), (-0.100, 0.440), (-0.185, 0.400), (-0.210, 0.320), (-0.170, 0.245), (-0.080, 0.225), (0.000, 0.245), (0.075, 0.222), (0.145, 0.260)]),
                    (-1, [(0.130, 0.330), (0.105, 0.420), (0.090, 0.505), (0.020, 0.520), (-0.020, 0.455), (-0.110, 0.450), (-0.175, 0.405), (-0.185, 0.310), (-0.130, 0.245), (0.000, 0.225), (0.090, 0.250)])):
        pts = vlib.rounded(pts, 0.035, 3)
        cu, cz = sum(q[0] for q in pts) / len(pts), sum(q[1] for q in pts) / len(pts)
        for d0, d1, k in ((0.095, 0.148, 1.0), (0.148, 0.163, 0.90)):
            P.append(lib.prism('cover', [(-(cu + (a - cu) * k), cz + (b - cz) * k) for a, b in pts], 'X', sg * d0, sg * d1, m['polish'], bev=0.006, seg=2))
        for a, b in pts[::4]:
            P.append(lib.cyl('nut', 0.0055, 0.006, loc=V(cu + (a - cu) * 0.945, sg * 0.150, cz + (b - cz) * 0.945), mat=m['steel'], axis='X', segs=6))
    base = (0.085, 0.0, 0.495)
    fins(P, m['iron'], (base[0], 0.0, 0.508), (0.178, 0.190), 9, 0.0175, 0.0, t=0.0052)
    P.append(standing('barrel', base, (0.122, 0.130, 0.17), m['iron'], 0.0, 0.080))
    fins(P, m['alu'], (base[0], 0.0, 0.668), (0.190, 0.205), 3, 0.0185, 0.0, t=0.006, name='hfin')
    P.append(standing('chead', base, (0.135, 0.150, 0.080), m['alu'], 0.0, 0.195))
    for du in (-0.046, 0.046):
        P.append(standing('chead', (base[0] + du, 0.0, base[2]), (0.120, 0.070, 0.034), m['polish'], 0.0, 0.246, bev=0.013))
    for du in (-0.030, 0.022):
        P.append(lib.cyl('pushrod', 0.0105, 0.165, loc=V(base[0] + du, -0.086, 0.580), mat=chrome, axis='Z', segs=10))
    P.append(lib.tube('carb', [V(0.010, 0.0, 0.690), V(-0.070, 0.0, 0.700)], 0.024, 10, m['steel']))
    P.append(lib.cyl('carb', 0.027, 0.095, loc=V(-0.060, 0.0, 0.680), mat=m['alu'], axis='Z', segs=12))
    P.append(pipe('filter', [V(-0.080, 0, 0.700), V(-0.085, 0, 0.700), V(-0.170, 0, 0.690)], [0.030, 0.046, 0.046], black, segs=12))
    for s in (1, -1):
        P.append(turned('roundel', [(0.030, -0.004), (0.030, 0.003), (0.024, 0.0055), (0.0, 0.0065)], 16, m['iron'] if s < 0 else chrome, -0.095 if s > 0 else -0.080, s * 0.163, 0.345, s))
    P.append(lib.tube('kick', lib.fillet([V(-0.140, -0.165, 0.360), V(-0.150, -0.205, 0.370), V(-0.265, -0.210, 0.510), V(-0.268, -0.265, 0.515)], 0.02, 3), 0.0095, 7, chrome))

    # ---- exhaust on the right: swept header, long silencer with a tapered end
    ex = [V(0.165, -0.020, 0.690), V(0.235, -0.050, 0.675), V(0.315, -0.082, 0.560), V(0.300, -0.110, 0.340), V(0.190, -0.155, 0.236), V(-0.080, -0.176, 0.226), V(-0.260, -0.176, 0.240)]
    P.append(lib.tube('header', lib.fillet(ex, 0.10, 5), 0.0200, 12, chrome))
    P.append(pipe('headflange', [V(0.165, -0.022, 0.690), V(0.186, -0.032, 0.686)], [0.034, 0.030], m['polish'], segs=14))
    o, d = V(-0.250, -0.176, 0.239), V(-0.720, -0.006, 0.062)
    P.append(pipe('muffler', [o + d * k for k in (0.0, 0.04, 0.16, 0.30, 0.74, 0.90, 0.985, 1.0)], [0.022, 0.026, 0.041, 0.046, 0.046, 0.034, 0.020, 0.018], chrome, segs=18))
    P.append(pipe('tip', [o + d * 0.99, o + d * 1.003], [0.0155, 0.0145], m['gap'], segs=12))

    # ---- frame: single down tube, painted black; boxes under the saddle
    P.append(lib.tube('necktube', [V(0.452, 0, 0.765), V(0.386, 0, 0.915)], 0.030, 12, black))
    P.append(lib.tube('down', lib.fillet([V(0.418, 0, 0.800), V(0.245, 0, 0.420), V(0.190, 0, 0.300)], 0.05), 0.0200, 9, black))
    P.append(lib.tube('frame', lib.fillet([V(0.400, 0, 0.880), V(0.200, 0, 0.775), V(-0.100, 0, 0.770), V(-0.200, 0, 0.640), V(-0.205, 0, 0.300)], 0.07), 0.0190, 9, black))
    for sg in (-1, 1):
        P.append(lib.tube('subframe', lib.fillet([V(-0.110, sg * 0.030, 0.765), V(-0.260, sg * 0.105, 0.740), V(-0.620, sg * 0.112, 0.735), V(-0.880, sg * 0.108, 0.640)], 0.06), 0.0125, 7, black))
        P.append(lib.tube('subframe', [V(-0.200, sg * 0.060, 0.330), V(-0.620, sg * 0.118, 0.730)], 0.0115, 7, black))
        arm = [ring_sz(u, 0.026, z - h, z + h, n=8, e=4) for u, z, h in ((-0.170, 0.345, 0.020), (-0.420, 0.334, 0.022), (-0.700, 0.318, 0.020), (-0.725, 0.316, 0.012))]
        P.append(lib.loft('swing', shifted(arm, sg * 0.100), black, cap0=True, cap1=True, smooth_angle=40))
        a, b = V(-0.630, sg * 0.128, 0.345), V(-0.560, sg * 0.128, 0.700)
        ax = math.atan2(0.070, 0.355)
        P.append(lib.cyl('spring', 0.027, 0.150, loc=a + (b - a) * 0.42, mat=m['spring'], axis='Z', segs=12, rot=(-ax, 0, 0)))
        P.append(lib.cyl('damper', 0.0305, 0.140, loc=a + (b - a) * 0.80, mat=chrome, axis='Z', segs=12, rot=(-ax, 0, 0)))
        P.append(lib.cyl('damper', 0.016, 0.07, loc=a + (b - a) * 0.10, mat=m['steel'], axis='Z', segs=8, rot=(-ax, 0, 0)))
        # tool box, its gold line and lock
        pts = vlib.rounded([(-0.130, 0.700), (-0.365, 0.700), (-0.400, 0.620), (-0.330, 0.510), (-0.190, 0.505), (-0.140, 0.590)], 0.045, 4)
        cu, cz = -0.262, 0.612
        P.append(lib.prism('toolbox', [(-a, b) for a, b in pts], 'X', sg * 0.030, sg * 0.118, paint, bev=0.012, seg=2))
        face = lambda a, b, sg=sg: V(a, sg * 0.118, b)
        P.append(vlib.ribbon('stripe', face, [(cu + (a - cu) * 0.80, cz + (b - cz) * 0.80) for a, b in pts + pts[:1]], 0.0045, m['gold'], ref=V(cu, 0, cz), out=0.0012))
        P.append(turned('lock', [(0.011, -0.002), (0.011, 0.004), (0.0, 0.005)], 12, chrome, cu, sg * 0.118, 0.672, sg))
        view = 'L' if sg > 0 else 'R'
        P.append(lettering(f'ca_350{view}', face, (-0.325, 0.575, -0.205, 0.640), '350', 0.040, view, Mat('#c79a34', 0.3, 0.3), Mat('#e9e9e6', 0.24, 0, 1.0), ref=V(cu, 0, cz), font='/System/Library/Fonts/Supplemental/Georgia Bold.ttf', out=0.0012))
    P.append(lib.box('battery', (0.055, 0.15, 0.12), loc=V(-0.270, 0, 0.610), mat=black))
    P.append(lib.cyl('pivot', 0.018, 0.235, loc=V(-0.190, 0, 0.345), mat=m['steel'], axis='X', segs=10))
    # chain in its case on the left
    case = [(-0.130, 0.300), (-0.130, 0.420), (RW, RR + 0.085), (RW - 0.070, RR + 0.055), (RW - 0.088, RR), (RW - 0.070, RR - 0.055), (RW, RR - 0.085)]
    P.append(lib.prism('chaincase', [(-a, b) for a, b in vlib.rounded(case, 0.02, 2)], 'X', 0.066, 0.088, black, bev=0.006, seg=1))
    # the guard for the saree, on the left like everywhere here
    for z in (0.640, 0.420):
        P.append(lib.tube('saree', [V(-0.470, 0.150, z), V(-0.860, 0.150, z - 0.02)], 0.0065, 6, chrome))
    for k in range(5):
        P.append(lib.tube('saree', [V(-0.500 - k * 0.085, 0.150, 0.636), V(-0.500 - k * 0.085, 0.150, 0.418)], 0.0048, 5, chrome))
    # leg guard: a loop each side of the engine
    gl = []
    for sg in (1, -1):
        gl.append(lib.fillet([V(0.335, sg * 0.016, 0.700), V(0.350, sg * 0.190, 0.680), V(0.345, sg * 0.262, 0.560), V(0.330, sg * 0.240, 0.380), V(0.255, sg * 0.030, 0.330)], 0.07, 4))
        P.append(lib.tube('legguard', gl[-1], 0.0125, 8, chrome))

    # ---- wire wheels, drums, deep mudguards
    P += spoked('fw', FW, FR, 0.085, 0.245, m, n=16)
    P += spoked('rw', RW, RR, 0.095, 0.236, m, n=16)
    P.append(turned('fw_drum', [(0.090, -0.050), (0.090, 0.000), (0.078, 0.012), (0.030, 0.018), (0.0, 0.018)], 22, m['polish'], FW, 0.028, FR, 1))
    P.append(turned('fw_drum', [(0.092, -0.010), (0.092, 0.010), (0.060, 0.016), (0.0, 0.018)], 22, m['alu'], FW, -0.030, FR, -1))
    P.append(turned('rw_drum', [(0.088, -0.040), (0.088, 0.010), (0.070, 0.020), (0.0, 0.022)], 22, m['alu'], RW, -0.040, RR, -1))
    for uc, r, ww in ((FW, FR, 0.235), (RW, RR, 0.270)):
        P.append(lib.cyl('nut', 0.012, ww, loc=V(uc, 0, r), mat=m['steel'], axis='X', segs=8))
    P.append(fender('fguard', FW, FR, FR + 0.022, 0.066, 24, 168, paint, black, n=20, deep=0.046, crown=0.020))
    P.append(fender('rguard', RW, RR, RR + 0.028, 0.086, 20, 168, paint, black, n=20, deep=0.070, crown=0.024))
    for uc, zc, r, a0, a1 in ((FW, FR, FR + 0.0425, 26, 166), (RW, RR, RR + 0.0525, 46, 136)):
        pt = lambda a, k, uc=uc, zc=zc, r=r: V(uc + math.cos(math.radians(a)) * r, k, zc + math.sin(math.radians(a)) * r)
        for q in (-0.030, 0.030):
            P.append(vlib.ribbon('stripe', pt, [(a, q * (1 if uc > 0 else 1.25)) for a in lin(a0, a1, 18)], 0.0045, m['gold'], ref=V(uc, 0, zc), out=0.0010, step=8.0))
    for sg in (-1, 1):
        for a in (30, 62):
            t = math.radians(a)
            P.append(lib.tube('stay', [V(FW, sg * 0.100, FR), V(FW - math.cos(t) * (FR + 0.006), sg * 0.071, FR + math.sin(t) * (FR + 0.006))], 0.0052, 5, chrome))
        t = math.radians(150)
        P.append(lib.tube('stay', [V(FW, sg * 0.100, FR), V(FW - math.cos(t) * (FR + 0.006), sg * 0.071, FR + math.sin(t) * (FR + 0.006))], 0.0052, 5, chrome))
        P.append(lib.tube('rstay', [V(RW, sg * 0.120, RR), V(RW - 0.300, sg * 0.092, RR + 0.150)], 0.0062, 5, black))
    # plate on the front mudguard, the way old ones had it; lamp and plate behind
    bu, bz = RW - math.cos(math.radians(38)) * 0.395, RR + math.sin(math.radians(38)) * 0.395
    P.append(body('lamphouse', [(bu + 0.030, 0.075, 0.535, 0.660), (bu - 0.015, 0.085, 0.530, 0.650), (bu - 0.040, 0.075, 0.545, 0.640)], black, n=12, e=3.5, top_e=3.5))
    P.append(pipe('taillamp', [V(bu - 0.036, 0, 0.607), V(bu - 0.058, 0, 0.607), V(bu - 0.068, 0, 0.607)], [0.032, 0.030, 0.018], m['red'], segs=14))
    pz = 0.478
    plate = lib.box('plate', (0.20, 0.008, 0.10), loc=V(bu - 0.045, 0, pz), mat=None, rot=(math.radians(-12), 0, 0))
    lib.set_material(plate, plate_mat('ca_plate_m', 'KA 02\nS 1965', 0.20, 0.10, bu - 0.045, pz, 'B'))
    P.append(plate)
    for sg in (-1, 1):
        P.append(lib.tube('indarm', [V(bu + 0.010, sg * 0.030, 0.560), V(bu + 0.000, sg * 0.135, 0.560)], 0.0065, 6, chrome))
        P.append(pipe('tailind', [V(bu + 0.016, sg * 0.145, 0.560), V(bu - 0.010, sg * 0.145, 0.560), V(bu - 0.022, sg * 0.145, 0.560)], [0.020, 0.024, 0.014], m['amber'], segs=12))

    # ---- fork in painted shrouds, nacelle with its two little pilot lamps, wide bars
    up = lambda t, s: V(0.690 - 0.4067 * t, s, FR + 0.9135 * t)
    for sg in (-1, 1):
        s = sg * 0.098
        P.append(lib.tube('forklow', [up(-0.025, s), up(0.14, s)], 0.0270, 12, m['polish'], r_end=0.0240))
        P.append(lib.tube('forklow', [up(0.14, s), up(0.255, s)], 0.0240, 12, m['polish']))
        P.append(lib.tube('fork', [up(0.25, s), up(0.32, s)], 0.0185, 10, chrome))
        P.append(lib.tube('forkup', [up(0.305, s), up(0.60, s)], 0.0310, 12, paint))
        P.append(lib.tube('forkup', [up(0.298, s), up(0.316, s)], 0.0330, 12, chrome))
    P.append(lib.box('yoke', (0.245, 0.072, 0.030), loc=up(0.43, 0), mat=paint, bev=0.011, seg=2, rot=(math.radians(-24), 0, 0)))
    nac = [(0.352, 0.120, 0.920, 0.985), (0.372, 0.190, 0.880, 1.006), (0.430, 0.236, 0.845, 1.022), (0.500, 0.222, 0.832, 1.018), (0.556, 0.196, 0.832, 1.010)]
    P.append(body('headshell', nac, paint, n=24, e=2.3, top_e=2.3))
    lamp_round(P, m, 0.556, 0.921, 0.086, 0.06, paint, ring=chrome, peak=True)
    for sg in (-1, 1):
        P.append(pipe('headpilot', [V(0.515, sg * 0.078, 0.998), V(0.545, sg * 0.080, 0.998), V(0.552, sg * 0.080, 0.998)], [0.018, 0.019, 0.016], chrome, segs=12))
        P.append(pipe('headlens', [V(0.550, sg * 0.080, 0.998), V(0.558, sg * 0.080, 0.998)], [0.0155, 0.009], m['lens'], segs=12))
    clk = lib.Matrix.Translation(V(0.428, 0, 1.016)) @ lib.Matrix.Rotation(math.radians(14), 4, 'X')
    for nm, prof, mt in (('clocks', [(0.049, -0.010), (0.049, 0.006), (0.044, 0.009), (0.041, 0.006)], chrome), ('dial', [(0.042, 0.005), (0.0, 0.006)], lib.solid('ca_face', '#d9d4c2', 0.3))):
        o = lib.lathe(nm, prof, 20, mt, axis='Z', cap=False, smooth_angle=40)
        o.data.transform(clk)
        vlib.orient(o, clk @ Vector((0, 0, -0.2)))
        P.append(o)
    for sg in (-1, 1):
        P.append(lib.tube('bar', lib.fillet([V(0.405, 0, 1.030), V(0.405, sg * 0.090, 1.034), V(0.400, sg * 0.185, 1.085), V(0.330, sg * 0.270, 1.088), V(0.272, sg * 0.375, 1.068)], 0.05, 4), 0.0112, 9, chrome))
        round_mirror(P, m, (0.300, sg * 0.372, 1.205), 0.050, [(0.326, sg * 0.285, 1.088), (0.332, sg * 0.305, 1.130), (0.316, sg * 0.365, 1.165)], 'chrome')
        P.append(lib.tube('indarm2', [V(0.480, sg * 0.100, 0.865), V(0.480, sg * 0.155, 0.862)], 0.0065, 6, chrome))
        P.append(pipe('ind', [V(0.458, sg * 0.165, 0.862), V(0.490, sg * 0.165, 0.862), V(0.504, sg * 0.165, 0.862)], [0.018, 0.024, 0.014], m['amber'], segs=12))
    hands(P, m, 0.318, 1.0845, 0.288, 0.372, back=0.045, drop=0.016)
    P.append(lib.tube('cable', lib.fillet([V(0.365, 0.24, 1.090), V(0.470, 0.15, 1.075), V(0.520, 0.125, 0.900), V(0.640, 0.090, 0.420)], 0.07, 4), 0.0045, 5, m['cable']))
    P.append(lib.tube('cable', lib.fillet([V(0.365, -0.24, 1.090), V(0.450, -0.14, 1.070), V(0.380, -0.060, 0.800), V(0.030, -0.030, 0.720)], 0.07, 4), 0.0045, 5, m['cable']))
    # ---- pegs, levers, stand, horn
    for sg in (-1, 1):
        P.append(lib.tube('peg', [V(0.000, sg * 0.120, 0.262), V(-0.005, sg * 0.275, 0.266)], 0.0160, 8, black))
        P.append(lib.tube('ppeg', [V(-0.430, sg * 0.110, 0.400), V(-0.435, sg * 0.255, 0.404)], 0.0135, 7, black))
        P.append(lib.tube('pedal', lib.fillet([V(-0.035, sg * 0.180, 0.290), V(0.120, sg * 0.190, 0.282), V(0.126, sg * 0.236, 0.284)], 0.02, 3), 0.0075, 6, chrome))
    P.append(pipe('horn', [V(0.300, 0.050, 0.620), V(0.318, 0.052, 0.620), V(0.326, 0.053, 0.620)], [0.030, 0.042, 0.040], chrome, segs=16))
    P.append(lib.tube('sidestand', [V(-0.060, 0.115, 0.225), V(-0.150, 0.262, 0.038)], 0.0105, 7, black))
    P.append(lib.box('standfoot', (0.052, 0.036, 0.008), loc=V(-0.153, 0.268, 0.033), mat=black))
    return P


CA_BAR = ('grip', 'barend', 'lever', 'switch', 'stalk', 'mirror', 'fw', 'fguard', 'fork', 'lampring', 'dial', 'clocks', 'headshell', 'headpilot', 'headlens', 'head', 'bulb', 'peak', 'yoke', 'bar', 'ind', 'stay', 'nut', 'stripe_f',
          'lfork', 'lbar', 'lmirror', 'w')


# ================================================================================================ the steel scooter
SA = dict(FW=0.600, RW=-0.590, FR=0.226, RR=0.226)
SA_BODY = [(-0.045, 0.205, 0.262, 0.560), (-0.075, 0.262, 0.262, 0.665), (-0.140, 0.290, 0.268, 0.712), (-0.300, 0.300, 0.330, 0.722), (-0.480, 0.296, 0.455, 0.720), (-0.660, 0.280, 0.478, 0.708), (-0.780, 0.246, 0.440, 0.680), (-0.870, 0.180, 0.420, 0.625), (-0.905, 0.100, 0.440, 0.575)]
SA_COWL = [(-0.235, 0.020, 0.420, 0.480), (-0.255, 0.060, 0.375, 0.545), (-0.310, 0.108, 0.312, 0.606), (-0.420, 0.146, 0.262, 0.640), (-0.550, 0.158, 0.244, 0.648), (-0.690, 0.148, 0.258, 0.634), (-0.800, 0.116, 0.300, 0.596), (-0.870, 0.066, 0.362, 0.542), (-0.892, 0.022, 0.415, 0.490)]
SA_S = 0.158
# the legshield from above its foot: (z, u in the middle, half width)
SA_SHIELD = [(0.262, 0.335, 0.196), (0.300, 0.368, 0.228), (0.380, 0.392, 0.262), (0.500, 0.404, 0.276), (0.620, 0.410, 0.270), (0.740, 0.412, 0.242), (0.820, 0.410, 0.200), (0.872, 0.404, 0.130)]


def build_retro(lod=False):
    w = lambda k: {'uv_weight': k}
    m = mats('re', {
        'seat': lambda: lib.pbr('re_hide', '#5b1f16', 0.48, var=0.08, var_scale=90, rough_var=0.10, grime=0.25, grime_z=(0.7, 0.8), grime_col='#1d0a07', **w(1.0)),
        'piping': lambda: lib.solid('re_piping', '#e6dfca', 0.5), 'cream': lambda: lib.solid('re_cream', '#ece5d0', 0.24),
        'chrome': lambda: lib.pbr('re_plating', '#d2d3d5', 0.15, 1.0, var=0.03, grime=0.25, grime_z=(0.05, 0.45), grime_col='#5b4a38', **w(0.8)),
        'rim': lambda: lib.pbr('re_wheel', '#e4ddc8', 0.35, 0.0, var=0.03, grime=0.55, grime_z=(0.0, 0.35), grime_col='#6e5c45', **w(0.8)),
        'white': lambda: lib.pbr('re_wall', '#d9d3c4', 0.75, var=0.05, grime=0.6, grime_z=(0.0, 0.25), grime_col='#7a6a55', **w(0.8)),
    }, lod)
    paint, black, chrome, cream = m['paint'], m['black'], m['chrome'], m.get('cream', m['paint'])
    FW, RW, FR, RR = SA['FW'], SA['RW'], SA['FR'], SA['RR']
    Zs = [q[0] for q in SA_SHIELD]
    SU, SW = curve([(q[0], q[1]) for q in SA_SHIELD]), curve([(q[0], q[2]) for q in SA_SHIELD])
    shield = lambda k, z: V(SU(z) - 0.095 * abs(k) ** 2.2, k * SW(z), z)
    P = []
    if lod:
        pick = lambda st, k: [st[i] for i in k]
        P.append(body('body', pick(SA_BODY, (0, 2, 4, 6, 8)), paint, n=8))
        for sg in (-1, 1):
            P.append(lib.loft('cowl', shifted([ring_sz(u, ww, a, b, n=8, e=2.3, top_e=2.3) for u, ww, a, b in pick(SA_COWL, (0, 2, 4, 6, 8))], sg * SA_S), paint, cap0=True, cap1=True, smooth_angle=60))
            P.append(lib.box('lmirror', (0.10, 0.02, 0.09), loc=V(0.345, sg * 0.335, 1.150), mat=paint))
        P.append(body('seat', [(-0.040, 0.20, 0.722, 0.775), (-0.160, 0.28, 0.718, 0.794), (-0.700, 0.26, 0.716, 0.800), (-0.745, 0.18, 0.722, 0.775)], m['seat'], n=6))
        P.append(vlib.grid('shield', shield, lin(-1, 1, 4), [0.262, 0.38, 0.62, 0.872], paint, ref=V(0.0, 0, 0.55), thick=0.02, even=False))
        P.append(lib.box('floor', (0.40, 0.44, 0.045), loc=V(0.135, 0, 0.255), mat=paint))
        for uc, r, wd in ((FW, FR, 0.090), (RW, RR, 0.090)):
            P.append(lib.cyl('w', r, wd, loc=V(uc, 0, r), mat=m['tyre'], axis='X', segs=12))
        P.append(arc_part('fguard', FW, FR, FR + 0.018, FR + 0.045, 0.135, 12, 158, 4, paint, lip=0.07))
        P.append(lib.box('steer', (0.12, 0.10, 0.42), loc=V(0.455, 0, 0.700), mat=paint, rot=(math.radians(-14), 0, 0)))
        P.append(body('head', [(0.300, 0.12, 0.930, 1.005), (0.400, 0.20, 0.895, 1.020), (0.500, 0.15, 0.895, 1.015)], paint, n=6))
        P.append(lib.box('lbar', (0.66, 0.05, 0.04), loc=V(0.345, 0, 0.990), mat=paint))
        P.append(lib.box('lplate', (0.20, 0.03, 0.12), loc=V(-0.925, 0, 0.395), mat=paint))
        P.append(lib.box('lrack', (0.22, 0.20, 0.02), loc=V(-0.850, 0, 0.765), mat=paint))
        return P

    # ---- body: spine with the two bulging cowls, each edged in chrome, air slots on them
    P.append(body('body', SA_BODY, paint, n=24, e=3.0, top_e=3.2))
    F = flank(SA_COWL, 2.3, 2.3)
    for sg in (-1, 1):
        secs = [ring_sz(u, ww, a, b, n=24, e=2.3, top_e=2.3) for u, ww, a, b in SA_COWL]
        P.append(lib.loft('cowl', shifted(secs, sg * SA_S), paint, cap0=True, cap1=True, smooth_angle=60))
        side = lambda u, v, sg=sg: F(u, v, sg) + V(0, sg * SA_S, 0)
        rf = V(-0.56, sg * SA_S, 0.45)
        P.append(vlib.ribbon('stripe', side, [(u, 0.50 - 0.05 * math.sin((u + 0.24) * 4.2)) for u in lin(-0.262, -0.868, 16)], 0.016, cream, ref=rf, out=0.0016, step=0.03))
        for k in (-1, 1):
            P.append(vlib.ribbon('trim', side, [(u, 0.50 - 0.05 * math.sin((u + 0.24) * 4.2) + k * 0.030) for u in lin(-0.262, -0.868, 16)], 0.0045, chrome, ref=rf, out=0.0030, step=0.03))
        for i in range(6):
            P.append(vlib.ribbon('slot', side, [(-0.480 - i * 0.030, v) for v in lin(0.64, 0.80, 4)], 0.0115, m['gap'], ref=rf, out=0.0012))
        # crash bar round the cowl
        bar = lib.fillet([V(-0.215, sg * 0.110, 0.300), V(-0.250, sg * 0.230, 0.330), V(-0.400, sg * 0.262, 0.360), V(-0.640, sg * 0.262, 0.370), V(-0.820, sg * 0.226, 0.360), V(-0.890, sg * 0.090, 0.360)], 0.06, 4)
        P.append(lib.tube('crashbar', bar, 0.0105, 8, chrome))
    # seat for two with piping, strap across it, grab rail and rack behind
    seat = [(-0.028, 0.150, 0.716, 0.752), (-0.046, 0.220, 0.712, 0.778), (-0.110, 0.272, 0.710, 0.796), (-0.260, 0.290, 0.708, 0.792), (-0.400, 0.290, 0.708, 0.800), (-0.560, 0.284, 0.706, 0.808), (-0.690, 0.262, 0.706, 0.806), (-0.738, 0.214, 0.708, 0.790), (-0.754, 0.150, 0.714, 0.764)]
    P.append(body('seat', seat, m['seat'], n=20, e=3.0, top_e=3.6))
    S, sf = top_curve(seat, 3.6), flank(seat, 3.0, 3.6)
    for sg in (-1, 1):
        P.append(vlib.ribbon('seam', lambda u, v, sg=sg: sf(u, v, sg), [(u, 0.80) for u in lin(-0.055, -0.730, 18)], 0.0085, m['piping'], ref=V(-0.39, 0, 0.74), out=0.0020, step=0.03))
    for i in range(10):
        u = -0.115 - i * 0.058
        P.append(vlib.ribbon('seam', S, [(u, k) for k in lin(-0.80, 0.80, 9)], 0.0040, m['gap'], ref=V(u, 0, 0.7), out=0.0008))
    P.append(vlib.ribbon('strap', S, [(-0.385, k) for k in lin(-1.0, 1.0, 14)], 0.026, black, ref=V(-0.385, 0, 0.7), out=0.0050))
    rack = lib.fillet([V(-0.700, 0.120, 0.700), V(-0.790, 0.125, 0.768), V(-0.960, 0.110, 0.772), V(-0.960, -0.110, 0.772), V(-0.790, -0.125, 0.768), V(-0.700, -0.120, 0.700)], 0.04, 3)
    P.append(lib.tube('rack', rack, 0.0085, 7, chrome))
    for s in (-0.055, 0.0, 0.055):
        P.append(lib.tube('rack', [V(-0.795, s, 0.772), V(-0.958, s, 0.775)], 0.0060, 6, chrome))
    P.append(lib.tube('rack', [V(-0.795, 0.122, 0.768), V(-0.795, -0.122, 0.768)], 0.0060, 6, chrome))

    # ---- legshield with a chrome edge, cream inside, glove box, floor with rubber strips, tunnel in the middle
    P.append(vlib.grid('shield', shield, lin(-1, 1, 16), lin(Zs[0], Zs[-1], 12), paint, ref=V(0.0, 0, 0.55), thick=0.010, lining=cream, even=False))
    edge = [shield(-1, z) for z in lin(Zs[0], Zs[-1], 12)] + [shield(k, Zs[-1]) for k in lin(-0.8, 0.8, 7)] + [shield(1, z) for z in reversed(lin(Zs[0], Zs[-1], 12))]
    P.append(lib.tube('edge', edge, 0.0085, 6, chrome))
    front = [(0.505, 0.500, 0.066), (0.530, 0.538, 0.094), (0.620, 0.524, 0.106), (0.760, 0.492, 0.110), (0.845, 0.470, 0.104), (0.872, 0.448, 0.080)]
    nose = [ring_us(u1, SU(z) - 0.004, ww, z, n=14, e_front=2.6) for z, u1, ww in front]
    P.append(lib.loft('nose', nose, paint, cap0=True, cap1=True, smooth_angle=60))
    NF = curve([(z, u) for z, u, _ in front])
    for i in range(6):
        z = 0.600 + i * 0.015
        P.append(lib.box('grille', (0.052, 0.014, 0.0060), loc=V(NF(z) - 0.0055, 0, z), mat=m['gap'], bev=0.001))
    P.append(lib.box('glovebox', (0.330, 0.100, 0.190), loc=V(0.330, 0, 0.660), mat=cream, bev=0.030, seg=2))
    P.append(lib.box('gloveline', (0.290, 0.004, 0.006), loc=V(0.279, 0, 0.690), mat=m['gap']))
    P.append(lib.cyl('lock', 0.010, 0.008, loc=V(0.279, 0, 0.715), mat=chrome, axis='Y', segs=10))
    fl = [(0.345, 0.390, 0.246, 0.272), (0.300, 0.430, 0.236, 0.268), (0.120, 0.440, 0.232, 0.266), (-0.040, 0.420, 0.232, 0.266), (-0.110, 0.300, 0.236, 0.266)]
    P.append(body('floor', fl, paint, n=14, e=6, top_e=6))
    tun = [(0.365, 0.110, 0.260, 0.430), (0.290, 0.105, 0.258, 0.330), (0.160, 0.100, 0.256, 0.292), (-0.020, 0.100, 0.256, 0.292), (-0.070, 0.130, 0.256, 0.340)]
    P.append(body('tunnel', tun, paint, n=12, e=3.5, top_e=3.0))
    for sg in (-1, 1):
        for i, s in enumerate((0.075, 0.108, 0.141, 0.174)):
            P.append(lib.box('strip', (0.014, 0.290 - 0.02 * i, 0.007), loc=V(0.125, sg * s, 0.2685), mat=black, bev=0.002))
    P.append(lib.box('pedal', (0.045, 0.060, 0.012), loc=V(0.215, -0.085, 0.300), mat=black, bev=0.004, rot=(math.radians(-24), 0, 0)))
    for view, sg in (('F', 1),):                                    # the name across the shield
        f = lambda a, b: shield(a / SW(b), b)
        g = vlib.offset(f, 0.0016, V(0.0, 0, 0.55))
        pr = Proj(-0.5, 0.5, 0.060, 0.230, 0.700, 0.775)
        c = pr.canvas('F', 2400, bg=Mat('#e9e9e6', 0.24, 0, 1.0))
        c.text(0.145, 0.738, 'Chameli', 0.040, Mat('#ece5d0', 0.24), font='/System/Library/Fonts/Supplemental/Brush Script.ttf')
        P.append(vlib.grid('badge', g, lin(0.072, 0.216, 8), lin(0.706, 0.768, 4), lib.proj_material('re_name', pr, {'F': c.save('re_name')}, sharp=1.0, uv_weight=3.0), ref=V(0.0, 0, 0.55)))

    # ---- wheels in two halves with white walls; engine lump and silencer under the right cowl
    for nm, uc, r in (('fw', FW, FR), ('rw', RW, RR)):
        P.append(lib.tyre(nm + '_tyre', r, 0.090, 0.132, m['tyre'], segs=26, axis='X', loc=V(uc, 0, r), low=True))
        P.append(lib.lathe(nm + '_rim', [(0.0, -0.022), (0.060, -0.024), (0.075, -0.010), (0.112, -0.012), (0.124, -0.034), (0.136, -0.036), (0.136, 0.036), (0.124, 0.034), (0.112, 0.012), (0.075, 0.010), (0.060, 0.024), (0.0, 0.022)], 24, m['rim'], axis='X', loc=V(uc, 0, r), cap=False, smooth_angle=40))
        for sg in (-1, 1):
            P.append(turned(nm + '_wall', [(0.188, 0.0), (0.186, 0.0022), (0.150, 0.0030), (0.147, 0.0)], 26, m['white'], uc, sg * 0.0440, r, sg))
            P.append(turned(nm + '_hubcap', [(0.056, -0.004), (0.054, 0.010), (0.036, 0.022), (0.0, 0.026)], 18, chrome, uc, sg * 0.022, r, sg))
            for i in range(5):
                t = 2 * math.pi * i / 5
                P.append(lib.cyl(nm + '_bolt', 0.0065, 0.008, loc=V(uc + math.cos(t) * 0.093, sg * 0.014, r + math.sin(t) * 0.093), mat=m['steel'], axis='X', segs=6))
    P.append(body('engine', [(-0.300, 0.10, 0.200, 0.330), (-0.360, 0.15, 0.165, 0.370), (-0.560, 0.15, 0.150, 0.380), (-0.680, 0.09, 0.175, 0.300)], m['alu'], n=12, e=3.5, top_e=3.5))
    P[-1].data.transform(lib.Matrix.Translation(V(0, -0.136, 0)))
    P.append(pipe('muffler', [V(-0.330, -0.120, 0.170), V(-0.350, -0.120, 0.170), V(-0.560, -0.130, 0.165), V(-0.585, -0.130, 0.165)], [0.030, 0.052, 0.052, 0.034], m['muffler'], segs=14))
    P.append(lib.tube('tip', [V(-0.580, -0.130, 0.165), V(-0.740, -0.135, 0.160)], 0.0130, 8, chrome))
    P.append(lib.tube('kick', lib.fillet([V(-0.380, -0.195, 0.240), V(-0.370, -0.255, 0.245), V(-0.235, -0.265, 0.290), V(-0.232, -0.305, 0.292)], 0.02, 3), 0.0085, 7, chrome))

    # ---- tail: round lamp, plate, flap
    P.append(pipe('lamphouse', [V(-0.885, 0, 0.525), V(-0.915, 0, 0.525), V(-0.922, 0, 0.525)], [0.050, 0.047, 0.044], chrome, segs=16))
    P.append(pipe('taillamp', [V(-0.920, 0, 0.525), V(-0.936, 0, 0.525), V(-0.944, 0, 0.525)], [0.041, 0.037, 0.022], m['red'], segs=16))
    P.append(lib.box('tailflap', (0.190, 0.014, 0.190), loc=V(-0.880, 0, 0.345), mat=paint, bev=0.005, rot=(math.radians(-10), 0, 0)))
    plate = lib.box('plate', (0.20, 0.008, 0.10), loc=V(-0.902, 0, 0.395), mat=None, rot=(math.radians(-10), 0, 0))
    lib.set_material(plate, plate_mat('re_plate_m', 'KA 04\nC 1972', 0.20, 0.10, -0.902, 0.395, 'B'))
    P.append(plate)
    for sg in (-1, 1):
        P.append(pipe('tailind', [V(-0.850, sg * 0.150, 0.555), V(-0.885, sg * 0.152, 0.555), V(-0.898, sg * 0.152, 0.555)], [0.022, 0.024, 0.014], m['amber'], segs=12))

    # ---- what turns: fork and its big mudguard, column, headset with the round lamp, grips
    col = lambda t, s=0.0: V(0.505 - 0.2175 * t, s, 0.480 + 0.9761 * t)
    P.append(fender('fguard', FW, FR, FR + 0.022, 0.066, 8, 160, paint, black, n=20, deep=0.085, crown=0.030))
    for sg in (1,):
        t0 = lambda a, k: V(FW + math.cos(math.radians(a)) * (FR + 0.0515), k, FR + math.sin(math.radians(a)) * (FR + 0.0515))
    P.append(vlib.ribbon('fguardtrim', t0, [(a, 0.0) for a in lin(70, 158, 12)], 0.014, chrome, ref=V(FW, 0, FR), out=0.0030, step=8.0))
    P.append(body('fguardnose', [(0.440, 0.090, 0.405, 0.480), (0.500, 0.112, 0.445, 0.540), (0.560, 0.096, 0.465, 0.520)], paint, n=14))
    P.append(lib.tube('fork', lib.fillet([V(0.505, 0.0, 0.480), V(0.520, 0.060, 0.400), V(0.545, 0.078, 0.300), V(0.570, 0.078, 0.240)], 0.04, 3), 0.0180, 8, m['alu']))
    P.append(lib.tube('forklink', [V(0.560, 0.082, 0.250), V(FW, 0.076, FR)], 0.0190, 8, m['alu']))
    P.append(lib.tube('steercol', [col(0.02), col(0.44)], 0.030, 10, paint))
    hs = []
    for s, uc, zc, ru, rz in ((-0.222, 0.322, 0.990, 0.021, 0.021), (-0.180, 0.332, 0.990, 0.025, 0.026), (-0.120, 0.356, 0.982, 0.040, 0.036), (-0.070, 0.388, 0.966, 0.070, 0.054), (0.0, 0.396, 0.958, 0.086, 0.064), (0.070, 0.388, 0.966, 0.070, 0.054), (0.120, 0.356, 0.982, 0.040, 0.036), (0.180, 0.332, 0.990, 0.025, 0.026), (0.222, 0.322, 0.990, 0.021, 0.021)):
        hs.append([V(uc + math.copysign(abs(math.cos(t)) ** 0.85, math.cos(t)) * ru, s, zc + math.copysign(abs(math.sin(t)) ** 0.85, math.sin(t)) * rz) for t in [2 * math.pi * k / 18 for k in range(18)]])
    P.append(lib.loft('headset', hs, paint, cap0=True, cap1=True, smooth_angle=60))
    lamp_round(P, m, 0.492, 0.952, 0.071, 0.13, paint, ring=chrome, peak=True)
    clk = lib.Matrix.Translation(V(0.366, 0, 1.014)) @ lib.Matrix.Rotation(math.radians(20), 4, 'X')
    for nm, prof, mt in (('clocks', [(0.042, -0.012), (0.042, 0.006), (0.037, 0.009), (0.034, 0.006)], chrome), ('dial', [(0.035, 0.005), (0.0, 0.006)], lib.solid('re_face', '#ded8c4', 0.3))):
        o = lib.lathe(nm, prof, 20, mt, axis='Z', cap=False, smooth_angle=40)
        o.data.transform(clk)
        vlib.orient(o, clk @ Vector((0, 0, -0.2)))
        P.append(o)
    for sg in (-1, 1):
        P.append(pipe('ind', [V(0.345, sg * 0.168, 1.008), V(0.380, sg * 0.168, 1.004), V(0.394, sg * 0.168, 1.002)], [0.018, 0.021, 0.012], m['amber'], segs=12))
        round_mirror(P, m, (0.330, sg * 0.345, 1.160), 0.052, [(0.338, sg * 0.205, 1.006), (0.350, sg * 0.235, 1.070), (0.342, sg * 0.330, 1.118)], 'chrome')
    hands(P, m, 0.322, 0.990, 0.232, 0.345, back=0.018, drop=0.002, grip='piping')
    P.append(lib.tube('sidestand', [V(-0.095, 0.130, 0.240), V(-0.165, 0.232, 0.036)], 0.0100, 7, black))
    P.append(lib.box('standfoot', (0.050, 0.034, 0.008), loc=V(-0.168, 0.238, 0.031), mat=black))
    return P


SA_BAR = ('grip', 'barend', 'lever', 'switch', 'stalk', 'mirror', 'fw', 'fguard', 'fork', 'lampring', 'dial', 'clocks', 'head', 'bulb', 'peak', 'ind', 'steer', 'lbar', 'lmirror', 'w')
MID_CA = dict(ratio=0.20, error=0.010, keep='ind|lamp.*|plate|taillamp|tailind|mirrorhead|mirrorglass|headlens|stripe|badge|cheek',
              drop='seam|lever|barend|switch|cable|nut|clamp|pedal|bulb|tip|carb|filter|sidestand|standfoot|pivot|stalk|dial|indarm.*|rstay|stay|hfin|pushrod|lock|roundel|kick|coil|battery|fw_wire|rw_wire|peak')
MID_SA = dict(ratio=0.20, error=0.010, keep='ind|lamp.*|plate|taillamp|tailind|mirrorhead|mirrorglass|headlens|stripe|badge|trim',
              drop='seam|lever|barend|switch|pedal|bulb|tip|sidestand|standfoot|stalk|dial|lock|gloveline|grille|slot|strip|fw_bolt|rw_bolt|kick|peak|forklink')


PROPS = {'racer': lambda: baked('racer', build_racer, RA_BAR, MID), 'classic': lambda: baked('classic', build_classic, CA_BAR, MID_CA), 'retro': lambda: baked('retro', build_retro, SA_BAR, MID_SA)}
DRAFTS = {'racer': build_racer, 'classic': build_classic, 'retro': build_retro}
