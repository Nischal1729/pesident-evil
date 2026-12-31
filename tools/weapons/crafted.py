"""Built from scratch: the cricket bat, the robotics club's crossbow, the final-year arc gun."""
from wlib import *          # noqa: F401,F403
import wlib as W
from attach import *        # noqa: F401,F403

LAB = os.path.join(W.WORK, 'labels')


# ================================================================================================ cricket bat
def _bat_section(y):
    """Half-width h (along Z), face crown, edge thickness and spine height (towards +X) at station y -> 24 points."""
    y0, y1 = 0.085, 0.640
    t = (y - y0) / (y1 - y0)
    sh = 1 - math.exp(-max(0, t) / 0.045)
    hw = 0.0185 + (0.0535 - 0.0185) * min(1.0, sh * 1.02)
    if t > 0.955:
        hw *= math.sqrt(max(0.0, 1 - ((t - 0.955) / 0.052) ** 2)) * 0.32 + 0.68
    edge = 0.018 + 0.017 * math.sin(PI * min(1, max(0, t * 0.95 + 0.05))) ** 0.8
    spine = 0.022 + 0.026 * math.exp(-((t - 0.60) / 0.30) ** 2)
    if t > 0.90:
        k = (t - 0.90) / 0.10
        edge *= 1 - 0.35 * k
        spine *= 1 - 0.45 * k
    crown = 0.0035
    f = -0.020                                             # hitting face
    pts = []
    n = 8
    for i in range(n + 1):                                  # face, from -Z to +Z
        z = -1 + 2 * i / n
        pts.append((f - crown * (1 - z * z) + (0.0025 if abs(z) == 1 else 0), z * hw * (0.985 if abs(z) == 1 else 1)))
    xe = f + edge
    pts.append((f + edge * 0.35, hw))
    pts.append((xe - 0.002, hw))
    m = 8
    for i in range(1, m):                                   # back: concave flanks up to the spine
        z = 1 - 2 * i / m
        prof = (1 - abs(z)) ** 1.35
        pts.append((xe + spine * prof, z * hw))
    pts.append((xe - 0.002, -hw))
    pts.append((f + edge * 0.35, -hw))
    return [(x, y, z) for x, z in pts]


