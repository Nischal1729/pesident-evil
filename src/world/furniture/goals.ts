import type * as THREE from 'three';
import { lerp, Model, rrect, type P2, type P3 } from './mesh';
import { screw } from './parts';

/**
 * Things the campaign turns on, seen from half a metre: the battery, the centrifuge, the sample case, the ID card, the weight on
 * a note, the siren and the relief crate under its parachute. They take the place of the plain parts of the same items in kit_obj.glb
 * (objectiveProps.ts); lettering, pivots and the remaining lamps still come from there, so every size here is the one of
 * tools/props/kit_obj.py. Front +z, origin on the floor. `parts` are the moving ones, `lamps` the self-lit ones, all in the
 * frame of the whole thing.
 */
interface Goal { base: (m: Model) => void; parts?: Record<string, (m: Model) => void>; lamps?: Record<string, (m: Model) => void>; /** a lit picture of the file put elsewhere: its middle there and here, turn about x */ screen?: { name: string; from: P3; to: P3; rx: number } }
const TAU = Math.PI * 2, BLACK = '#1b1c1e', INOX = '#b3b7ba', WHITE = '#dcdfdc', TEAL = '#1a8f8a';
/** Turned part along +z (`rx` 90) from a point, or along ±x. */
const knob = (m: Model, x: number, y: number, z: number, prof: P2[], n = 20): void => { m.at([x, y, z], () => m.lathe(prof, n), 0, 90); };
const ring = (x: number, y: number, z: number, r: number, n: number): P3[] => Array.from({ length: n }, (_, i): P3 => [x + Math.cos((i / n) * TAU) * r, y, z + Math.sin((i / n) * TAU) * r]);
/** Screw cap with a milled edge, standing on y. */
function cap(m: Model, x: number, y: number, z: number, r: number, h: number, ribs = 14): void {
  m.at([x, y, z], () => { m.lathe([[r * 0.94, 0], [r, h * 0.1], [r, h * 0.82], [r * 0.9, h], [0, h]], 24); for (let i = 0; i < ribs; i++) m.at([0, 0, 0], () => m.box(r, h * 0.46, 0, r * 0.1, h * 0.66, r * 0.16, { r: 0 }), (i / ribs) * 360); });
}

const battery: Goal = {
  base(m) {
    m.mat('plastic', '#212428').box(0, 0.102, 0, 0.5, 0.18, 0.21, { r: 0.006, touch: 0.35 }); m.box(0, 0.011, 0, 0.518, 0.022, 0.226, { r: 0.005, touch: 0.2 });
    for (const x of [-0.222, -0.196, -0.17, 0.17, 0.196, 0.222]) for (const z of [-0.105, 0.105]) m.box(x, 0.1, z, 0.009, 0.15, 0.007, { r: 0.002 });
    for (const x of [-0.25, 0.25]) for (const z of [-0.07, -0.035, 0, 0.035, 0.07]) m.box(x, 0.075, z, 0.006, 0.09, 0.008, { r: 0.002 });
    m.mat('plastic', '#c23a22').box(0, 0.204, 0, 0.512, 0.034, 0.222, { r: 0.007, touch: 0.6 }); m.box(0, 0.229, 0, 0.4, 0.02, 0.1, { r: 0.006 }); m.box(0, 0.187, 0, 0.518, 0.006, 0.228, { r: 0.002 });
    for (let k = 0; k < 6; k++) { m.mat('plastic', '#1d2023'); cap(m, -0.15 + k * 0.06, 0.2385, 0, 0.0145, 0.011); m.mat('plastic', '#0d0e10').at([-0.15 + k * 0.06, 0.2497, 0], () => m.box(0, 0, 0, 0.017, 0.0012, 0.0032, { r: 0 }), 20 + k * 37); }
    for (const s of [-1, 1]) {
      const x = s * 0.21; m.mat('plastic', s < 0 ? '#b3261e' : '#17181b').at([x, 0.221, 0.06], () => m.lathe([[0.024, 0], [0.024, 0.008], [0.02, 0.011], [0.0125, 0.012]], 24));
      m.mat('steel', '#8a8d90').at([x, 0.232, 0.06], () => m.lathe([[0.0115, 0], [0.0098, 0.021], [0.0085, 0.023], [0, 0.023]], 22));
      // what is left of the clamp: a lead ring, its bolt, a stub of cable
      m.at([x, 0.238, 0.06], () => { m.tube(ring(0, 0, 0, 0.0145, 18), 0.0036, { closed: true, n: 7 }); m.box(0, 0, -0.022, 0.012, 0.01, 0.018, { r: 0.002 }); m.mat('chrome', INOX).at([-0.011, 0, -0.024], () => m.lathe([[0.0042, 0], [0.0042, 0.022], [0, 0.0225]], 6), 0, 0, -90); });
      m.mat('rubber', s < 0 ? '#7c1a17' : BLACK).tube([[x, 0.238, 0.032], [x, 0.239, 0.005], [x - s * 0.02, 0.236, -0.03], [x - s * 0.035, 0.232, -0.06]], 0.0062, { n: 10 });
      m.mat('cloth', '#c9b88a'); const H: P3[] = [[s * 0.256, 0.196, 0.07], [s * 0.277, 0.165, 0.073], [s * 0.292, 0.128, 0.05], [s * 0.296, 0.118, 0], [s * 0.292, 0.128, -0.05], [s * 0.277, 0.165, -0.073], [s * 0.256, 0.196, -0.07]];
      m.tube(H, 0.0075, { bend: 0.02, n: 10, touch: 0.8 }); for (const z of [-0.07, 0.07]) m.mat('cloth', '#b9a678').at([s * 0.262, 0.194, z], () => m.lathe([[0.006, -0.011], [0.0125, -0.006], [0.0125, 0.005], [0.006, 0.01]], 12), 0, 0, -s * 50);
    }
  },
  lamps: { eye: (m) => { m.at([0.13, 0.221, 0.08], () => m.lathe([[0.011, 0], [0.0095, 0.004], [0.0055, 0.0068], [0, 0.0076]], 18)); } },
};

