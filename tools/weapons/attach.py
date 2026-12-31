"""Attachments for the mk2 / mk3 looks. All in design space (metres, +Y forward, +Z up)."""
from wlib import *          # noqa: F401,F403
import wlib as W


def red_dot(y, z, x=0.0, scale=1.0, riser=0.006):
    """Tube red dot sight sitting on z (rail top); returns [parts]."""
    s = scale
    m, bk, gl = P('alu_blk'), P('blk_steel'), P('glass_dk')
    zc = z + riser + 0.017 * s
    r = 0.0145 * s
    parts = [
        ybox('rd_base', 0.011 * s, y - 0.021 * s, y + 0.021 * s, z - 0.001, z + riser + 0.006 * s, m, bev=0.0012),
        yturn('rd_tube', [(r * 0.84, y - 0.030 * s), (r, y - 0.030 * s), (r * 1.08, y - 0.027 * s), (r * 1.08, y - 0.020 * s), (r, y - 0.018 * s),
                          (r, y + 0.020 * s), (r * 1.10, y + 0.022 * s), (r * 1.10, y + 0.033 * s), (r * 0.86, y + 0.033 * s), (r * 0.86, y + 0.027 * s)], x, zc, m, 20),
        yturn('rd_bore', [(r * 0.86, y - 0.026 * s), (r * 0.86, y - 0.0299 * s)], x, zc, m, 20),
        cyl('rd_t', 0.0062 * s, 0.009 * s, (x, y - 0.001 * s, zc + r + 0.002 * s), bk, segs=14),
        cyl('rd_t2', 0.0072 * s, 0.010 * s, (x + r + 0.003 * s, y - 0.001 * s, zc), bk, axis='X', segs=14),
        cyl('rd_cap', 0.0045 * s, 0.004 * s, (x, y - 0.001 * s, zc + r + 0.007 * s), m, segs=12),
        disc('rd_lr', r * 0.87, x, y - 0.0262 * s, zc, gl, False),
        disc('rd_lf', r * 0.87, x, y + 0.0275 * s, zc, gl, True),
        screw(x - 0.0115 * s, y + 0.012 * s, z + 0.004, 0.0035 * s, bk),
        screw(x - 0.0115 * s, y - 0.012 * s, z + 0.004, 0.0035 * s, bk),
    ]
    dot = disc('rd_dot', 0.0013 * s, x, y - 0.0266 * s, zc, glow('red', '#ff2010', 5.0), False, 8)
    return parts + [dot]


def reflex(y, z, s=1.0):
    """Open mini reflex sight (for a pistol slide)."""
    m = P('alu_blk')
    w, h = 0.0125 * s, 0.021 * s
    out = rrect(2 * w, h, 0.005 * s, 4, 0, z + 0.007 * s + h / 2)
    inn = rrect(2 * w - 0.005 * s, h - 0.005 * s, 0.0035 * s, 4, 0, z + 0.007 * s + h / 2)
    y0, y1 = y + 0.009 * s, y + 0.016 * s
    hoop = loft('rx_hoop', [[(a, yy, b) for a, b in o] for yy, o in ((y0, inn), (y0, out), (y1, out), (y1, inn), (y0, inn))], m, smooth_angle=40)
    lens = box('rx_lens', (2 * w - 0.0048 * s, 0.0008, h - 0.0048 * s), (0, (y0 + y1) / 2, z + 0.007 * s + h / 2), P('glass_dk'))
    base = ybox('rx_base', w, y - 0.021 * s, y + 0.017 * s, z - 0.0005, z + 0.0085 * s, m, bev=0.0012)
    dot = box('rx_dot', (0.0016 * s, 0.0004, 0.0016 * s), (0, (y0 + y1) / 2 - 0.001, z + 0.007 * s + h / 2), glow('red', '#ff2010', 5.0))
    return [hoop, lens, base, dot, cyl('rx_b', 0.003 * s, 0.002, (w, y - 0.006 * s, z + 0.005 * s), P('rubber'), axis='X', segs=10)]


def scope(y0, z, length=0.20, r=0.0125, bell=0.021, x=0.0, riser=0.012):
    """Hunting-type telescopic sight from y0 (eyepiece) forward."""
    m, st, gl = P('alu_blk'), P('blk_steel'), P('glass_dk')
    y1 = y0 + length
    zc = z + riser + r
    k = length
    tube_ = yturn('sc', [(bell * 0.70, y0 + 0.004), (bell * 0.80, y0), (bell * 0.88, y0 + 0.003), (bell * 0.88, y0 + 0.16 * k), (r * 1.05, y0 + 0.24 * k), (r, y0 + 0.25 * k),
                         (r, y0 + 0.62 * k), (bell * 0.98, y0 + 0.78 * k), (bell, y0 + 0.80 * k), (bell, y1 - 0.004), (bell * 0.96, y1), (bell * 0.85, y1), (bell * 0.84, y1 - 0.010)], x, zc, m, 22)
    ym = y0 + 0.43 * k
    parts = [tube_,
             disc('sc_l0', bell * 0.71, x, y0 + 0.004, zc, gl, False),
             disc('sc_l1', bell * 0.85, x, y1 - 0.009, zc, gl, True),
             ybox('sc_tur', r * 1.15, ym - 0.012, ym + 0.012, zc - r * 0.9, zc + r * 1.12, m, bev=0.002),
             cyl('sc_t0', 0.0085, 0.013, (x, ym, zc + r + 0.007), st, segs=16),
             cyl('sc_t1', 0.0085, 0.013, (x + r + 0.007, ym, zc), st, axis='X', segs=16)]
    for yy in (y0 + 0.29 * k, y0 + 0.57 * k):
        parts.append(yturn('sc_ring', [(r * 0.98, yy - 0.006), (r * 1.25, yy - 0.006), (r * 1.25, yy + 0.006), (r * 0.98, yy + 0.006)], x, zc, st, 18))
        parts.append(ybox('sc_mnt', 0.009, yy - 0.006, yy + 0.006, z - 0.001, zc - r * 0.8, st, bev=0.001))
        parts.append(screw(x + 0.0105, yy, z + 0.006, 0.0042, st))
    return parts


