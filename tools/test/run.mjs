import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from './harness.mjs';

const args = process.argv.slice(2);
const opt = {};
const files = [];
for (let i = 0; i < args.length; i++) { if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i]; else files.push(args[i]); }
const mod = await import(pathToFileURL(path.resolve(files[0])).href);
const t0 = Date.now();
const t = await launch({ ...mod.options, ...opt });
let code = 0;
try {
  const r = await mod.default(t, opt);
  if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1));
} catch (e) { console.error('SCENARIO FAILED', e); code = 1; }
if (t.errors.length) { console.log(`page errors (${t.errors.length}):`); for (const e of [...new Set(t.errors)].slice(0, 12)) console.log('  ' + e.slice(0, 400)); }
await t.close();
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(code);