def bat():
    def willow(nb, cur):
        x, y, z = nb.xyz()
        wob = nb.math('MULTIPLY', nb.math('SUBTRACT', nb.noise(5.0, 3.0), 0.5), 0.016)
        g = nb.math('ADD', z, wob)
        w = nb.math('SINE', nb.math('MULTIPLY', g, 2 * PI / 0.0118))
        w = nb.ramp(w, 0.0, 1.0, 0.35, 1.0)
        cur = nb.mix(nb.math('MULTIPLY', w, 0.62), cur, col('#9c6b3a'))
        # handle splice: a darker cane wedge let into the blade
        wedge = nb.math('SUBTRACT', nb.math('MULTIPLY', nb.math('SUBTRACT', 0.250, y), 0.115), nb.math('ABSOLUTE', z))
        wm = nb.ramp(wedge, 0.0, 1.0, -0.0002, 0.0004)
        cur = nb.mix(nb.math('MULTIPLY', wm, 0.55), cur, col('#8a5a2c'))
        ln = nb.ramp(nb.math('ABSOLUTE', wedge), 1.0, 0.0, 0.0003, 0.0011)
        cur = nb.mix(nb.math('MULTIPLY', ln, 0.8), cur, col('#3a2413'))
        face = nb.math('LESS_THAN', x, -0.012)
        # ball marks: cherry smudges around the middle
        v = nb.n('ShaderNodeTexVoronoi')
        v.inputs['Scale'].default_value = 21.0
        nb.set(v.inputs['Vector'], nb.objco())
        mk = nb.ramp(v.outputs['Distance'], 1.0, 0.0, 0.16, 0.36)
        mk = nb.math('MULTIPLY', mk, nb.ramp(nb.noise(33.0, 5.0, 0.7), 0.0, 1.0, 0.48, 0.62))
        mk = nb.math('MULTIPLY', mk, nb.math('MULTIPLY', face, nb.math('GREATER_THAN', y, 0.30)))
        cur = nb.mix(nb.math('MULTIPLY', mk, 0.75), cur, col('#7a231b'))
        # blood: soaked into the toe and the lower edge, thinning out towards the middle
        e = nb.math('ADD', nb.math('MULTIPLY', nb.math('SUBTRACT', y, 0.42), 3.1), nb.math('MULTIPLY', nb.math('ABSOLUTE', z), 5.0))
        bl = nb.math('ADD', e, nb.math('MULTIPLY', nb.math('SUBTRACT', nb.noise(19.0, 7.0, 0.68, dist=0.5), 0.5), 2.6))
        bm = nb.ramp(bl, 0.0, 1.0, 0.62, 0.70)
        cur = nb.mix(nb.math('MULTIPLY', bm, 0.93), cur, nb.mix(nb.ramp(nb.noise(60.0, 4.0), 0.0, 1.0, 0.4, 0.6), col('#2b0504'), col('#4d0b08')))
        return cur

    def with_stickers(nb, cur):
        cur = willow(nb, cur)
        x, y, z = nb.xyz()
        for img, y0, h, zc, ln, side in (('bat_face', 0.262, 0.052, 0.0, 0.180, 'f'), ('bat_pen', 0.300, 0.036, 0.024, 0.126, 'b')):
            im = bpy.data.images.load(os.path.join(LAB, img + '.png'), check_existing=True)
            u = nb.math('DIVIDE', nb.math('SUBTRACT', y, y0), ln)
            s = -1 if side == 'f' else 1
            vv = nb.math('ADD', nb.math('DIVIDE', nb.math('SUBTRACT', z, zc), h), 0.5)
            if side == 'f':                                  # face is seen from -X: +Y runs to the left
                u = nb.math('SUBTRACT', 1.0, u)
            cb = nb.n('ShaderNodeCombineXYZ')
            nb.set(cb.inputs[0], u)
            nb.set(cb.inputs[1], vv)
            t = nb.image(im, cb.outputs[0], extension='CLIP')
            m = nb.math('LESS_THAN', x, -0.012) if s < 0 else nb.math('GREATER_THAN', x, 0.004)
            a = nb.math('MULTIPLY', t.outputs['Alpha'], m)
            if side == 'f':
                a = nb.math('MULTIPLY', a, nb.ramp(nb.noise(45.0, 6.0, 0.7), 0.0, 1.0, 0.40, 0.47))
            cur = nb.mix(a, cur, t.outputs['Color'])
        return cur
    wood = W.surf('willow', '#c9a06a', 0.55, 0.0, base_fn=with_stickers, wear=0.25, wear_col='#e3c793', wear_metal=0.0, wear_rough=0.7, dirt=0.45, dirt_col='#3b2a18', bump=0.25, bump_scale=300.0,
                  var=0.22, var_scale=14.0, scratch=0.35)
    ys = [0.085, 0.092, 0.100, 0.110, 0.122, 0.136, 0.155, 0.19, 0.24, 0.29, 0.34, 0.39, 0.44, 0.49, 0.53, 0.565, 0.595, 0.612, 0.624, 0.632, 0.637, 0.640]
    blade = loft('blade', [_bat_section(y) for y in ys], wood, cap0=True, cap1=True, smooth_angle=42)
    grip = W.surf('grip_rub', '#26314c', 0.82, 0.0, knurl=(0.0046, 1), bump=0.2, dirt=0.75, dirt_col='#0d0d10', wear=0.25, wear_col='#5a6a8c', wear_metal=0.0, wear_rough=0.85)
    secs = []
    for y, rx, rz in ((-0.2370, 0.0110, 0.0115), (-0.2362, 0.0165, 0.0170), (-0.2330, 0.0182, 0.0188), (-0.2250, 0.0176, 0.0182), (-0.20, 0.0160, 0.0168), (-0.10, 0.0158, 0.0168), (0.0, 0.0160, 0.0172), (0.05, 0.0166, 0.0178), (0.088, 0.0178, 0.0186)):
        secs.append([(rx * math.cos(a), y, rz * math.sin(a)) for a in [2 * PI * k / 16 for k in range(16)]])
    hd = loft('handle', secs, grip, cap0=True, smooth_angle=50)
    w = Weapon('cricket_bat')
    w.add('body', blade, hd)
    w.add('body', band(0.074, 0.0, 0.0355, 0.0375, 0.030, P('cloth'), turns=5, r=0.48, t=0.0016), band(-0.212, 0.0, 0.0335, 0.0355, 0.030, P('tape_red'), turns=4, r=0.48, t=0.0014))
    w.add('body', conform(blade, (0, 0.505, 0), (0, 0.560, 0), W.surf('fibre', '#cfc6ad', 0.7, 0.0, weave=0.0022, bump=0.4, dirt=0.6, dirt_col='#4a2c1a', blotch=('#4d0b08', 0.9, 30.0)), turns=3, t=0.0011, tilt=0.12))
    # mk2: nails through the outer half
    rnd = np.random.RandomState(7)
    nails = []
    rust = W.surf('rust', '#6d4a34', 0.7, 0.75, blotch=('#7a3b1c', 0.8, 90.0), wear=0.5, wear_col='#b5b0a6', uv_weight=0.8, dirt=0.3)
    for i in range(20):
        y = 0.365 + 0.255 * (i + 0.5) / 20 + rnd.uniform(-0.008, 0.008)
        z = (-1) ** i * rnd.uniform(0.012, 0.045)
        a, b = rnd.uniform(-0.25, 0.25), rnd.uniform(-0.25, 0.25)
        ln = 0.092
        n = lathe('nail', [(0.0, -0.034), (0.0017, -0.024), (0.0019, 0.055), (0.0052, 0.056), (0.0052, 0.0578), (0.0, 0.0582)], 7, rust, smooth_angle=30)
        n.data.transform(Matrix.Translation((0.0, y, z)) @ Euler((a, b, 0)).to_matrix().to_4x4() @ Matrix.Rotation(PI / 2, 4, 'Y'))
        nails.append(n)
    for i in range(5):                                      # and out of the lower edge
        y = 0.42 + i * 0.043
        n = lathe('nail', [(0.0, -0.026), (0.0017, -0.018), (0.0019, 0.01), (0.0, 0.0105)], 7, rust, smooth_angle=30)
        n.data.transform(Matrix.Translation((-0.004, y, -0.062)) @ Euler((rnd.uniform(-0.2, 0.2), rnd.uniform(-0.3, 0.3), 0)).to_matrix().to_4x4())
        nails.append(n)
    w.add('mk2', nails)
    # mk3: barbed wire and a bolted steel toe
    wire = W.surf('wire', '#8d8f8e', 0.45, 1.0, blotch=('#6e3a1e', 0.7, 60.0), dirt=0.2, uv_weight=0.7)
    pts = []
    per = 22
    turns = 6.5
    for k in range(int(turns * per) + 1):
        a = 2 * PI * k / per
        y = 0.300 + 0.225 * k / (turns * per)
        sec = _bat_section(y)
        # farthest section point in this direction, pushed out a little
        dx, dz = math.cos(a), math.sin(a)
        cx = 0.0
        s = max((p[0] - cx) * dx + p[2] * dz for p in sec)
        # ray to the hull: support function along the direction, limited by the box of the section
        r = min(s / max(1e-3, 1.0), 0.0565 / max(abs(dz), 1e-3), (0.050 if dx > 0 else 0.0245) / max(abs(dx), 1e-3)) + 0.0022
        pts.append((cx + dx * r, y, dz * r))
    ww = [tube('wire', pts, 0.00125, 5, wire, smooth_angle=80)]
    for k in range(4, len(pts) - 4, 6):
        p, q = V(pts[k]), V(pts[k + 1])
        d = (q - p).normalized()
        o = V((p.x, 0, p.z)).normalized()
        for s in (-1, 1):
            e = (o * 0.9 + d.cross(o) * s * 0.8 + d * 0.3 * s).normalized() * 0.0105
            ww.append(tube('barb', [p - e * 0.35, p + e], 0.0009, 4, wire, smooth_angle=80, r_end=0.0002))
    toe = conform(blade, (0, 0.592, 0), (0, 0.650, 0), P('steel'), turns=1, t=0.0018, tilt=0.0)
    bl = [cyl('tb', 0.0052, 0.003, (-0.0262, 0.603, z), P('brass'), axis='X', segs=8) for z in (-0.034, 0.0, 0.034)]
    w.add('mk3', ww, toe, bl)
    w.empty('muzzle', (0, 0.600, 0))
    w.empty('tip', (0, 0.640, 0))
    w.empty('lefthand', (0, -0.120, 0))
    w.empty('eject', (0, 0.0, 0))
    return w


