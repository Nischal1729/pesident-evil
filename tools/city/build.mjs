/**
 * The real neighbourhood around the campus, from OpenStreetMap (ODbL), packed for the game:
 *   public/city/city.bin   building footprints with storeys and kind
 *   public/city/map.png    ground map, 1.5 m a pixel: R distance to the nearest road edge, G greenery, B road class
 *   public/city/roads.json centrelines of the bigger roads and the elevated ones (flyovers, metro viaduct)
 * Frame: metres, +x east, +z south, origin at the centroid of the Golden Jubilee Block (as in src/world/layout.ts).
 *   node tools/city/build.mjs [outDir]      reads reference/osm_1300m_*.json
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const out = path.resolve(process.argv[2] ?? path.join(root, 'public/city'));
mkdirSync(out, { recursive: true });
const load = (f) => JSON.parse(readFileSync(path.join(root, 'reference', f), 'utf8')).elements;
const LAT0 = 12.93397673, LON0 = 77.5345492, KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KZ = 110574;
const xz = (g) => [(g.lon - LON0) * KX, -(g.lat - LAT0) * KZ];
const R = 1536, N = 2048, PX = (2 * R) / N;

// drawn by hand in the game: the campus blocks (same list as tools/osm/extract.py)
const CAMPUS = new Set([1257468893, 424687846, 199316438, 199315793, 351161043, 347418529, 691137806, 691138811, 199316660, 1182315667]);
const area = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
const cen = (p) => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; };
const hash = (n) => { let h = n >>> 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const segD = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; let t = l ? ((px - a[0]) * dx + (pz - a[1]) * dz) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz); };
/** Douglas-Peucker on a closed ring */
function simplify(p, tol) {
  const dp = (q) => { if (q.length < 3) return q; let m = 0, k = 0; for (let i = 1; i < q.length - 1; i++) { const d = segD(q[i][0], q[i][1], q[0], q[q.length - 1]); if (d > m) { m = d; k = i; } } return m > tol ? [...dp(q.slice(0, k + 1)).slice(0, -1), ...dp(q.slice(k))] : [q[0], q[q.length - 1]]; };
  let f = 0, fd = 0; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]); if (d > fd) { fd = d; f = i; } }
  return [...dp(p.slice(0, f + 1)).slice(0, -1), ...dp([...p.slice(f), p[0]]).slice(0, -1)];
}

// ------------------------------------------------------------------------------------------ roads
const WIDTH = { motorway: 11, trunk: 11, motorway_link: 6.5, trunk_link: 6.5, secondary: 11, tertiary: 8, tertiary_link: 6, residential: 5.6, living_street: 5, service: 4, unclassified: 5.5, pedestrian: 4, track: 3 };
const CLASS = { motorway: 1, trunk: 1, motorway_link: 0.9, trunk_link: 0.9, secondary: 0.75, tertiary: 0.6, tertiary_link: 0.6, track: 0.15 };
const ways = load('osm_1300m_wayhighway.json').filter((w) => w.type === 'way' && w.geometry);
const roads = [], elevated = [], greens = [];
for (const w of ways) {
  const t = w.tags ?? {}, pts = w.geometry.map(xz);
  const layer = Number(t.layer ?? 0) || 0;
  if (t.railway === 'subway' && t.bridge) { elevated.push({ kind: 'metro', layer, width: 9, pts }); continue; }
  if (WIDTH[t.highway]) {
    if (t.bridge && layer > 0 && /motorway|trunk|secondary/.test(t.highway)) { elevated.push({ kind: 'road', layer, width: WIDTH[t.highway], name: t.name ?? '', pts }); continue; }
    if (t.tunnel) continue;
    roads.push({ kind: t.highway, width: WIDTH[t.highway] * (Number(t.lanes) >= 3 ? 1.35 : 1), cls: CLASS[t.highway] ?? 0.4, pts });
  }
  const g = t.leisure === 'park' || t.leisure === 'garden' ? 0.8 : t.natural === 'wood' ? 1 : t.natural === 'scrub' || t.natural === 'wetland' ? 0.7 : t.landuse === 'grass' || t.landuse === 'village_green' || t.landuse === 'recreation_ground' || t.landuse === 'cemetery' ? 0.55 : t.leisure === 'pitch' ? 0.25 : 0;
  if (g && pts.length > 3) greens.push({ g, pts });
}

// ------------------------------------------------------------------------------------------ ground map
const sd = new Float32Array(N * N).fill(12), cls = new Float32Array(N * N), green = new Float32Array(N * N);
const px = (v) => (v + R) / PX - 0.5;
for (const r of roads) {
  const h = r.width / 2, reach = h + 12;
  for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i];
    const x0 = Math.max(0, Math.floor(px(Math.min(a[0], b[0]) - reach))), x1 = Math.min(N - 1, Math.ceil(px(Math.max(a[0], b[0]) + reach)));
    const z0 = Math.max(0, Math.floor(px(Math.min(a[1], b[1]) - reach))), z1 = Math.min(N - 1, Math.ceil(px(Math.max(a[1], b[1]) + reach)));
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const d = segD((x + 0.5) * PX - R, (z + 0.5) * PX - R, a, b) - h, k = z * N + x;
      if (d < sd[k]) { sd[k] = d; cls[k] = r.cls; }
    }
  }
}
function fill(p, f) {
  let z0 = Infinity, z1 = -Infinity; for (const q of p) { z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
  for (let z = Math.max(0, Math.ceil(px(z0))); z <= Math.min(N - 1, Math.floor(px(z1))); z++) {
    const wz = (z + 0.5) * PX - R, xs = [];
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > wz !== p[j][1] > wz) xs.push(p[i][0] + ((wz - p[i][1]) * (p[j][0] - p[i][0])) / (p[j][1] - p[i][1]));
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(px(xs[i]))); x <= Math.min(N - 1, Math.floor(px(xs[i + 1]))); x++) f(z * N + x);
  }
}
for (const g of greens) fill(g.pts, (k) => { green[k] = Math.max(green[k], g.g); });

