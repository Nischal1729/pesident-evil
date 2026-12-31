/**
 * Packs the raw Blender exports into public/models/weapons: WebP textures + meshopt geometry.
 *   npm i --prefix media/_tools @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
 *   node tools/weapons/pack.mjs [names...]
 * Named nodes (muzzle, slide, magazine, mk2 ...) are the contract with the game: nothing here flattens or joins nodes.
 */
import { createRequire } from 'node:module';
import { readdirSync, statSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const req = createRequire(join(root, 'media/_tools/package.json'));
const imp = (n) => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await imp('@gltf-transform/core');
const { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions');
const { dedup, prune, weld, meshopt, textureCompress } = await imp('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder } = await imp('meshoptimizer');
const sharp = (await imp('sharp')).default;
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;

const RAW = join(root, 'media/weapons_work/raw');
const OUT = join(root, 'public/models/weapons');
mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const want = process.argv.slice(2);
let total = 0;
for (const f of readdirSync(RAW).filter((n) => n.endsWith('.glb')).sort()) {
  const name = f.slice(0, -4);
  if (want.length && !want.includes(name)) continue;
  const doc = await io.read(join(RAW, f));
  for (const m of doc.getRoot().listMaterials()) {
    m.setExtras({});
    if (m.getName().startsWith('glow_')) { m.setBaseColorFactor([0.02, 0.02, 0.02, 1]); m.setMetallicFactor(0); m.setRoughnessFactor(0.4); }
  }
  await doc.transform(
    dedup(), prune({ keepLeaves: true, keepAttributes: false }), weld(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /baseColor|emissive/, quality: 86, effort: 6 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /normal/, quality: 84, effort: 6 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /metallicRoughness|occlusion/, quality: 80, effort: 6 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 13 }),
  );
  const out = join(OUT, f);
  await io.write(out, doc);
  const kb = statSync(out).size / 1024;
  total += kb;
  let tris = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += p.getIndices().getCount() / 3;
  console.log(name.padEnd(12), `${kb.toFixed(0)} KB`.padStart(8), `${tris} tris`, doc.getRoot().listNodes().filter((n) => !n.getMesh()).map((n) => n.getName()).join(' '));
}
console.log('total', (total / 1024).toFixed(2), 'MB');
