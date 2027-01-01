/**
 * A PeerJS broker of our own for the co-op tests, on this machine only: BROKER=local node tools/test/run.mjs tools/test/coop.mjs …
 * The public one (0.peerjs.com) is somebody else's service: it can be down, and need not put up with test browsers. This one speaks as much of
 * the protocol as two or three pages need: an id, OPEN, and passing OFFER / ANSWER / CANDIDATE / LEAVE on; a message for somebody
 * who is not there yet waits five seconds, then EXPIRE goes back. What the game itself does stays as it is: pages are only told another address.
 */
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';

export async function broker() {
  const who = new Map(), http = createServer((q, a) => { a.writeHead(200, { 'content-type': 'text/plain', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }); a.end(randomUUID()); }), ws = new WebSocketServer({ server: http });
  const send = (s, m) => { if (s.readyState === 1) s.send(JSON.stringify(m)); };
  ws.on('connection', (s, q) => {
    const P = new URL(q.url, 'http://x').searchParams, id = P.get('id'), token = P.get('token'), had = who.get(id);
    if (had && had.token !== token && had.s.readyState === 1) { send(s, { type: 'ID-TAKEN', payload: { msg: `ID "${id}" is taken` } }); s.close(); return; }
    who.set(id, { s, token }); send(s, { type: 'OPEN' });
    s.on('message', (d) => {
      let m; try { m = JSON.parse(String(d)); } catch { return; } if (m.type === 'HEARTBEAT' || !m.dst) return;
      m.src = id; const t0 = Date.now(), go = () => { const o = who.get(m.dst); if (o) send(o.s, m); else if (m.type === 'LEAVE' || m.type === 'EXPIRE') return; else if (Date.now() - t0 > 5000) send(s, { type: 'EXPIRE', src: m.dst, dst: id }); else setTimeout(go, 100); }; go();
    });
    s.on('close', () => { if (who.get(id)?.s === s) who.delete(id); });
  });
  await new Promise((r) => http.listen(0, '127.0.0.1', r));
  return { port: http.address().port, close: () => { for (const c of ws.clients) c.terminate(); ws.close(); http.close(); } };
}

/** in the page, before anything else */
export const redirect = (port) => {
  const to = (u) => String(u).replace(/^(ws|http)s:\/\/0\.peerjs\.com(:443)?/, (_, p) => `${p}://127.0.0.1:${port}`), W = window.WebSocket, F = window.fetch.bind(window);
  window.WebSocket = class extends W { constructor(u, ...a) { super(to(u), ...a); } }; window.fetch = (u, ...a) => F(typeof u === 'string' ? to(u) : u, ...a);
};
