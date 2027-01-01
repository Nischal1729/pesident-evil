/**
 * Which plain shapes the world is made of, and which line of which builder made them: every box, beam and cylinder is
 * counted at its call, with its sizes and a place to go and look at it. The list behind reference/OBJECTS.md.
 *   node tools/test/run.mjs tools/test/inventory.mjs --size 320x180        OUT=media/inventory.json keeps it
 */
import { SourceMap } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const PATCH = `
;{ const I = (globalThis.__INV = new Map()), rot = (x) => +x.toFixed(2);
  const note = (kind, p, d) => { const s = new Error().stack.split('\\n').slice(3).filter((l) => !/world\\/(buildings|kit|gjb\\/util|gjb\\/operaKit|be\\/frame|openings|bayfacade)\\.ts/.test(l)).slice(0, 2).map((l) => (l.match(/(\\/src\\/[^?):]+)[^:]*:(\\d+):(\\d+)/) ?? []).slice(1).join(':')).join('|');
    const k = kind + '|' + s, e = I.get(k); if (e) { e.n++; for (let i = 0; i < 3; i++) { e.lo[i] = Math.min(e.lo[i], d[i]); e.hi[i] = Math.max(e.hi[i], d[i]); } } else I.set(k, { n: 1, p: p.map(rot), lo: [...d], hi: [...d] }); };
  const wrap = (name, f) => { const o = GeoBuffer.prototype[name]; let deep = 0; GeoBuffer.prototype[name] = function (...a) { if (!globalThis.__INVIN) { globalThis.__INVIN = 1; try { f(a); return o.apply(this, a); } finally { globalThis.__INVIN = 0; } } return o.apply(this, a); }; };
  wrap('box', (a) => note('box', [a[0], a[1], a[2]], [a[3], a[4], a[5]])); wrap('softBox', (a) => note('soft', [a[0], a[1], a[2]], [a[3], a[4], a[5]]));
  wrap('beam', (a) => note('beam', a[0], [Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1], a[1][2] - a[0][2]), a[2], a[3]])); wrap('cylinder', (a) => note('cyl', [a[0], a[1], a[2]], [a[3] * 2, a[4], a[3] * 2])); }
`;
export const options = { size: '320x180' };
export default async (t) => {
  const maps = new Map();
  await t.page.setRequestInterception(true);
  t.page.on('request', async (r) => {
    if (!/\/src\/world\/buildings\.ts/.test(r.url())) return r.continue();
    const body = await (await fetch(r.url())).text(), cut = body.lastIndexOf('//# sourceMappingURL'); // (the map stays last)
    await r.respond({ status: 200, contentType: 'text/javascript', body: body.slice(0, cut) + PATCH + body.slice(cut) });
  });
  await t.page.reload({ waitUntil: 'domcontentloaded' }); await t.ready();
  const raw = await t.evaluate(() => [...window.__INV].map(([k, e]) => [k, e]));
  const where = async (s) => { // transformed line → source line
    if (!s) return null; const [file, l, c] = s.split(':');
    if (!maps.has(file)) { const b = await (await fetch(t.url.replace(/\/$/, '') + file)).text(), m = b.match(/sourceMappingURL=data:application\/json;[^,]*,(\S+)\s*$/); maps.set(file, m ? new SourceMap(JSON.parse(Buffer.from(m[1], 'base64').toString())) : null); }
    const m = maps.get(file), e = m?.findEntry(+l - 1, +c - 1); return { file: file.replace('/src/', ''), line: e?.originalLine !== undefined ? e.originalLine + 1 : +l };
  };
  const src = new Map(), lines = (f) => { if (!src.has(f)) src.set(f, readFileSync('src/' + f, 'utf8').split('\n')); return src.get(f); };
  const fn = (f, l) => { const L = lines(f); for (let i = Math.min(l, L.length) - 1; i >= 0; i--) { const m = L[i].match(/^(?:export )?(?:async )?(?:function|const|class) (\w+)/) ?? L[i].match(/^ {2}(?:private |protected |override |static )*(\w+)\(.*\{$/); if (m && !/^(if|for|while|switch)$/.test(m[1])) return m[1]; } return '?'; };
  const note = (f, l) => { const L = lines(f); for (let i = l - 1; i >= Math.max(0, l - 9); i--) { const m = L[i].match(/\/\/ ?[-= ]*(.{6,})$/) ?? L[i].match(/^\s*\/\*\* (.+?)(?:\*\/)?$/); if (m) return m[1].trim().slice(0, 90); } return ''; };
  const rows = [];
  for (const [k, e] of raw) { const [kind, a, b] = k.split('|'), A = await where(a), B = await where(b); if (A) rows.push({ kind, ...A, fn: fn(A.file, A.line), by: B && `${B.file}:${B.line} ${fn(B.file, B.line)}`, note: note(A.file, A.line), ...e, lo: e.lo.map((v) => +v.toFixed(3)), hi: e.hi.map((v) => +v.toFixed(3)) }); }
  rows.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(rows));
  const per = new Map(); for (const r of rows) { const k = `${r.file} ${r.fn}`, e = per.get(k) ?? { n: 0, sites: new Set() }; e.n += r.n; e.sites.add(r.line); per.set(k, e); }
  t.log([...per].map(([k, e]) => `${String(e.n).padStart(6)} ${String(e.sites.size).padStart(4)}  ${k}`).join('\n'));
};
