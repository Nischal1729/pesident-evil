import * as THREE from 'three';
import { getMaterialDetail, injectWorldLighting, textureMean, worldUniforms, type PBRSet } from '../materials';
import type { FacadeStyle } from '../layout';
import { SURF_PARS, surfUniforms } from './common';

/**
 * Procedural facade material. Walls carry UVs in metres (u along the perimeter, v above the prism base) and the vertex
 * attributes `aFacade` = (floorH, topY, seed, baseY) and `aFEdge` = (u start, u end) of the wall they belong to; an
 * optional vertex colour tints the wall (houses). Everything else is generated in the fragment shader:
 *   layout     bays, windows, ribbon / curtain glazing, bands, fascias, pilasters, balconies, stone joints (FACADE_STYLES)
 *   depth      openings are ray-marched against their reveal: jambs, head and sill with their own normals, sun shadow
 *              inside the recess, frames and mullions standing in front of the glass
 *   glass      dust film with drip marks, per-pane tilt and tint, blinds and curtains, interior-mapped rooms with
 *              furniture, some broken panes; a dielectric that reflects the environment with Fresnel
 *   weathering monsoon streaks under copings, sills and ledges, damp and algae rising from the ground, mud splash,
 *              patched and peeling paint, hairline cracks (textures: surf/wall.jpg, surf/grunge.jpg)
 * The window layout is mirrored by facadeOpenings() for geometry that has to line up with it (sills, sunshades,
 * grilles, AC units: src/world/facadeDetail.ts). Reusable for any extruded footprint through extrudeBuilding().
 */
export interface FacadeParams {
  wall: THREE.Color;
  band: THREE.Color; // slab spandrel / balcony recess / beige window panel
  frame: THREE.Color;
  glass: THREE.Color; // glass tint (dark = tinted / low transmission, light = clear or frosted)
  bayW: number;
  winW: number; // fraction of bay
  sill: number; // m above floor
  winH: number; // m
  bandH: number; // m band at floor slab (spandrel)
  mullions: number; // vertical mullions per window
  curtain: number; // 0..1: fraction of 3-bay groups that are full-height glass curtain
  topBand: number; // fascia height at the top (m)
  topColor: THREE.Color;
  brick: number; // 1 = use brick texture for walls
  groundGlass: number; // 1 = ground floor mostly glass
  jali: number; // blue jali panels
  ribbon: number; // 1 = continuous ribbon windows (mullions every mullSp)
  mullSp: number;
  panel: [number, number]; // stone panel joints (w, h) m, 0 = none
  baseH: number; // world height of the base zone
  baseMode: number; // 0 none, 1 dark glazing, 2 stone with punched windows
  baseColor: THREE.Color;
  fasciaEvery: number; // dark fascia band at every Nth floor slab (0 = none)
  fasciaH: number;
  fasciaColor: THREE.Color;
  pilaster: number; // pilaster every N bays (0 none)
  pilasterW: number;
  balcony: number; // 1 = open-corridor balcony bands (F-Block wings)
  recess: number; // 1 = deep recessed windows + beige panel (F-Block tower)
  louvre: number; // fraction of wall bays with small louvre vents
  topGlass: number; // 1 = top band is a glass curtain
  glassRough: number; // < 0.15 clear glass (see-through rooms), > 0.3 frosted / milky
  glassMetal: number; // reflection strength of the glazing coating (0 plain float glass … 1 reflective)
  litChance: number; // fraction of windows lit at night
  dirt: number; // 0 = clean new cladding … 1 = weathered
  reveal: number; // depth (m) the glass of punched windows is set back from the wall face
  roomW: number; // width (m) of the rooms seen behind ribbon / curtain glazing
  centre: number; // 1 = bays are centred on each wall and windows never run over a corner
  ledge: number; // 0..1: run-off streaks below every floor line (old blocks with ledges)
}

const C = (hex: string) => new THREE.Color(hex);

const BASE: FacadeParams = {
  wall: C('#ffffff'), band: C('#dcd6ca'), frame: C('#3a3f45'), glass: C('#26323d'),
  bayW: 3.2, winW: 0.5, sill: 0.9, winH: 1.5, bandH: 0.3, mullions: 1, curtain: 0, topBand: 0.8, topColor: C('#e6e1d8'),
  brick: 0, groundGlass: 0, jali: 0, ribbon: 0, mullSp: 1.5, panel: [0, 0], baseH: 0, baseMode: 0, baseColor: C('#2f3a44'),
  fasciaEvery: 0, fasciaH: 0.8, fasciaColor: C('#44484e'), pilaster: 0, pilasterW: 0.5, balcony: 0, recess: 0, louvre: 0,
  topGlass: 0, glassRough: 0.05, glassMetal: 0.6, litChance: 0.42, dirt: 0.72, reveal: 0.16, roomW: 3.0, centre: 0, ledge: 0,
};
const S = (o: Partial<FacadeParams>): FacadeParams => ({ ...BASE, ...o });

