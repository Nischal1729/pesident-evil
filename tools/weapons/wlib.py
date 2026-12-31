"""
Pesident Evil -- weapon toolkit (Blender 5.2, headless). Used by tools/weapons/build.py.

A `Weapon` collects parts per glTF node (body, slide, magazine, mk2, mk3 ...). Parts are either imported source models
(their own textures) or procedural parts with authoring materials (`surf`: edge wear, crevice dirt, scratches, layer
lines ...). `finish()` packs everything into one UV atlas and bakes base colour, roughness, metalness, a tangent-space
normal map (Bevel node = rounded edges, bumps, the source's own normal map) and ambient occlusion at twice the final
size, then writes a raw GLB with one material (plus small `glow` materials). tools/weapons/pack.mjs turns that into
WebP + meshopt.

Design space: Blender +Y = muzzle, +Z = up, +X = the shooter's right, metres, origin where the right hand holds it
(glTF: -Z forward, Y up).
"""
import bpy, bmesh, math, os, sys, time, json
import numpy as np
from mathutils import Vector, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(PROJECT, 'tools', 'props'))
import lib as L                                                       # noqa: E402
from lib import (NB, MATINFO, new_material, hexcol, col, new_obj, clean, smooth, flat, apply_mods, bevel, subdivide,   # noqa: E402,F401
                 decimate, xform, dup, join, loft, lathe, rrect, box, cyl, tube, fillet, prism, delete_faces, tri_count,
                 select_only, link, _px, _lin2srgb, _save_png, _bake_target, _emission_rewire, _emission_restore)

SRC = os.path.join(PROJECT, 'media', '_downloads', 'obja')            # gitignored source models (see CREDITS.md)
WORK = os.path.join(PROJECT, 'media', 'weapons_work')
RAW = os.path.join(WORK, 'raw')
os.makedirs(RAW, exist_ok=True)
V = Vector
PI = math.pi


def log(*a):
    print('[weapons]', *a, flush=True)


