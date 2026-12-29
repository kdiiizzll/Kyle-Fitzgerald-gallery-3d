// The cat's body: its fur, eyes, whiskers and collar, and how a pose becomes bones. js/cat.js decides what it does.
import * as THREE from 'three';
import { BONES, BONE, TAIL, SOLE, EYE, COLLAR } from './catbones.js';
import { DAYMAX } from './sky.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), { clamp } = THREE.MathUtils, X = V(1, 0, 0), Y = V(0, 1, 0);
const J = BONES.map((b) => V(...b.p)), HEAD = 1.17;      // a slightly larger head makes a prettier cat
export const BIG = 1.08;                             // the whole cat, next to its sculpture

// ---------- A pose: plain numbers, so that one can turn smoothly into another ----------
// hy hz: height and place of the hips; hp hw hr: hips up, round, over; s y r: the spine's bends up, round and over at each of three joints; np.. neck and dp.. head, measured from what carries them;
// tp tc ts: tail up at its root, along it, and at its tip; tw ty: tail round; feet: x y z of the ball, how steep the foot stands, how far it points outward; gz: how much the head follows the eyes' aim; lid: 1 closed; ear: 1 laid back; wag: how lively the tail
const KEYS = ['hx', 'hy', 'hz', 'hp', 'hw', 'hr', 's1', 's2', 's3', 'y1', 'y2', 'y3', 'r1', 'r2', 'r3', 'np', 'ny', 'nr', 'dp', 'dy', 'dr', 'tp', 'tc', 'ts', 'tw', 'ty', 'gz', 'lid', 'ear', 'wag', 'hang', 'root', ...['FL', 'FR', 'HL', 'HR'].flatMap((f) => ['x', 'y', 'z', 's', 'w'].map((k) => f + k))];
export const K = Object.fromEntries(KEYS.map((k, i) => [k, i])), FEET = ['FL', 'FR', 'HL', 'HR'];
const BASE = { hx: 0, hy: 0.214, hz: -0.13, gz: 1, wag: 0.3, tp: -0.5, tc: 0.03, ts: 0.12, F: [0.034, 0.014, 0.109, 1.08, 0.05], H: [0.038, 0.017, -0.131, 1.2, 0.08] };
export function pose(o = {}) { // F and H: both front or both hind feet; FL.. one of them
  const p = { ...BASE, ...o }, a = new Float64Array(KEYS.length); for (const k in K) if (typeof p[k] === 'number') a[K[k]] = p[k];
  for (const f of FEET) { const [x, y, z, s, w = 0] = p[f] || p[f[0]], d = p[f] ? 1 : f[1] === 'L' ? 1 : -1; [x * d, y, z, s, w * (f[1] === 'L' ? 1 : -1)].forEach((v, i) => { a[K[f + 'x'] + i] = v; }); } return a;
}

// ---------- Pictures in light ----------
const LIGHT = `
uniform samplerCube uRoom; uniform vec3 uEye, uMin, uMax, uSun, uSunDir; uniform float uHouse, uWas, uDaylight; uniform highp sampler2DShadow tSun; uniform mat4 uSunAt; uniform sampler2D tFloor; uniform vec4 uFloor;
vec3 room(vec3 p, vec3 r, float lod) { vec3 a = (uMax - p) / r, b = (uMin - p) / r, m = max(a, b); float t = max(0.0, min(m.x, min(m.y, m.z))); return textureLod(uRoom, p + r * t - uEye, lod).rgb * (uHouse + 0.03) / (uWas + 0.03); }
float sunny(vec3 p) { vec3 s = (uSunAt * vec4(p + uSunDir * 0.015, 1.0)).xyz; const float r = 0.0003; return 0.25 * (texture(tSun, s + vec3(r, r * 0.4, 0.0)) + texture(tSun, s + vec3(-r * 0.4, r, 0.0)) + texture(tSun, s + vec3(-r, -r * 0.4, 0.0)) + texture(tSun, s + vec3(r * 0.4, -r, 0.0))); }
vec3 daylight(vec3 p) { vec3 k = texture2D(tFloor, (p.xz - uFloor.xy) * uFloor.zw).rgb; return k * k * ${DAYMAX.toFixed(1)}; }
float noonNow() { return clamp((uHouse - 0.12) / 0.88, 0.0, 1.0); }
`;
const FUR_V = `
attribute vec4 aW, aI; attribute vec2 aN, aF, aFur; attribute float aShell; uniform mat4 uB[${BONES.length}]; uniform float uBreath, uLayers;
varying vec3 vB, vP, vN, vT, vF, vA; varying vec2 vK; varying float vH, vSun; uniform float uGround;
` + LIGHT + `
vec3 open(vec2 e) { vec3 v = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (v.z < 0.0) v.xy = (1.0 - abs(v.yx)) * vec2(v.x < 0.0 ? -1.0 : 1.0, v.y < 0.0 ? -1.0 : 1.0); return normalize(v); }
void main() {
  vec3 n = open(aN), f = open(aF), p = position; float h = (uLayers - 1.0 - aShell) / max(1.0, uLayers - 1.0), len = aFur.x * 0.02; vB = p; vF = f; vH = h; vK.x = floor(aFur.y * 255.0 + 0.5);
  p += n * uBreath * 0.0035 * exp(-dot(p - vec3(0.0, 0.18, 0.02), p - vec3(0.0, 0.18, 0.02)) / 0.008); p += (n * h * 0.62 + f * h * h * 0.75) * len;      // combed: the longer the hair, the more it lies back
  ivec4 i = ivec4(aI + 0.5); mat4 m = uB[i.x] * aW.x + uB[i.y] * aW.y + uB[i.z] * aW.z + uB[i.w] * aW.w; vec4 w = modelMatrix * (m * vec4(p, 1.0)); mat3 r = mat3(modelMatrix) * mat3(m);
  vP = w.xyz; vN = normalize(r * n); vT = normalize(r * f + vN * 0.25); float noon = noonNow(), up = clamp(0.42 + 0.36 * vN.y + min(0.35, (vP.y - uGround) * 2.2), 0.12, 1.0);
  vec3 a = room(vP, normalize(vN + vec3(0.0, 0.15, 0.0)), 7.0) + daylight(vP) * noon * uDaylight * 0.5 * clamp(0.5 + 0.5 * vN.y, 0.0, 1.0); float l = dot(a, vec3(0.3, 0.6, 0.1)), dim = mix(1.0, clamp(0.55 / max(l, 0.02), 1.0, 2.0), 0.8 * smoothstep(0.1, 0.5, uHouse));      // eyes used to a dim hall still make out a black cat
  vA = mix(a, vec3(l) * vec3(0.94, 0.98, 1.08), 0.6) * dim * up; vK.y = dim * up; vSun = noon > 0.0 ? sunny(vP) * noon : 0.0; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FUR_F = `
