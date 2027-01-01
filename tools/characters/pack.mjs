/**
 * Step 3 (node): built bodies -> game GLBs with three levels of detail, meshopt geometry and WebP textures.
 *
 *   node tools/characters/pack.mjs [id ...]
 *
 * Needs `npm i --prefix tools/characters/_build/node meshoptimizer @gltf-transform/core @gltf-transform/extensions` and the
 * Python environment of build_bodies.py (PYTHON=...) for the WebP encoding.
 * Every GLB holds nodes lod0..lod2 (JOINTS_0 / WEIGHTS_0 index the shared bone list of rig.py; no glTF skin: the game skins
 * from its own pose texture) and the textures color / nrm / mask; asset extras carry the metadata.
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { eyesOf, finish } from './finish.mjs';

const HERE = import.meta.dirname;
const ROOT = path.resolve(HERE, '../..');
const require = createRequire(path.join(HERE, '_build/node/package.json'));
const { MeshoptSimplifier, MeshoptEncoder } = require('meshoptimizer');
const { Document, NodeIO } = require('@gltf-transform/core');
const { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } = require('@gltf-transform/extensions');
const PY = process.env.PYTHON ?? path.join(ROOT, 'media/venv/bin/python');
const BODIES = path.join(HERE, '_build/bodies');
const OUT = path.join(ROOT, 'public/models/characters');

await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;
MeshoptSimplifier.useExperimentalFeatures = true;

/** webp quality per map */
const Q = { color: 82, nrm: 84, mask: 72 };

function lod(g, target, err, lock = null) {
  const n = g.pos.length / 3;
  // attributes that matter for the look: normal, uv, garment region
  const at = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    at[i * 6] = g.nrm[i * 3]; at[i * 6 + 1] = g.nrm[i * 3 + 1]; at[i * 6 + 2] = g.nrm[i * 3 + 2];
    at[i * 6 + 3] = g.uv[i * 2]; at[i * 6 + 4] = g.uv[i * 2 + 1];
    at[i * 6 + 5] = g.reg[i];
  }
  const [idx, e] = MeshoptSimplifier.simplifyWithAttributes(g.tris, g.pos, 3, at, 6, [0.35, 0.35, 0.35, 1.2, 1.2, 1], lock, target * 3, err, ['Prune']);
  return [idx, e];
}

/** The face keeps every point it has: expressions move them. */
function faceOf(g) {
  const lock = new Uint8Array(g.reg.length), e = eyesOf(g);
  for (let i = 0; i < lock.length; i++) { const y = g.pos[i * 3 + 1] - e[1], z = g.pos[i * 3 + 2] - e[2], r = g.reg[i]; if ((r === 3 || r === 5 || r === 6) && z > -0.075 && y > -0.125 && y < 0.075 && Math.abs(g.pos[i * 3]) < 0.08) lock[i] = 1; }
  return lock;
}

function compact(g, idx) {
  const [remap, count] = MeshoptEncoder.reorderMesh(idx.slice(), true, true).length ? reorder(g, idx) : [];
  return { remap, count };
}

function reorder(g, idx) {
  const ix = new Uint32Array(idx);
  const [remap, unique] = MeshoptEncoder.reorderMesh(ix, true, true); // rewrites ix
  return { ix, remap, unique };
}

function pick(src, size, r, Ctor = Float32Array) {
  const out = new Ctor(r.unique * size);
  for (let i = 0; i < r.remap.length; i++) {
    const t = r.remap[i];
    if (t === 0xffffffff) continue;
    for (let c = 0; c < size; c++) out[t * size + c] = src[i * size + c];
  }
  return out;
}