# ================================================================================================ crossbow
def extrusion(y0, y1, x, z, s=0.02, mat=None, caps=True):
    """Aluminium T-slot profile, true section."""
    h = s / 2
    o, d, i = 0.0031, 0.0050, 0.0052                       # slot half width, depth, inner half width
    q = [(h, o), (h - 0.0018, o), (h - 0.0018, i), (h - d, o * 0.8)]
    pts = []
    base = [(h, h - 0.0008), (h - 0.0008, h)]
    for k in range(4):
        a = k * PI / 2
        c, sn = math.cos(a), math.sin(a)
        seq = [(h, -h + 0.0008), (h, -o), (h - 0.0018, -o), (h - 0.0018, -i), (h - d, -o * 0.8), (h - d, o * 0.8), (h - 0.0018, i), (h - 0.0018, o), (h, o), (h, h - 0.0008)]
        pts += [(px * c - pz * sn, px * sn + pz * c) for px, pz in seq]
    return loft('ext', [[(x + a, y, z + b) for a, b in pts] for y in (y0, y1)], mat or P('alu'), cap0=caps, cap1=caps, smooth_angle=20)


def bolt_arrow(tip=(0, 0, 0), length=0.36, bare=False):
    """Crossbow bolt pointing +Y with its tip at `tip`."""
    x, y, z = tip
    sh = W.surf('carbon', '#1c1d20', 0.35, 0.1, weave=0.004, wear=0.0, dirt=0.1, var=0.1)
    p = [ycyl('sh', 0.0040, y - length, y - 0.038, x, z, sh, 8),
         yturn('ins', [(0.0040, y - 0.050), (0.0052, y - 0.049), (0.0052, y - 0.034), (0.0032, y - 0.032)], x, z, P('steel'), 8)]
    if bare:
        return p
    st = P('bright')
    for k in range(3):                                      # three-blade broadhead
        a = 2 * PI * k / 3 + PI / 2
        c, s = math.cos(a), math.sin(a)
        out = [(0.0, y), (0.0135, y - 0.032), (0.0115, y - 0.038), (0.0028, y - 0.034)]
        vs = []
        for off in (-0.0005, 0.0005):
            for r, yy in out:
                vs.append((x + c * r - s * off, yy, z + s * r + c * off))
        p.append(new_obj('blade', vs, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], st, 20))
    vane = P('print_org')
    for k in range(3):
        a = 2 * PI * k / 3 + PI / 2
        c, s = math.cos(a), math.sin(a)
        out = [(0.0036, y - length + 0.075), (0.0165, y - length + 0.030), (0.0165, y - length + 0.012), (0.0036, y - length + 0.006)]
        vs = []
        for off in (-0.0006, 0.0006):
            for r, yy in out:
                vs.append((x + c * r - s * off, yy, z + s * r + c * off))
        p.append(new_obj('vane', vs, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], vane, 20))
    return p


def servo(x, y, z, rot=None):
    """Hobby servo, body centre at (x, y, z), shaft towards +X."""
    bk = W.label('servo_lab', os.path.join(LAB, 'servo.png'), (1, 2), (y - 0.020, z - 0.0185), (0.040, 0.036), base='#1d1d20', rough=0.45)
    p = [box('sv', (0.0195, 0.0405, 0.036), (x, y, z), bk, bev=0.0008), box('sv_t', (0.0025, 0.054, 0.0185), (x + 0.004, y, z), P('poly_blk'), bev=0.0005),
         cyl('sv_h', 0.0105, 0.004, (x + 0.0115, y + 0.009, z), P('poly_blk'), axis='X', segs=16), cyl('sv_s', 0.0045, 0.008, (x + 0.0150, y + 0.009, z), P('brass'), axis='X', segs=12),
         box('sv_arm', (0.0025, 0.038, 0.0085), (x + 0.0185, y - 0.002, z), P('zip'), bev=0.001)]
    for sy in (-0.0235, 0.0235):
        p.append(cyl('sv_b', 0.0022, 0.0045, (x + 0.0055, y + sy, z), P('bright'), axis='X', segs=8))
    return p


def wire(pts, mat, r=0.0013, rad=0.02):
    return tube('w', fillet([V(p) for p in pts], rad, 4), r, 6, mat, smooth_angle=80)


def pistol_grip(mat, z0=0.032, h=0.108, tilt=0.30, w=0.030, d=0.046):
    secs = []
    for i in range(12):
        t = i / 11
        zz = z0 - h * t
        yy = 0.012 - math.tan(tilt) * (h * t - 0.035)
        fl = 1.0 + 0.07 * (1 if t > 0.92 else 0) + (0.10 * (1 - t / 0.12) if t < 0.12 else 0)
        fing = 0.0022 * math.sin(t * 2 * PI * 3.4 + 0.5) if 0.15 < t < 0.9 else 0
        ring_ = []
        for a in np.linspace(0, 2 * PI, 20, endpoint=False):
            cx, sy_ = math.cos(a), math.sin(a)
            e = 0.62
            px = math.copysign(abs(cx) ** e, cx) * w / 2 * fl
            py = math.copysign(abs(sy_) ** e, sy_) * d / 2 * fl
            if sy_ > 0.4:
                py += fing
            ring_.append((px, yy + py, zz))
        secs.append(ring_)
    return loft('grip', secs, mat, cap0=True, cap1=True, smooth_angle=45)