const centrifuge: Goal = {
  base(m) {
    m.mat('paint', WHITE, { touch: 0.45 }).box(0, 0.43, 0, 0.8, 0.7, 0.8, { r: 0.03 }); m.mat('plastic', BLACK).box(0, 0.062, 0, 0.72, 0.06, 0.72, { r: 0.004 });
    for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) { m.mat('rubber', '#26272a').at([x, 0.026, z], () => m.lathe([[0.02, -0.013], [0.026, -0.009], [0.026, 0.009], [0.02, 0.013]], 20), 15, 0, 90); m.mat('steel', INOX).box(x, 0.036, z, 0.036, 0.012, 0.03, { r: 0.002 }); }
    m.mat('paint', '#1f5f8a').box(0, 0.606, 0.394, 0.804, 0.036, 0.022, { r: 0.005 });
    m.mat('paint', WHITE).box(0, 0.84, -0.32, 0.8, 0.16, 0.16, { r: 0.028 });
    // grille: a sunken field with slats set at a slant
    m.mat('plastic', '#101113').box(-0.18, 0.295, 0.3985, 0.344, 0.206, 0.006, { r: 0.002 }); m.mat('paint', '#c9ccc9'); for (let q = 0; q < 7; q++) m.at([-0.18, 0.215 + q * 0.0265, 0.403], () => m.box(0, 0, 0, 0.33, 0.014, 0.003, { r: 0.001 }), 0, 38);
    for (const x of [-0.345, -0.015]) for (const y of [0.205, 0.385]) { m.mat('chrome', INOX).at([x, y, 0.4015], () => screw(m, 0, 0, 0, 0.005), 0, 90); }
    // the chamber: dark bowl, steel lip, grey gasket round it
    m.mat('steel', '#4a4e52').at([0, 0.781, 0.08], () => m.lathe([[0.272, 0.004], [0.262, 0.0015], [0.2, 0.0008], [0, 0.0008]], 56)); m.mat('steel', INOX).at([0, 0.78, 0.08], () => m.lathe([[0.312, 0], [0.309, 0.011], [0.3, 0.014], [0.276, 0.011], [0.27, 0.003]], 56));
    m.mat('rubber', '#3c3f43').tube(ring(0, 0.786, 0.08, 0.342, 56), 0.007, { closed: true, n: 8 });
    // sloped console, looking up at who stands there: screen frame, four keys, a knob
    m.at([0, 0.7, 0.405], () => {
      m.mat('paint', WHITE).box(0, 0, 0, 0.8, 0.13, 0.1, { r: 0.018 }); m.mat('plastic', '#15171a').box(-0.14, 0, 0.0505, 0.282, 0.118, 0.004, { r: 0.0015 });
      for (let i = 0; i < 4; i++) m.mat('plastic', i === 3 ? '#a8271f' : '#c7cac8').box(0.06 + i * 0.03, -0.014, 0.052, 0.022, 0.016, 0.006, { r: 0.0022, touch: 0.8 });
      m.mat('plastic', '#2a2c2f'); knob(m, 0.285, -0.006, 0.05, [[0.03, 0], [0.028, 0.014], [0.023, 0.018], [0, 0.0185]], 28); m.mat('plastic', '#e6e6e2').box(0.285, 0.008, 0.0686, 0.003, 0.018, 0.001, { r: 0 });
    }, 0, -28.65);
  },
  parts: {
    rotor(m) {
      m.mat('steel', INOX).at([0, 0.794, 0.08], () => m.lathe([[0.214, 0], [0.216, 0.008], [0.208, 0.013], [0.12, 0.018], [0.062, 0.036], [0.05, 0.05], [0.05, 0.078], [0.044, 0.084], [0.014, 0.085]], 48)); m.mat('chrome', INOX).at([0, 0.878, 0.08], () => m.lathe([[0.016, 0], [0.015, 0.014], [0.008, 0.019], [0, 0.0195]], 6));
      for (let a = 0; a < 6; a++) m.at([0, 0.835, 0.08], () => m.at([0, 0, -0.16], () => {
        m.mat('steel', '#565c62').lathe([[0.026, -0.04], [0.0325, -0.034], [0.0325, 0.046], [0.0355, 0.049], [0.0355, 0.056], [0.03, 0.058], [0.024, 0.056]], 26); m.mat('plastic', TEAL); cap(m, 0, 0.053, 0, 0.0235, 0.02, 16);
      }, 0, -7), a * 60);
    },
    lid(m) {
      m.mat('paint', WHITE).at([0, 0.775, 0.08], () => m.lathe([[0.345, 0], [0.349, 0.012], [0.345, 0.026], [0.332, 0.058], [0.305, 0.092], [0.26, 0.121], [0.2, 0.143], [0.12, 0.16], [0, 0.166]], 56));
      m.mat('plastic', '#b9bdbb').at([0, 0.775, 0.08], () => { m.lathe([[0, 0.012], [0.25, 0.012], [0.262, 0.006], [0.3, 0.006], [0.306, 0], [0.345, 0]], 56); }); m.mat('rubber', '#3c3f43').tube(ring(0, 0.776, 0.08, 0.318, 56), 0.006, { closed: true, n: 8 });
      m.mat('steel', INOX).box(0, 0.816, 0.424, 0.15, 0.032, 0.024, { r: 0.008, touch: 0.9 }); m.mat('plastic', BLACK).box(0, 0.806, 0.438, 0.11, 0.008, 0.006, { r: 0.002 });
      m.mat('paint', WHITE).box(0, 0.872, -0.235, 0.3, 0.046, 0.1, { r: 0.012 }); m.mat('steel', INOX); for (const x of [-0.1, 0.1]) m.at([x - 0.03, 0.9, -0.262], () => m.lathe([[0, 0], [0.011, 0], [0.011, 0.06], [0, 0.06]], 18), 0, 0, -90);
    },
  },
  lamps: { ring: (m) => { m.tube(ring(0, 0.783, 0.08, 0.327, 64), 0.0055, { closed: true, n: 6 }); }, status: (m) => { m.at([0, 0.7, 0.405], () => m.box(0.105, 0.022, 0.0505, 0.11, 0.012, 0.006, { r: 0.002 }), 0, -28.65); } },
  screen: { name: 'screen_fuge', from: [-0.14, 0.845, 0.4475], to: [-0.14, 0.7258, 0.4522], rx: -1 },
};

