// The world outside the glass: Lake Como and its mountains, clouds that drift, and birds on the wing.
// The lake is two photographs, one for each side of the hall, set by tools/lake.html. The clouds were painted beforehand by tools/outside.html, so that a headset only has to move them.
import * as THREE from 'three';
import { BARS, BAR, holes } from './sky.js';

const D = Math.PI / 180, f = (v) => v.toFixed(4);
export const LAND = { w: 4096, h: 1536, wide: 90 * D, low: -16 * D, high: 17 * D }, SIDE = { w: 3072, h: 1536, top: 48 * D };
// The bare sky in one direction, before any cloud
export const AIR = `
vec3 heaven(vec3 d, vec3 sun, vec3 zenith, vec3 horizon, vec3 glow) { float up = max(d.y, 0.0), to = max(dot(d, sun), 0.0), t2 = to * to, t8 = t2 * t2 * t2 * t2, t32 = t8 * t8 * t8 * t8; vec3 c = mix(horizon, zenith, sqrt(smoothstep(-0.03, 0.85, up))); return c + glow * (0.035 * t2 + 0.15 * t8 * (1.0 - 0.5 * up) + 0.35 * t32); }
`;
const LINES = `
float lines(vec2 p, vec2 a, vec2 b, vec2 n) { vec2 s = (b - a) / n, q = (p - a) / s, d = abs(q - floor(q + 0.5)) * s, w = max(fwidth(p), vec2(1e-4)); d = clamp((${BAR} - d) / w + 0.5, 0.0, 1.0) * min(vec2(1.0), 2.0 * ${BAR} / w); return max(d.x, d.y); }
`;