def crossbow():
    org, blk, alu, bolt_m = P('print_org'), P('print_blk'), P('alu'), P('blk_steel')
    w = Weapon('crossbow')
    zr = 0.078
    b = [extrusion(-0.285, 0.455, 0, zr), extrusion(0.050, 0.330, 0, zr - 0.0202)]
    # flight rail (3D printed in three pieces, visible joints)
    for y0, y1 in ((0.085, 0.206), (0.2075, 0.330), (0.3315, 0.446)):
        prof = [(0.0125, 0.0), (0.0125, 0.0075), (0.0045, 0.0105), (0.0, 0.0072), (-0.0045, 0.0105), (-0.0125, 0.0075), (-0.0125, 0.0)]
        b.append(loft('rail', [[(px, y, zr + 0.0100 + pz) for px, pz in reversed(prof)] for y in (y0, y1)], org, cap0=True, cap1=True, smooth_angle=25))
        for yy in (y0 + 0.010, y1 - 0.010):
            b += [screw(sx * 0.0088, yy, zr + 0.0165, 0.0021, bolt_m, 'Z', 0.003, 8) for sx in (-1, 1)]
    # trigger housing + grip
    b.append(side_plate('tb', [(-0.052, 0.030), (0.050, 0.030), (0.074, 0.046), (0.078, 0.094), (0.060, 0.108), (-0.030, 0.108), (-0.052, 0.094)], -0.0175, 0.0175, blk, bev=0.0022, seg=2))
    b.append(pistol_grip(org))
    b += [screw(sx * 0.0178, y, z, 0.0034, bolt_m) for sx in (-1, 1) for y, z in ((-0.040, 0.042), (-0.040, 0.096), (0.062, 0.090), (0.036, 0.040))]
    b.append(tube('tg', fillet([(0, 0.022, 0.032), (0, 0.030, -0.002), (0, 0.066, -0.004), (0, 0.074, 0.044)], 0.012, 4), 0.0030, 6, blk, smooth_angle=60))
    b.append(tube('tr', [(0, 0.040, 0.034), (0, 0.047, 0.022), (0, 0.046, 0.010), (0, 0.050, 0.003)], 0.0032, 6, P('steel'), smooth_angle=60))
    b.append(box('latch', (0.012, 0.020, 0.013), (0, 0.082, zr + 0.022), P('steel'), bev=0.0015))
    b.append(box('latch2', (0.024, 0.034, 0.010), (0, 0.062, zr + 0.030), blk, bev=0.002))
    # stock: printed butt plate, aluminium strut, cheek pad, battery holder underneath
    b.append(side_plate('butt', [(-0.300, -0.020), (-0.286, -0.024), (-0.268, 0.030), (-0.266, 0.092), (-0.276, 0.100), (-0.298, 0.098), (-0.306, 0.040)], -0.0165, 0.0165, org, bev=0.0030, seg=2))
    b.append(box('pad', (0.035, 0.007, 0.122), (0, -0.3050, 0.038), P('rubber'), bev=0.0022))
    st = tube('strut', [(0, -0.274, 0.006), (0, -0.200, 0.018), (0, -0.040, 0.040)], 0.0060, 10, alu, smooth_angle=50)
    b.append(st)
    b.append(conform(b[0], (0, -0.225, zr), (0, -0.110, zr), P('cloth'), turns=7, t=0.004, tilt=0.12))
    for i in range(2):                                      # two 18650 cells in shrink wrap
        b.append(ycyl('cell', 0.0092, -0.165, -0.098, -0.0098 + 0.0196 * i, 0.0555, W.surf(f'cell{i}', ('#2a63b0', '#2f8f57')[i], 0.35, 0.0, wear=0.15, wear_metal=0.0, dirt=0.3), 14))
        b.append(ycyl('ct', 0.0060, -0.0982, -0.0955, -0.0098 + 0.0196 * i, 0.0555, P('bright'), 10))
    b += [ziptie(y, 0, 0.0665, 0.040, 0.042, P('zip')) for y in (-0.150, -0.112)]
    # servo + controller
    b += servo(-0.0290, 0.012, 0.075)
    for o in b[-7:]:                                        # turn it round: shaft to the shooter's left
        o.data.transform(Matrix.Translation((-0.0290, 0, 0)) @ Matrix.Diagonal((-1, 1, 1, 1)) @ Matrix.Translation((0.0290, 0, 0)))
        o.data.flip_normals()
    pcb = W.label('nano', os.path.join(LAB, 'pcb2.png'), (1, 2), (-0.036, 0.056), (0.072, 0.034), base='#143466', rough=0.4)
    b.append(box('nano', (0.0022, 0.072, 0.034), (0.0225, 0.0, 0.073), pcb, bev=0.0003))
    b.append(box('usb', (0.006, 0.009, 0.008), (0.0260, -0.034, 0.073), P('bright'), bev=0.0005))
    b.append(box('chip', (0.004, 0.014, 0.012), (0.0250, 0.004, 0.073), P('poly_blk'), bev=0.0004))
    b += [wire([(0.026, 0.030, 0.064), (0.034, 0.055, 0.040), (0.010, 0.050, 0.018), (-0.030, 0.034, 0.030), (-0.031, 0.020, 0.058)], P('cable_red')),
          wire([(0.026, 0.026, 0.062), (0.032, 0.050, 0.034), (0.008, 0.044, 0.014), (-0.033, 0.030, 0.026), (-0.033, 0.016, 0.058)], P('cable_blk')),
          wire([(0.026, 0.022, 0.060), (0.036, 0.040, 0.030), (0.006, 0.040, 0.010), (-0.036, 0.024, 0.022), (-0.031, 0.010, 0.058)], P('cable_yel')),
          wire([(0.025, -0.036, 0.064), (0.036, -0.066, 0.050), (0.014, -0.095, 0.052)], P('cable_red')), wire([(0.025, -0.038, 0.080), (0.040, -0.070, 0.060), (-0.008, -0.092, 0.050)], P('cable_blk'))]
    b.append(box('led', (0.003, 0.003, 0.002), (0.0245, 0.028, 0.082), glow('led_g', '#38ff5a', 3.0)))
    # fore grip
    b += [extrusion(0.205, 0.235, 0, zr - 0.0405)] + fgrip(0.220, 0.024, 0.082, blk, 0.0145)[:1]
    # riser block + limbs + cams
    b.append(side_plate('riser', [(0.398, 0.046), (0.455, 0.046), (0.470, 0.060), (0.470, 0.098), (0.452, 0.110), (0.405, 0.110), (0.392, 0.092)], -0.030, 0.030, blk, bev=0.003, seg=2))
    for sx in (-1, 1):
        b.append(box('clamp', (0.034, 0.050, 0.046), (sx * 0.044, 0.436, 0.070), org, bev=0.003, seg=2))
        b += [cyl('cb', 0.0055, 0.004, (sx * (0.036 + 0.016 * k), 0.4615, 0.070 + dz), bolt_m, axis='Y', segs=6) for k in range(2) for dz in (-0.013, 0.013)]
        limb = W.surf('limb', '#b0a16c', 0.38, 0.0, grain=(0, '#6c5f33', 0.6), wear=0.3, wear_col='#e6dcae', wear_metal=0.0, dirt=0.35, var=0.1)
        secs = []
        for i in range(13):
            t = i / 12
            x = 0.050 + 0.225 * t
            y = 0.446 - 0.150 * t ** 1.9 + (0.035 * max(0, t - 0.78) / 0.22)
            hw = 0.0185 - 0.0085 * t
            th = 0.0046 - 0.0017 * t
            dy = -0.150 * 1.9 * max(t, 1e-3) ** 0.9 / 0.225 + (0.035 / 0.22 / 0.225 if t > 0.78 else 0)
            nx, ny = -dy, 1.0
            k = math.hypot(nx, ny)
            nx, ny = nx / k, ny / k
            secs.append([(sx * (x + nx * u), y + ny * u, 0.070 + v) for u, v in ((th, -hw), (th, hw), (-th, hw), (-th, -hw))])
        b.append(loft('limb', secs, limb, cap0=True, cap1=True, smooth_angle=40))
        b.append(conform(b[-1], (sx * 0.082, 0.44, 0.07), (sx * 0.112, 0.42, 0.07), P('tape_blk'), turns=3, t=0.0010))
        cx, cy = sx * 0.279, 0.322
        b.append(lathe('cam', [(0.0, -0.0055), (0.0195, -0.0055), (0.0195, -0.0030), (0.0160, -0.0012), (0.0160, 0.0012), (0.0195, 0.0030), (0.0195, 0.0055), (0.0, 0.0055)], 20, org, loc=(cx, cy, 0.070), smooth_angle=30))
        b.append(cyl('cax', 0.0042, 0.034, (cx, cy, 0.070), bolt_m, segs=10))
        for k in range(5):
            a = 2 * PI * k / 5
            b.append(cyl('ch', 0.0035, 0.0114, (cx + 0.0105 * math.cos(a), cy + 0.0105 * math.sin(a), 0.070), P('rubber'), segs=8))
    w.add('body', b)
    stm = W.surf('string', '#d8d2c0', 0.8, 0.0, dirt=0.2, uv_weight=0.5)
    zs = zr + 0.0215
    str_ = [tube('str', [(sx * 0.292, 0.308, 0.070), (sx * 0.006, 0.0935, zs), (0, 0.0915, zs)], 0.0016, 5, stm, smooth_angle=80) for sx in (-1, 1)]
    str_.append(tube('serv', [(-0.026, 0.1085, zs - 0.002), (-0.006, 0.0935, zs), (0.006, 0.0935, zs), (0.026, 0.1085, zs - 0.002)], 0.0022, 6, P('cable_red'), smooth_angle=80))
    w.add('string', str_)
    w.add('arrow', bolt_arrow((0, 0.488, zr + 0.0245), 0.390), pivot=(0, 0.488, zr + 0.0245))
    # mk2: telescopic sight on a printed riser, quiver with four bolts on the right
    m2 = [side_plate('sr', [(-0.040, 0.106), (0.068, 0.106), (0.060, 0.122), (-0.032, 0.122)], -0.0095, 0.0095, org, bev=0.0016)] + scope(-0.075, 0.121, 0.205, 0.0125, 0.0200, riser=0.008)
    q = [box('qv', (0.010, 0.060, 0.062), (0.030, 0.250, 0.078), blk, bev=0.002), box('qv2', (0.012, 0.022, 0.062), (0.030, 0.150, 0.078), blk, bev=0.002)]
    for k in range(4):
        q += bolt_arrow((0.040, 0.365, 0.056 + k * 0.0145), 0.30, bare=True)
        q += [box('vn', (0.0012, 0.045, 0.012), (0.040 + 0.006, 0.092, 0.056 + k * 0.0145), org, bev=0.0)]
        q.append(yturn('pt', [(0.0045, 0.333), (0.0045, 0.336), (0.0, 0.352)], 0.040, 0.056 + k * 0.0145, P('bright'), 8))
    w.add('mk2', m2, q)
    # mk3: stepper motor + belt for the draw, LED strips on the limbs, laser
    m3 = [box('nema', (0.042, 0.036, 0.042), (0, 0.150, 0.030), P('blk_steel'), bev=0.003, seg=2), box('nema2', (0.0424, 0.012, 0.0424), (0, 0.176, 0.030), P('alu'), bev=0.003, seg=2),
          box('nema3', (0.0424, 0.010, 0.0424), (0, 0.128, 0.030), P('alu'), bev=0.003, seg=2), ycyl('shaft', 0.0062, 0.182, 0.200, 0, 0.030, P('brass'), 14)]
    m3 += [wire([(0.021, 0.130, 0.020), (0.040, 0.100, 0.012), (0.036, 0.070, 0.050), (0.026, 0.036, 0.066)], P(c), 0.0012) for c in ('cable_blu',)]
    m3 += laser(0.0, 0.345, zr - 0.0205, 1.0)
    for sx in (-1, 1):
        sec = []
        for i in range(9):
            t = 0.10 + 0.74 * i / 8
            x = 0.050 + 0.225 * t
            y = 0.446 - 0.150 * t ** 1.9 + 0.0052
            sec.append([(sx * x, y + u, 0.070 + v) for u, v in ((0.0014, -0.0035), (0.0014, 0.0035), (-0.001, 0.0035), (-0.001, -0.0035))])
        m3.append(loft('leds', sec, glow('cyan', '#18c8ff', 2.2), cap0=True, cap1=True, smooth_angle=40))
    w.add('mk3', m3)
    w.empty('muzzle', (0, 0.480, zr + 0.0245))
    w.empty('lefthand', (-0.014, 0.220, 0.000))
    w.empty('eject', (0.02, 0.08, 0.10))
    return w


