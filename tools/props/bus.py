"""
Buses: `college_bus` (the PES University college bus, body from the campus footage, livery of March 2026: amber, one broad navy
band with the address in it over a thin bright yellow line, the name in large letters above it, white PESU name band across the glass at both ends, bowed one-piece windscreen, full-height glass door ahead of
the front axle, black window band with smoked quarter lights over barred sliding windows, KA 51 plates), `college_bus_hero` (the same bus
in pieces: engine flap with the engine behind it, door leaves, wheels) and `bmtc_bus` (a city bus: cream over blue, two
doors, route board).

10.7 x 2.5 x 3.15 m, wheelbase 5.4 m, 9.00-20 tyres (rear duals), floor 0.92 m above the road. The walls are curved sheets
with real openings, a lining of their own and glass; inside there are 2+2 seats, rails, racks, the driver's place and the
engine cover beside him.
Vehicle frame (u forward, s left, z up); India drives on the left, so doors are on the left (+s) side.
"""
import bmesh
import bpy
import math
import os
from mathutils import Matrix, Vector
import lib
import vlib
from lib import V, Mat, Proj
from vlib import curve, lin, rect, rounded
from two_wheelers import plate_mat, arc_part

L2 = 5.30              # half length
W = 2.50
FA, RA = 3.30, -2.10   # axles
RT = 0.49              # tyre radius
ZG, EDGE, ZT = 0.42, 2.97, 3.15     # skirt, roof edge, roof
FLOOR = 0.92
U0, U1 = 4.72, -5.05   # the straight sides end here
DOOR = (3.92, U0)
AF, AR = 0.575, 0.59   # wheel arches
HATCH, ENGINE, DOOR_F, DOOR_R, WHEELS_F, WHEELS_R = 2, 3, 4, 5, 6, 7

HW = curve([(0.42, 1.232), (0.80, 1.25), (2.30, 1.25), (2.97, 1.205)])
UF = curve([(0.42, 5.27), (0.52, 5.335), (0.72, 5.365), (0.88, 5.355), (0.93, 5.335), (1.20, 5.325), (1.55, 5.285), (2.20, 5.165), (2.80, 5.035), (2.97, 4.985)])
UB = curve([(0.42, -5.30), (0.55, -5.36), (0.90, -5.375), (1.60, -5.36), (2.00, -5.33), (2.80, -5.215), (2.97, -5.175)])
EF, EB = 2 / 3.4, 2 / 6.0


def se(a, e):
    c, s = math.cos(a), math.sin(a)
    return max(0.0, c) ** e, math.copysign(abs(s) ** e, s)


def front(t, z):
    c, s = se(max(-1.0, min(1.0, t)) * math.pi / 2, EF)
    return V(U0 + (UF(z) - U0) * c, s * HW(z), z)


def rear(t, z):
    c, s = se(max(-1.0, min(1.0, t)) * math.pi / 2, EB)
    return V(U1 + (UB(z) - U1) * c, s * HW(z), z)


def tf(s, z=1.2, e=EF):
    """parameter of the front (rear) wall where it is s metres off the middle"""
    x = min(1.0, abs(s) / HW(z)) ** (1 / e)
    return math.copysign(math.asin(x) / (math.pi / 2), s)


def side(sg):
    return lambda u, z: V(u, sg * HW(z), z)


def roofz(s):
    return EDGE + (ZT - EDGE) * max(0.0, 1 - (min(1.0, abs(s) / HW(EDGE))) ** 3.2) ** 0.55


def stick(ob, p, n, off=0.0):
    """Set a part built around the origin with its face along +Z onto a surface."""
    q = Vector((0, 0, 1)).rotation_difference(n).to_matrix().to_4x4()
    lib.xform(ob)
    ob.data.transform(Matrix.Translation(p + n * off) @ q)
    ob.data.update()
    return ob


# ------------------------------------------------------------------------------------------------ livery drawings
C = {
    'yellow': '#e99300', 'green': '#2b7f6c', 'navy': '#182554', 'black': '#121416', 'alu': '#b9bdc0', 'white': '#f1f1ee',
    'orange': '#f07a1a', 'red': '#a5151b', 'amber': '#e8961e', 'blue': '#1d4f9e', 'cream': '#e9e5d8', 'joint': '#925d00',
}


def M(key, rough=0.35, metal=0.0, tint=0.0):
    return Mat(C.get(key, key), rough, metal, tint)


def arch_trim(c, uc, r):
    pts = [(uc + math.cos(math.radians(a)) * r, RT + math.sin(math.radians(a)) * r) for a in range(-10, 191, 10)]
    c.polyline(pts, M('black', 0.6), 0.05)


def pes_logo(c, u, z, r):
    c.ellipse(u, z, r, r, M('navy', 0.35))
    c.ellipse(u, z, r * 0.88, r * 0.88, M('white', 0.35))
    c.ellipse(u, z, r * 0.70, r * 0.70, M('orange', 0.35))
    for k in range(8):
        a = 2 * math.pi * k / 8 + math.pi / 2
        l, w = (0.64, 0.10) if k % 2 == 0 else (0.46, 0.08)
        tip = (u + math.cos(a) * r * l, z + math.sin(a) * r * l)
        q = (math.cos(a + math.pi / 2) * r * w, math.sin(a + math.pi / 2) * r * w)
        c.poly([(u + q[0], z + q[1]), tip, (u - q[0], z - q[1])], M('white', 0.35))
    c.ellipse(u, z, r * 0.09, r * 0.09, M('navy', 0.35))


def frame_line(c, a0, b0, a1, b1, mat, w=0.006, r=0.02):
    c.polyline([(a0, b0), (a1, b0), (a1, b1), (a0, b1), (a0, b0)], mat, w)


def pes_side(proj, view):
    c = proj.canvas(view, 190, bg=M('yellow', 0.30))
    left, j = view == 'L', M('joint', 0.5)
    c.rect(U1 + 0.02, 1.685, 6.0 if left else U0, 2.945, M('black', 0.35))      # window band
    c.rect(U0, 1.60, 6.0, 3.0, M('yellow', 0.30))
    c.rect(U0, 0.855, 6.0, 0.905, M('#c9ccce', 0.3, 0.4))
    c.rect(-L2, 1.165, U0, 1.335, M('navy', 0.32))
    c.line(-L2, 1.095, U0, 1.095, j, 0.008)
    c.line(-L2, 1.140, U0, 1.140, j, 0.006)
    c.line(-L2, 1.118, U0, 1.118, M('#ffd21e', 0.25), 0.036)                     # pressed rib under a strip of reflective yellow
    for u in (-3.6, 1.9):
        c.line(u, 0.42, u, 1.09, j, 0.005)
    if left:
        pes_logo(c, 1.72, 1.505, 0.135)
        c.stext(0.02, 1.505, 'ಪಿಇಎಸ್ ವಿಶ್ವವಿದ್ಯಾಲಯ', 0.285, M('navy', 0.35), font='KannadaSangamMN-Bold')
        c.stext(0.0, 1.25, '೧೦೦ ಅಡಿ ವರ್ತುಲ ರಸ್ತೆ, ಬನಶಂಕರಿ ೩ನೇ ಹಂತ, ಬೆಂಗಳೂರು ೫೬೦೦೮೫', 0.085, M('white', 0.35))
        for a, b in ((0.35, 1.12), (-0.45, 0.32)):                               # luggage and battery hatches
            frame_line(c, a, 0.46, b, 1.02, j)
            c.rect((a + b) / 2 - 0.05, 0.49, (a + b) / 2 + 0.05, 0.53, M('black', 0.4), r=0.01)
        c.text(-4.12, 0.56, 'KA 51 AG 1834', 0.055, M('black', 0.4), font='arialb')
    else:
        c.stext(-2.05, 1.505, 'ಪಿಇಎಸ್ ವಿಶ್ವವಿದ್ಯಾಲಯ', 0.27, M('navy', 0.35), font='KannadaSangamMN-Bold')      # seen from the kerb: Kannada, logo, English, tail to nose
        pes_logo(c, -0.30, 1.505, 0.135)
        c.text(1.50, 1.505, 'PES UNIVERSITY', 0.215, M('navy', 0.35), font='arialblack')
        c.stext(-2.05, 1.25, '೧೦೦ ಅಡಿ ವರ್ತುಲ ರಸ್ತೆ, ಬನಶಂಕರಿ ೩ನೇ ಹಂತ, ಬೆಂಗಳೂರು ೫೬೦೦೮೫', 0.08, M('white', 0.35))
        c.text(1.50, 1.25, '100 ft Ring Road, Banashankari 3rd Stage, Bengaluru-560085', 0.068, M('white', 0.35), font='arialb')
        frame_line(c, -0.28, 0.46, 0.46, 1.02, j)                                # battery hatch
        c.rect(0.04, 0.49, 0.14, 0.53, M('black', 0.4), r=0.01)
        frame_line(c, 0.55, 0.78, 0.82, 1.04, j)                                 # fuel flap
        c.rect(0.60, 0.88, 0.63, 0.97, M('black', 0.4))
        c.ellipse(0.72, 0.92, 0.035, 0.035, M('navy', 0.35))
        frame_line(c, 3.90, 0.76, U0 - 0.02, 2.42, M('#0a0b0c', 0.6), 0.010)     # driver's door
        c.line(3.90, 0.76, 3.90, 1.68, j, 0.008)
        c.line(U0 - 0.02, 0.76, U0 - 0.02, 1.68, j, 0.008)
        c.line(3.90, 0.76, U0 - 0.02, 0.76, M('alu', 0.3, 0.9), 0.025)
        frame_line(c, -4.98, 0.86, -4.14, 2.36, M('#0a0b0c', 0.6), 0.010)        # emergency door
        c.line(-4.98, 0.86, -4.98, 1.68, j, 0.008)
        c.line(-4.14, 0.86, -4.14, 1.68, j, 0.008)
        c.line(-4.98, 0.86, -4.14, 0.86, M('alu', 0.3, 0.9), 0.025)
        c.rect(-4.86, 1.36, -4.70, 1.62, M('black', 0.25), r=0.04)
        c.rect(-4.62, 1.38, -4.42, 1.52, M('#d9b400', 0.4), r=0.01)
        c.text(-4.52, 1.483, 'KA 51', 0.045, M('black', 0.4), font='arialb')
        c.text(-4.52, 1.420, 'AG 1834', 0.040, M('black', 0.4), font='arialb')
        c.text(-4.56, 1.00, 'EMERGENCY DOOR', 0.045, M('red', 0.35), font='arialb')
    for uc, r in ((FA, AF), (RA, AR)):
        arch_trim(c, uc, r + 0.02)
    return c.save(f'pes_{view}', noise=0.012)


