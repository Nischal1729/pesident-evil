import { BUS_HALF, BUS_ROUTE } from '../../sim/bus';
import { CAMPAIGN_SPOTS } from '../../sim/campaign/spots';
import { distToSegment } from '../geom';

/** Room the campaign needs: where its props stand with the player in front of them, and the last bus's way out. */
interface Disc { x: number; y: number; z: number; r: number }
const DISCS: Disc[] = [];
/** half width of the big ones (metres along the front) */
const WIDE: Record<string, number> = { generator: 1.25, perks: 0.95, workbench: 1.0, lostFound: 0.9, avDesk: 1.05, store: 1.3, armoury: 0.8, ammo: 0.8, handBell: 0.7, booth: 0.7 };

const walk = (o: unknown, key: string): void => {
  if (Array.isArray(o)) { if (o.length === 3 && o.every((v) => typeof v === 'number')) DISCS.push({ x: o[0], y: o[1], z: o[2], r: 0.7 }); else for (const q of o) walk(q, key); return; }
  if (!o || typeof o !== 'object') return;
  const s = o as { pos?: [number, number, number]; yaw?: number; what?: string; x0?: number };
  if (s.pos) {
    const [x, y, z] = s.pos, fx = Math.sin(s.yaw ?? 0), fz = Math.cos(s.yaw ?? 0), w = WIDE[key] ?? 0.35;
    if (s.what !== undefined || key === 'search' || /^n\d/.test(key)) { DISCS.push({ x, y, z, r: 0.3 }); return; }
    DISCS.push({ x, y, z, r: 0.45 });
    if (w > 0.4) for (const e of [-1, 1]) DISCS.push({ x: x + fz * e * (w - 0.4), y, z: z - fx * e * (w - 0.4), r: 0.45 });
    DISCS.push({ x: x + fx * 1.1, y, z: z + fz * 1.1, r: 0.45 });
    return;
  }
  if (s.x0 !== undefined) return;
  for (const k in s) walk((s as Record<string, unknown>)[k], k === '0' || /^\d+$/.test(k) ? key : k);
};
walk(CAMPAIGN_SPOTS, '');

/** Does something of radius r at (x, z), true floor height y, stand in the way of the campaign? */
export function inTheWay(x: number, y: number, z: number, r: number): boolean {
  for (const d of DISCS) if (Math.abs(d.y - y) < 1.3 && Math.hypot(d.x - x, d.z - z) < d.r + r) return true;
  return y < 4.5 && onBusRoute(x, z, r);
}
export function onBusRoute(x: number, z: number, r: number): boolean {
  for (let i = 1; i < BUS_ROUTE.length; i++) { const a = BUS_ROUTE[i - 1], b = BUS_ROUTE[i]; if (distToSegment(x, z, a[0], a[1], b[0], b[1]) < BUS_HALF.w + 0.4 + r) return true; }
  return false;
}
