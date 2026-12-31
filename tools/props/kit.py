"""
Prop kits (Blender 5.2, headless): many props baked together into ONE texture atlas and exported as one GLB of named nodes,
so the game can merge or instance them with a single material.

    blender -b --factory-startup -P tools/props/build_kit.py -- dress room objA objB

Node names (three.js keeps them): `<item>` static mesh in the atlas, `<item>__L` faces that use the printed-label atlas
(public/textures/dressing/labels.webp, see labels.mjs), `<item>__<part>` an empty at the part's pivot whose children are
`<item>__<part>__A` / `__L`, `<item>__<lamp>__E` a plain mesh the game gives an emissive material.
Atlas maps: albedo RGBA (alpha = per-instance tint mask), ORM (R = AO, G = roughness, B = metalness), tangent-space normal
(baked bevels, bumps and the scanned assets' own normal maps).
Sources: procedural materials below + Poly Haven models (CC0, fetch.py).
"""
import bpy, bmesh, math, os, time, json, random
import numpy as np
from mathutils import Vector, Matrix, Euler
import lib
from lib import NB, MATINFO, col

HERE = os.path.dirname(os.path.abspath(__file__))
PH = os.path.join(HERE, '_downloads')
LABELS = json.load(open(os.path.join(lib.PROJECT, 'src', 'world', 'dressing', 'labels.json')))
LSIZE = 2048.0
pi = math.pi