varying vec3 vB, vP, vN, vT, vF, vA; varying vec2 vK; varying float vH, vSun; uniform highp sampler3D tHair;
` + LIGHT + `
float ns(vec3 x) { return texture(tHair, x / 32.0).r; }
void main() {
  vec3 fl = normalize(vF), ct = dot(vB.yz - vec2(${COLLAR.p[1]}, ${COLLAR.p[2]}), vec2(${COLLAR.n[1]}, ${COLLAR.n[2]})) > 0.0 ? vec3(0.0, 0.293, 0.262) : vec3(0.0, 0.2, 0.0), lk = vB - ct, hq = lk - fl * dot(lk, fl) * 0.62; lk -= fl * dot(lk, fl) * 0.86;
  float hair = ns(hq * 900.0) * 0.6 + ns(hq * 1800.0 + 7.0) * 0.4, clump = ns(vB * 170.0 + 3.0), cover = 1.0, far = smoothstep(0.35, 1.3, length(fwidth(vB)) * 760.0);
  if (vH > 0.001) { float need = 0.2 + 0.3 * vH * (1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vP)))) + 0.5 * vH + 0.12 * (clump - 0.5) * vH; cover = mix(clamp((hair - need) / max(fwidth(hair), 0.06) + 0.5, 0.0, 1.0), 1.0 - smoothstep(0.25, 1.0, vH), far); if (cover < 0.06) discard; }
  // Locks of hair: noise drawn out along the way the fur lies, coarse ones for afar and fine ones for close by
  float wd = length(fwidth(lk)), l1 = ns(lk * 210.0 + 11.0) - 0.5, l2 = (ns(lk * 620.0) - 0.5) * (1.0 - smoothstep(0.4, 1.4, wd * 620.0)), lock = l1 * (1.0 - smoothstep(0.5, 1.6, wd * 210.0)) + l2 * 0.8;
  float kind = vK.x, much = vK.y; vec3 see = normalize(cameraPosition - vP), n0 = normalize(vN), t0 = normalize(vT), sd = normalize(cross(n0, t0)), n = normalize(n0 + sd * lock * 0.75 + t0 * l1 * 0.18), t = normalize(t0 + n0 * (l1 * 0.35 + (clump - 0.5) * 0.15) + sd * lock * 0.3); float nv = clamp(dot(n, see), 0.0, 1.0);
  float deep = mix(0.45, 1.0, vH);
  vec3 base = mix(vec3(0.011, 0.0098, 0.0102), vec3(0.036, 0.029, 0.027), vH * (0.4 + 0.6 * hair)), sheen = vec3(0.95, 0.98, 1.1); float gloss = 1.0, soft = 1.0;
  if (kind > 0.5) { if (kind < 2.5) { base = mix(vec3(0.085, 0.045, 0.04), base, 0.35 + 0.6 * vH); gloss = 0.35; } else base = vec3(0.02, 0.016, 0.016); }
  { float ax = abs(vB.x), up = (vB.y - 0.2912) / 0.0068, leather = smoothstep(0.0, 0.0012, mix(0.0006, 0.006, clamp(up * 1.1, 0.0, 1.0)) - 0.0012 * smoothstep(0.75, 1.05, up) - ax) * smoothstep(-0.05, 0.1, up) * (1.0 - smoothstep(0.92, 1.1, up)) * smoothstep(0.2595, 0.2615, vB.z); base = mix(base, vec3(0.05, 0.034, 0.034), leather); gloss = mix(gloss, 1.9, leather); base *= 1.0 - 0.9 * (1.0 - smoothstep(0.0005, 0.0011, length(vec2(ax - 0.0032, (vB.y - 0.2932) * 1.4)))) * step(0.255, vB.z);
    float my = vB.y - (0.2838 - 0.0035 * sin(clamp(ax / 0.0125, 0.0, 1.0) * 3.1416) + 0.002 * ax / 0.0125), line = max(exp(-my * my / 6e-7) * step(ax, 0.0135), exp(-ax * ax / 2.5e-7) * step(0.2838, vB.y) * step(vB.y, 0.292)) * step(0.25, vB.z); base *= 1.0 - 0.85 * line; gloss *= 1.0 - 0.9 * line; }      // the mouth
    vec3 r = reflect(-see, normalize(n0 * 0.8 + n * 0.4 + t * 0.3)), c = base * vA * 1.7 * deep * (1.0 + lock * 0.55);
  vec3 sk = min(room(vP, normalize(r + sd * 0.35 * sign(lock)), 6.5), vec3(4.0)); c += mix(sk, vec3(dot(sk, vec3(0.3, 0.6, 0.1))), 0.5) * sheen * (0.034 + 0.13 * pow(1.0 - nv, 2.4)) * max(0.2, 0.85 + 1.35 * lock + 0.5 * (hair - 0.5)) * much * deep * gloss;                       // silk: the hall glimpsed in the coat, most of all at its edges
  float s = vSun; if (s > 0.01) { float su = dot(n, uSunDir), th = dot(t, normalize(uSunDir + see)), shine = pow(max(0.0, 1.0 - th * th), 34.0) * smoothstep(-0.25, 0.35, su), rim = pow(1.0 - nv, 2.5) * smoothstep(-0.7, 0.3, su);
    c += uSun * s * deep * 0.55 * (base * vec3(0.62, 0.7, 0.82) * clamp(su * 0.8 + 0.2, 0.0, 1.0) + vec3(0.034, 0.037, 0.043) * shine * gloss * max(0.2, 0.75 + 1.0 * lock + 0.6 * (hair - 0.5)) + vec3(0.026, 0.027, 0.03) * rim * (0.3 + 0.7 * vH)); }
  gl_FragColor = vec4(c, cover);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const EYE_V = 'varying vec3 vQ, vP, vN; void main() { vQ = position; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * position); gl_Position = projectionMatrix * viewMatrix * w; }';