export const FACADE_STYLES: Record<FacadeStyle | 'house', FacadeParams> = {
  // GJBC exterior: cream stone panels, dark ribbon windows, charcoal fascia every 2nd slab, dark glazed 9 m base
  gjbc: S({ wall: C('#dfd8c9'), band: C('#e3dccd'), frame: C('#3a4048'), glass: C('#34414c'), bayW: 1.5, ribbon: 1, mullSp: 1.5, sill: 1.15, winH: 2.15, bandH: 0, mullions: 0, topBand: 1.3, topColor: C('#dfd8ca'), panel: [1.2, 0.6], baseH: 9, baseMode: 1, baseColor: C('#27313a'), fasciaEvery: 0, litChance: 0.5, dirt: 0.06, glassRough: 0.04, glassMetal: 0.85, roomW: 4.5, reveal: 0.12 }),
  // GJBC courtyard faces: cream plaster, blue-grey ribbon glass, glass band at the top
  gjbcQuad: S({ wall: C('#dfd7c6'), band: C('#e4dccb'), frame: C('#4a5560'), glass: C('#56646e'), glassRough: 0.07, glassMetal: 0.6, bayW: 1.2, ribbon: 1, mullSp: 1.2, sill: 1.0, winH: 1.9, bandH: 0, topBand: 4.0, topGlass: 1, topColor: C('#ddd5c4'), baseH: 9, baseMode: 1, baseColor: C('#2a3139'), litChance: 0.5, dirt: 0.06, roomW: 3.6, reveal: 0.12 }),
  // GJBC dark glass curtain wall (south-east; fins are geometry)
  gjbcCurtain: S({ wall: C('#e6e0d3'), band: C('#3c444c'), frame: C('#2b3138'), glass: C('#2c3843'), bayW: 1.5, curtain: 1, bandH: 0.28, mullions: 0, topBand: 1.0, topColor: C('#e9e3d6'), baseH: 0, litChance: 0.55, dirt: 0.3, glassRough: 0.04, glassMetal: 0.9, reveal: 0.08 }),
  // GJBC NW library tower: white plaster, punched strip windows, granite plinth
  library: S({ wall: C('#dddad1'), band: C('#e8e5de'), frame: C('#2f3a44'), glass: C('#2f3b46'), bayW: 4.2, winW: 0.82, sill: 1.0, winH: 1.55, bandH: 0, mullions: 3, curtain: 0.14, topBand: 1.2, topColor: C('#dad7ce'), panel: [1.4, 4.2], baseH: 4.2, baseMode: 2, baseColor: C('#9c9c9a'), dirt: 0.5, reveal: 0.2, centre: 1 }),
  // MRD (2026): white render: the paint is slightly blue here because our sun and sky are warmer than the white of the March 2026 frames, large dark-framed glazing; windows only where mrdShell.ts puts strips
  mrd: S({ wall: C('#cdd8e7'), band: C('#d3d0ca'), frame: C('#1d2023'), glass: C('#20282d'), bayW: 1.6, winW: 1, sill: 0.95, winH: 1.9, bandH: 0, mullions: 1, topBand: 0, topColor: C('#e6e3dd'), glassRough: 0.05, glassMetal: 0.75, litChance: 0.35, dirt: 0.42, reveal: 0.06, centre: 1 }),
  // B-Block: cream render over a three-storey pink-grey stone base. The bays are geometry (beShell.ts): every window
  // strip is one bay whose window (white two-pane slider) fills it; everything else is plain wall
  bblock: S({ wall: C('#ded1bd'), band: C('#d9ccb8'), frame: C('#e9e8e3'), glass: C('#6f838f'), bayW: 2.35, winW: 1, sill: 1.26, winH: 1.45, bandH: 0, mullions: 1, topBand: 0, topColor: C('#d8cab4'), baseH: 11.4, baseMode: 2, baseColor: C('#9d9187'), glassRough: 0.05, glassMetal: 0.7, dirt: 0.5, reveal: 0.1, centre: 1 }),
  // the top three storeys: tall windows with a transom, dark frames
  bblockTop: S({ wall: C('#ded1bd'), band: C('#d9ccb8'), frame: C('#4c5257'), glass: C('#7d93a0'), bayW: 2.35, winW: 1, sill: 0.84, winH: 2.44, bandH: 0, mullions: 1, topBand: 0, topColor: C('#d8cab4'), glassRough: 0.05, glassMetal: 0.8, dirt: 0.45, reveal: 0.1, centre: 1 }),
  // B-Block entrance tower: buff stone panels, no windows (the small paired ones under the coping are geometry)
  bblockTower: S({ wall: C('#c2ad97'), band: C('#bba88c'), frame: C('#3a3a36'), glass: C('#3a434a'), bayW: 3.6, winW: 0.3, sill: 1.2, winH: 1.25, bandH: 0, mullions: 1, topBand: 0, topColor: C('#b8a386'), panel: [1.2, 0.6], litChance: 0.25, reveal: 0.3, centre: 1, dirt: 0.55 }),
  // F-Block: terracotta render / cream render. Every window sits in a recess built by fblock.ts (bayfacade.ts), one bay
  // of the style fills it: dark aluminium sliders
  nbRed: S({ wall: C('#75504f'), band: C('#cdb891'), frame: C('#3a3d42'), glass: C('#1f262d'), bayW: 1.4, winW: 1, sill: 1.05, winH: 1.22, bandH: 0, mullions: 1, topBand: 0, topColor: C('#603f40'), litChance: 0.4, centre: 1, dirt: 0.5, reveal: 0.06 }),
  fTower: S({ wall: C('#794839'), band: C('#cdb891'), frame: C('#211d1c'), glass: C('#1b1f22'), bayW: 1.4, winW: 1, sill: 1.05, winH: 1.22, bandH: 0, mullions: 1, topBand: 0, topColor: C('#6f3f31'), glassRough: 0.14, glassMetal: 0.2, litChance: 0.3, centre: 1, dirt: 0.5, reveal: 0.06 }),
  gTower: S({ wall: C('#905e58'), band: C('#cfc6b6'), frame: C('#1f2833'), glass: C('#1c3350'), bayW: 1.4, winW: 1, sill: 1.05, winH: 1.22, bandH: 0, mullions: 1, topBand: 0, topColor: C('#905e58'), litChance: 0.3, centre: 1, dirt: 0.45, reveal: 0.06 }),
  fWing: S({ wall: C('#dcc8a8'), band: C('#cdb891'), frame: C('#3a302a'), glass: C('#2c3440'), bayW: 1.8, winW: 1, sill: 1.05, winH: 1.22, bandH: 0, mullions: 1, topBand: 0, topColor: C('#d0bf9d'), litChance: 0.35, centre: 1, dirt: 0.7, reveal: 0.06 }),
  // Boys Hostel (hostel.ts): smooth white render, pairs of dark sliders in deep reveals (one bay per strip)
  hWhite: S({ wall: C('#e9e7e2'), band: C('#dcdad4'), frame: C('#4a4744'), glass: C('#24282b'), bayW: 1.0, winW: 1, sill: 0.93, winH: 1.2, bandH: 0, mullions: 1, topBand: 0, topColor: C('#f0eee9'), litChance: 0.4, centre: 1, dirt: 0.52, reveal: 0.05 }),
  // hostel annexe (NB / NBX): cream render over terracotta, small white-framed sliders
  hCream: S({ wall: C('#e2d5bd'), band: C('#d6c7ab'), frame: C('#cfcabd'), glass: C('#262a2c'), bayW: 1.1, winW: 1, sill: 0.95, winH: 1.2, bandH: 0, mullions: 1, topBand: 0, topColor: C('#d9cbb0'), litChance: 0.4, centre: 1, dirt: 0.6, reveal: 0.05 }),
  // food court: ochre render, dark sliders
  tech: S({ wall: C('#d5c8b2'), band: C('#c9bca6'), frame: C('#1f1f1f'), glass: C('#1c2226'), bayW: 1.15, winW: 1, sill: 1.95, winH: 1.35, bandH: 0, mullions: 1, topBand: 0, topColor: C('#c9bca6'), litChance: 0.25, centre: 1, dirt: 0.85, reveal: 0.05 }),
  fcOchre: S({ wall: C('#d3ba9b'), band: C('#cdb68d'), frame: C('#1f1d1c'), glass: C('#20262a'), bayW: 1.6, winW: 1, sill: 1.1, winH: 1.5, bandH: 0, mullions: 1, topBand: 0, topColor: C('#cdb68d'), litChance: 0.3, centre: 1, dirt: 0.7, reveal: 0.05 }),
  // white plaster (gate / mural building, cabins)
  admin: S({ wall: C('#dfded8'), band: C('#ecebe6'), frame: C('#2d3440'), glass: C('#2a3c4f'), bayW: 5.0, winW: 0.3, sill: 1.2, winH: 1.3, bandH: 0, topBand: 0.6, topColor: C('#dbd9d2'), reveal: 0.15, centre: 1, dirt: 0.7 }),
  oldCream: S({ wall: C('#dccfb6'), band: C('#e2d9c6'), frame: C('#394249'), glass: C('#2c3440'), bayW: 3.2, winW: 0.45, sill: 0.9, winH: 1.4, bandH: 0.3, topBand: 0.7, topColor: C('#cfc2aa'), reveal: 0.18, centre: 1, ledge: 1 }),
  hostel: S({ wall: C('#dcc8a2'), band: C('#a95c3b'), frame: C('#4a3f38'), glass: C('#2c3440'), bayW: 3.2, winW: 0.55, sill: 0.9, winH: 1.4, bandH: 0.9, topBand: 0.8, topColor: C('#a95c3b'), reveal: 0.18, centre: 1, ledge: 1 }),
  service: S({ wall: C('#dad9d3'), band: C('#e4e4e0'), frame: C('#3a3a3a'), glass: C('#2b3036'), bayW: 3.6, winW: 0.55, sill: 1.0, winH: 1.3, bandH: 0, topBand: 0.7, topColor: C('#9a9c9e'), reveal: 0.12, centre: 1 }),
  // MRD entrance block: frosted white glass curtain wall on a light grey grid, navy top cornice (key frames 0316 / 0332)
  mrdHall: S({ wall: C('#c1ccd9'), band: C('#d3d0ca'), frame: C('#1d2023'), glass: C('#20282d'), bayW: 1.6, winW: 1, sill: 0.95, winH: 1.9, bandH: 0, mullions: 1, topBand: 0, topColor: C('#e6e3dd'), glassRough: 0.05, glassMetal: 0.75, litChance: 0.35, dirt: 0.7, reveal: 0.06, centre: 1 }),
  house: S({ wall: C('#ffffff'), band: C('#e8e2d6'), frame: C('#51473f'), glass: C('#2a2f36'), bayW: 2.9, winW: 0.45, sill: 1.0, winH: 1.25, bandH: 0.25, topBand: 0.35, topColor: C('#ffffff'), reveal: 0.12, litChance: 0.5, centre: 1, ledge: 0.6 }),
};


/** Wall render texture for facades (white_stucco), set by loadWorldTextures. */
let facadeRender: PBRSet | null = null;
export function setFacadeRender(s: PBRSet | null): void { facadeRender = s; }

const fr = (x: number) => x - Math.floor(x);
/** Same low-precision-safe hash as fcH() in the shader. */
const fcH = (a: number, b: number) => fr(fr(a * 0.7548777 + b * 0.5698403) * 17.317);

