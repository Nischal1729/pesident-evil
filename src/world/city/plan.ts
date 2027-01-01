/**
 * The neighbourhood around the campus: what the game (city/*.ts) and the packer (tools/city/build.mjs) both need to
 * know. No imports: the packer loads this file directly in Node. Frame as in layout.ts (metres, +x east, +z south).
 */
type V2 = [number, number];

/**
 * Centre line of the Outer Ring Road from the interchange in the north-west to the south-east. Straight past the campus
 * (layout.ts ORR, t −75 … 330), then along the real road (OpenStreetMap), moved 10 m north-east like the straight part.
 */
export const ORR_LINE: V2[] = [
  [-330, -845], [-230, -672], [-164, -568], [-113, -493], [-78, -433], [-62.5, -403], [-41, -337], [-31, -306], [-14, -285], [8, -264.5],
  [33.8, -250.2], [391.4, -60.2],
  [440, -30], [487, 6], [600, 84], [730, 174], [858, 264], [972, 378], [1060, 470],
];

/** Outline of the campus, 1–2 m outside its walls; nothing of the city is built in here. */
export const CAMPUS_HULL: V2[] = [
  [165, -145.7], [164.4, -153], [150.6, -160.4], [108, -181.8], [70.6, -200.6], [42.4, -215.8], [26.2, -222.8], [-4.2, -221.8], [-46.4, -216.8], [-73.8, -206], [-73.8, -120.4], [-86, -120.4], [-86, -110.6],
  [-120, -111.4], [-184.6, -114.4], [-184.6, -88], [-184.6, -18], [-133, -23.5], [-91.4, -4], [-86.8, 14], [-81.8, 34], [-81, 43], [-75.8, 46], [-70, 67], [-62.4, 89.4], [-48, 107], [-38.4, 113.2], [-32, 140.2], [26.6, 140.2], [74, 102.4], [85, 93],
  [85, 86], [129, 64], [135.4, 51], [138.7, 40.4], [138.4, 22.4], [155, 20], [153.6, -6], [152.2, -29.4], [143.4, -29.4], [142, -40], [138.6, -106], [214.4, -106], [214.4, -122.6], [165, -122.6],
];

/** Everything a player can walk to outside the walls: the street in front of the main gate and the lane at the back gate. */
export const POCKET_T = { west: 40, east: 192, north: 13.4 };
/** Forecourt and mural walkway of the main gate, down to the first row of houses. */
export const FORECOURT: V2[] = [[163, -153], [244, -110], [237.4, -113.8], [214.5, -114.2], [214.5, -106], [164, -106]];
/** Ends of the back lane (z) and of the cricket ground's drive (x). */
export const LANE = { x0: -198, x1: -183, north: -142.5, south: -77.5, drive: -210 };

/**
 * What closes the two pockets. Vehicles: prop, distance along the Ring Road / offset (or x, z at the back gate), yaw against
 * the road. Sandbag walls: from, to; three courses of the bag prop (Props.ts orr) under a coil of razor wire (pocket.ts).
 */
export const BLOCK_VEHICLES: { name: string; ring?: V2; at?: V2; yaw: number; color?: number }[] = [
  { name: 'bus', ring: [40.6, -7.9], yaw: Math.PI / 2 + 0.09 }, { name: 'bus_burnt', ring: [39.6, 7.9], yaw: -Math.PI / 2 + 0.12 },
  { name: 'car', ring: [37.4, 0.4], yaw: 0.3, color: 0x5d6166 },
];
export const RING_BAGS: [V2, V2][] = [[[40.2, -27.2], [40.2, -17.9]], [[192, -17.6], [192, -13]]];
export const LANE_BAGS: [V2, V2][] = [[[-197.6, -78.2], [-186.4, -77.4]]];

/** Buildings whose size or look is known from the videos (OSM ids): storeys, colour, position. */
export const HOUSE_FIX: Record<number, { levels?: number; color?: string; move?: V2; skip?: boolean }> = {
  1361731053: { levels: 5, color: '#cdd0b4' }, 1361731054: { levels: 5, color: '#e9e2cf' }, 347078391: { levels: 5, color: '#d9dcc6' },
  // stands 11 m further west than OSM has it (newest aerial; nothing is built beside the drain's bank)
  347077442: { levels: 4, color: '#efebdf' }, 347078196: { levels: 4, color: '#e8dcb4', move: [-2.4, 0] }, 348866013: { levels: 3, color: '#e6cfa8', move: [-11.5, 2.4] },
  // over the 2-wheeler parking's roof, seen from the GJB's outside stair (2025 tour 15:10–15:13), from south to north
  347044272: { levels: 4, color: '#3cbf83' }, 347044023: { levels: 4, color: '#ece2a6' }, 348851481: { levels: 4, color: '#c8c8cd' }, 347044554: { levels: 4, color: '#9a979d' }, 347044127: { levels: 6, color: '#e5a98b' },
  348851877: { levels: 5, color: '#f1f1ef' }, 347418831: { levels: 4, color: '#a9dfe0' }, 347043881: { levels: 5, color: '#eadcbd' },
  199314274: { skip: true }, // the lab complex by the back gate: backGate.ts
};

/** Land without houses that OSM does not name (2026 satellite): scrub, dump, groves. k = how green. */
export const OPEN_LAND: { k: number; pts: V2[] }[] = [
  // north of the Ring Road opposite the lawn: trees along the road, a hut, dumped earth
  { k: 0.7, pts: [[-10, -300], [14, -290], [92, -249], [120, -262], [104, -300], [92, -345], [30, -348], [-14, -330]] },
  // scrub and a pond behind the B-Block
  { k: 0.8, pts: [[-76, -200], [-50, -219], [0, -225], [26, -226], [4, -238], [-30, -262], [-52, -296], [-66, -340], [-120, -330], [-160, -250], [-170, -200], [-120, -196]] },
  // grove south of the hostels
  { k: 1, pts: [[32, 141], [74, 104], [112, 100], [112, 200], [52, 200], [50, 160]] },
  // both banks of the drain west of the hostels
  { k: 0.6, pts: [[-150, -12], [-93, -4], [-83, 34], [-77, 48], [-66, 90], [-50, 108], [-40, 116], [-33, 142], [-28, 196], [-44, 196], [-50, 140], [-62, 116], [-82, 70], [-92, 30], [-102, 14], [-150, 0]] },
  // cricket ground and the strip up to the toll road
  { k: 0.8, pts: [[-199, -200], [-199, 20], [-420, 30], [-420, -260], [-300, -260]] },
];

/** Storm-water drain along the west side (2021 and 2026 satellite). */
export const DRAIN: { width: number; pts: V2[] } = { width: 8, pts: [[-146, -6], [-97, 4], [-90, 30], [-79, 72], [-56, 111], [-46, 132], [-40, 194], [-34, 250]] };
