"""Pistol, SMG, rifle, shotgun, revolver, LMG: CC-BY source models (CREDITS.md) cut into moving parts, regraded, given
upgrade parts and re-baked into one atlas each."""
from wlib import *          # noqa: F401,F403
import wlib as W
from attach import *        # noqa: F401,F403


def pistol():
    s = source('5f6ec542', 180, 0.215, grade=lift(1.35, 0.92, 0.9, 1.0, 0.03))
    move(s, (0, -0.041, -0.060))
    g = {k.split('_pistol')[0]: v for k, v in s.items()}
    w = Weapon('pistol')
    w.add('body', g['lower'], g['trigger'])
    w.add('slide', g['slide'], pivot=(0, 0.065, 0.075))
    w.add('magazine', g['mag'], g['bullet'], g['bullet_1'], pivot=(0, 0.006, -0.04))
    # mk2: laser under the dust cover, taped grip
    w.add('mk2', laser(0, 0.1165, 0.0395, 0.92), conform(g['lower'], (0, 0.013, 0.024), (0, -0.006, -0.040), P('tape_blk'), turns=5, t=0.0013, pred=lambda c: c.y < 0.036))
    # mk3: compensator, mini reflex sight on the slide, long magazine
    comp = [side_plate('comp', [(0.1705, 0.056), (0.1900, 0.056), (0.1980, 0.063), (0.1980, 0.0860), (0.1950, 0.0890), (0.1705, 0.0890)], -0.0118, 0.0118, P('blk_steel'), bev=0.0014)]
    for y in (0.1785, 0.1870):
        comp.append(box('port', (0.0155, 0.0042, 0.004), (0, y, 0.0883), P('rubber'), bev=0.0))
    comp.append(ycyl('bore', 0.0062, 0.1972, 0.1986, 0, 0.0745, P('rubber'), 14))
    w.add('mk3', comp)
    w.add('mk3_slide', reflex(-0.004, 0.0895, 0.95), parent='slide', pivot=(0, 0.065, 0.075))
    ax = V((0, -0.32, -1)).normalized()
    c = V((0, -0.016, -0.060))
    ext = [box('xm', (0.0225, 0.036, 0.050), (0, 0, 0), P('blk_steel'), bev=0.0016), box('xb', (0.0265, 0.042, 0.009), (0, 0.001, -0.028), P('tape_red'), bev=0.0016)]
    for o in ext:
        o.data.transform(Matrix.Translation(c + ax * 0.018) @ Matrix.Rotation(-0.30, 4, 'X'))
    w.add('mk3_mag', ext, parent='magazine', pivot=(0, 0.006, -0.04))
    w.empty('muzzle', (0, 0.176, 0.0755))
    w.empty('lefthand', (-0.016, 0.018, -0.012))
    w.empty('eject', (0.012, 0.078, 0.082))
    return w


