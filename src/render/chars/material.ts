import * as THREE from 'three';
import { injectWorldLighting } from '../../world/materials';
import type { Body } from './bodies';
import { PARAMS, type PosePool } from './crowd';
import { FACE_HEAD, SHAPES } from './faces';
import { FaceMap } from './facemap';
import { B } from './rig';
import { comb, strandTexture } from './hair';

/** Shared by every character material. */
export interface CharacterUniforms {
  uChNoise: { value: THREE.Texture };
  uChTime: { value: number };
  /** 0..1: strength of the readability rim on infected (0 = off; accessibility) */
  uChHighlight: { value: number };
  /** 0 day .. 1 night: eyeshine */
  uChNight: { value: number };
  /** strands of the hair cards (hair.ts) */
  uChHair: { value: THREE.Texture };
  /** 1..16, the frame: a temporal filter follows, so the edges of hair may be dithered; 0: hard edges */
  uChTaa: { value: number };
}

export function characterUniforms(): CharacterUniforms {
  return { uChNoise: { value: noiseTexture() }, uChTime: { value: 0 }, uChHighlight: { value: 0 }, uChNight: { value: 0 }, uChHair: { value: strandTexture() }, uChTaa: { value: 1 } };
}

/** Tileable 256² noise: R soft blotches, G veins, B splatter, A fine grain. */
function noiseTexture(): THREE.DataTexture {
  const S = 256, d = new Uint8Array(S * S * 4);
  let seed = 1234567;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const layer = (n: number): ((x: number, y: number) => number) => {
    const g = Float32Array.from({ length: n * n }, rnd);
    return (x, y) => {
      const u = (x / S) * n, v = (y / S) * n, i = Math.floor(u), j = Math.floor(v);
      let a = u - i, b = v - j;
      a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      const w = (k: number): number => ((k % n) + n) % n;
      const p = g[w(j) * n + w(i)], q = g[w(j) * n + w(i + 1)], r = g[w(j + 1) * n + w(i)], s = g[w(j + 1) * n + w(i + 1)];
      return (p + (q - p) * a) * (1 - b) + (r + (s - r) * a) * b;
    };
  };
  const f = [4, 8, 16, 32, 64].map(layer), warpX = layer(6), warpY = layer(6), v1 = layer(9), v2 = layer(21), v3 = layer(43), grain = layer(128);
  // splatter: droplets of many sizes
  const spl = new Float32Array(S * S);
  for (let k = 0; k < 260; k++) {
    const cx = rnd() * S, cy = rnd() * S, r = 1.2 + 15 * rnd() ** 5, st = 1 + rnd() * 1.4, an = rnd() * 6.28, ca = Math.cos(an), sa = Math.sin(an), R = Math.ceil(r * st + 2);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const u = (x * ca + y * sa) / st, w = -x * sa + y * ca, e = Math.max(0, 1 - Math.hypot(u, w) / r);
      const i = (((Math.floor(cy) + y) % S) + S) % S * S + (((Math.floor(cx) + x) % S) + S) % S;
      spl[i] = Math.max(spl[i], Math.min(1, e * 2.2));
    }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    const b = f[0](x, y) * 0.4 + f[1](x, y) * 0.27 + f[2](x, y) * 0.17 + f[3](x, y) * 0.1 + f[4](x, y) * 0.06;
    const wx = x + (warpX(x, y) - 0.5) * 60, wy = y + (warpY(x, y) - 0.5) * 60;
    const rid = (q: (x: number, y: number) => number, k: number): number => Math.max(0, 1 - Math.abs(q(wx, wy) - 0.5) * k);
    const vein = Math.max(rid(v1, 22), rid(v2, 13) * 0.8, rid(v3, 9) * 0.5);
    d[i] = Math.min(255, Math.max(0, (b - 0.5) * 1.7 + 0.5) * 255);
    d[i + 1] = vein * 255;
    d[i + 2] = spl[y * S + x] * 255;
    d[i + 3] = grain(x, y) * 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const VPARS = (shadow: boolean): string => /* glsl */ `
attribute vec4 aJoint;
attribute vec4 aWeight;
attribute vec4 aRegion;
attribute vec4 aTan;
attribute float ${shadow ? 'aRowS' : 'aRow'};
uniform highp sampler2D uPose;
vec4 chB0, chB1, chB2;
vec4 chParam(int k) { return texelFetch(uPose, ivec2(CH_BONES * 3 + k, int(${shadow ? 'aRowS' : 'aRow'} + 0.5)), 0); }
#ifdef CH_FACE
attribute vec2 aFace;               // column of the face texture + 1 (0: does not move), part of the mouth (faces.ts)
uniform highp sampler2D uFaceTex;   // two rows a shape: where it goes, how the normal turns (faces.ts)
uniform float uFaceK[CH_FACE];      // metres at full deflection
vec3 chFaceP, chFaceN;
void chFace() {
  chFaceP = chFaceN = vec3(0.0);
  int c = int(aFace.x + 0.5) - 1, row = int(${shadow ? 'aRowS' : 'aRow'} + 0.5), o = CH_BONES * 3 + CH_PARAMS;
  if (c < 0 || texelFetch(uPose, ivec2(o + 1, row), 0).x <= 0.0) return;
  for (int i = 0; i < CH_FACE / 4; i++) {
    vec4 w = texelFetch(uPose, ivec2(o + CH_HEAD + i, row), 0);
    for (int k = 0; k < 4; k++) {
      if (abs(w[k]) < 0.004) continue;
      int s = i * 4 + k;
      chFaceP += (texelFetch(uFaceTex, ivec2(c, s * 2), 0).xyz * 255.0 - 128.0) * (w[k] * uFaceK[s] / 127.0);
      chFaceN += (texelFetch(uFaceTex, ivec2(c, s * 2 + 1), 0).xyz * 255.0 - 128.0) * (w[k] * 2.0 / 127.0);
    }
  }
}
#endif
void chSkin() {
  #ifdef CH_FACE
  chFace();
  #endif
  int row = int(${shadow ? 'aRowS' : 'aRow'} + 0.5);
  chB0 = chB1 = chB2 = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    float w = aWeight[i];
    if (w <= 0.0) break; // weights are sorted
    int c = int(aJoint[i] + 0.5) * 3;
    chB0 += w * texelFetch(uPose, ivec2(c, row), 0);
    chB1 += w * texelFetch(uPose, ivec2(c + 1, row), 0);
    chB2 += w * texelFetch(uPose, ivec2(c + 2, row), 0);
  }
}
`;

const VPARS_MAIN = /* glsl */ `
flat varying vec3 vChTint;
flat varying vec3 vChSkin;
flat varying vec4 vChFx;   // seed, grime, blood, wound
flat varying vec4 vChFx2;  // infection, eye glow, dissolve, highlight
flat varying vec4 vChFx3;  // region, see-through, pulse, flash
varying vec4 vChRest;      // bind-pose position, stump
varying vec4 vChTan;       // hair: strand (view space), light that gets down to it. Scalp: say of the hairline, height above it.
                           // Cloth: shade of what lies close on it, woven pattern (shirts), how far the joint under it is bent
flat varying vec4 vChCard; // hair: 0 = not a card, random number of the lock, cut off beyond; row of the pose texture
#ifdef CH_FACE
flat varying float vChPart;
#endif
`;

const VMAIN = /* glsl */ `
{
  int reg = int(aRegion.x + 0.5);
  vec4 p6 = chParam(6), p7 = chParam(7);
  vec4 tc = chParam(reg < 4 ? reg : reg == 4 ? 5 : reg == 8 ? 8 : reg == 9 ? 9 : 0);
  vec4 sk = chParam(4);
  vChTint = tc.rgb;
  float skl = dot(sk.rgb, vec3(0.2126, 0.7152, 0.0722));
  vChSkin = mix(vec3(skl), sk.rgb, mix(0.68, 0.84, smoothstep(0.03, 0.16, skl))) * vec3(1.0, 0.985, 0.95);
  vChFx = vec4(chParam(0).a, chParam(1).a, chParam(2).a, chParam(3).a);
  vChFx2 = vec4(sk.a, chParam(5).a, p6.x, p6.y);
  vChFx3 = vec4(float(reg), p6.w, p7.y, p7.z);
  float head = 0.0;
  for (int i = 0; i < 4; i++) { int b = int(aJoint[i] + 0.5); if (b == ${B.Head} || b == ${B.Jaw}) head += aWeight[i]; }
  vChRest = vec4(position, head * p7.x);
  vec3 st = vec3(dot(chB0.xyz, aTan.xyz), dot(chB1.xyz, aTan.xyz), dot(chB2.xyz, aTan.xyz));
  if (reg != 3) { // clothes: bones that disagree shrink the matrix between them, which tells where a sleeve or a waist is folded, and how much
    float s2 = dot(texelFetch(uPose, ivec2(0, int(aRow + 0.5)), 0).xyz, texelFetch(uPose, ivec2(0, int(aRow + 0.5)), 0).xyz);
    vChTan = vec4(1.0 - (1.0 - aRegion.z / 255.0) * (1.0 - aRegion.w / 255.0 * chParam(8).a), p7.w, 0.0, clamp(1.0 - (dot(chB0.xyz, chB0.xyz) + dot(chB1.xyz, chB1.xyz) + dot(chB2.xyz, chB2.xyz)) / (3.0 * s2), 0.0, 0.5));
  } else vChTan = vec4(aRegion.y > 0.5 ? (viewMatrix * vec4(st, 0.0)).xyz : vec3(aRegion.z / 255.0, 0.0, 0.0), aRegion.w / 255.0);
  vChCard = vec4(aRegion.y, aRegion.y > 0.5 ? aRegion.z / 255.0 : floor(chParam(10).w), fract(chParam(10).w), aRow); // (the scalp: which cut is worn)
  #ifdef CH_FACE
  vChPart = aFace.y;
  #endif
}
`;

/** Riot helmets, backpacks and lanyards are part of the mesh and folded away when not worn. */
const VHIDE = (shadow: boolean): string => /* glsl */ `if (aRegion.x > 6.5) {
  float worn = aRegion.x < 7.5 ? chParam(6).z : aRegion.x < 8.5 ? chParam(8).a : chParam(9).a;
  #ifdef CH_FACE
  if (aRegion.x > 11.5) worn = texelFetch(uPose, ivec2(CH_BONES * 3 + CH_PARAMS + 3, int(${shadow ? 'aRowS' : 'aRow'} + 0.5)), 0).y;
  #endif
  if (worn < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
if (aRegion.y > 0.5 && aRegion.x > 2.5 && aRegion.x < 3.5) { // locks of the cuts this one does not wear; heads that are gone
  float cut = mod(aRegion.y, 128.0) - 1.0;
  if ((cut < 125.5 && abs(cut - floor(chParam(10).w)) > 0.5) || chParam(7).x > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
/** Stray hairs throw no shadow of their own. */
const VSHADOW = /* glsl */ `if (aRegion.x > 2.5 && aRegion.x < 3.5 && aRegion.y > 127.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`;
/** Long hair and tails lag behind the head (chParam(10).xyz, world space). */
const VSWAY = 'transformed += chParam(10).xyz * max(aTan.w, 0.0);';
/** Backpack and ID card hang on the chest and swing (chParam(11), (12): how far, in the space of the unposed body; straps and neck stay). */
const VHANG = /* glsl */ `if (aRegion.x > 7.5) {
  if (aRegion.x < 8.5) transformed += chParam(11).xyz * (smoothstep(-0.07, -0.2, position.z) * mix(0.4, 1.0, clamp((1.5 - position.y) * 2.2, 0.0, 1.0)));
  else if (position.z > 0.0 && aRegion.x < 11.5) { float hang = clamp((1.5 - position.y) * 3.6, 0.0, 1.0); transformed += chParam(12).xyz * (hang * hang); }
}`;

const FPARS = /* glsl */ `
uniform sampler2D uChMask;
uniform sampler2D uChNoise;
uniform float uChTime, uChHighlight, uChNight;
uniform vec3 uChGlow;
uniform vec4 uChBall;  // left eyeball: middle, radius (bind pose, metres)
uniform vec3 uChSkull; // middle of the skull; the parting of each cut (comb in hair.ts)
uniform vec4 uChPartA[2], uChPartB[2];
uniform highp sampler2D uPose;
flat varying vec3 vChTint;
flat varying vec3 vChSkin;
flat varying vec4 vChFx;
flat varying vec4 vChFx2;
flat varying vec4 vChFx3;
varying vec4 vChRest;
varying vec4 vChTan;
flat varying vec4 vChCard;
#ifdef CH_FACE
flat varying float vChPart; // behind the lips: 1 upper teeth, 2 lower teeth, 3 tongue, 4 walls
uniform sampler2D uFaceMap; // skin in close-up (facemap.ts): colour, hair | normal, roughness, how much it takes over
uniform vec4 uFaceFit;      // from the atlas to it
uniform float uFaceOn;
uniform sampler2D uFaceLines; // folds: forehead, frown, smile, age
vec3 chFold;                // how deep here, and the slope
uniform vec4 uChMouth;      // edges of the teeth (y), front of the upper ones (z), half their width
#endif
uniform sampler2D uChHair;
uniform float uChTaa;
float chHair;      // 1 on a lock of hair
float chPaint, chComb; // painted hair on the scalp: how much, how far along the strands (m)
float chLit;       // light that gets down to the hair here
vec3 chStrand;     // its direction, view space
vec3 chFlat;       // normal for reflections of the surroundings
vec4 chLock;
float chRough, chSkinM, chWetBlood;
vec3 chEmit;
vec3 chBump;
float chH;         // relief of folds, weave and pores, cm
float chIris;      // 1 on iris and pupil
float chSky;       // how much of the surroundings a surface mirrors (eyes: the lids are in the way)
vec3 chEyeN;
`;

const FMAP = /* glsl */ `
if (vChFx3.y > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * floor(mod(uChTime * 60.0, 16.0)), vec2(0.06711056, 0.00583715)))) < vChFx3.y) discard;
vec4 chT = texture2D( map, vMapUv );
chPaint = 0.0; chComb = 0.0; chLit = vChTan.w;
chHair = vChCard.x > 0.5 && abs(vChFx3.x - 3.0) < 0.5 ? 1.0 : 0.0;
chLock = texture2D( uChHair, vMapUv, 0.5 ); // (a little smaller than it need be: thin strands stay in one piece)
if (chHair > 0.5) {
  if (vMapUv.y > 1.0 - vChCard.z * (0.75 + 0.5 * vChCard.y)) discard;
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uChTaa, vec2(0.06711056, 0.00583715))));
  if (chLock.a < (uChTaa > 0.5 ? 0.46 + 0.08 * n : 0.5)) discard; // (the temporal filter keeps little history on people: a wide dither would stay as dots)
  chT = vec4(vec3(0.5), 1.0);
}
#ifdef CH_ALPHA
else if (chT.a < 0.42) discard;
#endif
vec4 chN = texture2D( normalMap, vNormalMapUv );
vec3 chM = texture2D( uChMask, vMapUv ).rgb;
if (chHair > 0.5) { chN = vec4(0.5, 0.5, 0.55, 1.0); chM = vec3(1.0, 0.0, 0.12); }
float chTake = 0.0;
#ifdef CH_FACE
{ // the front of the head has a map of its own, five texels a millimetre
  vec2 q = vMapUv * uFaceFit.xz + uFaceFit.yw, gx = dFdx(vMapUv) * uFaceFit.xz * vec2(1.0, 0.5), gy = dFdy(vMapUv) * uFaceFit.xz * vec2(1.0, 0.5);
  if (uFaceOn > 0.0 && chHair < 0.5 && abs(vChFx3.x - 3.0) < 0.5 && q.x > 0.0 && q.x < 1.0 && q.y > 0.004 && q.y < 0.996) {
    vec4 lo = textureGrad( uFaceMap, vec2(q.x, q.y * 0.5 + 0.5), gx, gy ), hi = textureGrad( uFaceMap, vec2(q.x, q.y * 0.5), gx, gy );
    chTake = lo.a * uFaceOn;
    chT.rgb = mix(chT.rgb, hi.rgb * (hi.rgb * (hi.rgb * 0.305306011 + 0.682171111) + 0.012522878), chTake);
    chM.rg = mix(chM.rg, vec2(hi.a, 1.0 - hi.a), chTake);
    chN.xyz = mix(chN.xyz, lo.xyz, chTake);
    // folds come with the expression and stay with age
    vec4 ln = texelFetch(uPose, ivec2(CH_BONES * 3 + CH_PARAMS + 2, int(vChCard.w + 0.5)), 0);
    ln = vec4(min(vec3(1.0), ln.rgb * (0.75 + 0.5 * ln.a) + ln.a * vec3(0.45, 0.35, 0.60)), ln.a * 0.8) * chTake * (1.0 - hi.a);
    if (dot(ln, vec4(1.0)) > 0.01) {
      vec2 fx = gx * vec2(1.0, 2.0), fy = gy * vec2(1.0, 2.0);
      float f0 = dot(textureGrad( uFaceLines, q, fx, fy ), ln), f1 = dot(textureGrad( uFaceLines, q + vec2(0.0024, 0.0), fx, fy ), ln), f2 = dot(textureGrad( uFaceLines, q + vec2(0.0, 0.0024), fx, fy ), ln);
      chN.xy += vec2(f1 - f0, f0 - f2) * 0.85;
      chT.rgb *= 1.0 - vec3(0.24, 0.29, 0.30) * min(f0, 1.0);
    }
  }
}
#endif
chRough = chN.b;
chSkinM = chM.g;
chWetBlood = 0.0;
chEmit = vec3(0.0);
chBump = vec3(0.0);
// what is neither cloth nor skin keeps its own colour (prints, buttons, badges); the small error of the packed mask must
// not leak grey into black cloth or hair
float chRest = smoothstep(0.10, 0.55, 1.0 - chM.r - chM.g);
if (abs(vChFx3.x - 3.0) < 0.5) chRest = 0.0;
chM.rg *= (1.0 - chRest) / max(0.02, chM.r + chM.g);
vec2 so = vChFx.x * vec2(0.373, 0.711);
vec4 n1 = texture2D( uChNoise, vMapUv * 1.7 + so );
vec4 n2 = texture2D( uChNoise, vMapUv * 6.3 + so.yx );
if (chHair < 0.5 && abs(vChFx3.x - 3.0) < 0.5) { // the scalp: hair thins out hair by hair towards the neck, the temples and the forehead
  float up = (vChTan.w * 255.0 - 128.0) * 0.0005;
  // combed as the locks are (Barber.flow in hair.ts): away from the parting, round a whorl or a knot, down at the nape; "across" counts the strands
  vec3 pd = normalize(vChRest.xyz - uChSkull);
  int cut = clamp(int(vChCard.y + 0.5), 0, 1);
  vec4 pa = uChPartA[cut], pb = uChPartB[cut];
  vec3 pn = cross(pa.xyz, pb.xyz);
  float ph = atan(dot(pd, pb.xyz), dot(pd, pa.xyz)), pt = clamp(ph, 0.0, pb.w);
  vec3 pp = pa.xyz * cos(pt) + pb.xyz * sin(pt), ax = cross(pn, pp);
  float off = acos(clamp(dot(pd, pp), -1.0, 1.0)) * 0.095, sd = dot(pd, pn), nape = smoothstep(0.05, -0.30, pd.y) * step(0.0, pa.w);
  vec2 sq = vec2(pt * 0.095 + atan(dot(pd, ax), abs(sd)) * 0.055 + (sd > 0.0 ? 3.71 : 0.0), off), sn = vec2(atan(pd.x, pd.z) * 0.090, pd.y * 0.095);
  float st2 = mix(texture2D( uChNoise, sq * vec2(3.1, 0.45) ).a, texture2D( uChNoise, sn * vec2(3.1, 0.45) ).a, nape), streak = clamp((mix(texture2D( uChNoise, sq * vec2(9.0, 0.30) ).a, texture2D( uChNoise, sn * vec2(9.0, 0.30) ).a, nape) * 0.6 + st2 * 0.4 - 0.5) * 1.9 + 0.5, 0.0, 1.0);
  float front = smoothstep(0.15, 0.55, pd.z), mm = up + (n1.g - 0.5) * 0.006 * (1.0 - 0.5 * front);
  float thick = smoothstep(-0.002, mix(0.020, 0.0095, pa.w < 0.0 ? 1.0 : front), mm + (streak - 0.5) * mix(0.013, 0.003, nape));
  thick = mix(thick, smoothstep(0.25, 0.75, thick + (streak - 0.5) * 0.6), mix(0.6, 0.25, nape)) * mix(mix(0.80, 0.94, front), 1.0, smoothstep(0.008, 0.034, up)); // clipped hair: skin shows between
  if (pa.w > 0.0) thick *= 1.0 - (1.0 - smoothstep(pa.w * 0.5, pa.w * 2.3, off + (st2 - 0.5) * pa.w * 1.1)) * (0.45 + 0.55 * smoothstep(0.35, 0.65, texture2D( uChNoise, vec2(ph * 2.3, 0.37) ).g)); // the line of skin; here and there hairs lie across it
  chM.rg = mix(chM.rg, vec2(thick, 1.0 - thick), vChTan.x);
  chRough = mix(chRough, 0.85, chM.r * step(0.01, vChTan.x)); // the locks shine, not the head under them
  chT.rgb = mix(chT.rgb, mix(vec3(0.47 + 0.06 * n2.a) * (pa.w > 0.0 ? 0.50 + 0.50 * smoothstep(0.0, 0.008, off) : 1.0), min(chT.rgb, vec3(0.6)) * mix(1.0, 0.55, smoothstep(0.010, 0.050, up)) * (0.35 + 1.3 * streak), thick), vChTan.x);
  chT.rgb *= 1.0 - vec3(0.34, 0.40, 0.42) * (pa.w < 0.0 ? 0.4 : 1.0) * front * smoothstep(-0.017, 0.0, up) * (1.0 - thick * vChTan.x); // the hair throws a soft shadow on the skin in front of it
  chPaint = smoothstep(0.55, 0.95, thick * vChTan.x); chComb = pa.w < 0.0 ? -off : off; chLock = vec4(0.25 + 0.5 * streak, 0.5, 0.7, 1.0); chLit = 0.42;
}
vec3 chDye = vChTint;
#ifdef CH_FACE
if (chTake > 0.0) chDye = vChTint * mix(vec3(1.0), vec3(1.12, 1.0, 0.86), smoothstep(0.02, 0.10, dot(vChTint, vec3(0.333)))); // grey hair: the face's map says which hairs are white
#endif
vec3 chC = chT.rgb * (2.0 * (chM.r * chDye + chM.g * vChSkin) + chRest);
chH = 0.0;
if (vChFx3.x < 2.5 || abs(vChFx3.x - 6.0) < 0.5) { // ---- clothes
  float cloth = vChFx3.x < 1.5 ? chM.r : 0.0;
  // folds across the limb where the joint is bent: rings round elbow and knee, soft rolls at the waist and the armpit
  // (sleeves are measured along x, the rest along y; the folds fade where one takes over from the other)
  float arm = step(0.17, abs(vChRest.x)) * step(1.0, vChRest.y);
  float along = mix(vChRest.y, abs(vChRest.x), arm), round_ = mix(vChRest.x + vChRest.z, vChRest.y + vChRest.z, arm);
  vec2 fp = vec2(round_ * 1.1, along * 2.6) + so;
  vec4 fa = texture2D( uChNoise, fp );
  float ph = along * 165.0 + fa.r * 16.0, fold = 0.5 + 0.5 * sin(ph);
  float bent = smoothstep(0.015, 0.22, vChTan.w) * cloth * (vChRest.y > 1.0 ? smoothstep(0.0, 0.03, abs(abs(vChRest.x) - 0.17)) : 1.0);
  float fk = bent * smoothstep(0.25, 0.7, fa.a * 0.35 + fa.r * 0.75);
  chH += fold * fold * 0.42 * fk;
  chC *= 1.0 - 0.34 * fk * (1.0 - fold) * (1.0 - fold);
  // uneven dye and wear, threads of slightly different colour along both ways of the cloth
  // (only where the atlas is not pulled out of shape: a unit of it covers some 2 m of cloth)
  vec3 rx = dFdx(vChRest.xyz), ry = dFdy(vChRest.xyz);
  vec2 ux = dFdx(vMapUv), uy = dFdy(vMapUv);
  float dt = ux.x * uy.y - uy.x * ux.y;
  dt = abs(dt) < 1e-12 ? 1e-12 : dt;
  float even = smoothstep(3.0, 2.45, max(length(rx * uy.y - ry * ux.y), length(ry * ux.x - rx * uy.x)) / abs(dt));
  float slub = texture2D( uChNoise, vMapUv * vec2(3.0, 46.0) + so ).a + texture2D( uChNoise, vMapUv * vec2(46.0, 3.0) + so.yx ).a - 1.0;
  slub *= even;
  chC *= 1.0 + cloth * ((n1.r - 0.5) * 0.16 + (n2.r - 0.5) * 0.09 + slub * 0.20);
  chRough = mix(chRough, clamp(chRough + slub * 0.12, 0.0, 1.0), cloth);
  // the weave itself, from close by only: it goes before it could shimmer
  vec2 th = vMapUv * 820.0, fw = fwidth(th);
  float nearby = cloth * even * (1.0 - smoothstep(0.22, 0.42, max(fw.x, fw.y)));
  if (nearby > 0.0) {
    float wv = vChFx3.x > 0.5 ? 0.5 + 0.5 * sin((th.x + th.y) * 3.1416) : 0.5 + 0.5 * sin(th.x * 6.2832) * sin(th.y * 6.2832);
    chC *= 1.0 + nearby * (wv - 0.5) * 0.11 * (0.5 + n2.a);
    chH += nearby * wv * 0.016;
  }
  // checks and stripes woven into shirts (a unit of the atlas is some 2 m)
  vec2 pc = vMapUv * 27.0, pw = max(fwidth(pc), vec2(1e-4));
  float pat = vChFx3.x < 0.5 ? vChTan.y : 0.0;
  if (pat > 0.5) {
    vec2 k = pat < 1.5 ? pc : pat < 2.5 ? pc * 2.7 : pc * 2.2, kw = pat < 1.5 ? pw : pat < 2.5 ? pw * 2.7 : pw * 2.2;
    vec2 tri = abs(fract(k) - 0.5), fade = smoothstep(vec2(0.7), vec2(0.25), kw);
    vec2 wide = mix(vec2(0.5), smoothstep(0.25 - kw, 0.25 + kw, tri), fade), thin = mix(vec2(0.08), smoothstep(0.045 + kw, 0.045 - kw * 0.3, tri), fade);
    vec3 other = mix(vec3(dot(vChTint, vec3(0.33))), vec3(0.42, 0.41, 0.38), 0.65) / max(vChTint, vec3(0.03)); // the second yarn: whitish
    vec3 cl = pat < 1.5 ? mix(vec3(1.0), vec3(0.42), (wide.x + wide.y) * 0.5) * (1.0 + 0.9 * max(thin.x, thin.y)) // plaid
      : pat < 2.5 ? mix(vec3(0.95), min(other, vec3(4.0)), (wide.x + wide.y) * 0.35) // small checks
      : pat < 3.5 ? mix(vec3(1.0), min(other, vec3(4.0)), thin.x * 0.75) // pin stripes
      : mix(vec3(1.0), vec3(0.40), smoothstep(0.30 - pw.y, 0.30 + pw.y, abs(fract(pc.y * 0.85) - 0.5))); // broad stripes
    chC *= mix(vec3(1.0), cl, cloth);
  }
  // what lies close keeps the light off: hood, collar, belt, straps, the arm at the side
  chC *= mix(vec3(1.0), vec3(0.34, 0.32, 0.31), smoothstep(0.05, 0.80, vChTan.x));
}
// ---- skin from close by: pores and fine lines break up the shine
float chPore = texture2D( uChNoise, vMapUv * 31.0 ).a - 0.5;
float chLive = chHair < 0.5 && (abs(vChFx3.x - 3.0) < 0.5 || vChFx3.x < 2.5 || abs(vChFx3.x - 6.0) < 0.5) ? smoothstep(0.5, 0.95, chM.g) * (1.0 - 0.8 * chTake) : 0.0;
chC *= 1.0 + chLive * chPore * 0.16;
chRough = clamp(chRough + chLive * (chPore * 0.22 + (n2.a - 0.5) * 0.10), 0.05, 1.0);
chH += chLive * chPore * 0.020;
chIris = 0.0;
chSky = 1.0;
if (abs(vChFx3.x - 5.0) < 0.5) { // ---- the eye, drawn on the eyeball where it points to (millimetres; the texture has six texels for an iris)
  int row = int(vChCard.w + 0.5);
  float sd = vChRest.x < 0.0 ? -1.0 : 1.0;
  vec3 b = (vChRest.xyz - vec3(sd * uChBall.x, uChBall.yz)) * 1000.0;
  vec2 g = vec2(0.0);
  vec4 lw = vec4(0.0), st = vec4(0.0);
  #ifdef CH_FACE
  vec4 gz = texelFetch(uPose, ivec2(CH_BONES * 3 + CH_PARAMS, row), 0);
  st = texelFetch(uPose, ivec2(CH_BONES * 3 + CH_PARAMS + 1, row), 0);
  lw = texelFetch(uPose, ivec2(CH_BONES * 3 + CH_PARAMS + CH_HEAD, row), 0); // the first four shapes: lids left, right, wide, narrowed
  if (st.x > 0.0) g = (sd > 0.0 ? gz.xy : gz.zw) * st.x * 0.012 / uChBall.w; // (the eyeballs of these heads are larger than real ones: the iris moves as far as a real one's)
  #endif
  vec3 dir = vec3(sin(g.x) * cos(g.y), sin(g.y), cos(g.x) * cos(g.y)), eu = normalize(vec3(dir.z, 0.0, -dir.x)), ev = cross(dir, eu);
  vec2 e0 = vec2(b.x * sd, b.y), e = vec2(dot(b, eu), dot(b, ev)); // e0: outwards from the middle of the lids, e: from the middle of the iris
  vec4 h0 = texelFetch(uPose, ivec2(${B.Head * 3}, row), 0), h1 = texelFetch(uPose, ivec2(${B.Head * 3 + 1}, row), 0), h2 = texelFetch(uPose, ivec2(${B.Head * 3 + 2}, row), 0);
  mat3 toHead = mat3(h0.xyz, h1.xyz, h2.xyz);
  vec3 V = normalize(toHead * (normalize(vViewPosition) * mat3(viewMatrix)));
  float d = max(length(e), 0.01), aa = max(fwidth(d), 0.30);
  chIris = 1.0 - smoothstep(5.95 - aa, 6.05 + aa, d);
  // the iris lies behind the cornea: seen from the side it shifts under it
  vec2 ei = e - vec2(dot(V, eu), dot(V, ev)) / max(dot(V, dir), 0.35) * 1.9 * smoothstep(6.0, 4.0, d);
  float di = max(length(ei), 0.01), pup = mix(1.75, 2.6, uChNight);
  float fib = texture2D( uChNoise, ei / di * 0.42 + di * 0.012 + so ).a, fib2 = texture2D( uChNoise, ei / di * 0.19 + di * 0.03 + so.yx ).r;
  float light = 0.55 + 0.9 * fract(vChFx.x * 7.31); // nobody's brown is another's
  vec3 ir = mix(vec3(0.020, 0.0085, 0.0038), vec3(0.060, 0.0245, 0.0090) * light, smoothstep(5.6, 2.4, di + (fib2 - 0.5) * 1.6) * (0.35 + 1.0 * fib));
  ir *= mix(1.0, 0.22, smoothstep(4.6, 6.0, di)) * (0.62 + 0.75 * smoothstep(2.5, -4.5, ei.y)); // dark ring; light falls in from above and lights the lower half
  ir = mix(vec3(0.0018), ir, smoothstep(pup - aa * 0.7, pup + aa * 0.7 + 0.15, di));
  // the white is ivory, warmer and veined towards the corners
  float side = abs(e0.x - 1.5), vein = smoothstep(0.50, 0.95, texture2D( uChNoise, vec2(b.x * 0.010 + (n2.r - 0.5) * 0.03, b.y * 0.022) + so ).g);
  vec3 white = mix(vec3(0.435, 0.385, 0.335), vec3(0.36, 0.235, 0.175), smoothstep(6.5, 12.5, side)) * (0.94 + 0.12 * n2.a);
  white *= mix(vec3(1.0), vec3(0.95, 0.58, 0.50), vein * smoothstep(6.0, 12.0, d) * (0.45 + 0.55 * st.y));
  white = mix(white, vec3(0.30, 0.105, 0.075), smoothstep(-8.3, -10.2, e0.x)); // the pink corner by the nose
  white *= mix(0.72, 1.0, smoothstep(6.0, 7.1, d)); // soft edge of the iris
  // lids and lashes keep the light off: a deep shade under the upper one that goes with it
  float shut = sd > 0.0 ? lw.x : lw.y, top = 2.9 + lw.z * 1.6 - max(shut, 0.0) * 8.2 - 0.030 * (e0.x - 1.5) * (e0.x - 1.5), low = -5.4 + 0.028 * (e0.x - 1.5) * (e0.x - 1.5);
  float ao = mix(0.20, 1.0, smoothstep(-0.4, 4.4, top - e0.y)) * mix(0.55, 1.0, smoothstep(-0.2, 2.2, e0.y - low));
  chC = mix(white, ir, chIris) * ao;
  chRough = mix(0.24, 0.055, smoothstep(6.6, 5.6, d));
  chSky = 0.20 + 0.55 * ao;
  // the cornea is a smaller dome on the ball: that is where the light of the window sits
  vec3 nb = normalize(b), nc = vec3(e / 8.4, 0.0); nc.z = sqrt(max(0.05, 1.0 - dot(nc.xy, nc.xy)));
  vec3 nr = normalize(mix(nb, eu * nc.x + ev * nc.y + dir * nc.z, smoothstep(6.9, 5.4, d)) + vec3(0.0, 0.0, 0.0));
  chEyeN = normalize(mat3(viewMatrix) * (nr * toHead));
}
#ifdef CH_FACE
bool chInMouth = vChPart > 0.5;
if (chTake > 0.0 && texelFetch(uPose, ivec2(CH_BONES * 3 + CH_PARAMS + 3, int(vChCard.w + 0.5)), 0).x > 0.5) { // ---- a bindi between the brows
  float r = length((vChRest.xy - vec2(0.0, uChBall.y + 0.0185)) * vec2(1000.0, 940.0)), px = max(fwidth(r), 0.05), dot_ = smoothstep(3.1 + px, 3.1 - px, r);
  chC = mix(chC, vec3(0.120, 0.003, 0.008), dot_); chRough = mix(chRough, 0.60, dot_); chSkinM *= 1.0 - dot_;
}
if (vChFx3.x > 11.5) { // ---- the frame of a pair of glasses
  chC = vec3(0.014, 0.011, 0.010); chRough = 0.24; chSkinM = 0.0; chInMouth = true;
} else if (chInMouth) { // ---- teeth, tongue and cheeks (millimetres behind the front teeth; the texture has twenty texels for a row of teeth)
  vec3 q = (vChRest.xyz - vec3(0.0, 0.0, uChMouth.z)) * 1000.0;
  float wide = uChMouth.w * 1000.0 / 25.0, back = max(0.0, -q.z), deep = smoothstep(2.0, 26.0 * wide, back + abs(q.x) * 0.35);
  if (vChPart < 2.5) {
    float upper = vChPart < 1.5 ? 1.0 : 0.0, edge = (upper > 0.5 ? vChRest.y - uChMouth.x : uChMouth.y - vChRest.y) * 1000.0 / wide; // from the biting edge to the gum
    // along the arch: a half circle in front, straight behind it
    float r = 21.0 * wide, zc = q.z + r, s = (zc > 0.0 ? atan(abs(q.x), zc) * r : 1.5708 * r - zc) / wide;
    float w1 = upper > 0.5 ? 8.4 : 5.4, w2 = upper > 0.5 ? 6.6 : 5.9, a = s < w1 ? s / w1 : s < w1 + w2 ? (s - w1) / w2 : fract((s - w1 - w2) / 7.3), w = s < w1 ? w1 : s < w1 + w2 ? w2 : 7.3;
    float n = s < w1 ? 0.0 : s < w1 + w2 ? 1.0 : 2.0 + floor((s - w1 - w2) / 7.3), gap = min(a, 1.0 - a) * w; // millimetres to the next tooth
    float px = max(fwidth(s), 0.05), tall = (upper > 0.5 ? (n == 1.0 ? 8.6 : n == 2.0 ? 9.8 : 9.4) : 8.0) - 1.5 * pow(abs(a - 0.5) * 2.0, 2.5), gum = smoothstep(tall - 0.35, tall + 0.35, edge);
    vec3 tooth = vec3(0.50, 0.435, 0.335) * (1.0 - 0.10 * smoothstep(1.5, 3.5, n)) * mix(vec3(0.86, 0.90, 0.95), vec3(1.0), smoothstep(0.0, 1.8, edge)) * mix(vec3(1.0), vec3(0.96, 0.86, 0.70), smoothstep(5.0, 9.0, edge));
    tooth *= mix(1.0, mix(0.42, 1.0, smoothstep(0.0, 0.75 + px, gap + px * 0.3)), 1.0 / (1.0 + px)); // the dark line between two of them, and their rounding
    chC = mix(tooth, vec3(0.30, 0.105, 0.085), gum) * mix(1.0, 0.72, n * 0.25 * (1.0 - gum));
    chRough = mix(0.22, 0.32, gum);
  } else if (vChPart < 3.5) { chC = vec3(0.34, 0.125, 0.105) * (0.8 + 0.4 * n2.a); chRough = 0.42; }
  else { chC = mix(vec3(0.30, 0.090, 0.075), vec3(0.085, 0.016, 0.014), smoothstep(-6.0, 6.0, back)); chRough = 0.38; }
  float ao = mix(1.0, 0.025, sqrt(deep)) * (vChPart > 2.5 ? 0.55 : 0.80);
  chC *= ao; chSky = 0.22 * ao * ao; chSkinM = 0.0; chLive = 0.0; chH = 0.0;
}
#else
const bool chInMouth = false;
#endif
if (chHair > 0.5 || chPaint > 0.0) { // black hair is dark brown where the light gets into it
  float lit = chLit * (0.55 + 0.45 * chLock.b), rnd = chHair > 0.5 ? vChCard.y : 0.5;
  float rs = mix(chLock.r, 0.5, smoothstep(0.35, 1.3, fwidth(vMapUv.x) * 1248.0 / 6.0)); // from further away one tone, no flicker of single strands
  float gr = smoothstep(0.02, 0.10, dot(vChTint, vec3(0.333))); // grey: dark strands and white ones side by side, a little warm
  vec3 ht = vChTint * mix(vec3(1.0), vec3(1.12, 1.0, 0.86) * mix(0.16, 1.45, smoothstep(0.28, 0.72, chLock.r + (fract(rnd * 13.7) - 0.5) * 0.45)), gr);
  vec3 hc = (ht * 1.5 + vec3(0.0085, 0.0062, 0.0046)) * (0.35 + 1.3 * rs) * lit * (0.85 + 0.3 * rnd);
  hc += (ht * 1.2 + vec3(0.026, 0.015, 0.0085)) * smoothstep(0.60, 0.95, rs) * lit; // some strands are lighter
  chC = mix(chC, hc, max(chHair, chPaint));
}
#ifdef CH_INFECTED
{
  float inf = vChFx2.x;
  bool eye = abs(vChFx3.x - 5.0) < 0.5;
  #ifndef CH_FACE
  chC = mix(chC, max(chC, vChSkin * 0.66), chM.g * (1.0 - smoothstep(0.05, 0.25, inf))); // before it all: no bruised sockets, no dark lips
  #endif
  // ---- dead skin: the warmth drains to an ashen, waxy grey, lividity pools, veins darken
  float l = dot(chC, vec3(0.2126, 0.7152, 0.0722));
  vec3 dead = mix(vec3(l) * vec3(1.06, 1.04, 0.90), chC, 0.42);
  dead = mix(dead, vec3(0.30, 0.285, 0.235) * (0.35 + l * 3.2), 0.42); // never darker than a body that has lost its blood
  float liv = smoothstep(0.48, 0.80, n1.r), ash = smoothstep(0.50, 0.22, n1.r);
  dead *= mix(vec3(1.0), vec3(0.66, 0.47, 0.55), liv * 0.7);
  dead = mix(dead, dead * vec3(0.94, 1.0, 0.70), ash * 0.6);
  float vein = smoothstep(0.35, 0.95, n2.g) * (0.25 + 0.75 * liv);
  dead = mix(dead, vec3(0.07, 0.045, 0.07), vein * 0.42);
  dead *= 0.84 + 0.32 * n2.a;
  chC = mix(chC, dead, chM.g * inf);
  chRough = mix(chRough, chRough * 0.9, chM.g * inf);
  // ---- dirt: heavier low on the legs, on knees and hems, never uniform
  float low = smoothstep(0.75, 0.0, vChRest.y);
  float g = vChFx.y;
  float dirt = smoothstep(0.95 - g * 0.75, 1.45 - g * 0.55, n1.r * 0.75 + n2.r * 0.45 + low * 0.45) * smoothstep(0.0, 0.12, g);
  chC = mix(chC, chC * vec3(0.40, 0.33, 0.25) + vec3(0.010, 0.0075, 0.0045), dirt * (eye ? 0.0 : 0.85));
  // ---- blood: a baked field (mouth, hands, bites, spatter) opened up by the amount, broken by noise.
  // It soaks: a wide brown stain, dark dried blood inside it, wet only where it is thickest
  vec4 n3 = texture2D( uChNoise, vMapUv * 15.0 + so );
  // where this one was hurt and how it ran: large areas differ from person to person, streaks follow gravity (down the body, along the arms)
  float ar = step(0.17, abs(vChRest.x)) * step(1.0, vChRest.y);
  float area = texture2D( uChNoise, vec2(vChRest.x + vChRest.z * 0.5, vChRest.y) * 0.45 + so * 3.0 ).r;
  float run = texture2D( uChNoise, vec2((mix(vChRest.x, vChRest.y, ar) + vChRest.z * 0.6) * 5.5, mix(vChRest.y, abs(vChRest.x), ar) * 0.55) + so.yx ).r;
  float f = chM.b * (0.62 + 0.80 * area) + (n2.b - 0.35) * 0.20 + (n3.r - 0.5) * 0.20 + (n3.b - 0.3) * 0.10 + (run - 0.5) * 0.42 * smoothstep(0.05, 0.35, chM.b);
  float th = 1.04 - vChFx.z, nb = eye || vChFx.z <= 0.0 ? 0.0 : 1.0;
  float stain = smoothstep(th - 0.16, th + 0.10, f) * nb;
  float bl = smoothstep(th - 0.01, th + 0.16, f) * nb;
  float thick = smoothstep(th + 0.16, th + 0.50, f + (n3.g - 0.4) * 0.12) * nb;
  chC *= mix(vec3(1.0), vec3(0.62, 0.36, 0.28), stain * 0.8);
  vec3 bc = mix(vec3(0.036, 0.0095, 0.0062), vec3(0.066, 0.0052, 0.0044), thick * (0.3 + 0.7 * n3.r));
  chC = mix(chC, bc, bl * (0.62 + 0.33 * thick));
  chRough = mix(chRough, mix(0.78, 0.24, thick), bl);
  chWetBlood = thick;
  // ---- open wounds where the field peaks: bruised skin or a frayed tear round it, a raw rim, and a hole that goes in
  float wd = chM.b * 1.25 + (n2.r - 0.5) * 0.45 + (n3.r - 0.5) * 0.35 + (area - 0.5) * 0.8 - (1.66 - vChFx.w * 0.70) - (1.0 - nb) * 9.0 - 0.7 * smoothstep(0.62, 0.70, abs(vChRest.x)); // (hands are smeared, not flayed)
  float w = smoothstep(0.0, 0.05, wd), deep = smoothstep(0.05, 0.36, wd), rim = smoothstep(-0.08, 0.0, wd) * smoothstep(0.12, 0.02, wd);
  chC *= mix(vec3(1.0), mix(vec3(0.42), vec3(0.50, 0.30, 0.38), chM.g), smoothstep(-0.40, -0.02, wd) * (1.0 - w) * 0.75);
  vec3 flesh = mix(vec3(0.105, 0.012, 0.009), vec3(0.013, 0.0015, 0.0018), deep) * (0.55 + 0.9 * n3.r) + vec3(0.075, 0.036, 0.022) * smoothstep(0.55, 0.95, n3.g) * (1.0 - deep) * 0.6;
  chC = mix(chC, flesh, w);
  chRough = mix(chRough, mix(0.30, 0.50, deep), w);
  float h = chH + rim * 0.28 - deep * 1.25 + (n3.r - 0.5) * w * 0.35 + bl * n3.r * 0.10 - vein * chM.g * inf * 0.08;
  chBump = vec3(dFdx(h), dFdy(h), 0.0);
  // ---- clouded eyes that throw light back
  if (eye) {
    chC = mix(chC, mix(vec3(0.42, 0.40, 0.32), vec3(0.20, 0.20, 0.17), chIris * 0.8), inf);
    chRough = mix(chRough, 0.12, inf);
    chEmit += uChGlow * inf * vChFx2.y * (0.10 + 0.90 * uChNight) * (0.55 + 0.45 * chIris);
  }
  // ---- a shot-off head leaves a raw stump
  float st = smoothstep(0.25, 0.7, vChRest.w);
  chC = mix(chC, mix(vec3(0.20, 0.01, 0.01), vec3(0.45, 0.10, 0.07), n2.r * n2.g), st);
  chRough = mix(chRough, 0.22, st);
  #ifdef CH_GLOW
  float gl = abs(vChFx3.x - 3.0) < 0.5 && chSkinM < 0.4 ? 0.0 : clamp((1.0 - chT.a) * 2.0, 0.0, 1.0);
  float beat = 0.75 + 0.25 * sin(uChTime * 3.1 + vChFx.x * 6.0 + vChRest.y * 5.0);
  chC = mix(chC, uChGlow * 0.35 + vec3(0.05), gl * 0.7);
  chEmit += uChGlow * gl * gl * beat * (0.35 + 1.4 * vChFx3.z + 0.5 * uChNight);
  chRough = mix(chRough, 0.18, gl);
  #endif
  // ---- the corpse crumbles away
  if (vChFx2.z > 0.0) {
    float e = n1.r * 0.65 + n2.r * 0.35 - vChFx2.z * 1.15 + 0.08;
    if (e < 0.0) discard;
    chC *= smoothstep(0.0, 0.07, e);
  }
}
#endif
chC += vChFx3.w * vec3(0.35, 0.02, 0.01); // struck this instant
diffuseColor.rgb = chC;
`;

const FNORMAL = /* glsl */ `
vec3 mapN = vec3(chN.xy * 2.0 - 1.0, 0.0);
vec2 chAlong = vec2(dFdx(chComb), dFdy(chComb));
vec3 chDx = dFdx(vViewPosition), chDy = dFdy(vViewPosition);
mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy)));
mapN.xy *= normalScale * (vChFx3.x < 1.5 ? 1.0 + 0.35 * chM.r : 1.0); // cloth: deeper folds
mapN.xy *= min(1.0, 0.98 / max(length(mapN.xy), 1e-3));
mapN = normalize(vec3(mapN.xy, sqrt(max(0.02, 1.0 - dot(mapN.xy, mapN.xy)))));
if (chHair > 0.5) {
  chStrand = normalize(vChTan.xyz);
  vec3 side = normalize(cross(chStrand, nonPerturbedNormal));
  // the locks are seen from both sides: always lit as the outside of the head of hair
  normal = normalize(vNormal);
  side = normalize(cross(chStrand, normal));
  normal = normalize(normal + side * ((chLock.g * 2.0 - 1.0) * 0.6 + (vChCard.y - 0.5) * 0.12));
  chStrand = normalize(chStrand + normal * ((chLock.r - 0.5) * 0.34 + (vChCard.y - 0.5) * 0.07)); // every strand catches the light a little higher or lower
  vec3 v = normalize(vViewPosition), across = normalize(v - chStrand * dot(v, chStrand));
  chFlat = normalize(mix(normal, across, 0.6));
} else {
  normal = abs(vChFx3.x - 5.0) < 0.5 ? chEyeN : chInMouth ? normal : normalize( tbn * mapN );
  chFlat = normal;
  if (chPaint > 0.0) { // the way the painted strands run, from how the distance along them grows on the screen
    normal = normalize(mix(normal, normalize(vNormal), 0.7));
    vec3 r1 = cross(chDy, normal), r2 = cross(normal, chDx);
    chStrand = normalize((chAlong.x * r1 + chAlong.y * r2) * -sign(dot(chDx, r1)) + vec3(1e-9)) * -1.0;
    chStrand = normalize(chStrand + normal * (chLock.r - 0.5) * 0.34);
  }
}
#ifdef CH_INFECTED
{ // relief of wounds, blood and veins from the painted height
  vec3 dpx = dFdx(vViewPosition), dpy = dFdy(vViewPosition);
  vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
  float det = dot(dpx, r1);
  vec3 gr = sign(det) * (chBump.x * r1 + chBump.y * r2);
  normal = normalize(abs(det) * normal + gr * 0.010);
}
#endif
`;

/** Rim light from the surroundings (outlines dark clothes against dark ground) and a little light through the skin. */
const FRIM = /* glsl */ `
{
  float nv = saturate(dot(normal, normalize(vViewPosition)));
  float rim = pow(1.0 - nv, 3.0);
  vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
  float sky = 0.45 + 0.55 * dot(normal, up);
  vec3 amb = irradiance * RECIPROCAL_PI;
  if (!chInMouth) reflectedLight.indirectDiffuse += amb * rim * (0.35 + 0.65 * sky) * ((chHair > 0.5 ? 0.05 * chLock.r * vChTan.w : abs(vChFx3.x - 3.0) < 0.5 ? 0.012 : 0.05) + diffuseColor.rgb * 1.4);
  reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.10, 0.97, 0.92), chSkinM);
  #ifdef CH_FACE
  if (abs(vChFx3.x - 5.0) < 0.5 && !chInMouth) { // the brightest part of the sky (or of the room) in the wet of the eye: what makes it alive
    vec3 r = reflect(-normalize(vViewPosition), normal), d = normalize(up * 0.62 + vec3(-0.34, 0.0, 0.85));
    reflectedLight.indirectSpecular += amb * 1.5 * smoothstep(0.962, 0.985, dot(r, d)) * smoothstep(0.30, 0.75, chSky);
  }
  #endif
  #ifdef CH_INFECTED
  totalEmissiveRadiance += vec3(1.0, 0.3, 0.1) * (0.55 * uChHighlight * smoothstep(0.2, 0.3, vChFx2.x) * (0.05 + pow(1.0 - nv, 1.6))); // "easier to see" option
  #endif
}
`;

/**
 * Light on hair: two highlights across the strands (the outer one white and towards the tips, the inner one brown and towards the
 * roots) after Kajiya and Kay, light that wraps round the locks, and some that comes through from behind.
 */
const HAIR = /* glsl */ `
float chLobe(vec3 t, vec3 h, float e) { float d = dot(t, h); return smoothstep(-1.0, 0.0, d) * pow(max(1.0 - d * d, 0.0), e * 0.5); }
vec3 chHairSpec(vec3 n, vec3 v, vec3 l) {
  vec3 h = normalize(l + v), a = normalize(chStrand - n * 0.10), b = normalize(chStrand + n * 0.14);
  float vis = clamp(dot(n, l) * 1.3 + 0.35, 0.0, 1.0) * chLit;
  if (vChCard.x > 254.5) return vec3(0.0); // lashes
  return vis * (vec3(0.055) * chLobe(a, h, 90.0) * (0.15 + 3.2 * chLock.r * chLock.r) + vec3(0.085, 0.052, 0.034) * chLobe(b, h, 22.0) + vec3(0.050, 0.026, 0.014) * pow(clamp(dot(-v, l), 0.0, 1.0), 6.0));
}
float chLampSpec(vec3 n, vec3 v, vec3 l, float r) { float h = max(chHair, chPaint); return h > 0.0 ? mix(h > 0.99 ? 0.0 : wlSpec(n, v, l, r), dot(chHairSpec(n, v, l), vec3(0.333)) * 4.5, h) : wlSpec(n, v, l, r); }
void chDirect(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  if (chHair < 0.5) {
    RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    if (chSkinM > 0.05 && abs(vChFx3.x - 5.0) > 0.5) { // light that went into the skin comes out a little further on, red furthest: the edge of the shade is soft and warm
      float c = dot(geometryNormal, directLight.direction);
      reflectedLight.directDiffuse += directLight.color * vec3(0.115, 0.030, 0.014) * smoothstep(-0.38, 0.08, c) * smoothstep(0.65, 0.10, c) * RECIPROCAL_PI * mix(material.diffuseContribution, vec3(0.30), 0.25) * chSkinM;
    }
    if (chPaint > 0.0) reflectedLight.directSpecular += directLight.color * chHairSpec(geometryNormal, geometryViewDir, directLight.direction) * chPaint;
    return;
  }
  float nl = dot(geometryNormal, directLight.direction);
  reflectedLight.directDiffuse += directLight.color * (clamp(nl * 0.75 + 0.25, 0.0, 1.0) * RECIPROCAL_PI) * material.diffuseContribution;
  reflectedLight.directSpecular += directLight.color * chHairSpec(geometryNormal, geometryViewDir, directLight.direction);
}
#undef RE_Direct
#define RE_Direct chDirect
`;

function skinVertex(shader: THREE.WebGLProgramParametersWithUniforms, shadow: boolean): void {
  let vs = shader.vertexShader;
  vs = vs.replace('#include <common>', `#include <common>\n${VPARS(shadow)}${shadow ? '' : VPARS_MAIN}`);
  vs = vs.replace('#include <skinbase_vertex>', 'chSkin();');
  vs = vs.replace('#include <skinnormal_vertex>', '\n#ifdef CH_FACE\nobjectNormal = normalize(objectNormal + chFaceN);\n#endif\nobjectNormal = vec3(dot(chB0.xyz, objectNormal), dot(chB1.xyz, objectNormal), dot(chB2.xyz, objectNormal));');
  vs = vs.replace('#include <skinning_vertex>', `${VHANG}\n#ifdef CH_FACE\ntransformed += chFaceP;\n#endif\ntransformed = vec3(dot(chB0, vec4(transformed, 1.0)), dot(chB1, vec4(transformed, 1.0)), dot(chB2, vec4(transformed, 1.0)));${VSWAY}${shadow ? '' : VMAIN}`);
  const anchor = '#include <clipping_planes_vertex>';
  vs = vs.replace(anchor, `${VHIDE(shadow)}\n${shadow ? VSHADOW : ''}\n${anchor}`);
  shader.vertexShader = vs;
}

