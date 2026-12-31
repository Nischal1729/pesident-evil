"""Step 1 (Blender, headless): Rocketbox avatar FBX -> plain arrays (.npz) for the numpy steps.

    blender -b --factory-startup -P tools/characters/dump_bodies.py -- [Avatar ...]

Reads tools/characters/_downloads/avatars/<Avatar>/<Avatar>.fbx, writes tools/characters/_build/raw/<Avatar>.npz.
Coordinates are converted to the game's: metres, Y up, facing +Z (the character's left is +X).
"""
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '_downloads', 'avatars')
OUT = os.path.join(HERE, '_build', 'raw')
# Blender (x, y, z) -> game (x, z, -y)
AX = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float)


def dump(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(SRC, name, name + '.fbx'))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    ob = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    me = ob.data
    M = AX @ np.array(ob.matrix_world)
    nv = len(me.vertices)
    co = np.empty(nv * 3)
    me.vertices.foreach_get('co', co)
    co = np.c_[co.reshape(-1, 3), np.ones(nv)] @ M.T
    me.calc_loop_triangles()
    nl = len(me.loops)
    lv = np.empty(nl, np.int32)
    me.loops.foreach_get('vertex_index', lv)
    ln = np.empty(nl * 3)
    me.corner_normals.foreach_get('vector', ln)
    N = np.linalg.inv(M[:3, :3]).T
    ln = ln.reshape(-1, 3) @ N.T
    ln /= np.linalg.norm(ln, axis=1, keepdims=True) + 1e-12
    uv = np.empty(nl * 2)
    me.uv_layers[0].data.foreach_get('uv', uv)
    nt = len(me.loop_triangles)
    tl = np.empty(nt * 3, np.int32)
    me.loop_triangles.foreach_get('loops', tl)
    tm = np.empty(nt, np.int32)
    me.loop_triangles.foreach_get('material_index', tm)
    names = [b.name for b in arm.data.bones]
    parents = [b.parent.name if b.parent else '' for b in arm.data.bones]
    A = AX @ np.array(arm.matrix_world)
    rest = np.array([A @ np.array(b.matrix_local) for b in arm.data.bones])
    gi = {g.index: names.index(g.name) for g in ob.vertex_groups if g.name in names}
    W = np.zeros((nv, len(names)), np.float32)
    for i, v in enumerate(me.vertices):
        for g in v.groups:
            if g.group in gi:
                W[i, gi[g.group]] += g.weight
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    img = []
    for m in me.materials:
        f = [os.path.basename(n.image.filepath.replace('\\', '/')) for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
        c = [x for x in f if '_color' in x]
        img.append(c[0].replace('.tga', '.png') if c else '')
    # ambient occlusion per vertex (short rays: arm pits, under the chin, between the legs, under caps and hems)
    vn = np.zeros((nv, 3))
    np.add.at(vn, lv, ln)
    vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-9
    P = co[:, :3]
    bvh = BVHTree.FromPolygons([Vector(p) for p in P], [tuple(int(lv[i]) for i in t) for t in tl.reshape(-1, 3)])
    rng = np.random.default_rng(1)
    dirs = rng.normal(size=(72, 3))
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    ao = np.empty(nv, np.float32)
    for i in range(nv):
        d = dirs * 0.98 + vn[i]
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        o = Vector(P[i] + vn[i] * 0.004)
        occ = 0.0
        for k in d:
            h = bvh.ray_cast(o, Vector(k), 0.3)
            if h[0] is not None:
                occ += 1 - h[3] / 0.3
        ao[i] = 1 - occ / len(d)
    os.makedirs(OUT, exist_ok=True)
    np.savez_compressed(os.path.join(OUT, name + '.npz'), co=co[:, :3], lv=lv, ln=ln, uv=uv.reshape(-1, 2), tl=tl.reshape(-1, 3), tm=tm,
                        mats=np.array([m.name for m in me.materials]), img=np.array(img), bones=np.array(names), parents=np.array(parents), rest=rest, W=W, ao=ao)
    print('DUMP', name, nv, nt, [m.name for m in me.materials], img, 'min', co.min(0)[:3].round(3), 'max', co.max(0)[:3].round(3))


args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
for n in args or sorted(os.listdir(SRC)):
    if os.path.exists(os.path.join(SRC, n, n + '.fbx')):
        dump(n)