# ================================================================================================ arc gun
def arcgun():
    w = Weapon('arcgun')
    zc = 0.092
    pvc = W.surf('pvc', '#b9bab4', 0.42, 0.0, wear=0.2, wear_col='#dddcd4', wear_metal=0.0, dirt=0.6, dirt_col='#4b443a', scratch=0.4, var=0.08)
    drill = W.surf('drill', '#1f6f73', 0.52, 0.0, wear=0.4, wear_col='#74aaa9', wear_metal=0.0, wear_rough=0.6, dirt=0.55, bump=0.3)
    cu = P('copper')
    b = []
    # drill body: grip, trigger, battery
    b.append(pistol_grip(drill, 0.060, 0.128, 0.22, 0.034, 0.045))
    b.append(side_plate('dm', [(-0.062, 0.072), (-0.046, 0.054), (0.050, 0.050), (0.066, 0.064), (0.070, 0.118), (0.055, 0.128), (-0.048, 0.128), (-0.064, 0.112)], -0.0265, 0.0265, drill, bev=0.007, seg=3))
    b.append(box('trg', (0.012, 0.014, 0.026), (0, 0.041, 0.032), P('poly_blk'), bev=0.003, seg=2))
    b.append(box('batt', (0.072, 0.108, 0.036), (0, 0.004, -0.088), P('poly_blk'), bev=0.004, seg=2))
    b.append(box('batt2', (0.062, 0.090, 0.016), (0, 0.004, -0.065), drill, bev=0.004, seg=2))
    b += [box('bl', (0.0045, 0.0032, 0.0045), (-0.012 + 0.008 * k, -0.0505, -0.086), glow('led_g', '#38ff5a', 3.0), bev=0.0) for k in range(4)]
    vents = [box('vent', (0.0540, 0.0036, 0.022), (0, -0.040 + 0.010 * k, 0.106), P('rubber'), bev=0.0) for k in range(4)]
    b += vents
    # rear: PVC stock with an end cap, taped
    b += [ycyl('stock', 0.0150, -0.270, -0.055, 0, 0.098, pvc, 18), yturn('tee', [(0.0150, -0.272), (0.0205, -0.270), (0.0205, -0.232), (0.0190, -0.230), (0.0150, -0.230)], 0, 0.098, pvc, 18)]
    b.append(cyl('butt', 0.0205, 0.118, (0, -0.272, 0.066), pvc, axis='Z', segs=18))
    b.append(box('bp', (0.040, 0.012, 0.128), (0, -0.294, 0.066), P('rubber'), bev=0.004, seg=2))
    b.append(conform(b[-4], (0, -0.205, 0.098), (0, -0.120, 0.098), P('tape_blk'), turns=6, t=0.0016))
    # main tube
    b.append(ycyl('main', 0.0215, 0.055, 0.290, 0, zc, pvc, 22))
    b.append(yturn('coll', [(0.0215, 0.278), (0.0300, 0.280), (0.0300, 0.300), (0.0215, 0.302)], 0, zc, P('print_blk'), 22))
    # glass tube with the discharge inside, in a cage of three rods, wound with copper
    b.append(yturn('coll2', [(0.0140, 0.470), (0.0300, 0.472), (0.0300, 0.488), (0.0200, 0.494), (0.0120, 0.494)], 0, zc, P('print_blk'), 22))
    b.append(ycyl('arc', 0.0105, 0.300, 0.472, 0, zc, glow('arc', '#4cc4ff', 2.4), 14))
    for k in range(3):
        a = PI / 2 + 2 * PI * k / 3
        b.append(ycyl('rod', 0.0030, 0.285, 0.485, 0.0262 * math.cos(a), zc + 0.0262 * math.sin(a), P('brass'), 8))
    b.append(helix(0, zc, 0.312, 0.392, 0.0182, 9.0, 0.0025, cu, 6, 14))
    b.append(helix(0, zc, 0.418, 0.460, 0.0182, 5.0, 0.0025, cu, 6, 14))
    # emitter: toroid + electrode
    n1, n2 = 26, 9
    R, r = 0.0420, 0.0118
    tor = loft('tor', [[((R + r * math.cos(2 * PI * j / n2)) * math.cos(2 * PI * i / n1), 0.512 + r * math.sin(2 * PI * j / n2), zc + (R + r * math.cos(2 * PI * j / n2)) * math.sin(2 * PI * i / n1)) for j in range(n2)] for i in range(n1 + 1)],
               W.surf('spun', '#b4b7ba', 0.30, 1.0, wear=0.1, scratch=0.6, dirt=0.25), smooth_angle=70)
    b.append(tor)
    for k in range(3):
        a = PI / 2 + PI / 3 + 2 * PI * k / 3
        b.append(tube('spoke', [(0.012 * math.cos(a), 0.497, zc + 0.012 * math.sin(a)), (0.034 * math.cos(a), 0.510, zc + 0.034 * math.sin(a))], 0.0026, 6, P('steel')))
    b.append(yturn('elec', [(0.0085, 0.490), (0.0060, 0.500), (0.0045, 0.545), (0.0045, 0.552), (0.0100, 0.560), (0.0118, 0.568), (0.0100, 0.577), (0.0, 0.581)], 0, zc, cu, 14))
    # capacitors: three on the right, two on the left, zip-tied
    for i, (sx, y, z) in enumerate([(1, 0.085, 0.100), (1, 0.085, 0.066), (1, 0.158, 0.084), (-1, 0.120, 0.088), (-1, 0.192, 0.088)]):
        x = sx * 0.0385
        sl = W.label(f'cap{i}', os.path.join(LAB, 'cap.png'), (1, 2), (y - 0.026, z - 0.017), (0.058, 0.034), base='#161e3a', rough=0.35, flip=(sx < 0, False))
        b.append(yturn('cap', [(0.0, y - 0.0275), (0.0135, y - 0.0275), (0.0158, y - 0.0262), (0.0158, y + 0.0235), (0.0150, y + 0.0250), (0.0158, y + 0.0265), (0.0158, y + 0.0295), (0.0140, y + 0.0305)], x, z, sl, 16))
        b.append(disc('capt', 0.0140, x, y + 0.0304, z, P('alu'), True, 16))
        b += [ycyl('lug', 0.0022, y + 0.030, y + 0.037, x, z + dz, P('brass'), 8) for dz in (-0.006, 0.006)]
    b += [ziptie(y, 0.006, zc - 0.004, 0.092, 0.050, P('zip')) for y in (0.075, 0.150)] + [ziptie(0.192, -0.012, zc - 0.002, 0.070, 0.046, P('zip')), ziptie(0.245, 0, zc, 0.044, 0.044, P('zip'))]
    # controller board + LCD on top, facing the shooter
    tilt = Matrix.Translation((0, 0.0, 0.1385)) @ Matrix.Rotation(math.radians(52), 4, 'X')
    pcbm = W.label('pcbm', os.path.join(LAB, 'pcb1.png'), (0, 1), (-0.036, 0.062), (0.072, 0.094), base='#124a2c', rough=0.4)
    b.append(box('pcb', (0.072, 0.094, 0.0020), (0, 0.109, 0.1290), pcbm, bev=0.0002))
    b += [cyl('so', 0.0028, 0.016, (sx * 0.032, y, 0.1210), P('brass'), segs=6) for sx in (-1, 1) for y in (0.068, 0.150)]
    b += [box('relay', (0.016, 0.020, 0.015), (0.022, 0.134, 0.137), P('cable_blu'), bev=0.001), box('sink', (0.024, 0.012, 0.022), (-0.018, 0.140, 0.141), P('alu_blk'), bev=0.0006),
          cyl('pc1', 0.0060, 0.014, (0.004, 0.142, 0.137), P('cable_blk'), segs=12), cyl('pc2', 0.0060, 0.014, (0.004, 0.126, 0.137), P('cable_blk'), segs=12), cyl('pot', 0.0065, 0.012, (-0.024, 0.088, 0.136), P('steel'), segs=12)]
    fr = [box('lcdf', (0.070, 0.004, 0.034), (0, 0.002, 0.0), P('poly_blk'), bev=0.001), box('lcdb', (0.076, 0.002, 0.040), (0, 0.005, 0.0), pcbm, bev=0.0003)]
    scr = _lcd()
    for o in fr + [scr]:
        o.data.transform(Matrix.Translation((0, 0.056, 0.1520)) @ Matrix.Rotation(math.radians(-24), 4, 'X'))
        b.append(o)
    b += [cyl('lp', 0.0022, 0.024, (sx * 0.028, 0.062, 0.1380), P('steel'), segs=6) for sx in (-1, 1)]
    # masking tape notes
    fy = W.label('fypt', os.path.join(LAB, 'fyp.png'), (1, 2), (0.206, zc - 0.012), (0.070, 0.020), base='#d9cfae', rough=0.75, flip=(False, False))
    b.append(conform(b[_idx(b, 'main')], (0, 0.202, zc), (0, 0.276, zc), fy, turns=1, t=0.0006, tilt=0.0, pred=lambda c: c.x > 0.004))
    dg = W.label('dng', os.path.join(LAB, 'danger.png'), (1, 2), (-0.040, 0.066), (0.052, 0.027), base='#e6b616', rough=0.5, flip=(False, False))
    b.append(box('dng', (0.0006, 0.052, 0.027), (0.0268, -0.014, 0.0795), dg, bev=0.0))
    dg2 = W.label('dng2', os.path.join(LAB, 'danger.png'), (1, 2), (-0.040, 0.066), (0.052, 0.027), base='#e6b616', rough=0.5, flip=(True, False))
    b.append(box('dng2', (0.0006, 0.052, 0.027), (-0.0268, -0.014, 0.0795), dg2, bev=0.0))
    # wiring loom
    red, blk, yel, blu, grn = (P('cable_' + c) for c in ('red', 'blk', 'yel', 'blu', 'grn'))
    b += [wire([(0.030, 0.150, 0.130), (0.052, 0.170, 0.130), (0.052, 0.140, 0.110), (0.0385, 0.123, 0.106)], red, 0.0017),
          wire([(0.028, 0.144, 0.131), (0.060, 0.150, 0.120), (0.060, 0.128, 0.080), (0.0385, 0.123, 0.072)], blk, 0.0017),
          wire([(-0.030, 0.150, 0.130), (-0.056, 0.180, 0.128), (-0.048, 0.240, 0.110), (-0.0385, 0.231, 0.094)], red, 0.0017),
          wire([(-0.030, 0.138, 0.131), (-0.062, 0.140, 0.126), (-0.060, 0.170, 0.100), (-0.0385, 0.159, 0.094)], blu, 0.0017),
          wire([(0.0385, 0.196, 0.090), (0.040, 0.250, 0.094), (0.026, 0.292, 0.112), (0.012, 0.308, 0.109)], red, 0.0022),
          wire([(-0.0385, 0.231, 0.082), (-0.038, 0.280, 0.076), (-0.022, 0.330, 0.066), (-0.012, 0.392, 0.078)], blk, 0.0022),
          wire([(0.010, 0.460, 0.107), (0.030, 0.470, 0.130), (0.020, 0.440, 0.134), (0.012, 0.418, 0.109)], yel, 0.0017),
          wire([(0.020, 0.064, 0.130), (0.036, 0.040, 0.142), (0.030, 0.010, 0.134), (0.024, 0.000, 0.120)], grn, 0.0014),
          wire([(-0.010, 0.064, 0.130), (-0.018, 0.034, 0.146), (-0.026, 0.010, 0.136), (-0.024, -0.004, 0.120)], yel, 0.0014),
          wire([(0.024, -0.040, 0.060), (0.040, -0.040, 0.020), (0.038, -0.030, -0.040), (0.028, -0.020, -0.062)], blk, 0.0026)]
    # fore grip: a printed handle
    b += fgrip(0.235, 0.064, 0.090, P('print_org'), 0.0140)
    b.append(conform(b[-2], (0, 0.235, 0.030), (0, 0.235, -0.012), P('tape_blk'), turns=4, t=0.0013))
    w.add('body', b)
    # mk2: two big cans under the tube, second winding, more notes
    m2 = []
    for sx in (-1, 1):
        sl = W.label(f'capb{sx}', os.path.join(LAB, 'cap.png'), (1, 2), (0.300, 0.030), (0.086, 0.046), base='#161e3a', rough=0.35, flip=(sx < 0, False))
        m2.append(yturn('capb', [(0.0, 0.302), (0.0170, 0.302), (0.0190, 0.304), (0.0190, 0.376), (0.0178, 0.378), (0.0190, 0.380), (0.0190, 0.385), (0.0168, 0.386), (0.0, 0.386)], sx * 0.0200, 0.050, sl, 18))
    m2 += [ziptie(y, 0, 0.066, 0.080, 0.078, P('zip')) for y in (0.318, 0.366)]
    m2.append(helix(0, zc, 0.400, 0.470, 0.0335, 4.5, 0.0036, cu, 7, 18))
    m2 += [wire([(0.020, 0.386, 0.058), (0.034, 0.405, 0.058), (0.034, 0.402, 0.080)], red, 0.0022), wire([(-0.020, 0.386, 0.058), (-0.036, 0.420, 0.056), (-0.034, 0.466, 0.082)], blk, 0.0022)]
    w.add('mk2', m2)
    # mk3: violet valve pair on top, LED ring, bigger spark gap
    m3 = []
    for sx in (-1, 1):
        x = sx * 0.017
        m3.append(cyl('vb', 0.0135, 0.014, (x, 0.232, 0.121), P('poly_blk'), segs=16))
        m3.append(lathe('valve', [(0.0112, 0.0), (0.0122, 0.012), (0.0122, 0.036), (0.0090, 0.046), (0.0030, 0.050), (0.0022, 0.054), (0.0, 0.055)], 14, glow('violet', '#9a4dff', 2.2), loc=(x, 0.232, 0.128), smooth_angle=60))
        m3 += [cyl('vc', 0.0128, 0.0014, (x, 0.232, zz), P('steel'), segs=16) for zz in (0.140, 0.154)]
    m3.append(box('vp', (0.066, 0.034, 0.004), (0, 0.232, 0.1150), P('alu'), bev=0.0008))
    R2 = 0.0420
    for k in range(6):
        a = 2 * PI * k / 6 + PI / 6
        m3.append(tube('prong', [(0.040 * math.cos(a), 0.522, zc + 0.040 * math.sin(a)), (0.044 * math.cos(a), 0.560, zc + 0.044 * math.sin(a)), (0.030 * math.cos(a), 0.598, zc + 0.030 * math.sin(a))], 0.0028, 6, cu, r_end=0.0008))
    m3.append(yturn('ring', [(0.0545, 0.506), (0.0565, 0.506), (0.0565, 0.518), (0.0545, 0.518)], 0, zc, glow('arc', '#4cc4ff', 2.4), 26))
    w.add('mk3', m3)
    w.empty('muzzle', (0, 0.585, zc))
    w.empty('lefthand', (-0.014, 0.235, 0.022))
    w.empty('eject', (0.03, 0.12, 0.12))
    w.empty('magazine', (0, 0.004, -0.080))
    return w


