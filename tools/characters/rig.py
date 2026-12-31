"""Shared skeleton of every body, and the small amount of maths the numpy steps need.

A pose is stored as *model-space rotations relative to the bind pose*: D[b] turns the limb of bone b from where it is in
the bind pose (Rocketbox A-pose, Y up, facing +Z, left is +X) to where it is now. With D = identity everywhere the body is
in its bind pose, and a rotation about +X pitches any bone forward, whatever its place in the tree. Clips store the local
rotation L[b] = D[parent]^-1 D[b]. Skinning is v' = D[b] (v - bind[b]) + joint[b].
"""
import os

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, '_build', 'raw')
ANIMS = os.path.join(HERE, '_build', 'anims')

# name, parent, Rocketbox (3ds Max biped) bone
CORE = [('Hips', '', 'Pelvis'), ('Spine', 'Hips', 'Spine'), ('Spine1', 'Spine', 'Spine1'), ('Spine2', 'Spine1', 'Spine2'),
        ('Neck', 'Spine2', 'Neck'), ('Head', 'Neck', 'Head'), ('Jaw', 'Head', 'MJaw')]
for S, s in (('Left', 'L'), ('Right', 'R')):
    CORE += [(S + 'Shoulder', 'Spine2', s + ' Clavicle'), (S + 'Arm', S + 'Shoulder', s + ' UpperArm'), (S + 'ForeArm', S + 'Arm', s + ' Forearm'),
             (S + 'Hand', S + 'ForeArm', s + ' Hand')]
for S, s in (('Left', 'L'), ('Right', 'R')):
    CORE += [(S + 'UpLeg', 'Hips', s + ' Thigh'), (S + 'Leg', S + 'UpLeg', s + ' Calf'), (S + 'Foot', S + 'Leg', s + ' Foot'), (S + 'ToeBase', S + 'Foot', s + ' Toe0')]
FINGERS = []
for S, s in (('Left', 'L'), ('Right', 'R')):
    for f, k in (('Thumb', '0'), ('Index', '1'), ('Middle', '2')):
        FINGERS += [(S + f + '1', S + 'Hand', f'{s} Finger{k}'), (S + f + '2', S + f + '1', f'{s} Finger{k}1'), (S + f + '3', S + f + '2', f'{s} Finger{k}2')]
ALL = CORE + FINGERS
NAMES = [b[0] for b in ALL]
IDX = {n: i for i, n in enumerate(NAMES)}
PARENT = np.array([IDX[b[1]] if b[1] else -1 for b in ALL])
BIP = {b[0]: 'Bip01 ' + b[2] for b in ALL}
NCORE = len(CORE)
NALL = len(ALL)
# where the weights of bones we drop go: ring and little finger follow the middle finger, the face follows head / jaw
MERGE = {}
for s, S in (('L', 'Left'), ('R', 'Right')):
    for k in ('3', '4'):
        MERGE.update({f'Bip01 {s} Finger{k}': S + 'Middle1', f'Bip01 {s} Finger{k}1': S + 'Middle2', f'Bip01 {s} Finger{k}2': S + 'Middle3'})
    MERGE[f'Bip01 {s} Finger42'] = S + 'Middle2'  # the little finger is a joint shorter: bent there it would fold over itself
for n in ('MBottomLip', 'MTongue', 'LMouthBottom', 'RMouthBottom'):
    MERGE['Bip01 ' + n] = 'Jaw'


def rot(m):
    """Pure rotation of a (…, 3|4, 3|4) matrix (removes scale)."""
    r = np.asarray(m)[..., :3, :3].astype(float)
    return r / np.linalg.norm(r, axis=-2, keepdims=True)


def aa(axis, deg):
    a = np.asarray(axis, float)
    a = a / np.linalg.norm(a)
    t = np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * (K @ K)


def euler(x=0, y=0, z=0):
    """Yaw (Y), then pitch (X), then roll (Z), degrees: R = Ry Rx Rz."""
    return aa([0, 1, 0], y) @ aa([1, 0, 0], x) @ aa([0, 0, 1], z)


