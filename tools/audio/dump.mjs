// Writes the campaign's spoken lines as JSON for voices.py: node tools/audio/dump.mjs > lines.json
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../..', import.meta.url));
const vite = await createServer({ root, logLevel: 'silent', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const m = await vite.ssrLoadModule('/src/sim/campaign/script.ts');
process.stdout.write(JSON.stringify(Object.entries(m.SCRIPT).map(([id, l]) => ({ id, ...l, radio: m.SPEAKERS[l.who].radio })), null, 1));
await vite.close();
