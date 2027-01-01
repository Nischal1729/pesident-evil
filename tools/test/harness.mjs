/**
 * Silent, headless test harness: serves the working tree with Vite, opens it in headless Chrome (GPU on, audio muted)
 * and hands a scenario a loaded game to drive frame by frame. Nothing is shown or played on the machine.
 *
 *   node tools/test/run.mjs <scenario.mjs> [--size 1600x900] [--quality high] [--out media/shots/x] [--query flat]
 *
 * A scenario exports default async (t) => {...}; `t` has page, start(), step(), evaluate(), shot(), log().
 */
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ROOT = path.resolve(import.meta.dirname, '../..');

export async function launch({ size = '1600x900', quality = 'high', out = 'media/shots/test', query = '', dpr = 1, url = null, pageName = '', chromeArgs = [] } = {}) {
  const [width, height] = size.split('x').map(Number);
  const outDir = path.resolve(ROOT, out);
  mkdirSync(outDir, { recursive: true });
  let server = null;
  if (!url) {
    // no file watching or HMR: other work in the tree must not reload a running test
    // Checkouts share node_modules by a link: each keeps its own cache of prepared packages (or VITE_TEST_CACHE), else a run
    // that rebuilds it breaks the others while they load (504)
    const cacheDir = process.env.VITE_TEST_CACHE ? path.resolve(ROOT, process.env.VITE_TEST_CACHE) : path.join(realpathSync(path.join(ROOT, 'node_modules')), `.vite-test-${path.basename(ROOT)}`);
    server = await createServer({ root: ROOT, cacheDir, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null, fs: { allow: [ROOT, realpathSync(path.join(ROOT, 'node_modules'))] } } });
    await server.listen();
    url = `http://127.0.0.1:${server.httpServer.address().port}/`;
  }
  const launch = () => puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    pipe: true,
    defaultViewport: { width, height, deviceScaleFactor: dpr },
    args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--hide-scrollbars', '--js-flags=--max-old-space-size=8192', ...chromeArgs],
  });
  // when several browsers start at the same moment, one sometimes never opens its page: give that one up and start another
  let browser = null, page = null;
  for (let k = 0; !page; k++) {
    browser = await launch();
    page = await Promise.race([browser.newPage().catch(() => null), new Promise((ok) => setTimeout(ok, 25000, null))]);
    if (page) break;
    browser.process()?.kill('SIGKILL');
    if (k >= 4) throw new Error('the browser does not open a page (machine too busy?)');
    console.log(`(the browser did not open a page, another try: ${k + 1})`);
    await new Promise((ok) => setTimeout(ok, 1000 + Math.random() * 3000));
  }
  page.setDefaultTimeout(180000);
  // co-op without the public PeerJS broker (broker.mjs)
  let own = null;
  if (process.env.BROKER === 'local') {
    const B = await import('./broker.mjs'), open = browser.newPage.bind(browser); own = await B.broker();
    await page.evaluateOnNewDocument(B.redirect, own.port); browser.newPage = async (...a) => { const p = await open(...a); await p.evaluateOnNewDocument(B.redirect, own.port); return p; };
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); if (process.env.VERBOSE) console.log(`[${m.type()}]`, m.text()); });
  // geometry given away after the start (src/render/lean.ts): in tests a late reader is to fail, not to find nothing. Tools that read it: query 'keepgeo'
  await page.evaluateOnNewDocument(() => { window.__strictGeo = true; });
  await page.evaluateOnNewDocument((q) => {
    const K = 'pesident-evil.settings.v1';
    try { const s = JSON.parse(localStorage.getItem(K) ?? '{}'); localStorage.setItem(K, JSON.stringify({ ...s, quality: q })); } catch { /* storage blocked */ }
  }, quality);
  await page.goto(url + pageName + (query ? `?${query}` : ''), { waitUntil: 'domcontentloaded' });

  const t = {
    page, browser, errors, url, outDir,
    log: (...a) => console.log(...a),
    evaluate: (fn, ...args) => page.evaluate(fn, ...args),
    async ready() {
      await page.waitForFunction(() => window.game?.menu?.current === 'main', { polling: 200, timeout: 180000 });
    },
    /** Start a solo game and take over the frame loop (deterministic 60 Hz clock). */
    async start({ tod = 0.05, hud = false, freeze = true, game = { mode: 'endless' } } = {}) {
      await t.ready();
      await page.evaluate(async ({ tod, hud, freeze, game }) => {
        const g = window.game;
        await g.startGame(game);
        await new Promise((r) => setTimeout(r, 200));
        window.requestAnimationFrame = () => 0;
        g.input.locked = true;
        g.input.requestLock = () => {};
        g.pause = () => {};
        const w = g.world;
        if (freeze) { w.updateTimeOfDay = () => {}; w.timeOfDay = tod; g.lastTod = -1; }
        let clock = performance.now();
        window.T = {
          step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) { clock += dt * 1000; g.loop(clock); } },
          /** free camera until cleared: [x,y,z, lookx,looky,lookz, fov] */
          cam: null,
        };
        g.last = clock;
        const upd = g.rig.update.bind(g.rig);
        g.rig.update = (...a) => {
          const c = window.T.cam;
          if (!c) return upd(...a);
          const cam = g.engine.camera;
          cam.position.set(c[0], c[1], c[2]);
          cam.up.set(0, 1, 0);
          cam.lookAt(c[3], c[4], c[5]);
          const f = c[6] ?? 60;
          if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); }
        };
        // the sharp shadow map follows the player; with the free camera it follows the camera, as if the player stood there
        const follow = g.sky.follow.bind(g.sky);
        g.sky.follow = (p) => follow(window.T.cam ? g.engine.camera.position : p);
        document.getElementById('ui').style.visibility = hud ? '' : 'hidden';
      }, { tod, hud, freeze, game });
    },
    step: (n = 1) => page.evaluate((k) => { window.T.step(k); }, n),
    cam: (c) => page.evaluate((v) => { window.T.cam = v; }, c),
    tod: (v) => page.evaluate((x) => { const g = window.game; g.world.timeOfDay = x; g.lastTod = -1; }, v),
    /** Save what the page shows (canvas + HUD) as a jpg. */
    async shot(name, frames = 2) {
      await page.evaluate((k) => { window.T?.step(k); }, frames);
      const file = path.join(outDir, name.endsWith('.jpg') ? name : `${name}.jpg`);
      const data = await page.evaluate(() => {
        const g = window.game;
        if (!g?.world || !window.T) return null;
        window.T.step(1, 0);
        return g.engine.renderer.domElement.toDataURL('image/jpeg', 0.9);
      });
      const hud = await page.evaluate(() => document.getElementById('ui')?.style.visibility !== 'hidden');
      if (data && !hud) writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
      else await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
      return file;
    },
    async close() { own?.close(); await browser.close().catch(() => {}); await server?.close().catch(() => {}); },
  };
  return t;
}