export interface FacadeOpening { floor: number; bay: number; /** m along the wall */ u0: number; u1: number; /** world y */ y0: number; y1: number }
/** Punched window openings of one wall `len` metres long, exactly as the shader draws them. */
export function facadeOpenings(style: FacadeStyle | 'house', len: number, uStart: number, o: { floorH: number; top: number; base: number; seed: number }): FacadeOpening[] {
  const P = FACADE_STYLES[style], out: FacadeOpening[] = [];
  if (!P.centre || P.ribbon || P.balcony) return out;
  const n = Math.floor((len - 0.5) / P.bayW), off = (len - n * P.bayW) / 2;
  for (let f = Math.floor(o.base / o.floorH); (f + 1) * o.floorH <= o.top + 0.05; f++) for (let b = 0; b < n; b++) {
    if (P.curtain && fcH(Math.floor(b / 3) + Math.floor(uStart), o.seed) < P.curtain) continue;
    const c = off + (b + 0.5) * P.bayW, hw = (P.bayW * P.winW) / 2;
    const y0 = f * o.floorH + P.sill, y1 = y0 + P.winH;
    if (P.recess || y0 < o.base || y1 > o.top - P.topBand) continue;
    out.push({ floor: f, bay: b, u0: c - hw, u1: c + hw, y0, y1 });
  }
  return out;
}

/** GLSL: helpers + interior-mapped rooms behind the glazing. */
const FACADE_PARS = /* glsl */ `
uniform float uNight; uniform float uPower; uniform vec3 uWall; uniform vec3 uBand; uniform vec3 uFrame; uniform vec3 uGlass; uniform vec3 uTop;
uniform vec3 uBaseCol; uniform vec3 uFasciaCol;
uniform vec4 uBay; uniform float uBandH; uniform float uMull; uniform float uCurtain; uniform float uTopBand; uniform float uGroundGlass; uniform float uJali;
uniform vec2 uRibbon; uniform vec2 uPanel; uniform vec2 uBase; uniform vec2 uFascia; uniform vec2 uPil; uniform vec4 uModes; uniform vec3 uGlassRM; uniform float uDirt;
uniform vec3 uFac2; // reveal depth, room width, texture tile (m)
uniform vec2 uFac3; // centred bays, ledge streaks
uniform float uTexMean; uniform sampler2D uSfWall;
varying vec4 vFacade; varying vec2 vFUV; varying vec3 vFWorld; varying vec3 vFNormalW; varying vec2 vFEdge;
${SURF_PARS}
float fh2(vec2 p){ return sfHash(p * 7.31 + 3.7); }
float fcH(vec2 v){ return fract(fract(dot(v, vec2(0.7548777, 0.5698403))) * 17.317); }
float fGlass; float fFrame; float fPane; vec3 fInterior; float fSun; vec3 fNt; float fFilm; float fRough;
vec2 fDx; vec2 fDy; // screen derivatives of (x, y) on the wall, metres
vec3 fTex(vec2 p, vec2 sz) { return textureGrad(uSfWall, p / sz, fDx / sz, fDy / sz).rgb; }
// Interior mapping: ray from the glass point p (room cell coords: x across [0,W], y up [0,H]) along d (tangent
// space, d.z < 0 = into the building) against a furnished box room of depth D.
vec3 fRoom(vec2 p, vec3 d, vec2 sz, float rid, float depthMul, float art, vec3 lc, float dayL0) {
  float W = sz.x, H = sz.y;
  float r1 = fract(rid * 3.71), r2 = fract(rid * 5.33), r3 = fract(rid * 11.9), r4 = fract(rid * 23.7);
  float D = mix(3.5, 7.5, fract(rid * 7.13)) * depthMul;
  p = clamp(p, vec2(0.02), sz - 0.02);
  vec3 dd = d;
  dd.x = abs(dd.x) < 1e-4 ? 1e-4 : dd.x;
  dd.y = abs(dd.y) < 1e-4 ? 1e-4 : dd.y;
  float tx = ((dd.x > 0.0 ? W : 0.0) - p.x) / dd.x;
  float ty = ((dd.y > 0.0 ? H : 0.0) - p.y) / dd.y;
  float tz = D / -dd.z;
  float t = min(min(tx, ty), tz);
  vec3 h = vec3(p, 0.0) + dd * t;
  float dep = -h.z;
  vec3 wallA = r1 < 0.55 ? vec3(0.74, 0.72, 0.65) : (r1 < 0.8 ? vec3(0.62, 0.69, 0.72) : vec3(0.77, 0.67, 0.48));
  vec3 alb = wallA;
  float ceilF = 0.0;
  if (t == tz) {
    alb = wallA * 0.92;
    alb = mix(alb, wallA * 0.62, step(h.y, 1.05)); // dado
    vec2 b = vec2(abs(h.x - W * (0.35 + 0.3 * r2)), abs(h.y - 1.65));
    if (r3 > 0.4) { // green or white board with a frame
      float in_ = step(b.x, 1.0) * step(b.y, 0.58), brd = in_ * (1.0 - step(b.x, 0.95) * step(b.y, 0.53));
      vec3 bc = r4 < 0.5 ? vec3(0.8, 0.82, 0.83) : vec3(0.06, 0.15, 0.1);
      bc *= 0.92 + 0.16 * step(0.55, fract(h.y * 7.0)) * step(0.4, fract(h.x * 1.7 + floor(h.y * 7.0) * 0.37));
      alb = mix(alb, mix(bc, vec3(0.2, 0.18, 0.16), brd), in_);
    }
    float dx = h.x - W * (r4 < 0.5 ? 0.12 : 0.86);
    if (abs(dx) < 0.47 && h.y < 2.1 && W > 2.0) alb = abs(dx) > 0.42 || h.y > 2.05 ? vec3(0.13, 0.1, 0.08) : vec3(0.27, 0.17, 0.1) * (0.9 + 0.2 * step(0.3, abs(dx) + 0.1));
  } else if (t == ty) {
    if (dd.y > 0.0) { alb = vec3(0.78, 0.78, 0.75) * (1.0 - 0.25 * step(0.965, max(fract(h.x / 0.6), fract(h.z / 0.6)))); ceilF = 1.0; }
    else alb = mix(vec3(0.3, 0.28, 0.25), vec3(0.48, 0.45, 0.4), r2) * (1.0 - 0.3 * step(0.97, max(fract(h.x / 0.6), fract(h.z / 0.6))));
  } else alb *= h.y < 1.05 ? 0.62 : (0.9 + 0.1 * step(0.5, fract(h.z * 0.31 + r2)));
#if FACADE_DETAIL > 1
  // two rows of desks with monitors, chairs and bags, seen through each other
  for (int k = 0; k < 2; k++) {
    float dm = D * (0.24 + 0.2 * r3) + float(k) * D * 0.3;
    float tm = dm / -dd.z;
    if (tm < t) {
      vec3 hm = vec3(p, 0.0) + dd * tm;
      float cx = hm.x / 1.25 + r1 + float(k) * 0.37, ci = floor(cx), cf = (fract(cx) - 0.5) * 1.25;
      float hh = fract(ci * 0.618 + r2 + float(k) * 0.31);
      bool hit = false; vec3 a2 = vec3(0.3, 0.2, 0.12);
      if (hm.y < 0.76 && hm.y > 0.71 && hh > 0.12) hit = true; // desk top
      else if (hm.y <= 0.71 && hh > 0.12 && abs(abs(cf) - 0.55) < 0.025) { hit = true; a2 = vec3(0.06); } // legs
      else if (hm.y <= 0.71 && hm.y > 0.4 && hh > 0.55 && abs(cf) < 0.5) { hit = true; a2 = vec3(0.22, 0.15, 0.1); } // modesty panel
      else if (hh > 0.45 && abs(cf + 0.1) < 0.27 && hm.y > 0.86 && hm.y < 1.2) { hit = true; a2 = vec3(0.018, 0.02, 0.024) + step(0.24, abs(cf + 0.1)) * 0.03; } // monitor
      else if (hh > 0.45 && abs(cf + 0.1) < 0.03 && hm.y > 0.74 && hm.y < 0.9) { hit = true; a2 = vec3(0.03); }
      else if (abs(cf - 0.33) < 0.2 && hm.y > 0.5 && hm.y < 0.98 - 0.25 * (cf - 0.33) * (cf - 0.33) * 25.0 && fract(hh * 7.0) > 0.35) { hit = true; a2 = fract(hh * 3.0) < 0.5 ? vec3(0.05, 0.06, 0.09) : vec3(0.2, 0.05, 0.04); } // chair back
      if (hit) { t = tm; h = hm; dep = dm; alb = a2; ceilF = 0.0; }
    }
  }
#endif
  float dayL = dayL0 * (0.16 + 0.84 * exp(-dep * 0.45)) * (0.75 + 0.25 * smoothstep(0.0, 1.2, h.y));
  float tube = ceilF * step(abs(fract(h.z * 0.42 + r1) - 0.5), 0.05) * step(abs(fract(h.x / W * 2.0) - 0.5), 0.3);
  // darker into the corners
  float ao = smoothstep(-0.25, 0.5, min(min(h.x, W - h.x), min(h.y, H - h.y))) * 0.35 + 0.65;
  float artL = art * (ceilF > 0.5 ? 0.8 + 3.0 * tube : 0.4 + 0.45 * smoothstep(0.0, H, h.y)) * (0.7 + 0.3 * exp(-dep * 0.15));
  return alb * ao * (vec3(0.95, 0.98, 1.04) * dayL + lc * artL);
}
// Framed glazing in an opening of size S (m): distance to the nearest frame member, negative inside it.
//   sp mullion spacing, off its offset, ty transom height (< 0: none), fo / fm half-widths of outer frame and mullions
float fMember(vec2 q, vec2 S, float sp, float off, float ty, float fo, float fm, bool side) {
  float d = min(q.y, S.y - q.y) - fo;
  if (side) d = min(d, min(q.x, S.x - q.x) - fo);
  d = min(d, abs(fract((q.x - off) / sp + 0.5) - 0.5) * sp - fm);
  if (ty > 0.0) d = min(d, abs(q.y - ty) - fm);
  return d;
}
`;