def pes_front(proj):
    c = proj.canvas('F', 300, bg=M('yellow', 0.30))
    j, k = M('joint', 0.5), M('#0b0c0d', 0.45)
    for pts in ([(-0.30, 1.40), (0.30, 1.40), (0.32, 1.475), (-0.32, 1.475)], [(0.38, 1.415), (0.80, 1.46), (0.86, 1.53), (0.40, 1.487)], [(-0.38, 1.415), (-0.80, 1.46), (-0.86, 1.53), (-0.40, 1.487)]):
        c.poly(pts, k)
    for zz in (1.425, 1.45):
        c.line(-0.29, zz, 0.29, zz, M('#2d3032', 0.4), 0.006)
    c.text(0.0, 1.255, 'COLLEGE  BUS', 0.125, M('green', 0.32), font='arialblack')
    c.poly([(-0.68, 0.985), (0.68, 0.985), (0.62, 1.115), (0.20, 1.085), (-0.20, 1.085), (-0.62, 1.115)], k)
    for d in (0.0, 0.035, 0.07):
        c.polyline([(-0.66, 1.005 + d * 1.2), (-0.2, 1.0 + d), (0.2, 1.0 + d), (0.66, 1.005 + d * 1.2)], M('yellow', 0.3), 0.012)
    pes_logo(c, 0.0, 1.045, 0.075)
    c.polyline([(-0.70, 0.945), (0.70, 0.945), (0.93, 1.555), (-0.93, 1.555), (-0.70, 0.945)], j, 0.007)      # engine flap
    c.rect(-1.4, 0.855, 1.4, 0.905, M('#c9ccce', 0.3, 0.4))                      # stripe over the bumper
    c.poly([(-0.62, 0.55), (0.62, 0.55), (0.56, 0.72), (-0.56, 0.72)], k)
    for zz in (0.585, 0.625, 0.665):
        c.line(-0.58, zz, 0.58, zz, M('#2d3032', 0.5), 0.010)
    for sg in (-1, 1):
        c.poly([(sg * 0.72, 0.55), (sg * 1.12, 0.60), (sg * 1.16, 0.70), (sg * 0.68, 0.70)], M('#bd7a00', 0.4))
        c.ellipse(sg * 0.93, 0.635, 0.060, 0.060, k)
    c.stext(0.0, 1.592, 'ಶುಭ ಪ್ರಯಾಣ', 0.065, M('red', 0.35))
    return c.save('pes_F', noise=0.010)


def pes_rear(proj):
    c = proj.canvas('B', 280, bg=M('yellow', 0.30))
    j, hi = M('joint', 0.5), M('#ffb21e', 0.28)
    c.poly([(-0.905, 1.84), (0.905, 1.84), (0.915, 1.965), (-0.915, 1.965)], M('navy', 0.32))
    for i in range(3):                                       # pressed louvres
        z, w_ = 1.785 - i * 0.055, 0.74 - i * 0.045
        c.line(-w_, z, w_, z, j, 0.020)
        c.line(-w_ - 0.02, z + 0.018, w_ + 0.02, z + 0.018, hi, 0.014)
    c.text(0.0, 1.535, 'COLLEGE BUS', 0.085, M('green', 0.35), font='arialblack')
    c.polyline([(0.80 * math.cos(math.radians(a)), 1.56 + 0.30 * math.sin(math.radians(a))) for a in range(195, 346, 10)], j, 0.006)
    for sg, a, b in ((1, 'STOP', 'SOUND'), (-1, 'HORN', 'SIGNAL')):
        c.text(sg * 0.74, 0.845, a, 0.070, M('red', 0.35), font='arialblack')
        c.text(sg * 0.74, 0.765, b, 0.070, M('red', 0.35), font='arialblack')
        c.poly([(sg * 0.995, 0.63), (sg * 1.3, 0.63), (sg * 1.3, 1.44), (sg * 1.075, 1.44)], M('#25282b', 0.45))     # lamp panels
    c.text(0.0, 0.785, 'OK', 0.085, M('red', 0.35), font='arialblack')
    c.rect(-0.995, 0.605, 0.995, 0.632, M('#7f1512', 0.3))
    for u, z, r in ((0.80, 1.902, 0.058), (0.98, 1.62, 0.062)):                                     # route letter
        c.ellipse(u, z, r, r, M('white', 0.35))
        c.text(u, z, 'F', r * 1.15, M('navy', 0.35), font='arialblack')
    return c.save('pes_B', noise=0.010)


def city_side(proj, view):
    c = proj.canvas(view, 190, bg=M('cream', 0.32))
    left = view == 'L'
    c.rect(-L2, 0.40, 6.0, 1.36, M('blue', 0.32))
    c.rect(-L2, 1.36, 6.0, 1.40, M('white', 0.32))
    c.rect(-L2, 1.40, 6.0, 1.45, M('#c21f2a', 0.32))
    c.rect(U1 + 0.02, 1.60, U0, 2.52, M('black', 0.35))
    c.line(-L2, 2.70, 6.0, 2.70, M('blue', 0.35), 0.05)
    j = M('#163c78', 0.5)
    c.line(-L2, 0.80, 6.0, 0.80, j, 0.008)
    c.line(-L2, 0.815, 6.0, 0.815, M('#3b6fc0', 0.3), 0.014)
    for u in (-3.6, 1.9, 0.9):
        c.line(u, 0.42, u, 1.35, j, 0.005)
    c.stext(-3.55 if left else 0.4, 1.10, 'ನಗರ ಸಾರಿಗೆ', 0.21, M('white', 0.35))
    c.text(2.05 if left else -1.0, 1.10, 'CITY BUS', 0.15, M('white', 0.35), font='arialblack')
    if left:
        c.text(-4.12, 0.56, 'KA 57 F 3102', 0.055, M('white', 0.4), font='arialb')
        c.stext(4.32, 2.62, 'ಮುಂದಿನ ಬಾಗಿಲು', 0.08, M('red', 0.35))
        c.stext(-0.05, 2.62, 'ಹಿಂದಿನ ಬಾಗಿಲು', 0.08, M('red', 0.35))
        c.stext(2.2, 1.53, 'ಮಹಿಳೆಯರಿಗೆ ಮಾತ್ರ', 0.075, M('#c2188a', 0.35))
    else:
        frame_line(c, 3.90, 0.76, U0 - 0.02, 2.42, M('#0a0b0c', 0.6), 0.010)
        c.line(3.90, 0.76, U0 - 0.02, 0.76, M('alu', 0.3, 0.9), 0.025)
        frame_line(c, 0.55, 0.84, 0.82, 1.10, j)
    for uc, r in ((FA, AF), (RA, AR)):
        arch_trim(c, uc, r + 0.02)
    return c.save(f'city_{view}', noise=0.014)


def city_front(proj):
    c = proj.canvas('F', 300, bg=M('cream', 0.32))
    k = M('#0b0c0d', 0.45)
    c.rect(-1.4, 0.40, 1.4, 1.36, M('blue', 0.32))
    c.rect(-1.4, 1.36, 1.4, 1.40, M('white', 0.32))
    c.rect(-1.4, 1.40, 1.4, 1.45, M('#c21f2a', 0.32))
    c.polyline([(-0.70, 0.945), (0.70, 0.945), (0.93, 1.555), (-0.93, 1.555), (-0.70, 0.945)], M('#163c78', 0.5), 0.007)
    c.rect(-0.55, 1.00, 0.55, 1.14, k, r=0.02)
    for zz in (1.03, 1.07, 1.11):
        c.line(-0.52, zz, 0.52, zz, M('alu', 0.3, 0.9), 0.010)
    c.text(0.0, 1.25, 'CITY BUS', 0.11, M('white', 0.35), font='arialblack')
    c.rect(-1.4, 0.42, 1.4, 0.80, M('#24272a', 0.5))
    c.rect(-0.56, 0.55, 0.56, 0.72, k, r=0.02)
    for sg in (-1, 1):
        c.ellipse(sg * 0.93, 0.635, 0.060, 0.060, k)
    return c.save('city_F', noise=0.012)