const EYE_F = `
varying vec3 vQ, vP, vN; uniform vec2 uLook; uniform float uLid, uWide, uSide;
` + LIGHT + `
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ns2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.0), f.x), f.y); }
void main() {
  vec3 q = normalize(vQ), n = normalize(vN), see = normalize(cameraPosition - vP); float noon = noonNow(); vec2 e = q.xy; float x = e.x * uSide;      // x grows towards the nose
  // Lids: almond-shaped, the inner corner lower, closing from above
  float edge = 1.0 - pow(min(1.0, abs(x + 0.02) / 0.93), 2.4), slant = -0.2 * x, up = slant + mix(0.72, -0.2, uLid) * edge - 0.12 * (1.0 - edge), low = slant - mix(0.7, 0.24, uLid) * edge - 0.12 * (1.0 - edge); float open_ = min(up - e.y, e.y - low);
  vec3 c; float px = max(fwidth(e.y), 1e-4);
  { vec2 i = (e - uLook) / 0.9; float r = length(i), a = atan(i.y, i.x), wide = mix(0.07, 0.62, uWide), tall = mix(0.7, 0.68, uWide), pupil = length(vec2(i.x / wide, i.y / tall)); pupil = length(vec2(i.x / (wide * sqrt(max(0.02, 1.0 - min(1.0, i.y * i.y / (tall * tall)) * (1.0 - uWide)))), i.y / tall));
    float rays = ns2(vec2(a * 14.0, r * 3.0)) * 0.6 + ns2(vec2(a * 34.0, r * 6.0)) * 0.4; vec3 iris = mix(vec3(0.34, 0.42, 0.05), vec3(0.62, 0.36, 0.03), smoothstep(0.35, 0.95, r + 0.25 * (rays - 0.5))) * (0.62 + 0.75 * rays) * (1.0 - 0.75 * smoothstep(0.78, 1.0, r)); iris = mix(iris, vec3(0.42, 0.5, 0.12), 0.5 * (1.0 - smoothstep(1.0, 1.7, pupil)));
    vec3 lit = room(vP, normalize(n + vec3(0.0, 0.4, 0.0)), 6.5) * 1.5 + daylight(vP) * noon * 0.4 + uSun * sunny(vP) * noon * max(0.0, dot(n, uSunDir)) * 0.3; lit = lit / (1.0 + 0.35 * max(lit.r, lit.g)); lit = max(lit, vec3(0.05)); lit *= 0.55 + 0.45 * smoothstep(0.0, 0.5, up - e.y);      // the upper lid shades it
    float hole = 1.0 - smoothstep(0.94, 1.06, pupil); c = mix(iris * lit * 1.35, vec3(0.002), hole); c += vec3(0.25, 0.5, 0.2) * hole * (1.0 - noon) * 0.35 * pow(max(0.0, dot(n, see)), 6.0);      // a gleam in the dark
    vec3 rf = reflect(-see, n); float fr = 0.03 + 0.6 * pow(1.0 - clamp(dot(n, see), 0.0, 1.0), 4.0); c += min(room(vP, rf, 2.5), vec3(5.0)) * fr * 1.6 + vec3(1.0, 0.96, 0.88) * smoothstep(0.985, 0.994, dot(rf, normalize(vec3(0.25 * uSide, 0.8, 0.0) + see * 0.55))) * (0.25 + 0.75 * uHouse) * 0.9; }
  vec3 lid = vec3(0.01, 0.0085, 0.0085) * (room(vP, n, 7.0) * 1.5 + daylight(vP) * noon * 0.4) + min(room(vP, reflect(-see, n), 5.5), vec3(2.0)) * 0.012; c = mix(lid, c, smoothstep(-px, px, open_)); c = mix(c, c * 0.25, (1.0 - smoothstep(0.0, 0.075, open_)) * step(0.0, open_));
  gl_FragColor = vec4(c, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
// The shadow under the cat: worked out from a string of balls that stand for its body, against the sky above and against the sun
const BALLS = 20, SEGS = 19, SHADE_F = `
varying vec3 vP; uniform vec4 uBall[${BALLS}], uSeg[${SEGS}], uClip; uniform vec2 uFat[${SEGS}]; uniform vec3 uAcross, uAlong; uniform float uNear;
` + LIGHT + `
void main() {
  if (vP.x < uClip.x || vP.x > uClip.y || vP.z < uClip.z || vP.z > uClip.w) discard; float open_ = 1.0, beam = 1.0, noon = noonNow(), lit = noon > 0.0 ? sunny(vP) * noon : 0.0; vec3 mid = uBall[2].xyz - vP; if (lit < 0.004 && dot(mid, mid) > 0.36) discard;
  if (dot(mid, mid) < 0.5) for (int i = 0; i < ${BALLS}; i++) { vec3 d = uBall[i].xyz - vP; float r = uBall[i].w, l2 = dot(d, d), l = sqrt(l2); open_ *= 1.0 - clamp(0.9 * max(0.0, d.y / l + 0.12) * r * r / max(l2, r * r), 0.0, 0.93); }
  vec2 q = vec2(dot(vP, uAcross), dot(vP, uAlong)); if (lit > 0.004) for (int i = 0; i < ${SEGS}; i++) { vec2 a = uSeg[i].xy, b = uSeg[i].zw - a; float t = clamp(dot(q - a, b) / max(dot(b, b), 1e-9), 0.0, 1.0), r = mix(uFat[i].x, uFat[i].y, t); beam = min(beam, smoothstep(-0.006, 0.007, length(q - a - b * t) - r)); }
  float sun = lit * max(0.0, uSunDir.y); vec3 a = room(vP, vec3(0.0, 1.0, 0.01), 7.0) + daylight(vP) * noon + 0.12; float A = dot(a, vec3(0.3, 0.6, 0.1)), B = dot(uSun, vec3(0.3, 0.6, 0.1)) * sun; float keep = (A * open_ + B * beam) / (A + B);
  gl_FragColor = vec4(0.0, 0.0, 0.0, (1.0 - keep) * uNear);
}`;

export async function makeBody(shared) {
  const buf = await fetch('halls/cat.bin').then((r) => { if (!r.ok) throw new Error('the cat is missing'); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); });
  const MOST = 8, shells = new THREE.InstancedBufferAttribute(Float32Array.from({ length: MOST }, (_, i) => i), 1), mesh = (from0) => { const H = new DataView(buf, from0), n = H.getUint32(0, true), nt = H.getUint32(4, true), lo = [8, 12, 16].map((o) => H.getFloat32(o, true)), sz = [20, 24, 28].map((o) => H.getFloat32(o, true)), pos = new Float32Array(n * 3), from = from0 + 32; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = lo[a] + H.getUint16(32 + i * 28 + a * 2, true) / 65535 * sz[a];
    const g = new THREE.InstancedBufferGeometry(), whole = buf.slice(from, from + n * 28), u8 = new THREE.InterleavedBuffer(new Uint8Array(whole), 28), i16 = new THREE.InterleavedBuffer(new Int16Array(whole), 14), at = (b, k, o, norm) => new THREE.InterleavedBufferAttribute(b, k, o, norm); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aFur', at(u8, 2, 6, true)); g.setAttribute('aN', at(i16, 2, 4, true)); g.setAttribute('aF', at(i16, 2, 6, true)); g.setAttribute('aW', at(u8, 4, 16, true)); g.setAttribute('aI', at(u8, 4, 20, false)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf.slice(from + n * 28, from + n * 28 + nt * 2)), 1)); g.setAttribute('aShell', shells); g.instanceCount = MOST; g.userData.end = Math.ceil((from + n * 28 + nt * 2) / 4) * 4; return g; }, close = mesh(0), afar = mesh(close.userData.end), geo = close;
  // Noise to comb the hair from: small, and the same in every direction
  const N3 = 32, grains = new Uint8Array(N3 ** 3); { let s = 7; for (let i = 0; i < grains.length; i++) { s = (s * 48271) % 2147483647; grains[i] = (s / 2147483647) * 255; } } const hair = new THREE.Data3DTexture(grains, N3, N3, N3); hair.format = THREE.RedFormat; hair.wrapS = hair.wrapT = hair.wrapR = THREE.RepeatWrapping; hair.magFilter = hair.minFilter = THREE.LinearFilter; hair.unpackAlignment = 1; hair.needsUpdate = true;
  const light = {}; for (const k of ['uRoom', 'uEye', 'uMin', 'uMax', 'uSun', 'uSunDir', 'uHouse', 'uWas', 'uDaylight', 'tSun', 'uSunAt', 'tFloor', 'uFloor']) light[k] = shared[k];
  const mats = BONES.map(() => new THREE.Matrix4()), own = { uB: { value: mats }, uBreath: { value: 0 }, uLayers: { value: MOST }, uGround: { value: 0 }, tHair: { value: hair } };
  const root = new THREE.Group(), fur = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...light, ...own }, vertexShader: FUR_V, fragmentShader: FUR_F, alphaToCoverage: true })); fur.renderOrder = 1; fur.frustumCulled = false; root.add(fur);
  // What rides on the head and on the neck
  const head = new THREE.Group(), neck = new THREE.Group(); head.matrixAutoUpdate = neck.matrixAutoUpdate = false; root.add(head, neck);
  const look = { value: new THREE.Vector2() }, lid = { value: 0 }, wide = { value: 0.3 }, ball = new THREE.SphereGeometry(1, 40, 28); for (const s of [1, -1]) { const e = new THREE.Mesh(ball, new THREE.ShaderMaterial({ uniforms: { ...light, uLook: look, uLid: lid, uWide: wide, uSide: { value: -s } }, vertexShader: EYE_V, fragmentShader: EYE_F })); e.position.set(EYE.x * s, EYE.y, EYE.z); e.rotation.set(-EYE.up, EYE.out * s, 0, 'YXZ'); e.scale.setScalar(EYE.r); e.renderOrder = 1; head.add(e); }
  { const p = [], ix = []; let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; const hair = (a, d, len, droop, r) => { const N = 9, b = p.length / 3, side = V().crossVectors(d, Y).normalize(), up = V().crossVectors(side, d); for (let i = 0; i <= N; i++) { const t = i / N, c = V().copy(a).addScaledVector(d, len * t); c.y -= droop * t * t; const w = r * (1 - t * 0.92); for (let k = 0; k < 3; k++) { const g = k * 2.0944, q = c.clone().addScaledVector(side, Math.cos(g) * w).addScaledVector(up, Math.sin(g) * w); p.push(q.x, q.y, q.z); } if (i) for (let k = 0; k < 3; k++) { const o = b + (i - 1) * 3 + k, u = b + (i - 1) * 3 + (k + 1) % 3; ix.push(o, u, o + 3, u, u + 3, o + 3); } } };
    for (const s of [1, -1]) { for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) hair(V(s * (0.0125 + 0.0022 * k), 0.2905 - 0.0032 * r, 0.2625 - 0.003 * k), V(s * (0.94 - 0.05 * k), 0.17 - 0.17 * r + 0.05 * (rnd() - 0.5), 0.2 - 0.17 * k).normalize(), 0.046 + 0.018 * rnd() - 0.004 * r, 0.011 + 0.005 * rnd(), 0.00027); for (let k = 0; k < 3; k++) hair(V(s * (0.014 + 0.005 * k), 0.3165, 0.241 - 0.003 * k), V(s * (0.25 + 0.25 * k), 0.8, 0.35).normalize(), 0.026, -0.002, 0.00026); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); head.whisk = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xb8b4ac, roughness: 0.4 })); head.add(head.whisk); }
  const gold = new THREE.MeshStandardMaterial({ color: 0xf0b848, metalness: 1, roughness: 0.22 }), band = new THREE.MeshStandardMaterial({ color: 0x7a0d18, roughness: 0.45 }), shiny = [gold, band, head.whisk.material];
  { const c = COLLAR, g = new THREE.Group(), nrm = V(...c.n).normalize(); g.position.set(...c.p); g.quaternion.setFromUnitVectors(V(0, 0, 1), nrm); const ring = new THREE.Mesh(new THREE.TorusGeometry(c.r, 0.0042, 12, 64).scale(1.02, 1.0, 1.25), band); g.add(ring); const down = V(0, -1, 0).applyQuaternion(g.quaternion.clone().invert()); down.z = 0; down.normalize(); const bell = new THREE.Group(); bell.position.copy(down).multiplyScalar(c.r + 0.0105); bell.add(new THREE.Mesh(new THREE.SphereGeometry(0.0078, 28, 20), gold), new THREE.Mesh(new THREE.TorusGeometry(0.0079, 0.0009, 8, 36), gold)); const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.0034, 0.0009, 8, 20), gold); eyelet.position.copy(down).multiplyScalar(c.r + 0.0032); g.add(bell, eyelet); neck.add(g); }
  root.traverse((o) => { o.userData.noShadow = true; o.frustumCulled = false; });
  // ---------- Its shadow ----------
  const balls = Array.from({ length: BALLS }, () => new THREE.Vector4(0, -9, 0, 0.001)), segs = Array.from({ length: SEGS }, () => new THREE.Vector4()), fat = Array.from({ length: SEGS }, () => new THREE.Vector2()), across = { value: V(1, 0, 0) }, along = { value: V(0, 0, 1) }, clip = { value: new THREE.Vector4(-99, 99, -99, 99) }, near = { value: 1 }, shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, uniforms: { ...light, uBall: { value: balls }, uSeg: { value: segs }, uFat: { value: fat }, uAcross: across, uAlong: along, uClip: clip, uNear: near }, vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: SHADE_F })); shadow.renderOrder = 3; shadow.frustumCulled = false; shadow.userData.noShadow = true;

  // ---------- From a pose to bones ----------
  const q = BONES.map(Q), p = BONES.map((b, i) => J[i].clone()), e = new THREE.Euler(0, 0, 0, 'YXZ'), t0 = V(), t1 = V(), t2 = V(), t3 = V(), t4 = V(), tq = Q(), tr = Q(), basis = new THREE.Matrix4(), one = V(1, 1, 1), hs = V(HEAD, HEAD, HEAD), inv = new THREE.Matrix4();
  const bend = (out, up, round, over) => out.setFromEuler(e.set(-up, round, over)), frame = (dir, nrm, out) => { t3.copy(nrm).addScaledVector(dir, -nrm.dot(dir)).normalize(); t4.crossVectors(t3, dir); return out.setFromRotationMatrix(basis.makeBasis(t3, dir, t4)); };
  const legs = FEET.map((f) => { const s = f[1] === 'L' ? 1 : -1, fr = f[0] === 'F', b = (fr ? ['shoulder', 'arm', 'fore', 'paw', 'tips'] : ['hips', 'thigh', 'shin', 'foot', 'toes']).map((k) => BONE[k === 'hips' ? k : k + f[1]]), sole = V(...(fr ? SOLE.front : SOLE.back)); sole.x *= s; const R = J[b[1]], M = J[b[2]], A = J[b[3]], u = A.clone().sub(R).normalize(), perp = M.clone().sub(R); perp.addScaledVector(u, -perp.dot(u)).normalize(); const nrm = V().crossVectors(u, perp), un = (a, c) => frame(c.clone().sub(a).normalize(), nrm, Q()).invert(); return { f, s, fr, b, k: K[f + 'x'], a: R.distanceTo(M), c: M.distanceTo(A), m: A.distanceTo(sole), u1: un(R, M), u2: un(M, A), u3: un(A, sole), nrm: V(), end: V(), ball: V() }; });
  const tailAt = Array.from({ length: TAIL.n + 1 }, () => V()), live = { time: 0, gaze: { yaw: 0, pitch: 0, roll: 0 }, ears: [0, 0], breath: 0, edge: [1, 0, 0.1] };
  function apply(P) {
    const v = (k) => P[K[k]], hips = BONE.hips; bend(q[hips], v('hp'), v('hw'), v('hr')); p[hips].set(v('hx'), v('hy'), v('hz'));
    ['loin', 'back', 'chest'].forEach((name, i) => { const b = BONE[name], a = b - 1; p[b].copy(J[b]).sub(J[a]).applyQuaternion(q[a]).add(p[a]); q[b].copy(q[a]).multiply(bend(tq, v('s' + (i + 1)), v('y' + (i + 1)), v('r' + (i + 1)))); });
    // Neck and head: carried by the chest, but turned towards what the cat looks at
    const c = BONE.chest, nk = BONE.neck, hd = BONE.head, g = live.gaze, w = v('gz'); q[nk].copy(q[c]).multiply(bend(tq, v('np'), v('ny'), v('nr'))); tr.copy(q[nk]).multiply(bend(tq, v('dp'), v('dy'), v('dr'))); bend(tq, g.pitch, g.yaw, g.roll); q[hd].copy(tr).slerp(tq, w); tq.copy(tr).invert().premultiply(q[hd]); tr.identity().slerp(tq, 0.42); q[nk].premultiply(tr);
    p[nk].copy(J[nk]).sub(J[c]).applyQuaternion(q[c]).add(p[c]); p[hd].copy(J[hd]).sub(J[nk]).multiplyScalar(0.88).applyQuaternion(q[nk]).add(p[nk]);
    // Tail: rises from the hips, follows with a wave, and never sinks into what it lies on
    let pt = p[hips], qt = q[hips], from_ = J[hips]; const wag = v('wag'), E = live.edge, over = v('hang') > 0.5, floor = 0.013; for (let i = 0; i < TAIL.n; i++) { const b = BONE['tail' + i], tip = Math.max(0, i - TAIL.n * 0.55) / (TAIL.n * 0.45), sway = wag * (0.16 * Math.sin(live.time * 1.9 - i * 0.75) + tip * 0.4 * Math.sin(live.time * 3.3 - i * 0.9)); p[b].copy(J[b]).sub(from_).applyQuaternion(qt).add(pt); q[b].copy(qt).multiply(tq.setFromEuler(e.set(i ? v('tc') + tip * v('ts') : v('tp'), (i ? v('ty') : v('tw')) + sway, 0))); t0.set(0, 0, -1).applyQuaternion(q[b]); const y = p[b].y + t0.y * TAIL.len; if (over && p[b].x * E[0] + p[b].z * E[1] > E[2] - 0.006) { const out = 0.1 + tip * (0.28 + 0.25 * Math.sin(live.time * 1.3)), side = wag * 0.5 * Math.sin(live.time * 2.1 - i * 0.5) * (0.3 + tip); t2.set(-E[0] * out + E[1] * side, 1, -E[1] * out - E[0] * side).normalize(); t3.set(E[1], 0, -E[0]).addScaledVector(t2, -(E[1] * t2.x - E[0] * t2.z)).normalize(); q[b].setFromRotationMatrix(basis.makeBasis(t3, t4.crossVectors(t2, t3), t2)); } else if (y < floor) { t1.copy(t0); t1.y = clamp((floor - p[b].y) / TAIL.len, -1, 1); const flat = Math.hypot(t0.x, t0.z) || 1e-3, k = Math.sqrt(1 - t1.y * t1.y) / flat; t1.x *= k; t1.z *= k; t3.crossVectors(Y, t2.copy(t1).negate()).normalize(); if (t3.lengthSq() > 0.5) q[b].setFromRotationMatrix(basis.makeBasis(t3, t4.crossVectors(t2, t3), t2)); } pt = p[b]; qt = q[b]; from_ = J[b]; tailAt[i].copy(p[b]); }
    tailAt[TAIL.n].set(0, 0, -TAIL.len).applyQuaternion(qt).add(pt);
    for (const L of legs) {
      const [b0, b1, b2, b3, b4] = L.b, up = L.fr ? c : hips, x = P[L.k], y = P[L.k + 1], z = P[L.k + 2], steep = P[L.k + 3], round = P[L.k + 4]; if (L.fr) { q[b0].copy(q[c]); p[b0].copy(J[b0]).sub(J[c]); p[b0].z += clamp((z - 0.109) * 0.16, -0.012, 0.016); p[b0].applyQuaternion(q[c]).add(p[c]); p[b1].copy(J[b1]).sub(J[b0]).applyQuaternion(q[b0]).add(p[b0]); } else p[b1].copy(J[b1]).sub(J[hips]).applyQuaternion(q[hips]).add(p[hips]);
      L.ball.set(x, y, z); t0.set(-Math.sin(round) * Math.cos(steep), Math.sin(steep), -Math.cos(round) * Math.cos(steep)).multiplyScalar(L.m).add(L.ball); const R = p[b1]; t1.copy(t0).sub(R); const far = t1.length(), d = clamp(far, Math.abs(L.a - L.c) + 0.004, (L.a + L.c) * 0.998); t1.divideScalar(far); t0.copy(R).addScaledVector(t1, d);       // t1: towards the wrist or heel
      if (L.fr) t2.set(L.s * 0.05, -0.1, -1); else t2.set(L.s * 0.3, 0.15, 1); t2.applyQuaternion(q[up]).addScaledVector(t1, -t2.dot(t1)).normalize(); const ca = clamp((L.a * L.a + d * d - L.c * L.c) / (2 * L.a * d), -1, 1), sa = Math.sqrt(1 - ca * ca); L.nrm.crossVectors(t1, t2); p[b2].copy(R).addScaledVector(t1, L.a * ca).addScaledVector(t2, L.a * sa); p[b3].copy(t0);
      frame(t2.copy(p[b2]).sub(R).normalize(), L.nrm, q[b1]).multiply(L.u1); frame(t2.copy(p[b3]).sub(p[b2]).normalize(), L.nrm, q[b2]).multiply(L.u2);
      t2.copy(L.ball).sub(p[b3]); const l = t2.length(); t2.divideScalar(l || 1); if (l > L.m * 1.002) L.ball.copy(p[b3]).addScaledVector(t2, L.m); frame(t2, L.nrm, q[b3]).multiply(L.u3); p[b4].copy(L.ball); const lift = clamp((y - 0.02) * 14, 0, 1) * (L.fr ? 1.0 : 0.7); q[b4].setFromEuler(e.set(lift, round, 0)); if (steep > 1.9) q[b4].slerp(q[b3], clamp((steep - 1.9) * 2, 0, 1));
    }
    for (const [i, s] of [[BONE.earL, 1], [BONE.earR, -1]]) { p[i].copy(J[i]).sub(J[hd]).multiplyScalar(HEAD).applyQuaternion(q[hd]).add(p[hd]); const back = clamp(v('ear') + live.ears[s > 0 ? 0 : 1], -0.4, 1); q[i].copy(q[hd]).multiply(tq.setFromEuler(e.set(-0.35 * back, s * 0.9 * back, -s * 0.4 * back))); }
    for (let i = 0; i < BONES.length; i++) { const big = i === hd || i === BONE.earL || i === BONE.earR; mats[i].compose(p[i], q[i], big ? hs : one).multiply(inv.makeTranslation(-J[i].x, -J[i].y, -J[i].z)); }
    head.matrix.copy(mats[hd]); neck.matrix.copy(mats[nk]); own.uBreath.value = live.breath;
  }
  const M = new THREE.Matrix4(), put = (i, v, r) => { t0.copy(v).applyMatrix4(M); balls[i].set(t0.x, t0.y, t0.z, r * BIG); };
  function settle(ground, high) { // after the group has its place: where its body is, for the shadow and for a stroking hand
    root.updateMatrixWorld(true); M.copy(root.matrixWorld); let i = 0; for (const [b, r, dy] of [['hips', 0.056, -0.02], ['loin', 0.052, -0.022], ['back', 0.052, -0.022], ['chest', 0.056, -0.02], ['neck', 0.046, -0.012]]) put(i++, t1.set(0, dy, 0).applyQuaternion(q[BONE[b]]).add(p[BONE[b]]), r); put(i++, t1.set(0, 0.02, 0.03).applyQuaternion(q[BONE.head]).add(p[BONE.head]), 0.043);
    for (const L of legs) { put(i++, t1.copy(p[L.b[2]]).lerp(p[L.b[1]], 0.25), L.fr ? 0.021 : 0.03); put(i++, L.ball, 0.0135); put(i++, t1.copy(p[L.b[3]]).lerp(p[L.b[2]], 0.4), 0.0145); } put(i++, tailAt[3], 0.013); put(i++, tailAt[7], 0.012);
    { const sun = shared.uSunDir.value; across.value.crossVectors(sun, Math.abs(sun.y) > 0.99 ? X : Y).normalize(); along.value.crossVectors(across.value, sun); let k = 0; const line = (a, b, ra, rb) => { t0.copy(a).applyMatrix4(M); t1.copy(b).applyMatrix4(M); segs[k].set(t0.dot(across.value), t0.dot(along.value), t1.dot(across.value), t1.dot(along.value)); fat[k++].set(ra * BIG, rb * BIG); }, P_ = (n) => p[BONE[n]], low = (n, dy, o) => o.set(0, dy, 0).applyQuaternion(q[BONE[n]]).add(P_(n)), a = V(), b = V();
      line(low('hips', -0.018, a), low('back', -0.02, b), 0.056, 0.05); line(low('back', -0.02, a), low('chest', -0.018, b), 0.05, 0.056); line(P_('neck'), P_('head'), 0.047, 0.04); line(a.set(0, 0.028, 0.005).applyQuaternion(q[BONE.head]).add(P_('head')), b.set(0, 0.012, 0.06).applyQuaternion(q[BONE.head]).add(P_('head')), 0.044, 0.02); for (const s of ['earL', 'earR']) line(P_(s), b.set(s === 'earL' ? 0.012 : -0.012, 0.036, 0).applyQuaternion(q[BONE[s]]).add(P_(s)), 0.02, 0.003); for (const [i, j] of [[0, 3], [3, 5], [5, 7]]) line(tailAt[i], tailAt[j], 0.016, 0.014); line(tailAt[7], tailAt[8], 0.014, 0.012); for (const L of legs) { line(p[L.b[1]], p[L.b[2]], L.fr ? 0.03 : 0.045, L.fr ? 0.019 : 0.024); line(p[L.b[2]], p[L.b[3]], L.fr ? 0.018 : 0.022, 0.012); } line(legs[0].ball, legs[0].ball, 0.014, 0.014); }
    own.uGround.value = ground; shadow.position.set(balls[2].x, ground + 0.004, balls[2].z); near.value = high; shadow.visible = root.visible && high > 0.02; }
  return {
    root, shadow, balls, live, lid, wide, look, clip: clip.value, apply, settle, shiny, headAt: (out) => out.copy(p[BONE.head]).applyMatrix4(root.matrixWorld), headPose: p[BONE.head],
    detail(far, headset) { const n = far < 0.9 ? (headset ? 5 : MOST) : far < 1.8 ? (headset ? 4 : 6) : far < 3 ? 4 : far < 6 ? 3 : 2; fur.geometry = far < 2.6 ? close : afar; fur.geometry.instanceCount = n; own.uLayers.value = n; head.whisk.visible = far < 3; },
    light(room, level) { for (const m of shiny) { if (m.envMap !== room) { m.envMap = room; m.needsUpdate = true; } m.envMapIntensity = level; } }
  };
}