// ---------- Sky and valley: everything is looked up by direction, so it lies far beyond the walls ----------
// around: for the backdrop that stands all round the Entrance Hall (see backdrop); without it, for the glass of a roof.
// tHigh and tSide hold sunlight, skylight and thickness of the clouds, and (tHigh) thin streaks high above them.
export function glass(S, around = false) {
  const turn = Math.atan2(S.dir.z, S.dir.x), ct = f(Math.cos(turn)), st = f(Math.sin(turn)), vec = (a) => 'vec3(' + a.map(f).join(', ') + ')';
  return `varying vec3 vP; uniform float uHouse, uTime; uniform sampler2D tHigh, tSide, tLand;
` + AIR + LINES + `
const vec3 SUN = ${vec(S.dir.toArray())}, ZENITH = ${vec(S.zenith)}, HORIZON = ${vec(S.horizon)}, GLOW = ${vec(S.glow)}, BRIGHT = ${vec(S.bright)}, SHADE = ${vec(S.dark)};
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 stars(vec3 d) { vec3 a = abs(d); vec2 q = (a.y > a.x && a.y > a.z ? d.xz / a.y : a.x > a.z ? d.yz / a.x + 5.0 : d.xy / a.z + 9.0) * 46.0, i = floor(q), o = vec2(h(i), h(i + 7.0)) * 0.7 + 0.15; float k = h(i + 3.0), l = length(q - i - o); return mix(vec3(1.0, 0.8, 0.6), vec3(0.7, 0.85, 1.0), h(i + 5.0)) * smoothstep(0.075, 0.0, l) * smoothstep(0.55, 1.0, k) * (0.75 + 0.25 * sin(uTime * (1.0 + 2.0 * k) + k * 90.0)); }
vec3 cloud(vec3 c, vec4 t, float far) { vec3 k = BRIGHT * t.x * t.x * 2.0 + SHADE * t.y * t.y; return mix(c * (1.0 - t.z) + k, c, far); }
void main() {
  vec3 d = normalize(vP${around ? '' : ' - cameraPosition'}); float noon = clamp((uHouse - 0.12) / 0.88, 0.0, 1.0), up = max(d.y, 0.0), to = max(dot(d, SUN), 0.0);
  vec3 bare = heaven(d, SUN, ZENITH, HORIZON, GLOW), c = bare + (vec3(1.0, 0.86, 0.66) * (9.0 * smoothstep(0.99965, 0.99995, to) + 1.6 * exp((to - 1.0) * 2600.0) + 0.34 * exp((to - 1.0) * 260.0))) * noon; vec3 night = noon < 0.95 ? stars(d) * 9.0 * (1.0 - noon) : vec3(0.0); float clear = 1.0;      // clear: how much of the sky no cloud or hill hides, for the stars
  vec2 p = mat2(${ct}, ${f(-Math.sin(turn))}, ${st}, ${ct}) * d.xz / (up + 0.16) * ${f(0.27 * S.scale)} + ${f(S.seed)}, w = vec2(uTime * ${f(S.drift || 0.0016)}, uTime * 0.0004);
  c = mix(c, BRIGHT * 0.85 + GLOW * 0.3 * to * to, texture2D(tHigh, p * 0.55 + w * 0.35).a * 0.55 * smoothstep(0.05, 0.4, up));
` + (around ? `
  vec4 land = vec4(0.0); float height = atan(d.y, length(d.xz)), over = smoothstep(0.5, 0.8, height); vec3 sky = c;
  if (over < 1.0) {                                    // clouds standing over the valley
    float side = d.x < 0.0 ? 1.0 : 0.0, a = atan(d.z, abs(d.x)), el = atan(d.y, length(d.xz)), v = clamp(el / ${f(SIDE.top)}, 0.004, 0.996); vec2 q = vec2(a / 3.14159265 + uTime * 0.001, (v + side) * 0.5); q.x += 0.0016 * sin(uTime * 0.05 + v * 26.0 + a * 9.0);
    vec4 t = texture2D(tSide, q) * step(0.0, el); c = cloud(c, t, 0.62 * (1.0 - smoothstep(0.0, 0.42, el))); clear = 1.0 - t.z; c += GLOW * t.z * (1.0 - t.z) * 1.6 * to * to * to * to;
    vec2 g = vec2(clamp(a / ${f(2 * LAND.wide)} + 0.5, 0.003, 0.997), (clamp((el - ${f(LAND.low)}) / ${f(LAND.high - LAND.low)}, 0.002, 0.998) + side) * 0.5); land = texture2D(tLand, g); land.rgb /= max(land.a, 0.004); clear *= (1.0 - land.a) * smoothstep(0.0, 0.12, el);
  }
  if (over > 0.0) { vec3 low = c; float lowClear = clear; c = sky;
` : '  {') + `
    p += w; p += 0.009 * sin(p.yx * vec2(11.0, 9.0) + uTime * vec2(0.031, -0.024)) + 0.003 * sin(p.yx * vec2(31.0, 37.0) - uTime * vec2(0.05, 0.043)); vec4 t = texture2D(tHigh, p); float puff = texture2D(tHigh, p * 2.3 + w * 0.8, 3.5).z * 0.6 + texture2D(tHigh, p.yx * 4.1 - w, 2.5).z * 0.4; t.xy *= mix(1.0, 0.8 + 0.44 * puff, smoothstep(0.4, 1.0, t.z)); float wisp = texture2D(tHigh, p * 5.3 - w * 1.7, 0.5).z * 0.5 + texture2D(tHigh, p.yx * 9.7 + w * 2.3, 0.5).z * 0.5, thin = clamp(t.z - (1.0 - t.z) * wisp * 1.1, 0.0, 1.0); t.xy *= thin / max(t.z, 0.02); t.z = thin;      // edges fray and dissolve
     c = cloud(c, t, 0.75 * (1.0 - smoothstep(0.08, 0.5, up))); clear = 1.0 - t.z; c += GLOW * t.z * (1.0 - t.z) * 1.0 * to * to * to * to;      // overhead: billows that slowly change shape as they drift
` + (around ? '    c = mix(low, c, over); clear = mix(lowClear, clear, over);\n' : '') + `  }
  c = mix(c * vec3(0.02, 0.03, 0.065), c, noon) + night * clear * clear * 0.14;
` + (around ? [] : S.holes).filter((h) => h.nx).map((h) => `  if (vP.z > ${f(h.a)} && vP.z < ${f(h.b)}) c = mix(c, vec3(0.05, 0.036, 0.02) * (0.15 + noon), lines(vP.xz, vec2(${f(-h.w)}, ${f(h.a)}), vec2(${f(h.w)}, ${f(h.b)}), vec2(${f(h.nx)}, ${f(h.nz)})));`).join('\n') + `
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
` + (around ? '  gl_FragColor.rgb = mix(gl_FragColor.rgb, pow(land.rgb, vec3(2.2)) * mix(vec3(0.012, 0.018, 0.04), vec3(1.0), noon), land.a);      // a photograph is shown as it is\n' : '') + `#include <colorspace_fragment>
}`;
}
// Sky and valley all round the Entrance Hall, as far off as can be drawn. It does not hang in the windows, so it is still there for a visitor who leans
// out through one, and nothing that stands before it is painted twice.
export function backdrop(S, shared) {
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthWrite: false, uniforms: { uHouse: shared.uHouse, uTime: shared.uTime, tHigh: shared.tHigh, tSide: shared.tSide, tLand: shared.tLand }, vertexShader: 'varying vec3 vP; void main() { vP = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = vec4(p.xy, p.w * 0.999999, p.w); }', fragmentShader: glass(S, true) });
  const o = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 3), m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 3.5; o.userData.noShadow = true; return o;
}
// A picture with see-through parts, unpacked away from the main thread.
export async function valley(url) {
  const b = await new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }).loadAsync(url), t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------- Birds ----------