const V6 = Array.from({ length: 6 }, (_, k): P2 => [-0.12 + (k % 3) * 0.12, 0.055 - Math.floor(k / 3) * 0.11]);
const sampleCase: Goal = {
  base(m) {
    m.mat('plastic', '#d9571c', { touch: 0.45 }).box(0, 0.1, 0, 0.42, 0.184, 0.3, { r: 0.018 }); for (const x of [-0.17, 0.17]) for (const z of [-0.11, 0.11]) m.mat('rubber', BLACK).at([x, 0, z], () => m.lathe([[0.014, 0], [0.017, 0.006], [0.017, 0.01]], 16));
    for (const x of [-0.14, 0.14]) m.mat('plastic', '#c44c16').box(x, 0.085, 0.1495, 0.03, 0.12, 0.008, { r: 0.003 });
    m.mat('plastic', '#e2e2dc').box(0, 0.191, 0, 0.432, 0.022, 0.312, { r: 0.006 }); m.mat('rubber', '#2f3236').box(0, 0.2, 0, 0.382, 0.012, 0.262, { r: 0.004 });
    for (const [x, z] of V6) {
      m.mat('rubber', '#17191b').at([x, 0.206, z], () => m.lathe([[0.027, 0], [0.0255, 0.0018], [0.0195, 0.0008]], 26)); // the hole it stands in
      m.mat('glass', '#a9c4c2').at([x, 0.2, z], () => m.lathe([[0.0188, 0.052], [0.0188, 0.083], [0.0172, 0.087], [0.0165, 0.09]], 26)); m.mat('plastic', '#e6e6e0', { touch: 0.7 }); cap(m, x, 0.283, z, 0.0198, 0.018, 18);
      m.mat('plastic', '#eeeee8').at([x, 0.2, z], () => m.lathe([[0.0191, 0.028], [0.0191, 0.044]], 26)); // label round the tube
    }
    m.mat('steel', INOX); for (const x of [-0.14, 0.14]) { m.box(x, 0.172, 0.1565, 0.026, 0.03, 0.005, { r: 0.0015 }); m.tube([[x - 0.009, 0.178, 0.16], [x - 0.009, 0.196, 0.166], [x + 0.009, 0.196, 0.166], [x + 0.009, 0.178, 0.16]], 0.0014, { bend: 0.004, n: 6 }); }
    for (const s of [-1, 1]) { m.mat('plastic', BLACK).box(s * 0.213, 0.13, 0, 0.008, 0.05, 0.15, { r: 0.003 }); m.mat('rubber', '#26282b').tube([[s * 0.216, 0.135, 0.06], [s * 0.232, 0.125, 0.05], [s * 0.234, 0.122, 0], [s * 0.232, 0.125, -0.05], [s * 0.216, 0.135, -0.06]], 0.0075, { bend: 0.012, n: 10, touch: 0.85 }); }
  },
  parts: {
    lid(m) {
      m.mat('plastic', '#d9571c', { touch: 0.5 }).box(0, 0.256, 0, 0.42, 0.098, 0.3, { r: 0.018 }); m.mat('plastic', '#e2e2dc').box(0, 0.211, 0, 0.43, 0.012, 0.31, { r: 0.004 });
      m.mat('rubber', '#2f3236').box(0, 0.2055, 0, 0.376, 0.008, 0.256, { r: 0.003 }); m.mat('rubber', '#202326'); for (let i = -3; i <= 3; i++) m.box(i * 0.05, 0.2012, 0, 0.012, 0.004, 0.24, { r: 0.0012 }); // egg-box foam
      m.mat('plastic', BLACK, { touch: 0.9 }).tube([[-0.085, 0.302, 0.02], [-0.078, 0.335, 0.02], [0.078, 0.335, 0.02], [0.085, 0.302, 0.02]], 0.0095, { bend: 0.02, n: 12 }); for (const x of [-0.085, 0.085]) m.box(x, 0.306, 0.02, 0.03, 0.01, 0.034, { r: 0.004 });
      m.mat('steel', INOX); for (const x of [-0.14, 0.14]) m.box(x, 0.228, 0.153, 0.024, 0.036, 0.006, { r: 0.0015, touch: 0.8 });
      for (const x of [-0.13, 0.13]) m.at([x - 0.025, 0.205, -0.156], () => m.lathe([[0, 0], [0.005, 0], [0.005, 0.05], [0, 0.05]], 12), 0, 0, -90);
    },
  },
  lamps: { vials: (m) => { for (const [x, z] of V6) m.at([x, 0.2, z], () => { m.lathe([[0.0181, 0.002], [0.0181, 0.028]], 24); m.lathe([[0.0181, 0.044], [0.0181, 0.058], [0.0168, 0.0598], [0, 0.0598]], 24); }); } },
};