# ================================================================================================ materials
def surf(name, color, rough=0.5, metal=0.0, *, wear=0.0, wear_col='#a9a59d', wear_rough=0.38, wear_metal=1.0, dirt=0.35,
         dirt_col='#2a241d', var=0.12, var_scale=55.0, rough_var=0.10, scratch=0.0, bevel_r=0.0007, bump=0.0,
         bump_scale=900.0, layers=0.0, layer_axis=2, grain=None, weave=0.0, knurl=None, blotch=None, uv_weight=1.0, emit=None,
         emit_strength=0.0, base_fn=None):
    """Authoring PBR for procedural parts. wear: worn edges (0..1); dirt: AO-driven grime; layers: 3D-print layer pitch
    (m); grain=(axis, dark colour, amount): wood grain along an axis; weave: cloth/tape thread pitch (m);
    blotch=(colour, amount, scale): stains; base_fn(nb, base) -> base may add markings."""
    m, nt = new_material(name)
    if nt is None:
        return m
    nb = NB(nt)
    c = nb.n('ShaderNodeRGB')
    c.outputs[0].default_value = (*col(color), 1.0)
    cur, r_cur, m_cur = c.outputs[0], rough, metal
    height = None

    def addh(h, amt):
        nonlocal height
        t = nb.math('MULTIPLY', h, amt)
        height = t if height is None else nb.math('ADD', height, t)

    if var > 0:
        f = nb.math('MULTIPLY', nb.math('SUBTRACT', nb.noise(var_scale, 5.0, 0.62), 0.5), var * 2)
        cur = nb.mix(1.0, cur, nb.math('ADD', 1.0, f), 'MULTIPLY')
    if grain is not None:
        ax, gc, amt = grain
        mp = nb.n('ShaderNodeMapping')
        sc = [220.0, 220.0, 220.0]
        sc[ax] = 7.0
        mp.inputs['Scale'].default_value = sc
        nb.set(mp.inputs['Vector'], nb.objco())
        g = nb.noise(1.0, 6.0, 0.6, vec=mp.outputs[0], dist=0.6)
        g = nb.ramp(g, 0.0, 1.0, 0.42, 0.72)
        cur = nb.mix(nb.math('MULTIPLY', g, amt), cur, col(gc))
        addh(g, -0.25)
    if base_fn is not None:
        cur = base_fn(nb, cur)
    if blotch is not None:
        bc, amt, bs = blotch
        g = nb.ramp(nb.noise(bs, 6.0, 0.68, dist=0.4), 0.0, 1.0, 0.52, 0.66)
        cur = nb.mix(nb.math('MULTIPLY', g, amt), cur, col(bc))
        r_cur = nb.mixf(nb.math('MULTIPLY', g, amt), r_cur, 0.75)
    if rough_var > 0:
        r_cur = nb.math('ADD', r_cur, nb.math('MULTIPLY', nb.math('SUBTRACT', nb.noise(var_scale * 1.9, 4.0, 0.6), 0.5), rough_var * 2), clamp=True)
    if layers > 0:
        z = nb.xyz()[layer_axis]
        w = nb.math('SINE', nb.math('MULTIPLY', z, 2 * PI / layers))
        addh(w, 0.5)
        cur = nb.mix(nb.math('MULTIPLY', nb.ramp(w, 1.0, 0.0, -1.0, -0.2), 0.35), cur, col('#101010'))
    if weave > 0:
        x, y, z = nb.xyz()
        a = nb.math('SINE', nb.math('MULTIPLY', nb.math('ADD', y, z), 2 * PI / weave))
        b = nb.math('SINE', nb.math('MULTIPLY', nb.math('SUBTRACT', nb.math('ADD', x, y), z), 2 * PI / weave))
        addh(nb.math('MULTIPLY', a, b), 0.6)
    if knurl is not None:
        pitch, ax = knurl
        w = nb.math('SINE', nb.math('MULTIPLY', nb.xyz()[ax], 2 * PI / pitch))
        addh(w, 1.0)
    if bump > 0:
        addh(nb.noise(bump_scale, 3.0, 0.55), bump * 2)
    if scratch > 0:
        for k, rot in enumerate(((0.3, 0.2, 0.9), (1.2, 0.7, 0.1))):
            mp = nb.n('ShaderNodeMapping')
            mp.inputs['Rotation'].default_value = rot
            mp.inputs['Scale'].default_value = (14.0, 420.0, 420.0)
            nb.set(mp.inputs['Vector'], nb.objco())
            s = nb.ramp(nb.noise(1.0, 2.0, 0.5, vec=mp.outputs[0]), 0.0, 1.0, 0.70, 0.76)
            s = nb.math('MULTIPLY', s, nb.ramp(nb.noise(24.0, 2.0), 0.0, 1.0, 0.45, 0.6))
            cur = nb.mix(nb.math('MULTIPLY', s, scratch), cur, col(wear_col))
            r_cur = nb.mixf(nb.math('MULTIPLY', s, scratch), r_cur, wear_rough)
            if wear_metal != metal:
                m_cur = nb.mixf(nb.math('MULTIPLY', s, scratch), m_cur, wear_metal)
    bev = nb.n('ShaderNodeBevel')
    bev.samples = 8
    bev.inputs['Radius'].default_value = max(bevel_r, 0.0002)
    if wear > 0:
        geo = nb.n('ShaderNodeNewGeometry')
        wide = nb.n('ShaderNodeBevel')
        wide.samples = 8
        wide.inputs['Radius'].default_value = 0.0022
        dp = nb.n('ShaderNodeVectorMath')
        dp.operation = 'DOT_PRODUCT'
        nb.set(dp.inputs[0], wide.outputs[0])
        nb.set(dp.inputs[1], geo.outputs['True Normal'])
        e = nb.ramp(dp.outputs['Value'], 1.0, 0.0, 0.78, 0.975)
        ao = nb.n('ShaderNodeAmbientOcclusion')              # concave edges must not count as worn
        ao.inputs['Distance'].default_value = 0.004
        ao.samples = 8
        e = nb.math('MULTIPLY', e, nb.ramp(ao.outputs['AO'], 0.0, 1.0, 0.55, 0.8))
        brk = nb.ramp(nb.noise(95.0, 6.0, 0.75), 0.0, 1.0, 0.62 - 0.36 * wear, 0.72 - 0.26 * wear)
        e = nb.math('MULTIPLY', e, brk, clamp=True)
        cur = nb.mix(e, cur, col(wear_col))
        r_cur = nb.mixf(e, r_cur, wear_rough)
        m_cur = nb.mixf(e, m_cur, wear_metal)
    if dirt > 0:
        ao2 = nb.n('ShaderNodeAmbientOcclusion')
        ao2.inputs['Distance'].default_value = 0.012
        ao2.samples = 12
        d = nb.ramp(ao2.outputs['AO'], 1.0, 0.0, 0.25, 0.85)
        d = nb.math('MULTIPLY', d, nb.ramp(nb.noise(120.0, 5.0, 0.7), 0.35, 1.0, 0.35, 0.6))
        d = nb.math('MULTIPLY', d, dirt, clamp=True)
        cur = nb.mix(d, cur, col(dirt_col))
        r_cur = nb.mixf(d, r_cur, 0.88)
        m_cur = nb.mixf(d, m_cur, 0.1 if metal > 0.5 else metal)
    bsdf = nb.n('ShaderNodeBsdfPrincipled')
    nb.set(bsdf.inputs['Base Color'], cur)
    nb.set(bsdf.inputs['Roughness'], r_cur)
    nb.set(bsdf.inputs['Metallic'], m_cur)
    nrm = bev.outputs[0]
    if height is not None:
        bn = nb.n('ShaderNodeBump', Strength=0.7, Distance=0.00035)
        nb.set(bn.inputs['Height'], height)
        nb.set(bn.inputs['Normal'], nrm)
        nrm = bn.outputs['Normal']
    nb.set(bsdf.inputs['Normal'], nrm)
    out = nb.n('ShaderNodeOutputMaterial')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    MATINFO[m.name] = {'metal': m_cur, 'tint': 0.0, 'uv_weight': uv_weight, 'bsdf': bsdf, 'base': cur}
    return m


