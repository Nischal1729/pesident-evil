/** Physically based atmosphere after Hillaire 2020: transmittance → multiple scattering → sky-view look-up tables. */
export const TRANS_W = 256, TRANS_H = 64, MS_SIZE = 32, VIEW_W = 192, VIEW_H = 108;

/** Atmosphere model shared by all passes. Distances in km, Earth-centred frame, +Y up. */
export const ATMO = /* glsl */ `
#define PI 3.14159265359
const float R_GROUND = 6360.0;
const float R_TOP = 6460.0;
const float GROUND_ALT = 0.9;            // Bengaluru sits ~900 m above sea level
const vec3 RAY_SCAT = vec3(5.802, 13.558, 33.1) * 1e-3;
const float RAY_H = 8.0;
const float MIE_SCAT = 3.996e-3;
const float MIE_ABS = 4.40e-3;
const float MIE_H = 1.2;
const vec3 OZONE_ABS = vec3(0.650, 1.881, 0.085) * 1e-3;
const vec3 GROUND_ALBEDO = vec3(0.3, 0.25, 0.2);
uniform float uHaze;

void medium(float h, out vec3 scatR, out float scatM, out vec3 ext) {
  float dR = exp(-h / RAY_H);
  float dM = exp(-h / MIE_H);
  float dO = max(0.0, 1.0 - abs(h - 25.0) / 15.0);
  scatR = RAY_SCAT * dR;
  scatM = MIE_SCAT * uHaze * dM;
  ext = scatR + vec3(scatM + MIE_ABS * uHaze * dM) + OZONE_ABS * dO;
}

/** Distance to the sphere of radius r along the ray (nearest positive hit), −1 if none. */
float raySphere(vec3 ro, vec3 rd, float r) {
  float b = dot(ro, rd);
  float c = dot(ro, ro) - r * r;
  float d = b * b - c;
  if (d < 0.0) return -1.0;
  d = sqrt(d);
  float t0 = -b - d, t1 = -b + d;
  if (t0 > 0.0) return t0;
  if (t1 > 0.0) return t1;
  return -1.0;
}

const float H_ATM = 1132.2544; // sqrt(R_TOP² − R_GROUND²)
vec2 transmittanceUV(float r, float mu) {
  float rho = sqrt(max(r * r - R_GROUND * R_GROUND, 0.0));
  float disc = r * r * (mu * mu - 1.0) + R_TOP * R_TOP;
  float d = max(0.0, -r * mu + sqrt(max(disc, 0.0)));
  float dMin = R_TOP - r, dMax = rho + H_ATM;
  return vec2((d - dMin) / (dMax - dMin), rho / H_ATM);
}

/** Smooth 0..1 factor: is the sun above the geometric horizon seen from radius r? */
float earthShadow(float r, float mu) {
  float muH = -sqrt(max(0.0, 1.0 - (R_GROUND * R_GROUND) / (r * r)));
  return smoothstep(muH - 0.012, muH + 0.004, mu);
}
`;

export const TRANS_FRAG = /* glsl */ `
${ATMO}
in vec2 vUv; out vec4 o;
void main() {
  float xMu = vUv.x, xR = vUv.y;
  float rho = H_ATM * xR;
  float r = sqrt(rho * rho + R_GROUND * R_GROUND);
  float dMin = R_TOP - r, dMax = rho + H_ATM;
  float d = dMin + xMu * (dMax - dMin);
  float mu = d == 0.0 ? 1.0 : clamp((H_ATM * H_ATM - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0);
  vec3 ro = vec3(0.0, r, 0.0);
  vec3 rd = vec3(sqrt(max(0.0, 1.0 - mu * mu)), mu, 0.0);
  float tMax = max(raySphere(ro, rd, R_TOP), 0.0);
  float dt = tMax / 40.0;
  vec3 od = vec3(0.0);
  for (int i = 0; i < 40; i++) {
    vec3 p = ro + rd * ((float(i) + 0.5) * dt);
    vec3 sR; float sM; vec3 e;
    medium(length(p) - R_GROUND, sR, sM, e);
    od += e * dt;
  }
  o = vec4(exp(-od), 1.0);
}`;

export const SAMPLE_TRANS = /* glsl */ `
uniform sampler2D uTrans;
vec3 transmittance(float r, float mu) { return textureLod(uTrans, transmittanceUV(r, mu), 0.0).rgb; }
`;