def city_rear(proj):
    c = proj.canvas('B', 280, bg=M('cream', 0.32))
    c.rect(-1.4, 0.40, 1.4, 1.36, M('blue', 0.32))
    c.rect(-1.4, 1.36, 1.4, 1.40, M('white', 0.32))
    c.rect(-1.4, 1.40, 1.4, 1.45, M('#c21f2a', 0.32))
    c.stext(0.0, 1.62, 'ನಗರ ಸಾರಿಗೆ', 0.19, M('blue', 0.35))
    c.text(0.0, 1.17, 'KEEP DISTANCE', 0.10, M('white', 0.35), font='arialblack')
    c.text(0.0, 0.92, 'KA 57 F 3102', 0.10, M('white', 0.35), font='arialb')
    c.rect(-1.3, 0.50, 1.3, 0.555, M('#8f1216', 0.25))
    return c.save('city_B', noise=0.012)


def glass_board(name, view, box_, draw, bg, uvw=1.5):
    """Flat drawing for a strip behind a pane (u0, u1 only bound the projection)."""
    s0, s1, z0, z1, u = box_
    p = Proj(u - 0.6, u + 0.6, s0, s1, z0, z1)
    c = p.canvas(view, 500, bg=bg)
    draw(c)
    return lib.proj_material(name, p, {view: c.save(name)}, uv_weight=uvw)


# ------------------------------------------------------------------------------------------------ build
def materials(liv, lod):
    if lod:
        m = lib.pbr('bus_lod', '#808080')
        return {k: m for k in ('body', 'roof', 'black', 'frame', 'lining', 'ceil', 'floor', 'seat', 'shell', 'steel', 'yellow', 'chassis', 'tyre', 'rim', 'chrome', 'dash', 'mirror', 'amber', 'red', 'rib')}
    proj = Proj(-L2 - 0.12, L2 + 0.12, -W / 2 - 0.01, W / 2 + 0.01, 0.0, ZT + 0.02)
    if liv == 'pes':
        views = {'L': pes_side(proj, 'L'), 'R': pes_side(proj, 'R'), 'F': pes_front(proj), 'B': pes_rear(proj)}
    else:
        views = {'L': city_side(proj, 'L'), 'R': city_side(proj, 'R'), 'F': city_front(proj), 'B': city_rear(proj)}
    w = lambda k: {'uv_weight': k}
    seat = '#1a2b47' if liv == 'pes' else '#1c4a52'
    return {
        'body': lib.proj_material(f'{liv}_body', proj, views, sharp=7.0, uv_weight=1.45, grime=0.45, grime_z=(0.35, 1.0), grime_col='#7b6a52'),
        'roof': lib.pbr(f'{liv}_roof', C['yellow'] if liv == 'pes' else C['cream'], 0.40, var=0.10, var_scale=3, **w(0.35)),
        'black': lib.solid('bus_black', '#101214', 0.45),
        'frame': lib.solid('bus_frame', '#121416', 0.38),
        'lining': lib.pbr('bus_lining', '#a9a698', 0.62, var=0.08, var_scale=8, grime=0.5, grime_z=(0.9, 1.4), **w(0.35)),
        'ceil': lib.pbr('bus_ceil', '#cfcabb', 0.7, var=0.06, var_scale=6, **w(0.28)),
        'floor': lib.pbr('bus_floor', '#2e2d2b', 0.85, var=0.12, var_scale=10, stripes=(0, 0.06, 0.4, '#232220'), **w(0.35)),
        'seat': lib.pbr('bus_seat', seat, 0.50, var=0.16, var_scale=14, rough_var=0.16, grime=0.35, grime_z=(1.2, 2.0), grime_col='#6b6250', **w(0.38)),
        'shell': lib.solid('bus_shell', '#161819', 0.6),
        'steel': lib.solid('bus_steel', '#8f9396', 0.34, 0.85),
        'yellow': lib.solid('bus_yellow', '#c98a12', 0.45),
        'rib': lib.solid('bus_rib', '#f0a40c', 0.3),
        'chassis': lib.pbr('bus_chassis', '#222324', 0.7, 0.2, var=0.08, grime=0.6, grime_z=(0.0, 0.5), grime_col='#5a4d3c', **w(0.25)),
        'tyre': lib.pbr('bus_tyre', '#1a1a1b', 0.9, var=0.05, grime=0.4, grime_z=(0.0, 0.5), grime_col='#6d6152', **w(0.45)),
        'rim': lib.pbr('bus_rim', '#2c2f31', 0.5, 0.5, var=0.06, grime=0.3, grime_z=(0.1, 0.8), grime_col='#6d6152', **w(0.7)),
        'chrome': lib.solid('bus_chrome', '#d0d3d5', 0.15, 1.0),
        'dash': lib.pbr('bus_dash', '#26282a', 0.6, var=0.06, **w(0.4)),
        'mirror': lib.solid('bus_mirror', '#b9c0c6', 0.05, 1.0),
        'amber': lib.pbr('bus_amber', '#dd7d0c', 0.12, var=0.05, var_scale=160, **w(0.6)),
        'red': lib.pbr('bus_red', '#a80f12', 0.12, var=0.05, var_scale=160, **w(0.6)),
    }


def arch_pts(uc, r):
    """bottom edge round an arch, from the front foot to the rear one"""
    a0 = math.degrees(math.asin((ZG - RT) / r))
    n = 14
    return [(uc + r * math.cos(math.radians(a0 + (180 - 2 * a0) * k / n)), RT + r * math.sin(math.radians(a0 + (180 - 2 * a0) * k / n))) for k in range(n + 1)]


def windows(liv, sg):
    """[(u0, z0, u1, z1, kind)]: s sliding window, q quarter light, f fixed"""
    out, n, a, b = [], 7, 3.84, -5.02
    p = (a - b) / n
    z0, z1 = (1.735, 2.305) if liv == 'pes' else (1.64, 2.48)
    for i in range(n):
        u1, u0 = a - i * p - (0.035 if i else 0.0), a - (i + 1) * p + 0.035
        if liv == 'pes':
            out.append((u0, 2.385, u1, 2.905, 'q'))
            if sg < 0 and i == n - 1:
                out += [(-4.93, z0, -4.19, z1, 's'), (-4.07, z0, u1, z1, 's')]
                continue
        elif sg > 0 and u0 < 0.45 and u1 > -0.55:       # the second door
            if u1 > 0.60:
                out.append((0.53, z0, u1, z1, 's'))
            if u0 < -0.70:
                out.append((u0, z0, -0.63, z1, 's'))
            continue
        out.append((u0, z0, u1, z1, 's'))
    if sg < 0:
        out.append((3.985, 1.66, 4.62, 2.36, 'd'))
    return out