async function packBody(id) {
  const dir = path.join(BODIES, id);
  const meta = JSON.parse(readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  const bin = readFileSync(path.join(dir, 'geo.bin'));
  const view = (k, C) => { const [o, l] = meta.geo[k]; return new C(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + l)); };
  const g = { pos: view('pos', Float32Array), nrm: view('nrm', Float32Array), uv: view('uv', Float32Array), weights: view('weights', Float32Array), tris: view('tris', Uint32Array), joints: view('joints', Uint8Array), reg: view('reg', Uint8Array) };
  const vid = meta.geo.vid ? view('vid', Uint32Array) : null; // vertex of the avatar file each of ours comes from
  const shaved = finish(id, g, meta, dir);
  const doc = new Document();
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  const webp = doc.createExtension(EXTTextureWebP).setRequired(true);
  void webp;
  const buf = doc.createBuffer();
  const scene = doc.createScene(id);
  // ---- textures
  const mat = doc.createMaterial(id);
  for (const k of ['color', 'nrm', 'mask']) {
    const out = path.join(dir, `${k}.webp`), late = (f) => !existsSync(out) || statSync(out).mtimeMs < statSync(f).mtimeMs, src = path.join(dir, `${k}.png`), relief = path.join(HERE, 'relief.py');
    const close = path.join(dir, 'face.png'), newer = late(src) || late(relief) || (existsSync(close) && late(close));
    if (k === 'color' && newer) console.log(String(execFileSync(PY, [relief, dir, path.join(dir, 'folds.png'), path.join(dir, 'mask2.png'), path.join(dir, 'nrm2.png')])).trim());
    if (newer) execFileSync(PY, ['-c', `import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1])\nim.save(sys.argv[2],'WEBP',quality=int(sys.argv[3]),method=6,alpha_quality=60,exact=False)`, path.join(dir, { color: 'folds.png', nrm: 'nrm2.png', mask: 'mask2.png' }[k]), out, String(Q[k])]);
    const t = doc.createTexture(k).setMimeType('image/webp').setImage(new Uint8Array(readFileSync(out)));
    if (k === 'color') mat.setBaseColorTexture(t);
    else if (k === 'nrm') mat.setNormalTexture(t);
    else mat.setOcclusionTexture(t); // carrier slot only: the game reads the maps by name
  }
  if (meta.alpha) mat.setAlphaMode('MASK');
  // ---- levels of detail
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < g.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], g.pos[i]); hi[i % 3] = Math.max(hi[i % 3], g.pos[i]); }
  const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  const T = meta.extra?.lods ?? (meta.kind === 'survivor' ? [9000, 3600, 1300] : [6500, 2600, 900]);
  const tris = [];
  for (let l = 0; l < 3; l++) {
    let idx = g.tris;
    const most = T[l] + Math.round((g.more ?? 0) * [1, 0.4, 0.1][l]); // straps that follow the cloth
    if (idx.length / 3 > most) [idx] = lod(g, most, l === 0 ? 0.01 : 0.2, l === 0 && vid ? faceOf(g) : null);
    const r = reorder(g, idx);
    if (!l && vid) { // for the blend shapes of the face (faces.py)
      const out = new Int32Array(r.unique).fill(-1);
      for (let i = 0; i < vid.length; i++) if (r.remap[i] !== 0xffffffff) out[r.remap[i]] = vid[i];
      writeFileSync(path.join(dir, 'vid.bin'), new Uint8Array(out.buffer));
    }
    const pos = pick(g.pos, 3, r), nrm = pick(g.nrm, 3, r), uv = pick(g.uv, 2, r), w = pick(g.weights, 4, r), j = pick(g.joints, 4, r, Uint8Array), reg = pick(g.reg, 1, r, Uint8Array), occ = pick(g.occ, 2, r, Uint8Array);
    const n = r.unique;
    const qp = new Uint16Array(n * 4), qn = new Int8Array(n * 4), qu = new Uint16Array(n * 2), qw = new Uint8Array(n * 4), rg = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) {
        qp[i * 4 + c] = Math.round(((pos[i * 3 + c] - lo[c]) / ext) * 65535);
        qn[i * 4 + c] = Math.round(Math.max(-1, Math.min(1, nrm[i * 3 + c])) * 127);
      }
      for (let c = 0; c < 2; c++) qu[i * 2 + c] = Math.round(Math.max(0, Math.min(1, uv[i * 2 + c])) * 65535);
      let s = 0;
      for (let c = 0; c < 4; c++) s += qw[i * 4 + c] = Math.round(w[i * 4 + c] * 255);
      qw[i * 4] += 255 - s;
      rg[i * 4] = reg[i];
      rg[i * 4 + 2] = occ[i * 2]; rg[i * 4 + 3] = occ[i * 2 + 1]; // shade of the body / of the bag; on the scalp the game puts its own values there
    }
    const acc = (type, arr, norm) => doc.createAccessor().setType(type).setArray(arr).setNormalized(norm).setBuffer(buf);
    // 4-byte aligned attributes: position and normal are stored as vec4-strided vec3
    const p3 = new Uint16Array(n * 3), n3 = new Int8Array(n * 3);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { p3[i * 3 + c] = qp[i * 4 + c]; n3[i * 3 + c] = qn[i * 4 + c]; }
    const prim = doc.createPrimitive().setMaterial(mat)
      .setAttribute('POSITION', acc('VEC3', p3, true)).setAttribute('NORMAL', acc('VEC3', n3, true)).setAttribute('TEXCOORD_0', acc('VEC2', qu, true))
      .setAttribute('JOINTS_0', acc('VEC4', j, false)).setAttribute('WEIGHTS_0', acc('VEC4', qw, true)).setAttribute('_REGION', acc('VEC4', rg, false))
      .setIndices(acc('SCALAR', n < 65535 ? new Uint16Array(r.ix) : r.ix, false));
    const mesh = doc.createMesh(`lod${l}`).addPrimitive(prim);
    scene.addChild(doc.createNode(`lod${l}`).setMesh(mesh).setTranslation(lo).setScale([ext, ext, ext]));
    tris.push(r.ix.length / 3);
  }
  const { geo, ...extras } = meta;
  void geo;
  scene.setExtras({ ...extras, tris });
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const glb = await io.writeBinary(doc);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, `${id}.glb`), glb);
  const kb = (k) => Math.round(readFileSync(path.join(dir, `${k}.webp`)).length / 1024);
  console.log(`${id}: ${tris.join(' / ')} tris (${shaved}), ${Math.round(glb.length / 1024)} KB (color ${kb('color')}, nrm ${kb('nrm')}, mask ${kb('mask')})`);
  return glb.length;
}
void compact;

let total = 0;
const ids = process.argv.slice(2);
for (const id of ids.length ? ids : readdirSync(BODIES).filter((d) => existsSync(path.join(BODIES, d, 'meta.json')))) total += await packBody(id);
console.log(`total ${(total / 1048576).toFixed(1)} MB`);
