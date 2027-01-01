/**
 * Finds hollow edges: places where a player sees the back of a surface (real materials are single-sided, so that is a
 * hole: a raised sheet without a side wall, a deck without an underside, an open end) or nothing at all below the horizon.
 * From a grid of points a player can walk to, at eye height and just above the floor, the static scene is drawn four ways
 * round with a material that writes the world position and which side is seen; seen backs are collected by place.
 *   node tools/test/run.mjs tools/test/edges.mjs --quality low [--box x0,z0,x1,z1]
 *   STEP=3 grid in metres, REACH=22 how far a hole counts, TOP=60 places, MINA=0.02 m2, LOW=1 floor-level views, SHOTS=n
 *   pictures of the worst n (as the player sees them), Y0 / Y1 floor heights to walk on, WHO=regexp only these meshes
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
export default async (t, opt) => {
  await t.start({ hud: false, game: { mode: 'endless' } });
  const env = process.env, box = opt.box?.split(',').map(Number) ?? [-90, -230, 230, 130];
  const r = await t.evaluate(async ({ box, STEP, REACH, TOP, MINA, LOW, Y0, Y1, WHO }) => {
    const T = await import('/node_modules/.vite/deps/three.js').catch(() => null) ?? await import('three');
    const g = window.game, w = g.world, nav = w.nav, R = g.engine.renderer, scene = g.engine.scene, who = WHO ? new RegExp(WHO) : null;
    for (const q of w.gates) nav.setGateClosed(q.index, false);
    nav.request('player', [{ x: 128, y: 3.2, z: -126 }], 1e6); for (let i = 0; i < 60; i++) await new Promise((f) => setTimeout(f, 25));
    const pts = [], seen = new Set(), C = w.collision;
    for (let x = box[0] + STEP / 2; x < box[2]; x += STEP) for (let z = box[1] + STEP / 2; z < box[3]; z += STEP) for (let h = Y0; h <= Y1; h += 1) {
      // the nearest walkable spot in the cell
      for (const [dx, dz] of [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]]) {
        const X = x + dx, Z = z + dz, y = nav.surfaceY(X, Z, h); if (y === null || y < Y0 - 0.5 || y > Y1 + 0.5 || !(nav.cost('player', X, Z, y) < 60000)) continue;
        const top = C.groundAt(X, Z, y + 0.45); if (Math.abs(top - y) > 0.12 || C.blockedBand(X, Z, 0.3, y + 0.5, y + 1.6)) continue; // a floor inside something solid
        const k = `${x.toFixed(1)},${z.toFixed(1)},${Math.round(y)}`; if (!seen.has(k)) { seen.add(k); pts.push([X, y, Z]); } break;
      }
    }
    scene.updateMatrixWorld(true);
    const pr = { value: new T.Vector2() }, names = [], undo = [], redo = [], vs = `#include <common>
      #include <batching_pars_vertex>
      varying vec3 vW; varying float vZ;
      void main(){ vec4 p = vec4(position, 1.);
      #include <batching_vertex>
      #ifdef USE_BATCHING
        p = batchingMatrix * p;
      #endif
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
        vec4 q = modelMatrix * p; vW = q.xyz; vec4 v = viewMatrix * q; vZ = v.z; gl_Position = projectionMatrix * v; }`;
    // a back within 2 cm behind a front does not count (two sheets back to back)
    const fs = 'varying vec3 vW; varying float vZ; uniform float id; uniform vec2 pr; void main(){ gl_FragColor = vec4(vW, gl_FrontFacing ? id : -id); float z = vZ - (gl_FrontFacing ? 0. : .02); gl_FragDepth = .5 - .5 * (pr.x + pr.y / z); }';
    const dbg = (id, m) => { const q = new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { id: { value: id }, pr }, side: T.DoubleSide, toneMapped: false }); q.forceSinglePass = true; if (m.side === T.DoubleSide) q.fragmentShader = fs.replace('gl_FrontFacing ? id : -id', 'id'); if (m.side === T.BackSide) q.fragmentShader = fs.replaceAll('gl_FrontFacing', '!gl_FrontFacing'); return q; };
    const bad = (m) => !m || m.transparent || m.alphaTest > 0 || m.depthWrite === false || m.visible === false || (m.isShaderMaterial && m.side !== T.DoubleSide);
    scene.traverse((o) => {
      if (!o.isMesh) return; let p = o, on = true, top = ''; while (p) { if (!p.visible && !p.parent?.isLOD) on = false; /* (the renderer switches LODs by itself) */ if (/characters|story|cutscene|sky|warm|fx|weapon|view|hedge|^props$/i.test(p.name)) on = false; if (p.name && p.parent) top = p.name; p = p.parent; }
      const ms = Array.isArray(o.material) ? o.material : [o.material], was = o.visible;
      if (!on || o.isSkinnedMesh || ms.every(bad)) { undo.push(() => { o.visible = was; }); redo.push(() => { o.visible = false; }); o.visible = false; return; }
      names.push(`${top}/${(o.name || ms[0].name || ms[0].type).replace(/\|[-\d|]+$/, '')}`); const id = names.length, old = o.material, br = o.onBeforeRender, fc = o.frustumCulled;
      o.material = Array.isArray(old) ? ms.map((m) => { const q = dbg(id, bad(m) ? { side: 2 } : m); if (bad(m)) q.visible = false; return q; }) : dbg(id, ms[0]); if (/glass/.test(o.name)) o.material.side = T.FrontSide; /* panes: a wall from outside, open from inside, on purpose */ o.onBeforeRender = () => {};
      const now = o.material; undo.push(() => { o.material = old; o.onBeforeRender = br; o.frustumCulled = fc; }); redo.push(() => { o.material = now; o.onBeforeRender = () => {}; });
    });
    const N = 112, rt = new T.WebGLRenderTarget(N, N, { type: T.FloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), px = new Float32Array(N * N * 4), cam = new T.PerspectiveCamera(90, 1, 0.03, 160);
    pr.value.set(cam.projectionMatrix.elements[10], cam.projectionMatrix.elements[14]);
    const old = { rt: R.getRenderTarget(), auto: scene.matrixWorldAutoUpdate, bg: scene.background, sh: R.shadowMap.autoUpdate, cc: R.getClearColor(new T.Color()).clone(), ca: R.getClearAlpha(), ac: R.autoClear };
    scene.matrixWorldAutoUpdate = false; scene.background = null; R.shadowMap.autoUpdate = false; R.autoClear = true; R.setClearColor(0, 0);
    const inside = new Map(), cells = new Map(), voids = new Map(), t0 = performance.now(), k = 2 / N; const dist2 = (e, a, b, c) => Math.hypot(e.x / e.n - a, e.y / e.n - b, e.z / e.n - c); let views = 0;
    for (const [x, y, z] of pts) for (const h of LOW ? [1.6, 0.13] : [1.6]) for (let d = 0; d < 4; d++) {
      const a = d * Math.PI / 2 + 0.4, cx = x, cy = y + h, cz = z, view = [cx, cy, cz, Math.sin(a), Math.cos(a)];
      cam.position.set(cx, cy, cz); cam.lookAt(cx + Math.sin(a), cy, cz + Math.cos(a)); cam.updateMatrixWorld(true);
      R.setRenderTarget(rt); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(rt, 0, 0, N, N, px); views++;
      const local = new Map(); let nv = 0, vx = 0, vy = 0, close = 0, cid = 0;
      for (let i = 0; i < N * N; i++) {
        const id = px[i * 4 + 3];
        if (id > 0) continue;
        if (id === 0) { const py = ((i / N | 0) + 0.5) * k - 1; if (py < -0.12) { nv++; vx += ((i % N) + 0.5) * k - 1; vy += py; } continue; }
        const X = px[i * 4], Y = px[i * 4 + 1], Z = px[i * 4 + 2], dist = Math.hypot(X - cx, Y - cy, Z - cz); if (dist < 1) { close++; cid = -id; } if (dist > REACH || dist < 0.5) continue;
        if (who && !who.test(names[-id - 1])) continue;
        const key = `${-id}|${Math.floor(X / 2)}|${Math.floor(Y / 2)}|${Math.floor(Z / 2)}`; let e = local.get(key); if (!e) local.set(key, (e = { n: 0, a: 0, x: 0, y: 0, z: 0 }));
        e.n++; e.a += (dist * k) ** 2; e.x += X; e.y += Y; e.z += Z;
      }
      if (close > N * N * 0.42) { const key = `${cid}|${Math.round(cx / 4)}|${Math.round(cz / 4)}`, c = inside.get(key); if (!c) inside.set(key, { id: cid, view, h, n: 1 }); else c.n++; continue; } // the eye is inside something drawn: that is a list of its own
      for (const [key, e] of local) { const c = cells.get(key), eye = h > 1 && dist2(e, cx, cy, cz) > 1.1 && e.n > (c?.en ?? 0) ? view : c?.eye, en = eye === view ? e.n : c?.en ?? 0, rec = { eye, en, id: +key.split('|')[0], n: e.n, a: e.a, x: e.x / e.n, y: e.y / e.n, z: e.z / e.n, view, seen: (c?.seen ?? 0) + 1 }; if (!c || e.n > c.n) cells.set(key, rec); else { c.seen++; c.eye = eye; c.en = en; } }
      if (nv > 25) { const key = `${Math.round(cx / 6)}|${Math.round(cz / 6)}`, c = voids.get(key); if (!c || nv > c.n) voids.set(key, { n: nv, view, px: vx / nv, py: vy / nv }); }
    }
    const ms = performance.now() - t0;
    R.setRenderTarget(old.rt); scene.matrixWorldAutoUpdate = old.auto; scene.background = old.bg; R.shadowMap.autoUpdate = old.sh; R.setClearColor(old.cc, old.ca); R.autoClear = old.ac; undo.forEach((f) => f()); rt.dispose();
    // the same picture with backs in magenta, as a data URL
    window.edgePicture = (v, x, y, z, W = 800, H = 450) => {
      redo.forEach((f) => f()); scene.background = null; scene.matrixWorldAutoUpdate = false;
      const q = new T.WebGLRenderTarget(W, H, { type: T.FloatType, format: T.RGBAFormat }), d = new Float32Array(W * H * 4), c = new T.PerspectiveCamera(70, W / H, 0.03, 300);
      c.position.set(v[0], v[1], v[2]); c.lookAt(x, y, z); c.updateMatrixWorld(true); pr.value.set(c.projectionMatrix.elements[10], c.projectionMatrix.elements[14]);
      const cc = R.getClearColor(new T.Color()).clone(), ca = R.getClearAlpha(); R.setClearColor(0, 0); R.setRenderTarget(q); R.clear(); R.render(scene, c); R.readRenderTargetPixels(q, 0, 0, W, H, d); R.setRenderTarget(old.rt); R.setClearColor(cc, ca);
      undo.forEach((f) => f()); scene.background = old.bg; scene.matrixWorldAutoUpdate = old.auto; q.dispose();
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g2 = cv.getContext('2d'), im = g2.createImageData(W, H);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const a = (j * W + i) * 4, b = ((H - 1 - j) * W + i) * 4, a1 = i + 1 < W ? a + 4 : a - 4, a2 = j + 1 < H ? a + W * 4 : a - W * 4; let r = 150, gg = 190, bb = 220;
        if (d[a + 3]) { const ux = d[a1] - d[a], uy = d[a1 + 1] - d[a + 1], uz = d[a1 + 2] - d[a + 2], wx = d[a2] - d[a], wy = d[a2 + 1] - d[a + 1], wz = d[a2 + 2] - d[a + 2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz) || 1, s = 90 + 110 * Math.abs(ny / l) + 40 * Math.abs(nx / l); if (d[a + 3] < 0) { r = s + 40; gg = 0; bb = s + 20; } else r = gg = bb = s; }
        im.data[b] = r; im.data[b + 1] = gg; im.data[b + 2] = bb; im.data[b + 3] = 255;
      }
      g2.putImageData(im, 0, 0); return cv.toDataURL('image/jpeg', 0.85);
    };
    // places: neighbouring cells of any mesh, weighed by how large the hole looks from its worst point
    const list = [...cells.values()].filter((c) => c.a >= MINA && c.n >= 6).sort((a, b) => b.n - a.n), places = [];
    for (const c of list) { const p = places.find((q) => Math.hypot(q.x - c.x, (q.y - c.y) * 1.5, q.z - c.z) < 4.5); if (p) { p.sum += c.n; p.seen = Math.max(p.seen, c.seen); p.who.add(names[c.id - 1]); } else places.push({ ...c, sum: c.n, who: new Set([names[c.id - 1]]) }); }
    places.sort((a, b) => b.sum * Math.sqrt(b.seen) - a.sum * Math.sqrt(a.seen));
    const fam = new Map(); for (const c of list) { const q = fam.get(names[c.id - 1]) ?? [0, 0]; q[0] += c.a; q[1]++; fam.set(names[c.id - 1], q); }
    return { pts: pts.length, views, ms, n: places.length, cells: list.length, places: places.slice(0, TOP).map((p) => ({ ...p, who: [...p.who] })), voids: [...voids.values()].sort((a, b) => b.n - a.n).slice(0, 30), nv: voids.size, inside: [...inside.values()].sort((a, b) => b.n - a.n).slice(0, 40).map((q) => ({ ...q, who: names[q.id - 1] })), ni: inside.size, fam: [...fam].sort((a, b) => b[1][1] - a[1][1]).slice(0, 40) };
  }, { box, STEP: +(env.STEP ?? 3), REACH: +(env.REACH ?? 22), TOP: +(env.TOP ?? 60), MINA: +(env.MINA ?? 0.02), LOW: (env.LOW ?? '1') === '1', Y0: +(env.Y0 ?? -0.5), Y1: +(env.Y1 ?? 5), WHO: env.WHO ?? '' });
  const f = (n) => n.toFixed(1);
  t.log(`${r.pts} points, ${r.views} views in ${(r.ms / 1000).toFixed(0)} s: ${r.n} places (${r.cells} cells) with a visible back, ${r.nv} points that see nothing below the horizon`);
  t.log('-- by mesh'); r.fam.forEach(([n, q]) => t.log(`${String(q[1]).padStart(5)} cells ${f(q[0]).padStart(7)} m2  ${n}`));
  t.log('-- places'); r.places.forEach((p, i) => t.log(`#${i} ${String(p.sum).padStart(5)} px ${f(p.a).padStart(5)} m2 seen ${String(p.seen).padStart(3)}x at (${f(p.x)}, ${f(p.y)}, ${f(p.z)}) from (${p.view.slice(0, 3).map(f).join(', ')})  ${p.who.slice(0, 3).join(' + ')}`));
  t.log(`-- walkable points inside something drawn (${r.ni})`); r.inside.forEach((v) => t.log(`${String(v.n).padStart(5)}x at (${v.view.slice(0, 3).map(f).join(', ')}) ${v.h > 1 ? 'EYE' : 'floor'}  ${v.who}`));
  t.log('-- nothing below the horizon'); r.voids.forEach((v) => t.log(`${String(v.n).padStart(5)} px from (${v.view.slice(0, 3).map(f).join(', ')}) looking ${v.view.slice(3).map(f).join(',')} at ${f(v.px)},${f(v.py)}`));
  for (const [i, p] of r.places.slice(+(env.FROM ?? 0), +(env.FROM ?? 0) + +(env.SHOTS ?? 0)).entries()) { // as the player sees it, and with the backs in magenta
    const v = p.eye ?? p.view, n = `edge_${env.TAG ?? ''}${i + +(env.FROM ?? 0)}`; await t.cam([v[0], v[1], v[2], p.x, p.y, p.z, 70]); await t.shot(n, 3);
    writeFileSync(path.join(t.outDir, `${n}_x.jpg`), Buffer.from((await t.evaluate((a) => window.edgePicture(...a), [v, p.x, p.y, p.z])).split(',')[1], 'base64'));
  }
};