def label(name, img_path, axes, origin, size, *, rough=0.5, metal=0.0, base='#808080', flip=(False, False), bevel_r=0.0004, uv_weight=1.6, dirt=0.3):
    """Printed sticker / PCB / screen: an image projected along an axis. axes=(u axis, v axis), origin = image's lower
    left corner (u0, v0), size = (w, h) in metres."""
    img = bpy.data.images.load(img_path, check_existing=True)

    def base_fn(nb, cur):
        s = nb.xyz()
        u = nb.math('DIVIDE', nb.math('SUBTRACT', s[axes[0]], origin[0]), size[0])
        v = nb.math('DIVIDE', nb.math('SUBTRACT', s[axes[1]], origin[1]), size[1])
        if flip[0]:
            u = nb.math('SUBTRACT', 1.0, u)
        if flip[1]:
            v = nb.math('SUBTRACT', 1.0, v)
        cb = nb.n('ShaderNodeCombineXYZ')
        nb.set(cb.inputs[0], u)
        nb.set(cb.inputs[1], v)
        t = nb.image(img, cb.outputs[0], extension='CLIP')
        return nb.mix(t.outputs['Alpha'], cur, t.outputs['Color'])
    return surf(name, base, rough, metal, base_fn=base_fn, bevel_r=bevel_r, uv_weight=uv_weight, dirt=dirt, var=0.05)


def glow(name, color, strength=4.0):
    """Unbaked emissive material exported as its own primitive (named glow_*): the game may animate its intensity."""
    name = 'glow_' + name
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m, nt = new_material(name)
    nb = NB(nt)
    b = nb.n('ShaderNodeBsdfPrincipled')
    c = col(color)
    b.inputs['Base Color'].default_value = (c[0] * 0.3, c[1] * 0.3, c[2] * 0.3, 1)
    b.inputs['Roughness'].default_value = 0.3
    b.inputs['Emission Color'].default_value = (*c, 1)
    b.inputs['Emission Strength'].default_value = strength
    out = nb.n('ShaderNodeOutputMaterial')
    nt.links.new(b.outputs[0], out.inputs[0])
    return m


# ---- shared palette
def P(key):
    mk = {
        'blk_steel': lambda: surf('blk_steel', '#34363a', 0.42, 0.9, wear=0.55, scratch=0.35, var=0.18),
        'steel': lambda: surf('steel', '#8f9296', 0.34, 1.0, wear=0.3, wear_col='#c9c9c6', scratch=0.5, var=0.12),
        'bright': lambda: surf('bright', '#b9bcc0', 0.24, 1.0, wear=0.0, scratch=0.3, var=0.08),
        'alu_blk': lambda: surf('alu_blk', '#26282b', 0.5, 0.55, wear=0.6, wear_col='#b4b6b8', scratch=0.25),
        'alu': lambda: surf('alu', '#a9adb1', 0.42, 1.0, wear=0.35, wear_col='#d6d8da', scratch=0.45, var=0.1),
        'poly_blk': lambda: surf('poly_blk', '#232427', 0.62, 0.0, wear=0.3, wear_col='#5a5a5a', wear_rough=0.5, wear_metal=0.0, bump=0.35),
        'poly_od': lambda: surf('poly_od', '#4c5038', 0.66, 0.0, wear=0.35, wear_col='#7b7d63', wear_rough=0.6, wear_metal=0.0, bump=0.35),
        'rubber': lambda: surf('rubber', '#1b1b1c', 0.86, 0.0, bump=0.5, dirt=0.5, dirt_col='#5b4d3a'),
        'brass': lambda: surf('brass', '#b98a3e', 0.32, 1.0, wear=0.2, wear_col='#e3bf74', scratch=0.3),
        'copper': lambda: surf('copper', '#b0592b', 0.34, 1.0, wear=0.2, wear_col='#e08a55', var=0.2),
        'tape_blk': lambda: surf('tape_blk', '#1f1f21', 0.6, 0.0, weave=0.0011, bump=0.3, dirt=0.5, dirt_col='#4d4030'),
        'tape_red': lambda: surf('tape_red', '#8d1f1a', 0.55, 0.0, weave=0.0012, bump=0.3, dirt=0.5, wear=0.3, wear_col='#c26a5b', wear_metal=0.0, wear_rough=0.7),
        'tape_yel': lambda: surf('tape_yel', '#c99a1c', 0.5, 0.0, bump=0.2, dirt=0.55, wear=0.3, wear_col='#e6cf83', wear_metal=0.0, wear_rough=0.7),
        'cloth': lambda: surf('cloth', '#b9ad93', 0.95, 0.0, weave=0.0016, bump=0.6, dirt=0.7, dirt_col='#4b3a26', blotch=('#6b5638', 0.5, 40.0)),
        'blood': lambda: surf('blood', '#3a0806', 0.3, 0.0),
        'pcb': lambda: surf('pcb', '#14532e', 0.42, 0.0, var=0.05),
        'glass_dk': lambda: surf('glass_dk', '#0a1016', 0.06, 0.0, dirt=0.0, var=0.0, rough_var=0.02),
        'cable_red': lambda: surf('cable_red', '#a8201a', 0.42, 0.0, dirt=0.3, uv_weight=0.6),
        'cable_blk': lambda: surf('cable_blk', '#17181a', 0.45, 0.0, dirt=0.3, uv_weight=0.6),
        'cable_yel': lambda: surf('cable_yel', '#c79f1e', 0.42, 0.0, dirt=0.3, uv_weight=0.6),
        'cable_blu': lambda: surf('cable_blu', '#1f4f9c', 0.42, 0.0, dirt=0.3, uv_weight=0.6),
        'cable_grn': lambda: surf('cable_grn', '#2b7a3a', 0.42, 0.0, dirt=0.3, uv_weight=0.6),
        'zip': lambda: surf('zip', '#e4e1d6', 0.5, 0.0, dirt=0.3, uv_weight=0.7),
        'print_org': lambda: surf('print_org', '#c8551a', 0.55, 0.0, layers=0.0011, wear=0.2, wear_col='#e29a6d', wear_metal=0.0, wear_rough=0.6),
        'print_blk': lambda: surf('print_blk', '#1d1e20', 0.5, 0.0, layers=0.0011, wear=0.2, wear_col='#555555', wear_metal=0.0, wear_rough=0.6),
    }[key]
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    return mk()