def between(a, b):
    """Shortest rotation taking direction a to direction b."""
    a = np.asarray(a, float) / np.linalg.norm(a)
    b = np.asarray(b, float) / np.linalg.norm(b)
    c = np.cross(a, b)
    s = np.linalg.norm(c)
    d = float(a @ b)
    if s < 1e-9:
        return np.eye(3) if d > 0 else aa(np.cross(a, [1, 0, 0]) if abs(a[0]) < 0.9 else np.cross(a, [0, 1, 0]), 180)
    return aa(c / s, np.degrees(np.arctan2(s, d)))


def m2q(R):
    """Rotation matrices (…, 3, 3) -> quaternions (…, 4) xyzw."""
    R = np.asarray(R, float)
    sh = R.shape[:-2]
    R = R.reshape(-1, 3, 3)
    t = np.stack([1 + R[:, 0, 0] - R[:, 1, 1] - R[:, 2, 2], 1 - R[:, 0, 0] + R[:, 1, 1] - R[:, 2, 2], 1 - R[:, 0, 0] - R[:, 1, 1] + R[:, 2, 2], 1 + R[:, 0, 0] + R[:, 1, 1] + R[:, 2, 2]], 1)
    k = t.argmax(1)
    q = np.empty((len(R), 4))
    i = k == 0
    q[i] = np.stack([t[i, 0], R[i, 1, 0] + R[i, 0, 1], R[i, 0, 2] + R[i, 2, 0], R[i, 2, 1] - R[i, 1, 2]], 1)
    i = k == 1
    q[i] = np.stack([R[i, 1, 0] + R[i, 0, 1], t[i, 1], R[i, 2, 1] + R[i, 1, 2], R[i, 0, 2] - R[i, 2, 0]], 1)
    i = k == 2
    q[i] = np.stack([R[i, 0, 2] + R[i, 2, 0], R[i, 2, 1] + R[i, 1, 2], t[i, 2], R[i, 1, 0] - R[i, 0, 1]], 1)
    i = k == 3
    q[i] = np.stack([R[i, 2, 1] - R[i, 1, 2], R[i, 0, 2] - R[i, 2, 0], R[i, 1, 0] - R[i, 0, 1], t[i, 3]], 1)
    q /= np.linalg.norm(q, axis=1, keepdims=True)
    return q.reshape(sh + (4,))


def q2m(q):
    q = np.asarray(q, float)
    q = q / np.linalg.norm(q, axis=-1, keepdims=True)
    x, y, z, w = np.moveaxis(q, -1, 0)
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1),
                     np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1),
                     np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)


def load_raw(name):
    d = np.load(os.path.join(RAW, name + '.npz'))
    return {k: d[k] for k in d.files}


def bind_of(raw):
    """(joint positions, bone rotations) of a raw avatar for our bone list."""
    names = list(raw['bones'])
    ix = [names.index(BIP[n]) for n in NAMES]
    return raw['rest'][ix][:, :3, 3], rot(raw['rest'][ix])


_m = load_raw('Male_Adult_06') if os.path.exists(os.path.join(RAW, 'Male_Adult_06.npz')) else None
_f = load_raw('Female_Adult_08') if os.path.exists(os.path.join(RAW, 'Female_Adult_08.npz')) else None
if _m is not None and _f is not None:
    BIND_M, REST = bind_of(_m)
    _bf, _rf = bind_of(_f)
    # female avatars: same skeleton, arms held 10 degrees differently. Re-pose them onto the male bind orientation
    FIX_F = np.array([REST[i] @ _rf[i].T for i in range(NALL)])
    BIND_F = _bf.copy()
    for _i in range(1, NALL):
        _p = PARENT[_i]
        BIND_F[_i] = BIND_F[_p] + FIX_F[_p] @ (_bf[_i] - _bf[_p])
    HIP = BIND_M[0][1]


def fk(D, hips, bind):
    """Joint positions from model-space rotations D (n, 3, 3) and the hips position."""
    n = len(D)
    p = np.empty((n, 3))
    p[0] = hips
    for i in range(1, n):
        k = PARENT[i]
        p[i] = p[k] + D[k] @ (bind[i] - bind[k])
    return p


def to_local(D):
    L = D.copy()
    for i in range(1, D.shape[-3]):
        L[..., i, :, :] = np.swapaxes(D[..., PARENT[i], :, :], -1, -2) @ D[..., i, :, :]
    return L


def to_model(L):
    D = L.copy()
    for i in range(1, L.shape[-3]):
        D[..., i, :, :] = D[..., PARENT[i], :, :] @ L[..., i, :, :]
    return D