# ------------------------------------------------------------------------------------------------ materials
def M(name, color, rough=0.5, metal=0.0, *, var=0.10, scale=9.0, wear=0.0, wear_col='#a9a7a0', wear_metal=0.9, dirt=0.35,
      dirt_col='#4d4336', bump=0.0, bump_scale=180.0, bevel=0.0035, tint=0.0, w=1.0, stripes=None, dust=0.0, stain=0.0,
      stain_col='#5b3a22', color2=None, weave=0.0):
    """Layered painted-surface material: tonal variation, dirt in the creases (AO), worn edges (bevel normal vs geometry
    normal), dust on top faces, stains, rounded edges and bump in the normal map."""
    m, nt = lib.new_material(name)
    if nt is None:
        return m
    nb = NB(nt)
    geo = nb.n('ShaderNodeNewGeometry')
    bev = nb.n('ShaderNodeBevel')
    bev.samples = 6
    bev.inputs['Radius'].default_value = bevel
    base = nb.n('ShaderNodeRGB')
    base.outputs[0].default_value = (*col(color), 1.0)
    cur = base.outputs[0]
    if color2 is not None:
        cur = nb.mix(nb.ramp(nb.noise(scale * 0.6, 4.0, 0.6), 0.0, 1.0, 0.4, 0.62), cur, col(color2))
    if stripes is not None:
        ax, period, duty, c2 = stripes
        xyz = nb.xyz()
        coord = xyz[ax] if not isinstance(ax, tuple) else nb.math('ADD', xyz[ax[0]], xyz[ax[1]])
        fr = nb.math('FRACT', nb.math('ADD', nb.math('DIVIDE', coord, period), 100.0))
        cur = nb.mix(nb.math('LESS_THAN', fr, duty), cur, col(c2))
    n1 = nb.noise(scale, 6.0, 0.62)
    cur = nb.mix(1.0, cur, nb.math('ADD', 1.0, nb.math('MULTIPLY', nb.math('SUBTRACT', n1, 0.5), var * 3.0)), 'MULTIPLY')
    r = nb.math('ADD', rough, nb.math('MULTIPLY', nb.math('SUBTRACT', nb.noise(scale * 3.1, 4.0, 0.6), 0.5), 0.22), clamp=True)
    mt = metal
    tn = tint
    if stain > 0:
        s = nb.math('MULTIPLY', nb.ramp(nb.noise(2.6, 5.0, 0.65), 0.0, 1.0, 0.54, 0.66), stain, clamp=True)
        cur = nb.mix(s, cur, col(stain_col))
        r = nb.mixf(s, r, 0.85)
    if dirt > 0:
        ao = nb.n('ShaderNodeAmbientOcclusion')
        ao.samples = 8
        ao.inputs['Distance'].default_value = 0.12
        d = nb.math('MULTIPLY', nb.ramp(ao.outputs['AO'], 1.0, 0.0, 0.25, 0.95), nb.math('ADD', 0.35, n1), clamp=True)
        d = nb.math('MULTIPLY', d, dirt, clamp=True)
        cur = nb.mix(d, cur, col(dirt_col))
        r = nb.mixf(d, r, 0.88)
    if dust > 0:
        nz = nb.n('ShaderNodeSeparateXYZ')
        nb.set(nz.inputs[0], geo.outputs['Normal'])
        u = nb.math('MULTIPLY', nb.ramp(nz.outputs[2], 0.0, 1.0, 0.55, 0.95), nb.math('MULTIPLY', nb.ramp(n1, 0.2, 1.0, 0.35, 0.65), dust), clamp=True)
        cur = nb.mix(u, cur, col('#9c8f7c'))
        r = nb.mixf(u, r, 0.92)
    if wear > 0:
        dt = nb.n('ShaderNodeVectorMath')
        dt.operation = 'DOT_PRODUCT'
        nb.set(dt.inputs[0], bev.outputs['Normal'])
        nb.set(dt.inputs[1], geo.outputs['Normal'])
        e = nb.ramp(dt.outputs['Value'], 1.0, 0.0, 0.90, 0.995)
        e = nb.math('MULTIPLY', e, nb.ramp(nb.noise(22.0, 5.0, 0.7), 0.0, 1.0, 0.62 - 0.3 * wear, 0.72 - 0.2 * wear), clamp=True)
        ch = nb.ramp(nb.noise(13.0, 6.0, 0.72), 0.0, 1.0, 0.74 - 0.08 * wear, 0.76 - 0.08 * wear)
        e = nb.math('MAXIMUM', e, nb.math('MULTIPLY', ch, wear))
        cur = nb.mix(e, cur, col(wear_col))
        r = nb.mixf(e, r, 0.42)
        mt = nb.mixf(e, metal, wear_metal)
        if tint:
            tn = nb.mixf(e, tint, 0.0)
    bsdf = nb.n('ShaderNodeBsdfPrincipled')
    nb.set(bsdf.inputs['Base Color'], cur)
    nb.set(bsdf.inputs['Roughness'], r)
    nb.set(bsdf.inputs['Metallic'], mt)
    nrm = bev.outputs['Normal']
    if bump > 0 or weave > 0:
        bn = nb.n('ShaderNodeBump')
        bn.inputs['Strength'].default_value = min(1.0, bump + weave)
        bn.inputs['Distance'].default_value = 0.004
        if weave > 0:
            xyz = nb.xyz()
            f = 2 * pi / 0.012
            h = nb.math('MULTIPLY', nb.math('SINE', nb.math('MULTIPLY', nb.math('ADD', xyz[0], xyz[2]), f)), nb.math('SINE', nb.math('MULTIPLY', nb.math('SUBTRACT', xyz[1], xyz[2]), f)))
            h = nb.math('ADD', nb.math('MULTIPLY', h, 0.12), nb.noise(14.0, 4.0, 0.6))
        else:
            h = nb.noise(bump_scale, 3.0, 0.6)
        nb.set(bn.inputs['Height'], h)
        nb.set(bn.inputs['Normal'], nrm)
        nrm = bn.outputs['Normal']
    nb.set(bsdf.inputs['Normal'], nrm)
    out = nb.n('ShaderNodeOutputMaterial')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    MATINFO[m.name] = {'metal': mt, 'tint': tn, 'uv_weight': w, 'bsdf': bsdf, 'base': cur}
    return m