def build_shell(liv, m, lod, P, G):
    inn = V(0.0, 0, 1.6)
    body, frame, lining = m['body'], m['frame'], m['lining']
    pes = liv == 'pes'
    for sg in (1, -1):
        f = side(sg)
        ref = V(0, 0, 1.6)
        fr, rr = arch_pts(FA, AF), arch_pts(RA, AR)
        bottom = [(U1, ZG)] + list(reversed(rr))
        if not pes and sg > 0:
            bottom += [(-0.55, ZG), (-0.55, 2.42), (0.45, 2.42), (0.45, ZG)]
        bottom += list(reversed(fr))
        top = [(U0, EDGE), (U1, EDGE)]
        outline = bottom + ([(DOOR[0], ZG), (DOOR[0], 2.36), (U0, 2.36)] if sg > 0 else [(U0, ZG)]) + top
        if lod:
            outline = [(U1, ZG), (RA - AR, ZG), (RA - AR * 0.7, RT + AR * 0.7), (RA, RT + AR), (RA + AR * 0.7, RT + AR * 0.7), (RA + AR, ZG),
                       (FA - AF, ZG), (FA - AF * 0.7, RT + AF * 0.7), (FA, RT + AF), (FA + AF * 0.7, RT + AF * 0.7), (FA + AF, ZG), (U0, ZG), (U0, EDGE), (U1, EDGE)]
            P.append((vlib.panel('side', f, outline, [], body, step=(9, 1.3), ref=ref), 0))
            continue
        ws = windows(liv, sg)
        holes = [rect(a, b, c, d, 0.035, 2) for a, b, c, d, k in ws]
        P.append((vlib.panel('side', f, outline, holes, body, step=(1.3, 0.62), ref=ref, thick=0.045, lining=lining, rim=frame, smooth=30, even=False), 0))
        for (a, b, c, d, k), h in zip(ws, holes):
            if k == 'q':
                G.append((vlib.pane('quarter', f, h, inset=0.003, step=(9, 9), ref=ref), 0.66, 0))
                continue
            G.append((vlib.pane('slide', f, h, inset=0.024, step=(9, 9), ref=ref), 0.24, 0))
            sd = HW(2.0)
            um = (a + c) / 2
            if c - a > 0.5:
                P.append((lib.box('mull', (0.020, 0.032, d - b), loc=V(um, sg * (sd - 0.020), (b + d) / 2), mat=frame), 0))
            for bb in (b + 0.012, d - 0.012):
                P.append((lib.box('track', (0.024, c - a, 0.024), loc=V(um, sg * (sd - 0.022), bb), mat=frame), 0))
            if k == 's':
                for q in range(3):
                    P.append((lib.box('bar', (0.018, c - a + 0.03, 0.018), loc=V(um, sg * (sd + 0.012), b + 0.075 + q * 0.105), mat=frame), 0))
                for uu in (a + 0.004, c - 0.004):
                    P.append((lib.box('barfoot', (0.016, 0.020, 0.27), loc=V(uu, sg * (sd + 0.006), b + 0.18), mat=frame), 0))
        # raised ribs, side lamps, rubber lips round the arches, mud flaps
        for z, h in ((1.118, 0.030),) if pes else ((0.812, 0.030), (1.425, 0.040)):
            e = (DOOR[0] if sg > 0 else U0)
            P.append((lib.box('rib', (0.016, e - U1, h), loc=V((e + U1) / 2, sg * (HW(z) + 0.003), z), mat=m['rib'] if pes else m['steel']), 0))
        for u in (3.98 if sg < 0 else 2.62, 1.62, -1.35, -3.15, -4.75):
            P.append((lib.box('marker', (0.022, 0.105, 0.045), loc=V(u, sg * 1.252, 0.72 if u > 1 else 0.66), mat=m['amber']), 0))
        for uc, r in ((FA, AF), (RA, AR)):
            P.append((arc_part('lip', uc, RT, r - 0.006, r + 0.040, 0.034, -8, 188, 13, m['black'], s0=sg * 1.250), 0))
            P.append((vlib.well('well', uc, RT, r - 0.004, sg, 0.66, lambda u, z: 1.236, -8, 188, 12, m['chassis']), 0))
            P.append((lib.box('flap', (0.46, 0.014, 0.56), loc=V(uc - r - 0.02, sg * 1.0, 0.45), mat=m['black']), 0))
            P.append((lib.box('wellside', (0.02, 2 * r + 0.10, 0.78), loc=V(uc, sg * 0.66, 0.72), mat=m['chassis']), 0))
        P.append((lib.tube('gutter', [V(U1 - 0.05, sg * (HW(EDGE) + 0.004), EDGE), V(U0 + 0.05, sg * (HW(EDGE) + 0.004), EDGE)], 0.016, 6, m['roof']), 0))
    # ---- front and rear walls, roof with its rounded ends
    nt = 26 if not lod else 8
    ts = lin(-1, 1, nt)
    flap = [(tf(-0.70), 0.945), (tf(0.70), 0.945), (tf(0.93), 1.555), (tf(-0.93), 1.555)]
    ws = rounded([(-0.80, 1.655), (0.80, 1.655), (0.765, 2.875), (-0.765, 2.875)], [0.06, 0.06, 0.09, 0.09], 4)
    fref, rref = V(3.5, 0, 1.5), V(-4.2, 0, 1.6)
    if lod:
        P.append((vlib.grid('front', front, ts, [ZG, 0.90, 1.62, 2.88, EDGE], body, ref=fref), 0))
        P.append((vlib.grid('rear', rear, lin(-1, 1, 6), [ZG, 0.95, 1.9, 2.8, EDGE], body, ref=rref), 0))
    else:
        P.append((vlib.panel('front', front, rect(-1, ZG, 1, EDGE), [ws, flap], body, step=(2 / nt, 0.24), ref=fref, thick=0.035, lining=m['dash'], rim=m['black'], smooth=40, even=False), 0))
        P.append((vlib.panel('flap', front, vlib.shrink(flap, 0.0035), [], body, step=(2 / nt, 0.16), ref=fref, thick=0.018, lining=m['black'], rim=m['black'], smooth=40, even=False), HATCH))
        G.append((vlib.pane('windscreen', front, ws, inset=0.010, step=(2 / nt, 0.4), ref=fref), 0.20, 0))
        P.append((vlib.seal('ws_seal', front, ws, 0.017, m['frame'], ref=fref, segs=5, step=(2 / nt, 0.4)), 0))
        rw = rounded([(tf(-0.88, 2, EB), 1.98), (tf(0.88, 2, EB), 1.98), (tf(1.0, 2, EB), 2.84), (tf(-1.0, 2, EB), 2.84)], [0.05, 0.05, 0.07, 0.07], 4)
        P.append((vlib.panel('rear', rear, rect(-1, ZG, 1, EDGE), [rw], body, step=(2 / 26, 0.30), ref=rref, thick=0.035, lining=lining, rim=frame, smooth=40, even=False), 0))
        G.append((vlib.pane('rearglass', rear, rw, inset=0.008, step=(2 / 26, 0.4), ref=rref), 0.42, 0))
        P.append((vlib.seal('rw_seal', rear, rw, 0.015, frame, ref=rref, segs=5, step=(0.1, 0.4)), 0))
    ss = [front(t, EDGE).x for t in ts]          # Blender x = s
    P.append((vlib.grid('roof', lambda u, s: V(u, s, roofz(s)), [U0, 2.3, -0.2, -2.7, U1] if not lod else [U0, U1], ss, m['roof'], ref=V(0, 0, 1.0)), 0))
    capf = lambda t, k: (lambda p: V(-p.y + (U0 + p.y) * k, p.x, EDGE + (roofz(p.x) - EDGE) * math.sin(k * math.pi / 2) ** 0.8))(front(t, EDGE))
    capr = lambda s, k: (lambda p: V(-p.y + (U1 + p.y) * k, p.x, EDGE + (roofz(p.x) - EDGE) * math.sin(k * math.pi / 2) ** 0.8))(rear(tf(s, EDGE, EB), EDGE))
    ks = [0, 0.12, 0.3, 0.6, 1.0] if not lod else [0, 0.3, 1.0]
    P.append((vlib.grid('capf', capf, ts, ks, m['roof'], ref=V(4.0, 0, 1.0), smooth=60), 0))
    P.append((vlib.grid('capr', capr, ss, ks, m['roof'], ref=V(-4.5, 0, 1.0), smooth=60), 0))
    if not lod:
        for u in (1.5, -2.6):
            P.append((lib.box('roofhatch', (0.72, 0.72, 0.05), loc=V(u, 0, ZT + 0.0), mat=m['roof'], bev=0.018), 0))
        P.append((lib.tube('capseam', [front(t, EDGE) + V(0.006, 0, 0) for t in ts], 0.012, 5, m['roof']), 0))
        P.append((lib.tube('capseam', [rear(t, EDGE) - V(0.006, 0, 0) for t in lin(-1, 1, 26)], 0.012, 5, m['roof']), 0))


def name_band(c, z, sg=1):
    """sg: -1 on the rear, where the reader's left is the other side of the bus"""
    pes_logo(c, 0.0, z, 0.098)
    c.stext(-0.51 * sg, z, 'ಪಿಇಎಸ್\u200cಯು', 0.115, M('navy', 0.3))
    c.text(0.44 * sg, z, 'PESU', 0.135, M('navy', 0.3), font='arialblack')