/** the movements of a face */
const faceUniforms = (b: Body): Record<string, { value: unknown }> => { if (!b.face) return {}; const k = new Float32Array(SHAPES); k.set(b.face.scale); return { ...b.skinMap?.uniforms, uFaceLines: { value: FaceMap.lines(`${import.meta.env.BASE_URL}models/characters/face_lines.webp?v=1`) }, uChMouth: { value: b.face.mouth }, uFaceTex: { value: b.face.tex }, uFaceK: { value: k } }; };

const GLOW: Record<string, string> = { z_bloater: '#b6e23a', z_spitter: '#9be02c', z_proctor: '#ff4a1c' };

export function characterMaterial(b: Body, pool: PosePool, u: CharacterUniforms): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: b.map, normalMap: b.nrm, roughness: 1, metalness: 0 });
  m.name = b.infected ? 'infected' : 'survivor';
  // hair cards are single planes
  m.side = THREE.DoubleSide;
  if (!b.alpha) m.shadowSide = THREE.BackSide;
  m.defines = { ...m.defines, CH_BONES: pool.bones, CH_PARAMS: PARAMS };
  if (b.face) { m.defines.CH_FACE = SHAPES; m.defines.CH_HEAD = FACE_HEAD; }
  const glows = !!GLOW[b.id];
  m.defines.CH_INFECTED = 1; // everyone: people can be hurt and can turn
  if (glows) m.defines.CH_GLOW = 1;
  if (b.alpha) m.defines.CH_ALPHA = 1;
  const k = comb(b), own = { uPose: { value: pool.tex }, uChMask: { value: b.mask }, uChGlow: { value: new THREE.Color(GLOW[b.id] ?? '#d9c98a') }, uChBall: { value: b.ball }, uChSkull: { value: k.o }, uChPartA: { value: k.a }, uChPartB: { value: k.b }, ...faceUniforms(b) };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own, u);
    skinVertex(shader, false);
    let fs = shader.fragmentShader;
    fs = fs.replace('#include <common>', `#include <common>\n${FPARS}`);
    fs = fs.replace('#include <map_fragment>', FMAP);
    // marks people for the temporal resolve and for the reflections (shaderPatches.ts does it by USE_SKINNING, which is not set here)
    fs = fs.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n#ifdef OPAQUE\n  gl_FragColor.a = 0.0;\n#endif');
    fs = fs.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(chRough, 0.05, 1.0);');
    fs = fs.replace('#include <normal_fragment_maps>', FNORMAL);
    fs = fs.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += chEmit;\n#include <emissivemap_fragment>');
    fs = fs.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nif (chHair > 0.5) { material.specularColorBlended = vec3(0.036, 0.031, 0.027) * (vChCard.x > 254.5 ? 0.05 : vChTan.w) * (0.12 + 3.2 * chLock.r * chLock.r); material.specularF90 = 0.30; } else if (abs(vChFx3.x - 3.0) < 0.5) { float cav = smoothstep(0.08, 0.60, dot(chT.rgb, vec3(0.333))), sk = smoothstep(0.2, 0.9, chSkinM); material.specularColorBlended *= mix(0.22, cav * 0.62, sk); /* skin: 2.5 %; painted hair: dull */ material.specularF90 = mix(0.14, 0.65 * cav, sk); if (chPaint > 0.0) { material.specularColorBlended = mix(material.specularColorBlended, vec3(0.036, 0.031, 0.027) * chLit * (0.12 + 3.2 * chLock.r * chLock.r), chPaint); material.specularF90 = mix(material.specularF90, 0.30, chPaint); } } // no sky in the line of the mouth, the nostrils, the folds of the lids\nif (abs(vChFx3.x - 5.0) < 0.5) { material.specularColorBlended *= mix(0.55, 1.0, chIris); material.specularF90 = 0.20; }\nif (chInMouth) { material.specularColorBlended *= chSky * 3.0; material.specularF90 = 0.12 * chSky; }`);
    fs = fs.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${FRIM}`);
    fs = fs.replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('getIBLRadiance( geometryViewDir, geometryNormal, material.roughness )', 'getIBLRadiance( geometryViewDir, chFlat, material.roughness ) * chSky'));
    shader.fragmentShader = fs;
    injectWorldLighting(shader);
    // (after the world's light functions are in)
    shader.fragmentShader = shader.fragmentShader.replaceAll('wlSpec( n, v, l, material.roughness )', 'chLampSpec( n, v, l, material.roughness )').replace('void main() {', `${HAIR}\nvoid main() {`);
  };
  m.customProgramCacheKey = () => `character|${b.alpha ? 'a' : ''}${glows ? 'g' : ''}${b.face ? 'f' : ''}|${pool.bones}`;
  return m;
}

export function characterDepth(_b: Body, pool: PosePool): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial();
  m.defines = { ...(m.defines ?? {}), CH_BONES: pool.bones };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPose = { value: pool.tex };
    skinVertex(shader, true);
  };
  m.customProgramCacheKey = () => `character-depth|${pool.bones}`;
  return m;
}