# ================================================================================================ geometry helpers
def ybox(name, x, y0, y1, z0, z1, mat, bev=0.0008, x0=None, seg=1):
    """Box from y0..y1, z0..z1, half width x (or x0..x)."""
    if x0 is None:
        x0 = -x
    return box(name, (x - x0, y1 - y0, z1 - z0), ((x + x0) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, bev=bev, seg=seg)


def ycyl(name, r, y0, y1, x, z, mat, segs=16, r2=None, cap=True):
    return cyl(name, r, y1 - y0, (x, (y0 + y1) / 2, z), mat, axis='Y', segs=segs, r2=r2, cap=cap)


def yturn(name, prof, x, z, mat, segs=18):
    """Lathe around a line parallel to Y through (x, z): prof = [(r, y), ...]."""
    ob = lathe(name, prof, segs, mat, axis='Z')
    ob.data.transform(Matrix.Rotation(-PI / 2, 4, 'X'))
    ob.data.transform(Matrix.Translation((x, 0, z)))
    ob.data.update()
    return clean(ob)


def side_plate(name, outline_yz, x0, x1, mat, bev=0.0008, seg=1, angle=35):
    """Extrude a side-view outline [(y, z)...] from x0 to x1."""
    return prism(name, outline_yz, 'X', x0, x1, mat, bev=bev, seg=seg, smooth_angle=angle)


def screw(x, y, z, r, mat, axis='X', d=0.002, segs=10):
    return cyl('screw', r, d, (x, y, z), mat, axis=axis, segs=segs)


def ziptie(cy, cx, cz, w, h, mat, t=0.0014, width=0.0035, head=True):
    """Cable tie loop around a w x h section in the XZ plane at y = cy."""
    o = rrect(w + 2 * t, h + 2 * t, min(w, h) * 0.3, 3, cx, cz)
    i = rrect(w, h, min(w, h) * 0.28, 3, cx, cz)
    secs = []
    for y, ring_ in ((cy - width / 2, i), (cy - width / 2, o), (cy + width / 2, o), (cy + width / 2, i), (cy - width / 2, i)):
        secs.append([(a, y, b) for a, b in ring_])
    ob = loft('zip', secs, mat, smooth_angle=40)
    if head:
        hd = box('ziph', (0.005, 0.0055, 0.004), (cx + w / 2 + 0.002, cy, cz + h * 0.2), mat, bev=0.0005)
        ob = join([ob, hd], 'zip')
    return ob


def wrap_tape(y0, y1, sec, mat, turns=5, t=0.0012, name='tape'):
    """Tape wrap: overlapping slightly irregular bands around sections sec(y) -> [(x, z)...] outline."""
    secs = []
    n = turns * 2
    rnd = np.random.RandomState(int((y0 + 10) * 1000) % 9999)
    for k in range(n + 1):
        y = y0 + (y1 - y0) * k / n
        pts = sec(y)
        cx = sum(p[0] for p in pts) / len(pts)
        cz = sum(p[1] for p in pts) / len(pts)
        th = t * (1.0 if k % 2 else 0.45) * (1 + rnd.uniform(-0.2, 0.2))
        ring_ = []
        for (x, z) in pts:
            d = math.hypot(x - cx, z - cz) or 1
            ring_.append((x + (x - cx) / d * th, y + rnd.uniform(-0.0006, 0.0006), z + (z - cz) / d * th))
        secs.append(ring_)
    return loft(name, secs, mat, cap0=True, cap1=True, smooth_angle=30)


def conform(ob, start, end, mat, *, turns=4, t=0.0012, tilt=0.10, pred=None, name='wrap'):
    """Tape / cloth wound tightly around whatever `ob` (object or list) looks like between two points: bands of its own
    surface, pushed out along the normals. Follows any stock or grip shape."""
    a, b = V(start), V(end)
    ax = (b - a).normalized()
    ln = (b - a).length
    side = ax.cross(V((1, 0, 0)))
    side = side.normalized() if side.length > 0.1 else V((0, 0, 1))
    rnd = np.random.RandomState(int(abs(a.y * 7919 + a.z * 104729) * 1000) % 99991)
    bands = []
    src = ob if isinstance(ob, (list, tuple)) else [ob]
    for i in range(turns):
        t0 = ln * i / turns - (0.0 if i == 0 else ln / turns * 0.18)
        t1 = ln * (i + 1) / turns
        sg = tilt * (1 if i % 2 else -1) * rnd.uniform(0.6, 1.2)
        n = (ax + side * sg).normalized()
        th = t * (0.75 + 0.5 * (i % 2)) * rnd.uniform(0.9, 1.15)
        bm = bmesh.new()
        for s in src:
            bm.from_mesh(s.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
        for pt, sign in ((a + ax * t0, -1), (a + ax * t1, 1)):
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=pt, plane_no=n * sign, clear_outer=True, clear_inner=False)
        if pred is not None:
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if not pred(f.calc_center_median())], context='FACES')
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.normal_update()
        edge = [e for e in bm.edges if e.is_boundary]
        r = bmesh.ops.extrude_edge_only(bm, edges=edge)
        rim = {v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)}
        nrm = {v: v.normal.copy() for v in bm.verts}
        for v in bm.verts:
            if v not in rim:
                v.co += nrm[v] * th
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        for l in list(me.uv_layers):
            me.uv_layers.remove(l)
        for at in [x.name for x in me.attributes if x.name in ('custom_normal', 'sharp_edge', 'sharp_face')]:
            me.attributes.remove(me.attributes[at])
        o = link(bpy.data.objects.new(name, me))
        me.materials.clear()
        me.materials.append(mat)
        me.polygons.foreach_set('material_index', [0] * len(me.polygons))
        smooth(o, 50)
        bands.append(o)
    return join(bands, name)


