"""Throwables and the crossbow bolt. Small atlases; origins at the centre of mass (they tumble about it), long axis +Z."""
from wlib import *          # noqa: F401,F403
import wlib as W
from attach import *        # noqa: F401,F403
from crafted import bolt_arrow, LAB


def grenade():
    s = source('0d3ae94a', 0, 0.075, grade=lift(1.25, 0.92, 1.05, 1.0, 0.04))
    obs = list(s.values())
    pts = np.concatenate([np.array([v.co[:] for v in o.data.vertices]) for o in obs])
    mn, mx = pts.min(0), pts.max(0)
    ax = int(np.argmax(mx - mn))
    R = {0: Matrix.Rotation(-PI / 2, 4, 'Y'), 1: Matrix.Rotation(PI / 2, 4, 'X'), 2: Matrix.Identity(4)}[ax]
    k = 0.118 / float(mx[ax] - mn[ax])
    c = V(((mn + mx) / 2).tolist())
    for o in obs:
        o.data.transform(R @ Matrix.Scale(k, 4) @ Matrix.Translation(-c))
    print('grenade parts', {n: tri_count(o) for n, o in s.items()}, 'axis', ax)
    tot = sum(tri_count(o) for o in obs)
    for o in obs:
        if tot > 1500:
            reduce(o, max(60, int(tri_count(o) * 1500 / tot)))
    w = Weapon('grenade', tex=512, orm=256)
    w.add('body', obs)
    return w


def molotov():
    glass = W.surf('btl', '#2e1a08', 0.08, 0.0, wear=0.25, wear_col='#8a5a24', wear_metal=0.0, wear_rough=0.5, dirt=0.35, dirt_col='#15100a', scratch=0.35, var=0.15)
    prof = [(0.0, -0.118), (0.0240, -0.118), (0.0295, -0.1155), (0.0310, -0.111), (0.0310, 0.000), (0.0300, 0.014), (0.0250, 0.032), (0.0170, 0.050), (0.0130, 0.064), (0.0122, 0.094), (0.0146, 0.096), (0.0150, 0.102), (0.0132, 0.106), (0.0, 0.106)]
    b = [lathe('btl', prof, 18, glass, smooth_angle=50)]

    def label_fn(nb, cur):                               # wrapped round the bottle: u from the angle
        x, y, z = nb.xyz()
        a = nb.math('ARCTAN2', y, x)
        u = nb.math('FRACT', nb.math('ADD', nb.math('MULTIPLY', a, 1.0 / (2 * PI) * 2.0), 0.5))
        v = nb.math('DIVIDE', nb.math('ADD', z, 0.088), 0.062)
        cb = nb.n('ShaderNodeCombineXYZ')
        nb.set(cb.inputs[0], u)
        nb.set(cb.inputs[1], v)
        im = bpy.data.images.load(os.path.join(LAB, 'bottle.png'), check_existing=True)
        t = nb.image(im, cb.outputs[0], extension='CLIP')
        return nb.mix(t.outputs['Alpha'], cur, t.outputs['Color'])
    lab = W.surf('lbl', '#c9b98a', 0.78, 0.0, base_fn=label_fn, dirt=0.5, wear=0.2, wear_col='#efe6c8', wear_metal=0.0)
    b.append(lathe('lab', [(0.0311, -0.0885), (0.03135, -0.088), (0.03135, -0.026), (0.0311, -0.0255)], 18, lab, smooth_angle=50))
    rag = W.surf('rag', '#a89c84', 0.9, 0.0, weave=0.0022, bump=0.5, dirt=0.7, dirt_col='#241a10', blotch=('#1a120a', 0.9, 45.0), uv_weight=0.8)
    rnd = np.random.RandomState(3)
    secs = []
    for i in range(9):                                   # rag stuffed in the neck, flopping over
        t = i / 8
        z = 0.098 + 0.040 * math.sin(t * 2.2) - 0.030 * t * t
        x = 0.034 * t * t + 0.004 * math.sin(t * 7)
        r = (0.0100 + 0.0085 * math.sin(min(1, t * 1.25) * PI * 0.62)) * (1 - 0.35 * max(0, t - 0.7) / 0.3)
        secs.append([(x + r * (1 + 0.28 * math.sin(a * 3 + i * 0.7)) * math.cos(a) * (0.7 + 0.3 * t), r * (1 + 0.28 * math.sin(a * 3 + i * 0.7)) * math.sin(a) * (1 + 0.5 * t), z + r * 0.35 * math.cos(a) * t) for a in [2 * PI * k / 12 for k in range(12)]])
    b.append(loft('rag', secs, rag, cap0=True, cap1=True, smooth_angle=60))
    b.append(tube('twine', [(0.0150 * math.cos(a), 0.0150 * math.sin(a), 0.088 + 0.0022 * a / (2 * PI)) for a in np.linspace(0, 6 * PI, 40)], 0.0011, 5, P('cloth'), smooth_angle=80))
    w = Weapon('molotov', tex=512, orm=256)
    w.add('body', b)
    w.empty('flame', (0.030, 0, 0.118))
    return w


def bolt():
    w = Weapon('bolt', tex=256, orm=256)
    w.add('body', bolt_arrow((0, 0.19, 0), 0.38))
    return w


WEAPONS = {'grenade': grenade, 'molotov': molotov, 'bolt': bolt}