_plain = {}
def plain(name, color='#ffffff'):
    """Flat material for faces that never reach the atlas (labels, lamps)."""
    if name not in _plain or name not in bpy.data.materials:
        m = bpy.data.materials.new(name)
        nt = lib._nt(m)
        b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if b:
            b.inputs['Base Color'].default_value = (*col(color), 1)
        _plain[name] = m
    return _plain[name]


# ------------------------------------------------------------------------------------------------ geometry helpers
def V3(*a):
    return Vector(a)


def box(size, loc=(0, 0, 0), mat=None, bev=0.0, rot=(0, 0, 0), seg=1):
    return lib.box('b', size, loc, mat, bev, seg, rot)


def cyl(r, h, loc=(0, 0, 0), mat=None, axis='Z', segs=14, r2=None, rot=(0, 0, 0)):
    return lib.cyl('c', r, h, loc, mat, axis, segs, r2, rot)


def tube(pts, r, mat=None, segs=6, closed=False, fil=0.0):
    p = [Vector(q) for q in pts]
    if fil > 0:
        p = lib.fillet(p, fil, 2)
    ob = lib.tube('t', p, r, segs, mat, closed=closed)
    n = len(p) + (1 if closed else 0)
    if len(ob.data.vertices) == n * segs:
        L = [0.0]
        for a, b in zip(p, p[1:] + ([p[0]] if closed else [])):
            L.append(L[-1] + (b - a).length)

        def uv(f):
            idx = list(f.vertices)
            ks = [i % segs for i in idx]
            if len({i // segs for i in idx}) == 1:      # cap
                return [(100 + math.cos(k * 2 * pi / segs) * r, math.sin(k * 2 * pi / segs) * r) for k in ks]
            wrap = 0 in ks and segs - 1 in ks
            return [((segs if (wrap and k == 0) else k) * 2 * pi * r / segs, L[i // segs]) for i, k in zip(idx, ks)]
        _author_uv(ob, uv)
    return ob


def lathe(prof, segs, mat=None, loc=(0, 0, 0), rot=(0, 0, 0), axis='Z', cap=True):
    return lib.lathe('l', prof, segs, mat, axis, loc, rot, cap)


def _author_uv(ob, uv_of_loop):
    """Authored UVs (layer 'src') that the atlas keeps as islands instead of a smart projection."""
    me = ob.data
    lay = me.uv_layers.get('src') or me.uv_layers.new(name='src')
    for p in me.polygons:
        for li, uv in zip(p.loop_indices, uv_of_loop(p)):
            lay.data[li].uv = uv
    _keep(ob)


def _keep(ob):
    at = ob.data.attributes.get('kuv') or ob.data.attributes.new('kuv', 'INT', 'FACE')
    at.data.foreach_set('value', np.ones(len(ob.data.polygons), np.int32))


def sheet(nx, ny, fn, mat=None, thick=0.0, smooth=60):
    """Grid surface (i, j in 0..1) -> fn(u, v) = (x, y, z); optional thickness."""
    vs, fs = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            vs.append(fn(i / nx, j / ny))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new('sheet')
    me.from_pydata([tuple(v) for v in vs], [], fs)
    me.update()
    ob = lib.link(bpy.data.objects.new('sheet', me))
    if mat is not None:
        me.materials.append(mat)
    P = [Vector(v) for v in vs]
    lu = sum((P[(ny // 2) * (nx + 1) + i + 1] - P[(ny // 2) * (nx + 1) + i]).length for i in range(nx)) or 1
    lv = sum((P[(j + 1) * (nx + 1) + nx // 2] - P[j * (nx + 1) + nx // 2]).length for j in range(ny)) or 1
    _author_uv(ob, lambda p: [((i % (nx + 1)) / nx * lu, (i // (nx + 1)) / ny * lv) for i in p.vertices])
    if thick > 0:
        md = ob.modifiers.new('s', 'SOLIDIFY')
        md.thickness = thick
        md.offset = -1
        lib.apply_mods(ob)
    lib.smooth(ob, smooth)
    return ob


def label(key, w, h, loc=(0, 0, 0), rot=(0, 0, 0), sub=(0, 0, 1, 1), nx=1, ny=1, fn=None):
    """Printed face from the label atlas, facing -Y (front), centred on loc. fn(x, z) -> (dx, dy, dz) bends it."""
    x0, y0, rw, rh = LABELS[key]
    vs, fs, uv = [], [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            x, z = (u - 0.5) * w, (v - 0.5) * h
            d = fn(x, z) if fn else (0, 0, 0)
            vs.append((x + d[0], d[1], z + d[2]))
            su, sv = sub[0] + (sub[2] - sub[0]) * u, sub[1] + (sub[3] - sub[1]) * v
            uv.append(((x0 + 1 + su * (rw - 2)) / LSIZE, 1 - (y0 + 1 + (1 - sv) * (rh - 2)) / LSIZE))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    return _label_obj(vs, fs, uv, loc, rot)


def label_wrap(key, r, h, segs=14, loc=(0, 0, 0), rot=(0, 0, 0), r2=None, arc=2 * pi):
    """Label wrapped round a cylinder (can, bottle)."""
    x0, y0, rw, rh = LABELS[key]
    vs, fs, uv = [], [], []
    r2 = r if r2 is None else r2
    for j in range(2):
        for i in range(segs + 1):
            a = -pi / 2 - arc / 2 + arc * i / segs
            rr = r if j == 0 else r2
            vs.append((math.cos(a) * rr, math.sin(a) * rr, (j - 0.5) * h))
            uv.append(((x0 + 1 + i / segs * (rw - 2)) / LSIZE, 1 - (y0 + 1 + (1 - j) * (rh - 2)) / LSIZE))
    for i in range(segs):
        fs.append((i, i + 1, i + segs + 2, i + segs + 1))
    ob = _label_obj(vs, fs, uv, loc, rot)
    lib.smooth(ob, 60)
    return ob


def _label_obj(vs, fs, uv, loc, rot):
    me = bpy.data.meshes.new('label')
    me.from_pydata([tuple(v) for v in vs], [], fs)
    lay = me.uv_layers.new(name='atlas')
    for lp in me.loops:
        lay.data[lp.index].uv = uv[lp.vertex_index]
    me.materials.append(plain('labels'))
    ob = lib.link(bpy.data.objects.new('label', me))
    lib.xform(ob, loc, rot)
    ob['label'] = 1
    return ob


def ph(mid, tris=None, keep=None, height=None, size=None, recolor=None, front=0.0, tint=False, w=1.0, centre=True):
    """Import a Poly Haven model, join, put its base centre on the origin, decimate to about `tris` triangles."""
    obs = lib.import_gltf(os.path.join(PH, mid, f'{mid}.gltf'), keep=keep)
    ob = lib.join(obs, mid)
    lib._drop_empty_slots(ob)
    co = np.empty(len(ob.data.vertices) * 3, np.float32)
    ob.data.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    mn, mx = co.min(0), co.max(0)
    if centre:
        ob.data.transform(Matrix.Translation((-(mn[0] + mx[0]) / 2, -(mn[1] + mx[1]) / 2, -mn[2])))
    d = mx - mn
    if height:
        s = height / d[2]
        ob.data.transform(Matrix.Diagonal((s, s, s, 1)))
        d = d * s
    if size:
        ob.data.transform(Matrix.Diagonal((size[0] / d[0], size[1] / d[1], size[2] / d[2], 1)))
    if front:
        ob.data.transform(Matrix.Rotation(front, 4, 'Z'))
    n = lib.tri_count(ob)
    if tris and n > tris:
        lib.decimate(ob, tris / n)
    _keep(ob)
    lib.log(f'{mid}: {n} -> {lib.tri_count(ob)} tris, size {[round(float(x), 2) for x in d]}')
    for m in ob.data.materials:
        inf = MATINFO.setdefault(m.name, {'metal': 0.0, 'tint': 0.0, 'uv_weight': 1.0})
        inf['uv_weight'] = w
        if recolor is not None:
            nt = m.node_tree
            bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
            bc = bsdf.inputs['Base Color']
            nb = NB(nt)
            src = bc.links[0].from_socket if bc.is_linked else tuple(bc.default_value)[:3]
            if recolor[0] == 'grey':          # desaturate, then multiply
                hs = nb.n('ShaderNodeHueSaturation')
                hs.inputs['Saturation'].default_value = 0.0
                hs.inputs['Value'].default_value = recolor[2] if len(recolor) > 2 else 1.0
                nb.set(hs.inputs['Color'], src)
                src = hs.outputs['Color']
                rgb = col(recolor[1])
            else:
                rgb = col(recolor)
            mixed = nb.mix(1.0, src, rgb, 'MULTIPLY')
            nt.links.new(mixed, bc)
            inf['base'] = mixed
        if tint:
            inf['tint'] = 1.0
    return ob


def move(ob, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    if isinstance(scale, (int, float)):
        scale = (scale,) * 3
    return lib.xform(ob, loc, rot, scale)


def dup(ob, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    o = lib.dup(ob)
    if ob.get('label'):
        o['label'] = 1
    return move(o, loc, rot, scale)


def _fill(img, mask):
    """Push-pull fill of the unused texels, so mip-maps stay clean and the image compresses well."""
    lv = [(img * mask[..., None], mask.astype(np.float32))]
    while lv[-1][0].shape[0] > 1:
        c, w = lv[-1]
        h = c.shape[0] // 2
        c2 = c.reshape(h, 2, h, 2, -1).sum((1, 3))
        w2 = w.reshape(h, 2, h, 2).sum((1, 3))
        n = np.maximum(w2, 1e-6)[..., None]
        lv.append((c2 / n * (w2 > 0)[..., None], (w2 > 0).astype(np.float32)))
    out = lv[-1][0]
    for c, w in reversed(lv[:-1]):
        up = out.repeat(2, 0).repeat(2, 1)
        out = np.where(w[..., None] > 0, c, up)
    return out


# ------------------------------------------------------------------------------------------------ kit
class Item:
    def __init__(self, kit, name, w):
        self.kit, self.name, self.w = kit, name, w

    def _put(self, node, obs, w=None, pivot=None, apart=None):
        for o in obs:
            if o is None:
                continue
            if isinstance(o, (list, tuple)):
                self._put(node, o, w, pivot, apart)
                continue
            kind = 'L' if o.get('label') else 'A'
            self.kit.entries.append(dict(item=self.name, node=node, ob=o, kind=kind, w=w or self.w, pivot=pivot, apart=apart))

    def add(self, *obs, w=None):
        self._put('', obs, w)
        return self

    def part(self, name, pivot, *obs, w=None, apart=None):
        """Moving part with its own pivot; apart = offset it is baked at (so hidden insides are not black)."""
        self._put(name, obs, w, Vector(pivot), apart)
        return self

    def lamp(self, name, *obs):
        for o in obs:
            self.kit.entries.append(dict(item=self.name, node=name, ob=o, kind='E', w=1, pivot=None, apart=None))
        return self


class Kit:
    def __init__(self, name, tex=2048, orm=1024, nrm=1024, margin=5):
        self.name, self.tex, self.orm, self.nrm, self.margin = name, tex, orm, nrm, margin
        self.entries = []
        self.order = []

    def item(self, name, w=1.0):
        self.order.append(name)
        lib.log('item', name)
        return Item(self, name, w)

    def finish(self):
        t0 = time.time()
        # 1. one object per node; atlas nodes are laid out apart, joined, unwrapped and baked together
        nodes = {}
        for e in self.entries:
            nodes.setdefault((e['item'], e['node'], e['kind']), []).append(e)
        atlas, other = [], []
        cell = {n: i for i, n in enumerate(self.order)}
        cols = 9
        for (item, node, kind), es in nodes.items():
            nm = '__'.join([x for x in (item, node, '' if (kind == 'A' and not node) else kind) if x])
            ob = lib.join([e['ob'] for e in es], nm)
            ob.name = nm
            pv = es[0]['pivot'] or Vector((0, 0, 0))
            rec = dict(ob=ob, name=nm, item=item, node=node, kind=kind, pivot=pv, w=es[0]['w'])
            if kind == 'A':
                lib._drop_empty_slots(ob)
                i = cell[item]
                off = Vector(((i % cols) * 7.0, (i // cols) * 7.0, 0))
                ap = es[0]['apart']
                if ap:
                    off = off + Vector(ap)
                rec['off'] = off
                ob.data.transform(Matrix.Translation(off))
                me = ob.data
                at = me.attributes.get('pid') or me.attributes.new('pid', 'INT', 'FACE')
                at.data.foreach_set('value', np.full(len(me.polygons), len(atlas), np.int32))
                aw = me.attributes.get('pw') or me.attributes.new('pw', 'FLOAT', 'FACE')
                mw = [MATINFO.get(m.name, {}).get('uv_weight', 1.0) if m else 1.0 for m in me.materials] or [1.0]
                aw.data.foreach_set('value', np.array([mw[min(p.material_index, len(mw) - 1)] * rec['w'] for p in me.polygons], np.float32))
                atlas.append(rec)
            else:
                other.append(rec)
        tris = {}
        for r in atlas + other:
            tris[r['item']] = tris.get(r['item'], 0) + lib.tri_count(r['ob'])
        big = lib.join([r['ob'] for r in atlas], self.name)
        lib._drop_empty_slots(big)
        lib.log(f'{self.name}: {len(self.order)} items, {len(atlas)} atlas nodes, {lib.tri_count(big)} tris, {len(big.data.materials)} materials, joined {time.time() - t0:.0f}s')
        self._unwrap(big)
        lib.log(f'unwrapped {time.time() - t0:.0f}s')
        self._bake(big)
        lib.log(f'baked {time.time() - t0:.0f}s')
        # 2. split the joined mesh again by pid
        mat = self._material()
        me = big.data
        pid = np.empty(len(me.polygons), np.int32)
        me.attributes['pid'].data.foreach_get('value', pid)
        me.materials.clear()
        for i in range(len(atlas)):
            me.materials.append(bpy.data.materials.new(f'__pid{i}'))
        me.polygons.foreach_set('material_index', pid)
        me.update()
        lib.select_only([big], big)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.separate(type='MATERIAL')
        bpy.ops.object.mode_set(mode='OBJECT')
        out = []
        for ob in [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('__pid')]:
            i = int(ob.data.materials[0].name[5:])
            r = atlas[i]
            ob.data.transform(Matrix.Translation(-r['off'] - r['pivot']))
            ob.data.materials.clear()
            ob.data.materials.append(mat)
            for p in ob.data.polygons:
                p.material_index = 0
            lib._only_atlas_uv(ob)
            for a in ('pid', 'pw', 'kuv'):
                if a in ob.data.attributes:
                    ob.data.attributes.remove(ob.data.attributes[a])
            r['ob'] = ob
            out.append(r)
        for r in other:
            r['ob'].data.transform(Matrix.Translation(-r['pivot']))
            if r['kind'] == 'E':
                r['ob'].data.materials.clear()
                r['ob'].data.materials.append(plain('lamp'))
            out.append(r)
        # 3. empties at pivots, names, export
        piv = {}
        objs = []
        for r in out:
            ob = r['ob']
            ob.name = '__tmp'
        for r in out:
            ob = r['ob']
            ob.name = r['name']
            ob.data.name = r['name']
            if r['node'] and r['kind'] != 'E':
                k = f"{r['item']}__{r['node']}"
                if k not in piv:
                    em = bpy.data.objects.new(k, None)
                    lib.link(em)
                    em.location = r['pivot']
                    piv[k] = em
                    objs.append(em)
                ob.parent = piv[k]
            objs.append(ob)
        path = os.path.join(lib.OUT, f'kit_{self.name}.glb')
        lib.select_only(objs, objs[0])
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_texcoords=True,
                                  export_normals=True, export_materials='EXPORT', export_image_format='AUTO', export_cameras=False, export_lights=False,
                                  export_extras=False, export_animations=False, export_skins=False, export_morph=False, export_vertex_color='NONE')
        lib.webpify(path, q_color=84, q_data=84)
        import subprocess         # quantised + meshopt-compressed geometry (the loader has the decoder)
        subprocess.run(['npx', '--yes', '@gltf-transform/cli@4.5.1', 'meshopt', path, path, '--level', 'medium'], check=True, stdout=subprocess.DEVNULL)
        lib.log(f'{path}: {os.path.getsize(path) / 1024:.0f} KB, {time.time() - t0:.0f}s')
        lib.log('TRIS ' + ' '.join(f'{k}:{v}' for k, v in tris.items()))

    # -------------------------------------------------------------------------------------------
    def _unwrap(self, ob):
        me = ob.data
        for l in list(me.uv_layers):
            if l.name == 'atlas':
                me.uv_layers.remove(l)
        atlas = me.uv_layers.new(name='atlas')
        me.uv_layers.active = atlas
        atlas.active_render = True
        sq = bpy.data.images.new('__square__', 64, 64)
        lib._bake_target([ob], sq)
        lib.select_only([ob], ob)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0005, scale_to_bounds=False)
        # per-face density: islands -> scale by weight * sqrt(area3d / areaUV)
        bpy.ops.object.mode_set(mode='OBJECT')
        n = len(me.polygons)
        ku = np.zeros(n, np.int32)
        if 'kuv' in me.attributes and 'src' in me.uv_layers:
            me.attributes['kuv'].data.foreach_get('value', ku)
            src, dst = me.uv_layers['src'], me.uv_layers['atlas']
            for p in me.polygons:
                if ku[p.index]:
                    for li in p.loop_indices:
                        dst.data[li].uv = src.data[li].uv
        pw = np.empty(n, np.float32)
        me.attributes['pw'].data.foreach_get('value', pw)
        bm = bmesh.new()
        bm.from_mesh(me)
        uvl = bm.loops.layers.uv['atlas']
        bm.faces.ensure_lookup_table()
        seen = np.zeros(n, bool)
        for f0 in bm.faces:
            if seen[f0.index]:
                continue
            isl, q = [], [f0]
            seen[f0.index] = True
            while q:
                f = q.pop()
                isl.append(f)
                for lp in f.loops:
                    for lk in lp.link_loops:
                        g = lk.face
                        if seen[g.index]:
                            continue
                        if (lk[uvl].uv - lp.link_loop_next[uvl].uv).length < 1e-6 and (lk.link_loop_next[uvl].uv - lp[uvl].uv).length < 1e-6:
                            seen[g.index] = True
                            q.append(g)
            a3 = a2 = ww = 0.0
            for f in isl:
                a = f.calc_area()
                a3 += a
                ww += a * pw[f.index]
                uvs = [l[uvl].uv for l in f.loops]
                s = 0.0
                for k in range(len(uvs)):
                    p, r = uvs[k], uvs[(k + 1) % len(uvs)]
                    s += p.x * r.y - r.x * p.y
                a2 += abs(s) / 2
            k = math.sqrt(a3 / max(a2, 1e-12)) * (ww / max(a3, 1e-12))
            c = isl[0].loops[0][uvl].uv.copy()
            for f in isl:
                for l in f.loops:
                    l[uvl].uv = (l[uvl].uv - c) * k
        bm.to_mesh(me)
        bm.free()
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=True, margin=self.margin / self.tex, shape_method='CONCAVE', scale=True, margin_method='FRACTION')
        bpy.ops.object.mode_set(mode='OBJECT')

    def _bake(self, ob):
        lib.select_only([ob], ob)
        im = {}
        mg = self.margin
        im['albedo'] = lib._img('k_albedo', self.tex)
        r = lib._emission_rewire([ob], 'base', (0.5, 0.5, 0.5))
        lib._bake([ob], 'EMIT', im['albedo'], samples=24, margin=mg)
        lib._emission_restore(r)
        im['rough'] = lib._img('k_rough', self.orm)
        lib._bake([ob], 'ROUGHNESS', im['rough'], samples=8, margin=mg)
        for key in ('metal', 'tint'):
            r = lib._emission_rewire([ob], key)
            im[key] = lib._img(f'k_{key}', self.orm if key == 'metal' else self.tex)
            lib._bake([ob], 'EMIT', im[key], samples=8, margin=mg)
            lib._emission_restore(r)
        im['nrm'] = lib._img('k_nrm', self.nrm)
        sc = bpy.context.scene
        sc.render.bake.normal_space = 'TANGENT'
        lib._bake([ob], 'NORMAL', im['nrm'], samples=24, margin=mg)
        bpy.ops.mesh.primitive_plane_add(size=400, location=(30, 30, -0.002))
        gp = bpy.context.active_object
        try:
            sc.world.light_settings.distance = 0.6
        except Exception:
            pass
        lib.select_only([ob], ob)
        im['ao'] = lib._img('k_ao', self.orm)
        lib._bake([ob], 'AO', im['ao'], samples=48, margin=mg)
        bpy.data.objects.remove(gp, do_unlink=True)
        r = lib._emission_rewire([ob], '__none__', 1.0)
        im['mask'] = lib._img('k_mask', self.tex)
        lib._bake([ob], 'EMIT', im['mask'], samples=1, margin=mg)
        lib._emission_restore(r)
        mask = lib._px(im['mask'])[..., 0] > 0.5
        lib.log(f'atlas coverage {mask.mean() * 100:.0f}%')
        self.mask = mask
        ao = lib._px(im['ao'])[..., 0]
        alb = lib._px(im['albedo'])[..., :3]
        alb = alb * (0.78 + 0.22 * lib._resize(ao, self.tex)[..., None]) * 0.96 + 0.03   # no crushed blacks in the game's contrasty grade
        rgba = np.ones((self.tex, self.tex, 4), np.float32)
        rgba[..., :3] = lib._lin2srgb(_fill(alb, mask))
        rgba[..., 3] = np.clip(lib._px(im['tint'])[..., 0], 0, 1)
        orm = np.ones((self.orm, self.orm, 4), np.float32)
        orm[..., 0] = 0.3 + 0.7 * ao
        orm[..., 1] = np.clip(lib._px(im['rough'])[..., 0], 0.05, 1)
        orm[..., 2] = np.clip(lib._px(im['metal'])[..., 0], 0, 1)
        nrm = lib._px(im['nrm']).copy()
        nrm[..., 3] = 1
        lo = mask[::self.tex // self.orm, ::self.tex // self.orm]
        orm[..., :3] = _fill(orm[..., :3], lo)
        nrm[~mask[::self.tex // self.nrm, ::self.tex // self.nrm], :3] = (0.5, 0.5, 1.0)
        W = os.path.join(HERE, '_work')
        os.makedirs(W, exist_ok=True)
        self.pa = lib._save_png(rgba, os.path.join(W, f'kit_{self.name}_albedo.png'), alpha=True)
        self.po = lib._save_png(orm, os.path.join(W, f'kit_{self.name}_orm.png'), alpha=False)
        self.pn = lib._save_png(nrm, os.path.join(W, f'kit_{self.name}_nrm.png'), alpha=False)

    def _material(self):
        m = lib.build_final_material(f'kit_{self.name}', self.pa, self.po, True)
        nt = m.node_tree
        nb = NB(nt)
        im = bpy.data.images.load(self.pn)
        im.colorspace_settings.name = 'Non-Color'
        tn = nb.n('ShaderNodeTexImage')
        tn.image = im
        nm = nb.n('ShaderNodeNormalMap')
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
        return m