def disc(name, r, x, y, z, mat, front=True, segs=20):
    """Flat disc in the XZ plane facing +Y (front) or -Y."""
    vs = [(x + r * math.cos(2 * PI * k / segs), y, z + r * math.sin(2 * PI * k / segs)) for k in range(segs)]
    me = bpy.data.meshes.new(name)
    f = list(range(segs))
    me.from_pydata(vs, [], [tuple(reversed(f)) if front else tuple(f)])
    o = link(bpy.data.objects.new(name, me))
    n = me.polygons[0].normal
    if (n.y > 0) != front:
        me.flip_normals()
    me.materials.append(mat)
    return o


def helix(x, z, y0, y1, r, turns, wire, mat, segs=6, per=14, name='coil'):
    n = int(turns * per)
    pts = [(x + r * math.cos(2 * PI * k / per), y0 + (y1 - y0) * k / n, z + r * math.sin(2 * PI * k / per)) for k in range(n + 1)]
    return tube(name, pts, wire, segs, mat, smooth_angle=70)


# ================================================================================================ source models
def source(uid, rot_z, length, *, keep=None, grade=None, tris=None, drop=None):
    """Import media/_downloads/obja/<uid>.glb, turn it to face +Y, scale its length to `length`, centre X, put its back
    end at y = 0 and its lowest point at z = 0. Returns the mesh objects by (original) name."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, uid + '.glb'))
    bpy.context.view_layer.update()
    new = [o for o in bpy.data.objects if o not in before]
    ms = [o for o in new if o.type == 'MESH' and (keep is None or keep(o))]
    R = Matrix.Rotation(math.radians(rot_z), 4, 'Z')
    for o in ms:
        w = o.matrix_world.copy()
        o.modifiers.clear()
        o.parent = None
        o.data = o.data.copy()
        o.matrix_world = Matrix.Identity(4)
        o.data.transform(R @ w)
        if o.data.uv_layers:
            o.data.uv_layers[0].name = 'src'
            for l in list(o.data.uv_layers)[1:]:
                o.data.uv_layers.remove(l)
        for a in list(o.data.color_attributes):
            o.data.color_attributes.remove(a)
    for o in new:
        if o not in ms:
            bpy.data.objects.remove(o, do_unlink=True)
    pts = np.concatenate([np.array([v.co[:] for v in o.data.vertices]) for o in ms])
    mn, mx = pts.min(0), pts.max(0)
    s = length / (mx[1] - mn[1])
    T = Matrix.Scale(s, 4) @ Matrix.Translation(V((-(mn[0] + mx[0]) / 2, -mn[1], -mn[2])))
    for o in ms:
        o.data.transform(T)
        o.data.update()
        for m in o.data.materials:
            _wire_source(m, grade)
    return {o.name: o for o in ms}


def _wire_source(m, grade=None):
    if m is None or m.get('wired'):
        return
    m['wired'] = 1
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type == 'TEX_IMAGE' and not n.inputs['Vector'].is_linked:
            u = nt.nodes.new('ShaderNodeUVMap')
            u.uv_map = 'src'
            nt.links.new(u.outputs['UV'], n.inputs['Vector'])
        if n.type == 'NORMAL_MAP':
            n.uv_map = 'src'
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    for n in nt.nodes:                                 # opaque: some sources export with an unused blend mode
        if n.type == 'BSDF_PRINCIPLED':
            for l in list(n.inputs['Alpha'].links):
                nt.links.remove(l)
            n.inputs['Alpha'].default_value = 1.0
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    nt.links.new(bsdf.outputs[0], out.inputs['Surface'])
    mt, bc = bsdf.inputs['Metallic'], bsdf.inputs['Base Color']
    base = bc.links[0].from_socket if bc.is_linked else tuple(bc.default_value)
    metal = mt.links[0].from_socket if mt.is_linked else mt.default_value
    if grade is not None:
        nb = NB(nt)
        rl = bsdf.inputs['Roughness']
        rough = rl.links[0].from_socket if rl.is_linked else rl.default_value
        base, rough, metal = grade(nb, base, rough, metal)
        nb.set(bsdf.inputs['Base Color'], base)
        nb.set(bsdf.inputs['Roughness'], rough)
        nb.set(bsdf.inputs['Metallic'], metal)
    MATINFO[m.name] = {'metal': metal, 'tint': 0.0, 'uv_weight': 1.0, 'bsdf': bsdf, 'base': base}


def lift(gain=1.0, gamma=1.0, sat=1.0, rmul=1.0, radd=0.0):
    """Grade for source textures: brighten the near-black finishes so a gun reads at third-person distance."""
    def g(nb, base, rough, metal):
        gm = nb.n('ShaderNodeGamma')
        nb.set(gm.inputs[0], base)
        gm.inputs[1].default_value = gamma
        hs = nb.n('ShaderNodeHueSaturation')
        hs.inputs['Saturation'].default_value = sat
        hs.inputs['Value'].default_value = gain
        nb.set(hs.inputs['Color'], gm.outputs[0])
        r = nb.math('ADD', nb.math('MULTIPLY', rough, rmul), radd, clamp=True)
        return hs.outputs[0], r, metal
    return g


def move(obs, v):
    for o in (obs.values() if isinstance(obs, dict) else obs):
        o.data.transform(Matrix.Translation(V(v)))
        o.data.update()


def loose_split(ob, pred, name):
    """Move the loose pieces of ob whose bounds satisfy pred((x0,x1),(y0,y1),(z0,z1)) into a new object."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    # weld by position so UV / normal seams don't split a piece
    key = {}
    parent = list(range(len(bm.verts)))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    bm.verts.ensure_lookup_table()
    for v in bm.verts:
        k = tuple(round(c * 20000) for c in v.co)
        if k in key:
            parent[find(v.index)] = find(key[k])
        else:
            key[k] = v.index
    for e in bm.edges:
        parent[find(e.verts[0].index)] = find(e.verts[1].index)
    bounds = {}
    for v in bm.verts:
        r = find(v.index)
        b = bounds.setdefault(r, [1e9, -1e9, 1e9, -1e9, 1e9, -1e9])
        for i in range(3):
            b[2 * i] = min(b[2 * i], v.co[i])
            b[2 * i + 1] = max(b[2 * i + 1], v.co[i])
    hit = {r for r, b in bounds.items() if pred((b[0], b[1]), (b[2], b[3]), (b[4], b[5]))}
    faces = {f.index for f in bm.faces if find(f.verts[0].index) in hit}
    bm.free()
    return face_split(ob, faces, name) if faces else None


