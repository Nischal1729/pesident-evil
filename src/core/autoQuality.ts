import type { Quality } from './Settings';

/**
 * Picks a graphics preset for a machine we have never seen: what the driver calls the GPU (integrated parts are capped
 * at Medium) and a benchmark of about 50 ms, weighed against the number of pixels of the screen. The answer is stored;
 * if the frame rate still cannot be held at the smallest render scale (DynamicResolution), the next start uses one
 * preset less. A choice made in the menu always wins.
 */
const KEY = 'pesident-evil.autoquality.v1';
const LEVELS: Quality[] = ['low', 'medium', 'high'];

/** Highest preset a named GPU should start with; null = unknown, trust the benchmark. */
export function gpuCap(name: string): Quality | null {
  const n = name.toLowerCase();
  if (/swiftshader|llvmpipe|softpipe|basic render|software/.test(n)) return 'low';
  if (/\b(rtx|quadro rtx|gtx (16|10[678]0|9[78]0))/.test(n)) return 'high';
  if (/geforce|nvidia|quadro/.test(n)) return /(mx ?\d|gt ?\d{3}\b|\b[678]\d0m?\b|940|930|920)/.test(n) ? 'low' : 'medium';
  if (/radeon.*\b(rx ?[5-9]\d{2,3}|pro w|vii)/.test(n)) return 'high';
  if (/radeon|amd/.test(n)) return 'medium'; // Vega / RDNA parts inside the processor
  if (/arc.*\b[ab]\d{3}/.test(n)) return 'high';
  if (/iris.*xe|arc|iris\(r\) plus/.test(n)) return 'medium';
  if (/intel/.test(n)) return 'low'; // HD and UHD Graphics
  if (/apple m\d/.test(n)) return 'high';
  if (/adreno|mali|powervr|videocore|xclipse/.test(n)) return 'low';
  return null;
}

/** GPU speed relative to an Apple M4 Pro (1.0), or 0 when it can't be measured. */
function benchmark(gl: WebGL2RenderingContext): number {
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const p = gl.createProgram()!;
  gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2( gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1 ); gl_Position = vec4( p, 0, 1 ); }'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; uniform sampler2D t; uniform float k; out vec4 o;
void main(){ vec4 a = vec4( gl_FragCoord.xy * 0.01, k, 1.0 ); vec4 s = vec4( 0.0 );
  for ( int i = 0; i < 24; i++ ) { a = a * a.yzxw * 0.37 + a.zxyw * 0.61 + 0.013; a = fract( a ); s += textureLod( t, a.xy, 0.0 ) * a.z; a += s * 0.0007; }
  o = s * 0.04; }`));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return 0;
  gl.useProgram(p);
  const S = 1024, tex = gl.createTexture(), noise = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < noise.length; i++) noise[i] = (i * 7919 + (i >> 5) * 104729) & 255;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.canvas.width = gl.canvas.height = S;
  gl.viewport(0, 0, S, S);
  gl.enable(gl.BLEND); // tile-based GPUs would skip every pass but the last
  gl.blendFunc(gl.ONE, gl.ONE);
  const loc = gl.getUniformLocation(p, 'k'), px = new Uint8Array(4);
  const run = (n: number): number => {
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { gl.uniform1f(loc, i * 0.1 + n); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // waits for the GPU
    return performance.now() - t0;
  };
  run(1); // the first draw waits for the driver's compiler
  const one = run(1);
  if (one > 60) return M4_PRO_MS / one; // software rendering
  // grow the batch until it takes long enough to measure; idle GPUs also need this to clock up
  let n = 2, best = Infinity;
  const end = performance.now() + 90;
  while (performance.now() < end) {
    const ms = run(n);
    best = Math.min(best, ms / n);
    if (ms < 14) n *= 2;
  }
  return M4_PRO_MS / best;
}
/** Milliseconds per 1024² pass of the shader above on the reference machine. */
const M4_PRO_MS = 0.25;

const nameOf = (gl: WebGL2RenderingContext): string => { const dbg = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ''); };
/** The chip the browser gives us today (a laptop with two may have been switched over since the last visit). */
let today: string | null = null;
function gpuToday(): string {
  if (today !== null) return today;
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance', antialias: false, depth: false });
    today = gl ? nameOf(gl) : ''; gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { today = ''; }
  return today;
}
/** On Windows, when the picture comes from the graphics inside the processor: its name, for the tip in the settings. Chrome does not choose the faster of two chips by itself there. */
export function builtInGpu(name = gpuToday(), agent = navigator.userAgent): string | null {
  if (!/windows/i.test(agent) || !/intel|radeon|amd/i.test(name) || gpuCap(name) === 'high') return null;
  return /((?:intel|amd|radeon)[^,(]*(?:\((?:r|tm)\)[^,(]*)*)\s*(?:\(0x|direct3d|,|$)/i.exec(name.replace(/^ANGLE \([^,]*,\s*/i, ''))?.[1].replace(/\((?:r|tm)\)/gi, '').replace(/\s+/g, ' ').trim() || 'the graphics inside the processor';
}

export interface AutoQuality { quality: Quality; gpu: string; score: number }

export function detectQuality(): AutoQuality {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const a = JSON.parse(raw) as AutoQuality; const now = gpuToday(); if (LEVELS.includes(a.quality) && (!a.gpu || !now || a.gpu === now)) return a; }
  } catch { /* storage unavailable */ }
  const out: AutoQuality = { quality: 'medium', gpu: '', score: 0 };
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance', antialias: false, depth: false });
    if (gl) {
      out.gpu = today = nameOf(gl);
      out.score = benchmark(gl);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25), mp = Math.max(1.3, screen.width * screen.height * dpr * dpr / 1e6);
      const s = out.score * 2.1 / mp; // 1.0 = an M4 Pro at 1080p, where High takes about 7 ms
      const byScore = out.score === 0 ? 1 : s > 0.42 ? 2 : s > 0.13 ? 1 : 0;
      const cap = gpuCap(out.gpu);
      out.quality = LEVELS[Math.min(byScore, cap ? LEVELS.indexOf(cap) : 2)];
    }
  } catch { /* keep Medium */ }
  store(out);
  return out;
}

/** The render scale is at its minimum and the frame rate still too low: start one preset lower next time. */
export function noteTooSlow(current: Quality): void {
  const a = detectQuality(), i = LEVELS.indexOf(current);
  if (i <= 0 || a.quality !== current) return;
  a.quality = LEVELS[i - 1];
  store(a);
}
function store(a: AutoQuality): void { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* storage unavailable */ } }
