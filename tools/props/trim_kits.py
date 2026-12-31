"""python3 tools/props/trim_kits.py -- takes out of kit_dress.glb and kit_room.glb the items that kit_more.glb replaces (their
geometry only: the atlas pictures stay as baked). Run it after build_kit.py -- more. Running it twice changes nothing."""
import json, os, struct

DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'props')


def read(p):
    d = open(p, 'rb').read()
    n = struct.unpack('<I', d[12:16])[0]
    return json.loads(d[20:20 + n]), d[28 + n:]


def item(node):
    return node.get('name', '').split('__')[0]


def trim(name, gone):
    p = os.path.join(DIR, f'kit_{name}.glb')
    j, b = read(p)
    size = os.path.getsize(p)
    scene = j['scenes'][0]['nodes']
    assert all('children' not in n for n in j['nodes']) and len(scene) == len(j['nodes']), 'flat scenes only'
    out = sorted({item(n) for n in j['nodes']} & gone)
    if not out:
        return print(f'{name}: nothing to take out')
    j['nodes'] = [n for n in j['nodes'] if item(n) not in gone]
    j['scenes'][0]['nodes'] = list(range(len(j['nodes'])))

    def pack(key, used):                     # keep the used entries in their order; returns old index -> new index
        ids = sorted(used)
        j[key] = [j[key][i] for i in ids]
        return {o: n for n, o in enumerate(ids)}
    at = pack('meshes', {n['mesh'] for n in j['nodes']})
    for n in j['nodes']:
        n['mesh'] = at[n['mesh']]
    prims = [q for m in j['meshes'] for q in m['primitives']]
    assert all('targets' not in q and 'extensions' not in q for q in prims)
    at = pack('accessors', {i for q in prims for i in [q['indices'], *q['attributes'].values()]})
    for q in prims:
        q['indices'] = at[q['indices']]
        q['attributes'] = {k: at[v] for k, v in q['attributes'].items()}
    at = pack('bufferViews', {a['bufferView'] for a in j['accessors']} | {i['bufferView'] for i in j['images']})
    for a in j['accessors'] + j['images']:
        a['bufferView'] = at[a['bufferView']]
    data = bytearray()
    for v in j['bufferViews']:               # compressed views keep their place in the (virtual) fallback buffer
        s = v.get('extensions', {}).get('EXT_meshopt_compression', v)
        assert s['buffer'] == 0
        data += b'\0' * (-len(data) % 8)
        o = s.get('byteOffset', 0)
        s['byteOffset'], o = len(data), b[o:o + s['byteLength']]
        data += o
    data += b'\0' * (-len(data) % 4)
    j['buffers'][0]['byteLength'] = len(data)
    t = json.dumps(j, separators=(',', ':')).encode()
    t += b' ' * (-len(t) % 4)
    with open(p, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(data)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(data), 0x004E4942) + data)
    print(f'{name}: {size // 1024} -> {os.path.getsize(p) // 1024} KB, without {", ".join(out)}')


more = {item(n) for n in read(os.path.join(DIR, 'kit_more.glb'))[0]['nodes']}
for k in ('dress', 'room'):
    trim(k, more)