const idCard: Goal = {
  base(m) {
    m.mat('plastic', '#e6e6e2', { touch: 0.7 }).at([0, 0, -0.02], () => m.plate(rrect(0.0925, 0.1405, 0.005, 5), 0.0028, 0.0071, { r: 0.0009 }));
    // clear tab through the slot, press stud, swivel hook, crimp on the strap
    m.mat('glass', '#aeb9bd').box(0, 0.0082, -0.095, 0.011, 0.0012, 0.03, { r: 0.0004 }); m.mat('chrome', INOX).at([0, 0.0088, -0.1], () => m.lathe([[0.0042, 0], [0.0036, 0.0014], [0, 0.0018]], 16));
    m.tube(ring(0, 0.0062, -0.1145, 0.0062, 18), 0.0011, { closed: true, n: 7 }); m.at([0, 0.0066, -0.1205], () => m.lathe([[0, 0], [0.0036, 0.0005], [0.0042, 0.003], [0.003, 0.005], [0.0036, 0.0075], [0.0036, 0.011], [0, 0.0115]], 16), 0, -90); m.box(0, 0.0066, -0.135, 0.019, 0.0062, 0.009, { r: 0.0012 });
    // the strap: both ends come out of the crimp, one over the other; it stands on edge where it turns
    const at = (t: number): [P3, number] => { const a = t * TAU; return [[0.052 * Math.sin(a) * (1.6 + 0.7 * Math.sin(t * Math.PI * 3)), 0, -0.137 - 0.145 * (1 - Math.cos(a)) * (1 + 0.15 * Math.sin(t * 9))], 0.15 + 1.15 * Math.sin(t * Math.PI) ** 2 * (0.55 + 0.45 * Math.sin(t * 17 + 1))]; };
    m.mat('cloth', '#1f3f8f', { touch: 0.6 }).sheet((u, v) => {
      const t = lerp(0.004, 0.996, v), [p, w] = at(t), [q] = at(t + 0.002), dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, k = (u - 0.5) * 0.0145, c = Math.cos(w), s = Math.sin(w);
      return [p[0] + (dz / l) * k * c, 0.0016 + 0.0073 * s + k * s + (1 - v) * 0.0014 + 0.005 * Math.max(0, 1 - Math.min(v, 1 - v) * 25), p[2] - (dx / l) * k * c];
    }, 2, 96, 0.0011, { su: 0.0145, sv: 0.7 });
  },
};

const note: Goal = {
  base(m) { // a pebble from the flower bed
    m.mat('stone', '#77736b').at([-0.05, 0.0125, -0.08], () => m.sheet((u, v) => { const a = -u * TAU, b = (v - 0.5) * Math.PI, c = Math.cos(b), x = Math.cos(a) * c, y = Math.sin(b), z = Math.sin(a) * c, k = 1 + 0.09 * Math.sin(x * 3.1 + 1) + 0.07 * Math.sin(z * 4.3 + y * 2) + 0.04 * Math.sin(x * 7 + z * 5); return [x * 0.043 * k, 0.0125 + Math.sign(y) * Math.abs(y) ** 0.8 * 0.0135 * k, z * 0.031 * k]; }, 26, 14, 0.0004, { su: 0.3, sv: 0.09, one: true }), 23);
  },
};

