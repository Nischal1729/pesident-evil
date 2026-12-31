"""Kit "obj": the campaign's interactive props (src/world/objectiveProps.ts). Moving parts are Item.part(), lamps Item.lamp()
(lamps named sign* / screen* keep label-atlas UVs, the others get a plain emissive colour). See kit.py."""
import math, random
from mathutils import Vector, Matrix
import lib
from kit import *
from kit_dress import n3, fabric, pole, paper_sheet
import kit_room as KR

ITEMS = {}


def item(w=1.0):
    def deco(fn):
        ITEMS[fn.__name__] = (fn, w)
        return fn
    return deco


def build(only=None):
    K = Kit('obj')
    for name, (fn, w) in ITEMS.items():
        if only and name not in only:
            continue
        fn(K.item(name, w))
    K.finish()


steel, dark, ply = KR.steel, KR.dark, KR.ply


def ball(r, loc, m=None, segs=10, rings=6):
    return lathe([(0.0, -r)] + [(r * math.sin(k * pi / rings), -r * math.cos(k * pi / rings)) for k in range(1, rings)] + [(0.0, r)], segs, m, loc, cap=False)


# ------------------------------------------------------------------------------------------------ power
@item(0.9)
def generator(it):     # skid-mounted diesel set, 2.3 x 0.95 x 1.75 m; control panel towards the front
    y = M('gn_yellow', '#d79a12', 0.45, 0.1, var=0.06, wear=0.5, dirt=0.6, dust=0.35, stain=0.35, stain_col='#3a2a1a', bevel=0.006)
    k = M('gn_skid', '#25282b', 0.6, 0.3, wear=0.4, dirt=0.6, dust=0.4)
    e = M('gn_engine', '#4b5a52', 0.5, 0.4, var=0.1, wear=0.35, dirt=0.7, stain=0.5, stain_col='#14110e')
    s = steel()
    r = M('gn_rust', '#6a4a34', 0.8, 0.5, var=0.2, dirt=0.4)
    P = []
    for sy in (-1, 1):
        P.append(box((2.3, 0.09, 0.16), (0, sy * 0.40, 0.08), k, 0.006))
    P += [box((0.1, 0.8, 0.12), (x, 0, 0.08), k, 0.004) for x in (-1.05, 0.0, 1.05)]
    P.append(box((1.7, 0.66, 0.22), (0.1, 0, 0.27), k, 0.012))                               # base tank
    P.append(cyl(0.035, 0.04, (0.75, -0.24, 0.39), M('gn_cap', '#b3261e', 0.5), segs=12))    # filler cap
    # engine block, head, sump, manifold, filters, pulleys
    P += [box((0.80, 0.40, 0.42), (0.05, 0.02, 0.66), e, 0.02, seg=2), box((0.76, 0.30, 0.16), (0.05, 0.02, 0.95), e, 0.02, seg=2), box((0.72, 0.2, 0.07), (0.05, 0.02, 1.06), y, 0.02, seg=2)]
    for q in range(4):
        P.append(cyl(0.03, 0.14, (-0.22 + q * 0.18, -0.19, 0.93), s, 'Y', 8))
        P.append(tube([(-0.22 + q * 0.18, -0.24, 0.93), (-0.22 + q * 0.18, -0.29, 0.84), (-0.22 + q * 0.18, -0.24, 0.72)], 0.008, s, 5))
    P += [cyl(0.055, 0.2, (0.33, -0.26, 0.60), M('gn_filter', '#1f4f8a', 0.45), segs=12), cyl(0.055, 0.2, (0.18, -0.26, 0.60), M('gn_filter2', '#c9c5b8', 0.5), segs=12)]
    P += [cyl(0.12, 0.3, (-0.05, 0.24, 1.12), dark(), 'X', 14), tube([(0.3, 0.2, 0.95), (0.3, 0.24, 1.2), (0.3, 0.24, 1.62)], 0.045, r, 10, fil=0.08), cyl(0.08, 0.36, (0.3, 0.24, 1.42), r, segs=12), tube([(0.3, 0.24, 1.60), (0.3, 0.24, 1.70), (0.22, 0.24, 1.76)], 0.04, r, 8, fil=0.04)]
    P += [lathe([(0.0, 0.0), (0.27, 0.0), (0.29, 0.06), (0.29, 0.44), (0.25, 0.52), (0.0, 0.52)], 20, y, (0.46, 0.02, 0.70), axis='X', cap=False)]        # alternator
    for q in range(5):
        P.append(cyl(0.296, 0.018, (0.58 + q * 0.075, 0.02, 0.70), k, 'X', 20))
    # radiator with a shroud and a guard at the left end
    P += [box((0.10, 0.80, 0.84), (-0.86, 0, 0.80), k, 0.008), box((0.02, 0.70, 0.70), (-0.915, 0, 0.80), M('gn_core', '#5a5f60', 0.6, 0.5, bump=0.8, bump_scale=220), 0), box((0.14, 0.82, 0.05), (-0.86, 0, 1.235), y, 0.008),
          tube([(-0.86, 0.1, 1.2), (-0.7, 0.05, 1.22), (-0.4, 0.05, 1.05)], 0.03, dark(), 7, fil=0.06), tube([(-0.80, -0.1, 0.5), (-0.6, -0.12, 0.45), (-0.34, -0.1, 0.6)], 0.03, dark(), 7, fil=0.06)]
    for rr in (0.12, 0.2, 0.28, 0.33):
        P.append(tube([(-0.70, rr * math.cos(a * pi / 8), 0.80 + rr * math.sin(a * pi / 8)) for a in range(16)], 0.004, s, 3, closed=True))
    # frame hoops and roof plate
    for x in (-0.98, 1.08):
        P.append(tube([(x, -0.42, 0.14), (x, -0.42, 1.48), (x, 0.42, 1.48), (x, 0.42, 0.14)], 0.022, y, 7, fil=0.1))
    for sy in (-1, 1):
        P.append(tube([(-0.98, sy * 0.3, 1.5), (1.08, sy * 0.3, 1.5)], 0.018, y, 6))
    P.append(box((1.3, 0.72, 0.02), (-0.33, -0.0, 1.525), y, 0.004))
    # control cabinet
    P += [box((0.46, 0.2, 0.62), (0.72, -0.34, 1.14), M('gn_cab', '#c9c7bd', 0.45, 0.1, wear=0.3, dirt=0.5), 0.012), box((0.03, 0.03, 0.75), (0.55, -0.34, 0.5), k), box((0.03, 0.03, 0.75), (0.9, -0.34, 0.5), k)]
    it.add(*P)
    it.add(label('hv', 0.09, 0.09, (0.90, -0.4415, 1.39)), label('hv', 0.12, 0.12, (-0.3, -0.402, 0.3), (0, 0, 0)))
    it.lamp('screen_panel', label('gen_panel', 0.38, 0.266, (0.70, -0.442, 1.22)))
    it.add(label('gauge', 0.13, 0.13, (0.60, -0.442, 0.97)))
    it.part('needle', (0.60, -0.446, 0.97), box((0.006, 0.003, 0.05), (0.60, -0.446, 0.992), M('gn_needle', '#c01818', 0.5)))
    it.part('fan', (-0.74, 0, 0.80), cyl(0.06, 0.06, (-0.74, 0, 0.80), dark(), 'X', 10), *[move(box((0.02, 0.10, 0.24), (0, 0, 0.18), y, 0.004, (0, 0, 0.5)), (-0.74, 0, 0.80), (a * pi / 3, 0, 0)) for a in range(6)], apart=(0, 0, 1.6))
    it.lamp('red', ball(0.018, (0.74, -0.445, 0.97), None, 8, 4))
    it.lamp('amber', ball(0.018, (0.80, -0.445, 0.97), None, 8, 4))
    it.lamp('green', ball(0.018, (0.86, -0.445, 0.97), None, 8, 4))
    it.lamp('beacon', cyl(0.045, 0.09, (0.95, -0.3, 1.60), None, segs=12))
    it.add(cyl(0.055, 0.03, (0.95, -0.3, 1.545), dark(), segs=12))


@item(1.4)
def fuel_can(it):
    it.add(ph('metal_jerrycan', 900, recolor=('grey', '#c8472a', 2.6)))
    it.add(label('hv', 0.0001, 0.0001, (0, 0, 0.2)) if False else None)


@item(1.4)
def battery(it):
    c = M('bt_case', '#212428', 0.55, var=0.05, dirt=0.45, dust=0.5, wear=0.2, wear_col='#7d8084', wear_metal=0)
    t = M('bt_lid', '#c23a22', 0.5, wear=0.2, wear_col='#dca090', wear_metal=0, dirt=0.4)
    l = M('bt_lead', '#8a8d90', 0.45, 0.9)
    it.add(box((0.50, 0.21, 0.19), (0, 0, 0.095), c, 0.008), box((0.51, 0.22, 0.035), (0, 0, 0.205), t, 0.008), box((0.40, 0.10, 0.02), (0, 0, 0.23), t, 0.006), *[cyl(0.013, 0.012, (-0.15 + k * 0.06, 0, 0.243), c, segs=8) for k in range(6)])
    for sx, m2 in ((-1, 'r'), (1, 'k')):
        it.add(cyl(0.012, 0.03, (sx * 0.21, -0.06, 0.235), l, segs=10), cyl(0.02, 0.012, (sx * 0.21, -0.06, 0.23), M('bt_' + m2, '#b3261e' if m2 == 'r' else '#17181b', 0.5), segs=10))
        it.add(tube([(sx * 0.255, -0.07, 0.2), (sx * 0.29, -0.06, 0.13), (sx * 0.29, 0.06, 0.13), (sx * 0.255, 0.07, 0.2)], 0.009, M('bt_rope', '#c9b88a', 0.95), 5, fil=0.03))
    it.add(label('battery', 0.30, 0.165 * 0.9, (0, -0.1062, 0.1)))
    it.lamp('eye', ball(0.010, (0.13, -0.08, 0.226), None, 8, 4))


@item(1.0)
def breaker(it):       # floor-standing distribution board, 0.9 x 0.4 x 2.0 m, isolator lever on the front
    g = M('br_grey', '#a3a9a6', 0.45, 0.15, var=0.05, wear=0.35, dirt=0.5, dust=0.35)
    k = dark()
    s = steel()
    P = [box((0.9, 0.38, 0.1), (0, 0, 0.05), k, 0.004), box((0.88, 0.36, 1.86), (0, 0.01, 1.03), g, 0.01), box((0.90, 0.40, 0.03), (0, 0, 1.975), g, 0.006), box((0.40, 0.02, 1.72), (-0.215, -0.18, 1.05), g, 0.006), box((0.40, 0.02, 1.72), (0.215, -0.18, 1.05), g, 0.006)]
    for z in (0.35, 0.55):
        for q in range(5):
            P.append(box((0.26, 0.008, 0.012), (0.215, -0.193, z + q * 0.028), k))
    P += [box((0.02, 0.03, 0.14), (-0.04, -0.2, 1.0), s, 0.004), tube([(-0.25, 0.1, 1.98), (-0.25, 0.1, 2.35)], 0.03, k, 8), tube([(0.05, 0.12, 1.98), (0.05, 0.12, 2.35)], 0.022, k, 8), tube([(0.2, 0.12, 1.98), (0.2, 0.12, 2.35)], 0.022, k, 8)]
    P += [box((0.17, 0.05, 0.42), (0.23, -0.21, 1.22), M('br_plate', '#26292c', 0.5, 0.3, wear=0.3), 0.006)]
    it.add(*P)
    it.add(label('hv', 0.2, 0.2, (-0.22, -0.1915, 0.72)), label('gauge', 0.13, 0.13, (-0.30, -0.1925, 1.62)), label('gauge', 0.13, 0.13, (-0.14, -0.1925, 1.62)))
    r = M('br_red', '#c01e14', 0.4, wear=0.25, wear_col='#e09a90', wear_metal=0)
    it.part('lever', (0.23, -0.235, 1.22), cyl(0.035, 0.05, (0.23, -0.245, 1.22), s, 'Y', 12), box((0.03, 0.02, 0.2), (0.23, -0.27, 1.32), s, 0.004), tube([(0.23, -0.275, 1.36), (0.23, -0.275, 1.50)], 0.022, r, 9))
    it.lamp('p1', ball(0.02, (0.10, -0.195, 1.68), None, 8, 4))
    it.lamp('p2', ball(0.02, (0.17, -0.195, 1.68), None, 8, 4))
    it.lamp('p3', ball(0.02, (0.24, -0.195, 1.68), None, 8, 4))