def build_outside(liv, m, P, G):
    pes = liv == 'pes'
    fref = V(3.5, 0, 1.5)
    # ---- name banner, stickers and marigolds behind the windscreen, wipers in front of it
    if pes:
        def ban(c):
            name_band(c, 2.735)
        bm_ = glass_board('pes_banner', 'F', (-1.0, 1.0, 2.60, 2.90, 5.0), ban, M('#e6eae6', 0.3))
    else:
        def ban(c):
            c.text(-0.62, 2.735, '500 D', 0.150, Mat('#ff9d24', 0.3), font='din')
            c.stext(0.28, 2.735, 'ಬನಶಂಕರಿ  –  ಹೆಬ್ಬಾಳ', 0.13, Mat('#ff9d24', 0.3))
        bm_ = glass_board('city_board', 'F', (-1.0, 1.0, 2.60, 2.90, 5.0), ban, M('#070808', 0.3))
    bf = vlib.offset(front, -0.005 if pes else -0.016, fref)         # stuck on the glass; a lit board behind it
    bo = rounded([(-0.768, 2.605), (0.768, 2.605), (0.758, 2.868), (-0.758, 2.868)], [0, 0, 0.08, 0.08], 4) if pes else rounded([(-0.735, 2.625), (0.735, 2.625), (0.73, 2.855), (-0.73, 2.855)], [0, 0, 0.05, 0.05], 3)
    P.append((vlib.panel('banner', bf, bo, [], bm_, step=(0.08, 0.3), ref=fref, thick=0.004, lining=m['shell']), 0))
    if pes:                                    # the same band in the rear window
        rb = lambda c: name_band(c, 2.69, -1)
        rm = glass_board('pes_rband', 'B', (-1.0, 1.0, 2.54, 2.84, -5.25), rb, M('#e6eae6', 0.3))
        q = lambda x, z: tf(x, z, EB)
        P.append((vlib.panel('rband', vlib.offset(rear, 0.002, V(-4.2, 0, 1.6)), rounded([(q(-0.93, 2.55), 2.55), (q(0.93, 2.55), 2.55), (q(0.965, 2.82), 2.82), (q(-0.965, 2.82), 2.82)], [0, 0, 0.05, 0.05], 3), [], rm, step=(0.08, 0.3), ref=V(-4.2, 0, 1.6), thick=0.004, lining=m['shell']), 0))
    wf = vlib.offset(front, 0.030, fref)
    for t0, t1, z1 in ((0.30, 0.02, 1.90), (-0.16, -0.44, 1.90)):
        P.append((lib.tube('wiperarm', [front(t0, 1.60), wf(t0, 1.625), wf((t0 + t1) / 2 + 0.02, 1.77)], 0.009, 5, m['black']), 0))
        P.append((lib.tube('wiper', [wf(t0 - 0.06, 1.72), wf((t0 + t1) / 2 + 0.02, 1.77), wf(t1 - 0.06, 1.82)], 0.010, 5, m['black']), 0))
    # ---- lamps: swept black clusters at the corners, fog lamps, tail lamps in two stacks
    lens = lib.pbr('bus_lens', '#dfe5e8', 0.05, 0.65, var=0.04, var_scale=120, uv_weight=0.8)
    fg = vlib.offset(front, 0.010, fref)
    for sg in (-1, 1):
        cl = [(sg * tf(0.755), 0.955), (sg * tf(1.16), 0.985), (sg * 0.845, 1.085), (sg * 0.80, 1.205), (sg * tf(0.93), 1.150)]
        P.append((vlib.panel('cluster', fg, vlib.rounded(cl, 0.018, 2), [], m['black'], step=(0.06, 0.2), ref=fref, thick=0.02), 0))
        for s0, z0, r in ((0.90, 1.045, 0.062), (1.055, 1.075, 0.056)):
            t = sg * tf(s0)
            p, n = front(t, z0), vlib.normal(front, t, z0)
            n = n if n.y < 0 else -n
            for a, b, mm in (([(r * 0.86, 0.012), (r, 0.010), (r * 1.10, 0.020), (r * 0.86, 0.024)], 14, m['chrome']), ([(0.0, 0.026), (r * 0.6, 0.024), (r * 0.88, 0.016)], 12, lens)):
                q = lib.lathe('lamp', a, b, mm, cap=False)
                P.append((stick(q, p, n), 0))
        t = sg * 0.79
        P.append((vlib.panel('blink', vlib.offset(front, 0.018, fref), rect(t - 0.030, 1.075, t + 0.030, 1.155, 0.012, 2), [], m['amber'], step=(0.04, 0.1), ref=fref, thick=0.012), 0))
        t = sg * tf(0.93, 0.635)
        p, n = front(t, 0.635), vlib.normal(front, t, 0.635)
        n = n if n.y < 0 else -n
        P.append((stick(lib.lathe('fog', [(0.0, 0.016), (0.030, 0.014), (0.045, 0.006), (0.054, 0.010), (0.054, 0.0)], 12, lens, cap=False), p, n), 0))
        for h, mm in ((1.30, m['amber']), (1.13, m['red']), (0.96, lens), (0.79, m['red'])) + (((2.86, m['red']),) if pes else ()):
            t = sg * tf(1.135 if h < 2 else 1.09, h, EB)
            p, n = rear(t, h), vlib.normal(rear, t, h)
            n = n if n.y > 0 else -n
            P.append((stick(lib.lathe('tail', [(0.0, 0.026), (0.030, 0.023), (0.047, 0.012)], 12, mm, cap=False), p, n), 0))
            P.append((stick(lib.lathe('tailring', [(0.046, 0.010), (0.050, 0.018), (0.056, 0.016), (0.058, 0.0)], 12, m['black'], cap=False), p, n), 0))
    # ---- plates, tow bar, mirrors
    plate, col_ = ('KA 51\nAG 1834', '#e9b90d') if pes else ('KA 57 F\n3102', '#e9b90d')
    fp = lib.box('fplate', (0.34, 0.012, 0.19), loc=V(5.385, 0, 0.66))
    lib.set_material(fp, plate_mat(f'{liv}_fplate', plate, 0.34, 0.19, 5.385, 0.66, 'F', color=col_))
    rp = lib.box('rplate', (0.52, 0.012, 0.12), loc=V(-5.372, 0, 0.515))
    lib.set_material(rp, plate_mat(f'{liv}_rplate', plate.replace('\n', ' '), 0.52, 0.12, -5.372, 0.515, 'B', color=col_))
    P += [(fp, 0), (rp, 0)]
    for sg in (-1, 1):
        for d in (0.0, 0.055):
            arm = [V(4.86, sg * 1.16, 2.985 + d * 0.4), V(5.30, sg * (1.36 + d * 0.3), 3.02 + d), V(5.56, sg * 1.45, 2.93 + d), V(5.585, sg * 1.455, 2.78)]
            P.append((lib.tube('marm', lib.fillet(arm, 0.14, 3), 0.014, 7, m['black']), 0))
        mh = lib.box('mhead', (0.22, 0.09, 0.40), loc=V(5.590, sg * 1.45, 2.58), mat=m['black'], bev=0.035, seg=2, rot=(math.radians(8), 0, 0))
        lib.assign_faces(mh, m['mirror'], lambda c, n: n.y > 0.85)
        P.append((mh, 0))
        P.append((lib.tube('marm2', lib.fillet([front(sg * 0.93, 1.70), V(5.28, sg * 1.34, 1.78), V(5.30, sg * 1.35, 1.95)], 0.06, 3), 0.012, 6, m['black']), 0))
        mh = lib.box('mhead2', (0.19, 0.08, 0.17), loc=V(5.30, sg * 1.36, 2.02), mat=m['black'], bev=0.03, seg=2)
        lib.assign_faces(mh, m['mirror'], lambda c, n: n.y > 0.85)
        P.append((mh, 0))
    # ---- underneath
    ch = m['chassis']
    for sg in (-1, 1):
        P.append((lib.box('rail', (0.09, 9.9, 0.24), loc=V(0.0, sg * 0.42, 0.68), mat=ch), 0))
    P.append((lib.box('tank', (0.5, 1.0, 0.40), loc=V(0.35, -0.90, 0.66), mat=ch, bev=0.04, seg=2), 0))
    P.append((lib.box('battery', (0.5, 0.7, 0.38), loc=V(0.72, 0.92, 0.66), mat=ch, bev=0.02), 0))
    P.append((lib.cyl('axle', 0.07, 2.0, loc=V(FA, 0, RT), mat=ch, axis='X', segs=8), 0))
    P.append((lib.cyl('raxle', 0.09, 1.7, loc=V(RA, 0, RT), mat=ch, axis='X', segs=8), 0))
    P.append((lib.box('diff', (0.38, 0.40, 0.36), loc=V(RA, 0, RT), mat=ch, bev=0.08, seg=2), 0))
    P.append((lib.box('sump', (0.60, 1.1, 0.30), loc=V(4.35, 0, 0.60), mat=ch, bev=0.05), 0))
    for uc in (FA, RA):
        for sg in (-1, 1):
            P.append((lib.tube('spring', [V(uc - 0.75, sg * 0.50, 0.66), V(uc, sg * 0.50, 0.42), V(uc + 0.75, sg * 0.50, 0.66)], 0.035, 5, ch), 0))
    P.append((lib.tube('exhaust', [V(3.6, 0.30, 0.50), V(-0.6, 0.30, 0.48), V(-3.4, 0.62, 0.50), V(-5.2, 0.72, 0.42)], 0.04, 7, ch), 0))
    P.append((lib.cyl('silencer', 0.11, 1.0, loc=V(-3.9, 0.64, 0.50), mat=ch, axis='Y', segs=10), 0))
    # ---- wheels
    hole = lib.solid('bus_hole', '#0a0a0a', 0.9)
    for sg in (-1, 1):
        for q in vlib.steel_wheel('wf', FA, sg * 1.085, RT, 0.25, 0.27, m['tyre'], m['rim'], hole_m=hole, hub_m=m['rim'], segs=20, holes=8, out=sg, dish=0.055, face=0.030):
            P.append((q, WHEELS_F))
        P.append((lib.cyl('hubf', 0.075, 0.07, loc=V(FA, sg * 1.20, RT), mat=m['rim'], axis='X', segs=12), WHEELS_F))
        # the rear pair turns its dish inwards; the hub stands out of it
        for q in vlib.steel_wheel('wr', RA, sg * 1.085, RT, 0.25, 0.27, m['tyre'], m['rim'], hole_m=hole, segs=20, holes=8, out=sg, dish=-0.075, face=0.045):
            P.append((q, WHEELS_R))
        P.append((lib.cyl('hubr', 0.105, 0.17, loc=V(RA, sg * 1.09, RT), mat=m['rim'], axis='X', segs=14), WHEELS_R))
        P.append((lib.tyre('wr2', RT, 0.25, 0.27, m['tyre'], segs=20, axis='X', loc=V(RA, sg * 0.80, RT), low=True), WHEELS_R))


def door_leaf(m, P, G, u0, u1, grp, s=None):
    f = lambda u, z: V(u, HW(z) - 0.012, z)
    ref = V((u0 + u1) / 2, 0, 1.4)
    hole = rect(u0 + 0.055, 0.60, u1 - 0.055, 2.26, 0.03, 2)
    P.append((vlib.panel('leaf', f, rect(u0, 0.465, u1, 2.345), [hole], m['frame'], step=(0.5, 0.75), ref=ref, thick=0.036), grp))
    G.append((vlib.pane('leafglass', f, hole, inset=0.018, step=(0.6, 0.9), ref=ref), 0.26, grp))
    P.append((lib.tube('leafrail', [V(u0 + 0.05, 1.19, 1.30), V(u1 - 0.05, 1.19, 1.30)], 0.011, 6, m['yellow']), grp))


def door_well(m, P, a, b):
    """Steps up from the kerb between u = a and b on the left."""
    for z, s0, s1 in ((0.47, 0.98, 1.205), (0.695, 0.74, 0.98)):
        P.append((lib.box('step', (s1 - s0, b - a - 0.02, 0.05), loc=V((a + b) / 2, (s0 + s1) / 2, z), mat=m['floor']), 0))
        P.append((lib.box('nosing', (0.022, b - a - 0.02, 0.054), loc=V((a + b) / 2, s1 - 0.006, z + 0.002), mat=m['yellow']), 0))
        P.append((lib.box('riser', (0.02, b - a - 0.02, 0.23), loc=V((a + b) / 2, s0, z + 0.115), mat=m['shell']), 0))
    P.append((lib.box('nosing', (0.022, b - a - 0.02, 0.05), loc=V((a + b) / 2, 0.735, FLOOR - 0.022), mat=m['yellow']), 0))
    for u in (a + 0.012, b - 0.012):
        P.append((lib.box('wellwall', (0.50, 0.02, 0.50), loc=V(u, 0.965, 0.68), mat=m['shell']), 0))