const siren: Goal = {
  base(m) {
    m.mat('paint', '#6d7378', { touch: 0.35 }).at([0, 0, 0], () => m.lathe([[0.045, 0.02], [0.045, 2.02], [0.058, 2.022], [0.058, 2.034], [0, 2.034]], 30)); m.at([0, 0, 0], () => m.plate(rrect(0.5, 0.5, 0.03, 4), 0, 0.018, { r: 0.003 })); m.at([0, 0.018, 0], () => m.lathe([[0.075, 0], [0.066, 0.008], [0.047, 0.012]], 30));
    for (let a = 0; a < 4; a++) {
      const c = Math.cos((a * Math.PI) / 2 + Math.PI / 4), s = Math.sin((a * Math.PI) / 2 + Math.PI / 4);
      m.mat('paint', '#6d7378').tube([[0.215 * c, 0.02, 0.215 * s], [0.2 * c, 0.036, 0.2 * s], [0.05 * c, 0.43, 0.05 * s], [0.04 * c, 0.46, 0.04 * s]], 0.0115, { bend: 0.03, n: 12 });
      m.mat('steel', INOX).at([0.222 * Math.sign(c), 0.018, 0.222 * Math.sign(s)], () => { m.lathe([[0.02, 0], [0.02, 0.003], [0.008, 0.0032]], 18); m.lathe([[0.0115, 0.003], [0.0115, 0.012], [0.0095, 0.0135], [0, 0.0135]], 6); m.lathe([[0.006, 0.013], [0.0055, 0.026], [0, 0.0265]], 12); });
    }
    m.mat('paint', '#8a9094').at([0, 0.44, 0], () => m.lathe([[0.048, 0], [0.052, 0.003], [0.052, 0.04], [0.048, 0.043]], 30));
    // control box: back box, door with a seam, hinges, lock, glands below
    m.mat('paint', '#c9c7bd', { touch: 0.5 }).box(0, 1.15, 0.07, 0.28, 0.38, 0.115, { r: 0.006 }); m.box(0, 1.15, 0.15, 0.276, 0.376, 0.0395, { r: 0.007, touch: 0.6 }); m.mat('rubber', BLACK).box(0, 1.15, 0.129, 0.27, 0.37, 0.006, { r: 0 }); m.mat('paint', '#b6b4aa').box(0, 1.346, 0.09, 0.31, 0.012, 0.2, { r: 0.003 });
    m.mat('steel', INOX); for (const y of [1.03, 1.27]) m.at([-0.142, y - 0.02, 0.13], () => m.lathe([[0, 0], [0.006, 0], [0.006, 0.04], [0, 0.04]], 12)); knob(m, 0.115, 1.19, 0.17, [[0.011, 0], [0.011, 0.004], [0.008, 0.006], [0, 0.006]], 20); m.mat('plastic', BLACK).box(0.115, 1.19, 0.1765, 0.002, 0.008, 0.001, { r: 0 });
    m.mat('steel', '#7a7f83'); for (const y of [1.0, 1.3]) { m.tube([[-0.049, y, 0.02], [-0.049, y, -0.03], [0.049, y, -0.03], [0.049, y, 0.02]], 0.005, { bend: 0.04, n: 8 }); }
    m.mat('plastic', '#33363a').at([0.05, 1.12, 0.1697], () => m.lathe([[0.046, 0], [0.046, 0.003], [0.041, 0.006], [0.036, 0.006]], 30), 0, 90); m.mat('plastic', '#e3c02c').at([0.05, 1.12, 0.1697], () => m.lathe([[0.056, 0], [0.056, 0.0012], [0.045, 0.0014]], 30), 0, 90);
    for (const x of [0.06, -0.06]) m.mat('plastic', BLACK).at([x, 0.935, 0.07], () => m.lathe([[0.01, 0], [0.014, 0.006], [0.014, 0.022], [0.017, 0.024], [0.017, 0.027]], 16)); m.mat('rubber', '#1c1d20').tube([[0.06, 0.94, 0.07], [0.062, 0.8, 0.072], [0.075, 0.5, 0.03], [0.13, 0.12, -0.06], [0.2, 0.014, -0.1], [0.4, 0.012, -0.17], [0.6, 0.012, -0.2]], 0.0105, { bend: 0.12, n: 12 });
    m.mat('rubber', '#1c1d20').tube([[-0.06, 0.94, 0.07], [-0.06, 0.9, 0.075], [-0.055, 0.89, 0.02], [-0.056, 0.95, -0.004], [-0.056, 1.96, -0.004], [-0.03, 2.03, 0]], 0.008, { bend: 0.03, n: 10 }); m.mat('plastic', BLACK); for (const y of [1.05, 1.45, 1.8]) m.at([0, y, 0], () => m.tube([[-0.066, 0, 0], [-0.06, 0, 0.012], [-0.03, 0, 0.037], [0, 0, 0.0465], [0.03, 0, 0.037]], 0.0022, { bend: 0.01, n: 5 }));
    m.mat('plastic', BLACK).at([0, 2.3, 0], () => m.lathe([[0.05, -0.018], [0.064, -0.012], [0.064, 0.012], [0.056, 0.016]], 30));
  },
  parts: {
    head(m) {
      const RED = '#b8281c';
      for (const s of [-1, 1]) m.at([s * 0.12, 2.2, 0], () => { // a horn: outside, rolled lip, inside, its guard
        m.mat('paint', RED, { touch: 0.45 }).lathe([[0.06, 0.006], [0.095, 0.018], [0.105, 0.05], [0.115, 0.1], [0.132, 0.16], [0.162, 0.23], [0.2, 0.29], [0.236, 0.332], [0.245, 0.338], [0.249, 0.345], [0.246, 0.352], [0.239, 0.351]], 36); m.mat('paint', '#7e1b14').lathe([[0.239, 0.351], [0.2, 0.3], [0.157, 0.235], [0.126, 0.16], [0.108, 0.1]], 36); m.mat('paint', '#1f1513').lathe([[0.108, 0.1], [0.05, 0.1], [0.03, 0.115], [0, 0.118]], 24);
        m.mat('steel', '#9a9fa3'); for (const r of [0.06, 0.13, 0.2]) m.tube(ring(0, 0.335 - (0.2 - r) * 0.12, 0, r, 24), 0.0022, { closed: true, n: 5 }); for (let a = 0; a < 3; a++) m.at([0, 0, 0], () => m.tube([[-0.243, 0.347, 0], [-0.12, 0.33, 0], [0, 0.322, 0], [0.12, 0.33, 0], [0.243, 0.347, 0]], 0.0026, { n: 5 }), a * 60);
      }, 0, 0, -s * 90);
      m.mat('paint', '#6d7378').at([-0.13, 2.2, 0], () => m.lathe([[0.06, 0], [0.098, 0.004], [0.1, 0.02], [0.1, 0.24], [0.098, 0.256], [0.06, 0.26]], 30), 0, 0, -90); for (let i = 0; i < 8; i++) m.at([-0.085 + i * 0.024, 2.2, 0], () => m.lathe([[0.098, -0.003], [0.111, -0.0022], [0.111, 0.0022], [0.098, 0.003]], 30), 0, 0, -90); // cooling ribs
      m.at([0, 2.034, 0], () => m.lathe([[0.056, 0], [0.056, 0.03], [0.07, 0.072], [0.07, 0.1]], 30)); m.box(0, 2.298, 0, 0.11, 0.02, 0.09, { r: 0.004 });
    },
    button(m) { m.mat('plastic', '#c0281d', { touch: 0.9 }); knob(m, 0.05, 1.12, 0.176, [[0.021, 0], [0.021, 0.008], [0.034, 0.0095], [0.036, 0.0135], [0.032, 0.0205], [0.02, 0.0245], [0, 0.0255]], 32); },
  },
  lamps: {
    beacon: (m) => { m.at([0, 2.316, 0], () => m.lathe([[0.05, 0], [0.05, 0.062], [0.045, 0.08], [0.031, 0.094], [0.012, 0.101], [0, 0.102]], 32)); },
    green: (m) => { knob(m, 0.06, 1.27, 0.1695, [[0.0135, 0], [0.0125, 0.005], [0.008, 0.0095], [0, 0.011]], 20); },
  },
};