def face_split(ob, faces, name):
    """Move the faces (set of indices) into a new object."""
    new = dup(ob, name)
    for o, inv in ((ob, False), (new, True)):
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.faces.ensure_lookup_table()
        kill = [f for f in bm.faces if (f.index in faces) != inv]
        bmesh.ops.delete(bm, geom=kill, context='FACES')
        bm.to_mesh(o.data)
        bm.free()
        o.data.update()
    return new


def loose_info(ob):
    """Debug: bounds of the loose pieces."""
    res = []

    def pred(x, y, z):
        res.append((round(x[0], 3), round(x[1], 3), round(y[0], 3), round(y[1], 3), round(z[0], 3), round(z[1], 3)))
        return False
    loose_split(ob, pred, 'x')
    return res


def reduce(ob, tris):
    """Decimate to about `tris` triangles, then take the original's shading normals back."""
    n = tri_count(ob)
    if n <= tris:
        return ob
    src = dup(ob, 'nsrc')
    md = ob.modifiers.new('dec', 'DECIMATE')
    md.ratio = tris / n
    md.use_collapse_triangulate = True
    md.delimit = {'UV', 'SHARP'}
    dt = ob.modifiers.new('dt', 'DATA_TRANSFER')
    dt.object = src
    dt.use_loop_data = True
    dt.data_types_loops = {'CUSTOM_NORMAL'}
    dt.loop_mapping = 'POLYINTERP_NEAREST'
    apply_mods(ob)
    bpy.data.objects.remove(src, do_unlink=True)
    return ob