// ------------------------------------------------------------------------------------------ buildings
const bl = [];
let named = 0;
for (const w of load('osm_1300m_waybuilding.json')) {
  const t = w.tags ?? {};
  if (!t.building || CAMPUS.has(w.id) || !w.geometry || w.geometry.length < 4) continue;
  let p = w.geometry.map(xz); p.pop();
  p = simplify(p, 0.45);
  if (p.length < 3 || p.length > 60) continue;
  if (area(p) < 0) p.reverse();
  const A = Math.abs(area(p));
  if (A < 14) continue;
  const c = cen(p);
  if (Math.abs(c[0]) > R - 40 || Math.abs(c[1]) > R - 40) continue;
  const h = hash(w.id), h2 = hash(w.id ^ 0x5bd1e995);
  const k = Math.min(N - 1, Math.max(0, Math.round(px(c[1])))) * N + Math.min(N - 1, Math.max(0, Math.round(px(c[0]))));
  const nearBig = sd[k] < 11 && cls[k] >= 0.6;
  // kind: 0 house, 1 apartment tower, 2 shed, 3 shops below and flats above (main roads), 4 institution
  let kind = 0, lv = [2, 2, 3, 3, 3, 4, 4, 1][Math.floor(h * 8)];
  if (A < 40) lv = h < 0.6 ? 1 : 2;
  if (A > 420) { kind = 4; lv = 3 + Math.floor(h * 3); }
  if (A > 1500) { kind = h < 0.5 ? 2 : 4; lv = kind === 2 ? 2 : 4; }
  if (nearBig && A > 60 && A < 700) { kind = 3; lv = 3 + Math.floor(h * 3.4); }
  if (t.building === 'apartments' || /Sobha|Sattva|Salarpuria|Skywalk|Sunny Apts/i.test(t.name ?? '')) { kind = 1; lv = 9 + Math.floor(h * 8); }
  if (t.building === 'roof') { kind = 2; lv = 1; }
  if (/Clubhouse|Mutt|Mandira|Devasthana|School|Tollgate/i.test(t.name ?? '')) { kind = 4; lv = 2; }
  const tag = parseInt(t['building:levels'], 10); if (tag > 0) lv = Math.min(30, tag);
  if (lv >= 8) kind = 1;
  if (t.name) named++;
  bl.push({ p, lv, kind, seed: Math.floor(h2 * 256), c });
}
// sort into a coarse grid so a chunk is one contiguous run
const CH = 256; const cell = (b) => Math.floor((b.c[1] + R) / CH) * 64 + Math.floor((b.c[0] + R) / CH);
bl.sort((a, b) => cell(a) - cell(b));
let nv = 0; for (const b of bl) nv += b.p.length;
const buf = Buffer.alloc(12 + bl.length * 4 + nv * 4);
buf.write('CITY', 0); buf.writeUInt32LE(bl.length, 4); buf.writeUInt32LE(nv, 8);
let o = 12;
for (const b of bl) { buf[o++] = b.p.length; buf[o++] = b.lv; buf[o++] = b.kind; buf[o++] = b.seed; }
for (const b of bl) for (const q of b.p) { buf.writeInt16LE(Math.round(q[0] * 20), o); buf.writeInt16LE(Math.round(q[1] * 20), o + 2); o += 4; }
writeFileSync(path.join(out, 'city.bin'), buf);

// ------------------------------------------------------------------------------------------ write
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const h = Buffer.alloc(8); h.writeUInt32BE(d.length, 0); h.write(t, 4); const e = Buffer.alloc(4); e.writeUInt32BE(crc(Buffer.concat([h.subarray(4), d])), 0); return Buffer.concat([h, d, e]); };
const raw = Buffer.alloc(N * (N * 3 + 1));
for (let z = 0; z < N; z++) {
  const r0 = z * (N * 3 + 1); raw[r0] = 2; // PNG filter: up
  for (let x = 0; x < N; x++) {
    const v = (k) => [Math.round(255 * Math.min(1, Math.max(0, 0.5 + sd[k] / 24))), Math.round(255 * green[k]), Math.round(255 * cls[k])];
    const a = v(z * N + x), b = z ? v((z - 1) * N + x) : [0, 0, 0];
    for (let c = 0; c < 3; c++) raw[r0 + 1 + x * 3 + c] = (a[c] - b[c]) & 255;
  }
}
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(N, 0); ihdr.writeUInt32BE(N, 4); ihdr[8] = 8; ihdr[9] = 2;
writeFileSync(path.join(out, 'map.png'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
const rnd = (p) => p.map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]);
writeFileSync(path.join(out, 'roads.json'), JSON.stringify({ attribution: 'Map data (c) OpenStreetMap contributors, ODbL', size: 2 * R, main: roads.filter((r) => r.cls >= 0.6).map((r) => ({ w: r.width, c: r.cls, p: rnd(r.pts) })), elevated: elevated.map((r) => ({ kind: r.kind, layer: r.layer, w: r.width, p: rnd(r.pts) })) }));
const lens = (n) => bl.filter((b) => b.kind === n).length;
console.log(`buildings ${bl.length} (${named} named), corners ${nv}, house ${lens(0)} tower ${lens(1)} shed ${lens(2)} shops ${lens(3)} institution ${lens(4)}; roads ${roads.length}, elevated ${elevated.length}, green ${greens.length}`);