// ------------------------------------------------------------------------------------------------ relief crate
const W = 1.3, D = 0.95, H = 0.95, TOP = H + 0.172;
/** How high the parachute lies over the floor at a place: on the crate, hanging from its edges, flat on the ground. */
function lie(x: number, z: number): number {
  const d = Math.hypot(Math.max(0, Math.abs(x) - 0.655), Math.max(0, Math.abs(z) - 0.48)), t = d / 0.46;
  return t >= 1 ? 0.012 : 0.012 + (TOP - 0.012) * (d < 0.02 ? 1 - (d / 0.02) ** 2 * 0.03 : 0.97 * (1 - (d - 0.02) / 0.44) ** 1.9);
}
const C: P2 = [0.72, -0.95];
/** One line of the cloth from its hole outwards: places every 1/160 of its length over ground, edges and top. */
const line = new Map<number, Float32Array>();
function along(a: number): Float32Array {
  const k = Math.round(a * 4096), have = line.get(k); if (have) return have;
  const c = Math.cos(a), s = Math.sin(a), ds = 0.008, pts: P2[] = [[0.13, 0]]; let q = 0.13, L = 0;
  while (L < 1.72 && q < 3) { const x = C[0] + c * (q + ds), z = C[1] + s * (q + ds), dh = lie(x, z) - lie(x - c * ds, z - s * ds); if (Math.abs(x) < 0.66 && Math.abs(z) < 0.49 && (x < -0.16 || z > 0.34)) break; q += ds; L += Math.hypot(ds, dh); pts.push([q, L]); }
  const out = new Float32Array(161); for (let i = 0, j = 0; i <= 160; i++) { const w = (i / 160) * L; while (j < pts.length - 2 && pts[j + 1][1] < w) j++; const [q0, l0] = pts[j], [q1, l1] = pts[j + 1]; out[i] = q0 + (q1 - q0) * Math.min(1, Math.max(0, (w - l0) / (l1 - l0 || 1))); }
  line.set(k, out); return out;
}
function cloth(a: number, v: number): P3 {
  const a0 = Math.floor(a * 24) / 24, f = a * 24 - Math.floor(a * 24), A = along(a0), B = along(a0 + 1 / 24), w = Math.min(159.999, v * 160), i = Math.floor(w), g = w - i, at = (T: Float32Array): number => T[i] + (T[i + 1] - T[i]) * g;
  const q = at(A) * (1 - f) + at(B) * f, x = C[0] + Math.cos(a) * q, z = C[1] + Math.sin(a) * q, y = lie(x, z), hang = Math.min(1, Math.max(0, (y - 0.02) * 5)) * Math.min(1, Math.max(0, (TOP - y) * 6)), low = 1 - Math.min(1, y * 4);
  const fold = Math.sin(a * 41 + 2 * Math.sin(v * 5)), n = Math.sin(x * 7.3 + 2 * Math.sin(z * 5.1)) * Math.sin(z * 8.7 + 1.3 * Math.sin(x * 6.2)), puff = Math.abs(Math.sin(a * 5)) * low * v * 0.045;
  return [x + Math.cos(a) * fold * 0.022 * hang, y + 0.004 + puff + (0.5 + 0.5 * n) * (0.022 * low + 0.012 * (1 - low) * (1 - hang)) + 0.01 * hang * fold, z + Math.sin(a) * fold * 0.022 * hang];
}
const supplyDrop: Goal = {
  base(m) {
    const OLIVE = '#5c5b42', DARK = '#504f38';
    m.mat('paint', OLIVE, { touch: 0.3 }); const y = H / 2 + 0.12;
    m.box(0, y, -D / 2, W, H, 0.034, { r: 0.005, grain: 'x' }); for (const s of [-1, 1]) m.box((s * W) / 2, y, 0, 0.034, H, D, { r: 0.005, grain: 'z' }); m.box(0, H + 0.13, 0, W + 0.045, 0.045, D + 0.045, { r: 0.007, grain: 'x' }); m.mat('wood', '#8f7a55').box(0, 0.13, 0, W, 0.044, D, { r: 0.004, grain: 'x' });
    // boards: battens on the sides and the lid, seams between them
    m.mat('paint', DARK, { touch: 0.25 }); for (const s of [-1, 1]) { for (const h of [0.2, 0.99]) m.box(s * (W / 2 + 0.026), h, 0, 0.02, 0.08, D - 0.07, { r: 0.004, grain: 'z' }); for (const z of [-0.4, 0.4]) m.box(s * (W / 2 + 0.0265), 0.595, z, 0.019, 0.7, 0.07, { r: 0.004, grain: 'y' }); }
    for (const h of [0.2, 0.99]) m.box(0, h, -D / 2 - 0.026, W - 0.07, 0.08, 0.02, { r: 0.004, grain: 'x' });
    m.mat('steel', '#6a6e70'); for (const x of [-1, 1]) for (const z of [-1, 1]) for (const h of [0.17, 1.03]) { m.box((x * (W + 0.038)) / 2, h, z * (D / 2 - 0.03), 0.006, 0.1, 0.075, { r: 0.0015 }); if (z < 0) m.box(x * (W / 2 - 0.03), h, (z * (D + 0.038)) / 2, 0.075, 0.1, 0.006, { r: 0.0015 }); }
    m.mat('wood', '#a98d62', { touch: 0.2 }); for (const x of [-0.55, 0, 0.55]) for (const h of [0.018, 0.088]) m.box(x, h, 0, 0.12, 0.034, D, { r: 0.003, grain: 'z' }); for (const x of [-0.55, 0, 0.55]) for (const z of [-0.4, 0, 0.4]) m.box(x, 0.053, z, 0.1, 0.038, 0.12, { r: 0.003 });
    for (const s of [-1, 1]) { const x = s * (W / 2 + 0.02); m.mat('cloth', '#b7a67c', { touch: 0.8 }).tube([[x, 0.74, 0.15], [x + s * 0.03, 0.7, 0.14], [x + s * 0.045, 0.62, 0.07], [x + s * 0.045, 0.61, -0.07], [x + s * 0.03, 0.7, -0.14], [x, 0.74, -0.15]], 0.0125, { bend: 0.05, n: 12 }); m.mat('steel', '#6a6e70'); for (const z of [-0.15, 0.15]) m.at([x, 0.74, z], () => m.lathe([[0.028, 0], [0.028, 0.004], [0.014, 0.007]], 18), 0, 0, -s * 90); }
    // webbing, ratchet buckles on the lid
    for (const x of [-0.36, 0.36]) { m.mat('cloth', '#c9a83a').box(x, TOP - 0.014, 0, 0.068, 0.005, D + 0.095, { r: 0.0015, grain: 'z' }); m.box(x, H / 2 + 0.145, -D / 2 - 0.04, 0.068, H + 0.03, 0.005, { r: 0.0015, grain: 'y' }); m.mat('steel', INOX).box(x, TOP - 0.004, 0.24, 0.086, 0.018, 0.09, { r: 0.004 }); m.at([x - 0.05, TOP + 0.006, 0.27], () => m.lathe([[0, 0], [0.011, 0], [0.011, 0.1], [0, 0.1]], 16), 0, 0, -90); m.at([x, TOP + 0.014, 0.215], () => m.box(0, 0, 0, 0.07, 0.005, 0.11, { r: 0.002, touch: 0.9 }), 0, 9); }
    // cartons inside, taped
    for (const [x, h, a, b] of [[-0.4, 0.3, 0.36, 0.3], [0.05, 0.3, 0.42, 0.34], [0.42, 0.26, 0.26, 0.2], [-0.3, 0.62, 0.4, 0.28], [0.25, 0.64, 0.44, 0.28]]) { m.mat('lam', '#b98f5b', { touch: 0.35 }).box(x, h, -0.08, a, b, 0.499, { r: 0.004 }); m.mat('plastic', '#c9b184').box(x, h + b / 2, -0.08, 0.05, 0.0012, 0.5005, { r: 0 }); m.box(x, h + b / 2 - 0.03, 0.17, 0.05, 0.06, 0.0012, { r: 0 }); }
    for (let k = 0; k < 10; k++) m.mat('cloth', k % 2 ? '#d2562c' : '#e4e0d2', { touch: 0.5 }).sheet((u, v) => cloth(((k + u) / 10) * TAU, v), 7, 30, 0.003, { su: 0.9, sv: 1.7, one: true });
    m.mat('cloth', '#c9bd9a').tube(Array.from({ length: 30 }, (_, i): P3 => { const p = cloth((i / 30) * TAU, 0); return [p[0], p[1] + 0.006, p[2]]; }), 0.009, { closed: true, n: 7 }); // the hem of its hole
    m.mat('cloth', '#3a3b38'); for (const [x, e] of [[-0.6, 0.35], [0.6, 1.75]] as P2[]) { const p = cloth(e * 2.1, 1); m.tube([[x, TOP - 0.01, -0.44], [x + 0.05, TOP + 0.01, -0.5], [lerp(x, p[0], 0.4), 0.55, lerp(-0.5, p[2], 0.4)], [lerp(x, p[0], 0.75), 0.12, lerp(-0.5, p[2], 0.75)], [p[0], p[1] + 0.01, p[2]]], 0.0042, { bend: 0.25, n: 6 }); }
    m.mat('plastic', BLACK).at([-0.45, H + 0.152, 0.3], () => m.lathe([[0.058, 0], [0.058, 0.018], [0.05, 0.03], [0.041, 0.034]], 28));
  },
  parts: {
    flap(m) {
      const y = H / 2 + 0.12, z = D / 2; m.mat('paint', '#5c5b42', { touch: 0.35 }).box(0, y, z, W - 0.04, H, 0.034, { r: 0.005, grain: 'x' }); m.mat('paint', '#504f38', { touch: 0.25 }); for (const h of [0.2, 0.99]) m.box(0, h, z + 0.026, W - 0.1, 0.08, 0.02, { r: 0.004, grain: 'x' });
      for (const x of [-0.36, 0.36]) { m.mat('cloth', '#c9a83a').box(x, y + 0.01, z + 0.0395, 0.068, H + 0.02, 0.005, { r: 0.0015, grain: 'y' }); } m.mat('steel', '#6a6e70'); for (const x of [-0.58, 0.58]) for (const h of [0.17, 1.03]) m.box(x, h, z + 0.019, 0.075, 0.1, 0.006, { r: 0.0015 });
      for (const x of [-0.5, 0, 0.5]) m.at([x - 0.05, 0.13, z + 0.02], () => m.lathe([[0, 0], [0.011, 0], [0.011, 0.1], [0, 0.1]], 14), 0, 0, -90);
    },
  },
  lamps: { strobe: (m) => { m.at([-0.45, H + 0.184, 0.3], () => m.lathe([[0.04, 0], [0.04, 0.056], [0.036, 0.074], [0.022, 0.088], [0, 0.093]], 28)); } },
};

