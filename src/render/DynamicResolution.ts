import type * as THREE from 'three';

/**
 * Holds the frame rate by changing the internal render scale in a few fixed steps. The upscaler (temporal, or EASU on
 * Low) hides the change; steps are rare (hysteresis + cool-down) because each one reallocates the render targets.
 *
 * GPU time comes from EXT_disjoint_timer_query_webgl2 where the browser offers it (Chrome / Edge); otherwise the
 * interval between frames is used, which can only tell "too slow" from "fast enough", so stepping back up is a probe
 * that backs off when it fails.
 */
export const SCALE_STEPS = [1, 0.9, 0.81, 0.73, 0.66, 0.6];

interface TimerExt { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }

export class DynamicResolution {
  enabled: boolean;
  step = 0;
  /** Smoothed GPU milliseconds of the last frames (0 = unknown). */
  gpuMs = 0;
  private gl: WebGL2RenderingContext;
  private ext: TimerExt | null;
  private free: WebGLQuery[] = [];
  private open: WebGLQuery[] = [];
  private active: WebGLQuery | null = null;
  private samples: number[] = [];
  private last = 0;
  private cool = 0;
  private upWait = 4;
  private upTimer = 0;
  private probing = false;
  private sorted: number[] = [];

  /** Called once when even the smallest scale can't hold the frame rate. */
  onStuck: (() => void) | null = null;
  private stuck = 0;

  constructor(renderer: THREE.WebGLRenderer, public targetMs = 1000 / 60) {
    this.gl = renderer.getContext() as WebGL2RenderingContext;
    this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExt | null;
    const qs = new URLSearchParams(location.search);
    this.enabled = qs.get('drs') !== '0' && (!navigator.webdriver || qs.get('drs') === '1');
  }

  get scale(): number { return SCALE_STEPS[this.step]; }

  begin(): void {
    if (!this.enabled || !this.ext || this.active || this.open.length > 5) return;
    const q = this.free.pop() ?? this.gl.createQuery();
    if (!q) return;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.active = q;
  }

  /** Returns true when the render scale changed. */
  end(now = performance.now()): boolean {
    if (!this.enabled) return false;
    const { gl, ext } = this;
    if (this.active && ext) {
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      this.open.push(this.active);
      this.active = null;
    }
    const interval = this.last ? now - this.last : 0;
    this.last = now;
    if (interval <= 0 || interval > 250) { this.samples.length = 0; return false; } // tab was hidden, loading, …
    if (ext) {
      const bad = gl.getParameter(ext.GPU_DISJOINT_EXT) as boolean;
      while (this.open.length && (bad || gl.getQueryParameter(this.open[0], gl.QUERY_RESULT_AVAILABLE))) {
        const q = this.open.shift()!;
        if (!bad) this.samples.push((gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6);
        this.free.push(q);
      }
    } else this.samples.push(interval);
    this.cool -= interval / 1000;
    this.upTimer += interval / 1000;
    if (this.samples.length < 40) return false;
    this.sorted.length = 0;
    for (const s of this.samples) this.sorted.push(s);
    this.sorted.sort((a, b) => a - b);
    this.samples.length = 0;
    const med = this.sorted[this.sorted.length >> 1];
    if (ext) this.gpuMs = med;
    if (this.cool > 0) return false;
    const T = this.targetMs;
    const slow = ext ? med > T * 0.92 : med > T * 1.12;
    const before = this.step;
    this.stuck = slow && this.step === SCALE_STEPS.length - 1 && med > T * 1.25 ? this.stuck + 1 : 0;
    if (this.stuck === 12) this.onStuck?.(); // some ten seconds in a row
    if (slow) {
      if (this.probing) this.upWait = Math.min(60, this.upWait * 2.5); // the last step up was too much
      const want = SCALE_STEPS[this.step] * Math.sqrt((T * (ext ? 0.8 : 0.95)) / med);
      while (this.step < SCALE_STEPS.length - 1 && SCALE_STEPS[this.step] > want) this.step++;
      this.upTimer = 0;
      this.probing = false;
    } else if (this.step > 0 && this.upTimer > this.upWait) {
      const r = SCALE_STEPS[this.step - 1] / SCALE_STEPS[this.step];
      if (!ext || med * r * r < T * 0.8) { this.step--; this.probing = true; }
      this.upTimer = 0;
    }
    if (this.step === before) return false;
    this.cool = 1.5;
    return true;
  }
}