def _idx(b, name):
    return next(i for i, o in enumerate(b) if o.name.split('.')[0] == name)


def _lcd():
    """Screen quad with its own small emissive texture (glow_lcd)."""
    me = bpy.data.meshes.new('lcd')
    me.from_pydata([(-0.0305, -0.0003, -0.0125), (0.0305, -0.0003, -0.0125), (0.0305, -0.0003, 0.0125), (-0.0305, -0.0003, 0.0125)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='atlas')
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    o = link(bpy.data.objects.new('lcd', me))
    m, nt = new_material('glow_lcd')
    nb = NB(nt)
    im = bpy.data.images.load(os.path.join(LAB, 'lcd.png'), check_existing=True)
    t = nb.n('ShaderNodeTexImage')
    t.image = im
    bs = nb.n('ShaderNodeBsdfPrincipled')
    nt.links.new(t.outputs['Color'], bs.inputs['Emission Color'])
    bs.inputs['Emission Strength'].default_value = 1.6
    bs.inputs['Base Color'].default_value = (0.01, 0.02, 0.05, 1)
    bs.inputs['Roughness'].default_value = 0.15
    out = nb.n('ShaderNodeOutputMaterial')
    nt.links.new(bs.outputs[0], out.inputs[0])
    me.materials.append(m)
    return o


WEAPONS = {'cricket_bat': bat, 'crossbow': crossbow, 'arcgun': arcgun}
