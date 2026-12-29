// Shows one hall of the gallery. Its shapes and its light were worked out beforehand (see halls/), so the headset
// only has to draw them: each part is one draw, with its light already stored in its points.
import * as THREE from 'three';
import { SKIES, DAYMAX, BARS, holes, limestone, sunShadows, freshen, isSky, dust } from './sky.js';
import { glass, backdrop, valley, birds } from './outside.js';
import { garden } from './garden.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const shared = {                              // values every material reads
  uHouse: { value: 1 }, uRoom: { value: null }, uEye: { value: V(0, 2, 0) }, uMin: { value: V(0, 0, 0) }, uMax: { value: V(0, 0, 0) }, uShine: { value: 0 }, uBoost: { value: 1 },
  uTime: { value: 0 }, tHigh: { value: null }, tSide: { value: null }, tLand: { value: null }, tSun: { value: null }, uSunAt: { value: new THREE.Matrix4() }, uSunDir: { value: V(0, 1, 0) }, uSun: { value: V(0, 0, 0) }, tFloor: { value: null }, uFloor: { value: new THREE.Vector4() }, uLamp: { value: 0.8 }, uDaylight: { value: 1 }, uWas: { value: 1 }
};

const VERT = `
attribute vec4 aPos, aLight, aAux, aDay; attribute vec2 aNor, aUv;
uniform vec3 uLo, uSize, uSunDir; uniform vec4 uUv; uniform mat4 uSunAt;
varying vec3 vP, vN, vE, vD; varying vec2 vUv; varying vec2 vAge; varying vec4 vDay; varying vec3 vS;
vec3 open(vec2 e) { vec3 v = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (v.z < 0.0) v.xy = (1.0 - abs(v.yx)) * vec2(v.x < 0.0 ? -1.0 : 1.0, v.y < 0.0 ? -1.0 : 1.0); return normalize(v); }
void main() {
  vP = uLo + aPos.xyz * uSize; vN = open(aNor); vUv = uUv.xy + aUv * uUv.zw; vE = aLight.xyz * aLight.xyz * 8.0; vAge = aAux.xy; vD = open(aAux.zw * 2.0079 - 1.0079);
  vDay = vec4(aDay.rgb * aDay.rgb * ${DAYMAX.toFixed(1)}, aDay.a); vS = (uSunAt * vec4(vP + vN * 0.025 + uSunDir * 0.012, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;
const FRAG = `
varying vec3 vP, vN, vE, vD; varying vec2 vUv; varying vec2 vAge; varying vec4 vDay; varying vec3 vS;
uniform vec3 uSun, uSunDir; uniform float uLamp, uDaylight, uWas; uniform highp sampler2DShadow tSun; uniform sampler2D tFloor; uniform vec4 uFloor;
uniform vec3 uColor, uGlow, uSoot, uEye, uMin, uMax; uniform vec4 uPolish; uniform float uHouse, uShine, uBump, uGrime, uBoost;
uniform sampler2D tMap, tRelief; uniform samplerCube uRoom;
#ifdef VEIN
// White marble: soft clouds, with thin grey veins that wander and fade
float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vs(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 marble(vec3 c) { vec3 p = vP * 2.1 + 31.0; float a = vs(p), b = vs(p * 2.3 + 7.0), d = vs(p * 6.1 + 3.0), w = a * 0.56 + b * 0.3 + d * 0.14, v = abs(w - 0.5), far = clamp(length(fwidth(vP)) * 60.0, 0.0, 1.0); float thin = (1.0 - smoothstep(0.0, mix(0.012, 0.04, far), v)) * smoothstep(0.35, 0.65, b) * mix(1.0, 0.4, far), haze = 1.0 - smoothstep(0.0, 0.13, v); return c * (0.93 + 0.12 * d) * mix(vec3(1.0), vec3(0.56, 0.58, 0.62), clamp(thin * 0.75 + haze * 0.2, 0.0, 1.0) * float(VEIN) * 0.01); }
#endif
vec3 room(vec3 r, float lod) {                       // the hall itself, seen in the polish, lined up with the real walls
  vec3 a = (uMax - vP) / r, b = (uMin - vP) / r, m = max(a, b); float t = max(0.0, min(m.x, min(m.y, m.z)));
  return textureLod(uRoom, vP + r * t - uEye, lod).rgb * (uHouse + 0.03) / (uWas + 0.03);      // fades along with the lights until it is drawn again
}
float sunny(vec3 s) {                                // four soft looks at the sun's own picture of the hall: the edge of a sunbeam is about a hand's breadth of blur
  const float r = 0.0003; return 0.25 * (texture(tSun, s + vec3(r, r * 0.4, 0.0)) + texture(tSun, s + vec3(-r * 0.4, r, 0.0)) + texture(tSun, s + vec3(-r, -r * 0.4, 0.0)) + texture(tSun, s + vec3(r * 0.4, -r, 0.0)));
}
void main() {
  #ifdef CUT
    vec2 gap = vec2(0.06, 0.0); if (isOpen(vP) || isOpen(vP + gap.yxy) || isOpen(vP - gap.yxy) || isOpen(vP + gap.yyx) || isOpen(vP - gap.yyx)) discard;      // a little wider than the glass, for looking through it at a slant
  #endif
  vec3 base = uColor;
  #ifdef MAP
    base *= texture2D(tMap, vUv).rgb;
  #endif
  #ifdef VEIN
    base = marble(base);
  #endif
  #ifdef GLOWING
    gl_FragColor = vec4(base * uBoost, 1.0);
  #else
    vec3 g = normalize(vN), n = g, see = normalize(cameraPosition - vP); float rough = uPolish.x, metal = uPolish.y;
    #ifdef TWO
      if (dot(g, see) < -0.15) { g = -g; n = g; }
    #endif
    #ifdef RELIEF
      vec4 q = texture2D(tRelief, vUv); rough *= q.z; metal *= q.w; vec2 s = (q.xy * 2.0 - 1.0) * uBump;
      vec3 px = dFdx(vP), py = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv); vec3 cx = cross(py, g), cy = cross(g, px), t = cx * ux.x + cy * uy.x, b = cx * ux.y + cy * uy.y; float tt = dot(t, t), bb = dot(b, b), k = max(tt, bb); s *= smoothstep(0.02, 0.2, min(tt, bb) / max(k, 1e-30));   // no grain where it would be stretched along a moulding
     
      if (k > 0.0) n = normalize(g * sqrt(max(0.05, 1.0 - dot(s, s))) + (t * s.x + b * s.y) * inversesqrt(k));
    #endif
    float dirt = clamp(smoothstep(0.3, 0.95, vAge.x) * uGrime, 0.0, 0.9); base = mix(base, uSoot, dirt); rough = clamp(rough + dirt * 0.3, 0.1, 1.0); metal *= 1.0 - 0.6 * dirt;
    vec3 dn = dFdx(n), dm = dFdy(n); rough = min(1.0, sqrt(rough * rough + min(0.35, 0.6 * (dot(dn, dn) + dot(dm, dm)))));   // fine relief seen from afar goes soft, not sparkly
    float noon = clamp((uHouse - 0.12) / 0.88, 0.0, 1.0); vec4 sky = vDay;
    #ifdef FLOOR
      sky = texture2D(tFloor, (vP.xz - uFloor.xy) * uFloor.zw); sky.rgb *= sky.rgb * ${DAYMAX.toFixed(1)};
    #endif
    vec3 d = normalize(vD), e = vE * mix(uHouse, 1.0, vAge.y) * uLamp * mix(0.45, 1.0, sky.a); e *= 1.14 * clamp((0.3 + 0.7 * max(0.0, dot(n, d))) / (0.3 + 0.7 * max(0.0, dot(g, d))), 0.2, 1.8);
    e += sky.rgb * uDaylight * noon * clamp(1.0 + 0.9 * (n.y - g.y), 0.4, 1.6);
    float nv = clamp(dot(n, see), 0.0, 1.0); vec3 r = reflect(-see, n);
    vec4 q0 = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float a4 = min(q0.x * q0.x, exp2(-9.28 * nv)) * q0.x + q0.y; vec2 ab = vec2(-1.04, 1.04) * a4 + q0.zw;
    vec3 f0 = mix(vec3(0.04), base, metal); float lit = clamp(dot(e, vec3(0.3, 0.59, 0.11)) * 2.4 + 0.25, 0.0, 1.0) * (1.0 - 0.7 * smoothstep(0.3, 1.0, vAge.x));
    vec3 c = base * (1.0 - metal * 0.6) * e; float a2 = max(0.012, rough * rough * rough * rough), nh = max(0.0, dot(n, normalize(d + see))), w = nh * nh * (a2 - 1.0) + 1.0;
    c += f0 * e * min(3.0, a2 / (w * w) * 0.25 / max(0.3, rough)) * uPolish.z * step(0.0, dot(g, d));                           // the nearest lamp catching carved edges
    float su = dot(n, uSunDir); if (su > 0.0 && dot(g, uSunDir) > 0.0 && noon > 0.0) {      // sunlight
      float on = sunny(vS) * noon; if (on > 0.0) { float sh = max(0.0, dot(n, normalize(uSunDir + see))), v = sh * sh * (a2 - 1.0) + 1.0; c += uSun * su * on * (base * (1.0 - metal * 0.75) + f0 * min(4.0, a2 / (v * v) * 0.25 / max(0.25, rough))); }
    }
    #ifdef FLOOR
      float f = uPolish.w * (0.1 + 0.9 * pow(1.0 - clamp(dot(g, see), 0.0, 1.0), 3.0)) * (1.0 - smoothstep(0.35, 0.8, rough) * 0.75); vec3 rf = reflect(-see, normalize(mix(g, n, 0.12)));
      c = mix(c, min(room(rf, 1.6 + rough * 3.0), vec3(1.1)), clamp(f, 0.0, 0.8) * uShine);
    #else
      c += min(room(r, 1.0 + rough * 5.5), vec3(9.0)) * (f0 * ab.x + ab.y) * uPolish.z * lit * uShine;
    #endif
    #ifdef GLOWMAP
      c += texture2D(tMap, vUv).rgb * uGlow * uBoost * mix(0.35, 1.0, uHouse);
    #else
      c += uGlow;
    #endif
    gl_FragColor = vec4(c, 1.0);
  #endif
  #ifndef RAW
    #include <tonemapping_fragment>
  #endif
  #include <colorspace_fragment>
}`;
// Paintings are shown in their own true colours, with only the soft fall of their lamp across them.
const ART = `varying vec3 vE; varying vec2 vUv; uniform sampler2D tMap; void main() { gl_FragColor = vec4(texture2D(tMap, vUv).rgb * (0.8 + 0.2 * clamp(sqrt(vE.x / 8.0), 0.0, 1.0)), 1.0);
#include <colorspace_fragment>
}`;
const SOOT = { gold: [[0.05, 0.022, 0.008], 0.8], silver: [[0.012, 0.011, 0.009], 1.0], stone: [[0.03, 0.024, 0.016], 0.8], wood: [[0.006, 0.004, 0.003], 0.8], velvet: [[0.004, 0.0005, 0.001], 0.6] };

const loader = new THREE.TextureLoader(), pictures = new Map();
function picture(url, art) {
  if (!pictures.has(url)) pictures.set(url, loader.loadAsync(url).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = art ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = art ? 16 : 8; return t; }));
  return pictures.get(url);
}
// Relief pictures hold four grey tiles; this puts them back into one texture with smooth smaller copies.
let joiner = null; const reliefs = new Map();
function relief(renderer, url) {
  if (!reliefs.has(url)) reliefs.set(url, loader.loadAsync(url).then((t) => {
    t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; const w = t.image.width / 2, h = t.image.height / 2;
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
    if (!joiner) { joiner = { scene: new THREE.Scene(), cam: new THREE.Camera(), m: new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 q; uniform sampler2D t; void main() { vec2 a = q * 0.5; gl_FragColor = vec4(texture2D(t, a + vec2(0.0, 0.5)).g, texture2D(t, a + 0.5).g, texture2D(t, a).g, texture2D(t, a + vec2(0.5, 0.0)).g); }' }) }; const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), joiner.m); quad.frustumCulled = false; joiner.scene.add(quad); }
    joiner.m.uniforms.t.value = t; const xr = renderer.xr.enabled, old = renderer.getRenderTarget(); renderer.xr.enabled = false; renderer.setRenderTarget(rt); renderer.render(joiner.scene, joiner.cam); renderer.setRenderTarget(old); renderer.xr.enabled = xr; t.dispose(); return rt;
  }));
  return reliefs.get(url);
}

// The wall runs on behind the windows. These are its triangles that reach into an opening: they are drawn apart, with the opening left out of them,
// so that the garden outside can be seen (and the rest of the wall stays quick to draw).
function reaching(m, pos, ix, S) {
  const panes = S.holes.filter((h) => h.x !== undefined && m.lo[0] <= -6.495 && m.lo[0] + m.sz[0] >= 6.495), inside = [], rest = []; if (!panes.length) return null; const at = (i, k) => m.lo[k] + pos[i * 4 + k] / 65535 * m.sz[k];
  for (let t = 0; t < ix.length; t += 3) { const v = [ix[t], ix[t + 1], ix[t + 2]], x = v.map((i) => at(i, 0)), y = v.map((i) => at(i, 1)), z = v.map((i) => at(i, 2)); const hit = x.every((a) => Math.abs(a) > 6.494 && Math.abs(a) < 6.53) && panes.some((h) => Math.sign(h.x) === Math.sign(x[0]) && Math.max(...y) > h.y0 && Math.min(...y) < h.y1 && Math.max(...z) > h.z - h.w && Math.min(...z) < h.z + h.w); (hit ? inside : rest).push(...v); }
  return inside.length ? { inside: new ix.constructor(inside), rest: new ix.constructor(rest) } : null;
}

// The panes of the windows are left out: the valley stands behind them for itself (see backdrop in outside.js). The glass of a roof stays.
function above(m, pos, ix) { if (!isSky(m)) return ix; const keep = []; for (let t = 0; t < ix.length; t += 3) if (m.lo[1] + pos[ix[t] * 4 + 1] / 65535 * m.sz[1] >= 5) keep.push(ix[t], ix[t + 1], ix[t + 2]); return new ix.constructor(keep); }

const files = new Map();
const unzip = (r) => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
export function fetchHall(id, how = {}) {                       // also used to fetch the next hall ahead of time
  if (!files.has(id)) files.set(id, Promise.all([fetch('halls/' + id + '.json', how).then((r) => { if (!r.ok) throw new Error('hall ' + id + ' is missing'); return r.json(); }), fetch('halls/' + id + '.bin', how).then((r) => { if (!r.ok) throw new Error('hall ' + id + ' is missing'); return unzip(r); }), fetch('halls/' + id + '-day.bin', how).then((r) => { if (!r.ok) throw new Error('daylight ' + id + ' is missing'); return unzip(r); })]).catch((e) => { files.delete(id); throw e; }));
  return files.get(id);
}
// Just after a hall has changed, a browser may still hold some of its old files, which do not fit the new ones. Then all three are fetched afresh.
const drawn = (m) => !(m.map && Math.abs(m.sz[1] - 0.17) < 0.002);      // all but the first, flat nameplates: labels.js makes better ones
const fit = ([info, bin, day]) => new DataView(day).getUint32(0, true) === info.mats.filter(drawn).reduce((a, m) => a + m.n, 0) && info.mats.every((m) => m.v + m.n * 24 <= bin.byteLength && m.i + m.t * (m.big ? 4 : 2) <= bin.byteLength);
async function freshHall(id) { const got = await fetchHall(id).catch(() => null); if (got && fit(got)) return got; files.delete(id); return fetchHall(id, { cache: 'reload' }); }
const haloMap = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,205,120,0.9)'); r.addColorStop(0.18, 'rgba(255,170,80,0.34)'); r.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();

const BENCHES = { gospel: [[-1.5, -11], [1.5, -11]], judgement: [[0, -7], [0, -15]], salon: [[0, -7], [0, -15]] };
export async function openHall(id, renderer, onProgress) {
  const step = (f) => onProgress && onProgress(f); step(0.02);
  const [info, bin, day] = await freshHall(id); step(0.25); info.mats = info.mats.filter(drawn);
  info.mats.forEach(freshen); const H = new DataView(day), points = H.getUint32(0, true), fw = H.getUint32(4, true), fh = H.getUint32(8, true), S = SKIES[id]; let from = 32; if (points !== info.mats.reduce((a, m) => a + m.n, 0)) throw new Error('daylight ' + id + ' does not fit the hall: run tools/daylight.html');
  const urls = new Set(), wait = []; let got = 0; const tick = (p) => p.then((v) => { got++; step(0.25 + 0.7 * got / wait.length); return v; });
  info.mats.forEach((m) => { if (m.kind === 'art') urls.add('art/' + m.work + '.jpg'); if (m.map && !isSky(m) && !m.map.startsWith('agedstone')) urls.add('halls/' + m.map); }); const tex = {}, rel = {};
  urls.forEach((u) => wait.push(tick(picture(u, u.startsWith('art/'))).then((t) => { tex[u] = t; }))); new Set(info.mats.map((m) => m.relief).filter(Boolean)).forEach((u) => wait.push(tick(relief(renderer, 'halls/' + u)).then((t) => { rel[u] = t.texture; })));
  const out = {}; for (const [k, make] of [['tHigh', () => relief(renderer, 'halls/outside-high.webp').then((t) => t.texture)], ...(id === 'entrance' ? [['tSide', () => relief(renderer, 'halls/outside-side.webp').then((t) => t.texture)], ['tLand', () => valley('halls/outside-lake.webp')], ['sprigs', () => valley('halls/garden.webp')], ['lawn', () => valley('halls/lawn.webp')], ['book', () => fetch('halls/garden.json').then((r) => { if (!r.ok) throw new Error('garden is missing'); return r.json(); })]] : [])]) wait.push(tick(make()).then((t) => { out[k] = t; }));      // what lies outside: see outside.js
  await Promise.all(wait);

  const open = (mat) => { const n = mat.clone(); n.uniforms = mat.uniforms; n.defines = Object.assign({ CUT: 1 }, mat.defines); n.fragmentShader = "varying vec3 vP;\n" + BARS + holes(id) + mat.fragmentShader.replace("varying vec3 vP, vN", "varying vec3 vN"); mats.push(n); return n; };
  const scene = new THREE.Group(), mats = [], geos = [], stood = [], arts = [], doors = [];
  for (const m of info.mats) {
    const n = m.n, w = new Uint16Array(bin, m.v, n * 12), s = new Int16Array(bin, m.v, n * 12), b = new Uint8Array(bin, m.v, n * 24), pos = new Uint16Array(n * 4), nor = new Int16Array(n * 2), uv = new Uint16Array(n * 2), li = new Uint16Array(n * 4), aux = new Uint8Array(n * 4);
    for (let i = 0, j = 0, k = 0; i < n; i++, j += 12, k += 24) { const f = i * 4, t = i * 2; pos[f] = w[j]; pos[f + 1] = w[j + 1]; pos[f + 2] = w[j + 2]; nor[t] = s[j + 4]; nor[t + 1] = s[j + 5]; uv[t] = w[j + 6]; uv[t + 1] = w[j + 7]; li[f] = w[j + 8]; li[f + 1] = w[j + 9]; li[f + 2] = w[j + 10]; aux[f] = b[k + 6]; aux[f + 1] = b[k + 7]; aux[f + 2] = b[k + 22]; aux[f + 3] = b[k + 23]; }
    const at = { aPos: new THREE.BufferAttribute(pos, 4, true), aNor: new THREE.BufferAttribute(nor, 2, true), aUv: new THREE.BufferAttribute(uv, 2, true), aLight: new THREE.BufferAttribute(li, 4, true), aAux: new THREE.BufferAttribute(aux, 4, true), aDay: new THREE.BufferAttribute(new Uint8Array(day, from, n * 4), 4, true) }, ix = above(m, pos, m.big ? new Uint32Array(bin, m.i, m.t) : new Uint16Array(bin, m.i, m.t));
    const map = m.kind === 'art' ? tex['art/' + m.work + '.jpg'] : m.map ? (m.map.startsWith('agedstone') ? limestone(renderer) : tex['halls/' + m.map] || null) : null, pane = isSky(m), soot = SOOT[m.age] || [[0.02, 0.013, 0.008], 0.6], D = {}; from += n * 4; if (pane) D.SKY = 1;
    if (map) D.MAP = 1; if (m.relief) D.RELIEF = 1; if (m.kind === 'glow') D.GLOWING = 1; if (m.raw) D.RAW = 1; if (m.two) D.TWO = 1; if (m.floor) D.FLOOR = 1; if (m.glowMap) D.GLOWMAP = 1; if (m.vein) D.VEIN = Math.round(m.vein * 100);
    const mat = new THREE.ShaderMaterial({ defines: D, vertexShader: VERT, fragmentShader: m.kind === 'art' ? ART : pane ? glass(S) : FRAG, side: m.two || !m.age ? THREE.DoubleSide : THREE.FrontSide, depthWrite: !pane, uniforms: Object.assign({}, shared, {
      uLo: { value: V(...m.lo) }, uSize: { value: V(...m.sz) }, uUv: { value: new THREE.Vector4(m.ul[0], m.ul[1], m.us[0], m.us[1]) }, tMap: { value: map }, tRelief: { value: m.relief ? rel[m.relief] : null }, uColor: { value: V(...(m.color || [1, 1, 1])) }, uGlow: { value: V(...(m.glow || [0, 0, 0])) },
      uPolish: { value: new THREE.Vector4(m.rough, m.metal, m.env, id === 'entrance' ? 0.6 : 0.75) }, uBump: { value: m.bump || 1 }, uSoot: { value: V(...soot[0]) }, uGrime: { value: soot[1] } }) });
    mats.push(mat);
    for (const c of m.cut || [[0, m.t, ...m.lo.map((v, k) => v + m.sz[k] / 2), Math.hypot(...m.sz) / 2]]) {
      const part = ix.subarray(c[0], c[0] + c[1]), split = pane || m.kind === 'art' ? null : reaching(m, pos, part, S); for (const [list, stuff] of split ? [[split.rest, mat], [split.inside, open(mat)]] : [[part, mat]]) { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setAttribute('position', at.aPos); g.setIndex(new THREE.BufferAttribute(list, 1)); g.boundingSphere = new THREE.Sphere(V(c[2], c[3], c[4]), c[5]);
      const mesh = new THREE.Mesh(g, stuff); mesh.matrixAutoUpdate = false; mesh.renderOrder = pane ? (m.glowMap ? -1 : 1.5) : m.floor ? 2 : m.glowMap ? 3 : m.age ? 0 : 1; mesh.userData.floor = !!m.floor; if (m.prop) stood.push(mesh); geos.push(g); scene.add(mesh); }
    }
  }
  const hit = new THREE.MeshBasicMaterial({ visible: false }), pane = (w, h, x, y, z, nx, nz) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), hit); o.position.set(x + nx * 0.06, y, z + nz * 0.06); o.rotation.y = Math.atan2(nx, nz); scene.add(o); geos.push(o.geometry); return o; };
  for (const a of info.arts) { const o = pane(a.w, a.h, ...a.p, a.n[0], a.n[2]), d = Math.max(2.4, a.h * 1.15, a.w * 0.95); o.userData = { title: a.title, view: { x: a.p[0] + a.n[0] * d, z: a.p[2] + a.n[2] * d, yaw: Math.atan2(a.n[0], a.n[2]) } }; arts.push(o); }
  for (const d of info.doors) { const o = pane(d.w, d.h, d.x, d.h / 2, d.z, 0, 1); o.userData = { door: d }; doors.push(o); }
  // Benches to sit on: each runs from front to back, 64 cm wide
  const seats = (BENCHES[id] || []).map(([x, z]) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.62, 2.28), hit); o.position.set(x, 0.31, z); o.userData.seat = { x, z }; scene.add(o); geos.push(o.geometry); return o; });
  const glows = info.halos.map(([x, y, z, k, a]) => { const m = new THREE.SpriteMaterial({ map: haloMap, blending: THREE.AdditiveBlending, depthWrite: false, opacity: a * 0.8, toneMapped: false }), o = new THREE.Sprite(m); o.position.set(x, y, z); o.scale.setScalar(k); o.renderOrder = 6; o.userData.a = a * 0.8; mats.push(m); scene.add(o); return o; });

  // ---------- The hall seen in its own polish ----------
  const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), eye = V(...info.eye), cam = new THREE.CubeCamera(0.1, 80, cube); cam.position.copy(eye);
  function use() { shared.uEye.value.copy(eye); shared.uMin.value.set(-info.W / 2, 0, -info.L); shared.uMax.value.set(info.W / 2, info.H + 0.2, info.zF); Object.assign(shared.tHigh, { value: out.tHigh }); shared.tSide.value = out.tSide || null; shared.tLand.value = out.tLand || null; shared.tSun.value = shadows.map; shared.uSunAt.value.copy(shadows.matrix); shared.uSunDir.value.copy(S.dir); shared.uSun.value.set(...S.sun); shared.tFloor.value = ground; shared.uFloor.value.set(H.getFloat32(12, true), H.getFloat32(16, true), 1 / (fw * H.getFloat32(20, true)), 1 / (fh * H.getFloat32(20, true))); }
  // ---------- Daylight ----------
  const shadows = sunShadows(renderer, id, info), ground = new THREE.DataTexture(new Uint8Array(day, from, fw * fh * 4), fw, fh); ground.magFilter = ground.minFilter = THREE.LinearFilter; ground.needsUpdate = true; let shaded = false; const motes = dust(S, info, shared); scene.add(motes); const flocks = birds(S, id, info, shared); scene.add(flocks); const yard = out.sprigs ? garden(S, { ...out, stones: limestone(renderer) }, shared) : null; if (yard) scene.add(yard.group); const far = out.tLand ? backdrop(S, shared) : null; if (far) scene.add(far);
  function shade(all) { shaded = true; shadows.draw(all); }                            // everything standing in the hall casts its shadow in the sun
  function reflect(all) {                             // drawn once, and again when the lights change
    use(); if (!shaded) shade(all); const xr = renderer.xr.enabled, tone = renderer.toneMapping; renderer.xr.enabled = false; renderer.toneMapping = THREE.NoToneMapping; const shine = shared.uShine.value; shared.uShine.value = 0; shared.uBoost.value = 2.4; shared.uRoom.value = null; motes.visible = flocks.visible = false; stood.forEach((o) => { o.visible = false; }); glows.forEach((g) => { g.visible = false; });
    cam.update(renderer, all); shared.uWas.value = shared.uHouse.value; motes.visible = flocks.visible = true; stood.forEach((o) => { o.visible = true; }); glows.forEach((g) => { g.visible = true; }); shared.uBoost.value = 1; shared.uShine.value = 1; shared.uRoom.value = cube.texture; renderer.xr.enabled = xr; renderer.toneMapping = tone;
  }

  // ---------- Where there is floor to stand on ----------
  const P = info.walk, solid = new Uint8Array(P.w * P.h); for (let i = 0; i < solid.length; i++) solid[i] = parseInt(P.bits[i >> 2], 16) >> (i & 3) & 1;
  const R = 2.8, free = new Uint8Array(solid.length).fill(1), edge = Math.ceil(0.28 / P.S); for (let z = 0; z < P.h; z++) for (let x = 0; x < P.w; x++) { if (x < edge || z < edge || x >= P.w - edge || z >= P.h - edge) { free[z * P.w + x] = 0; continue; } for (let a = -3; a <= 3 && free[z * P.w + x]; a++) for (let c = -3; c <= 3; c++) if (a * a + c * c <= R * R && solid[(z + a) * P.w + x + c]) { free[z * P.w + x] = 0; break; } }
  const cell = (x, z) => { const i = Math.floor((x - P.x0) / P.S), j = Math.floor((z - P.z0) / P.S); return i < 0 || j < 0 || i >= P.w || j >= P.h ? -1 : j * P.w + i; };
  const home = { x: 0, z: info.zF - 1.7, yaw: 0 }, ok = new Uint8Array(free.length), todo = [cell(home.x, home.z)]; ok[todo[0]] = 1; while (todo.length) { const c = todo.pop(); for (const d of [1, -1, P.w, -P.w]) { const e = c + d; if (free[e] && !ok[e]) { ok[e] = 1; todo.push(e); } } }
  const walkable = (x, z) => { const c = cell(x, z); return c >= 0 && ok[c] === 1; }, inside = (x, z) => Math.abs(x) < info.W / 2 && z > -info.L && z < info.zF;
  function nearest(x, z) { if (walkable(x, z)) return { x, z }; let best = null, bd = 1e9; for (let c = 0; c < ok.length; c++) if (ok[c]) { const X = P.x0 + (c % P.w + 0.5) * P.S, Z = P.z0 + (Math.floor(c / P.w) + 0.5) * P.S, d = (X - x) ** 2 + (Z - z) ** 2; if (d < bd) { bd = d; best = { x: X, z: Z }; } } return best; }
  const block = (f) => { for (let c = 0; c < ok.length; c++) if (ok[c] && f(P.x0 + (c % P.w + 0.5) * P.S, P.z0 + (Math.floor(c / P.w) + 0.5) * P.S)) ok[c] = 0; };      // something has been stood here
  step(1);
  return { id, info, scene, arts, doors, seats, glows, home, walkable, inside, nearest, block, room: cube.texture, reflect, shade, use, watch(camera) { if (yard) yard.watch(camera); }, close() { if (out.tLand) out.tLand.dispose(); if (yard) yard.close(); if (far) { far.geometry.dispose(); far.material.dispose(); } flocks.geometry.dispose(); flocks.material.dispose(); shadows.close(); ground.dispose(); motes.geometry.dispose(); motes.material.dispose(); geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); cube.texture.dispose(); cube.dispose(); pictures.forEach((p, k) => p.then((t) => t.dispose())); } };
}