def laser(x, y, z, s=1.0):
    """Laser / light box; (x, y, z) = centre."""
    m, st = P('poly_blk'), P('blk_steel')
    p = [box('lz', (0.019 * s, 0.046 * s, 0.019 * s), (x, y, z), m, bev=0.002, seg=2),
         ycyl('lz_l', 0.0068 * s, y + 0.021 * s, y + 0.029 * s, x, z + 0.0015 * s, st, 14),
         box('lz_sw', (0.021 * s, 0.009 * s, 0.006 * s), (x, y - 0.012 * s, z + 0.002 * s), st, bev=0.0008),
         box('lz_lab', (0.0195 * s, 0.018 * s, 0.009 * s), (x, y + 0.003 * s, z - 0.003 * s), P('tape_yel'), bev=0.0002)]
    p.append(disc('lz_g', 0.0055 * s, x, y + 0.0293 * s, z + 0.0015 * s, glow('laser', '#ff3018', 4.0), True, 12))
    return p


def torch(x, y0, z, length=0.105, r=0.0105, band=True):
    """Small aluminium torch pointing forward, with a white lens."""
    m = P('alu_blk')
    y1 = y0 + length
    p = [yturn('to', [(0.0, y0), (r * 0.85, y0), (r * 0.9, y0 + 0.003), (r * 0.9, y0 + 0.012), (r * 0.8, y0 + 0.014), (r, y0 + 0.017), (r, y1 - 0.032), (r * 1.35, y1 - 0.020), (r * 1.35, y1 - 0.002),
                      (r * 1.25, y1), (r * 1.12, y1), (r * 1.10, y1 - 0.004)], x, z, m, 18)]
    p.append(disc('to_g', r * 1.12, x, y1 - 0.0038, z, glow('torch', '#fff4d8', 3.0), True, 16))
    return p


def suppressor(y0, y1, z, r, x=0.0, mat=None, rings=3):
    m = mat or P('blk_steel')
    prof = [(r * 0.55, y0), (r * 0.92, y0), (r, y0 + 0.003)]
    n = rings
    for i in range(n):
        a = y0 + (y1 - y0) * (0.08 + 0.1 * i)
        prof += [(r, a), (r * 0.94, a + 0.0015), (r * 0.94, a + 0.004), (r, a + 0.0055)]
    prof += [(r, y1 - 0.003), (r * 0.93, y1), (r * 0.42, y1), (r * 0.40, y1 - 0.02), (0.0, y1 - 0.02)]
    return [yturn('sup', prof, x, z, m, 22)]


def band(cy, cz, w, h, length, mat, turns=4, x=0.0, tilt=0.0, t=0.0014, r=0.35):
    """Tape wrapped around a w x h section, centred at (cy, cz); tilt (rad) turns its axis from +Y towards +Z."""
    ob = wrap_tape(-length / 2, length / 2, lambda y: rrect(w, h, min(w, h) * r, 3), mat, turns=turns, t=t)
    ob.data.transform(Matrix.Translation((x, cy, cz)) @ Matrix.Rotation(tilt, 4, 'X'))
    ob.data.update()
    return ob


def fgrip(y, z, h=0.085, mat=None, r=0.0135):
    m = mat or P('poly_blk')
    secs = []
    prof = [(0.0, 1.05), (0.12, 1.0), (0.2, 0.9), (0.4, 1.02), (0.55, 0.9), (0.75, 1.04), (0.92, 1.0), (1.0, 0.8)]
    for t, k in prof:
        zz = z - h * t
        secs.append([(a, y + b, zz) for a, b in [(r * k * math.cos(q), r * 1.15 * k * math.sin(q)) for q in np.linspace(0, 2 * PI, 14, endpoint=False)]])
    g = loft('fg', secs, m, cap0=True, cap1=True, smooth_angle=50)
    b = box('fg_b', (0.026, 0.040, 0.008), (0, y, z + 0.002), P('alu_blk'), bev=0.0012)
    return [g, b]


def shotshell(x, y, z, axis='Z', mat=None, r=0.0098, h=0.058):
    """12 gauge shell standing along Z (brass down)."""
    red = mat or W.surf('shell_red', '#a3201b', 0.38, 0.0, wear=0.15, wear_col='#d8776a', wear_metal=0.0, dirt=0.3)
    b = lathe('sh_b', [(0.0, 0.0), (r * 1.1, 0.0), (r * 1.1, 0.0016), (r * 1.02, 0.002), (r * 1.02, 0.016)], 12, P('brass'))
    p = lathe('sh_p', [(r, 0.016), (r, h - 0.004), (r * 0.8, h), (0.0, h - 0.003)], 12, red)
    o = join([b, p], 'shell')
    if axis == 'Y':
        o.data.transform(Matrix.Rotation(-PI / 2, 4, 'X'))
    o.data.transform(Matrix.Translation((x, y, z)))
    return o