def seat(m, u, s, P, high=True, tall=0.74):
    """One place facing forward: cushion, back with a head rest (or a low one with a grab bar)."""
    P.append((lib.box('cush', (0.425, 0.42, 0.11), loc=V(u + 0.02, s, FLOOR + 0.43), mat=m['seat'], bev=0.030, smooth_angle=180), 0))
    lean = math.radians(-10)
    h = tall if high else 0.52
    b = lib.box('back', (0.415, 0.085, h), loc=(0, 0, h / 2), mat=m['seat'], bev=0.030)
    if high:
        for v in b.data.vertices:                      # narrower towards the head
            v.co.x *= 1 - 0.18 * max(0.0, (v.co.z - 0.48) / (tall - 0.48))
    lib.xform(b, V(u - 0.205, s, FLOOR + 0.42), (lean, 0, 0))
    lib.smooth(b, 180)
    P.append((b, 0))


def seat_pair(m, u, sg, P, high=True, tall=0.74):
    for s in (0.47, 0.90):
        seat(m, u, sg * s, P, high, tall)
    P.append((lib.box('pan', (0.82, 0.32, 0.025), loc=V(u, sg * 0.685, FLOOR + 0.355), mat=m['shell']), 0))
    P.append((lib.box('leg', (0.035, 0.30, 0.34), loc=V(u, sg * 0.40, FLOOR + 0.175), mat=m['shell']), 0))
    sh = lib.box('shell', (0.83, 0.014, 0.44), loc=(0, 0.052, 0.27), mat=m['shell'])
    lib.xform(sh, V(u - 0.205, sg * 0.685, FLOOR + 0.42), (math.radians(-10), 0, 0))
    P.append((sh, 0))
    top = FLOOR + (0.28 + tall if high else 0.98)
    bu = u - 0.205 - (0.115 if high else 0.12)
    P.append((lib.tube('grab', lib.fillet([V(bu + 0.05, sg * 0.275, top - 0.20), V(bu, sg * 0.275, top), V(bu, sg * 1.09, top)], 0.05, 2), 0.011, 4, m['steel']), 0))


def build_inside(liv, m, P, G, ride=False):
    """ride: the bus of the last scene (src/story/busride.ts): seat rows and driver where its cast sits"""
    pes = liv == 'pes'
    f, st, ye = m['floor'], m['steel'], m['yellow']
    up = V(0, 0, 0)
    fl = [(-1.21, -5.25), (1.21, -5.25)]
    if not pes:
        fl += [(1.21, -0.55), (0.74, -0.55), (0.74, 0.45), (1.21, 0.45)]
    fl += [(1.21, DOOR[0]), (0.74, DOOR[0]), (0.74, 4.80), (0.98, 5.05), (-0.98, 5.05), (-1.21, 4.72)]
    P.append((vlib.panel('floor', lambda s, u: V(u, s, FLOOR), fl, [], f, step=(1.3, 2.6), ref=up), 0))
    P.append((lib.box('belly', (2.30, 9.9, 0.02), loc=V(-0.05, 0, 0.83), mat=m['chassis']), 0))
    # ---- ceiling with its lamps, hand rails, luggage racks
    cz = lambda s: roofz(s * 1.02) - 0.055 if abs(s) < 1.05 else 2.90
    def ceil(u, s):                                    # the end rows follow the bow of the front and rear walls
        if -4.9 < u < 4.4:
            return V(u, s, cz(s))
        k = abs(s) / 1.19
        w = front(tf(k * 1.165, 2.905), 2.905) if u > 0 else rear(tf(k * 1.165, 2.905, EB), 2.905)
        d = (0.030 if abs(u) > 5 else 0.24) * (1 if u > 0 else -1)
        return V(-w.y - d, math.copysign(w.x if s >= 0 else abs(w.x), s), 2.905 if abs(u) > 5 else cz(s))
    P.append((vlib.grid('ceiling', ceil, [5.03, 4.80, 2.4, 0.0, -2.5, -5.0, -5.2], [-1.19, -1.10, -0.98, -0.75, -0.3, 0.3, 0.75, 0.98, 1.10, 1.19], m['ceil'], ref=V(0, 0, 9)), 0))
    lamp = lib.solid('bus_tube', '#e4e2d8', 0.4)
    for u in (3.2, 1.0, -1.2, -3.4):
        P.append((lib.box('tube', (0.16, 1.0, 0.03), loc=V(u, 0, cz(0) - 0.014), mat=lamp), 0))
    for sg in (-1, 1):
        P.append((lib.tube('rail', [V(3.4, sg * 0.30, 2.72), V(-4.6, sg * 0.30, 2.72)], 0.015, 6, ye), 0))
        for u in lin(3.3, -4.5, 6):
            P.append((lib.tube('hanger', [V(u, sg * 0.30, 2.72), V(u, sg * 0.30, cz(0.3))], 0.010, 5, ye), 0))
        if pes:
            a, b = (3.45 if sg < 0 else 3.75), -4.9
            for x, r in ((0.09, 0.008), (0.19, 0.008), (0.30, 0.012)):
                P.append((lib.tube('rack', [V(a, sg * (1.19 - x), 2.50), V(b, sg * (1.19 - x), 2.50)], r, 5, st), 0))
            for u in lin(a - 0.1, b + 0.1, 7):
                P.append((lib.box('bracket', (0.32, 0.02, 0.014), loc=V(u, sg * 1.04, 2.488), mat=st), 0))
        else:
            for u in lin(2.6, -4.2, 9):               # straps for the standing crowd
                P.append((lib.box('strap', (0.004, 0.022, 0.12), loc=V(u, sg * 0.30, 2.65), mat=m['shell']), 0))
                P.append((lib.tube('ring', [V(u + 0.045 * math.cos(q), sg * 0.30, 2.55 + 0.045 * math.sin(q)) for q in lin(0, 2 * math.pi, 8)[:-1]], 0.008, 4, ye, closed=True, cap=False), 0))
    # ---- places: 2 + 2, the full bench at the back
    rows = RIDE_ROWS if ride else lin(2.62, -3.96, 8)
    for u in rows:
        for sg in (1, -1):
            if not pes and sg > 0 and -0.95 < u < 0.95:      # second door
                continue
            seat_pair(m, u, sg, P, pes, 0.65 if ride else 0.74)          # lower ones there: the camera looks over them
    for s in (-0.96, -0.48, 0.0, 0.48, 0.96):
        seat(m, -4.85, s, P, pes)
    P.append((lib.box('benchbox', (2.38, 0.36, 0.36), loc=V(-4.86, 0, FLOOR + 0.19), mat=m['shell']), 0))
    for u, sg in ((2.18, 1), (0.54, -1), (-1.10, 1), (-2.75, -1)) if not ride else ((1.52, 1), (-0.84, -1), (-2.40, 1)):
        P.append((lib.tube('pole', [V(u, sg * 0.30, FLOOR), V(u, sg * 0.30, 2.72)], 0.016, 6, ye), 0))
    # ---- the door: steps, screen behind it, rails to pull yourself up by
    door_well(m, P, DOOR[0], U0)
    P.append((lib.box('screen', (0.46, 0.025, 0.78), loc=V(DOOR[0] - 0.03, 0.975, FLOOR + 0.40), mat=m['lining']), 0))
    P.append((lib.tube('dpole', [V(DOOR[0] - 0.03, 0.73, FLOOR), V(DOOR[0] - 0.03, 0.73, 2.86)], 0.016, 6, ye), 0))
    P.append((lib.tube('drail', [V(DOOR[0] - 0.03, 0.73, FLOOR + 0.88), V(DOOR[0] - 0.03, 1.20, FLOOR + 0.88)], 0.014, 6, ye), 0))
    P.append((lib.tube('drail', [V(DOOR[0] + 0.05, 1.10, 0.80), V(DOOR[0] + 0.05, 0.78, 1.80)], 0.014, 6, ye), 0))
    P.append((lib.tube('drail', [V(U0 - 0.02, 1.10, 0.80), V(U0 - 0.02, 0.78, 1.80), V(U0 - 0.02, 0.76, 2.30)], 0.014, 6, ye), 0))
    if not pes:
        door_well(m, P, -0.55, 0.45)
        for u in (-0.60, 0.50):
            P.append((lib.box('screen', (0.46, 0.025, 0.78), loc=V(u, 0.975, FLOOR + 0.40), mat=m['lining']), 0))
            P.append((lib.tube('dpole', [V(u, 0.73, FLOOR), V(u, 0.73, 2.86)], 0.016, 6, ye), 0))
    # ---- the driver's place: engine cover beside him, dash, wheel, seat, partition
    ds, su = (-0.62, 3.46) if ride else (-0.68, 3.98)          # the driver, his wheel, how far the dash reaches back to him
    wu, wz = (4.08, FLOOR + 0.87) if ride else (4.50, 1.635)
    back = 0.32 if ride else 0.0
    P.append((lib.prism('cowl', [(-0.36, 0.0), (0.36, 0.0), (0.32, 0.40), (0.22, 0.50), (-0.22, 0.50), (-0.32, 0.40)] if not ride else [(-0.26, 0.0), (0.36, 0.0), (0.32, 0.40), (0.22, 0.50), (-0.16, 0.50), (-0.24, 0.40)], 'Y', -5.02, -3.70, m['shell'], bev=0.02), 0))
    lib.xform(P[-1][0], V(0, 0.02, FLOOR))
    dash = [(-p.y - 0.045, p.x * 0.965) for p in (front(t, 1.45) for t in lin(-0.93, 0.93, 16))]
    P.append((lib.prism('dash', [(s, -u) for u, s in dash] + [(1.10, -4.78), (0.66, -4.86), (-0.20, -4.86), (-0.34, -4.70 + back), (-1.10, -4.70 + back)], 'Z', 1.36, 1.56, m['dash'], bev=0.02), 0))
    P.append((lib.box('kick', (0.72, 0.10, 0.50), loc=V(4.95 - back, ds - 0.04, 1.15), mat=m['shell']), 0))
    bz = 1.66 if ride else 1.60
    P.append((lib.box('binnacle', (0.46, 0.16, 0.15 if not ride else 0.27), loc=V(4.76 - back, ds, bz - (0.06 if ride else 0)), mat=m['dash'], bev=0.03, seg=2), 0))
    dp = Proj(4.6 - back, 4.75 - back, ds - 0.24, ds + 0.24, bz - 0.08, bz + 0.08)
    c = dp.canvas('B', 900, bg=M('#0c0d0e', 0.3))
    for s0, r in ((ds - 0.12, 0.045), (ds, 0.055), (ds + 0.12, 0.045)):
        c.ellipse(s0, bz + 0.002, r, r, M('#d9dcd8', 0.4))
        c.ellipse(s0, bz + 0.002, r * 0.88, r * 0.88, M('#121416', 0.3))
        c.line(s0, bz + 0.002, s0 + r * 0.6, bz + 0.002 + r * 0.45, M('#ff5a2a', 0.3), 0.004)
    P.append((lib.box('dials', (0.42, 0.006, 0.125), loc=V(4.677 - back, ds, bz + 0.002), mat=lib.proj_material('bus_dials', dp, {'B': c.save('dials')}, uv_weight=1.6)), 0))
    foot = V(wu + 0.36, ds, 1.02)
    n = (V(4.52, 0, 1.60) - V(4.86, 0, 1.02)).normalized()
    wc = V(wu, ds, wz)
    P.append((lib.tube('column', [foot, wc - n * 0.03], 0.030, 8, m['shell']), 0))
    ex, ey = Vector((1, 0, 0)), n.cross(Vector((1, 0, 0)))
    P.append((lib.tube('wheel', [wc + (ex * math.cos(q) + ey * math.sin(q)) * 0.235 for q in lin(0, 2 * math.pi, 32 if ride else 20)[:-1]], 0.014, 6, m['black'], closed=True, cap=False), 0))
    for q in (math.pi / 6, 5 * math.pi / 6, 3 * math.pi / 2):
        P.append((lib.tube('spoke', [wc - n * 0.02, wc + (ex * math.cos(q) + ey * math.sin(q)) * 0.23], 0.011, 5, m['black']), 0))
    P.append((stick(lib.cyl('boss', 0.05, 0.04, mat=m['black'], segs=12), wc - n * 0.02, n), 0))
    P.append((lib.tube('gear', [V(4.35 - back, -0.36 + (0.09 if ride else 0), FLOOR + 0.25), V(4.30 - back, -0.42 + (0.09 if ride else 0), FLOOR + 0.72)], 0.011, 6, st), 0))
    P.append((lib.cyl('gearknob', 0.026, 0.05, loc=V(4.30 - back, -0.42 + (0.09 if ride else 0), FLOOR + 0.74), mat=m['black'], segs=10), 0))
    P.append((lib.box('dbase', (0.42, 0.42, 0.34), loc=V(su, ds, FLOOR + 0.17), mat=m['shell'], bev=0.02), 0))
    seat(m, su, ds, P, True)
    pu = su - 0.48
    P.append((lib.box('partition', (0.90, 0.03, 0.95), loc=V(pu, -0.76, FLOOR + 0.475), mat=m['lining']), 0))
    P.append((lib.tube('ppole', [V(pu, -0.31, FLOOR), V(pu, -0.31, 2.86)], 0.016, 6, ye), 0))
    for z in (1.98, 2.30) if not ride else (1.98,):
        P.append((lib.tube('prail', [V(pu, -0.31, z), V(pu, -1.20, z)], 0.012, 6, ye), 0))
    if ride:                                                  # tool box on the engine cover: the radio stands on it
        P.append((lib.box('console', (0.42, 0.34, 0.24), loc=V(4.60, 0.05, FLOOR + 0.625), mat=m['dash'], bev=0.02), 0))
    P.append((lib.box('visor', (0.80, 0.02, 0.20), loc=V(4.86, -0.62, 2.60), mat=m['shell'], rot=(math.radians(20), 0, 0)), 0))
    P.append((lib.box('cabmirror', (0.36, 0.025, 0.10), loc=V(4.90, -0.10, 2.52), mat=m['black'], bev=0.01), 0))
    # marigolds along the top of the windscreen and a tassel in the middle, as in every one of them
    gold, leaf = lib.solid('bus_gold', '#d87a08', 0.85), lib.solid('bus_leaf', '#2c5626', 0.8)
    g = vlib.offset(front, -0.075, V(3.5, 0, 1.5))
    for k in range(25):
        t = -0.62 + 1.24 * k / 24
        P.append((lib.cyl('flower', 0.024, 0.030, loc=g(t, 2.60 - 0.075 * abs(math.sin(k * math.pi / 6))), mat=leaf if k % 6 == 0 else gold, segs=5), 0))
    for k in range(5):
        P.append((lib.cyl('tassel', 0.040 - 0.004 * (k % 2), 0.045, loc=g(0.0, 2.50 - k * 0.050), mat=gold if k % 2 else m['yellow'], segs=7), 0))