def smg():
    s = source('d334c362', 90, 0.76, grade=lift(1.12, 0.95, 1.05))
    ob = list(s.values())[0]
    move(s, (0.009, -0.245, -0.212))
    mag = loose_split(ob, lambda x, y, z: z[0] < -0.15 and y[0] > 0.2 and z[1] < 0.1, 'mag')
    bolt = loose_split(ob, lambda x, y, z: x[0] > 0.0 and x[1] > 0.04 and y[0] > 0.18 and y[1] < 0.23 and z[0] > 0.07, 'bolt')
    w = Weapon('smg')
    w.add('body', ob)
    w.add('magazine', mag, pivot=(0, 0.272, 0.02))
    w.add('bolt', bolt, pivot=(0.02, 0.208, 0.095))
    # mk2: second magazine taped to the first (upside down, "jungle style"), rag-and-tape front grip
    m2 = dup(mag, 'mag2')
    cut_top(m2, -0.004, P('blk_steel'))                    # the hidden top of the source magazine is untextured
    m2.data.transform(Matrix.Translation((0, 0.0445, -0.036)))
    rd = yturn('rd', [(0.0, 0.0), (0.0047, 0.0), (0.0047, 0.019), (0.0044, 0.020), (0.0044, 0.024), (0.0030, 0.029), (0.0, 0.031)], 0, 0, P('brass'), 10)
    rd.data.transform(Matrix.Translation((0, 0.300, -0.036)))
    w.add('mk2_mag', m2, rd, band(0.2945, -0.105, 0.030, 0.092, 0.040, P('tape_blk'), turns=4, tilt=PI / 2), parent='magazine', pivot=(0, 0.272, 0.02))
    w.add('mk2', band(0.385, 0.096, 0.047, 0.047, 0.060, P('cloth'), turns=5, r=0.48, t=0.002), conform(ob, (0, -0.075, -0.02), (0, 0.030, 0.026), P('tape_blk'), turns=6, t=0.0014, pred=lambda c: c.z < 0.062))
    # mk3: steel tumbler from the canteen as a sound suppressor, red dot on a bent bracket
    st = W.surf('tumbler', '#b9bcbe', 0.27, 1.0, wear=0.3, wear_col='#e4e5e6', scratch=0.7, dirt=0.45, dirt_col='#3a2b1c', blotch=('#5b4634', 0.35, 30.0))
    tum = yturn('tum', [(0.012, 0.468), (0.026, 0.468), (0.0285, 0.472), (0.0285, 0.486), (0.0272, 0.488), (0.0272, 0.560), (0.0285, 0.562), (0.0285, 0.566), (0.0272, 0.568), (0.0262, 0.612), (0.0275, 0.6135),
                        (0.0275, 0.6165), (0.0235, 0.6165), (0.0225, 0.606), (0.0, 0.606)], 0, 0.0955, st, 26)
    hole = yturn('th', [(0.0075, 0.6064), (0.0, 0.6064)], 0, 0.0955, P('rubber'), 14)
    clamp = [yturn('hc', [(0.0275, y), (0.0298, y), (0.0298, y + 0.008), (0.0275, y + 0.008)], 0, 0.0955, P('steel'), 24) for y in (0.474,)]
    clamp += [box('hcs', (0.010, 0.010, 0.009), (0.0, 0.478, 0.0955 + 0.033), P('steel'), bev=0.001), cyl('hcb', 0.003, 0.018, (0, 0.478, 0.0955 + 0.034), P('brass'), axis='X', segs=8)]
    br = side_plate('brk', [(0.05, 0.1205), (0.155, 0.1205), (0.155, 0.1245), (0.05, 0.1245)], -0.011, 0.011, P('steel'), bev=0.0006)
    w.add('mk3', tum, hole, clamp, br, red_dot(0.105, 0.1245, scale=1.05, riser=0.004), screw(0.0, 0.062, 0.125, 0.004, P('blk_steel'), 'Z'), screw(0.0, 0.146, 0.125, 0.004, P('blk_steel'), 'Z'))
    w.empty('muzzle', (0, 0.518, 0.0955))
    w.empty('lefthand', (-0.014, 0.190, 0.020))
    w.empty('eject', (0.022, 0.265, 0.105))
    return w


