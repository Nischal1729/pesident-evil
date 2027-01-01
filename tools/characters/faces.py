"""Step 5 (numpy), after pack.mjs: the movements of every face -> public/models/characters/faces.bin.

    python tools/characters/faces.py [--shapes a,b,…] [--out file]        (--shapes: others than the game's, to look at them)

`SHAPES` picks some forty of the 175 blend shapes of the avatars' `_facial.fbx` files (dump_faces.py); a game shape may be a mixture. Per body
the file holds which vertices of its first level of detail belong to the face, and for every shape a bit per point (does it move?) and the
displacements (one byte an axis, the shape's own scale). src/render/chars/face.ts reads it; the order of the names there must be the one here.
"""
import json
import os
import struct
import sys

import numpy as np

import rig
from bodies import BODIES

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '../../public/models/characters/faces.bin')

# name in the game -> {shape of the avatar: weight}
SHAPES = {
    # lids and brows
    'blinkL': {'AU_43_L_EyeClosed': 1}, 'blinkR': {'AU_43_R_EyeClosed': 1}, 'wide': {'AU_05_UpperLidRaiser': 1}, 'squint': {'AU_07_LidTightener': 1}, 'cheek': {'AU_06_CheekRaiser': 1},
    'browIn': {'AK_03_BrowInnerUp': 1}, 'browL': {'AU_02_L_OuterBrowRaiser': 1}, 'browR': {'AU_02_R_OuterBrowRaiser': 1}, 'browDown': {'AK_01_BrowDownLeft': 1, 'AK_02_BrowDownRight': 1}, 'knit': {'AU_04_BrowLowerer': 1},
    # nose and mouth
    'sneer': {'AU_09_NoseWrinkler': 1}, 'upLip': {'AU_10_UpperLipRaiser': 1}, 'smileL': {'AU_12_L_LipCornerPuller': 1}, 'smileR': {'AU_12_R_LipCornerPuller': 1}, 'frown': {'AU_15_LipCornerDepressor': 1},
    'lowLip': {'AU_16_LowerLipDepressor': 1}, 'chin': {'AU_17_ChinRaiser': 1}, 'pucker': {'AU_18_LipPuckerer': 1}, 'stretch': {'AU_20_LipStretcher': 1}, 'press': {'AU_24_LipPressor': 1}, 'suck': {'AU_28_LipSuck': 1},
    'dimple': {'AU_14_Dimpler': 1}, 'jaw': {'AK_25_JawOpen': 1}, 'nostril': {'HB_14_NosetrilInflated': 1},
    # speech
    'PP': {'AA_VI_01_PP': 1}, 'FF': {'AA_VI_02_FF': 1}, 'TH': {'AA_VI_03_TH': 1}, 'DD': {'AA_VI_04_DD': 1}, 'CH': {'AA_VI_06_CH': 1}, 'SS': {'AA_VI_07_SS': 1}, 'RR': {'AA_VI_09_RR': 1},
    'aa': {'AA_VI_10_aa': 1}, 'E': {'AA_VI_11_E': 1}, 'I': {'AA_VI_12_I': 1}, 'O': {'AA_VI_13_O': 1}, 'U': {'AA_VI_14_U': 1},
}


def main():
    a = sys.argv[1:]
    opt = dict(zip(a[::2], a[1::2]))
    shapes = {n: {n: 1.0} for n in opt['--shapes'].split(',')} if '--shapes' in opt else SHAPES
    head, blob = dict(shapes=list(shapes), bodies={}), bytearray()

    def put(x):
        while len(blob) % 4:
            blob.append(0)
        o = len(blob)
        blob.extend(x.tobytes())
        return o

    for bid, cfg in BODIES.items():
        f = os.path.join(HERE, '_build/bodies', bid, 'vid.bin')
        p = os.path.join(rig.RAW, cfg['src'] + '_face.npz')
        if cfg['kind'] != 'survivor' or not os.path.exists(f) or not os.path.exists(p):
            continue
        vid = np.fromfile(f, np.int32)
        d = np.load(p)
        names, at, mv = list(d['names']), d['at'], d['d']
        n = int(vid.max()) + 1
        turn = rig.FIX_F[rig.IDX['Head']] if cfg['src'].startswith('Female') or '_Female_' in cfg['src'] else np.eye(3)
        full = []
        for name, mix in shapes.items():
            v = np.zeros((max(n, int(at[:, 1].max()) + 1), 3))
            for k, w in mix.items():
                q = at[:, 0] == names.index(k)
                v[at[q, 1]] += mv[q] * w
            full.append(v @ turn.T)
        full = np.array(full)  # shape, vertex, axis
        full[np.abs(full).max(2) < 8e-5] = 0
        used = np.nonzero(np.abs(full).max((0, 2)) > 0)[0]
        used = used[np.isin(used, vid)]
        small = np.full(full.shape[1], -1)
        small[used] = np.arange(len(used))
        ix = np.nonzero((vid >= 0) & (small[np.maximum(vid, 0)] >= 0))[0]
        m = np.stack([ix, small[vid[ix]]], 1).astype('<u2')
        s = []
        for v in full[:, used]:
            i = np.nonzero(np.abs(v).max(1) > 0)[0]
            k = float(np.abs(v).max()) or 1e-6
            b = np.round(v[i] / k * 127).astype(np.int8)
            bits = np.zeros(len(used), np.uint8)
            bits[i] = 1
            s.append([put(np.packbits(bits, bitorder='little')), put(b), len(i), round(k, 6)])
        head['bodies'][bid] = dict(map=[put(m), len(m)], n=len(used), s=s)
        print(bid, 'vertices', len(ix), 'points', len(used), 'moves', sum(q[2] for q in s), 'KB', round(sum(q[2] for q in s) * 3 / 1024 + len(m) * 4 / 1024, 1), 'turn', round(float(np.abs(turn - np.eye(3)).max()), 4))
    h = json.dumps(head, separators=(',', ':')).encode()
    h += b' ' * (-len(h) % 4)
    out = opt.get('--out', OUT)
    with open(out, 'wb') as f:
        f.write(struct.pack('<II', 0x43464550, len(h)) + h + bytes(blob))
    print(out, round(os.path.getsize(out) / 1024), 'KB')


main()