/** GLSL: the facade layout (replaces map_fragment). Produces diffuse `col`, glass / frame masks and fInterior. */
const FACADE_MAIN = /* glsl */ `
vec2 texUV = vFUV / uFac2.z;
vec4 texel = texture2D(map, texUV);
float floorH = vFacade.x; float topY = vFacade.y; float seed = vFacade.z; float baseY = vFacade.w;
float x = vFUV.x; float y = vFUV.y + baseY;
fDx = vec2(dFdx(vFUV.x), dFdx(vFUV.y)); fDy = vec2(dFdy(vFUV.x), dFdy(vFUV.y));
vec2 pxs = abs(fDx) + abs(fDy); // pixel footprint on the wall (m)
float fpx = max(pxs.x, pxs.y);
float fl = floor(y / floorH + 1e-4);
float fy = y - fl * floorH;
// bays: running along the perimeter, or centred on each wall with the leftover split between its ends
float eL = vFEdge.y - vFEdge.x, nBay = floor((eL - 0.5) / uBay.x);
float bx = uFac3.x > 0.5 ? (x - vFEdge.x - (eL - nBay * uBay.x) * 0.5) / uBay.x : x / uBay.x;
float bay = floor(bx);
float fx = bx - bay;
bool offBay = uFac3.x > 0.5 && (bay < -0.5 || bay > nBay - 0.5);
float bayId = bay + floor(vFEdge.x) * uFac3.x;
float tl = dot(texel.rgb, vec3(0.2126, 0.7152, 0.0722)) / uTexMean; // ~1 on average
// tangent-space view ray and sun (x along the wall = +u, y up, z out of the wall)
vec3 fN = normalize(vFNormalW);
vec3 fT = normalize(vec3(fN.z, 0.0, -fN.x) + vec3(1e-5, 0.0, 0.0));
vec3 fV = normalize(vFWorld - cameraPosition);
vec3 vt = vec3(dot(fV, fT), fV.y, min(dot(fV, fN), -0.03));
vec3 sunT = vec3(0.0, 1.0, 1.0);
#if NUM_DIR_LIGHTS > 0
{ vec3 sw = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz; sunT = vec3(dot(sw, fT), sw.y, max(dot(sw, fN), 0.02)); }
#endif
vec4 nW = texture2D(uSfNoise, vec2(x, y) / 23.0 + seed * 0.173), nF = texture2D(uSfNoise, vec2(y, x) / 5.7 + seed * 0.31);
vec3 wallCol = uWall;
#ifdef USE_COLOR
  wallCol *= vColor.rgb;
#endif
float grainK = 0.25 + 0.35 * uDirt;
vec3 col = wallCol * (1.0 + (tl - 1.0) * grainK) * (0.955 + 0.09 * (nW.a * 0.6 + nF.a * 0.4));
fGlass = 0.0; fFrame = 0.0; fPane = 0.0; fInterior = vec3(0.0); fSun = 1.0; fNt = vec3(0.0, 0.0, 1.0); fFilm = 0.0; fRough = 0.0;
float fEmit = 0.0; vec3 fEmitCol = vec3(0.0);
bool parapet = y > topY - 0.02;
bool inTop = !parapet && y > topY - uTopBand;
bool inBase = y < uBase.x && seed >= 0.0; // a negative seed leaves the base zone out (bayfacade.ts)
bool isGround = fl < 0.5;
bool plain = true; // bare wall that takes the weathering
float lit = step(1.0 - uGlassRM.z, fh2(vec2(bayId * 3.1 + fl * 17.0, seed)));
vec3 warm = mix(vec3(1.0, 0.74, 0.46), vec3(0.84, 0.92, 1.0), step(0.55, fh2(vec2(fl, bayId + seed * 3.0))));
// glass bookkeeping for the interior pass
vec2 gP = vec2(0.5); vec2 gRoom = vec2(3.0, 3.0); float gRid = 0.0; vec2 gW = vec2(0.5); vec2 gL = vec2(0.5);
float gDepth = 1.0; float gBlind = 1.0; vec2 pC = vec2(0.0); vec2 pH = vec2(1.0);
// paint on plaster: repainted rectangles between floor lines and scaffold lifts, slightly off in tone
if (uPanel.x <= 0.0 && uDirt > 0.3) {
  vec2 rc = vec2(x / 4.7 + fl * 0.37, y / (floorH * 0.5));
  float rh = fh2(floor(rc) + seed);
  col *= 1.0 + (rh > 0.8 ? (rh - 0.9) * 0.9 : 0.0) * uDirt;
}
// stone panel joints (running bond) + per-panel tone + a catch-light on the lower lip of each joint
if (uPanel.x > 0.0 && !parapet) {
  float row = floor(y / uPanel.y);
  vec2 pj = vec2(x / uPanel.x + mod(row, 2.0) * 0.5, y / uPanel.y);
  vec2 f = (0.5 - abs(fract(pj) - 0.5)) * uPanel;
  float j = max(sfLine(f.x, 0.004, pxs.x), sfLine(f.y, 0.004, pxs.y));
  float lip = sfLine(abs(fract(pj.y) * uPanel.y - 0.009), 0.004, pxs.y);
  float pr = fh2(floor(pj) + seed);
  col *= (0.93 + 0.13 * pr) * (0.985 + 0.05 * (nF.b - 0.5));
  col *= mix(vec3(1.0), vec3(1.02, 1.0, 0.96), step(0.7, pr));
  col = mix(col, col * vec3(0.42, 0.4, 0.37), j); col *= 1.0 + 0.06 * lip;
}
// slab spandrel band
if (!parapet && fy < uBandH && fl > 0.5 && !inBase) col = mix(col, uBand * mix(0.94, 1.04, tl), 0.92);
// pilaster strips at bay boundaries
if (uPil.x > 0.0 && !inTop && !parapet) {
  float gx = (fract(bx / uPil.x + 0.5 * uPil.y / (uBay.x * uPil.x))) * uBay.x * uPil.x;
  if (gx < uPil.y) col = wallCol * mix(0.98, 1.06, tl) * 1.05;
  else if (gx < uPil.y + 0.07) col *= 0.72;
}
// dark fascia bands at every Nth slab
bool fascia = uFascia.x > 0.0 && !parapet && !inBase && fl > 0.5 && mod(fl, uFascia.x) < 0.5 && fy < uFascia.y;
if (fascia) { col = uFasciaCol * mix(0.94, 1.04, tl); fFrame = 0.7; }
// parapet + top band
if (parapet) col = uTop * mix(0.94, 1.03, tl);
else if (inTop && uModes.w < 0.5) col = uTop * mix(0.92, 1.03, tl);
// ---- window layout ----
float x0 = 0.5 - uBay.y * 0.5; float x1 = 0.5 + uBay.y * 0.5;
float sill = uBay.z; float wh = uBay.w;
bool curtainBay = uCurtain > 0.99 || (uCurtain > 0.0 && fcH(vec2(floor(bay / 3.0) + floor(vFEdge.x), seed)) < uCurtain);
bool ribbon = uRibbon.x > 0.5;
if (ribbon) { x0 = -0.01; x1 = 1.01; }
if (curtainBay) { sill = uBandH + 0.05; wh = floorH - uBandH - 0.1; x0 = -0.01; x1 = 1.01; }
if (isGround && uGroundGlass > 0.5) { sill = 0.35; wh = floorH - 0.8; x0 = 0.04; x1 = 0.96; }
bool punched = !ribbon && !curtainBay && uModes.x < 0.5 && uModes.y < 0.5;
bool inWin = fx > x0 && fx < x1 && fy > sill && fy < sill + wh && !inTop && !parapet && !fascia && !offBay;
// ---- the opening under this fragment: origin o (m along the wall, m above the floor), size S, glazing grid ----
vec2 q = vec2((fx - x0) * uBay.x, fy - sill), S = vec2((x1 - x0) * uBay.x, wh);
float sp = S.x / (uMull + 1.0), spO = 0.0, ty = S.y * 0.76, fo = 0.045, fm = 0.024, rev = uFac2.x;
if (uBase.y > 1.5) { ty = -1.0; fo = 0.075; fm = 0.05; } // BE block: two sliding panes in broad white frames, no transom (2026)
bool sideF = true, glazed = false;
vec3 frameCol = uFrame;
float paneSeed = bayId;
if (inWin && !punched) { sideF = false; q.x = x; S.x = 1e4; rev = min(rev, 0.14); if (ribbon && !curtainBay) { sp = uRibbon.y; ty = -1.0; fo = 0.06; fm = 0.035; } else { sp = uBay.x; ty = floorH > 3.0 ? 0.95 : -1.0; fo = 0.05; fm = 0.03; } paneSeed = 0.0; }
if (inWin) glazed = true;
if (inWin && curtainBay && uCurtain < 0.99) { q.x = bx * uBay.x; }
// base zone: 1 = dark full-height glazing (colonnade behind columns), 2 = stone base with punched windows
bool baseGlass = false, topGlass = false, deepWin = false;
if (inBase && uBase.y > 0.5) {
  if (uBase.y < 1.5) {
    inWin = false; baseGlass = true; glazed = true; sideF = false;
    // two storeys, GJB's ground floor and its 1st floor deck (GJB_L1 = 6 m): each has its own frame, transom and room
    float b0 = y > 5.9 ? 5.98 : 0.0;
    q = vec2(x, y - b0); S = vec2(1e4, (b0 > 0.0 ? uBase.x : 6.0) - b0); sp = 1.5; ty = b0 > 0.0 ? 2.35 : 4.5; fo = 0.1; fm = 0.035; rev = 0.09; frameCol = uFrame * 0.9; paneSeed = b0 * 0.7;
  } else {
    if (!inWin) {
      col = uBaseCol * mix(0.9, 1.06, tl);
      // random slab lengths in 0.76 m courses; tone and hue drift from slab to slab (mauve grey, pink, buff), hairline joints
      float rw = floor(y / 0.76);
      vec2 pj = vec2(x / 2.1 + fh2(vec2(rw, seed)), y / 0.76);
      float sl = fh2(floor(pj) + seed), cut = 0.3 + 0.4 * fract(sl * 7.3), px_ = fract(pj.x), hf = step(cut, px_) * step(0.35, sl);
      float ex = min(min(px_, 1.0 - px_), sl > 0.35 ? abs(px_ - cut) : 1.0) * 2.1, ey = (0.5 - abs(fract(pj.y) - 0.5)) * 0.76;
      float ps = fh2(floor(pj) + vec2(hf * 17.0 + seed, 3.0)), pt = fh2(floor(pj) + vec2(hf * 11.0, seed + 9.0));
      col *= 0.91 + 0.16 * ps;
      col *= pt < 0.45 ? vec3(0.98, 1.0, 1.01) : pt < 0.85 ? vec3(1.025, 0.998, 0.975) : vec3(1.02, 0.98, 0.9);
      col = mix(col, col * 0.76, max(sfLine(ex, 0.004, pxs.x), sfLine(ey, 0.004, pxs.y)));
    }
  }
}
// top glass band (curtain): GJBC courtyard faces
if (inTop && uModes.w > 0.5) {
  inWin = false; topGlass = true; glazed = true; sideF = false;
  float tb = min(uTopBand, 1e3);
  q = vec2(x, y - (topY - tb)); S = vec2(1e4, tb - 0.3); sp = 1.2; ty = tb * 0.5; fo = 0.05; fm = 0.03; rev = 0.08; paneSeed = 0.0;
  if (q.y > S.y) { glazed = false; col = uTop * mix(0.92, 1.03, tl); }
}
// F-Block wings: continuous balcony bands (solid parapet + dark recessed corridor behind a real gap)
if (uModes.x > 0.5 && !inTop && !parapet) {
  inWin = false; glazed = false;
  float open0 = 1.05, open1 = floorH - 0.3, dC = 1.9;
  float pier = abs(fract(bx) - 0.5) * uBay.x; // piers at the bay lines
  bool isPier = uBay.x * 0.5 - pier < 0.16;
  if (fy < open0) { col = wallCol * mix(0.94, 1.04, tl); if (fy < 0.1) col *= 0.8; if (fy > open0 - 0.07) col *= 1.08; }
  else if (fy > open1) col = wallCol * 0.9 * mix(0.94, 1.04, tl);
  else if (isPier) col = wallCol * 0.97 * mix(0.94, 1.04, tl);
  else {
    // ray into the corridor: soffit, back wall with doors and windows, floor hidden by the parapet
    plain = false;
    vec3 h = vec3(x, fy, 0.0) + vt * (dC / -vt.z);
    vec3 c = wallCol * 0.72; float occ = 1.0;
    if (h.y > open1) { float t2 = (open1 - fy) / max(vt.y, 1e-3); h = vec3(x, fy, 0.0) + vt * t2; c = wallCol * 0.6; occ = 0.55 + 0.45 * smoothstep(dC, 0.0, -h.z); }
    else if (h.y < 0.0) { float t2 = -fy / min(vt.y, -1e-3); h = vec3(x, fy, 0.0) + vt * t2; c = vec3(0.24, 0.22, 0.2); }
    else {
      float u2 = h.x / 3.4 + fl * 0.29; float ci = floor(u2); vec2 r2 = vec2(fract(u2) * 3.4, h.y);
      float ph = fh2(vec2(ci, fl + seed));
      if (r2.x > 0.4 && r2.x < 1.35 && r2.y < 2.1) c = (ph < 0.5 ? vec3(0.17, 0.1, 0.06) : vec3(0.1, 0.13, 0.16)) * (r2.x < 0.46 || r2.x > 1.29 || r2.y > 2.04 ? 0.6 : 1.0);
      else if (r2.x > 1.8 && r2.x < 3.0 && r2.y > 1.0 && r2.y < 2.1) { c = vec3(0.03, 0.035, 0.04); if (abs(fract((r2.x - 1.8) / 0.4) - 0.5) > 0.46 || abs(r2.y - 1.55) < 0.02) c = uFrame; fEmit = lit * uNight * 0.5 * step(0.4, ph); fEmitCol = warm; }
      c *= 0.9 + 0.2 * smoothstep(0.0, 1.0, r2.y);
      occ = 0.62;
    }
    // sun reaches only as far into the corridor as it clears the slab above
    float dz = -h.z, up = h.y + sunT.y * dz / sunT.z;
    fSun = smoothstep(open1 + 0.05, open1 - 0.05, up) * smoothstep(open0 - 0.05, open0 + 0.05, up);
    col = c * occ * 0.8;
    // railing of three pipes above the parapet
    float rl = abs(fy - 1.25); if (sfLine(rl, 0.02, pxs.y) > 0.5) { col = vec3(0.09, 0.08, 0.075); fSun = 1.0; }
  }
}
// F-Block tower: deep recessed window + beige vertical panel per bay
if (uModes.y > 0.5 && !inTop && !parapet && !inBase) {
  inWin = false; glazed = false;
  if (!offBay) {
    vec2 b2 = vec2((fx - 0.1) * uBay.x, fy - 0.9), S2 = vec2(0.36 * uBay.x, 1.6);
    bool win = b2.x > 0.0 && b2.x < S2.x && b2.y > 0.0 && b2.y < S2.y;
    vec2 b3 = vec2((fx - 0.54) * uBay.x, fy - 0.35), S3 = vec2(0.36 * uBay.x, 2.8);
    if (win) { deepWin = true; glazed = true; sideF = true; q = b2; S = S2; sp = S.x * 0.5; ty = S.y * 0.7; rev = 0.34; }
    else if (b3.x > 0.0 && b3.x < S3.x && b3.y > 0.0 && b3.y < S3.y) {
      // shallow recessed panel: jambs and sun shadow
      float r3 = 0.09; vec2 g = b3 + vt.xy * (r3 / -vt.z);
      col = uBand * mix(0.94, 1.04, tl) * (0.95 + 0.1 * nF.r);
      if (g.x < 0.0 || g.x > S3.x || g.y < 0.0 || g.y > S3.y) { col = wallCol * (g.y > S3.y ? 0.6 : 0.85); fNt = vec3(0.0); if (g.x < 0.0) fNt.x = 1.0; else if (g.x > S3.x) fNt.x = -1.0; else fNt.y = g.y < 0.0 ? 1.0 : -1.0; }
      else { vec2 e = g + sunT.xy * r3 / sunT.z; vec2 in2 = smoothstep(vec2(-0.01), vec2(0.01), e) * smoothstep(vec2(-0.01), vec2(0.01), S3 - e); fSun = in2.x * in2.y; }
    }
  }
}
// B-Block louvre vents in the wall between windows
if (uModes.z > 0.0 && !inWin && !inTop && !parapet && !inBase && !offBay && fh2(vec2(bayId * 1.7, fl * 3.3 + seed)) < uModes.z) {
  float ly2 = fy - 1.55;
  if (abs(fx - 0.5) < 0.13 && ly2 > 0.0 && ly2 < 0.28) { col = mix(uWall * 0.3, uWall * 0.86, step(0.45, fract(ly2 * 21.0))); }
}
if (uJali > 0.5 && mod(bay, 4.0) == 1.0 && !isGround && !inTop) {
  vec2 jp = fract(vec2(x, y) * 2.5);
  col = mix(vec3(0.05, 0.08, 0.14), vec3(0.12, 0.28, 0.62), step(0.25, length(jp - 0.5)));
  glazed = false; inWin = false;
}
// ---- openings: reveal, frame, glass ----
if (glazed) {
  float dF = max(rev - 0.045, 0.0); // frame plane
#if FACADE_DETAIL > 0
  vec2 pF = q + vt.xy * (dF / -vt.z), pG = q + vt.xy * (rev / -vt.z);
#else
  vec2 pF = q, pG = q;
#endif
  bool out_ = (sideF && (pF.x < 0.0 || pF.x > S.x)) || pF.y < 0.0 || pF.y > S.y;
  if (out_) {
    // jamb, head or sill of the recess
    float tx = sideF ? (vt.x > 0.0 ? S.x - q.x : q.x) / max(abs(vt.x), 1e-4) : 1e4, tyy = (vt.y > 0.0 ? S.y - q.y : q.y) / max(abs(vt.y), 1e-4);
    float t = min(tx, tyy), d = t * -vt.z; vec2 hq = q + vt.xy * t;
    vec3 rc = (inBase && uBase.y > 1.5) ? uBaseCol : wallCol;
    col = rc * mix(0.95, 1.04, tl) * (0.95 - 0.3 * d / max(rev, 0.01));
    if (tx < tyy) fNt = vec3(-sign(vt.x), 0.0, 0.0); else { fNt = vec3(0.0, -sign(vt.y), 0.0); if (vt.y > 0.0) col *= 0.7; else col = mix(col, vec3(0.2, 0.165, 0.125), 0.45 * uDirt * (0.5 + nF.r)); }
    fNt = normalize(fNt + vec3(0.0, 0.0, 0.12));
    vec2 e = hq + sunT.xy * d / sunT.z; fSun = step(0.0, e.y) * step(e.y, S.y) * (sideF ? step(0.0, e.x) * step(e.x, S.x) : 1.0);
    plain = false;
  } else {
    float dFr = fMember(pF, S, sp, spO, ty, fo, fm, sideF);
    float cF = clamp(0.5 - dFr / max(fpx, 1e-4), 0.0, 1.0);
#if FACADE_DETAIL > 0
    float dGl = fMember(pG, S, sp, spO, ty, fo, fm, sideF);
    float cG = clamp(0.5 - dGl / max(fpx, 1e-4), 0.0, 1.0);
#else
    float cG = cF, dGl = dFr;
#endif
    float side_ = max(cG - cF, 0.0);
    fFrame = max(cF, cG);
    vec3 fcCol = frameCol * (0.9 + 0.2 * nF.g) * mix(1.0, 0.5, side_);
    fcCol = mix(fcCol, vec3(0.26, 0.23, 0.19), 0.35 * uDirt * nF.r);
    fGlass = 1.0 - fFrame;
    vec2 e = pG + sunT.xy * rev / sunT.z;
    vec2 sh = smoothstep(vec2(-0.008), vec2(0.008), e) * smoothstep(vec2(-0.008), vec2(0.008), S - e);
    fSun = sh.y * (sideF ? sh.x : 1.0);
    // pane under the pixel
    float col_ = floor((pG.x - spO) / sp), row_ = ty > 0.0 && pG.y > ty ? 1.0 : 0.0;
    fPane = fh2(vec2(paneSeed * 3.0 + col_, fl * 2.0 + row_ + seed + floor(vFEdge.x) * 0.1));
    float yA = row_ > 0.5 ? ty : 0.0, yB = ty > 0.0 && row_ < 0.5 ? ty : S.y;
    pC = vec2(fract((pG.x - spO) / sp) * sp - sp * 0.5, pG.y - (yA + yB) * 0.5); pH = vec2(sp, yB - yA) * 0.5;
    // the room behind
    if (baseGlass) {
      float rx = floor(pG.x / 6.0);
      gRoom = vec2(6.0, S.y - 0.05); gP = vec2(pG.x - rx * 6.0, pG.y); gRid = fh2(vec2(rx, seed * 2.3 + paneSeed)); gDepth = 1.8; gBlind = 0.0;
      lit = step(0.35, fh2(vec2(rx, seed))); warm = vec3(1.0, 0.86, 0.66);
    } else if (topGlass) {
      float rx = floor(pG.x / 3.6), fr2 = floor(pG.y / (floorH - 0.1));
      gRoom = vec2(3.6, floorH - 0.35); gP = vec2(pG.x - rx * 3.6, pG.y - fr2 * (floorH - 0.1)); gRid = fh2(vec2(rx + 0.5, fl + seed * 7.0)); gW = vec2(fract(pG.x / 1.2), pG.y / S.y); gL = vec2(pG.x - rx * 3.6, pG.y);
    } else if (sideF) {
      gRoom = vec2(uBay.x, floorH - 0.35); gP = vec2((uBay.x - S.x) * 0.5 + pG.x, (deepWin ? 0.9 : sill) + pG.y); gRid = fh2(vec2(bayId, fl + seed * 7.0)); gW = pG / S; gL = pG;
    } else {
      float rw = curtainBay ? uBay.x * 3.0 : uFac2.y, rx = floor(pG.x / rw);
      gRoom = vec2(rw, floorH - 0.35); gP = vec2(pG.x - rx * rw, sill + pG.y); gRid = fh2(vec2(rx, fl + seed * 7.0));
      lit = step(1.0 - uGlassRM.z, fh2(vec2(rx * 3.1 + fl * 17.0, seed))); gW = vec2(fract(pG.x / rw), pG.y / S.y); gL = vec2(pG.x - rx * rw, pG.y);
    }
    // ---- glazing: tinted dielectric + interior-mapped room (emissive) ----
    float frost = smoothstep(0.14, 0.3, uGlassRM.x);
    float gLum = dot(uGlass, vec3(0.2126, 0.7152, 0.0722));
    vec3 tint = mix(vec3(1.0), uGlass / max(gLum, 1e-3), 0.3);
    float trans = clamp(gLum * 2.2 + 0.1, 0.16, 0.8);
    vec3 lightCol = warm * (0.8 + 0.45 * fh2(vec2(gRid, 3.1)));
    float day = max(clamp(1.0 - uNight * 1.25, 0.0, 1.0), 0.16); // at night a little light from outside keeps an unlit room from being a black hole
    float art = uPower * lit * max(smoothstep(0.15, 0.6, uNight), 0.3 * step(0.72, fract(gRid * 5.7)));
#if FACADE_DETAIL > 0
    vec3 room = fRoom(gP, vt, gRoom, gRid, gDepth, art, lightCol, day * 0.3);
#else
    vec3 room = mix(vec3(0.3, 0.29, 0.27), vec3(0.75, 0.74, 0.7), clamp(gP.y / gRoom.y, 0.0, 1.0)) * (day * 0.12 + art * 0.9 * lightCol);
#endif
    if (gBlind > 0.5) {
      float bsel = fract(gRid * 17.31);
      float cover = bsel < 0.42 ? 0.0 : (bsel < 0.84 ? 0.12 + 0.7 * fract(gRid * 29.7) : 1.02);
      if (gW.y > 1.0 - cover) {
        float sl = fract(gL.y * 22.0), sk = fh2(vec2(floor(gL.y * 22.0), gRid * 91.0));
        vec3 bc = mix(vec3(0.72, 0.69, 0.61), vec3(0.52, 0.55, 0.58), step(0.6, fract(gRid * 7.9)));
        float blk = sk > 0.93 ? 0.25 : 1.0; // bent and missing slats
        room = mix(room, bc * (0.62 + 0.38 * sl) * (day * 0.24 + art * 1.1 * lightCol), blk * mix(1.0, smoothstep(0.0, 0.2, sl), smoothstep(0.02, 0.006, fpx)));
      }
      float csel = fract(gRid * 41.7);
      if (csel < 0.22) {
        float cw = 0.16 + 0.16 * fract(gRid * 13.1);
        cw += 0.012 * sin(gL.y * 5.0 + gRid * 40.0);
        if (gW.x < cw || gW.x > 1.0 - cw) {
          vec3 cc = csel < 0.07 ? vec3(0.36, 0.08, 0.07) : (csel < 0.14 ? vec3(0.1, 0.15, 0.3) : vec3(0.6, 0.51, 0.38));
          room = cc * (0.72 + 0.28 * sin(gL.x * 38.0 + sin(gL.y * 2.0))) * (day * 0.24 + art * 0.8 * lightCol);
        }
      }
    }
    // dust film: drip marks, thicker in the corners and at the foot of the pane
    vec2 eP = pH - abs(pC);
#if FACADE_DETAIL > 0
    float dg = fTex(vec2(x + fPane * 7.0, y + fPane * 3.0), vec2(1.7, 2.6)).b;
#else
    float dg = nF.g;
#endif
    float corner = exp(-min(eP.x, eP.y) * 16.0) * 0.5 + exp(-(pC.y + pH.y) * 7.0) * 0.7;
    fFilm = clamp((0.02 + smoothstep(0.3, 1.0, dg) * (0.015 + 0.16 * uDirt * uDirt) + corner * (0.3 + 0.7 * dg)) * (0.3 + 0.95 * fract(fPane * 7.7)) * min(0.35 + uDirt, 0.12 + 2.0 * uDirt), 0.0, 0.7) * (1.0 - frost);
    float brk = 0.0;
#if FACADE_DETAIL > 1
    // broken panes: a jagged hole with splinters left in the frame, cracks running from it
    float bh = fract(fPane * 53.7);
    if (bh > 0.955 && frost < 0.5 && y < 26.0) {
      vec2 bc = pC - pH * (vec2(fract(fPane * 91.0), fract(fPane * 37.0)) - 0.5) * 0.7;
      float an = atan(bc.y, bc.x) * 3.5014, ai = floor(an), af = an - ai, r0 = length(bc);
      // straight edges between the splinters' points (chord of the sector, 0.2856 rad)
      float m0 = min(pH.x, pH.y), Ra = m0 * (0.42 + 0.55 * fh2(vec2(mod(ai, 22.0), fPane * 77.0))), Rb = m0 * (0.42 + 0.55 * fh2(vec2(mod(ai + 1.0, 22.0), fPane * 77.0)));
      float R = Ra * Rb * 0.28173 / (Rb * sin((1.0 - af) * 0.2856) + Ra * sin(af * 0.2856));
      brk = step(r0, R);
      float jag = (abs(fract(r0 * 2.3 + ai * 0.37) - 0.5) - 0.25) * 0.22 / max(r0, 0.3); // straight cracks with a few kinks
      float ck = (1.0 - smoothstep(0.0015, 0.004 + fpx, abs(af - 0.5 + jag) * r0 / 3.5)) * step(R, r0) * exp(-(r0 - R) * 1.6) * step(0.45, fh2(vec2(ai, fPane)));
      fFilm = max(fFilm, max(ck * 0.7, smoothstep(0.007 + fpx, 0.0, abs(r0 - R)) * 0.6));
    }
#endif
    vec3 inC = (room * mix(tint * trans * (1.0 - frost), vec3(0.5), brk) + frost * uGlass * (day * 0.1 + art * 0.9 * lightCol));
    fInterior = inC * fGlass * (1.0 - fFilm);
    vec3 gc = mix(uGlass * 0.05, uGlass * 0.45, frost);
    gc = mix(gc, vec3(0.31, 0.285, 0.24), fFilm);
    fRough = fFilm * 0.55; if (brk > 0.5) { fGlass = 0.0; gc = vec3(0.0); fRough = 1.0; }
    col = mix(gc, fcCol, fFrame) * mix(0.72, 1.0, smoothstep(0.0, 0.25, min(S.y - pG.y, sideF ? min(pG.x, S.x - pG.x) : 1.0) + 0.05));
    plain = false;
  }
}
if (fEmit > 0.0) fInterior += fEmitCol * fEmit * 2.0;
// ---- weathering on opaque wall surfaces ----
if (plain && fFrame < 0.5) {
  float fromTop = max(topY + 0.6 - y, 0.0);
  float K = uDirt;
#if FACADE_DETAIL > 0
  // run-off below the coping: long dark streaks, in stretches
  float g1 = fTex(vec2(x + seed * 3.1, 0.0), vec2(6.3, 1.0)).r; // keeps the derivative-correct footprint across the wall
  float lT = 3.2 + 3.0 * nW.r;
  float run = textureGrad(uSfWall, vec2((x + seed * 3.1) / 6.3, clamp(1.0 - fromTop / lT, 0.01, 0.99)), fDx / vec2(6.3, lT), fDy / vec2(6.3, lT)).r * (0.25 + 0.95 * smoothstep(0.3, 0.8, nW.g));
  if (parapet) run = max(run, 0.55 * g1 * (0.4 + nF.r));
  // below the floor lines / ledges
  float dL = floorH - fy;
  float run2 = textureGrad(uSfWall, vec2((x + fl * 2.7) / 4.1, clamp(1.0 - (fy > floorH * 0.5 ? dL : fy + 9.0) / 1.7, 0.01, 0.99)), fDx / vec2(4.1, 1.7), fDy / vec2(4.1, 1.7)).r * (0.15 + 0.65 * uFac3.y) * smoothstep(0.25, 0.75, nF.g);
  float stain = max(run, run2) ;
  if (punched && !offBay && !inTop && !parapet) {
    // from both ends of every sill, fading downwards; a dry shadow above the head
    float wl = (fx - x0) * uBay.x, wr = (x1 - fx) * uBay.x, below = sill - fy, len = 1.1 + fh2(vec2(bayId, fl)) * 1.2;
    float env = exp(-pow(wl / 0.16, 2.0)) + exp(-pow(wr / 0.16, 2.0)) + 0.4 * step(0.0, min(wl, wr));
    if (below > 0.0 && env > 0.01) stain = max(stain, env * textureGrad(uSfWall, vec2((x + fh2(vec2(bayId, fl + 3.0)) * 5.0) / 2.1, clamp(1.0 - below / len, 0.01, 0.99)), fDx / vec2(2.1, len), fDy / vec2(2.1, len)).r);
  }
  if (uModes.x > 0.5 && fy < 1.05) stain = max(stain, 0.8 * textureGrad(uSfWall, vec2((x + fl * 3.7) / 3.3, clamp(fy / 1.05, 0.01, 0.97)), fDx / vec2(3.3, 1.05), fDy / vec2(3.3, 1.05)).r * smoothstep(0.2, 0.7, nF.b));
  col *= mix(vec3(1.0), vec3(0.36, 0.37, 0.33), clamp(stain * K * 1.15, 0.0, 0.85));
  // hairline cracks and blown paint
  vec3 gx3 = textureGrad(uSfGrunge, vec2(x, y) / 5.3, fDx / 5.3, fDy / 5.3).rgb;
  float ckm = smoothstep(0.62, 0.9, nW.b) * smoothstep(0.35, 0.6, K);
  col *= 1.0 - 0.5 * ckm * smoothstep(0.55, 0.95, gx3.r);
  float damp = smoothstep(1.6, 0.0, y) * 0.35 + smoothstep(2.0, 0.0, fromTop) * 0.2 + run * 0.2;
  float peel = smoothstep(0.0, 0.05, (nF.r * 0.6 + gx3.g * 0.4) + damp * 0.55 - 1.02 + 0.16 * (K - 0.6)) * step(0.45, K) * step(uPanel.x, 0.01);
  col = mix(col, vec3(0.37, 0.345, 0.31) * (0.8 + 0.4 * tl) * (0.85 + 0.3 * gx3.g), peel * 0.9);
  // damp, algae and splashed mud at the foot: measured from the ground (some walls count y from their own storey line)
  float gy = max(vFWorld.y, 0.0);
  if (gy < 3.0 && baseY < 0.6) {
    float bs = textureGrad(uSfWall, vec2((x + seed) / 4.4, clamp(gy / 1.9, 0.01, 0.99)), fDx / vec2(4.4, 1.9), fDy / vec2(4.4, 1.9)).g;
    col *= mix(vec3(1.0), vec3(0.4, 0.42, 0.33), clamp(bs * (0.35 + 0.9 * K) * (0.45 + 0.9 * nW.r), 0.0, 0.85));
    float mud = smoothstep(0.55, 0.0, gy - 0.25 * nF.b) * (0.35 + 0.5 * bs);
    col = mix(col, vec3(0.235, 0.165, 0.11), mud * 0.7);
  }
#else
  col *= 1.0 - 0.3 * K * nF.b * exp(-fromTop * 0.5);
  col *= 1.0 - 0.3 * K * smoothstep(0.7, 0.0, y);
#endif
  // outdoor whites are dusty: nothing comes near 1 (as in detail.ts); hand-floated render is never one even tone
  { float l = dot(col, vec3(0.2126, 0.7152, 0.0722)), t = 0.44 + max(l - 0.44, 0.0) * 0.45; col *= min(1.0, t / max(l, 1e-3)); }
  col *= 0.9 + 0.13 * nW.g + 0.09 * nF.r;
  // broad discolouration: sun-bleached and grimy stretches
  col *= 1.0 - 0.16 * K * smoothstep(0.45, 0.95, nW.r * 0.6 + nF.b * 0.4);
  col = mix(col, col * vec3(1.04, 0.98, 0.88), K * 0.6 * nW.a);
}
col *= mix(0.78, 1.0, smoothstep(0.0, 1.2, y)); // ground-contact occlusion
diffuseColor.rgb = col;
`;