// One bird, a metre across the wings, facing +z. aPart: 0 body, 1 wing; along the wing; how dark its feathers are.
function bird() {
  const p = [], a = [], ix = [], add = (x, y, z, part, along, dark) => { p.push(x, y, z); a.push(part, along, dark); return p.length / 3 - 1; };
  const rings = [[-0.21, 0.012, 0.010, 0.0], [-0.15, 0.034, 0.028, 0.002], [-0.05, 0.056, 0.05, -0.004], [0.05, 0.06, 0.054, -0.006], [0.13, 0.045, 0.042, 0.004], [0.18, 0.03, 0.031, 0.014], [0.215, 0.031, 0.03, 0.02], [0.245, 0.018, 0.017, 0.017], [0.29, 0.002, 0.002, 0.01]], N = 8, first = [];
  for (const [z, w, h, y] of rings) { first.push(p.length / 3); for (let k = 0; k < N; k++) { const t = k / N * Math.PI * 2; add(Math.cos(t) * w, y + Math.sin(t) * h, z, 0, 0, z > 0.25 ? 1.6 : 0); } }
  for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k < N; k++) { const q = first[r] + k, n = first[r] + (k + 1) % N, u = first[r + 1] + k, v = first[r + 1] + (k + 1) % N; ix.push(q, u, n, n, u, v); }
  const root = add(0, 0.006, -0.16, 0, 0, 0), fan = [-0.075, -0.045, -0.015, 0.015, 0.045, 0.075].map((x) => add(x, 0.002 - Math.abs(x) * 0.12, -0.355 + Math.abs(x) * 0.45, 0, 0, 0.25)); for (let k = 0; k < 5; k++) ix.push(root, fan[k], fan[k + 1]);
  // the wing: leading edge swept forward to the wrist and back to the tip, trailing edge scalloped by its feathers
  const S = 9, lead = (s) => 0.075 + 0.075 * Math.sin(Math.min(s / 0.42, 1) * Math.PI / 2) - 0.2 * Math.max(0, (s - 0.42) / 0.58) ** 1.6, wide = (s) => 0.185 * Math.sqrt(Math.max(0, 1 - s ** 3.2)) * (1 - 0.28 * s) + 0.004;
  for (const side of [-1, 1]) { const row = []; for (let i = 0; i <= S; i++) { const s = i / S, x = side * (0.03 + 0.47 * s), l = lead(s), c = wide(s); row.push([0, 0.4, 0.78, 1].map((t, k) => add(x, 0.018 + 0.016 * Math.sin(t * Math.PI) * (1 - s), l - c * t - (k === 3 ? (i % 2) * 0.014 : 0), 1, side * s, k === 3 ? 0.35 + 0.4 * s : s > 0.8 ? (s - 0.8) * 4 : 0.0))); }
    for (let i = 0; i < S; i++) for (let k = 0; k < 3; k++) ix.push(row[i][k], row[i][k + 1], row[i + 1][k], row[i + 1][k], row[i][k + 1], row[i + 1][k + 1]); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(ix); return g;
}
// Flocks: n birds of a size, going round an oval (centre, half widths) at a speed in metres a second; spread: how far apart; kind: 0 white dove, 1 gull that mostly glides, 2 dark swift, 3 geese in a V
const FLOCKS = {
  entrance: [
    { n: 13, size: 0.78, at: [0, 3.4, -5], oval: [15, 1.2, 32], speed: 8.5, spread: [2.6, 1.3, 8], kind: 0 }, { n: 9, size: 0.78, at: [0, 5.2, -5], oval: [23, 1.6, 38], speed: -8, spread: [3, 1.4, 6], kind: 0, start: 2.4 },
    { n: 5, size: 1.35, at: [0, 9, -5], oval: [38, 3, 44], speed: 6.5, spread: [9, 3.5, 26], kind: 1, start: 1 }, { n: 11, size: 1.7, at: [0, 15, -5], oval: [62, 1, 60], speed: 9, spread: [1.9, 0.2, 2.1], kind: 3, start: 4 },
    { n: 7, size: 0.8, at: [0, 16, -5], oval: [2.5, 1, 40], speed: 9, spread: [2.4, 1.2, 6], kind: 0, start: 3 }, { n: 4, size: 1.5, at: [0, 34, -6], oval: [9, 2, 12], speed: 5, spread: [3, 4, 20], kind: 1 }],
  roof: (mid) => [
    { n: 11, size: 0.8, at: [0, 15.5, mid], oval: [2.2, 1, 34], speed: 8.5, spread: [2.6, 1.2, 7], kind: 0 }, { n: 7, size: 0.8, at: [0, 19, mid], oval: [30, 1.4, 9], speed: 8, spread: [2.4, 1.2, 5], kind: 0, start: 2 },
    { n: 5, size: 1.5, at: [0, 33, mid], oval: [9, 2, 15], speed: 5, spread: [3, 4, 24], kind: 1 }, { n: 11, size: 1.7, at: [0, 46, mid], oval: [6, 1, 60], speed: 9, spread: [1.9, 0.2, 2.1], kind: 3, start: 1.5 }]
};
const FLY = `
attribute vec3 aPart; attribute vec4 aAt, aOval, aOff, aWay; uniform float uTime; varying vec3 vP, vMid; varying vec2 vF; varying float vWing;
vec3 path(float t) { float a = t * aOval.w + aAt.w; return aAt.xyz + vec3(aOval.x * sin(a), aOval.y * sin(a * 2.0 + aWay.z * 0.7), aOval.z * cos(a)); }
void main() {
  float s = aWay.z, t = uTime - aOff.z; vec3 p = path(t), q = path(t + 0.25), r = path(t + 0.9), go = normalize(q - p), then_ = normalize(r - q), side = normalize(vec3(go.z, 0.0, -go.x));
  vec3 off = aOff.xyz; float loose = aWay.x > 2.5 ? 0.12 : 1.0; off.x += loose * (0.7 * sin(uTime * 0.43 + s * 50.0) + 0.4 * sin(uTime * 0.91 + s * 20.0)); off.y += loose * (0.45 * sin(uTime * 0.57 + s * 80.0) + 0.2 * sin(uTime * 1.3 + s * 33.0));
  float bank = clamp(dot(cross(go, then_), vec3(0.0, 1.0, 0.0)) * -2.6 + loose * 0.22 * cos(uTime * 0.43 + s * 50.0), -0.9, 0.9);
  // beating and gliding by turns
  float rest = aWay.x < 0.5 ? 0.72 : aWay.x < 1.5 ? 0.12 : aWay.x < 2.5 ? 0.6 : 0.95, beat = smoothstep(rest + 0.12, rest - 0.12, 0.5 + 0.5 * sin(uTime * (0.5 + 0.3 * s) + s * 70.0)), ph = uTime * aWay.y * 6.2832 + s * 60.0, one = mix(0.13, 0.62 * sin(ph) + 0.12, beat), two = mix(-0.16, 0.55 * sin(ph - 1.05) - 0.12, beat);
  vec3 v = position; float l = abs(aPart.y), sd = sign(aPart.y); if (aPart.x > 0.5) { float in_ = min(l, 0.42) * 0.47, out_ = max(l - 0.42, 0.0) * 0.47, b = one + two; v.x = sd * (0.03 + in_ * cos(one) + out_ * cos(b)); v.y += in_ * sin(one) + out_ * sin(b); v.z -= beat * 0.05 * l * cos(ph - 1.05); } v.y -= beat * 0.03 * sin(ph);
  float cb = cos(bank), sb = sin(bank); v.xy = mat2(cb, sb, -sb, cb) * v.xy; vec3 top = normalize(cross(go, side)); 
  vMid = p + side * off.x + vec3(0.0, off.y, 0.0); vP = vMid + (side * v.x + top * v.y + go * v.z) * aOff.w; vF = vec2(aPart.z, aWay.x); vWing = aPart.x * l; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;
// Where a flock is at a moment (its middle), for whoever is watching the birds: the same path as in FLY
export const flights = FLOCKS.entrance.map((F) => { const w = F.speed / Math.sqrt((F.oval[0] ** 2 + F.oval[2] ** 2) / 2); return (t, out) => { const a = (t - F.spread[2] / 2 / Math.abs(F.speed)) * w + (F.start || 0); return out.set(F.at[0] + F.oval[0] * Math.sin(a), F.at[1] + F.oval[1] * Math.sin(a * 2 + 0.35), F.at[2] + F.oval[2] * Math.cos(a)); }; });
export function birds(S, id, info, shared) {
  const list = id === 'entrance' ? FLOCKS.entrance : FLOCKS.roof((info.zF - info.L) / 2), at = [], oval = [], off = [], way = []; let r = 7 + S.seed * 100 | 0; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  for (const F of list) { const round = Math.PI * 2 * Math.sqrt((F.oval[0] ** 2 + F.oval[2] ** 2) / 2), w = Math.PI * 2 * F.speed / round; for (let i = 0; i < F.n; i++) {
    const V = F.kind === 3, arm = i % 2 ? 1 : -1, k = Math.ceil(i / 2); at.push(...F.at, F.start || 0); oval.push(...F.oval, w); off.push(V ? arm * k * F.spread[0] * 0.62 : (rnd() - 0.5) * 2 * F.spread[0], V ? 0 : (rnd() - 0.5) * 2 * F.spread[1], (V ? k * F.spread[2] : rnd() * F.spread[2]) / Math.abs(F.speed), F.size * (0.9 + 0.2 * rnd()));
    way.push(F.kind, [3.6, 1.9, 6, 2.5][F.kind] * (0.9 + 0.2 * rnd()), rnd(), 0); } }
  const g = bird(), n = way.length / 4; g.instanceCount = n; for (const [k, v] of Object.entries({ aAt: at, aOval: oval, aOff: off, aWay: way })) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(v), 4));
  const panes = S.holes.filter((h) => h.x !== undefined), roofs = S.holes.filter((h) => h.x === undefined);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: shared.uTime, uHouse: shared.uHouse, uSunDir: { value: S.dir }, uDay: { value: new THREE.Vector3(...S.sun) }, uAir: { value: new THREE.Vector3(...S.horizon) }, uBlue: { value: new THREE.Vector3(...S.day) } }, vertexShader: FLY, fragmentShader: `varying vec3 vP, vMid; varying vec2 vF; varying float vWing; uniform vec3 uSunDir, uDay, uAir, uBlue; uniform float uHouse;
