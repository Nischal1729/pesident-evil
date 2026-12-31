"""
Cut-open variants of the baked vehicles (no new bake: they reuse the texture of the original, so only geometry ships).

    blender -b --factory-startup -P tools/props/variants.py

  car_open.glb          the hatchback with both front doors open, seats, dashboard and wheel inside
"""
import bpy, bmesh, math, os, subprocess, sys
from mathutils import Vector, Matrix
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'models', 'props')
pi = math.pi


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, name + '.glb'))
    ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
    ob.data.transform(ob.matrix_world); ob.matrix_world = Matrix(); ob.parent = None
    return ob


def bm_of(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data); return bm


def cut(bm, pts_normals, pred):
    """bisect the faces that pass `pred` with every (point, normal) plane"""
    for co, no in pts_normals:
        fs = [f for f in bm.faces if pred(f.calc_center_median(), f)]
        geom = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no, dist=1e-5)


def obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o


def split(bm, faces):
    """move faces into a new bmesh"""
    faces = list(faces); bm.faces.index_update()
    n = bm.copy()
    idx = {f.index for f in faces}
    n.faces.ensure_lookup_table()
    bmesh.ops.delete(n, geom=[f for f in n.faces if f.index not in idx], context='FACES')
    bmesh.ops.delete(bm, geom=list(faces), context='FACES')
    return n


def uv_near(ob, p):
    """atlas position of the surface point closest to p: gives boxes a plain colour of the same texture"""
    ok, co, no, fi = ob.closest_point_on_mesh(Vector(p))
    pl = ob.data.polygons[fi]; uv = ob.data.uv_layers.active.data
    s = Vector((0, 0))
    for li in pl.loop_indices: s += uv[li].uv
    return s / len(pl.loop_indices)


def paint(ob, uv):
    l = ob.data.uv_layers.active or ob.data.uv_layers.new(name='UVMap')
    for d in l.data: d.uv = uv
    return ob


def box(size, loc, uv, rot=(0, 0, 0), bev=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bev: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=2, affect='EDGES')
    o = obj('b', bm)
    from mathutils import Euler
    o.data.transform(Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4())
    return paint(o, uv)


def cyl(r, h, loc, uv, rot=(0, 0, 0), n=14, r2=None):
    from mathutils import Euler
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
    o = obj('c', bm); o.data.transform(Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4()); return paint(o, uv)


def torus(R, r, loc, uv, rot):
    from mathutils import Euler
    bm = bmesh.new(); vs = []
    for i in range(16):
        a = 2 * pi * i / 16; vs.append([bm.verts.new((math.cos(a) * (R + r * math.cos(b)), math.sin(a) * (R + r * math.cos(b)), r * math.sin(b))) for b in (0, pi / 2, pi, 3 * pi / 2)])
    for i in range(16):
        for k in range(4): bm.faces.new((vs[i][k], vs[(i + 1) % 16][k], vs[(i + 1) % 16][(k + 1) % 4], vs[i][(k + 1) % 4]))
    o = obj('t', bm); o.data.transform(Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4()); return paint(o, uv)


def tube(pts, r, uv, n=6):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 1; cu.resolution_u = 4
    s = cu.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for b, p in zip(s.bezier_points, pts): b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o); bpy.data.objects.remove(o)
    m = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(m)
    return paint(m, uv)


def join(obs, name):
    for o in obs:
        for i, l in enumerate(o.data.uv_layers): l.name = 'UVMap'
        o.data.materials.clear()
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = name
    return o


def smooth(o, ang=40):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(ang)); return o


def solid(o, t, uv):
    """thickness inwards; the new inner face and rim get a plain colour"""
    bm = bm_of(o); L = bm.loops.layers.uv.active
    src = list(bm.faces); c = sum((f.calc_center_median() for f in src), Vector()) / len(src); sx = 1 if c.x > 0 else -1
    r = bmesh.ops.duplicate(bm, geom=list(bm.verts) + list(bm.edges) + src)
    nv = [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]; nf = [e for e in r['geom'] if isinstance(e, bmesh.types.BMFace)]
    for v in nv: v.co.x -= sx * t
    bmesh.ops.reverse_faces(bm, faces=nf)
    vm = r['vert_map']
    for e in [e for e in bm.edges if len(e.link_faces) == 1 and e.link_faces[0] in src]:
        a, b = e.verts; f = e.link_faces[0]
        # keep winding consistent with the neighbour
        for l in f.loops:
            if l.edge == e: a, b = l.link_loop_next.vert, l.vert
        try: nf.append(bm.faces.new((a, b, vm[b], vm[a])))
        except ValueError: pass
    for f in nf:
        for l in f.loops: l[L].uv = uv
    bm.to_mesh(o.data); bm.free(); return o