/** Multiple-scattering transfer LUT (Hillaire 2020, §5.5): Ψms(height, sun zenith) */
export const MS_FRAG = /* glsl */ `
${ATMO}
${SAMPLE_TRANS}
in vec2 vUv; out vec4 o;
void main() {
  float cosSun = vUv.x * 2.0 - 1.0;
  float h = mix(0.02, R_TOP - R_GROUND - 0.02, vUv.y);
  vec3 ro = vec3(0.0, R_GROUND + h, 0.0);
  vec3 sunDir = vec3(sqrt(max(0.0, 1.0 - cosSun * cosSun)), cosSun, 0.0);
  vec3 Lsum = vec3(0.0), Fsum = vec3(0.0);
  for (int i = 0; i < 8; i++) for (int j = 0; j < 8; j++) {
    float th = 2.0 * PI * (float(i) + 0.5) / 8.0;
    float ph = acos(1.0 - 2.0 * (float(j) + 0.5) / 8.0);
    vec3 rd = vec3(sin(ph) * cos(th), cos(ph), sin(ph) * sin(th));
    float tG = raySphere(ro, rd, R_GROUND);
    float tT = raySphere(ro, rd, R_TOP);
    float tMax = tG > 0.0 ? tG : tT;
    float dt = tMax / 20.0;
    vec3 T = vec3(1.0), L = vec3(0.0), F = vec3(0.0);
    for (int k = 0; k < 20; k++) {
      vec3 p = ro + rd * ((float(k) + 0.5) * dt);
      float r = length(p);
      vec3 sR; float sM; vec3 ext;
      medium(r - R_GROUND, sR, sM, ext);
      vec3 sT = exp(-ext * dt);
      float mu = dot(p / r, sunDir);
      vec3 sun = transmittance(r, mu) * earthShadow(r, mu);
      vec3 scat = sR + vec3(sM);
      vec3 S = sun * scat * (0.25 / PI);
      L += T * (S - S * sT) / ext;
      F += T * (scat - scat * sT) / ext;
      T *= sT;
    }
    if (tG > 0.0) {
      vec3 p = ro + rd * tG;
      float mu = dot(normalize(p), sunDir);
      L += T * transmittance(R_GROUND, mu) * max(mu, 0.0) * GROUND_ALBEDO / PI;
    }
    Lsum += L; Fsum += F;
  }
  vec3 L2 = Lsum / 64.0, fms = Fsum / 64.0;
  o = vec4(L2 / (1.0 - fms), 1.0);
}`;

/** Sky-view LUT: in-scattered radiance for every view direction (azimuth relative to the sun × elevation). */
export const VIEW_FRAG = /* glsl */ `
${ATMO}
${SAMPLE_TRANS}
uniform sampler2D uMS;
uniform float uSunElev;
uniform float uCamAlt;
in vec2 vUv; out vec4 o;
vec3 msAt(float r, float mu) { return textureLod(uMS, vec2(mu * 0.5 + 0.5, (r - R_GROUND) / (R_TOP - R_GROUND)), 0.0).rgb; }
void main() {
  float az = vUv.x * vUv.x * PI;
  float a = abs(vUv.y - 0.5) * 2.0;
  float elev = sign(vUv.y - 0.5) * a * a * PI * 0.5;
  vec3 rd = vec3(cos(elev) * cos(az), sin(elev), cos(elev) * sin(az));
  vec3 sunDir = vec3(cos(uSunElev), sin(uSunElev), 0.0);
  vec3 ro = vec3(0.0, R_GROUND + uCamAlt, 0.0);
  float tG = raySphere(ro, rd, R_GROUND);
  float tT = raySphere(ro, rd, R_TOP);
  float tMax = tG > 0.0 ? tG : tT;
  float c = dot(rd, sunDir);
  float phR = 3.0 / (16.0 * PI) * (1.0 + c * c);
  const float g = 0.8;
  float phM = 3.0 / (8.0 * PI) * ((1.0 - g * g) * (1.0 + c * c)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * c, 1.5));
  vec3 T = vec3(1.0), L = vec3(0.0);
  float tPrev = 0.0;
  const int N = 32;
  for (int i = 0; i < N; i++) {
    float f = (float(i) + 1.0) / float(N);
    float t = tMax * f * f;          // denser samples near the camera
    float dt = t - tPrev;
    float ts = tPrev + dt * 0.5;
    tPrev = t;
    vec3 p = ro + rd * ts;
    float r = length(p);
    vec3 sR; float sM; vec3 ext;
    medium(r - R_GROUND, sR, sM, ext);
    vec3 sT = exp(-ext * dt);
    float mu = dot(p / r, sunDir);
    vec3 sun = transmittance(r, mu) * earthShadow(r, mu);
    vec3 ms = msAt(r, mu);
    vec3 S = sR * (phR * sun + ms) + sM * (phM * sun + ms);
    L += T * (S - S * sT) / ext;
    T *= sT;
  }
  o = vec4(L, 1.0);
}`;

