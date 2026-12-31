"""Studio previews of the built weapons: blender -b --factory-startup -P tools/weapons/preview.py -- pistol rifle [--glb public/models/weapons]
Each picture: base look, mk2, mk3 (side view) + a three-quarter view. Output: media/shots/weap/<name>.jpg"""
import bpy, sys, os, math
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
args = sys.argv[sys.argv.index('--') + 1:]
RAW = os.path.join(ROOT, 'media', 'weapons_work', 'raw')
OUT = os.path.join(ROOT, 'media', 'shots', 'weap')
os.makedirs(OUT, exist_ok=True)


def area(sc, loc, e, size, col=(1, 1, 1)):
    l = bpy.data.lights.new('l', 'AREA')
    l.energy, l.size, l.color = e, size, col
    o = bpy.data.objects.new('l', l)
    sc.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


for n in args:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    ids = [e.identifier for e in type(sc.render).bl_rna.properties['engine'].enum_items]
    sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in ids else 'BLENDER_EEVEE_NEXT'
    sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = (0.42, 0.48, 0.56, 1)
    bg.inputs[1].default_value = 0.8
    bpy.ops.import_scene.gltf(filepath=os.path.join(RAW, n + '.glb'))
    obs = [o for o in sc.objects if o.type == 'MESH']
    bpy.context.view_layer.update()

    def tier(o):
        t = 1
        while o:
            if o.name.startswith('mk2'):
                t = max(t, 2)
            if o.name.startswith('mk3'):
                t = max(t, 3)
            o = o.parent
        return t
    pts = [o.matrix_world @ Vector(c) for o in obs for c in o.bound_box]
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    c, d = (mn + mx) / 2, mx - mn
    L = max(d.y, d.z * 1.6) * 1.06
    k = L
    area(sc, (k * 1.6, k * 0.6, k * 2.0), 90 * k * k, k * 1.4, (1, 0.96, 0.9))
    area(sc, (k * 1.8, -k * 1.5, k * 0.4), 25 * k * k, k, (0.8, 0.9, 1))
    area(sc, (-k * 1.4, k * 0.5, k * 1.6), 60 * k * k, k, (0.85, 0.92, 1))
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = L
    cam.data.clip_start = 0.001
    W_ = 1200
    sc.render.resolution_x, sc.render.resolution_y = W_, int(W_ / 1.6)
    sc.render.image_settings.file_format = 'PNG'
    views = [('a', 1, (1, 0, 0)), ('b', 2, (1, 0, 0)), ('c', 3, (1, 0, 0)), ('d', 3, (-0.75, 0.62, 0.38))]
    if '--left' in args:
        views = [(a, b, (-1, 0, 0) if v[0] == 1 else v) for a, b, v in views]
    for tag, t, dv in views:
        for o in obs:
            o.hide_render = tier(o) > t
        dv = Vector(dv).normalized()
        cam.location = c + dv * 3
        cam.rotation_euler = (-dv).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(OUT, f'{n}_{tag}.png')
        bpy.ops.render.render(write_still=True)