@item(1.0)
def siren(it):         # electric motor siren on a 2.3 m stand with a control box; the head turns
    r = M('si_red', '#b8281c', 0.45, 0.2, wear=0.4, dirt=0.45, dust=0.3)
    g = M('si_grey', '#6d7378', 0.5, 0.4, wear=0.35, dirt=0.5)
    P = [tube([(0, 0, 0.0), (0, 0, 2.02)], 0.045, g, 10), box((0.5, 0.5, 0.02), (0, 0, 0.01), g, 0.004), box((0.28, 0.16, 0.38), (0, -0.09, 1.15), M('si_box', '#c9c7bd', 0.45, 0.1, wear=0.3, dirt=0.5), 0.01)]
    for a in range(4):
        P.append(tube([(0.2 * math.cos(a * pi / 2 + pi / 4), 0.2 * math.sin(a * pi / 2 + pi / 4), 0.02), (0.0, 0.0, 0.45)], 0.012, g, 5))
    P.append(tube([(0.06, -0.04, 0.96), (0.09, 0.0, 0.5), (0.2, 0.1, 0.03), (0.6, 0.2, 0.012)], 0.012, dark(), 5, fil=0.08))
    it.add(*P)
    it.add(label('hv', 0.09, 0.09, (-0.06, -0.1712, 1.25)))
    H = []
    for sx in (-1, 1):
        H += [lathe([(0.05, 0.0), (0.10, 0.03), (0.12, 0.10), (0.16, 0.2), (0.24, 0.34), (0.245, 0.34), (0.17, 0.2), (0.0, 0.12)], 18, r, (sx * 0.12, 0, 2.2), axis='X', cap=False, rot=(0, 0, 0 if sx > 0 else pi))]
    H += [cyl(0.105, 0.26, (0, 0, 2.2), g, 'X', 16), cyl(0.055, 0.10, (0, 0, 2.06), g, segs=12)]
    it.part('head', (0, 0, 2.0), *H)
    it.lamp('beacon', cyl(0.05, 0.10, (0, 0, 2.36), None, segs=12))
    it.add(cyl(0.06, 0.03, (0, 0, 2.30), dark(), segs=12))
    it.lamp('green', ball(0.014, (0.06, -0.172, 1.27), None, 8, 4))
    it.part('button', (0.05, -0.172, 1.12), cyl(0.035, 0.03, (0.05, -0.185, 1.12), r, 'Y', 14))


# ------------------------------------------------------------------------------------------------ lab
@item(1.0)
def centrifuge(it):    # floor-standing refrigerated centrifuge, 0.8 x 0.8 x 1.05 m, lid hinged at the back
    w = M('cf_white', '#dcdfdc', 0.32, var=0.04, wear=0.12, wear_col='#9a9c98', wear_metal=0, dirt=0.35, bevel=0.012)
    b = M('cf_blue', '#1f5f8a', 0.4, dirt=0.35)
    s = steel()
    k = dark()
    P = [box((0.8, 0.8, 0.70), (0, 0, 0.43), w, 0.035, seg=2), box((0.72, 0.72, 0.08), (0, 0, 0.05), k), box((0.81, 0.03, 0.12), (0, -0.392, 0.68), b, 0.008)]
    P += [box((0.8, 0.16, 0.16), (0, 0.32, 0.84), w, 0.03, seg=2)]
    P += [cyl(0.27, 0.01, (0, -0.08, 0.782), k, segs=24), lathe([(0.27, 0.0), (0.30, 0.012), (0.31, 0.0)], 28, s, (0, -0.08, 0.78), cap=False)]
    for q in range(6):
        P.append(box((0.32, 0.008, 0.012), (-0.18, -0.402, 0.22 + q * 0.03), k))
    # sloped console
    P.append(box((0.8, 0.10, 0.13), (0, -0.385, 0.83), w, 0.02, (0.5, 0, 0), 2))
    it.add(*P)
    it.lamp('screen_fuge', label('screen_fuge', 0.26, 0.137 * 0.8, (-0.14, -0.4475, 0.845), (-0.36 + 0.86, 0, 0)))
    it.add(label('biohaz', 0.13, 0.13, (0.26, -0.4015, 0.52)))
    it.part('rotor', (0, -0.08, 0.80), cyl(0.05, 0.10, (0, -0.08, 0.83), s, segs=14), *[move(cyl(0.032, 0.11, (0, 0.16, 0.0), M(f'cf_bucket', '#3c4146', 0.35, 0.7), segs=10), (0, -0.08, 0.835), (0, 0, a * pi / 3)) for a in range(6)], cyl(0.2, 0.012, (0, -0.08, 0.80), s, segs=24), *[move(cyl(0.022, 0.02, (0, 0.16, 0.06), M('cf_cap', '#1a8f8a', 0.35), segs=8), (0, -0.08, 0.835), (0, 0, a * pi / 3)) for a in range(6)], apart=(0, 0, 0.8))
    it.part('lid', (0, 0.26, 0.90), lathe([(0.0, 0.17), (0.20, 0.155), (0.30, 0.10), (0.345, 0.02), (0.345, 0.0), (0.32, 0.0), (0.0, 0.02)], 28, w, (0, -0.08, 0.775), cap=False), box((0.14, 0.05, 0.03), (0, -0.42, 0.82), s, 0.008), box((0.3, 0.1, 0.05), (0, 0.24, 0.885), w, 0.012), apart=(0, 0, 1.6))
    it.lamp('ring', tube([(0.327 * math.cos(a * pi / 14), -0.08 + 0.327 * math.sin(a * pi / 14), 0.782) for a in range(28)], 0.006, None, 4, closed=True))
    it.lamp('status', box((0.10, 0.008, 0.02), (0.20, -0.452, 0.845), None, rot=(0.5, 0, 0)))


