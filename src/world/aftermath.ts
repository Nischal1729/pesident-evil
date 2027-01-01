import { addGroundDecal as floor, addTyreArc, addWallDecal as wall } from './surfaces/stains';

/**
 * What the outbreak left on the surfaces: a small, deliberate set at the places every run passes (main gate, entry
 * road, GJBC lobby doors, MRD forecourt, B-Block entrance, food court). Each group reads as one event: someone was
 * caught, dragged, or got away. Keep it sparse; loose props are placed elsewhere.
 */
export function placeAftermath(): void {
  // main gate: the barricade fire outside, a body dragged in through the leaves, prints on the gate house's steel door
  floor('scorch', 176.4, -130.2, 4.2, 0.6);
  floor('drag', 164.2, -128.6, 4.6, Math.PI + 0.12); floor('pool', 166.9, -128.4, 1.3, 0.8);
  floor('steps', 157.2, -133.6, 3.1, Math.PI - 0.2);
  wall('hand', 170.17, 1.42, -123.55, 1, 0, 0.23, 0.25); wall('handsmear', 170.17, 1.18, -121.78, 1, 0, 0.5, -0.12);
  wall('drips', 166.0, 0.75, -124.02, 0, -1, 1.2);
  // two bundles of curved tyre marks inside the gate, where every bus swings round (2025 tour)
  for (let k = 0; k < 15; k++) {
    const h = Math.abs(Math.sin(k * 12.9 + 1.7)), g = Math.abs(Math.sin(k * 7.3 + 0.6)), A = k % 2 === 0;
    if (A) addTyreArc(162.5, -142, 7.6 + k * 0.47 + g * 0.3, 1.62 + h * 0.45, 2.1 + h * 0.3 + g * 0.35, 0.13 + 0.07 * g, 0.34 + 0.3 * h);
    else addTyreArc(158.5, -117.5, 8.4 + k * 0.6 + g * 0.3, -1.45 - h * 0.4, -1.95 - h * 0.25 - g * 0.3, 0.13 + 0.07 * g, 0.34 + 0.3 * h);
  }
  // entry road: a bus braked hard, a burnt patch, one more trail that stops at the kerb
  floor('tyre', 143.5, -128.4, 7.5, Math.PI + 0.09, { aspect: 0.16, alpha: 0.75 }); floor('tyre', 143.7, -130.5, 7.5, Math.PI + 0.09, { aspect: 0.16, alpha: 0.75 });
  floor('scorch', 129.5, -130.6, 3.4, 2.1);
  floor('pool2', 117.2, -124.2, 1.25, 2.4); floor('drag2', 114.9, -123.9, 3.7, Math.PI - 0.1); floor('splat', 118.6, -125.6, 1.1, 1.1, { alpha: 0.75 });
  // GJB entrance lobby, under the porch: hands on the glass, dragged back inside, one set of prints running for the lawn
  wall('handsmear', 80.71, 2.02, -111.3, 1, -0.07, 0.52, 0.1); wall('hand', 80.74, 2.4, -110.95, 1, -0.07, 0.23, -0.3); wall('hand2', 81.09, 2.28, -106.5, 1, -0.07, 0.22, 0.2);
  floor('pool', 83.2, -109.8, 1.35, 1.9, { y: 0.915 }); floor('drag', 81.6, -109.3, 3.4, Math.PI + 0.1, { y: 0.915 }); floor('steps', 92.6, -108.6, 3.2, -0.12);
  // MRD forecourt (floor at 1.8 m)
  const M = 1.824;
  floor('pool2', 68.6, -150.2, 1.2, 0.4, { y: M }); floor('drag2', 67.3, -149.9, 2.6, Math.PI + 0.35, { y: M });
  wall('handsmear', 65.79, 3.0, -148.77, 0.856, 0.517, 0.5, 0.15); wall('hand2', 65.44, 3.3, -148.2, 0.856, 0.517, 0.22, -0.2);
  wall('splat', 70.34, 3.2, -156.53, 0.856, 0.517, 1.0, 0.7);
  // B-Block entrance
  wall('hand', -12.2, 1.85, -162.04, 1, -0.0625, 0.23, 0.2); wall('handsmear', -11.83, 1.55, -156.14, 1, -0.0625, 0.5, -0.1);
  wall('drips', -6.89, 1.75, -152.0, 1, -0.0625, 1.4); // on the north column
  floor('pool', -8.6, -160.6, 1.2, 1.2, { y: 0.45 }); floor('steps', -5.0, -160.1, 2.8, 0.1);
  // food court: a cooking fire at the counters, a fight between the tables
  wall('soot', -11.68, 1.42, 48.56, 1, -0.066, 2.6, 0, { alpha: 0.95 }); floor('scorch', -10.7, 48.6, 2.6, 0.9);
  wall('splat', -12.31, 1.5, 39.13, 1, -0.066, 1.0, 2.0);
  floor('pool2', -9.4, 35.2, 1.2, 2.9); floor('drag', -8.0, 34.4, 3.8, -0.35); floor('mud', -8.6, 41.5, 2.4, 0.5, { alpha: 0.7 });
}