def cut_top(ob, z, cap_mat):
    """Remove everything above z and close the hole."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1), clear_outer=True)
    bm.to_mesh(ob.data)
    bm.free()
    xs = [v.co.x for v in ob.data.vertices if v.co.z > z - 1e-4]
    ys = [v.co.y for v in ob.data.vertices if v.co.z > z - 1e-4]
    cap = box('cap', (max(xs) - min(xs), max(ys) - min(ys), 0.002), ((max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2, z - 0.0012), cap_mat, bev=0.0005)
    ob.data.update()
    return join([ob, cap], ob.name)


def shotgun():
    def grade(nb, base, rough, metal):
        b, r, m = lift(1.18, 0.9, 1.08, 0.85, 0.14)(nb, base, rough, metal)
        x, y, z = nb.xyz()                    # maker's mark on the receiver: painted over
        a = nb.math('MULTIPLY', nb.math('GREATER_THAN', y, 0.505 - 0.300), nb.math('LESS_THAN', y, 0.545 - 0.300))
        a = nb.math('MULTIPLY', a, nb.math('MULTIPLY', nb.math('GREATER_THAN', z, 0.120 - 0.115), nb.math('LESS_THAN', z, 0.139 - 0.115)))
        a = nb.math('MULTIPLY', a, nb.math('LESS_THAN', x, -0.012))
        return nb.mix(a, b, col('#3f4043')), r, m
    s = source('567b79c2', 180, 1.08, keep=lambda o: 'Object001' not in o.name, grade=grade)
    move(s, (0, -0.300, -0.115))
    main = next(v for k, v in s.items() if '123_' in k)
    pump = next(v for k, v in s.items() if '129_' in k)
    lift_ = next(v for k, v in s.items() if '122_' in k)
    trig = next(v for k, v in s.items() if '133_' in k)
    reduce(main, 7600)
    reduce(pump, 2300)
    reduce(lift_, 260)
    w = Weapon('shotgun')
    w.add('body', main, lift_, trig)
    w.add('slide', pump, pivot=(0, 0.42, 0.012))
    # mk2: shell carrier on the receiver, taped wrist
    car = [box('sc_p', (0.0035, 0.108, 0.030), (0.0185, 0.150, 0.020), P('poly_blk'), bev=0.0012)]
    for i in range(5):
        y = 0.107 + i * 0.0215
        car.append(shotshell(0.0305, y, -0.012))
        car.append(ybox('sc_l', 0.0415, y - 0.0102, y + 0.0102, 0.010, 0.028, P('poly_blk'), bev=0.002, x0=0.019))
    w.add('mk2', car, conform(main, (0, -0.185, -0.045), (0, -0.105, -0.030), P('cloth'), turns=5, t=0.002, tilt=0.16))
    # mk3: heat shield, breacher brake, torch
    sh = []
    zc = 0.043
    r0, r1 = 0.0165, 0.0185
    arc = [math.radians(a) for a in np.linspace(-35, 215, 13)]
    prof = [(r1 * math.cos(a), r1 * math.sin(a)) for a in arc] + [(r0 * math.cos(a), r0 * math.sin(a)) for a in reversed(arc)]
    sh.append(loft('hs', [[(a, y, zc + b) for a, b in prof] for y in (0.290, 0.292, 0.608, 0.610)], P('blk_steel'), cap0=True, cap1=True, smooth_angle=40))
    for k in range(9):
        for sx in (-1, 0, 1):
            a = math.radians(90 - sx * 48)
            o = box('slot', (0.0062, 0.020, 0.0012), (0, 0, 0), P('rubber'), bev=0.0)
            o.data.transform(Matrix.Translation((math.cos(a) * r1, 0.320 + k * 0.032, zc + math.sin(a) * r1)) @ Matrix.Rotation(a - PI / 2, 4, 'Y').inverted())
            sh.append(o)
    br = yturn('brk', [(0.0118, 0.772), (0.0165, 0.772), (0.0165, 0.800), (0.0150, 0.802), (0.0150, 0.812), (0.0165, 0.814), (0.0165, 0.826), (0.0120, 0.826), (0.0110, 0.80), (0.0, 0.80)], 0, 0.040, P('steel'), 18)
    sh.append(br)
    for k in range(8):
        a = 2 * PI * k / 8
        sh.append(box('tooth', (0.0045, 0.010, 0.0045), (0.0142 * math.cos(a), 0.829, 0.040 + 0.0142 * math.sin(a)), P('steel'), bev=0.0008))
    sh += torch(-0.030, 0.545, 0.012, 0.120, 0.0115)
    sh += [ziptie(y, -0.030, 0.012, 0.024, 0.024, P('blk_steel'), t=0.002, width=0.008, head=False) for y in (0.570, 0.605)]
    sh += [box('tm', (0.016, 0.044, 0.010), (-0.016, 0.587, 0.011), P('blk_steel'), bev=0.001)]
    w.add('mk3', sh)
    w.empty('muzzle', (0, 0.785, 0.042))
    w.empty('lefthand', (-0.016, 0.420, -0.004))
    w.empty('eject', (0.020, 0.190, 0.040))
    return w


def revolver():
    s = source('360c6276', -90, 0.255, grade=lift(1.45, 0.86, 1.05, 1.0, 0.02))
    ob = list(s.values())[0]
    bl = loose_split(ob, lambda x, y, z: z[0] > 0.2, 'round')
    bpy.data.objects.remove(bl, do_unlink=True)
    move(s, (0, -0.037, -0.066))
    cz, cy = 0.059, 0.0895
    drum = loose_split(ob, lambda x, y, z: x[0] < -0.017 and y[0] > 0.06 and y[1] < 0.115 and z[0] > 0.03, 'drum')
    w = Weapon('revolver')
    w.add('body', ob)
    w.add('cylinder', drum, pivot=(0, cy, cz))
    w.add('mk2', scope(0.045, 0.0905, 0.165, 0.0105, 0.0165, riser=0.009))
    # mk3: slab-sided barrel weight with ports, extended grip tape, red-hot glow lines
    bw = [side_plate('bw', [(0.128, 0.044), (0.232, 0.044), (0.238, 0.050), (0.238, 0.084), (0.232, 0.089), (0.139, 0.089), (0.128, 0.078)], -0.0125, 0.0125, P('steel'), bev=0.002, seg=2)]
    for i in range(4):
        bw.append(box('bp', (0.0262, 0.0042, 0.022), (0, 0.176 + i * 0.012, 0.069), P('rubber'), bev=0.0))
    bw.append(ycyl('bwb', 0.0066, 0.2372, 0.2388, 0, 0.0722, P('rubber'), 14))
    bw += [box('bl', (0.0258, 0.030, 0.0022), (0, 0.150, 0.069), glow('hot', '#ff6a18', 5.0))]
    bw += [conform(ob, (0, 0.004, -0.004), (0, -0.012, -0.050), P('tape_red'), turns=5, t=0.0014, pred=lambda c: c.y < 0.034)]
    w.add('mk3', bw)
    w.empty('muzzle', (0, 0.222, 0.0722))
    w.empty('lefthand', (-0.018, 0.020, -0.016))
    w.empty('eject', (0.020, 0.075, 0.055))
    return w


def rifle():
    """The source is a wooden-stocked battle rifle: refinished with orange-brown polymer furniture, ribbed handguard,
    a curved 20-round magazine and a side carrying handle, which is how the service INSAS reads."""
    GY, GZ = 0.300, 0.092

    def grade(nb, base, rough, metal):
        hsv = nb.n('ShaderNodeSeparateColor')
        hsv.mode = 'HSV'
        nb.set(hsv.inputs[0], base)
        x, y, z = nb.xyz()
        # furniture = the warm, saturated texels of stock, grip and handguard
        warm = nb.math('MULTIPLY', nb.ramp(hsv.outputs[1], 0.0, 1.0, 0.36, 0.50), nb.ramp(hsv.outputs[2], 0.0, 1.0, 0.05, 0.10))
        zone = nb.math('MAXIMUM', nb.math('MAXIMUM', nb.math('LESS_THAN', y, 0.250 - GY), nb.math('MULTIPLY', nb.math('GREATER_THAN', y, 0.523 - GY), nb.math('LESS_THAN', y, 0.742 - GY))),
                       nb.math('LESS_THAN', z, 0.137 - GZ))
        wood = nb.math('MULTIPLY', warm, zone)
        lum = nb.math('DIVIDE', hsv.outputs[2], 0.30, clamp=False)
        lum = nb.mixf(0.22, 1.0, lum)                    # keep a part of the source's shading, lose the grain
        poly = nb.mix(1.0, col('#74371a'), nb.math('MULTIPLY', lum, 1.0), 'MULTIPLY')
        mott = nb.ramp(nb.noise(26.0, 5.0, 0.6), 0.86, 1.12, 0.3, 0.7)
        poly = nb.mix(1.0, poly, mott, 'MULTIPLY')
        hs = nb.n('ShaderNodeHueSaturation')
        hs.inputs['Value'].default_value = 1.05
        hs.inputs['Saturation'].default_value = 0.7
        nb.set(hs.inputs['Color'], base)
        b = nb.mix(wood, hs.outputs[0], poly)
        for n in nb.nt.nodes:                            # and the grain in its normal map
            if n.type == 'NORMAL_MAP':
                nb.set(n.inputs['Strength'], nb.mixf(wood, 1.0, 0.18))
        r = nb.mixf(wood, rough, nb.ramp(nb.noise(60.0, 4.0), 0.40, 0.56, 0.3, 0.7))
        return b, r, nb.mixf(wood, metal, 0.0)
    s = source('1fb24074', 0, 1.03, grade=grade)
    ob = list(s.values())[0]
    move(s, (-0.0025, -GY, -GZ))
    old = loose_split(ob, lambda x, y, z: y[0] > 0.10 and y[1] < 0.185 and z[0] < -0.08, 'oldmag')
    if old:
        bpy.data.objects.remove(old, do_unlink=True)
    bolt = loose_split(ob, lambda x, y, z: x[0] < -0.03 and y[0] > 0.17 and y[1] < 0.195, 'bolt')
    reduce(ob, 6400)
    w = Weapon('rifle')
    # ribs on the handguard + rubber butt plate + carrying handle + flash hider sleeve
    pol = W.surf('ins_poly', '#74371a', 0.46, 0.0, wear=0.35, wear_col='#c98a55', wear_rough=0.6, wear_metal=0.0, dirt=0.55, dirt_col='#2b1509', var=0.2, var_scale=26.0, bump=0.3)
    ribs = []
    for k in range(9):
        y = 0.245 + k * 0.0215
        ribs.append(loft('rib', [[(a, yy, b) for a, b in rrect(0.0475 * q, 0.0375 * q, 0.012, 3, 0, 0.0845)] for yy, q in ((y - 0.0042, 0.97), (y - 0.0030, 1.0), (y + 0.0030, 1.0), (y + 0.0042, 0.97))],
                         pol, smooth_angle=40))
    hx = -0.0275
    hnd = tube('hnd', fillet([(hx + 0.004, 0.196, 0.103), (hx - 0.004, 0.196, 0.128), (hx - 0.004, 0.205, 0.137), (hx - 0.004, 0.300, 0.137), (hx - 0.004, 0.309, 0.128), (hx + 0.004, 0.309, 0.103)], 0.01, 3), 0.0030, 7, P('blk_steel'))
    hg = ycyl('hg', 0.0082, 0.217, 0.288, hx - 0.004, 0.137, P('poly_blk'), 12)
    fh = yturn('fh', [(0.0095, 0.640), (0.0118, 0.642), (0.0118, 0.668), (0.0108, 0.670), (0.0108, 0.676), (0.0118, 0.678), (0.0118, 0.727), (0.0104, 0.730), (0.0070, 0.730), (0.0064, 0.716), (0.0, 0.716)], 0, 0.0855, P('blk_steel'), 16)
    fs = [box('fs', (0.0022, 0.030, 0.0065), (0.0118 * math.cos(a), 0.702, 0.0855 + 0.0118 * math.sin(a)), P('rubber'), bev=0.0) for a in (PI / 2, 0, PI, -PI / 2)]
    br = ycyl('br', 0.0083, 0.485, 0.645, 0, 0.0855, P('blk_steel'), 14, cap=False)
    w.add('body', ob, ribs, hnd, hg, fh, fs, br)
    w.add('bolt', bolt, pivot=(-0.03, 0.185, 0.085))
    w.add('magazine', _ins_mag(0.0, 0.118), pivot=(0, 0.150, 0.03))
    # mk2: red dot, cloth on the stock, laser on the handguard
    rail = [ybox('rail', 0.0105, 0.055, 0.165, 0.1185, 0.1235, P('alu_blk'), bev=0.0008)]
    rail += [ybox('rt', 0.0105, 0.058 + k * 0.0098, 0.0632 + k * 0.0098, 0.1235, 0.1262, P('alu_blk'), bev=0.0004) for k in range(11)]
    w.add('mk2', rail, red_dot(0.105, 0.1262, scale=1.15, riser=0.005), conform(ob, (0, -0.265, 0.02), (0, -0.165, 0.045), P('cloth'), turns=6, t=0.0022, tilt=0.14))
    # mk3: suppressor, laser box, longer taped magazine
    w.add('mk3', suppressor(0.625, 0.790, 0.0855, 0.0185), laser(0.034, 0.330, 0.085, 1.1), box('lm', (0.012, 0.03, 0.012), (0.024, 0.330, 0.085), P('blk_steel'), bev=0.001))
    m2 = _ins_mag(0.118, 0.205, name='xm')
    w.add('mk3_mag', m2, _mag_band(0.096, 0.128), parent='magazine', pivot=(0, 0.150, 0.03))
    w.empty('muzzle', (0, 0.735, 0.0855))
    w.empty('lefthand', (-0.014, 0.325, 0.064))
    w.empty('eject', (0.022, 0.150, 0.100))
    return w


def _mag_c(t):
    """Centre line of the curved magazine: distance t below the well -> (y, z, tangent angle)."""
    R = 0.46
    a0 = -0.06
    a = a0 - t / R
    y = 0.147 + R * (math.cos(a) - math.cos(a0)) * -1.0 * -1.0 + 0.0
    z = 0.030 + R * (math.sin(a) - math.sin(a0))
    y = 0.147 + R * (math.cos(a0) - math.cos(a))
    return y, z, a


def _ins_mag(t0, t1, name='mag'):
    pm = W.surf('mag_poly', '#3a1d10', 0.36, 0.0, wear=0.4, wear_col='#8f5a34', wear_rough=0.5, wear_metal=0.0, scratch=0.3, var=0.15, dirt=0.4)
    secs = []
    n = 12
    for i in range(n + 1):
        t = t0 + (t1 - t0) * i / n - (0.02 if (t0 == 0 and i == 0) else 0)
        y, z, a = _mag_c(t)
        q = 1.0
        ring_ = []
        for (px, pd) in rrect(0.0245 * q, 0.0615 * q, 0.006, 3):
            ring_.append((px, y + pd * math.cos(a), z + pd * math.sin(a)))
        secs.append(ring_)
    p = [loft(name, secs, pm, cap0=True, cap1=True, smooth_angle=40)]
    for d in (-0.017, 0.0, 0.017):           # pressed ribs
        for sx in (-1, 1):
            rs = []
            for i in range(n + 1):
                t = max(t0 + 0.012, t0 + (t1 - t0) * i / n * 0.97)
                y, z, a = _mag_c(t)
                rs.append([(sx * (0.01225 + e), y + (d + f) * math.cos(a), z + (d + f) * math.sin(a)) for e, f in ((-0.001, -0.0028), (0.0012, -0.0018), (0.0012, 0.0018), (-0.001, 0.0028))])
            p.append(loft('mrib', rs, pm, cap0=True, cap1=True, smooth_angle=40))
    y, z, a = _mag_c(t1 + 0.003)
    fp = box('mfoot', (0.029, 0.068, 0.008), (0, 0, 0), P('blk_steel'), bev=0.0012)
    fp.data.transform(Matrix.Translation((0, y, z)) @ Matrix.Rotation(a, 4, 'X'))
    return p + [fp]


def _mag_band(t0, t1):
    y, z, a = _mag_c((t0 + t1) / 2)
    return band(y, z, 0.031, 0.071, t1 - t0, P('tape_yel'), turns=4, tilt=PI / 2 + a, t=0.0014, r=0.2)


def lmg():
    s = source('8c24d737', 180, 1.04, grade=lift(1.35, 0.92, 1.0, 0.75, 0.24))
    move(s, (-0.0015, -0.335, -0.077))
    g = {k.split('_minimi')[0]: v for k, v in s.items()}
    base = g['base']
    reduce(base, 6200)
    reduce(g['cover'], 1100) if 'cover' in g else None
    body, mag = [], []
    for k, o in g.items():
        if k.startswith('bullet'):
            reduce(o, 90 if k.startswith('bulletholder') else 120)
            mag.append(o)
        elif k == 'mag':
            mag.append(o)
        elif k == 'bolt':
            pass
        else:
            if tri_count(o) > 700 and o is not base:
                reduce(o, 700)
            body.append(o)
    w = Weapon('lmg')
    w.add('body', body)
    w.add('bolt', g['bolt'], pivot=(0.02, 0.1, 0.09))
    w.add('magazine', mag, pivot=(0, 0.148, 0.02))
    # mk2: red dot, rag on the handle, painted box
    w.add('mk2', red_dot(0.045, 0.1335, scale=1.25, riser=0.004),
          conform(base, (0, -0.215, 0.09), (0, -0.115, 0.09), P('cloth'), turns=7, t=0.0024, tilt=0.12, pred=lambda c: c.z > 0.085))
    # mk3: perforated barrel shroud and muzzle brake, second belt box
    sh = [yturn('sh', [(0.0115, 0.505), (0.0178, 0.505), (0.0190, 0.508), (0.0190, 0.640), (0.0178, 0.643), (0.0115, 0.643)], 0, 0.0955, P('blk_steel'), 20)]
    for i in range(6):
        for k in range(6):
            a = 2 * PI * (k + 0.5 * (i % 2)) / 6
            o = cyl('hole', 0.0046, 0.0012, (0, 0, 0), P('rubber'), segs=10)
            o.data.transform(Matrix.Translation((0.0189 * math.cos(a), 0.522 + i * 0.021, 0.0955 + 0.0189 * math.sin(a))) @ Matrix.Rotation(a - PI / 2, 4, 'Y').inverted())
            sh.append(o)
    sh.append(yturn('mb', [(0.0098, 0.672), (0.0175, 0.674), (0.0175, 0.690), (0.0118, 0.692), (0.0118, 0.700), (0.0175, 0.702), (0.0175, 0.716), (0.0118, 0.718), (0.0118, 0.724), (0.0160, 0.726), (0.0150, 0.738), (0.0080, 0.738), (0.0, 0.725)], 0, 0.0955, P('steel'), 18))
    w.add('mk3', sh)
    b2 = [box('bx', (0.060, 0.098, 0.105), (0.058, 0.148, -0.030), P('poly_od'), bev=0.005, seg=2), box('bxl', (0.064, 0.102, 0.012), (0.058, 0.148, 0.020), P('poly_od'), bev=0.002),
          box('bxs', (0.004, 0.030, 0.050), (0.089, 0.148, -0.020), P('tape_yel'), bev=0.0006), band(0.148, -0.035, 0.124, 0.104, 0.022, P('tape_blk'), turns=3, tilt=PI / 2, t=0.0015, x=0.029, r=0.12)]
    w.add('mk3_mag', b2, parent='magazine', pivot=(0, 0.148, 0.02))
    w.empty('muzzle', (0, 0.708, 0.0955))
    w.empty('lefthand', (-0.014, 0.285, 0.014))
    w.empty('eject', (0.034, 0.140, 0.050))
    return w


WEAPONS = {'pistol': pistol, 'smg': smg, 'rifle': rifle, 'shotgun': shotgun, 'revolver': revolver, 'lmg': lmg}