` + BARS + holes(id) + `
void main() {
  // a bird shows only where the line to it passes through open glass
  vec3 o = cameraPosition, r = vP - o, q = vec3(0.0, -9.0, 0.0); bool seen = false;
${panes.length ? `  if (abs(vP.x) > ${f(Math.abs(panes[0].x))}) { q = o + r * ((${f(Math.abs(panes[0].x))} * sign(vP.x) - o.x) / r.x); seen = isOpen(q); }\n` : ''}  if (!seen && vP.y > ${f(roofs[0].y)}) { q = o + r * ((${f(roofs[0].y)} - o.y) / r.y); seen = isOpen(q); }
  if (!seen) discard;
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), e = normalize(cameraPosition - vP); if (dot(n, e) < 0.0) n = -n;
  vec3 c = vF.y < 0.5 ? mix(vec3(0.86, 0.85, 0.83), vec3(0.55, 0.55, 0.58), min(vF.x, 1.0) * 0.5) : vF.y < 1.5 ? mix(vec3(0.8, 0.8, 0.8), vec3(0.07, 0.07, 0.08), smoothstep(0.35, 0.9, vF.x)) : vF.y < 2.5 ? vec3(0.05, 0.045, 0.05) : mix(vec3(0.34, 0.29, 0.24), vec3(0.09, 0.08, 0.075), min(vF.x + vWing * 0.5, 1.0)); if (vF.x > 1.5) c = vec3(0.6, 0.3, 0.08);
  float s = dot(n, uSunDir), through = max(-s, 0.0) * smoothstep(0.02, 0.1, vWing) * 0.55;       // sunlight glows through the feathers
  vec3 l = c * (uDay * 0.62 * (max(s, 0.0) + through) + uBlue * (0.42 + 0.16 * n.y)); l = mix(l, uAir, 1.0 - exp(-length(cameraPosition - vP) / 260.0)); l *= mix(0.025, 1.0, clamp((uHouse - 0.12) / 0.88, 0.0, 1.0)); gl_FragColor = vec4(l, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 4; o.userData.noShadow = true; let last = -1; o.onBeforeRender = (R) => { if (R.info.render.frame !== last) { last = R.info.render.frame; shared.uTime.value = (performance.now() / 1000 + 40) % 36000; m.uniformsNeedUpdate = true; } }; return o;
}