def build_engine(m, P):
    """What the open flap shows: radiator, block, belt drive, hoses, air cleaner, the empty battery tray."""
    ch, bl, st = m['chassis'], m['black'], m['steel']
    grn = lib.pbr('bus_block', '#3c5a4c', 0.6, 0.2, var=0.15, var_scale=30, grime=0.6, grime_z=(0.8, 1.6), grime_col='#4a3c2a', uv_weight=0.6)
    cast = lib.pbr('bus_cast', '#5c5f60', 0.55, 0.5, var=0.15, var_scale=30, uv_weight=0.6)
    amb = m['amber']
    X, a, b, z0, z1 = 0.92, 4.30, 5.18, 0.93, 1.60
    Q = []
    for sg in (-1, 1):
        Q.append(lib.box('bay', (0.02, b - a, z1 - z0), loc=V((a + b) / 2, sg * X, (z0 + z1) / 2), mat=ch))
    Q.append(lib.box('bay', (2 * X, b - a, 0.02), loc=V((a + b) / 2, 0, z1 + 0.005), mat=bl))
    Q.append(lib.box('bay', (2 * X, b - a, 0.02), loc=V((a + b) / 2, 0, z0 - 0.012), mat=ch))
    Q.append(lib.box('bay', (2 * X, 0.02, z1 - z0), loc=V(a, 0, (z0 + z1) / 2), mat=ch))
    # radiator, offset to the driver's side, with its header tank and cap
    r0 = 5.06
    Q.append(lib.box('rad', (0.62, 0.07, 0.46), loc=V(r0, -0.20, 1.20), mat=lib.pbr('bus_core', '#6d7173', 0.5, 0.7, stripes=(0, 0.014, 0.5, '#1b1c1d'), uv_weight=0.8), bev=0.008))
    Q.append(lib.box('radtop', (0.68, 0.10, 0.07), loc=V(r0, -0.20, 1.465), mat=bl, bev=0.015, seg=2))
    Q.append(lib.box('radfoot', (0.68, 0.09, 0.05), loc=V(r0, -0.20, 0.96), mat=bl, bev=0.01))
    Q.append(lib.cyl('cap', 0.034, 0.04, loc=V(r0, -0.02, 1.515), mat=st, segs=12))
    # block with its rocker cover and manifold
    Q.append(lib.box('block', (0.52, 0.55, 0.40), loc=V(4.66, 0.10, 1.12), mat=cast, bev=0.03))
    Q.append(lib.box('rocker', (0.30, 0.54, 0.12), loc=V(4.66, 0.10, 1.40), mat=grn, bev=0.03, seg=2))
    for u in (4.50, 4.66, 4.82):
        Q.append(lib.cyl('nut', 0.016, 0.03, loc=V(u, 0.10, 1.468), mat=st, segs=6))
    Q.append(lib.tube('manifold', [V(4.45, 0.42, 1.30), V(4.88, 0.42, 1.30)], 0.035, 8, cast))
    # belt drive on the near side of the radiator
    for s, z, r in ((0.24, 1.02, 0.085), (0.42, 1.24, 0.050), (0.22, 1.33, 0.058)):
        Q.append(lib.cyl('pulley', r, 0.03, loc=V(4.985, s, z), mat=st, axis='Y', segs=16))
        Q.append(lib.cyl('hub', r * 0.35, 0.045, loc=V(4.990, s, z), mat=bl, axis='Y', segs=10))
    belt = [V(4.985, 0.155, 1.03), V(4.985, 0.165, 1.33), V(4.985, 0.22, 1.392), V(4.985, 0.45, 1.285), V(4.985, 0.475, 1.24), V(4.985, 0.31, 0.965), V(4.985, 0.24, 0.93)]
    Q.append(lib.tube('belt', belt, 0.009, 5, bl, closed=True, cap=False))
    Q.append(lib.cyl('alternator', 0.075, 0.15, loc=V(4.90, 0.42, 1.24), mat=st, axis='Y', segs=14))
    # air cleaner, hoses, leads, washer bottle, battery tray with nothing in it
    Q.append(lib.cyl('cleaner', 0.115, 0.30, loc=V(4.92, 0.70, 1.42), mat=bl, axis='X', segs=16))
    Q.append(lib.cyl('band', 0.119, 0.03, loc=V(4.92, 0.70, 1.42), mat=st, axis='X', segs=16))
    Q.append(lib.tube('trunk', lib.fillet([V(4.92, 0.56, 1.42), V(4.86, 0.44, 1.46), V(4.74, 0.30, 1.42)], 0.06, 3), 0.040, 8, bl))
    Q.append(lib.tube('hose', lib.fillet([V(r0 - 0.03, -0.42, 1.44), V(4.92, -0.44, 1.52), V(4.76, -0.20, 1.45), V(4.76, 0.0, 1.34)], 0.08, 3), 0.028, 8, bl))
    Q.append(lib.tube('hose', lib.fillet([V(r0 - 0.02, 0.06, 1.00), V(4.98, 0.14, 0.97), V(4.86, 0.12, 1.05)], 0.05, 3), 0.026, 8, bl))
    Q.append(lib.box('tray', (0.34, 0.24, 0.02), loc=V(4.98, 0.66, 0.975), mat=st))
    Q.append(lib.box('traylip', (0.34, 0.012, 0.06), loc=V(5.10, 0.66, 1.00), mat=st))
    Q.append(lib.tube('lead', lib.fillet([V(4.90, 0.80, 1.18), V(5.06, 0.76, 1.22), V(5.10, 0.70, 1.10), V(5.02, 0.62, 1.03)], 0.05, 3), 0.009, 6, lib.solid('bus_lead', '#a01512', 0.5)))
    Q.append(lib.tube('lead', lib.fillet([V(4.88, 0.52, 1.14), V(5.04, 0.54, 1.20), V(5.09, 0.57, 1.06), V(5.02, 0.60, 1.02)], 0.05, 3), 0.009, 6, bl))
    Q.append(lib.box('bottle', (0.15, 0.13, 0.20), loc=V(5.02, -0.70, 1.08), mat=lib.pbr('bus_bottle', '#c9d2cd', 0.35, uv_weight=0.5), bev=0.02, seg=2))
    Q.append(lib.cyl('bcap', 0.026, 0.03, loc=V(5.02, -0.70, 1.19), mat=amb, segs=10))
    Q.append(lib.box('fuse', (0.22, 0.06, 0.16), loc=V(4.34, -0.62, 1.38), mat=bl, bev=0.01))
    P += [(q, ENGINE) for q in Q]
    # ribs on the back of the flap and its stay
    for s in (-0.42, 0.42):
        P.append((lib.box('flaprib', (0.05, 0.02, 0.50), loc=V(5.245, s, 1.25), mat=ch, rot=(math.radians(4), 0, 0)), HATCH))