export function facadeMaterial(style: FacadeStyle | 'house', plaster: PBRSet, envIntensity = 1): THREE.MeshStandardMaterial {
  const P = FACADE_STYLES[style], detail = getMaterialDetail();
  // the fine stucco set (registered by loadWorldTextures) replaces the passed plaster when available
  const tex = facadeRender?.map ? facadeRender : plaster;
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.9, metalness: 0, map: tex.map, normalMap: tex.normalMap, vertexColors: style === 'house', envMapIntensity: envIntensity,
  });
  mat.normalScale.setScalar(0.55);
  const texMean = textureMean(tex.map, 0.45);
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, surfUniforms, {
      uNight: worldUniforms.uNight, uPower: worldUniforms.uPower,
      uWall: { value: P.wall }, uBand: { value: P.band }, uFrame: { value: P.frame }, uGlass: { value: P.glass },
      uTop: { value: P.topColor }, uBaseCol: { value: P.baseColor }, uFasciaCol: { value: P.fasciaColor },
      uBay: { value: new THREE.Vector4(P.bayW, P.winW, P.sill, P.winH) },
      uBandH: { value: P.bandH }, uMull: { value: P.mullions }, uCurtain: { value: P.curtain },
      uTopBand: { value: P.topBand }, uGroundGlass: { value: P.groundGlass }, uJali: { value: P.jali },
      uRibbon: { value: new THREE.Vector2(P.ribbon, P.mullSp) },
      uPanel: { value: new THREE.Vector2(P.panel[0], P.panel[1]) },
      uBase: { value: new THREE.Vector2(P.baseH, P.baseMode) },
      uFascia: { value: new THREE.Vector2(P.fasciaEvery, P.fasciaH) },
      uPil: { value: new THREE.Vector2(P.pilaster, P.pilasterW) },
      uModes: { value: new THREE.Vector4(P.balcony, P.recess, P.louvre, P.topGlass) },
      uGlassRM: { value: new THREE.Vector3(P.glassRough, P.glassMetal, P.litChance) },
      uDirt: { value: P.dirt },
      uFac2: { value: new THREE.Vector3(P.reveal, P.roomW, 2.0) },
      uFac3: { value: new THREE.Vector2(P.centre, P.ledge) },
      uTexMean: { value: texMean },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aFacade; attribute vec2 aFEdge;
varying vec4 vFacade; varying vec2 vFUV; varying vec3 vFWorld; varying vec3 vFNormalW; varying vec2 vFEdge;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
vFacade = aFacade; vFUV = uv; vFEdge = aFEdge;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vFWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
vFNormalW = normalize(mat3(modelMatrix) * objectNormal);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n#define FACADE_DETAIL ${detail}\n${FACADE_PARS}`)
      .replace('#include <map_fragment>', FACADE_MAIN)
      // the facade applies the vertex colour (house tint) to the walls only
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness * mix(0.92, 1.06, tl);
roughnessFactor = mix(roughnessFactor, 0.42, fFrame);
roughnessFactor = mix(roughnessFactor, clamp(uGlassRM.x * (0.7 + 0.6 * fPane) + fRough, 0.0, 1.0), fGlass);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = metalness;
metalnessFactor = mix(metalnessFactor, 0.45, fFrame * (1.0 - fGlass));`)
      .replace('#include <normal_fragment_maps>', `
#ifdef USE_NORMALMAP_TANGENTSPACE
  vec3 mapN = texture2D( normalMap, texUV ).xyz * 2.0 - 1.0;
  mapN.xy *= normalScale * (1.0 - fGlass) * (1.0 - 0.7 * fFrame);
  // panes are never perfectly flat: a small per-pane tilt and a slight bow break up the reflections
  mapN.xy += ((vec2(fract(fPane * 17.3), fract(fPane * 83.1)) - 0.5) * 0.03 + pC * 0.006 * (fract(fPane * 29.0) - 0.3)) * fGlass;
  normal = normalize( tbn * mapN );
#endif
if (fNt.z < 0.9) normal = normalize((viewMatrix * vec4(fT * fNt.x + vec3(0.0, fNt.y, 0.0) + fN * fNt.z, 0.0)).xyz);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += fInterior;`)
      // the sun does not reach into the reveals
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= fSun;'))
      .replace('#include <lights_fragment_end>', `#if defined( RE_IndirectSpecular )
  radiance *= 1.0 + fGlass * (0.4 + 1.4 * uGlassRM.y) * (1.0 - 0.8 * fFilm);
#endif
#include <lights_fragment_end>`);
    injectWorldLighting(shader);
  };
  mat.customProgramCacheKey = () => `facade5_${style === 'house' ? 'c' : 'p'}_${detail}`;
  return mat;
}
