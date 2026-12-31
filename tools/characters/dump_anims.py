"""Step 2a (Blender, headless): world matrices per frame of every source clip -> .npz

    blender -b --factory-startup -P tools/characters/dump_anims.py

Rocketbox motion capture (FBX, MIT) and the Quaternius Universal Animation Libraries (GLB, CC0).
Output: tools/characters/_build/anims/<clip>.npz {bones, M (frames, bones, 4, 4), rest (bones, 4, 4), fps, root (frames, 3)}
in the game's axes (Y up, facing +Z).
"""
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '_downloads', 'anims')
OUT = os.path.join(HERE, '_build', 'anims')
UAL = os.environ.get('UAL_DIR', os.path.join(HERE, '..', 'blender', '_downloads'))
LIBS = [('UAL1', os.path.join(UAL, 'UAL1', 'Animation Library[Standard]', 'Godot', 'AnimationLibrary_Godot_Standard.glb')),
        ('UAL2', os.path.join(UAL, 'UAL2', 'Universal Animation Library 2[Standard]', 'Unreal-Godot', 'UAL2_Standard.glb'))]
AX = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float)
SKIP = ('Finger', 'finger', 'thumb', 'index_', 'middle_', 'ring_', 'pinky_', 'Eye', 'Lip', 'Mouth', 'Cheek', 'Caninus', 'Masseter', 'Tongue', 'Nose', 'brow', 'DEF-f_')


def sample(arm, f0, f1, name, fps):
    sc = bpy.context.scene
    bones = [b.name for b in arm.data.bones if not any(s in b.name for s in SKIP)]
    A = AX @ np.array(arm.matrix_world)
    rest = np.array([A @ np.array(arm.data.bones[b].matrix_local) for b in bones])
    M, root = [], []
    helper = bpy.data.objects.get('MotionExtractionHelper')
    for f in range(int(f0), int(f1) + 1):
        sc.frame_set(f)
        A = AX @ np.array(arm.matrix_world)
        M.append([A @ np.array(arm.pose.bones[b].matrix) for b in bones])
        root.append((AX @ np.array(helper.matrix_world))[:3, 3] if helper else [0, 0, 0])
    M = np.array(M)
    root = np.array(root)
    os.makedirs(OUT, exist_ok=True)
    np.savez_compressed(os.path.join(OUT, name + '.npz'), bones=np.array(bones), M=M.astype(np.float32), rest=rest, fps=fps, root=root)
    print('ANIM', name, M.shape, 'fps', fps, 'root', (root[-1] - root[0]).round(3))


only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
for f in sorted(os.listdir(SRC)):
    n = f[:-4]
    if not f.endswith('.fbx') or (only and n not in only):
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(SRC, f))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    r = arm.animation_data.action.frame_range
    sample(arm, r[0], r[1], n, bpy.context.scene.render.fps)
if not only or 'UAL' in only:
    for tag, path in LIBS:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=path)
        arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
        for t in list(arm.animation_data.nla_tracks):
            t.mute = True
        for a in list(bpy.data.actions):
            if a.name in ('Dance_Loop', 'Driving_Loop') or a.name.startswith(('Farm', 'Swim_Idle', 'Shield', 'Idle_F', 'Idle_L', 'Idle_N', 'Idle_R', 'Idle_S', 'Idle_T', 'Spell')):
                continue
            arm.animation_data.action = a
            if a.slots:
                arm.animation_data.action_slot = a.slots[0]
            sample(arm, a.frame_range[0], a.frame_range[1], tag + '_' + a.name, bpy.context.scene.render.fps)