def build_bus(liv, lod=False, hero=False):
    m = materials(liv, lod)
    P, G = [], []          # (part, group), (pane, opacity, group)
    build_shell(liv, m, lod, P, G)
    if lod:
        for uc in (FA, RA):
            P.append((lib.box('lwell', (2.20, 1.10, 0.62), loc=V(uc, 0, 0.78), mat=m['chassis']), 0))
        for sg in (-1, 1):
            P.append((lib.box('lm', (0.22, 0.09, 0.40), loc=V(5.59, sg * 1.45, 2.58), mat=m['black']), 0))
            P.append((lib.tube('la', [V(4.9, sg * 1.18, 2.98), V(5.35, sg * 1.40, 3.04), V(5.58, sg * 1.45, 2.76)], 0.020, 3, m['black']), 0))
            for uc in (FA, RA):
                P.append((lib.cyl('tyre', RT, 0.30, loc=V(uc, sg * 1.06, RT), mat=m['tyre'], axis='X', segs=10), 0))
        P.append((lib.box('lch', (1.9, 9.6, 0.30), loc=V(-0.05, 0, 0.66), mat=m['chassis']), 0))
        return [p for p, _ in P]
    build_outside(liv, m, P, G)
    build_inside(liv, m, P, G)
    mid = (DOOR[0] + DOOR[1]) / 2
    door_leaf(m, P, G, mid + 0.004, DOOR[1] - 0.012, DOOR_F)
    door_leaf(m, P, G, DOOR[0] + 0.012, mid - 0.004, DOOR_R)
    if liv != 'pes':
        door_leaf(m, P, G, -0.046, 0.438, 0)
        door_leaf(m, P, G, -0.538, -0.054, 0)
    if hero:
        build_engine(m, P)
    return P, G


HINGE = {'hatch': V(5.27, 0, 1.555), 'door_f': V(DOOR[1] - 0.012, 1.215, 1.4), 'door_r': V(DOOR[0] + 0.012, 1.215, 1.4), 'wheels_f': V(FA, 0, RT), 'wheels_r': V(RA, 0, RT)}


def about(p, axis, deg):
    return Matrix.Translation(p) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-p)


MID = dict(ratio=0.10, error=0.004, keep='lamp|tail|fog|marker|fplate|rplate|name_band|rband|mirror|mhead|mhead2|marm|marm2|capr|capf|board|sticker|slide|blink',
           drop='bolt|nut|hubr|hubf|hub|gear|gearknob|gutter|hanger|silencer|spring|raxle|axle|exhaust|sump|tank|manifold|hose|fuse|bottle|dials|clock|column|console|pedal|bracket|grab|leg|lm|tassel|flower|garland|bar|bcap|mull|wiperarm|trunk|benchbox|cluster|handle|kick|ring')


def college_bus():
    bk = lib.Baker('college_bus', tex=2048, orm=1024, ao_dist=0.9, tinted=False, lod_tex=1024, ao_samples=48)
    P, G = build_bus('pes', hero=True)
    for p, g in P:
        bk.add(p, grp=g)
    for g, a, k in G:                                                  # tinted side windows: seats show, not much more
        bk.glass(g, alpha={'slide': 0.60, 'quarter': 0.84}.get(g.name.split('.')[0], a), grp=k)

    def hero(ob, panes):
        nodes = [(lib.take_groups(ob, {0}, 'body'), V(0, 0, 0)), (lib.take_groups(ob, {ENGINE}, 'engine'), V(0, 0, 0))]
        nodes += [(lib.take_groups(ob, {g}, n), HINGE[n]) for g, n in ((HATCH, 'hatch'), (DOOR_F, 'door_f'), (DOOR_R, 'door_r'), (WHEELS_F, 'wheels_f'), (WHEELS_R, 'wheels_r'))]
        nodes += [(lib.take_groups(panes, {0}, 'glass'), V(0, 0, 0)), (lib.take_groups(panes, {DOOR_F}, 'glass_door_f'), HINGE['door_f']), (lib.take_groups(panes, {DOOR_R}, 'glass_door_r'), HINGE['door_r'])]
        lib.export_nodes(os.path.join(lib.OUT, 'college_bus_hero.glb'), nodes)
    pose = {HATCH: about(HINGE['hatch'], 'X', -98)}
    return bk.finish(lod=lambda: build_bus('pes', lod=True), variants=hero, pose=pose, without=(ENGINE,), mid=MID)


RIDE_ROWS = [1.9, 1.12, 0.34, -0.44, -1.22, -2.0, -2.78, -3.56]          # = ROWS in src/story/busride.ts


def college_bus_ride():
    """The college bus from inside only, for the last scene: every face that looks outwards is gone and the atlas belongs to
    the seats, lining and dash."""
    bk = lib.Baker('college_bus_ride', tex=2048, orm=1024, ao_dist=0.9, tinted=False, ao_samples=64)
    m = materials('pes', False)
    S, O, P, G = [], [], [], []
    build_shell('pes', m, False, S, G)
    build_outside('pes', m, O, G)
    build_inside('pes', m, P, G, ride=True)
    mid = (DOOR[0] + DOOR[1]) / 2
    door_leaf(m, P, G, mid + 0.004, DOOR[1] - 0.012, 0)
    door_leaf(m, P, G, DOOR[0] + 0.012, mid - 0.004, 0)
    inner = {m[k].name for k in ('lining', 'frame', 'dash', 'black', 'shell')}
    keep = [ob for ob, _ in S if ob.name.split('.')[0] in ('side', 'front', 'rear', 'mull', 'track', 'bar', 'barfoot', 'ws_seal', 'rw_seal')]
    keep += [ob for ob, _ in O if ob.name.split('.')[0] in ('banner', 'rband', 'wiperarm', 'wiper', 'marm', 'mhead', 'marm2', 'mhead2')]
    for ob in keep:
        mats = [q.name for q in ob.data.materials]
        if ob.name.split('.')[0] in ('side', 'front', 'rear', 'banner', 'rband'):
            bm = bmesh.new()
            bm.from_mesh(ob.data)
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if mats[f.material_index] not in inner], context='FACES')
            bm.to_mesh(ob.data)
            bm.free()
    for ob in [ob for ob, _ in S + O if ob not in keep]:
        bpy.data.objects.remove(ob, do_unlink=True)
    for ob in keep + [ob for ob, _ in P if ob.name.split('.')[0] != 'belly']:
        bk.add(ob)
    for g, a, k in G:
        bk.glass(g, alpha=a)
    return bk.finish(lod=None)


def bmtc_bus():
    bk = lib.Baker('bmtc_bus', tex=2048, orm=1024, ao_dist=0.9, tinted=False, lod_tex=1024, ao_samples=48)
    P, G = build_bus('city')
    for p, g in P:
        bk.add(p)
    for g, a, k in G:
        bk.glass(g, alpha=a)
    return bk.finish(lod=lambda: build_bus('city', lod=True), mid=MID)


PROPS = {'college_bus': college_bus, 'college_bus_ride': college_bus_ride, 'bmtc_bus': bmtc_bus}