/** Presenter's remote, 12 cm, lying on its back: laser end to +z, a big and a small button, a loop at the tail. Its pilot light is at (0, 0.0178, 0.042). */
export function clicker(m: Model): void {
  m.mat('plastic', '#1d1f22', { touch: 0.8 }).sheet((u, v) => { const t = -u * TAU, c = Math.cos(t), s = Math.sin(t), p = (q: number): number => Math.sign(q) * Math.abs(q) ** 0.62, e = Math.sqrt(Math.max(0, 1 - Math.abs(v * 2 - 1) ** 5)), w = (0.0155 + 0.0018 * Math.cos(v * 5)) * e; return [p(c) * w, 0.0085 + p(s) * 0.0078 * (0.35 + 0.65 * e), -0.06 + 0.12 * v]; }, 28, 20, 0.0005, { su: 0.1, sv: 0.12, one: true });
  m.mat('rubber', '#3b3e43', { touch: 0.9 }).at([0, 0.0155, 0.018], () => m.lathe([[0.0095, 0], [0.0095, 0.0014], [0.0084, 0.0022], [0.005, 0.0018], [0, 0.0016]], 28)); m.at([0, 0.0155, -0.006], () => m.plate(rrect(0.0125, 0.007, 0.003, 4), 0, 0.0017, { r: 0.0005 })); m.mat('plastic', '#a8271f').at([0, 0.0155, -0.02], () => m.lathe([[0.0038, 0], [0.0036, 0.0015], [0, 0.0018]], 18));
  m.mat('plastic', '#d8dad8').at([0, 0.0178, 0.018], () => { m.bar([-0.002, 0, -0.003], [0.002, 0, 0], 0.0009, 0.0003, { r: 0 }); m.bar([-0.002, 0, 0.003], [0.002, 0, 0], 0.0009, 0.0003, { r: 0 }); }, -90);
  m.mat('steel', INOX); knob(m, 0, 0.0085, 0.0588, [[0.0045, 0], [0.0045, 0.0024], [0.0026, 0.003], [0, 0.0012]], 18);
  m.mat('cloth', '#26282c').tube([[0, 0.0085, -0.0585], [0.006, 0.006, -0.072], [0.03, 0.002, -0.085], [0.048, 0.002, -0.062], [0.045, 0.002, -0.03], [0.03, 0.002, -0.045], [0.008, 0.005, -0.068], [0, 0.0085, -0.0585]], 0.0011, { bend: 0.012, n: 6 });
}
/** Where the lit picture of a thing has gone. */
export const goalScreen = (kind: string): Goal['screen'] => GOALS[kind]?.screen;
const GOALS: Record<string, Goal> = { battery, centrifuge, sample_case: sampleCase, id_card: idCard, note, siren, supply_drop: supplyDrop };
export interface GoalGeometry { base: THREE.BufferGeometry; parts: Map<string, THREE.BufferGeometry>; lamps: Map<string, THREE.BufferGeometry> }
const made = new Map<string, GoalGeometry | null>();
/** The plain parts of an objective thing made anew, or null where the model from the file stays. */
export function goalGeometry(kind: string): GoalGeometry | null {
  const have = made.get(kind); if (have !== undefined) return have;
  const g = GOALS[kind]; let out: GoalGeometry | null = null;
  if (g) {
    const build = (f: (m: Model) => void): THREE.BufferGeometry => { const m = new Model(0); f(m); return m.finish(); }, all = (r: Record<string, (m: Model) => void> = {}) => new Map(Object.entries(r).map(([k, f]) => [k, build(f)]));
    out = { base: build(g.base), parts: all(g.parts), lamps: all(g.lamps) };
  }
  line.clear(); made.set(kind, out); return out;
}
