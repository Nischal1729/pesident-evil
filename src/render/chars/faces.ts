import * as THREE from 'three';

/**
 * The movements of the faces (public/models/characters/faces.bin, written by tools/characters/faces.py) as one small texture per body:
 * a column for every vertex of the head that can move, two rows for every shape (where it goes, how its normal turns). The vertex shader
 * adds up the shapes a character wears at the moment (their weights stand in its row of the pose texture), at the first level of detail only.
 */
export interface FaceGeo {
  tex: THREE.DataTexture;
  /** metres at full deflection, per shape */
  scale: Float32Array;
}

interface Head { shapes: string[]; bodies: Record<string, { map: [number, number]; n: number; s: [number, number, number, number][] }> }

/** weights a character can carry: what the file holds, filled up to whole texels */
export const SHAPES = 40;
/** texels after the other parameters: where the eyes point, state of the skin, weights */
export const FACE_TEXELS = 2 + SHAPES / 4;

export class FaceSet {
  /** name of a shape -> its place */
  readonly index = new Map<string, number>();
  private constructor(private head: Head, private buf: ArrayBuffer, private base: number) { head.shapes.forEach((n, i) => this.index.set(n, i)); }

  static async load(url: string): Promise<FaceSet | null> {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(String(r.status));
      const buf = await r.arrayBuffer(), dv = new DataView(buf);
      if (dv.getUint32(0, true) !== 0x43464550) throw new Error('not a face file');
      const len = dv.getUint32(4, true);
      return new FaceSet(JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len)).trim()), buf, 8 + len);
    } catch (e) { console.warn(`[characters] no faces ${url}`, e); return null; }
  }

  /**
   * Gives the levels of detail of a body the attribute `aFace` (column + 1, 0 = does not move) and builds its texture.
   * `own`: vertices of the first level that came out of the file; what follows are hair cards, of which the lashes go with the lids.
   */
  fit(id: string, lods: THREE.BufferGeometry[], own: number, eye: THREE.Vector3): FaceGeo | null {
    const h = this.head.bodies[id];
    if (!h) return null;
    const at = (o: number): number => this.base + o, N = this.head.shapes.length, g = lods[0];
    const map = new Uint16Array(this.buf.slice(at(h.map[0]), at(h.map[0]) + h.map[1] * 4)), m = h.map[1], n = h.n;
    const P = g.getAttribute('position').array as Float32Array, total = g.getAttribute('position').count, R = g.getAttribute('aRegion').array as Uint8Array, ix = g.index!.array;
    // ---- which point of the avatar's file every vertex is
    const raw = new Int32Array(own).fill(-1), home = new Int32Array(n).fill(-1);
    for (let i = 0; i < m; i++) { raw[map[i * 2]] = map[i * 2 + 1]; home[map[i * 2 + 1]] = map[i * 2]; }
    const lash: number[] = [];
    for (let i = own; i < total; i++) if (R[i * 4] === 3 && R[i * 4 + 1] === 255) lash.push(i);
    const tris: number[] = [];
    for (let i = 0; i < ix.length; i += 3) if (ix[i] < own && ix[i + 1] < own && ix[i + 2] < own && (raw[ix[i]] >= 0 || raw[ix[i + 1]] >= 0 || raw[ix[i + 2]] >= 0)) tris.push(ix[i], ix[i + 1], ix[i + 2]);
    // ---- roots of the lashes: the three points of the lid next to each
    const near = new Map<number, [number, number][]>();
    for (let k = 0; k < lash.length; k += 3) {
      const r = lash[k], d: [number, number][] = [];
      for (let j = 0; j < n; j++) { const v = home[j]; if (v < 0 || R[v * 4] !== 3) continue; const q = (P[v * 3] - P[r * 3]) ** 2 + (P[v * 3 + 1] - P[r * 3 + 1]) ** 2 + (P[v * 3 + 2] - P[r * 3 + 2]) ** 2; if (q < 1e-4) d.push([j, q]); }
      d.sort((a, b) => a[1] - b[1]);
      const w = d.slice(0, 3).map(([j, q]): [number, number] => [j, 1 / (q + 1e-7)]), s = w.reduce((a, q) => a + q[1], 0) || 1;
      near.set(r, w.map(([j, q]) => [j, q / s]));
    }
    const F = m + lash.length, data = new Uint8Array(F * N * 2 * 4).fill(128), scale = new Float32Array(N), D = new Float32Array(n * 3), L = new Float32Array(lash.length * 3);
    const n0 = new Float32Array(n * 3), n1 = new Float32Array(n * 3);
    const normals = (out: Float32Array, moved: boolean): void => {
      out.fill(0);
      const c = new Float64Array(9);
      for (let t = 0; t < tris.length; t += 3) {
        for (let k = 0; k < 3; k++) { const v = tris[t + k], j = raw[v]; for (let a = 0; a < 3; a++) c[k * 3 + a] = P[v * 3 + a] + (moved && j >= 0 ? D[j * 3 + a] : 0); }
        const ax = c[3] - c[0], ay = c[4] - c[1], az = c[5] - c[2], bx = c[6] - c[0], by = c[7] - c[1], bz = c[8] - c[2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
        for (let k = 0; k < 3; k++) { const j = raw[tris[t + k]]; if (j >= 0) { out[j * 3] += x; out[j * 3 + 1] += y; out[j * 3 + 2] += z; } }
      }
      for (let j = 0; j < n * 3; j += 3) { const l = Math.hypot(out[j], out[j + 1], out[j + 2]) || 1; out[j] /= l; out[j + 1] /= l; out[j + 2] /= l; }
    };
    normals(n0, false);
    for (let s = 0; s < N; s++) {
      const [bo, o, , k] = h.s[s], bits = new Uint8Array(this.buf, at(bo), Math.ceil(n / 8)), b = new Int8Array(this.buf, at(o));
      D.fill(0);
      for (let j = 0, q = 0; j < n; j++) if (bits[j >> 3] & (1 << (j & 7))) { D[j * 3] = (b[q++] * k) / 127; D[j * 3 + 1] = (b[q++] * k) / 127; D[j * 3 + 2] = (b[q++] * k) / 127; }
      // lashes turn with the lid about the eyeball
      let most = k;
      for (let q = 0; q < lash.length; q += 3) {
        const r = lash[q], e = [0, 0, 0], sx = Math.sign(P[r * 3]);
        for (const [j, w] of near.get(r)!) for (let a = 0; a < 3; a++) e[a] += D[j * 3 + a] * w;
        const y = P[r * 3 + 1] - eye.y, z = P[r * 3 + 2] - (eye.z - 0.012), turn = Math.abs(e[0]) + Math.abs(e[1]) + Math.abs(e[2]) < 1e-5 ? 0 : Math.atan2(y, z) - Math.atan2(y + e[1], z + e[2]), c = Math.cos(turn), i = Math.sin(turn);
        void sx;
        for (let v = 0; v < 3; v++) {
          const u = r + v, dy = P[u * 3 + 1] - P[r * 3 + 1], dz = P[u * 3 + 2] - P[r * 3 + 2], l = (q + v) * 3;
          L[l] = e[0]; L[l + 1] = e[1] + dy * c - dz * i - dy; L[l + 2] = e[2] + dy * i + dz * c - dz;
          most = Math.max(most, Math.abs(L[l]), Math.abs(L[l + 1]), Math.abs(L[l + 2]));
        }
      }
      scale[s] = most;
      normals(n1, true);
      const row = s * 2 * F * 4, put = (i: number, x: number, y: number, z: number): void => { data[i] = 128 + Math.round(x * 127); data[i + 1] = 128 + Math.round(y * 127); data[i + 2] = 128 + Math.round(z * 127); };
      for (let i = 0; i < m; i++) {
        const j = map[i * 2 + 1] * 3;
        put(row + i * 4, D[j] / most, D[j + 1] / most, D[j + 2] / most);
        put(row + (F + i) * 4, (n1[j] - n0[j]) / 2, (n1[j + 1] - n0[j + 1]) / 2, (n1[j + 2] - n0[j + 2]) / 2);
      }
      for (let i = 0; i < lash.length; i++) put(row + (m + i) * 4, L[i * 3] / most, L[i * 3 + 1] / most, L[i * 3 + 2] / most);
    }
    const col = new Uint16Array(total);
    for (let i = 0; i < m; i++) col[map[i * 2]] = i + 1;
    lash.forEach((v, i) => { col[v] = m + i + 1; });
    lods.forEach((q, l) => q.setAttribute('aFace', new THREE.BufferAttribute(l ? new Uint16Array(q.getAttribute('position').count) : col, 1)));
    const tex = new THREE.DataTexture(data, F, N * 2, THREE.RGBAFormat);
    tex.minFilter = tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return { tex, scale };
  }
}
