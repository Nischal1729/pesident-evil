"""Step 1c (Blender, headless): the blend shapes of the Rocketbox `_facial.fbx` files -> sparse arrays for faces.py.

    blender -b --factory-startup -P tools/characters/dump_faces.py -- [Avatar ...]

Reads tools/characters/_downloads/facial/<Avatar>.fbx (Assets/Avatars/*/<Avatar>/Export/<Avatar>_facial.fbx of the Microsoft-Rocketbox
repository, MIT), writes tools/characters/_build/raw/<Avatar>_face.npz. The vertices are in the order of the plain FBX (dump_bodies.py).
Metres, Y up, facing +Z.
"""
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '_downloads', 'facial')
OUT = os.path.join(HERE, '_build', 'raw')
AX = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)


def dump(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(SRC, name + '.fbx'))
    ob = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    M = AX @ np.array(ob.matrix_world)[:3, :3]
    n = len(ob.data.vertices)
    keys = ob.data.shape_keys.key_blocks
    base = np.empty(n * 3)
    keys[0].data.foreach_get('co', base)
    names, at, d = [], [], []
    for k in keys[1:]:
        c = np.empty(n * 3)
        k.data.foreach_get('co', c)
        v = (c - base).reshape(-1, 3) @ M.T
        i = np.nonzero(np.abs(v).max(1) > 2e-5)[0]
        names.append(k.name)
        at.append(np.c_[np.full(len(i), len(names) - 1), i])
        d.append(v[i])
    plain = np.load(os.path.join(OUT, name + '.npz'))
    co = (base.reshape(-1, 3) @ M.T) + AX @ np.array(ob.matrix_world)[:3, 3]
    assert len(plain['co']) == n and np.abs(co - plain['co']).max() < 1e-4, f'{name}: not the vertices of the plain file'
    np.savez_compressed(os.path.join(OUT, name + '_face.npz'), names=np.array(names), at=np.concatenate(at).astype(np.int32), d=np.concatenate(d).astype(np.float32))
    print('FACE', name, n, len(names), sum(map(len, d)))


args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
for a in args or sorted(f[:-4] for f in os.listdir(SRC) if f.endswith('.fbx')):
    dump(a)