def export(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    p = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_materials='NONE', export_yup=True, export_animations=False, export_normals=True, export_texcoords=True)
    subprocess.run(['npx', '--yes', '@gltf-transform/cli@4.5.1', 'meshopt', p, p, '--level', 'medium'], check=True, stdout=subprocess.DEVNULL)
    print('[variants]', name, [tuple(round(v, 3) for v in o.location) for o in objs]); print('[variants]', name, [(o.name, len(o.data.polygons)) for o in objs], os.path.getsize(p) // 1024, 'KB')


def car():
    ob = load('car_hatchback')
    dark = uv_near(ob, (0, 0, 0.18)); tyre = uv_near(ob, (0.9, -1.24, 0.03)); red = uv_near(ob, (0.7, 1.95, 0.85)); lamp = uv_near(ob, (0.55, -1.93, 0.72))
    y0, y1, z0, zb, z1 = -0.965, 0.07, 0.27, 0.985, 1.385
    ap = (Vector((0, y0, zb)), Vector((0, -0.55, z1)))              # A-pillar line
    bm = bm_of(ob)
    near = lambda c, f: abs(c.x) > 0.5 and -1.5 < c.y < 0.7 and c.z > 0.15 and abs(f.normal.x) > 0.35
    slant = Vector((0, -(z1 - zb), (ap[1].y - y0)))
    cut(bm, [(Vector((0, y0, 0)), Vector((0, 1, 0))), (Vector((0, y1, 0)), Vector((0, 1, 0))), (Vector((0, 0, z0)), Vector((0, 0, 1))), (Vector((0, 0, z1)), Vector((0, 0, 1))), (ap[0], slant)], near)
    bm.faces.index_update()
    def isdoor(f):
        c = f.calc_center_median()
        if abs(c.x) < 0.5 or abs(f.normal.x) < 0.3 or not (y0 < c.y < y1 and z0 < c.z < z1): return False
        return c.z < zb or (c - ap[0]).dot(slant) < 0
    doors = split(bm, [f for f in bm.faces if isdoor(f)])
    doors.faces.index_update()
    left = split(doors, [f for f in doors.faces if f.calc_center_median().x > 0])
    out = []
    for o, sx, ang in ((obj('dl', left), 1, 64), (obj('dr', doors), -1, 48)):
        solid(o, 0.05, dark)
        h = Matrix.Translation((sx * 0.86, y0 + 0.01, 0))
        o.data.transform(h @ Matrix.Rotation(math.radians(sx * ang), 4, 'Z') @ h.inverted())
        out.append(o)
    body = obj('body', bm)
    mid = (dark + tyre) / 2
    seat = lamp
    parts = [body, *out]
    parts += [box((1.5, 2.9, 0.05), (0, 0.1, 0.27), dark), box((1.46, 0.36, 0.32), (0, -0.92, 0.84), dark, bev=0.03), box((1.3, 1.9, 0.03), (0, 0.45, 1.405), tyre), box((0.22, 1.2, 0.2), (0, -0.4, 0.38), dark, bev=0.02)]
    for sx in (-1, 1):
        parts += [box((0.5, 0.5, 0.16), (sx * 0.38, -0.12, 0.44), tyre, bev=0.04), box((0.48, 0.13, 0.62), (sx * 0.38, 0.18, 0.8), tyre, (-0.22, 0, 0), 0.04), box((0.26, 0.09, 0.17), (sx * 0.38, 0.29, 1.19), tyre, (-0.15, 0, 0), 0.03)]
        parts.append(box((0.03, 1.1, 0.62), (sx * 0.78, 0.62, 0.62), dark))
    parts += [box((1.3, 0.5, 0.18), (0, 0.78, 0.46), tyre, bev=0.04), box((1.3, 0.14, 0.6), (0, 1.08, 0.82), tyre, (-0.25, 0, 0), 0.04)]
    parts += [torus(0.17, 0.015, (0.38, -0.66, 0.92), dark, (1.15, 0, 0)), cyl(0.02, 0.2, (0.38, -0.74, 0.87), dark, (1.15, 0, 0), 6), box((0.3, 0.02, 0.03), (0.38, -0.66, 0.92), dark, (1.15, 0, 0))]
    o = smooth(join(parts, 'car_open'))
    export('car_open', [o])


car()
