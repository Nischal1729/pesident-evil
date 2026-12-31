"""
Street furniture: `bench` (monolithic grey granite block bench of the campus walkways, CAMPUS_NOTES §4), `folding_barricade`
(yellow tubular mobile barricade on castor feet, frames 0022/0024), `metro_barrier` (galvanised frame + green shade net
on precast feet with rear stays, ORR metro works), `trash_bin` (blue HDPE swing-lid bin), `water_cooler` (stainless drinking-water
cooler with a bilingual sign) and `street_lamp` (charcoal Gamma-shaped LED pole).
Local frame: +X = the prop's left, -Y = front, +Z = up; origin at the base centre.
"""
import math, os
import lib
from lib import V, Mat, Proj
from mathutils import Vector

TEX = os.path.join(lib.PROJECT, 'public', 'textures')


def box_proj_image(name, img_path, scale_m, tint_rgb=(1, 1, 1), rough=0.5, metal=0.0, grime=0.0, grime_z=(0.0, 0.3),
                   grime_col='#6e5f4c', uv_weight=1.0, contrast=1.0, edge_wear=0.0):
    """Material sampling a tiling photo texture with box (triplanar) projection in object space."""
    m, nt = lib.new_material(name)
    if nt is None:
        return m
    nb = lib.NB(nt)
    img = lib.load_image(img_path, 'sRGB')
    tc = nb.objco()
    mp = nb.n('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / scale_m, 1 / scale_m, 1 / scale_m)
    nb.set(mp.inputs['Vector'], tc)
    t = nb.n('ShaderNodeTexImage')
    t.image = img
    t.projection = 'BOX'
    t.projection_blend = 0.25
    nb.set(t.inputs['Vector'], mp.outputs['Vector'])
    cur = t.outputs['Color']
    if contrast != 1.0:
        bc = nb.n('ShaderNodeBrightContrast')
        nb.set(bc.inputs['Color'], cur)
        bc.inputs['Contrast'].default_value = contrast - 1.0
        cur = bc.outputs['Color']
    cur = nb.mix(1.0, cur, tint_rgb, 'MULTIPLY')
    r = rough
    if grime > 0:
        z = nb.xyz()[2]
        g = nb.ramp(z, 1.0, 0.0, grime_z[0], grime_z[1])
        g = nb.math('MULTIPLY', g, nb.ramp(nb.noise(6.0, 6.0, 0.7), 0.3, 1.0, 0.3, 0.7))
        g = nb.math('MULTIPLY', g, grime, clamp=True)
        cur = nb.mix(g, cur, lib.col(grime_col))
        r = nb.mixf(g, r, 0.9)
    return lib._finish_mat(m, nt, nb, cur, r, metal, uv_weight=uv_weight)


# ------------------------------------------------------------------------------------------------ bench
def granite_mat(name, rough=0.42, top=False):
    """Pale grey-green granite, sawn and lightly honed (key_0141): even in tone from two steps away, fine grain close by,
    a few darker clouds; rain dust on the sides, a worn sheen on top."""
    m, nt = lib.new_material(name)
    if nt is None:
        return m
    nb = lib.NB(nt)
    base = nb.mix(nb.ramp(nb.noise(1.6, 4.0, 0.6), 0.0, 1.0, 0.3, 0.7), lib.col('#8d918a'), lib.col('#a3a69e'))
    grain = nb.ramp(nb.noise(190.0, 3.0, 0.65), 0.0, 1.0, 0.36, 0.64)
    base = nb.mix(nb.math('MULTIPLY', grain, 0.52), base, lib.col('#62665f'))
    mica = nb.math('GREATER_THAN', nb.noise(330.0, 1.0, 0.5), 0.70)
    base = nb.mix(nb.math('MULTIPLY', mica, 0.65), base, lib.col('#33363a'))
    quartz = nb.math('GREATER_THAN', nb.noise(270.0, 1.0, 0.4), 0.71)
    base = nb.mix(nb.math('MULTIPLY', quartz, 0.55), base, lib.col('#cfd1cb'))
    z = nb.xyz()[2]
    if not top:
        g = nb.math('MULTIPLY', nb.ramp(z, 1.0, 0.0, 0.0, 0.26), nb.ramp(nb.noise(5.0, 6.0, 0.7), 0.3, 1.0, 0.3, 0.7))
        base = nb.mix(nb.math('MULTIPLY', g, 0.55), base, lib.col('#6b6050'))
        r = nb.mixf(g, rough, 0.9)
    else:
        st = nb.ramp(nb.noise(2.6, 6.0, 0.7), 0.0, 1.0, 0.52, 0.72)
        base = nb.mix(nb.math('MULTIPLY', st, 0.30), base, lib.col('#625c50'))
        r = nb.mixf(st, rough, 0.7)
    return lib._finish_mat(m, nt, nb, base, r, 0.0)


def bench():
    # 2.4 x 0.5 x 0.45 m sawn granite block (CAMPUS_NOTES: benches), edges eased, on a set-back footing that leaves a shadow line
    granite = granite_mat('granite_block', 0.62)
    top = granite_mat('granite_top', 0.42, top=True)
    blk = lib.box('bench_block', (2.4, 0.50, 0.405), loc=(0, 0, 0.2475), mat=granite, bev=0.014, seg=2, smooth_angle=30)
    lib.assign_faces(blk, top, lambda c, n: n.z > 0.9)
    foot = lib.box('bench_foot', (2.28, 0.38, 0.06), loc=(0, 0, 0.03), mat=lib.pbr('bench_foot', '#6f6a60', 0.95, var=0.12, grime=0.5, grime_z=(0.0, 0.06)))
    bk = lib.Baker('bench', tex=1024, orm=256, ao_dist=0.25)
    bk.add(blk, foot)
    return bk.finish()


# ------------------------------------------------------------------------------------------------ barricade
def barricade_parts(lod=False):
    yel = lib.pbr('barr_yellow', '#e9b714', 0.45, 0.2, scratch=1.0, grime=0.55, grime_z=(0.0, 0.35), grime_col='#6b4a2a',
                  var=0.08) if not lod else lib.pbr('barr_lod', '#808080')
    blk = lib.pbr('barr_black', '#151515', 0.6, var=0.05) if not lod else yel
    refl = lib.pbr('barr_sign', '#f4f4f0', 0.3, stripes=((0, 2), 0.14, 0.5, '#c8141c')) if not lod else yel
    P = []
    seg = 8 if not lod else 4
    W, H = 1.9, 1.05
    hw = W / 2
    frame = [V(0, -hw, 0.16), V(0, -hw, H), V(0, hw, H), V(0, hw, 0.16)]
    P.append(lib.tube('barr_frame', lib.fillet(frame, 0.08, 3), 0.021, seg, yel))
    P.append(lib.tube('barr_rail', [V(0, -hw, 0.30), V(0, hw, 0.30)], 0.017, seg, yel))
    P.append(lib.tube('barr_rail2', [V(0, -hw, 0.70), V(0, hw, 0.70)], 0.014, seg, yel))
    n = 15 if not lod else 7
    for i in range(1, n):
        s = -hw + W * i / n
        P.append(lib.tube('barr_bar', [V(0, s, 0.30), V(0, s, H - 0.03)], 0.008 if not lod else 0.012, 6 if not lod else 3, yel))
    for sg in (-1, 1):      # splayed feet with castors
        P.append(lib.tube('barr_foot', [V(-0.26, sg * (hw - 0.02), 0.07), V(0.26, sg * (hw - 0.02), 0.07)], 0.019, seg, yel))
        P.append(lib.tube('barr_leg', [V(0, sg * hw, 0.16), V(0, sg * (hw - 0.02), 0.07)], 0.02, seg, yel))
        if not lod:
            for uu in (-0.24, 0.24):
                P.append(lib.cyl('barr_castor', 0.035, 0.025, loc=V(uu, sg * (hw - 0.02), 0.035), mat=blk, axis='X', segs=10))
                P.append(lib.box('barr_fork', (0.03, 0.04, 0.03), loc=V(uu, sg * (hw - 0.02), 0.055), mat=blk))
    if not lod:
        P.append(lib.box('barr_plate', (0.62, 0.012, 0.16), loc=V(0.012, 0, 0.86), mat=refl))
    return P


def folding_barricade():
    bk = lib.Baker('folding_barricade', tex=512, orm=256, ao_dist=0.25, lod_tex=128)
    bk.add(*barricade_parts())
    return bk.finish(lod=lambda: barricade_parts(lod=True))


# ------------------------------------------------------------------------------------------------ metro barrier
def metro_barrier():
    galv = lib.pbr('mb_galv', '#a8adb0', 0.45, 0.85, var=0.12, var_scale=12, scratch=0.6, grime=0.5, grime_z=(0.0, 0.5), grime_col='#5e5140')
    net_m, nt = lib.new_material('mb_net')
    nb = lib.NB(nt)
    # woven green shade net: fine checker of two greens + holes darker, faded top-to-bottom, dust at the base
    x, y, z = nb.xyz()
    wx = nb.math('FRACT', nb.math('DIVIDE', nb.math('ADD', x, y), 0.008))
    wz = nb.math('FRACT', nb.math('DIVIDE', z, 0.008))
    weave = nb.math('MULTIPLY', nb.math('GREATER_THAN', wx, 0.5), nb.math('GREATER_THAN', wz, 0.5))
    base = nb.mix(weave, lib.col('#1f5a2a'), lib.col('#2b6e35'))
    holes = nb.math('MULTIPLY', nb.math('LESS_THAN', wx, 0.18), nb.math('LESS_THAN', wz, 0.18))
    base = nb.mix(holes, base, lib.col('#0c1a0f'))
    fade = nb.ramp(z, 0.0, 0.25, 0.4, 2.0)
    base = nb.mix(fade, base, lib.col('#6d8f6a'))
    dust = nb.math('MULTIPLY', nb.ramp(z, 1.0, 0.0, 0.2, 0.9), nb.ramp(nb.noise(5.0, 5.0, 0.7), 0.2, 1.0, 0.3, 0.7))
    base = nb.mix(nb.math('MULTIPLY', dust, 0.6), base, lib.col('#7a6a55'))
    lib._finish_mat(net_m, nt, nb, base, 0.85, 0.0, uv_weight=0.8)
    # sagging folds between the ties (vertical shading bands) on top of the weave
    fold = nb.math('SINE', nb.math('MULTIPLY', x, 9.0))
    lib.MATINFO['mb_net']['base'] = nb.mix(nb.math('MULTIPLY', nb.math('ADD', fold, 1.0), 0.12), lib.MATINFO['mb_net']['base'], lib.col('#0d2412'))
    lib.MATINFO['mb_net']['bsdf'].inputs['Base Color'].default_value = (0, 0, 0, 1)
    nt.links.new(lib.MATINFO['mb_net']['base'], lib.MATINFO['mb_net']['bsdf'].inputs['Base Color'])
    # printed hoarding band across the net (front only), bilingual "metro work in progress"
    proj = Proj(-0.3, 0.3, -1.32, 1.32, 0.0, 2.05)
    fc = proj.canvas('F', 260, bg=Mat('#1f5a2a', 0.85))
    fc.rect(-1.28, 1.20, 1.28, 1.62, Mat('#f1f1ec', 0.6))
    fc.rect(-1.28, 1.20, 1.28, 1.26, Mat('#1e7a3c', 0.6))
    fc.stext(0.0, 1.49, 'ಮೆಟ್ರೋ ಕಾಮಗಾರಿ ಪ್ರಗತಿಯಲ್ಲಿದೆ', 0.13, Mat('#1b3f8f', 0.6))
    fc.text(0.0, 1.33, 'METRO WORK IN PROGRESS', 0.07, Mat('#1b3f8f', 0.6), font='arialblack')
    banner = lib.proj_material('mb_banner', proj, {'F': fc.save('mb_banner_F', noise=0.02)}, sharp=2.0, grime=0.3, grime_z=(1.0, 1.7))
    stripe = lib.pbr('mb_hazard', '#f2f2ee', 0.45, stripes=((0, 2), 0.25, 0.5, '#c4161c'), grime=0.4, grime_z=(0.0, 0.4))
    conc = lib.pbr('mb_concrete', '#9a978f', 0.9, var=0.15, var_scale=8, grime=0.6, grime_z=(0.0, 0.3), grime_col='#6a5a45')
    P = []
    W, H = 2.60, 2.0
    hw = W / 2
    for sg in (-1, 1):
        y = sg * (hw - 0.02)
        P.append(lib.box('mb_post', (0.05, 0.05, H), loc=V(0, sg * hw, H / 2), mat=galv, bev=0.004))
        P.append(lib.box('mb_foot', (0.34, 0.30, 0.14), loc=V(-0.02, y, 0.07), mat=conc, bev=0.02, seg=2))
        P.append(lib.tube('mb_brace', [V(-0.43, y, 0.05), V(-0.02, y, 1.18)], 0.017, 6, galv))          # stay from the post down to its own weight
        P.append(lib.tube('mb_sill', [V(-0.44, y, 0.155), V(0.0, y, 0.155)], 0.015, 6, galv))
        P.append(lib.box('mb_weight', (0.24, 0.16, 0.13), loc=V(-0.40, y, 0.065), mat=conc, bev=0.02))
        P.append(lib.box('mb_clamp', (0.06, 0.07, 0.06), loc=V(-0.025, y, 1.16), mat=galv, bev=0.004))
    for zz in (H - 0.02, 1.10, 0.28):
        P.append(lib.box('mb_rail', (W - 0.05, 0.035, 0.035), loc=V(-0.012 if zz == 1.10 else 0, 0, zz), mat=galv))
    P.append(lib.box('mb_stile', (0.035, 0.03, H - 0.30), loc=V(-0.012, 0, 0.28 + (H - 0.30) / 2), mat=galv))
    # the net: slack between its ties, front and back each their own skin
    z0, z1, NX, NZ = 0.27, H - 0.03, 22, 10

    def slack(s, z):
        a, b = s / hw, (z - z0) / (z1 - z0)
        tie = abs(math.sin(a * math.pi * 2.5))                                        # 0 at the ties along top and bottom
        return 0.022 + 0.020 * (1 - a * a) * math.sin(b * math.pi) + 0.012 * tie * (abs(2 * b - 1) ** 3) + 0.006 * math.sin(a * 11 + b * 5)
    for nm, off, flip in (('mb_net_f', 0.0, False), ('mb_net_b', -0.004, True)):
        secs = [[V(slack(-hw + 0.02 + (W - 0.04) * i / NX, z0 + (z1 - z0) * k / NZ) + off, -hw + 0.02 + (W - 0.04) * i / NX, z0 + (z1 - z0) * k / NZ) for i in range(NX + 1)] for k in range(NZ + 1)]
        o = lib.loft(nm, secs, net_m, closed=False, smooth_angle=180)
        n = sum((p.normal.y * p.area for p in o.data.polygons))
        if (n > 0) != flip:                                                           # front = -Y
            o.data.flip_normals()
        P.append(o)
    BZ = (1.20, 1.62)
    secs = [[V(slack(-hw + 0.04 + (W - 0.08) * i / NX, BZ[0] + (BZ[1] - BZ[0]) * k / 3) + 0.004, -hw + 0.04 + (W - 0.08) * i / NX, BZ[0] + (BZ[1] - BZ[0]) * k / 3) for i in range(NX + 1)] for k in range(4)]
    bn = lib.loft('mb_banner', secs, banner, closed=False, smooth_angle=180)
    if sum(p.normal.y * p.area for p in bn.data.polygons) > 0:
        bn.data.flip_normals()
    P.append(bn)
    P.append(lib.box('mb_hazard', (W - 0.04, 0.015, 0.22), loc=V(0.003, 0, 0.15), mat=stripe))
    for sg in (-1, 0, 1):       # cable ties along the top
        P.append(lib.box('mb_tie', (0.012, 0.075, 0.05), loc=V(0.005, sg * 0.7, H - 0.03), mat=conc))
    bk = lib.Baker('metro_barrier', tex=1024, orm=256, ao_dist=0.3)
    bk.add(*P)
    return bk.finish()


# ------------------------------------------------------------------------------------------------ trash bin
def trash_bin():
    blue = lib.pbr('bin_blue', '#1d55a8', 0.45, var=0.09, var_scale=18, grime=0.55, grime_z=(0.0, 0.35), grime_col='#4d4539')
    dark = lib.pbr('bin_dark', '#15181c', 0.6, var=0.05)
    white = lib.pbr('bin_label', '#f1f1ec', 0.4)
    P = []
    secs = []
    for zz, w in ((0.0, 0.36), (0.03, 0.38), (0.70, 0.43), (0.74, 0.445)):
        ring = []
        for k in range(16):
            t = 2 * math.pi * k / 16
            c, s = math.cos(t), math.sin(t)
            e = 4.0
            ring.append(Vector((w / 2 * math.copysign(abs(c) ** (2 / e), c), w / 2 * 0.95 * math.copysign(abs(s) ** (2 / e), s), zz)))
        secs.append(ring)
    P.append(lib.loft('bin_body', secs, blue, cap0=True, cap1=True, smooth_angle=50))
    # dome lid with swing flap
    lid = []
    for zz, w in ((0.74, 0.455), (0.80, 0.45), (0.88, 0.40), (0.93, 0.30), (0.95, 0.16)):
        ring = []
        for k in range(16):
            t = 2 * math.pi * k / 16
            c, s = math.cos(t), math.sin(t)
            ring.append(Vector((w / 2 * math.copysign(abs(c) ** 0.6, c), w / 2 * 0.95 * math.copysign(abs(s) ** 0.6, s), zz)))
        lid.append(ring)
    P.append(lib.loft('bin_lid', lid, blue, cap0=True, cap1=True, smooth_angle=50))
    P.append(lib.box('bin_flap', (0.26, 0.012, 0.13), loc=V(0.215, 0, 0.84), mat=dark, rot=(math.radians(-22), 0, 0)))
    P.append(lib.box('bin_label', (0.16, 0.004, 0.10), loc=V(0.206, 0, 0.45), mat=white, rot=(math.radians(-3.5), 0, 0)))
    for sg in (-1, 1):
        P.append(lib.box('bin_handle', (0.02, 0.10, 0.03), loc=V(0, sg * 0.225, 0.66), mat=blue))
    bk = lib.Baker('trash_bin', tex=512, orm=256, ao_dist=0.2)
    bk.add(*P)
    return bk.finish()


# ------------------------------------------------------------------------------------------------ water cooler
def water_cooler():
    m, nt = lib.new_material('wc_steel')
    nb = lib.NB(nt)
    x, y, z = nb.xyz()
    sv = nb.n('ShaderNodeCombineXYZ')
    nb.set(sv.inputs[0], nb.math('MULTIPLY', x, 3.0))
    nb.set(sv.inputs[1], nb.math('MULTIPLY', y, 3.0))
    nb.set(sv.inputs[2], nb.math('MULTIPLY', z, 260.0))       # vertical brush streaks
    streak = nb.noise(1.0, 3.0, 0.5, vec=sv.outputs[0])
    base = nb.mix(nb.ramp(streak, 0.0, 1.0, 0.35, 0.65), lib.col('#a3a8ac'), lib.col('#cfd3d6'))
    rough = nb.ramp(streak, 0.32, 0.48, 0.3, 0.7)
    g = nb.math('MULTIPLY', nb.ramp(z, 1.0, 0.0, 0.0, 0.3), nb.ramp(nb.noise(6.0, 5.0, 0.7), 0.2, 1.0, 0.3, 0.7))
    base = nb.mix(nb.math('MULTIPLY', g, 0.55), base, lib.col('#6a5d4b'))
    lib._finish_mat(m, nt, nb, base, rough, 0.55)
    proj = Proj(-0.40, 0.40, -0.36, 0.36, 0.0, 1.42)
    f = proj.canvas('F', 900, bg=Mat('#b2b6ba', 0.33, 0.6))
    f.rect(-0.23, 1.10, 0.23, 1.30, Mat('#1f4f9c', 0.35, 0.0), r=0.012)
    f.text(0.0, 1.240, 'DRINKING WATER', 0.030, Mat('#f4f4f0', 0.35, 0.0), font='arialblack')
    f.stext(0.0, 1.155, 'ಕುಡಿಯುವ ನೀರು', 0.052, Mat('#f4f4f0', 0.35, 0.0))
    front = lib.proj_material('wc_front', proj, {'F': f.save('wc_F', noise=0.01)}, sharp=3.0)
    slot = lib.pbr('wc_dark', '#17181a', 0.6, 0.2)
    inner = lib.pbr('wc_inner', '#8d9296', 0.4, 0.5, var=0.06, grime=0.6, grime_z=(0.62, 0.80), grime_col='#6f6a55')
    chrome = lib.pbr('wc_chrome', '#dadcde', 0.12, 1.0, var=0.02)
    black = lib.pbr('wc_black', '#1c1d1f', 0.55, var=0.05)
    copper = lib.pbr('wc_copper', '#9a5a38', 0.4, 0.8, var=0.08)
    P = []
    B = lambda nm, size, loc, mat, bev=0.0, seg=1, rot=(0, 0, 0): P.append(lib.box(nm, size, loc=loc, mat=mat, bev=bev, seg=seg, rot=rot))
    # carcass: two sides, back, lower and upper front; between them the tap bay, 14 cm deep
    for sg in (-1, 1):
        B('wc_side', (0.05, 0.58, 1.27), (sg * 0.305, 0, 0.735), m, 0.008)
        for k in range(11):                                                                  # cooling slots of the machine room
            B('wc_slot', (0.003, 0.34, 0.010), (sg * 0.3305, 0.03, 0.165 + k * 0.028), slot)
    B('wc_low', (0.56, 0.57, 0.50), (0, 0, 0.35), m, 0.004)
    lib.assign_faces(P[-1], front, lambda c, n: n.y < -0.9)
    B('wc_up', (0.56, 0.57, 0.36), (0, 0, 1.19), m, 0.004)
    lib.assign_faces(P[-1], front, lambda c, n: n.y < -0.9)
    B('wc_bay', (0.56, 0.43, 0.42), (0, 0.07, 0.80), inner)
    B('wc_lid', (0.69, 0.61, 0.035), (0, 0, 1.3875), m, 0.010, 2)
    for k in range(12):                                                                      # louvres of the lower front
        B('wc_louvre', (0.44, 0.012, 0.012), (0, -0.287, 0.155 + k * 0.026), slot, rot=(math.radians(28), 0, 0))
    for x in (-0.245, 0.245):
        for z in (0.13, 0.55, 1.04, 1.34):
            P.append(lib.cyl('wc_screw', 0.007, 0.006, loc=(x, -0.287, z), mat=chrome, axis='Y', segs=6))
    # taps: collar on the bay's back, body, spout bent down, push lever
    for k in (-1, 0, 1):
        x = k * 0.165
        P.append(lib.cyl('wc_collar', 0.024, 0.012, loc=(x, -0.150, 0.925), mat=chrome, axis='Y', segs=12))
        P.append(lib.tube('wc_tap', lib.fillet([Vector((x, -0.145, 0.925)), Vector((x, -0.240, 0.925)), Vector((x, -0.240, 0.872))], 0.018, 3), 0.012, 9, chrome))
        P.append(lib.cyl('wc_nose', 0.015, 0.016, loc=(x, -0.240, 0.868), mat=black, segs=10))
        B('wc_lever', (0.026, 0.050, 0.008), (x, -0.262, 0.945), chrome, 0.003, rot=(math.radians(20), 0, 0))
    # drip tray with its grating, water marks come from the bake
    B('wc_tray', (0.56, 0.17, 0.018), (0, -0.215, 0.605), chrome, 0.004)
    for k in range(15):
        B('wc_grate', (0.010, 0.135, 0.008), (-0.245 + k * 0.035, -0.205, 0.618), slot)
    B('wc_lip', (0.56, 0.012, 0.045), (0, -0.300, 0.612), chrome, 0.004)
    # legs with levelling feet
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(lib.cyl('wc_leg', 0.018, 0.09, loc=(sx * 0.285, sy * 0.24, 0.055), mat=chrome, segs=9))
            P.append(lib.cyl('wc_pad', 0.028, 0.012, loc=(sx * 0.285, sy * 0.24, 0.006), mat=black, segs=9))
    # back: screwed panel, condenser behind a pressed grille, inlet with its valve, drain, cable, rating plate
    B('wc_back', (0.56, 0.010, 1.24), (0, 0.288, 0.735), m, 0.003)
    for k in range(17):
        B('wc_vent', (0.42, 0.005, 0.012), (0, 0.2945, 0.20 + k * 0.030), slot)
    for x in (-0.262, 0.262):
        for z in (0.14, 0.74, 1.33):
            P.append(lib.cyl('wc_screw', 0.007, 0.006, loc=(x, 0.294, z), mat=chrome, axis='Y', segs=6))
    P.append(lib.tube('wc_inlet', lib.fillet([Vector((0.20, 0.285, 0.93)), Vector((0.20, 0.325, 0.93)), Vector((0.20, 0.325, 0.40)), Vector((0.27, 0.330, 0.012))], 0.03, 3), 0.008, 7, copper))
    P.append(lib.cyl('wc_valve', 0.016, 0.045, loc=(0.20, 0.325, 0.80), mat=chrome, segs=9))
    B('wc_valve_h', (0.012, 0.045, 0.014), (0.20, 0.350, 0.80), black)
    P.append(lib.tube('wc_drain', lib.fillet([Vector((-0.10, 0.285, 0.58)), Vector((-0.10, 0.320, 0.55)), Vector((-0.12, 0.325, 0.012))], 0.03, 3), 0.012, 7, black))
    P.append(lib.tube('wc_cable', lib.fillet([Vector((0.02, 0.290, 0.72)), Vector((0.03, 0.315, 0.60)), Vector((0.06, 0.325, 0.02)), Vector((0.16, 0.33, 0.008))], 0.04, 3), 0.0055, 5, black))
    B('wc_plate', (0.10, 0.004, 0.065), (-0.16, 0.295, 1.20), lib.pbr('wc_plate', '#c9cccb', 0.4, 0.4, var=0.03))
    bk = lib.Baker('water_cooler', tex=1024, orm=512, ao_dist=0.3)
    bk.add(*P)
    return bk.finish()


# ------------------------------------------------------------------------------------------------ street lamp
def street_lamp():
    paint = lib.pbr('lamp_paint', '#33373c', 0.45, 0.55, var=0.06, scratch=0.4, grime=0.5, grime_z=(0.0, 0.6))
    lens = lib.pbr('lamp_lens', '#e8ecef', 0.1, 0.0, emit='#fff4dc', emit_strength=0.0)
    P = []
    P.append(lib.cyl('lamp_base', 0.13, 0.35, loc=(0, 0, 0.175), mat=paint, segs=12, r2=0.10))
    P.append(lib.cyl('lamp_pole', 0.085, 5.9, loc=(0, 0, 3.2), mat=paint, segs=12, r2=0.055))
    P.append(lib.tube('lamp_arm', lib.fillet([Vector((0, 0.0, 6.0)), Vector((0, 0.0, 6.15)), Vector((0, -1.25, 6.15))], 0.12, 4), 0.045, 10, paint))
    P.append(lib.box('lamp_head', (0.28, 0.62, 0.09), loc=(0, -1.30, 6.12), mat=paint, bev=0.02, seg=2))
    P.append(lib.box('lamp_led', (0.22, 0.52, 0.01), loc=(0, -1.30, 6.07), mat=lens))
    P.append(lib.box('lamp_door', (0.10, 0.02, 0.28), loc=(0, -0.11, 0.65), mat=paint, bev=0.005))
    bk = lib.Baker('street_lamp', tex=256, orm=128, ao_dist=0.3)
    bk.add(*P)
    return bk.finish()


PROPS = {'bench': bench, 'folding_barricade': folding_barricade, 'metro_barrier': metro_barrier, 'trash_bin': trash_bin,
         'water_cooler': water_cooler, 'street_lamp': street_lamp}