# ================================================================================================ assembling + baking
class Weapon:
    def __init__(self, name, tex=1024, orm=512, nrm=None, ao_dist=0.05):
        self.name, self.tex, self.orm, self.nrm, self.ao_dist = name, tex, orm, nrm or tex, ao_dist
        self.nodes, self.parent, self.pivot, self.empties = {}, {}, {}, []

    def add(self, node, *obs, parent=None, pivot=None):
        l = self.nodes.setdefault(node, [])
        for o in obs:
            if o is not None:
                l.extend(o if isinstance(o, (list, tuple)) else [o])
        if parent:
            self.parent[node] = parent
        if pivot:
            self.pivot[node] = V(pivot)
        return obs[0] if obs else None

    def empty(self, name, loc, parent=None):
        self.empties.append((name, V(loc), parent))
        if name == 'lefthand':                              # the older name, kept for existing code
            self.empties.append(('leftHandGrip', V(loc), parent))

    # ---------------------------------------------------------------------------------------------
    def _uv(self, obs):
        for o in obs:
            me = o.data
            at = me.uv_layers.new(name='atlas')
            if 'src' in me.uv_layers:
                a = np.empty(len(me.loops) * 2, np.float32)
                me.uv_layers['src'].data.foreach_get('uv', a)
                me.uv_layers['atlas'].data.foreach_set('uv', a)
            me.uv_layers.active = me.uv_layers['atlas']
            me.uv_layers['atlas'].active_render = True
            srcm = [bool(m and m.get('wired')) for m in me.materials]
            if not all(srcm):
                sq = bpy.data.images.get('__square__') or bpy.data.images.new('__square__', 64, 64)
                _bake_target([o], sq)
                for p in me.polygons:
                    p.select = not srcm[p.material_index]
                select_only([o], o)
                bpy.ops.object.mode_set(mode='EDIT')
                bpy.ops.mesh.select_mode(type='FACE')
                bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=0.004)
                bpy.ops.object.mode_set(mode='OBJECT')
        # Every group (one object's source islands, or its procedural ones) gets one density and its own far-away place:
        # scaling islands one by one, or leaving groups on top of each other, would make merge_overlap weld strangers
        # (it is only meant for the mirrored islands an artist stacked on purpose).
        gi = 0
        for o in obs:
            me = o.data
            nl, npoly = len(me.loops), len(me.polygons)
            co = np.empty(len(me.vertices) * 3, np.float32)
            me.vertices.foreach_get('co', co)
            co = co.reshape(-1, 3)
            vi = np.empty(nl, np.int32)
            me.loops.foreach_get('vertex_index', vi)
            d = me.uv_layers['atlas'].data
            uv = np.empty(nl * 2, np.float32)
            d.foreach_get('uv', uv)
            uv = uv.reshape(-1, 2)
            w = [MATINFO.get(m.name, {}).get('uv_weight', 1.0) if m else 1.0 for m in me.materials]
            wired = [bool(m and m.get('wired')) for m in me.materials]
            groups = {}
            for p in me.polygons:
                groups.setdefault(-1 if wired[p.material_index] else w[p.material_index], []).append(p)
            for key, polys in groups.items():
                a3 = a2 = 0.0
                loops = []
                for p in polys:
                    ls = range(p.loop_start, p.loop_start + p.loop_total)
                    loops.extend(ls)
                    a3 += p.area
                    q = uv[p.loop_start:p.loop_start + p.loop_total]
                    a2 += abs(float(np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1]))) / 2
                k = math.sqrt(a3 / max(a2, 1e-12)) * (1.0 if key == -1 else key)
                loops = np.array(loops)
                uv[loops] = uv[loops] * k + np.array([gi * 50.0, 0.0], np.float32)
                gi += 1
            d.foreach_set('uv', uv.ravel())
        select_only(obs, obs[0])
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=True, margin=3.0 / self.tex, margin_method='FRACTION', shape_method='CONCAVE', scale=True, merge_overlap=True)
        bpy.ops.object.mode_set(mode='OBJECT')

    def _bake(self, obs, kind, size, tag, samples=8, clear=True, img=None):
        sc = bpy.context.scene
        sc.cycles.samples = samples
        if img is None:
            img = L._img(f'{self.name}_{tag}', size)
        _bake_target(obs, img)
        select_only(obs, obs[0])
        t = time.time()
        kw = dict(type=kind, margin=10, use_clear=clear, target='IMAGE_TEXTURES')
        if kind == 'NORMAL':
            kw.update(normal_space='TANGENT')
        bpy.ops.object.bake(**kw)
        log(f'   bake {tag:7s} {size}px {time.time() - t:5.1f}s')
        return img

    def finish(self, exposure=1.0):
        t0 = time.time()
        SS = 2
        obs = {}
        glows = {}
        for node, parts in self.nodes.items():
            g = [p for p in parts if any(m and m.name.startswith('glow_') for m in p.data.materials)]
            b = [p for p in parts if p not in g]
            if b:
                for p in b:                     # joining a part with 'src' UVs and one without: keep the layer name
                    pass
                o = join(b, node + '_mesh')
                L._drop_empty_slots(o)
                obs[node] = o
            if g:
                glows[node] = join(g, node + '_glow')
        allobs = list(obs.values())
        self._uv(allobs)
        base = [o for n, o in obs.items() if not n.startswith('mk')]
        mk2 = [o for n, o in obs.items() if n.startswith('mk2')]
        mk3 = [o for n, o in obs.items() if n.startswith('mk3')]
        for g in glows.values():
            g.hide_render = True
        S = self.tex * SS
        # colour / metal through emission, roughness and normals natively. Tiers don't occlude or touch each other
        # except through the base, so each set is baked with the later sets hidden
        maps = {}
        for k, (kind, key, size, smp) in {'albedo': ('EMIT', 'base', S, 16), 'metal': ('EMIT', 'metal', S, 8), 'rough': ('ROUGHNESS', None, S, 16),
                                          'normal': ('NORMAL', None, S, 16), 'ao': ('AO', None, S // 2, 64)}.items():
            bpy.context.scene.world.light_settings.distance = self.ao_dist
            img = None
            for grp in (base, mk2, mk3):
                if not grp:
                    continue
                for o in allobs:
                    o.hide_render = not (o in grp or o in base)
                r = _emission_rewire(grp, key, (0.5, 0.5, 0.5) if key == 'base' else 0.0) if key else None
                img = self._bake(grp, kind, size, k, smp, clear=img is None, img=img)
                if r:
                    _emission_restore(r)
            maps[k] = img
        for o in allobs:
            o.hide_render = False
        # compose
        dn = lambda a, n: a if a.shape[0] == n else a.reshape(n, a.shape[0] // n, n, a.shape[0] // n, -1).mean(axis=(1, 3)).reshape(n, n, -1)
        up = lambda a, n: np.repeat(np.repeat(a, n // a.shape[0], 0), n // a.shape[0], 1)
        ao = _px(maps['ao'])[..., :1]
        alb = _px(maps['albedo'])[..., :3] * exposure
        alb = alb * (0.62 + 0.38 * (ao if ao.shape[0] == S else up(ao, S)))
        alb = dn(alb, self.tex)
        rgba = np.ones((self.tex, self.tex, 4), np.float32)
        rgba[..., :3] = _lin2srgb(alb)
        orm = np.ones((self.orm, self.orm, 4), np.float32)
        orm[..., 0:1] = dn(ao, self.orm)
        orm[..., 1:2] = np.clip(dn(_px(maps['rough'])[..., :1], self.orm), 0.05, 1)
        orm[..., 2:3] = np.clip(dn(_px(maps['metal'])[..., :1], self.orm), 0, 1)
        nm = _px(maps['normal'])[..., :3] * 2 - 1
        nm = dn(nm, self.nrm)
        nm /= np.maximum(np.linalg.norm(nm, axis=-1, keepdims=True), 1e-5)
        nrgba = np.ones((self.nrm, self.nrm, 4), np.float32)
        nrgba[..., :3] = nm * 0.5 + 0.5
        pa = _save_png(rgba, os.path.join(WORK, f'{self.name}_albedo.png'), alpha=False)
        po = _save_png(orm, os.path.join(WORK, f'{self.name}_orm.png'), alpha=False)
        pn = _save_png(nrgba, os.path.join(WORK, f'{self.name}_normal.png'), alpha=False)
        mat = L.build_final_material(self.name, pa, po, False)
        nt = mat.node_tree
        ni = bpy.data.images.load(pn)
        ni.colorspace_settings.name = 'Non-Color'
        tn = nt.nodes.new('ShaderNodeTexImage')
        tn.image = ni
        nn = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(tn.outputs[0], nn.inputs['Color'])
        bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        nt.links.new(nn.outputs[0], bs.inputs['Normal'])
        mat.use_backface_culling = True
        for o in allobs:
            o.data.materials.clear()
            o.data.materials.append(mat)
            o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))
            L._only_atlas_uv(o)
        # node tree: empties carry the names the game looks up, meshes hang below them (quantisation then never
        # touches the transform of an animated node)
        root = link(bpy.data.objects.new(self.name, None))
        ne = {}
        names = list(dict.fromkeys(list(obs) + list(glows) + list(self.pivot)))
        for n in names:
            if n == 'body':
                ne[n] = root
                continue
            ne[n] = link(bpy.data.objects.new(n, None))
        for n in names:
            pv = self.pivot.get(n, V((0, 0, 0)))
            par = self.parent.get(n)
            if n != 'body':
                ne[n].parent = ne[par] if par else root
                ne[n].location = pv - (self.pivot.get(par, V((0, 0, 0))) if par else V((0, 0, 0)))
            for d in (obs, glows):
                if n in d:
                    d[n].data.transform(Matrix.Translation(-pv))
                    d[n].parent = ne[n]
        for n, loc, par in self.empties:
            e = link(bpy.data.objects.new(n, None))
            e.parent = ne[par] if par else root
            e.location = loc - (self.pivot.get(par, V((0, 0, 0))) if par else V((0, 0, 0)))
        tris = {n: tri_count(o) for n, o in obs.items()}
        select_only([o for o in bpy.context.scene.objects if o.type in ('EMPTY', 'MESH')], root)
        bpy.ops.export_scene.gltf(filepath=os.path.join(RAW, self.name + '.glb'), export_format='GLB', use_selection=True, export_apply=True,
                                  export_yup=True, export_texcoords=True, export_normals=True, export_materials='EXPORT', export_image_format='AUTO',
                                  export_animations=False, export_extras=False)
        log(f'{self.name}: {tris} = {sum(tris.values())} tris, {time.time() - t0:.0f}s')
        return tris
