"""Quick look at a vehicle before anything is baked: its parts with their authoring materials from four sides, and where
each part ends up. blender -b --factory-startup -P tools/props/draft.py -- racer --out media/out/racer.png [--paint '#b3300a'] [--cams side,left,front,rear]"""
import importlib, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
argv = sys.argv[sys.argv.index('--') + 1:]
arg = lambda k, d=None: argv[argv.index(k) + 1] if k in argv else d
os.environ['PAINT'] = arg('--paint', '#a8360f')
import bpy
import lib
from mathutils import Vector
from lib import V

lib.reset()
H = importlib.import_module(arg('--mod', 'heroes'))
parts = H.DRAFTS[argv[0]]('--lod' in argv)
print('DRAFT', argv[0], len(parts), 'parts', sum(lib.tri_count(p) for p in parts), 'tris')
if '--tris' in argv:
    by = {}
    for p in parts:
        k = p.name.split('.')[0]
        by[k] = by.get(k, 0) + lib.tri_count(p)
    print(' '.join(f'{k}:{v}' for k, v in sorted(by.items(), key=lambda q: -q[1])))
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences
    pr.compute_device_type = 'METAL'
    pr.get_devices()
    for d in pr.devices:
        d.use = True
    sc.cycles.device = 'GPU'
except Exception as e:
    print('no gpu', e)
w = sc.world or bpy.data.worlds.new('w')
sc.world = w
w.use_nodes = True
nt = w.node_tree
bg = nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground')
out = nt.nodes.get('World Output') or nt.nodes.new('ShaderNodeOutputWorld')
nt.links.new(bg.outputs[0], out.inputs[0])
tc, gr, rm = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
nt.links.new(tc.outputs['Generated'], gr.inputs[0])
nt.links.new(gr.outputs['Z'], rm.inputs[0])
rm.color_ramp.elements[0].color = (0.10, 0.10, 0.11, 1)
rm.color_ramp.elements[1].color = (0.75, 0.84, 1.0, 1)
nt.links.new(rm.outputs[0], bg.inputs[0])
bg.inputs[1].default_value = 0.9
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy = 3.0
sun.angle = math.radians(3)
so = lib.link(bpy.data.objects.new('sun', sun))
so.rotation_euler = (math.radians(48), 0, math.radians(38))
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
bpy.context.active_object.data.materials.append(lib.pbr('ground_prev', '#77756f', 0.9, var=0.05))
cam = bpy.data.cameras.new('cam')
co = lib.link(bpy.data.objects.new('cam', cam))
sc.camera = co
sc.cycles.samples = 40
sc.cycles.use_denoising = True
W, Hh = [int(v) for v in arg('--size', '1000x640').split('x')]
sc.render.resolution_x, sc.render.resolution_y = W, Hh
look = float(arg('--aim', 0.56))
VIEWS = {'left': (V(0.0, 6.0, 0.75), 85), 'right': (V(0.0, -6.0, 0.75), 85), 'front': (V(3.6, 2.6, 1.35), 62), 'rear': (V(-3.6, -2.4, 1.45), 62), 'rearl': (V(-3.4, 2.7, 1.3), 62), 'nose': (V(5.5, 0.0, 0.9), 85), 'top': (V(0.3, 0.4, 5.0), 70), 'seat': (V(-1.1, 1.0, 1.9), 40)}
fs = []
for k in arg('--cams', 'left,right,front,rear').split(','):
    at, lens = VIEWS[k]
    tgt = V(0.0, 0, look)
    co.location = at
    co.rotation_euler = (tgt - co.location).to_track_quat('-Z', 'Y').to_euler()
    cam.lens = lens
    f = os.path.join(os.path.dirname(os.path.abspath(arg('--out'))), f'_draft_{argv[0]}_{k}.png')
    sc.render.filepath = f
    bpy.ops.render.render(write_still=True)
    fs.append(f)
import subprocess
subprocess.run([lib.MAGICK, 'montage', '-font', lib.FONTS['arial'], *fs, '-tile', '2x', '-geometry', '+2+2', arg('--out')], check=True)
for f in fs:
    os.remove(f)
