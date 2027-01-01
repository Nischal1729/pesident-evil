import type { AudioManager } from '../audio/AudioManager';
import type { SoundName } from '../audio/sounds';
import type { Weight } from '../world/loose';

/**
 * What a chair, a can or a crate sounds like when it strikes the floor: what it is made of picks the sound, how fast and heavy it is the
 * volume, its weight the pitch. A pile that tumbles down is heard as a handful of knocks, not as a hundred.
 */
const BY: Record<string, SoundName> = { m: 'steel', w: 'wood', c: 'fall', p: 'bounce' };
const SEC = 7, MOST = 3;

export function knockSounds(audio: AudioManager): (x: number, y: number, z: number, v: number, w: Weight) => void {
  let left = MOST, last = 0, lx = 0, lz = 0;
  return (x, y, z, v, w) => {
    if (v < 1.6 || (w.chip === 'c' && w.kg < 1.5)) return; // (a shoe or a newspaper makes no noise worth hearing)
    const now = performance.now() / 1000, gone = now - last;
    left = Math.min(MOST, left + gone * SEC);
    last = now;
    if (left < 1 || (gone < 0.16 && Math.abs(x - lx) + Math.abs(z - lz) < 0.7)) return; // still the same knock
    left--; lx = x; lz = z;
    const heavy = Math.min(1, 0.4 + w.kg * 0.07), volume = Math.min(1, (v - 1) / 4.5) * heavy;
    if (volume < 0.08) return;
    audio.play(w.chip === 'm' && w.kg > 12 ? 'bang' : BY[w.chip ?? 'p'] ?? 'bounce', { position: { x, y, z }, volume, pitch: Math.max(0.78, Math.min(1.35, 1.2 - Math.log2(w.kg + 0.5) * 0.08)) });
  };
}