@item(1.3)
def sample_case(it):   # insulated sample carrier, lid open, six vials in foam
    o = M('sc_orange', '#d9571c', 0.45, var=0.05, wear=0.15, wear_col='#eeb394', wear_metal=0, dirt=0.35, bevel=0.01)
    w = M('sc_white', '#e2e2dc', 0.5, dirt=0.3)
    f = M('sc_foam', '#2f3236', 0.95)
    g = M('gw_glass', '#b7ccd2', 0.08, var=0.03, dirt=0.1)
    it.add(box((0.42, 0.30, 0.20), (0, 0, 0.105), o, 0.02, seg=2), box((0.38, 0.26, 0.01), (0, 0, 0.203), f), box((0.43, 0.31, 0.02), (0, 0, 0.19), w, 0.006))
    it.add(label('biohaz', 0.13, 0.13, (0, -0.1512, 0.10)))
    V = []
    for k in range(6):
        x, y = -0.12 + (k % 3) * 0.12, -0.055 + (k // 3) * 0.11
        it.add(cyl(0.019, 0.012, (x, y, 0.29), w, segs=10))
        it.add(cyl(0.0186, 0.012, (x, y, 0.246), w, segs=10))
        V.append(cyl(0.0172, 0.085, (x, y, 0.243), None, segs=10))
    it.lamp('vials', *V)
    it.part('lid', (0, 0.15, 0.205), box((0.42, 0.30, 0.10), (0, 0, 0.255), o, 0.02, seg=2), box((0.38, 0.26, 0.01), (0, 0, 0.206), f), tube([(-0.08, -0.02, 0.305), (-0.07, -0.02, 0.335), (0.07, -0.02, 0.335), (0.08, -0.02, 0.305)], 0.01, dark(), 6, fil=0.02), box((0.06, 0.012, 0.05), (0, -0.153, 0.22), steel(), 0.004), apart=(0, 0, 0.8))


@item(1.2)
def id_card(it):       # staff card on its lanyard
    b = M('id_ribbon', '#1f3f8f', 0.8)
    s = steel()
    x0 = lambda t: (0.05 * math.sin(t * 2 * pi) * (1.6 + 0.7 * math.sin(t * pi * 3)), 0.12 + 0.15 * (1 - math.cos(t * 2 * pi)) * (1 + 0.15 * math.sin(t * 9)), 0.004 + 0.012 * abs(math.sin(t * 7)))
    it.add(sheet(1, 40, lambda u, v: (lambda p: (p[0] + (u - 0.5) * 0.014, p[1] + 0.004 * u, p[2] + (u - 0.5) * 0.006))(x0(0.02 + v * 0.96)), b))
    it.add(box((0.02, 0.03, 0.005), (0, 0.105, 0.006), s, 0.001), box((0.092, 0.14, 0.004), (0, 0.02, 0.005), M('id_pvc', '#e6e6e2', 0.3), 0.002))
    it.add(label('idcard', 0.088, 0.134, (0, 0.02, 0.0076), (-pi / 2, 0, 0)))


@item(1.0)
def av_desk(it):       # front-of-house desk: mixer, two screens, rack
    k = M('av_black', '#26282c', 0.5, 0.2, var=0.05, wear=0.2, dirt=0.35, dust=0.45)
    f = M('fc_ply', '#22262b', 0.6, wear=0.15, wear_col='#8a7a5a', wear_metal=0, dirt=0.35, dust=0.4)
    a = M('fc_alu', '#b8bbbe', 0.35, 0.9, wear=0.1, dirt=0.3)
    P = [box((1.9, 0.75, 0.04), (0, 0, 0.76), f, 0.006), box((0.04, 0.7, 0.74), (-0.92, 0, 0.37), f, 0.004), box((0.55, 0.68, 0.72), (0.66, 0, 0.38), f, 0.004), box((1.84, 0.02, 0.6), (0, -0.33, 0.42), f, 0.003)]
    for sx in (-0.94, 0.94):
        P += [box((0.03, 0.77, 0.03), (sx, 0, 0.765), a, 0.004), box((0.03, 0.03, 0.76), (sx, -0.36, 0.38), a, 0.004)]
    P.append(box((1.9, 0.03, 0.03), (0, -0.365, 0.765), a, 0.004))
    # the operator stands behind (+Y); the audience side is the front; the mixer slopes up to the front
    P.append(box((1.05, 0.56, 0.09), (-0.33, 0.04, 0.84), k, 0.012, (0.12, 0, 0)))
    P.append(box((1.05, 0.10, 0.20), (-0.33, -0.25, 0.88), k, 0.012))
    kc = ['#c94a2a', '#3a8ac0', '#d8d8d2', '#d0a21a']
    for i in range(16):
        x = -0.80 + i * 0.0625
        P.append(box((0.004, 0.16, 0.002), (x, 0.17, 0.872 + 0.017), dark()))
        P.append(box((0.022, 0.03, 0.018), (x, 0.13 + 0.07 * ((i * 7) % 5) / 5, 0.895 + 0.0), M(f'av_k{i % 4}', kc[i % 4], 0.4), 0.003))
        for q in range(4):
            P.append(cyl(0.0085, 0.016, (x, 0.05 - q * 0.05, 0.893 - 0.0 - q * 0.0055), M(f'av_k{(i + q) % 4}', kc[(i + q) % 4], 0.4), segs=6))
    for sx, z, an in ((-0.62, 1.17, 0.2), (-0.02, 1.17, -0.12)):
        P.append(move(lib.join([box((0.54, 0.035, 0.32), (0, 0, 0), k, 0.006), box((0.05, 0.03, 0.2), (0, -0.02, -0.2), k)], 'm'), (sx, -0.22, z), (-0.05, 0, an)))
    for q in range(3):
        P.append(box((0.44, 0.02, 0.085), (0.66, 0.345, 0.2 + q * 0.12), k, 0.003))
    P.append(box((0.3, 0.2, 0.05), (0.62, 0.12, 0.805), k, 0.008))
    P.append(tube([(0.62, 0.0, 0.8), (0.66, -0.1, 1.0), (0.60, 0.05, 1.12)], 0.007, a, 5, fil=0.06))
    P.append(cyl(0.022, 0.07, (0.59, 0.075, 1.13), dark(), 'Y', 10))
    it.add(*P)
    it.lamp('screen_mix', move(label('screen_mix', 0.51, 0.29, (0, 0, 0), (0, 0, pi)), (-0.62, -0.2010, 1.17), (-0.05, 0, 0.2)))
    it.lamp('screen_wave', move(label('screen_wave', 0.51, 0.29, (0, 0, 0), (0, 0, pi)), (-0.02, -0.2010, 1.17), (-0.05, 0, -0.12)))
    it.add(box((0.66, 0.06, 0.24), (0.60, -0.26, 1.17), k, 0.01), *[box((0.02, 0.02, 0.3), (0.60 + sx * 0.2, -0.27, 0.92), k) for sx in (-1, 1)])
    it.lamp('sign_onair', label('onair', 0.62, 0.62 * 84 / 256, (0.60, -0.2285, 1.17), (0, 0, pi)))
    it.lamp('meter', *[box((0.01, 0.006, 0.05), (0.50 + q * 0.03, 0.357, 0.32), None) for q in range(10)])
    it.lamp('strip', box((1.7, 0.01, 0.01), (0, 0.372, 0.735), None), box((1.7, 0.01, 0.01), (0, -0.37, 0.735), None))
    for e in it.kit.entries:            # built with the audience in front: turn the operator's side to the front
        if e['item'] == 'av_desk':
            move(e['ob'], (0, 0, 0), (0, 0, pi))


@item(1.1)
def radio(it):         # valve transceiver on a small steel table with a car battery below
    s = M('ds_frame', '#3a4046', 0.5, 0.4, wear=0.3, dirt=0.4)
    P = [box((1.0, 0.55, 0.03), (0, 0, 0.735), ply(), 0.004)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(box((0.03, 0.03, 0.72), (sx * 0.46, sy * 0.23, 0.36), s))
        P.append(box((0.03, 0.46, 0.03), (sx * 0.46, 0, 0.14), s))
    P.append(box((0.9, 0.46, 0.015), (0, 0, 0.155), ply(), 0.002))
    it.add(*P)
    o = ph('vintage_radio_transceiver', 2600, front=0)
    o = move(o, (0, 0, 0.75), (0, 0, 0), 1.25)
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons([v.co.copy() for v in o.data.vertices], [tuple(q.vertices) for q in o.data.polygons])
    dial = tree.ray_cast(Vector((0.10, -1.0, 0.90)), Vector((0, 1, 0)))[0] or Vector((0.10, -0.12, 0.90))
    lib.log('radio dial at', tuple(round(v, 3) for v in dial))
    it.add(o)
    it.add(tube([(0.38, 0.18, 0.75), (0.38, 0.18, 1.75), (0.40, 0.18, 1.95)], 0.004, steel(), 4))
    it.lamp('dial', cyl(0.014, 0.012, (dial.x, dial.y - 0.003, dial.z), None, 'Y', 10))


# ------------------------------------------------------------------------------------------------ workbench
@item(0.9)
def workbench(it):     # 1.9 x 0.75 m bench, pegboard with tools, vice, lamp, a stripped pistol
    w = M('wb_top', '#8a6238', 0.7, color2='#6f4b2a', var=0.14, scale=5, wear=0.3, wear_col='#c9a574', wear_metal=0, dirt=0.5, stain=0.5, stain_col='#241a12')
    s = M('wb_steel', '#3f5a52', 0.5, 0.35, wear=0.4, dirt=0.5)
    pb = M('wb_peg', '#b58d5c', 0.85, var=0.08, dirt=0.35, stain=0.2)
    P = [box((1.9, 0.72, 0.06), (0, 0, 0.87), w, 0.008), box((1.7, 0.6, 0.03), (0, 0, 0.25), w, 0.004), box((1.9, 0.02, 0.95), (0, 0.35, 1.38), pb, 0.004)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(box((0.07, 0.07, 0.84), (sx * 0.86, sy * 0.29, 0.42), s, 0.005))
        P += [box((0.05, 0.52, 0.05), (sx * 0.86, 0, 0.79), s), box((0.05, 0.05, 1.0), (sx * 0.9, 0.37, 1.36), s, 0.004)]
    P.append(box((1.7, 0.05, 0.08), (0, -0.29, 0.79), s, 0.004))
    # drawers
    P += [box((0.5, 0.55, 0.14), (0.5, 0, 0.76), s, 0.005), box((0.46, 0.015, 0.1), (0.5, -0.285, 0.76), s, 0.004), box((0.12, 0.02, 0.015), (0.5, -0.3, 0.76), steel(), 0.003)]
    it.add(*P)
    it.add(move(ph('bench_vice_01', 700, keep=lambda o: 'Icosphere' not in o.name), (-0.72, -0.17, 0.90), (0, 0, 0)))
    it.add(move(ph('Drill_01', 500), (0.10, -0.12, 0.90), (0, 0, 0.5)))

    def hang(mid, tris, x, z, a=0.0, sc=1.0):
        o = ph(mid, tris)
        # lay the longest axis vertical and the thinnest along Y
        d = [max(v.co[i] for v in o.data.vertices) - min(v.co[i] for v in o.data.vertices) for i in range(3)]
        order = sorted(range(3), key=lambda i: d[i])
        m = Matrix.Identity(4)
        m = Matrix((Vector((1 if i == order[1] else 0 for i in range(3))), Vector((1 if i == order[0] else 0 for i in range(3))), Vector((1 if i == order[2] else 0 for i in range(3))))).to_4x4()
        if m.to_3x3().determinant() < 0:
            m = Matrix.Diagonal((-1, 1, 1, 1)) @ m
        o.data.transform(m)
        o.data.update()
        co = [v.co.copy() for v in o.data.vertices]
        c = [(max(q[i] for q in co) + min(q[i] for q in co)) / 2 for i in range(3)]
        mxy = max(q[1] for q in co)
        move(o, (-c[0], -mxy, -c[2]))
        it.add(move(o, (x, 0.335, z), (0, a, 0), sc))
    hang('cross_pein_hammer', 260, -0.75, 1.45)
    hang('adjustable_wrench', 260, -0.55, 1.48)
    hang('combination_wrench', 260, -0.42, 1.50)
    hang('combination_wrench', 260, -0.32, 1.47, 0, 0.85)
    hang('bolt_cutters_01', 420, -0.05, 1.42)
    hang('crowbar_01', 300, 0.20, 1.40)
    it.add(move(ph('metal_toolbox', 700), (0.62, 0.12, 0.90), (0, 0, -0.25)))
    it.add(move(ph('ammo_box', 500), (0.32, 0.18, 0.90), (0, 0, 0.35)))
    it.add(move(ph('metal_tool_chest', 900, keep=lambda o: 'hinge' not in o.name), (-0.35, 0.02, 0.265), (0, 0, 0)))
    g = M('wb_gun', '#2a2d31', 0.35, 0.8, wear=0.3)
    it.add(box((0.19, 0.026, 0.028), (-0.30, -0.12, 0.915), g, 0.004, (0, 0, 0.2)), box((0.03, 0.028, 0.11), (-0.18, -0.2, 0.914), g, 0.004, (pi / 2, 0.3, 0.4)), cyl(0.006, 0.12, (-0.34, -0.22, 0.907), g, 'X', 8), box((0.34, 0.22, 0.004), (-0.28, -0.16, 0.902), fabric('wb_rag', '#7a4a3a', stain=0.7, stain_col='#17130f')))
    d = dark()
    it.add(tube([(0.80, 0.33, 1.50), (0.80, 0.10, 1.95), (0.55, -0.05, 1.80)], 0.011, d, 6), lathe([(0.02, 0.10), (0.04, 0.06), (0.10, 0.0), (0.094, 0.0), (0.03, 0.055)], 14, d, (0.53, -0.06, 1.70), (-0.3, 0.3, 0), cap=False))
    it.lamp('bulb', ball(0.028, (0.525, -0.065, 1.715), None, 8, 5))


# ------------------------------------------------------------------------------------------------ perk counters
def awning(it, c1, c2, W, z, key, D0=-0.5, D1=0.35):
    """Striped awning, two posts, lit sign; returns nothing."""
    s = M('pk_post', '#8f9498', 0.4, 0.8, wear=0.2, dirt=0.45)
    a = M('pk_' + c1[1:], c1, 0.75, var=0.07, dirt=0.35, stain=0.25, weave=0.2, bevel=0.0)
    b = M('pk_' + c2[1:], c2, 0.75, var=0.07, dirt=0.4, stain=0.35, weave=0.2, bevel=0.0)
    for sx in (-1, 1):
        it.add(tube([(sx * W / 2, D1, 0), (sx * W / 2, D1, z + 0.32)], 0.02, s, 7), tube([(sx * W / 2, D1, z - 0.05), (sx * W / 2, D0, z + 0.02)], 0.011, s, 5))
    n = 8
    for k in range(n):
        x0, x1 = -W / 2 - 0.05 + k * (W + 0.1) / n, -W / 2 - 0.05 + (k + 1) * (W + 0.1) / n
        fn = lambda u, v, x0=x0, x1=x1: (x0 + (x1 - x0) * u, D1 + (D0 - 0.05 - D1) * v, z + 0.30 - 0.28 * v - 0.05 * math.sin(v * pi) + 0.008 * math.sin(u * pi + k))
        it.add(sheet(1, 5, fn, a if k % 2 else b, 0, 60))
        it.add(sheet(2, 1, lambda u, v, x0=x0, x1=x1: (x0 + (x1 - x0) * u, D0 - 0.05, z + 0.02 - (0.09 + 0.035 * math.sin(u * pi)) * v), a if k % 2 else b))
    it.add(box((1.24, 0.05, 0.36), (0, -0.06, z + 0.42), M('pk_frame', '#26282c', 0.5, 0.3, wear=0.3, dirt=0.4), 0.008), *[tube([(sx * 0.5, 0.0, z + 0.05), (sx * 0.5, -0.05, z + 0.3)], 0.012, s, 5) for sx in (-1, 1)])
    it.lamp('sign', label(key, 1.18, 1.18 * 150 / 560, (0, -0.087, z + 0.42)))
    it.lamp('bulbs', *[ball(0.024, (x, -0.28, z + 0.02), None, 7, 4) for x in (-0.35, 0.0, 0.35)])
    for x in (-0.35, 0.0, 0.35):
        it.add(cyl(0.012, 0.05, (x, -0.28, z + 0.06), dark(), segs=6))


def tumblers(it, pts, z, m=None):
    s = m or steel()
    for x, y in pts:
        it.add(lathe([(0.0, 0.0), (0.024, 0.0), (0.032, 0.075), (0.029, 0.075), (0.022, 0.004)], 10, s, (x, y, z), cap=False))


@item(0.75)
def perk_coffee(it):   # dark laminate counter with a brass boiler, filters, davara-tumbler sets
    w = M('pc_wood', '#4a2716', 0.42, color2='#3a1c0f', var=0.12, scale=4, wear=0.25, wear_col='#a87a52', wear_metal=0, dirt=0.4)
    t = M('pc_top', '#cfc8b8', 0.3, var=0.05, dirt=0.35, stain=0.35, stain_col='#4a2712')
    b = M('pc_brass', '#b8862c', 0.3, 0.92, var=0.06, dirt=0.4, wear=0.1)
    s = steel()
    W = 1.5
    it.add(box((W, 0.56, 0.92), (0, 0, 0.46), w, 0.01), box((W + 0.08, 0.64, 0.04), (0, 0, 0.94), t, 0.008), box((W - 0.1, 0.02, 0.06), (0, -0.285, 0.05), dark()))
    for k in range(3):
        it.add(box((0.44, 0.016, 0.62), (-0.49 + k * 0.49, -0.284, 0.5), w, 0.01))
    awning(it, '#5b2d14', '#e8dcc0', W, 2.02, 'perk_coffee')
    it.add(label('menu_coffee', 0.22, 0.31, (0.49, -0.2935, 0.55)))
    # boiler with a tap, pressure dome and a coffee filter pair
    it.add(lathe([(0.0, 0.0), (0.13, 0.0), (0.14, 0.02), (0.14, 0.36), (0.12, 0.42), (0.05, 0.47), (0.03, 0.53), (0.0, 0.54)], 20, b, (-0.45, 0.05, 0.99), cap=False), tube([(-0.45, -0.08, 1.05), (-0.45, -0.15, 1.05), (-0.45, -0.15, 1.01)], 0.010, b, 6), cyl(0.16, 0.03, (-0.45, 0.05, 0.975), dark(), segs=18))
    for z in (1.06, 1.20, 1.33):
        it.add(tube([(-0.45 + 0.143 * math.cos(a * pi / 10), 0.05 + 0.143 * math.sin(a * pi / 10), z) for a in range(20)], 0.006, b, 4, closed=True))
    for x, m in ((-0.12, s), (0.05, b)):
        it.add(lathe([(0.0, 0.0), (0.055, 0.0), (0.055, 0.13), (0.06, 0.135), (0.06, 0.15), (0.055, 0.15), (0.055, 0.26), (0.02, 0.275), (0.0, 0.29)], 14, m, (x, 0.08, 0.96), cap=False))
    for k in range(4):
        x, y = -0.12 + k * 0.13, -0.17
        it.add(lathe([(0.0, 0.0), (0.04, 0.0), (0.052, 0.035), (0.049, 0.035), (0.037, 0.004)], 12, s, (x, y, 0.96), cap=False))
        tumblers(it, [(x, y)], 0.964)
        it.add(cyl(0.026, 0.004, (x, y, 1.030), M('pc_cof', '#a8713c', 0.5), segs=10))
    it.add(move(ph('vintage_electric_kettle', 500, height=0.22), (0.30, 0.10, 0.96), (0, 0, 0.6)))
    it.add(lathe([(0.0, 0.0), (0.06, 0.0), (0.06, 0.16), (0.045, 0.18), (0.045, 0.2), (0.0, 0.2)], 12, M('pc_jar', '#6a3a1c', 0.2), (0.55, 0.08, 0.96), cap=False), lathe([(0.0, 0.0), (0.06, 0.0), (0.06, 0.16), (0.045, 0.18), (0.045, 0.2), (0.0, 0.2)], 12, M('pc_sugar', '#e6e2d6', 0.3), (0.67, 0.02, 0.96), cap=False))


@item(0.75)
def perk_dosa(it):     # steel cart with a hot griddle, a dosa on it, batter and chutneys, gas cylinder below
    s = M('pd_steel', '#b9bcbe', 0.34, 0.9, var=0.05, wear=0.1, dirt=0.45, stain=0.2)
    y = M('pd_yellow', '#d99a10', 0.5, var=0.06, wear=0.2, wear_col='#efd9a0', wear_metal=0, dirt=0.4)
    g = M('pd_tawa', '#26241f', 0.45, 0.6, var=0.12, stain=0.4, stain_col='#4a3418')
    d = M('pd_dosa', '#c9822c', 0.6, color2='#8f4f16', var=0.2, scale=9)
    W = 1.5
    it.add(box((W, 0.6, 0.05), (0, 0, 0.88), s, 0.008), box((W, 0.02, 0.5), (0, -0.29, 0.62), y, 0.004), *[box((0.04, 0.04, 0.86), (sx * 0.72, sy * 0.27, 0.43), s, 0.003) for sx in (-1, 1) for sy in (-1, 1)], box((W - 0.05, 0.5, 0.02), (0, 0, 0.16), s, 0.003))
    awning(it, '#c4840c', '#7a3a08', W, 2.02, 'perk_dosa')
    it.add(label('menu_dosa', 0.24, 0.34, (0.48, -0.3012, 0.62)))
    it.add(box((0.78, 0.5, 0.045), (-0.28, 0.0, 0.93), g, 0.008))
    # a big paper dosa, half rolled
    it.add(sheet(12, 6, lambda u, v: (lambda a, r: (-0.30 + r * math.cos(a), -0.02 + 0.8 * r * math.sin(a), 0.957 + 0.004 * n3(u * 6, v * 3, 1)))(u * 2 * pi, v * 0.2), d), )
    it.add(move(sheet(10, 6, lambda u, v: ((v - 0.5) * 0.42, 0.045 * math.cos(u * 1.7 * pi), 0.045 + 0.045 * math.sin(u * 1.7 * pi)), d, 0.003), (-0.05, 0.05, 0.955), (0, 0, 0.5)))
    it.add(tube([(-0.55, -0.12, 0.97), (-0.62, -0.28, 1.0)], 0.007, ply(), 5), box((0.09, 0.07, 0.003), (-0.53, -0.08, 0.96), s, rot=(0, 0, 0.4)))
    it.add(move(ph('brass_pot_01', 500, height=0.26), (0.32, 0.08, 0.905)))
    for k, c in enumerate(('#e6e2d2', '#a8321c', '#4f7a2c')):
        x = 0.24 + k * 0.17
        it.add(lathe([(0.0, 0.0), (0.05, 0.0), (0.07, 0.10), (0.066, 0.10), (0.046, 0.006)], 14, s, (x, -0.17, 0.905), cap=False), cyl(0.062, 0.004, (x, -0.17, 0.985), M(f'pd_ch{k}', c, 0.45, var=0.15), segs=14))
    it.add(move(ph('small_lpg_tank', 500, height=0.56), (0.45, 0.02, 0.17)))
    it.add(*[lathe([(0.0, 0.003), (0.11, 0.003), (0.122, 0.016), (0.126, 0.016), (0.113, 0.0), (0.0, 0.0)], 16, s, (-0.35, 0, 0.17 + k * 0.012), cap=False) for k in range(6)])


@item(0.75)
def perk_chai(it):     # green pushcart: spoked wheels, kettle, glass rack, jars of rusk
    g = M('ch_green', '#1f6a3f', 0.5, var=0.07, wear=0.4, wear_col='#b59a6a', wear_metal=0, dirt=0.45)
    w = M('ch_wood', '#8a6238', 0.7, var=0.12, scale=5, wear=0.3, wear_col='#c9a574', wear_metal=0, dirt=0.45, stain=0.3)
    s = steel()
    k_ = dark()
    W = 1.5
    it.add(box((W, 0.62, 0.05), (0, 0, 0.84), w, 0.006), box((W, 0.02, 0.24), (0, -0.30, 0.73), g, 0.004), box((W, 0.02, 0.24), (0, 0.30, 0.73), g, 0.004), *[box((0.02, 0.6, 0.24), (sx * 0.74, 0, 0.73), g, 0.004) for sx in (-1, 1)])
    for sx in (-1, 1):
        it.add(box((0.05, 0.05, 0.62), (sx * 0.68, 0.22, 0.31), g, 0.004))
        it.add(tube([(sx * 0.74, -0.25, 0.86), (sx * 0.98, -0.25, 0.92)], 0.016, w, 6))
        c = Vector((sx * 0.56, -0.16, 0.30))
        it.add(tube([(c.x, c.y + 0.29 * math.cos(a * pi / 9), c.z + 0.29 * math.sin(a * pi / 9)) for a in range(18)], 0.018, k_, 5, closed=True), cyl(0.03, 0.06, tuple(c), s, 'X', 8))
        for a in range(8):
            it.add(tube([tuple(c), (c.x, c.y + 0.28 * math.cos(a * pi / 4), c.z + 0.28 * math.sin(a * pi / 4))], 0.0045, s, 3))
    it.add(tube([(-0.56, -0.16, 0.30), (0.56, -0.16, 0.30)], 0.014, k_, 6))
    awning(it, '#1a5a35', '#e6e0c6', W, 2.0, 'perk_chai')
    it.add(label('menu_chai', 0.17, 0.24, (0.55, -0.3115, 0.73)))
    # stove, big kettle, strainer
    it.add(cyl(0.15, 0.10, (-0.42, 0.05, 0.915), k_, segs=16))
    a = M('vs_alu', '#a9abad', 0.42, 0.9, var=0.06, wear=0.1, dirt=0.5, stain=0.3, stain_col='#2c2723')
    it.add(lathe([(0.0, 0.0), (0.15, 0.0), (0.17, 0.04), (0.165, 0.15), (0.11, 0.24), (0.06, 0.26), (0.06, 0.275), (0.02, 0.29), (0.02, 0.32), (0.0, 0.325)], 20, a, (-0.42, 0.05, 0.965), cap=False), tube([(-0.28, 0.05, 1.03), (-0.18, 0.05, 1.10), (-0.13, 0.05, 1.21)], 0.018, a, 7), tube([(-0.56, 0.05, 1.16), (-0.54, 0.05, 1.36), (-0.30, 0.05, 1.36), (-0.28, 0.05, 1.16)], 0.009, a, 5, fil=0.06))
    gl = M('ch_glass', '#b9d2cc', 0.08, var=0.02, dirt=0.1)
    te = M('ch_tea', '#a8642a', 0.3)
    for i in range(4):
        for j in range(2):
            x, y = 0.02 + i * 0.085, -0.20 + j * 0.085
            it.add(lathe([(0.0, 0.002), (0.023, 0.0), (0.032, 0.09), (0.029, 0.09), (0.021, 0.006)], 8, gl, (x, y, 0.875), cap=False))
            if (i + j) % 3:
                it.add(cyl(0.026, 0.05, (x, y, 0.91), te, segs=8, r2=0.028))
    for z in (0.875, 0.92):
        it.add(tube([(-0.03, -0.25, z), (0.32, -0.25, z), (0.32, -0.065, z), (-0.03, -0.065, z)], 0.003, s, 4, closed=True))
    for k, c in enumerate(('#c98a3a', '#8a4a1c', '#d8b46a')):
        x = 0.30 + k * 0.16
        it.add(lathe([(0.0, 0.0), (0.065, 0.0), (0.07, 0.03), (0.07, 0.17), (0.05, 0.19)], 12, M(f'ch_jar{k}', c, 0.18, var=0.3, scale=30), (x, 0.12, 0.865), cap=False), cyl(0.056, 0.03, (x, 0.12, 1.07), M('ch_lid', '#b3261e', 0.45), segs=12))


@item(0.75)
def perk_noodles(it):  # lit vending machine, hot-water tap, a stool-high ledge with cups
    p = M('pn_purple', '#3a1a6a', 0.35, 0.1, var=0.05, wear=0.25, wear_col='#a08ac8', wear_metal=0, dirt=0.4)
    k_ = dark()
    s = steel()
    it.add(box((1.05, 0.78, 1.90), (0, 0.02, 1.0), p, 0.02, seg=2), box((0.98, 0.7, 0.08), (0, 0.02, 0.04), k_), box((0.70, 0.03, 1.12), (-0.13, -0.375, 1.28), k_, 0.008), box((0.24, 0.02, 0.62), (0.375, -0.375, 1.42), k_, 0.006), box((0.62, 0.03, 0.26), (-0.13, -0.375, 0.42), k_, 0.01), box((0.56, 0.012, 0.18), (-0.13, -0.395, 0.44), M('pn_flap', '#4a4e55', 0.35, 0.5, wear=0.3), 0.005))
    for q in range(12):
        it.add(box((0.035, 0.012, 0.028), (0.33 + (q % 3) * 0.045, -0.388, 1.56 - (q // 3) * 0.04), M('pn_key', '#c9ccd0', 0.4), 0.003))
    it.add(box((0.10, 0.02, 0.03), (0.375, -0.387, 1.30), s, 0.003), box((0.08, 0.02, 0.10), (0.375, -0.387, 1.19), s, 0.004))
    it.add(tube([(0.375, -0.38, 1.02), (0.375, -0.44, 1.02), (0.375, -0.44, 0.98)], 0.013, s, 6), box((0.24, 0.12, 0.02), (0.375, -0.42, 0.80), s, 0.004))
    c = M('pn_cup', '#e0442a', 0.55)
    it.add(lathe([(0.0, 0.0), (0.03, 0.0), (0.042, 0.1), (0.039, 0.1), (0.028, 0.005)], 12, c, (0.375, -0.43, 0.81), cap=False))
    it.lamp('screen_front', label('vend_noodles', 0.66, 1.08, (-0.13, -0.3915, 1.28)))
    it.add(box((1.24, 0.06, 0.36), (0, -0.30, 2.15), M('pk_frame', '#26282c', 0.5, 0.3, wear=0.3, dirt=0.4), 0.008))
    it.lamp('sign', label('perk_noodles', 1.18, 1.18 * 150 / 560, (0, -0.332, 2.15)))
    it.lamp('bulbs', box((0.03, 0.02, 1.5), (-0.51, -0.378, 1.1), None), box((0.03, 0.02, 1.5), (0.51, -0.378, 1.1), None))


@item(0.75)
def perk_bajji(it):    # red stall: kadai of oil on a burner, glass case of bajjis, chillies
    r = M('pb_red', '#a81c12', 0.48, var=0.06, wear=0.3, wear_col='#dcae8a', wear_metal=0, dirt=0.45)
    y = M('pb_yel', '#e0a81a', 0.5, dirt=0.4)
    s = steel()
    k_ = M('pb_iron', '#1e1c1a', 0.5, 0.6, stain=0.4, stain_col='#3a2412')
    W = 1.5
    it.add(box((W, 0.58, 0.88), (0, 0, 0.44), r, 0.01), box((W + 0.06, 0.64, 0.035), (0, 0, 0.90), s, 0.006), *[box((W - 0.06, 0.012, 0.05), (0, -0.294, z), y, 0.003) for z in (0.12, 0.78)])
    awning(it, '#a81c12', '#e8c23a', W, 2.02, 'perk_bajji')
    it.add(label('menu_bajji', 0.24, 0.34, (0.48, -0.2955, 0.45)))
    it.add(cyl(0.16, 0.06, (-0.42, 0.02, 0.945), dark(), segs=16), lathe([(0.0, 0.0), (0.10, 0.012), (0.19, 0.06), (0.24, 0.13), (0.25, 0.13), (0.20, 0.055), (0.11, 0.0), (0.0, -0.012)], 24, k_, (-0.42, 0.02, 0.99), cap=False), cyl(0.205, 0.004, (-0.42, 0.02, 1.085), M('pb_oil', '#7a4a10', 0.12, var=0.2), segs=22))
    for sx in (-1, 1):
        it.add(tube([(-0.42 + sx * 0.24, -0.04, 1.115), (-0.42 + sx * 0.31, 0.02, 1.15), (-0.42 + sx * 0.24, 0.08, 1.115)], 0.009, k_, 5, fil=0.03))
    bj = M('pb_bajji', '#c2761e', 0.75, color2='#8a4412', var=0.3, scale=26, bump=0.7, bump_scale=70)
    R = random.Random(5)

    def bajji(x, y, z, a, L=0.075):
        return move(lathe([(0.0, -L), (0.016, -L * 0.75), (0.024, 0.0), (0.017, L * 0.7), (0.0, L)], 6, bj, cap=False), (x, y, z), (pi / 2 + R.uniform(-0.3, 0.3), 0, a))
    for q in range(5):
        a = q * 1.3
        it.add(bajji(-0.42 + 0.11 * math.cos(a), 0.02 + 0.11 * math.sin(a), 1.088, a * 2))
    it.add(box((0.62, 0.34, 0.02), (0.30, 0.02, 0.93), s, 0.004))
    for q in range(26):
        lay = q // 12
        it.add(bajji(0.30 + R.uniform(-0.24, 0.24) * (1 - lay * 0.3), 0.02 + R.uniform(-0.09, 0.09) * (1 - lay * 0.3), 0.96 + lay * 0.034, R.uniform(-0.6, 0.6)))
    for (sx, sy) in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        it.add(box((0.012, 0.012, 0.3), (0.30 + sx * 0.33, 0.02 + sy * 0.19, 1.07), s))
    it.add(box((0.68, 0.40, 0.012), (0.30, 0.02, 1.22), s, 0.003))
    ch = M('pb_chil', '#2f7a22', 0.35)
    ch2 = M('pb_chil2', '#c22a14', 0.35)
    for q in range(9):
        it.add(tube([(0.66 + R.uniform(-0.03, 0.03), -0.2 + q * 0.012, 0.935 + 0.012 * (q % 3)), (0.62, -0.22 + q * 0.012, 0.94), (0.56 + R.uniform(-0.03, 0.03), -0.2 + q * 0.01, 0.93)], 0.0075, ch if q % 3 else ch2, 5))


@item(0.9)
def lost_found(it):    # the college's lost-property chest: blue steel trunk, brass corners, lit sign on a hoop
    b = M('lf_blue', '#1d4a78', 0.42, 0.15, var=0.06, wear=0.4, dirt=0.45, dust=0.25, bevel=0.006)
    br = M('lf_brass', '#b8862c', 0.35, 0.9, wear=0.1, dirt=0.4)
    i = M('lf_in', '#e2c88a', 0.8, var=0.05)
    s = steel()
    W, D, H = 1.5, 0.72, 0.74
    it.add(box((W, 0.02, H), (0, -D / 2, H / 2 + 0.06), b, 0.006), box((W, 0.02, H), (0, D / 2, H / 2 + 0.06), b, 0.006), box((0.02, D, H), (-W / 2, 0, H / 2 + 0.06), b, 0.006), box((0.02, D, H), (W / 2, 0, H / 2 + 0.06), b, 0.006), box((W, D, 0.03), (0, 0, 0.06), b, 0.004),
           box((W - 0.03, 0.006, H - 0.04), (0, D / 2 - 0.016, H / 2 + 0.07), i), box((W - 0.03, 0.006, H - 0.04), (0, -D / 2 + 0.016, H / 2 + 0.07), i))
    for sx in (-1, 1):
        for sy in (-1, 1):
            it.add(box((0.07, 0.07, 0.07), (sx * (W / 2 - 0.025), sy * (D / 2 - 0.025), 0.10), br, 0.01), box((0.05, 0.05, H), (sx * (W / 2 - 0.012), sy * (D / 2 - 0.012), H / 2 + 0.06), br, 0.006), cyl(0.04, 0.05, (sx * 0.65, sy * 0.28, 0.03), dark(), 'X', 10))
        it.add(tube([(sx * (W / 2 + 0.01), -0.1, 0.52), (sx * (W / 2 + 0.05), -0.08, 0.47), (sx * (W / 2 + 0.05), 0.08, 0.47), (sx * (W / 2 + 0.01), 0.1, 0.52)], 0.011, s, 6, fil=0.03))
    for x in (-0.45, 0, 0.45):
        it.add(box((0.05, 0.012, H), (x, -D / 2 - 0.012, H / 2 + 0.06), br if x else b, 0.004))
    # hoop and sign
    it.add(tube([(-0.68, 0.40, 0.0), (-0.68, 0.40, 1.86), (0.68, 0.40, 1.86), (0.68, 0.40, 0.0)], 0.022, s, 8, fil=0.12), box((1.42, 0.05, 0.40), (0, 0.38, 1.66), M('pk_frame', '#26282c', 0.5, 0.3, wear=0.3, dirt=0.4), 0.008))
    it.lamp('sign', label('lost_found', 1.36, 0.34, (0, 0.353, 1.66)))
    it.lamp('bulbs', *[ball(0.022, (-0.66 + k * 0.132, 0.35, 1.88), None, 7, 4) for k in range(11)])
    it.lamp('glow', box((W - 0.06, D - 0.06, 0.01), (0, 0, 0.52), None))
    it.lamp('seam', box((W - 0.02, 0.004, 0.014), (0, -D / 2 - 0.004, H + 0.066), None))
    # things people lost, just under the rim
    it.add(move(lib.join([sheet(6, 6, lambda u, v: ((u - 0.5) * 0.4, (v - 0.5) * 0.3, 0.05 * n3(u * 3, v * 3, 1) + 0.03), fabric('lf_j1', '#7a2c3a'))], 'j'), (-0.45, 0.02, 0.60), (0.1, 0.2, 0.3)), box((0.24, 0.17, 0.05), (0.1, 0.05, 0.59), M('lf_book', '#2d5e3a', 0.6), 0.006, (0.1, 0.1, 0.5)), move(ball(0.11, (0, 0, 0), M('lf_ball', '#d8d4c8', 0.5, stain=0.3), 12, 8), (0.42, -0.02, 0.62)), box((0.10, 0.2, 0.012), (-0.12, -0.12, 0.60), dark(), 0.003, (0.2, 0.1, 0.8)))
    LW = W + 0.02
    lid = [sheet(1, 8, lambda u, v: ((u - 0.5) * LW, (0.5 - v) * (D + 0.03), H + 0.075 + 0.14 * math.sin(v * pi)), b, 0.012, 40)]
    for sx in (-1, 1):
        lid.append(lib.prism('end', [((k / 8 - 0.5) * (D + 0.02), 0.14 * math.sin(k / 8 * pi)) for k in range(9)], 'X', 0, 0.02, b))
        move(lid[-1], (sx * (LW / 2 - 0.01) - 0.01, 0, H + 0.07))
    for x in (-0.45, 0.45, -0.72, 0.72):
        lid.append(sheet(1, 8, lambda u, v, x=x: (x + (u - 0.5) * 0.05, (0.5 - v) * (D + 0.05), H + 0.082 + 0.145 * math.sin(v * pi)), br, 0.008, 40))
    lid.append(box((0.12, 0.02, 0.12), (0, -D / 2 - 0.02, H + 0.03), br, 0.006))
    it.part('lid', (0, D / 2, H + 0.07), *lid, apart=(0, 0, 1.4))


# ------------------------------------------------------------------------------------------------ pickups
@item(1.0)
def note(it):
    it.add(label('note', 0.21, 0.297, (0, 0, 0.012), (-pi / 2, 0, 0.12), nx=4, ny=4, fn=lambda x, z: (0, -0.9 * max(0.0, x * 0.8 + z * 0.5) ** 2 - 0.004, 0)))
    b = label('swatch', 0.21, 0.297, (0, 0, 0.0105), (-pi / 2, 0, 0.12), nx=4, ny=4, fn=lambda x, z: (0, -0.9 * max(0.0, x * 0.8 + z * 0.5) ** 2 - 0.004, 0))
    b.data.flip_normals()
    it.add(b, move(lathe([(0.0, 0.0), (0.03, 0.004), (0.035, 0.016), (0.02, 0.028), (0.0, 0.03)], 7, M('nt_stone', '#6d6a64', 0.9, var=0.2, dirt=0.3), cap=False), (-0.05, 0.08, 0.012), (0, 0, 0.4), (1.3, 0.9, 1)))


@item(1.1)
def scrap_box(it):     # wooden crate of useful junk
    w = M('pl_wood', '#a07c50', 0.9, color2='#7a6244', var=0.14, scale=5, dirt=0.5, stain=0.3, bevel=0.003)
    s = steel()
    r = M('sb_rust', '#7a4a2c', 0.8, 0.5, var=0.2, dirt=0.4)
    c = M('sb_cu', '#b0622c', 0.4, 0.85)
    for z in (0.05, 0.145, 0.24):
        it.add(*[box((0.56, 0.018, 0.085), (0, sy * 0.19, z), w, 0.003) for sy in (-1, 1)], *[box((0.018, 0.36, 0.085), (sx * 0.27, 0, z), w, 0.003) for sx in (-1, 1)])
    it.add(box((0.54, 0.36, 0.015), (0, 0, 0.012), w), *[box((0.04, 0.04, 0.28), (sx * 0.245, sy * 0.165, 0.14), w) for sx in (-1, 1) for sy in (-1, 1)])
    it.add(box((0.50, 0.33, 0.02), (0, 0, 0.17), r))

    def gear(R0, h, m, n=10):
        pts = []
        for k in range(n * 2):
            a = k * pi / n
            q = R0 if k % 2 else R0 * 0.82
            pts += [(q * math.cos(a - 0.09), q * math.sin(a - 0.09)), (q * math.cos(a + 0.09), q * math.sin(a + 0.09))]
        return lib.prism('g', pts, 'Z', 0, h, m, 0.002)
    it.add(move(gear(0.09, 0.025, s), (-0.13, 0.02, 0.21), (0.5, 0.2, 0)), move(gear(0.06, 0.03, r), (0.05, -0.09, 0.20), (0.3, -0.4, 0)), move(gear(0.045, 0.02, c), (0.17, 0.09, 0.20), (-0.3, 0.3, 0)))
    it.add(tube([(-0.2, -0.13, 0.2), (0.22, 0.05, 0.31)], 0.018, s, 8), tube([(0.0, 0.13, 0.19), (0.1, -0.1, 0.34)], 0.012, r, 7))
    for k in range(3):
        it.add(tube([(0.15 + 0.06 * math.cos(a * pi / 5), -0.06 + 0.06 * math.sin(a * pi / 5), 0.21 + k * 0.012) for a in range(10)], 0.006, [c, M('sb_wire', '#b3261e', 0.5), M('sb_wire2', '#2a6a3a', 0.5)][k], 4, closed=True))
    it.add(move(ph('circuit_board', 300, height=None), (-0.05, 0.08, 0.22), (0.4, 0.3, 0.3)))


@item(0.9)
def ammo_box(it):      # army crate with the lid as a part, cartridge boxes and magazines inside
    it.add(move(ph('wooden_military_crate', 1100, keep=lambda o: 'lid' not in o.name), (0, 0, 0), (0, 0, 0), 0.82))
    lid = ph('wooden_military_crate', 600, keep=lambda o: 'lid' in o.name)
    b = [v.co.copy() for v in lid.data.vertices]
    move(lid, (0, 0, 0), (0, 0, 0), 0.82)
    it.part('lid', (0, 0.215, 0.335), move(lid, (0, 0, 0.335)), apart=(0, 0, 0.9))
    c = M('ab_card', '#7a6a3a', 0.8, var=0.08, dirt=0.35)
    br = M('ab_brass', '#b8862c', 0.3, 0.9)
    k_ = M('wb_gun', '#2a2d31', 0.35, 0.8, wear=0.3)
    for i in range(5):
        it.add(box((0.15, 0.12, 0.1), (-0.36 + i * 0.175, 0.08, 0.26), c, 0.003), box((0.03, 0.1, 0.16), (-0.34 + i * 0.17, -0.09, 0.27), k_, 0.004, (0.25, 0, 0.05 * i)))
    for i in range(14):
        it.add(cyl(0.006, 0.05, (-0.36 + i * 0.055, -0.03, 0.315), br, 'Y', 6))


@item(1.0)
def tulsi(it):         # painted masonry pot on a plinth, holy basil, a clay lamp
    r = M('tu_red', '#8f2f1c', 0.85, var=0.1, wear=0.3, wear_col='#b8a48c', wear_metal=0, dirt=0.45, stain=0.25)
    w = M('tu_white', '#e2dccb', 0.85, var=0.05, dirt=0.4, stain=0.2)
    g = M('tu_leaf', '#3f6a2c', 0.6, color2='#5a7a34', var=0.2, scale=12, dirt=0.1, bevel=0.0)
    g2 = M('tu_leaf2', '#54502c', 0.65, var=0.2, dirt=0.1, bevel=0.0)
    st = M('tu_stem', '#5a4030', 0.8)
    cl = M('tu_clay', '#9a5230', 0.85, dirt=0.3)
    it.add(box((0.56, 0.56, 0.12), (0, 0, 0.06), r, 0.01), box((0.46, 0.46, 0.09), (0, 0, 0.165), w, 0.008), box((0.36, 0.36, 0.28), (0, 0, 0.35), r, 0.008), box((0.48, 0.48, 0.06), (0, 0, 0.52), w, 0.01), box((0.44, 0.44, 0.10), (0, 0, 0.60), r, 0.01), box((0.36, 0.36, 0.01), (0, 0, 0.652), M('tu_soil', '#3a2a1e', 0.95, var=0.2), 0))
    for sy, sx in ((-1, 0), (1, 0), (0, -1), (0, 1)):       # painted lozenges and stripes
        a = 0 if sy else pi / 2
        o = [box((0.10, 0.004, 0.10), (0, -0.1815, 0.35), w, rot=(0, pi / 4, 0)), box((0.04, 0.006, 0.04), (0, -0.1825, 0.35), M('tu_yel', '#d9a21a', 0.8), rot=(0, pi / 4, 0))] + [box((0.012, 0.004, 0.28), (q * 0.13, -0.1812, 0.35), w) for q in (-1, 1)]
        it.add(*[move(q, (0, 0, 0), (0, 0, a if (sy <= 0 and sx <= 0) else a + pi)) for q in o])
    R = random.Random(11)
    leaf_v, leaf_f, leaf_v2, leaf_f2 = [], [], [], []
    for k in range(17):
        a = k * 2.4
        L = 0.26 + R.random() * 0.24
        t = 0.12 + R.random() * 0.4
        p0 = Vector((0.03 * math.cos(a), 0.03 * math.sin(a), 0.65))
        p1 = p0 + Vector((math.sin(t) * math.cos(a) * L, math.sin(t) * math.sin(a) * L, math.cos(t) * L))
        pm = (p0 + p1) / 2 + Vector((0, 0, 0.02))
        it.add(tube([p0, pm, p1], 0.0035, st, 3))
        for q in range(11):
            f = 0.2 + 0.8 * q / 10
            c = p0.lerp(p1, f)
            for h in range(3):
                b = R.random() * 6.28
                d = Vector((math.cos(b), math.sin(b), 0.25 + R.random() * 0.3)).normalized()
                sd = d.cross(Vector((0, 0, 1))).normalized() * (0.017 + R.random() * 0.009)
                ln = 0.055 + R.random() * 0.03
                V, F = (leaf_v, leaf_f) if R.random() < 0.8 else (leaf_v2, leaf_f2)
                i0 = len(V)
                V += [c, c + d * ln * 0.5 + sd, c + d * ln, c + d * ln * 0.5 - sd]
                F.append((i0, i0 + 1, i0 + 2, i0 + 3))
    it.add(lib.new_obj('lv', leaf_v, leaf_f, g), lib.new_obj('lv2', leaf_v2, leaf_f2, g2))
    it.add(lathe([(0.0, 0.0), (0.02, 0.0), (0.042, 0.018), (0.038, 0.02), (0.02, 0.008), (0.0, 0.007)], 12, cl, (0.0, -0.215, 0.12), cap=False))
    it.lamp('flame', lathe([(0.0, 0.0), (0.006, 0.01), (0.0065, 0.018), (0.002, 0.036), (0.0, 0.044)], 6, None, (0.0, -0.245, 0.137), cap=False))
    mg = M('tn_or', '#e07a10', 0.85, var=0.2, scale=60)
    for k in range(20):
        a = k * pi / 10
        q = 0.27 / max(abs(math.cos(a)), abs(math.sin(a)))
        it.add(lathe([(0.0, -0.018), (0.024, 0.0), (0.0, 0.018)], 5, mg, (q * math.cos(a) * 0.93, q * math.sin(a) * 0.93, 0.555), cap=False))


@item(1.1)
def medkit(it):
    rc = ('grey', '#d9dad2', 5.5)
    w = ph('medical_box', 700, keep=lambda o: 'lid' not in o.name and 'latch' not in o.name, recolor=rc)
    it.add(w)
    bz = 0.066
    lid = ph('medical_box', 400, keep=lambda o: 'lid' in o.name, recolor=rc)
    it.part('lid', (0, 0.17, bz), move(lid, (0, 0, bz)), move(label('relief_cross', 0.16, 0.16, (0, 0, bz + 0.0345), (-pi / 2, 0, 0)), (0, 0, 0)), apart=(0, 0, 0.6))
    b = M('mk_band', '#e6e2d4', 0.9, weave=0.3)
    r = M('mk_red', '#b3261e', 0.5)
    g = M('mk_green', '#2d7a5a', 0.4)
    it.add(*[cyl(0.026, 0.06, (-0.18 + k * 0.06, 0.06, 0.055), b, 'X', 10) for k in range(3)], box((0.12, 0.08, 0.03), (0.05, 0.05, 0.05), r, 0.004), *[cyl(0.018, 0.07, (0.16 + k * 0.04, 0.04, 0.05), g, segs=9) for k in range(2)], box((0.18, 0.09, 0.02), (-0.08, -0.07, 0.05), b, 0.006), box((0.13, 0.07, 0.025), (0.12, -0.07, 0.05), M('mk_blue', '#2a5f9a', 0.5), 0.004))


@item(0.9)
def bus_toolbox(it):   # mechanic's box with the lid and tray open, belt and hose beside it
    it.add(move(ph('metal_toolbox', 700, keep=lambda o: 'lid' not in o.name and 'handle' not in o.name, recolor=('grey', '#c23a22', 3.0)), (0, 0, 0), (0, 0, 0), 1.35))
    lid = ph('metal_toolbox', 700, keep=lambda o: 'lid' in o.name, recolor=('grey', '#c23a22', 3.0))
    it.part('lid', (0, 0.15, 0.165), move(move(lid, (0, 0, 0), (0, 0, 0), 1.35), (0, 0, 0.165)), apart=(0, 0, 0.7))
    k_ = dark()
    s = steel()
    for mid, x, y, a in (('adjustable_wrench', 0.36, -0.10, 0.6), ('combination_wrench', 0.33, 0.05, 1.2)):
        o = ph(mid, 200)
        d = [max(v.co[i] for v in o.data.vertices) - min(v.co[i] for v in o.data.vertices) for i in range(3)]
        if d[2] > min(d):       # stands on its end or edge in the scan: lay it down
            move(o, (0, 0, 0), (pi / 2, 0, 0) if d[1] == min(d) else (0, pi / 2, 0))
        mn = min(v.co.z for v in o.data.vertices)
        it.add(move(o, (x, y, -mn), (0, 0, a)))
    it.add(tube([(-0.40 + 0.11 * math.cos(a * pi / 8) * (1 + 0.3 * math.cos(a * pi / 8)), -0.03 + 0.15 * math.sin(a * pi / 8), 0.012 + 0.006 * math.sin(a)) for a in range(16)], 0.011, k_, 5, closed=True), tube([(-0.1, -0.24, 0.03), (0.05, -0.27, 0.03), (0.18, -0.22, 0.03)], 0.028, k_, 8), *[tube([(0.18 + q, -0.22 - q, 0.0) , (0.18 + q, -0.22 - q, 0.055)], 0.004, s, 4) for q in (0,)])


@item(0.7)
def supply_drop(it):   # 1.3 m relief crate under its collapsed parachute, strobe on top; front flap falls open
    o = M('sd_olive', '#59603c', 0.7, var=0.08, wear=0.3, wear_col='#a9976a', wear_metal=0, dirt=0.45, dust=0.3)
    s = M('sd_strap', '#c9a83a', 0.85, weave=0.4)
    st = steel()
    c = M('sd_chute', '#d9562a', 0.8, color2='#c9481c', var=0.08, dirt=0.3, bevel=0.0)
    c2 = M('sd_chute2', '#e4e0d2', 0.8, var=0.06, dirt=0.35, bevel=0.0)
    W, D, H = 1.3, 0.95, 0.95
    it.add(box((W, 0.04, H), (0, D / 2, H / 2 + 0.12), o, 0.008), box((0.04, D, H), (-W / 2, 0, H / 2 + 0.12), o, 0.008), box((0.04, D, H), (W / 2, 0, H / 2 + 0.12), o, 0.008), box((W + 0.04, D + 0.04, 0.05), (0, 0, H + 0.13), o, 0.01), box((W, D, 0.05), (0, 0, 0.13), o, 0.006), *[box((0.12, D, 0.1), (x, 0, 0.05), ply(), 0.004) for x in (-0.55, 0, 0.55)])
    for x in (-0.36, 0.36):
        it.add(box((0.07, D + 0.07, 0.008), (x, 0, H + 0.162), s), box((0.07, 0.008, H), (x, D / 2 + 0.027, H / 2 + 0.14), s))
    for x, z, a, b2 in ((-0.4, 0.3, 0.36, 0.3), (0.05, 0.3, 0.42, 0.34), (0.42, 0.26, 0.26, 0.2), (-0.3, 0.62, 0.4, 0.28), (0.25, 0.64, 0.44, 0.28)):
        it.add(box((a, 0.5, b2), (x, 0.08, z + 0.0), M('ct_card', '#b98f5b', 0.9, var=0.07, dirt=0.4), 0.004))
    it.add(label('relief_cross', 0.2, 0.2, (0.05, -0.1715, 0.3)), label('relief_cross', 0.18, 0.18, (-0.3, -0.1715, 0.62)))
    F = [box((W - 0.04, 0.04, H), (0, -D / 2, H / 2 + 0.12), o, 0.008)] + [box((0.07, 0.008, H), (x, -D / 2 - 0.024, H / 2 + 0.12), s) for x in (-0.36, 0.36)]
    it.part('flap', (0, -D / 2, 0.12), *F, label('stencil', 0.62, 0.36, (0, -D / 2 - 0.0225, 0.62)), apart=(0, -1.4, 0))

    def ch(k):
        def fn(u, v):
            a = (k + u) / 10 * 2 * pi
            r = 0.15 + v * 1.55
            x, y = 0.55 + r * math.cos(a) * 1.05, 0.95 + r * math.sin(a) * 0.95
            on = max(0.0, 1 - max(abs(x) / 0.72, abs(y) / 0.55) ** 6)
            z = (H + 0.19) * min(1.0, on * 1.6) + 0.12 * abs(math.sin(a * 5)) * v * (1 - on) + 0.10 * (1 - v) * (0 if on > 0 else 1) + 0.05 * n3(x, y, 2, 3)
            return (x, y, max(0.012, z))
        return fn
    it.add(*[sheet(3, 9, ch(k), c if k % 2 else c2, 0, 80) for k in range(10)])
    it.add(*[tube([(sx * 0.6, 0.42, H + 0.16), (0.3 + sx * 0.5, 1.3, 0.5), (0.5 + sx * 0.8, 1.9, 0.05)], 0.004, dark(), 3) for sx in (-1, 1)])
    it.add(cyl(0.05, 0.05, (-0.45, -0.3, H + 0.18), dark(), segs=10))
    it.lamp('strobe', cyl(0.04, 0.08, (-0.45, -0.3, H + 0.245), None, segs=10))


# ------------------------------------------------------------------------------------------------ doors, 2.2 x 2.4 m
@item(0.7)
def door_metal(it):
    g = M('dm_grey', '#5f6f78', 0.45, 0.3, var=0.05, wear=0.4, dirt=0.55, dust=0.2, bevel=0.005)
    h = M('dm_haz', '#d9a416', 0.5, 0.1, stripes=((0, 2), 0.2, 0.5, '#1a1b1d'), wear=0.4, dirt=0.4)
    s = steel()
    f = M('dm_frame', '#3a4046', 0.5, 0.4, wear=0.35, dirt=0.5)
    it.add(box((0.10, 0.16, 2.4), (-1.05, 0, 1.2), f, 0.006), box((0.10, 0.16, 2.4), (1.05, 0, 1.2), f, 0.006), box((2.2, 0.16, 0.12), (0, 0, 2.34), f, 0.006))
    it.add(box((0.30, 0.05, 0.10), (0, -0.09, 2.34), dark(), 0.006))
    it.lamp('red', box((0.10, 0.02, 0.05), (-0.07, -0.12, 2.34), None))
    it.lamp('green', box((0.10, 0.02, 0.05), (0.07, -0.12, 2.34), None))
    for sx, nm in ((-1, 'left'), (1, 'right')):
        cx = sx * 0.4975
        P = [box((0.985, 0.05, 2.26), (cx, 0, 1.145), g, 0.006), box((0.97, 0.054, 0.2), (cx, 0, 0.12), h)]
        for z in (0.5, 1.75):
            P.append(box((0.80, 0.062, 0.05), (cx, 0, z), g, 0.006))
        for sy in (-1, 1):
            P += [box((0.62, 0.03, 0.05), (cx - sx * 0.05, sy * 0.055, 1.05), s, 0.006), box((0.05, 0.04, 0.09), (cx + sx * 0.24, sy * 0.04, 1.05), s, 0.004), box((0.05, 0.04, 0.09), (cx - sx * 0.34, sy * 0.04, 1.05), s, 0.004), box((0.18, 0.012, 0.44), (cx, sy * 0.026, 1.45), dark(), 0.004)]
        for q in range(8):
            for x in (0.06, 0.93):
                P.append(cyl(0.012, 0.064, (sx * x, 0, 0.3 + q * 0.27), g, 'Y', 6))
        it.part(nm, (sx * 0.99, 0, 0), *P, apart=(0, 0, 0))
    it.part('sign', (0, 0, 0), label('notice_out', 0.42, 0.29, (-0.5, -0.0335, 1.98)))


@item(0.55)
def door_chained(it):  # collapsible channel gate, chain and padlock
    g = M('dc_iron', '#4d5a50', 0.6, 0.45, var=0.08, wear=0.45, wear_col='#8a5a3a', wear_metal=0.4, dirt=0.55)
    f = M('dm_frame', '#3a4046', 0.5, 0.4)
    s = steel()
    it.add(box((2.2, 0.06, 0.05), (0, 0, 2.37), f, 0.004), box((2.2, 0.05, 0.02), (0, 0, 0.01), f), box((0.05, 0.06, 2.4), (-1.075, 0, 1.2), f, 0.004), box((0.05, 0.06, 2.4), (1.075, 0, 1.2), f, 0.004))
    n = 7
    for sx, nm in ((-1, 'left'), (1, 'right')):
        P = []
        w = 1.05 / n
        for k in range(n + 1):
            x = sx * (1.05 - k * w)
            P.append(box((0.022, 0.018, 2.3), (x, 0.0, 1.18), g, 0.0))
        for k in range(n):
            x0, x1 = sx * (1.05 - k * w), sx * (1.05 - (k + 1) * w)
            for z in (0.35, 0.75, 1.15, 1.55, 1.95):
                P.append(tube([(x0, -0.014, z - 0.13), (x1, -0.014, z + 0.13)], 0.007, g, 3))
                P.append(tube([(x0, 0.014, z + 0.13), (x1, 0.014, z - 0.13)], 0.007, g, 3))
        P.append(box((0.045, 0.045, 2.3), (sx * 0.024, 0, 1.18), g, 0.003))
        it.part(nm, (sx * 1.05, 0, 0), *P)
    C = []
    for k in range(18):
        a = k / 18 * 2 * pi
        p = Vector((0.13 * math.cos(a) * 1.1, -0.045 - 0.02 * math.cos(a * 2), 1.12 + 0.10 * math.sin(a) - 0.05 * math.cos(a) ** 2))
        lk = tube([(0.019, 0, 0), (0.013, 0.0, 0.010), (-0.013, 0.0, 0.010), (-0.019, 0, 0), (-0.013, 0.0, -0.010), (0.013, 0.0, -0.010)], 0.0042, s, 4, closed=True)
        C.append(move(lk, tuple(p), (k % 2 * pi / 2, -a - pi / 2, 0)))
    C += [box((0.075, 0.028, 0.065), (0.02, -0.09, 0.93), M('dc_brass', '#b8862c', 0.35, 0.9, wear=0.2, dirt=0.4), 0.006, seg=2), tube([(-0.005, -0.09, 0.96), (-0.005, -0.09, 1.0), (0.045, -0.09, 1.0), (0.045, -0.09, 0.96)], 0.006, s, 6, fil=0.02)]
    it.part('chain', (0, -0.05, 1.12), *C)


def _brass():
    """Beaten brass: hammer dents all over, tarnish towards the rim, polished where the mallet has hit it for years
    (point attribute 'struck': 1 in the middle, 0 at the rim)."""
    m = M('bl_brass', '#8f7436', 0.44, 1.0, var=0.16, scale=11, dirt=0.35, dirt_col='#2e2412', stain=0.35, stain_col='#4a3614')
    nt = m.node_tree
    if nt.nodes.get('struck'):
        return m
    N, L = nt.nodes, nt.links
    info = lib.MATINFO[m.name]
    bsdf = info['bsdf']

    def new(t, **kw):
        n = N.new(t)
        for k, v in kw.items():
            setattr(n, k, v)
        return n

    def ramp(src, a, b, c, d):
        r = new('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        for k, v in (('From Min', a), ('From Max', b), ('To Min', c), ('To Max', d)):
            r.inputs[k].default_value = v
        L.new(src, r.inputs['Value'])
        return r.outputs['Result']

    def math2(op, a, b):
        n = new('ShaderNodeMath', operation=op)
        for k, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                n.inputs[k].default_value = v
            else:
                L.new(v, n.inputs[k])
        return n.outputs[0]

    def mixc(f, a, b, blend='MIX'):
        n = new('ShaderNodeMix', data_type='RGBA', blend_type=blend)
        if isinstance(f, (int, float)):
            n.inputs['Factor'].default_value = f
        else:
            L.new(f, n.inputs['Factor'])
        for k, v in ((6, a), (7, b)):
            if isinstance(v, tuple):
                n.inputs[k].default_value = v
            else:
                L.new(v, n.inputs[k])
        return n.outputs[2]
    a = new('ShaderNodeAttribute', name='struck', attribute_name='struck')
    tc = new('ShaderNodeTexCoord')
    n1 = new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 24.0; n1.inputs['Detail'].default_value = 6.0
    L.new(tc.outputs['Object'], n1.inputs['Vector'])
    vo = new('ShaderNodeTexVoronoi', feature='SMOOTH_F1'); vo.inputs['Scale'].default_value = 44.0; vo.inputs['Smoothness'].default_value = 0.35
    L.new(tc.outputs['Object'], vo.inputs['Vector'])
    dent = ramp(vo.outputs['Distance'], 0.05, 0.65, 0.0, 1.0)                    # 0 in the pit of a dent, 1 on the ridges
    # colour: dark pits and rim, bright ridges, polished middle with a ragged edge
    cur = bsdf.inputs['Base Color'].links[0].from_socket
    sh = new('ShaderNodeCombineColor')
    v = math2('MULTIPLY', ramp(dent, 0.0, 1.0, 0.62, 1.30), ramp(a.outputs['Fac'], 0.0, 0.22, 0.55, 1.0))
    for k in range(3):
        L.new(v, sh.inputs[k])
    cur = mixc(1.0, cur, sh.outputs[0], 'MULTIPLY')
    pol = ramp(math2('ADD', a.outputs['Fac'], math2('MULTIPLY', math2('SUBTRACT', n1.outputs[0], 0.5), 0.75)), 0.34, 0.86, 0.0, 1.0)
    cur = mixc(math2('MULTIPLY', pol, ramp(dent, 0.0, 1.0, 0.55, 1.0)), cur, (0.90, 0.71, 0.34, 1.0))
    L.new(cur, bsdf.inputs['Base Color'])
    rl = bsdf.inputs['Roughness'].links[0].from_socket
    mr = new('ShaderNodeMix', data_type='FLOAT')
    L.new(pol, mr.inputs['Factor']); L.new(rl, mr.inputs[2]); mr.inputs[3].default_value = 0.22
    L.new(mr.outputs[0], bsdf.inputs['Roughness'])
    bn = new('ShaderNodeBump'); bn.inputs['Strength'].default_value = 0.9; bn.inputs['Distance'].default_value = 0.006
    L.new(dent, bn.inputs['Height'])
    L.new(bsdf.inputs['Normal'].links[0].from_socket, bn.inputs['Normal'])
    L.new(bn.outputs['Normal'], bsdf.inputs['Normal'])
    info['base'] = cur
    return m


@item(1.7)
def bell(it):          # the college bell: a beaten brass disc on a chain in a steel frame, mallet on a hook
    f = M('bl_frame', '#23282b', 0.5, 0.45, var=0.08, wear=0.4, wear_col='#8a8d8c', dirt=0.5, dust=0.3, bevel=0.004)
    s = steel()
    b = _brass()
    P = []
    for sx in (-1, 1):
        P += [box((0.06, 0.06, 1.66), (sx * 0.44, 0, 0.83), f, 0.004), box((0.07, 0.62, 0.05), (sx * 0.44, 0, 0.025), f, 0.004)]
        for sy in (-1, 1):
            P.append(tube([(sx * 0.44, sy * 0.27, 0.05), (sx * 0.44, sy * 0.02, 0.52)], 0.016, f, 6))
            P.append(cyl(0.014, 0.02, (sx * 0.44, sy * 0.24, 0.056), s, segs=6))
        P.append(tube([(sx * 0.42, 0, 1.40), (sx * 0.24, 0, 1.64)], 0.015, f, 6))
    P += [box((1.04, 0.075, 0.075), (0, 0, 1.68), f, 0.006), box((0.88, 0.04, 0.04), (0, 0, 0.30), f, 0.004)]
    P += [tube([(0, 0, 1.66), (0, 0, 1.62), (0.022, 0, 1.60), (0, 0, 1.578), (-0.022, 0, 1.60)], 0.008, s, 6, fil=0.01)]     # eye under the beam
    P += [tube([(0.44, -0.03, 1.20), (0.44, -0.075, 1.19), (0.44, -0.085, 1.225)], 0.007, s, 6, fil=0.015)]                  # mallet hook
    # name plate on the beam, a gooseneck lamp over it
    P += [box((0.46, 0.012, 0.114), (0, -0.045, 1.79), f, 0.003), box((0.03, 0.02, 0.12), (-0.15, -0.032, 1.75), f), box((0.03, 0.02, 0.12), (0.15, -0.032, 1.75), f)]
    P += [tube([(-0.36, 0, 1.71), (-0.36, -0.0, 1.98), (-0.30, -0.16, 2.02), (-0.24, -0.27, 1.97)], 0.011, f, 7, fil=0.08)]
    shade = lathe([(0.018, 0.05), (0.03, 0.04), (0.085, -0.03), (0.09, -0.035), (0.082, -0.03), (0.028, 0.034)], 16, M('bl_shade', '#2f5a45', 0.4, 0.2, wear=0.35, dirt=0.4), cap=False)
    P.append(move(shade, (-0.225, -0.295, 1.945), (-0.75, 0.5, 0)))
    it.add(*P)
    it.add(label('bell_sign', 0.44, 0.44 * 104 / 420, (0, -0.0525, 1.79)))
    it.lamp('bulb', ball(0.03, (-0.215, -0.275, 1.915), None, 10, 6))
    # disc: r 0.225, 16 mm thick, slightly dished, hung from two holes near its rim
    R, zc = 0.225, 1.16
    rings = [0.0, 0.03, 0.06, 0.09, 0.12, 0.15, 0.18, 0.205, 0.219, R]
    prof = [(r, -0.008 - 0.004 * (1 - (r / R) ** 2)) for r in rings] + [(R + 0.001, 0.0)] + [(r, 0.008 - 0.004 * (1 - (r / R) ** 2)) for r in reversed(rings)]
    d = lathe(prof, 40, b, axis='Z', cap=False)
    me = d.data
    att = me.attributes.new('struck', 'FLOAT', 'POINT')
    rnd = random.Random(5)
    for v in me.vertices:
        q = math.hypot(v.co.x, v.co.y)
        th = math.atan2(v.co.y, v.co.x)
        att.data[v.index].value = max(0.0, 1.0 - math.hypot(v.co.x - 0.010, v.co.y + 0.012) / 0.232)
        if 0.02 < q < 0.21:
            v.co.z += 0.0016 * math.sin(th * 7 + q * 60) * math.sin(q * 95 + th * 3) + rnd.uniform(-0.0007, 0.0007)
        elif q >= 0.21:
            w = 1 + 0.006 * math.sin(th * 5 + 1) + 0.004 * math.sin(th * 11)
            v.co.x *= w; v.co.y *= w
    me.update()
    d = move(d, (0, 0, zc), (pi / 2, 0, 0))
    D = [d]
    for sx in (-1, 1):
        D.append(tube([(sx * 0.05, -0.016, zc + 0.19), (sx * 0.05, -0.012, zc + 0.215), (sx * 0.045, 0.0, zc + 0.235), (sx * 0.05, 0.012, zc + 0.215), (sx * 0.05, 0.016, zc + 0.19)], 0.005, s, 6, fil=0.006))
        D.append(cyl(0.011, 0.024, (sx * 0.05, 0, zc + 0.185), dark(), 'Y', 8))
        n = 7
        for k in range(n):       # chain up to the eye
            a, c2 = Vector((sx * 0.045, 0, zc + 0.236)), Vector((0, 0, 1.585))
            p = a.lerp(c2, (k + 0.5) / n)
            lk = tube([(0.0, 0, 0.020), (0.009, 0, 0.012), (0.009, 0, -0.012), (0.0, 0, -0.020), (-0.009, 0, -0.012), (-0.009, 0, 0.012)], 0.0036, s, 4, closed=True)
            D.append(move(lk, tuple(p), (0, -sx * math.atan2(0.045, 1.585 - zc - 0.236), k % 2 * pi / 2)))
    it.part('disc', (0, 0, 1.59), *D)
    w = M('bl_wood', '#8a5a30', 0.6, color2='#6a4322', var=0.14, scale=7, dirt=0.45, wear=0.25, wear_col='#c79a63', wear_metal=0)
    h = M('bl_handle', '#a87a48', 0.55, color2='#8f6338', var=0.12, scale=6, dirt=0.4)
    zt = 1.205                    # hangs from a loop on the hook
    it.part('mallet', (0.44, -0.082, zt), tube([(0.44, -0.082, zt + 0.012), (0.452, -0.082, zt - 0.012), (0.44, -0.082, zt - 0.03), (0.428, -0.082, zt - 0.012)], 0.0025, M('bt_rope', '#c9b88a', 0.95), 4, closed=True),
            tube([(0.44, -0.082, zt - 0.025), (0.44, -0.082, zt - 0.20), (0.44, -0.082, zt - 0.40)], 0.0125, h, 8),
            lathe([(0.0, -0.062), (0.030, -0.060), (0.037, -0.050), (0.040, 0.0), (0.037, 0.050), (0.030, 0.060), (0.0, 0.062)], 14, w, (0.44, -0.082, zt - 0.40), axis='Y', cap=False),
            cyl(0.0405, 0.012, (0.44, -0.112, zt - 0.40), dark(), 'Y', 14), cyl(0.0405, 0.012, (0.44, -0.052, zt - 0.40), dark(), 'Y', 14))


@item(1.1)
def booth_door(it):    # radio booth: padded grey door in a steel frame that stands against a wall, ON AIR light above
    f = M('bd_frame', '#34393e', 0.5, 0.35, var=0.05, wear=0.3, dirt=0.5, bevel=0.005)
    g = M('bd_pad', '#7b8086', 0.62, var=0.09, scale=7, dirt=0.75, dirt_col='#2b2c2e', stain=0.12, stain_col='#4b4a46', bump=0.35, bump_scale=420)
    e = M('bd_edge', '#565b61', 0.55, 0.1, wear=0.3, dirt=0.5)
    s = steel()
    k = dark()
    W, H = 0.92, 2.08
    P = [box((0.09, 0.14, H + 0.09), (sx * (W / 2 + 0.045), 0, (H + 0.09) / 2), f, 0.006) for sx in (-1, 1)] + [box((W + 0.18, 0.14, 0.09), (0, 0, H + 0.055), f, 0.006), box((W, 0.14, 0.02), (0, 0, 0.01), s, 0.004)]
    # heavy curtain right behind the door (sound lock), light in its gap
    P.append(box((W, 0.01, H), (0, 0.062, H / 2), k))
    c = M('bd_curtain', '#4a1418', 0.95, var=0.12, dirt=0.4, weave=0.3)
    for sx in (-1, 1):
        P.append(sheet(34, 6, lambda u, v, sx=sx: (sx * (0.035 + 0.02 * (1 - v) + u * (W / 2 - 0.045)), 0.035 + 0.016 * math.sin(u * 47 + v * 1.4), 0.03 + v * (H - 0.04)) if sx > 0 else (sx * (0.035 + 0.02 * (1 - v) + (1 - u) * (W / 2 - 0.045)), 0.035 + 0.016 * math.sin(u * 43 + 1 + v * 1.1), 0.03 + v * (H - 0.04)), c))
    it.lamp('seam', box((0.12, 0.004, H - 0.1), (0, 0.052, H / 2), None))
    # sign box
    zs = H + 0.24
    P += [box((0.50, 0.12, 0.19), (0, -0.01, zs), k, 0.012), box((0.05, 0.05, 0.06), (0, 0.02, H + 0.12), k), tube([(0.24, 0.02, zs), (0.40, 0.03, zs), (0.47, 0.04, zs - 0.10), (0.47, 0.04, H + 0.09)], 0.008, k, 5, fil=0.04)]
    it.add(*P)
    it.lamp('sign_onair', label('onair', 0.46, 0.46 * 84 / 256, (0, -0.0715, zs)))
    # leaf: hinge on the left, y -0.045 (front face proud of the frame by a centimetre)
    y0, yf = -0.035, -0.075
    L = [box((W - 0.012, 0.07, H - 0.03), (0, y0, H / 2 + 0.012), e, 0.006)]
    wx, wz, ww, wh = 0.13, 1.56, 0.24, 0.50

    def pad(x0, x1, z0, z1, cx, cz):
        nx, nz = cx * 6, cz * 6

        def fn(u, v):
            a, b = abs(math.sin(u * cx * pi)), abs(math.sin(v * cz * pi))
            edge = min(1.0, min(u, 1 - u) * cx * 3, min(v, 1 - v) * cz * 3)
            return (x0 + (x1 - x0) * u, yf + 0.004 - 0.024 * (a * b) ** 0.42 * (0.35 + 0.65 * edge), z0 + (z1 - z0) * v)
        o = [sheet(nx, nz, fn, g)]
        for i in range(1, cx):
            for j in range(1, cz):
                o.append(ball(0.008, (x0 + (x1 - x0) * i / cx, yf - 0.002, z0 + (z1 - z0) * j / cz), e, 6, 4))
        return o
    m0, zl = 0.425, 1.27
    L += pad(-m0, m0, 0.24, zl, 5, 6) + pad(-m0, wx - ww / 2 - 0.045, zl + 0.02, H - 0.06, 3, 4) + pad(wx + ww / 2 + 0.045, m0, zl + 0.02, H - 0.06, 1, 4) + pad(wx - ww / 2 - 0.04, wx + ww / 2 + 0.04, wz + wh / 2 + 0.045, H - 0.06, 2, 1)
    L += [box((W - 0.05, 0.004, 0.20), (0, yf + 0.003, 0.125), s, 0.002)]                                            # kick plate
    for z, h in ((wz - wh / 2 - 0.02, 0.04), (wz + wh / 2 + 0.02, 0.04)):
        L.append(box((ww + 0.08, 0.034, h), (wx, yf + 0.004, z), s, 0.004))
    for sx in (-1, 1):
        L.append(box((0.04, 0.034, wh), (wx + sx * (ww / 2 + 0.02), yf + 0.004, wz), s, 0.004))
    # lever latch and pull on the right
    L += [box((0.055, 0.02, 0.26), (0.40, yf - 0.018, 1.02), s, 0.005), tube([(0.40, yf - 0.02, 1.08), (0.40, yf - 0.075, 1.08), (0.27, yf - 0.08, 1.075)], 0.0115, s, 8, fil=0.02), cyl(0.012, 0.012, (0.40, yf - 0.03, 0.95), k, 'Y', 8)]
    for z in (0.3, 1.04, 1.8):
        L.append(cyl(0.013, 0.14, (-W / 2 + 0.002, yf - 0.002, z), s, segs=8))
    # paper on two strips of tape
    px, pz = -0.215, 1.50
    L.append(label('knock', 0.255, 0.255 * 260 / 210, (px, yf - 0.026, pz), (0, 0.045, 0), nx=2, ny=4, fn=lambda x, z: (0, -0.012 * max(0, -z / 0.16) ** 2, 0)))
    tp = M('bd_tape', '#cdbf95', 0.5)
    L += [box((0.075, 0.001, 0.022), (px - 0.10, yf - 0.0275, pz + 0.155), tp, 0, (0, 0.6, 0)), box((0.075, 0.001, 0.022), (px + 0.115, yf - 0.0275, pz + 0.145), tp, 0, (0, -0.7, 0))]
    it.part('leaf', (-W / 2 + 0.002, yf, 0), *L)
    it.lamp('screen_window', label('booth_window', ww, wh, (wx, yf - 0.001, wz)))      # hung on the leaf by objectiveProps.ts


@item(0.6)
def door_barricade(it):  # desks, chairs, planks and a cupboard jammed into the opening; every piece is a part that can be thrown clear
    f = M('ds_frame', '#3a4046', 0.5, 0.4)
    c, o2 = M('ch_blue', '#1f3f6e', 0.45), M('ch_orange', '#c2541d', 0.45)
    w = M('pl_wood', '#a07c50', 0.9, color2='#7a6244', var=0.14, scale=5, dirt=0.5, stain=0.3, bevel=0.003)

    class L:
        def __init__(s): s.o = []
        def add(s, *a): s.o += [x for x in a if x is not None and not x.get('label')]

    def grab(fn):
        t = L()
        fn(t)
        return lib.join(t.o, 'g')
    chair = lambda col_: lib.join(KR.shell_chair(col_, steel()), 'c')

    def put(nm, ob, loc, rot):
        move(ob, (0, 0, -0.4))
        move(ob, loc, rot)
        it.part(nm, loc, ob)
    put('d1', grab(KR.desk), (-0.52, 0.05, 0.40), (0, 0, 0.10))
    put('d2', grab(KR.desk), (0.55, 0.08, 0.40), (0, 0, -0.08))
    put('d3', grab(KR.desk), (0.0, 0.02, 1.17), (pi, 0.04, 0.05))
    put('d4', grab(KR.desk), (0.10, -0.33, 0.45), (1.45, 0.06, 0.05))
    put('c1', chair(c), (-0.74, -0.02, 1.20), (0.4, 2.5, 0.5))
    put('c2', chair(o2), (0.80, -0.02, 1.14), (-1.2, 0.3, 2.4))
    put('c3', chair(c), (0.12, 0.0, 1.72), (0.4, 1.9, 1.4))
    put('c4', chair(o2), (-0.50, 0.0, 1.78), (2.6, 0.3, 0.4))
    R = random.Random(4)
    for k, (x, z, a) in enumerate(((0.0, 0.72, 0.10), (0.03, 1.32, -0.13), (-0.02, 1.86, 0.07), (0.0, 2.12, -0.03))):
        o = lib.join([box((2.22, 0.03, 0.17), (0, 0, 0), w, 0.004)] + [cyl(0.007, 0.006, (sx * 1.02, -0.018, q), M('bd_nail', '#77797a', 0.4, 0.9), 'Y', 6) for sx in (-1, 1) for q in (-0.03, 0.03)], 'pk')
        it.part(f'p{k + 1}', (x, -0.46 - 0.02 * (k % 2), z), move(o, (x, -0.46 - 0.02 * (k % 2), z), (0, a, 0)))
