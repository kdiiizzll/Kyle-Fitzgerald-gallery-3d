// The fountain in the Entrance Hall: its water, its verse and its sound. Its stone belongs to the hall itself (halls/entrance.bin), so that the hall's light falls on it.
import * as THREE from 'three';
import { music } from './music.js';

export const AT = { x: 0, z: -5 };                   // the middle of the hall
const PI = Math.PI, G = 9.81, POOL = 0.43, BOWL = 1.314, LIP = 1.031, JETS = 12;
const FALL = { v: 0.32, t: Math.sqrt(2 * (BOWL - 0.012 - POOL) / G) }, LAND = LIP + FALL.v * FALL.t;      // the sheet of water leaves the bowl at this speed, and comes down here
const JET = { from: 1.5, to: 0.76, y: 0.485, top: 1.83 }, UP = Math.sqrt(2 * G * (JET.top - JET.y)), AIR = UP / G + Math.sqrt(2 * (JET.top - BOWL) / G);

const NOISE = `
float h2(vec2 p) { vec3 a = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
float ns(vec2 p, float wrap) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float x0 = mod(i.x, wrap), x1 = mod(i.x + 1.0, wrap); i.y = mod(i.y, 4096.0); return mix(mix(h2(vec2(x0, i.y)), h2(vec2(x1, i.y)), f.x), mix(h2(vec2(x0, i.y + 1.0)), h2(vec2(x1, i.y + 1.0)), f.x), f.y); }`;
const LIGHT = `
uniform vec3 uEye, uMin, uMax, uSun, uSunDir; uniform float uHouse, uWas, uTime; uniform samplerCube uRoom; uniform highp sampler2DShadow tSun; uniform mat4 uSunAt; varying vec3 vP;
vec3 room(vec3 r, float lod) { vec3 a = (uMax - vP) / r, b = (uMin - vP) / r, m = max(a, b); float t = max(0.0, min(m.x, min(m.y, m.z))); return min(textureLod(uRoom, vP + r * t - uEye, lod).rgb * (uHouse + 0.03) / (uWas + 0.03), vec3(6.0)); }
float sunny(vec3 p) { return texture(tSun, (uSunAt * vec4(p + uSunDir * 0.03, 1.0)).xyz) * clamp((uHouse - 0.12) / 0.88, 0.0, 1.0); }
vec3 around() { return vec3(0.62, 0.585, 0.53) * (0.42 + 0.58 * uHouse); }`;
const END = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
// The surface of the pool and of the bowl. The bottom is worked out from the way each look bends into the water, so nothing has to be drawn twice.
const SURFACE_V = 'varying vec3 vP; varying vec2 vQ; varying float vFlow; attribute float aFlow; uniform vec2 uAt; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vQ = p.xz - uAt; vFlow = aFlow; gl_Position = projectionMatrix * viewMatrix * p; }';
const SURFACE_F = `${NOISE}${LIGHT}
varying vec2 vQ; varying float vFlow; uniform vec4 uPool;      // depth of the water, its outer edge, its inner edge, where water falls into it
vec2 waves(vec2 p, float fine) { float r = length(p), t = uTime; vec2 d = p / max(r, 1e-3), s = vec2(0.0);
  float k = r - uPool.w, a = atan(p.x, p.y), w = abs(k); s += d * sign(k) * cos(w * 46.0 - t * 11.0 + 2.2 * sin(a * 9.0 + t * 1.3) + 1.5 * sin(a * 23.0 - t * 2.1)) * 0.11 * exp(-w * 3.4) * fine;
  s += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 13.0 + t * 2.9) * 0.018 + vec2(-0.5, 0.87) * cos(dot(p, vec2(-0.5, 0.87)) * 19.0 + t * 3.7) * 0.02 + vec2(0.95, -0.31) * cos(dot(p, vec2(0.95, -0.31)) * 27.0 - t * 4.4) * 0.018 * fine + vec2(-0.28, -0.96) * cos(dot(p, vec2(-0.28, -0.96)) * 41.0 + t * 5.6) * 0.016 * fine + vec2(0.45, -0.89) * cos(dot(p, vec2(0.45, -0.89)) * 58.0 - t * 7.0) * 0.013 * fine;
  #ifdef UPPER
    float g = 6.2831853 / ${JETS}.0, b = (floor(a / g) + 0.5) * g; vec2 c = vec2(sin(b), cos(b)) * ${JET.to.toFixed(3)}, e = p - c; float l = length(e); s += e / max(l, 1e-3) * cos(l * 75.0 - t * 17.0 + b * 7.0) * 0.17 * exp(-l * 9.0) * fine;
  #endif
  return s; }
vec3 floorOf(vec2 p, float soft) { float r = length(p);
  #ifdef UPPER
    return vec3(0.74, 0.73, 0.69) * (0.9 + 0.1 * ns(p * 9.0 + 40.0, 4096.0));
  #else
    float a = atan(p.x, p.y) / 6.2831853 + 0.5, ring = floor(r / 0.034), n = floor(6.2831853 * (ring + 0.5)), i = floor(a * n); vec2 f = vec2(fract(a * n), fract(r / 0.034)); float gap = mix(smoothstep(0.0, 0.1, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y))), 0.86, soft), id = mix(h2(vec2(i, ring)), 0.5, soft);
    float star = abs(fract(a * 12.0) - 0.5) * 2.0, ray = smoothstep(0.0, 0.05, star - (r - 0.62) / 0.72); vec3 sea = mix(vec3(0.05, 0.27, 0.33), vec3(0.12, 0.43, 0.46), id), pale = mix(vec3(0.5, 0.62, 0.58), vec3(0.66, 0.72, 0.65), id), gold = mix(vec3(0.62, 0.41, 0.13), vec3(0.8, 0.58, 0.24), id);
    vec3 c = mix(sea, pale, ray * step(r, 1.33)); c = mix(c, gold, step(abs(ring - 40.0), 0.6) + step(abs(ring - 46.0), 0.6)); return c * gap;
  #endif
}
float caustic(vec2 p) { float t = uTime * 0.9; vec2 q = p * 9.0, i = q; float c = 0.0; for (int n = 0; n < 3; n++) { float s = t * (1.0 - 3.0 / float(n + 2)); i = q + vec2(cos(s - i.x) + sin(s + i.y), sin(s - i.y) + cos(s + i.x)); c += 1.0 / length(vec2(q.x / (sin(i.x + s) * 200.0), q.y / (cos(i.y + s) * 200.0)) + 1e-4) * 0.01; } return clamp(pow(abs(1.25 - pow(c / 3.0 + 0.55, 1.4)), 6.0), 0.0, 1.6); }
void main() {
  vec3 see = normalize(cameraPosition - vP); float dot_ = length(fwidth(vQ)), fine = 1.0 - smoothstep(0.015, 0.06, dot_); vec2 s = waves(vQ, fine); vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
  float c = max(0.03, dot(n, see)), F = 0.02 + 0.98 * pow(1.0 - c, 5.0); vec3 down = refract(-see, n, 0.75); float len = uPool.x / max(0.12, -down.y); vec2 q = vQ + down.xz * len; float r = length(q), wall = smoothstep(uPool.y - 0.01, uPool.y + 0.02, r); if (r > uPool.y) q *= uPool.y / r; if (r < uPool.z) { q *= uPool.z / max(r, 1e-3); wall = max(wall, 0.7); }
  float on = sunny(vP); vec3 light = around() * (0.8 + 0.5 * clamp(1.0 - length(vQ) / uPool.y, 0.0, 1.0)), bed = mix(floorOf(q, smoothstep(0.004, 0.02, dot_)), vec3(0.6, 0.6, 0.55), wall); float net = caustic(q);
  bed *= light * (0.78 + 0.5 * net) + uSun * on * uSunDir.y * (0.45 + 1.2 * net); bed *= exp(-vec3(1.5, 0.35, 0.28) * len * 1.3);
  vec3 up = reflect(-see, n); up.y = abs(up.y); vec3 c3 = mix(bed, room(up, 1.2 + dot_ * 20.0), F); vec3 h = normalize(see + uSunDir); c3 += uSun * on * pow(max(0.0, dot(n, h)), 500.0) * 6.0 * fine;
  float R = length(vQ), a = atan(vQ.x, vQ.y) / 6.2831853 + 0.5, k = R - uPool.w, f = ns(vec2(a * 330.0, k * 44.0 - sign(k) * uTime * 2.6), 330.0) * 0.45 + ns(vec2(a * 900.0, k * 120.0 - sign(k) * uTime * 4.7), 900.0) * 0.35 + ns(vec2(a * 2100.0, k * 270.0 + uTime * 5.0), 2100.0) * 0.2, foam = smoothstep(0.36 + abs(k) * 2.3, 0.98 + abs(k) * 2.3, f + 0.2 * exp(-abs(k) * 24.0));
  #ifdef UPPER
    float g = 6.2831853 / ${JETS}.0, b = (floor(atan(vQ.x, vQ.y) / g) + 0.5) * g, l = length(vQ - vec2(sin(b), cos(b)) * ${JET.to.toFixed(3)}); foam = smoothstep(0.5 + l * 5.0, 0.8 + l * 5.0, ns(vQ * 70.0 + vec2(uTime * 3.0, -uTime * 2.0), 4096.0) + 0.25 * exp(-l * 30.0));
  #endif
  c3 = mix(c3, (light * 1.15 + uSun * on * 0.5), foam * 0.72); gl_FragColor = vec4(c3, 1.0);${END}}`;
// Falling water. Every point knows how long ago its water set off, so the pattern is carried down exactly as fast as the water falls, and stretches as it goes.
const FALL_V = 'attribute vec4 aWay; attribute vec2 aCut; uniform float uTime; varying vec3 vP, vN; varying vec4 vWay; varying vec2 vCut; varying float vSun; uniform highp sampler2DShadow tSun; uniform mat4 uSunAt; ' + NOISE + ' void main() { vec3 q = position; float loose = ns(vec2(aWay.z * 17.0, (uTime - aWay.y) * 23.0), 4096.0) - 0.5; q += normal * loose * aCut.y * 0.02 * step(1.5, aWay.w); vec4 p = modelMatrix * vec4(q, 1.0); vP = p.xyz; vN = normal; vWay = aWay; vCut = aCut; vSun = texture(tSun, (uSunAt * vec4(vP, 1.0)).xyz); gl_Position = projectionMatrix * viewMatrix * p; }';
const FALL_F = `${NOISE}${LIGHT}
varying vec3 vN; varying vec4 vWay; varying vec2 vCut; varying float vSun;
float thick(float a, float t) { return ns(vec2(a, t * 5.0 + vWay.z * 31.0), vWay.w > 1.5 ? 8.0 : 300.0) * 0.5 + ns(vec2(a * 3.0, t * 13.0 + vWay.z * 57.0), vWay.w > 1.5 ? 24.0 : 900.0) * 0.5; }
void main() {
  float t = uTime - vWay.y, a = vWay.x, w = thick(a, t), e = thick(a + 0.22, t) - w; vec3 see = normalize(cameraPosition - vP), g = normalize(vN); if (dot(g, see) < 0.0) g = -g; vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), g) + 1e-4), n = normalize(g - side * e * 2.4);
  float body = smoothstep(vCut.x, vCut.x + 0.24, w), c = max(0.0, dot(n, see)), F = 0.03 + 0.97 * pow(1.0 - c, 4.0), white = smoothstep(0.56, 0.86, w + vCut.y * 0.16); float on = vSun * clamp((uHouse - 0.12) / 0.88, 0.0, 1.0);
  vec3 l = around() * 1.12 + uSun * on * 0.55, shine = room(reflect(-see, n), 1.5) * F + uSun * on * pow(max(0.0, dot(n, normalize(see + uSunDir))), 90.0) * 1.6; float cover = body * (0.14 + 0.5 * white + 0.4 * F); if (cover < 0.004) discard;
  gl_FragColor = vec4(l * (0.55 * body * 0.16 + white * body * 0.5) + shine * body, 1.0);${END}
  gl_FragColor.a = cover; gl_FragColor.rgb *= smoothstep(0.0, 0.05, cover); }`;
const DROPS_V = NOISE + ` uniform float uTime, uHigh; uniform vec2 uAt; uniform highp sampler2DShadow tSun; uniform mat4 uSunAt; varying float vA, vSun; attribute vec4 aSeed;
void main() { float life = 0.22 + 0.3 * aSeed.y, n = uTime / life + aSeed.x * 7.0, t = fract(n) * life; vec2 k = vec2(h2(vec2(aSeed.z * 911.0, floor(n))), h2(vec2(aSeed.w * 733.0, floor(n) + 3.0))); float up = 0.5 * ${G} * life, a = k.x * 6.2831853, r = ${LAND.toFixed(3)}, y = ${POOL.toFixed(3)}; if (aSeed.w > 0.72) { a = (floor(k.x * ${JETS}.0) + 0.5) / ${JETS}.0 * 6.2831853; r = ${JET.to.toFixed(3)}; y = ${BOWL.toFixed(3)}; up *= 0.8; }
  float b = k.y * 6.2831853, v = 0.12 + 0.3 * aSeed.z; vec3 p = vec3(sin(a) * r + sin(b) * v * t + uAt.x, y + up * t - 0.5 * ${G} * t * t, cos(a) * r + cos(b) * v * t + uAt.y); vec4 q = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q; float s = uHigh * projectionMatrix[1][1] * (0.004 + 0.005 * aSeed.y) / max(0.2, -q.z); gl_PointSize = clamp(s, 1.0, 16.0); vA = min(1.0, s * s) * smoothstep(0.15, 0.4, -q.z); vSun = texture(tSun, (uSunAt * vec4(p, 1.0)).xyz); }`;
const DROPS_F = LIGHT.replace('varying vec3 vP;', 'varying vec3 vP_;').replace(/vP/g, 'cameraPosition').replace('varying vec3 cameraPosition_;', '') + ' varying float vA, vSun; void main() { vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard; vec3 c = around() * (0.8 + 0.9 * smoothstep(0.55, 0.1, length(d + vec2(0.13, 0.13)))) + uSun * vSun * 0.6 * uHouse; gl_FragColor = vec4(c, vA * 0.62 * smoothstep(1.0, 0.7, r));' + END + '}';

const buffer = (o) => { const g = new THREE.BufferGeometry(); for (const [k, [a, n]] of Object.entries(o)) if (k !== 'index') g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(o.index); return g; };
function disc(r0, r1, y, rings, seg, edge = null) { // flat water; edge: further rings that curl over the lip
  const p = [], f = [], ix = [], line = Array.from({ length: rings + 1 }, (_, i) => [r0 + (r1 - r0) * i / rings, y]).concat(edge || []); line.forEach(([r, h], j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * PI * 2; p.push(Math.sin(a) * r, h, Math.cos(a) * r); f.push(j / line.length); } });
  for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ix.push(a, b, b + 1, a, b + 1, a + 1); } return buffer({ position: [p, 3], aFlow: [f, 1], index: ix });
}
function falling() { // the sheet round the bowl, the short one round the drum, and the twelve jets
  const p = [], n = [], way = [], cut = [], ix = [];
  const sheet = (r, y, v, drop, cells, c0, c1, seg, rows, late) => { const T = Math.sqrt(2 * drop / G), base = p.length / 3; for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) { const t = T * j / rows, a = i / seg * PI * 2, R = r + v * t, S = Math.sin(a), C = Math.cos(a), k = j / rows; p.push(S * R, y - 0.5 * G * t * t, C * R); n.push(S, v / (G * t + 0.6), C); way.push(i / seg * cells, t, late, 1); cut.push(c0 + (c1 - c0) * k, k); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = base + j * (seg + 1) + i, b = a + seg + 1; ix.push(a, b, b + 1, a, b + 1, a + 1); } };
  sheet(LIP, BOWL - 0.012, FALL.v, BOWL - 0.012 - POOL, 300, 0.2, 0.5, 192, 14, 0); sheet(0.468, 1.536, 0.06, 0.215, 300, 0.24, 0.36, 96, 5, 0.4);
  for (let q = 0; q < JETS; q++) { const A = (q + 0.5) / JETS * PI * 2, S = Math.sin(A), C = Math.cos(A), base = p.length / 3, rows = 30, m = 7, v = (JET.to - JET.from) / AIR; for (let j = 0; j <= rows; j++) { const t = AIR * j / rows, R = JET.from + v * t, y = JET.y + UP * t - 0.5 * G * t * t, vy = UP - G * t, l = Math.hypot(v, vy), k = j / rows, w = 0.0075 + 0.007 * k; for (let i = 0; i <= m; i++) { const b = i / m * PI * 2, side = Math.cos(b), out = Math.sin(b), nr = -vy / l * out, ny = v / l * out, N = [S * nr + C * side, ny, C * nr - S * side]; p.push(S * R + N[0] * w, y + N[1] * w, C * R + N[2] * w); n.push(...N); way.push(i / m * 8, t, q / JETS + 0.03, 2); cut.push(0.02 + 0.34 * k * k, 0.35 + 0.65 * k); } }
    for (let j = 0; j < rows; j++) for (let i = 0; i < m; i++) { const a = base + j * (m + 1) + i, b = a + m + 1; ix.push(a, b, b + 1, a, b + 1, a + 1); } }
  return buffer({ position: [p, 3], normal: [n, 3], aWay: [way, 4], aCut: [cut, 2], index: ix });
}
// The words of Christ round the pool, in gold on the red marble; "shall never thirst" faces the visitor who comes in
async function verse() {
  await Promise.race([document.fonts.load('700 90px "Cormorant Garamond"', 'WATER').catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
  const W = 4096, H = 160, c = document.createElement('canvas'); c.width = W; c.height = H * 2; const x = c.getContext('2d'), all = W * 2, before = 'WHOSOEVER DRINKETH OF THE WATER THAT I SHALL GIVE HIM ', front = 'SHALL NEVER THIRST', after = '   •   ST JOHN IV. 14   •   '; x.font = '700 122px "Cormorant Garamond", Georgia, serif'; x.textBaseline = 'alphabetic';
  const text = before + front + after; x.letterSpacing = '0px'; const gap = (all - x.measureText(text).width) / text.length; x.letterSpacing = gap.toFixed(3) + 'px'; const start = W / 2 - x.measureText(before).width - x.measureText(front).width / 2;
  for (const row of [0, 1]) { x.save(); x.beginPath(); x.rect(0, row * H, W, H); x.clip(); for (const turn of [-1, 0, 1, 2]) { const X = start + turn * all - row * W, Y = row * H + 119; x.fillStyle = 'rgba(20,4,2,0.75)'; x.fillText(text, X + 3, Y + 4); const g = x.createLinearGradient(0, Y - 84, 0, Y); g.addColorStop(0, '#fff0bd'); g.addColorStop(0.5, '#f0c868'); g.addColorStop(1, '#c98f35'); x.fillStyle = g; x.fillText(text, X, Y); } x.restore(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const p = [], n = [], uv = [], ix = [], R = 1.9345, y0 = 0.196, y1 = 0.356, seg = 72; for (const row of [0, 1]) for (let i = 0; i <= seg; i++) { const a = (row - 0.5) * PI + i / seg * PI, S = Math.sin(a), C = Math.cos(a), b = p.length / 3; for (const [y, v] of [[y0, 0], [y1, 1]]) { p.push(S * R, y, C * R); n.push(S, 0, C); uv.push(i / seg, 1 - (row + 1 - v) / 2); } if (i < seg) ix.push(b, b + 2, b + 3, b, b + 3, b + 1); }
  const m = new THREE.MeshStandardMaterial({ map, color: 0xffe6b0, metalness: 0.5, roughness: 0.35, emissive: 0xffd9a0, emissiveMap: map, emissiveIntensity: 0.3, transparent: true, depthWrite: false }), o = new THREE.Mesh(buffer({ position: [p, 3], normal: [n, 3], uv: [uv, 2], index: ix }), m); o.renderOrder = 2; o.userData.noShadow = true; return o;
}
// The sound: a soft rush, and drops that ring as they strike the pool. Made here, so there is nothing to download.
function splashing() {
  const secs = 6, r = 32000, n = secs * r, over = r * 0.5, b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: r }); for (let ch = 0; ch < 2; ch++) { const d = new Float32Array(n + over); let l1 = 0, l2 = 0, h1 = 0, slow = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l1 += (w - l1) * 0.32; l2 += (l1 - l2) * 0.32; h1 += (l2 - h1) * 0.045; slow += (Math.random() - 0.5 - slow) * 0.0004; d[i] = (l2 - h1) * (0.3 + slow * 6); }
    for (let k = 0; k < secs * 150; k++) { const s = Math.floor(Math.random() * (d.length - 3000)), f = 420 * Math.exp(Math.random() * 1.75), q = 0.05 * Math.random() ** 2.2 + 0.004, len = Math.min(2900, Math.floor(r * (0.012 + 26 / f))), rise = 1 + Math.random() * 0.5; let ph = 0; for (let i = 0; i < len; i++) { const t = i / len; ph += f * (1 + (rise - 1) * t) / r; d[s + i] += Math.sin(ph * 2 * PI) * q * Math.exp(-t * 5) * Math.min(1, i / 24); } }
    const o = b.getChannelData(ch); for (let i = 0; i < n; i++) { const k = i < over ? i / over : 1; o[i] = d[i] * Math.sqrt(k) + (i < over ? d[n + i] * Math.sqrt(1 - k) : 0); } } return b;
}

export async function makeFountain(shared) {
  const group = new THREE.Group(), own = { uTime: { value: 0 }, uAt: { value: new THREE.Vector2(AT.x, AT.z) }, uHigh: { value: 800 } }, u = (more) => Object.assign({}, shared, own, more), hush = (o, order) => { o.renderOrder = order; o.userData.noShadow = true; o.position.set(AT.x, 0, AT.z); group.add(o); return o; };
  const surface = (depth, out, inn, land, defines) => new THREE.ShaderMaterial({ defines, vertexShader: SURFACE_V, fragmentShader: SURFACE_F, uniforms: u({ uPool: { value: new THREE.Vector4(depth, out, inn, land) } }) });
  hush(new THREE.Mesh(disc(0.55, 1.745, POOL, 1, 96), surface(0.3, 1.735, 0.62, LAND, {})), 1); hush(new THREE.Mesh(disc(0.44, 0.985, BOWL, 1, 128, [[1.005, BOWL - 0.0015], [1.021, BOWL - 0.006], [LIP + 0.001, BOWL - 0.0135]]), surface(0.09, 0.95, 0.5, 0.5, { UPPER: 1 })), 1);
  const f = hush(new THREE.Mesh(falling(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: FALL_V, fragmentShader: FALL_F, uniforms: u() })), 5); f.frustumCulled = false;
  const seeds = new Float32Array(620 * 4).map(() => Math.random()), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(620 * 3), 3)); dg.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4)); const drops = hush(new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: DROPS_V, fragmentShader: DROPS_F, uniforms: u() })), 6); drops.frustumCulled = false; drops.onBeforeRender = (r, s, c) => { own.uHigh.value = r.xr.isPresenting && c.viewport ? c.viewport.w * 0.5 : r.domElement.height * 0.5; drops.material.uniformsNeedUpdate = true; };
  const words = await verse(); hush(words, 2); let here = false, seen = 1, sound = null, clip = null; try { clip = splashing(); } catch { /* no sound */ }
  function listen(eye, yaw) { const want = here && music.here && music.on && !music.resting; if (!sound) { if (!want || !clip) return; try { const c = new AudioContext(), s = c.createBufferSource(), g = c.createGain(), soft = c.createBiquadFilter(), pan = c.createStereoPanner(); s.buffer = clip; s.loop = true; g.gain.value = 0; soft.type = 'lowpass'; s.connect(soft).connect(g).connect(pan).connect(c.destination); s.start(); sound = { c, g, soft, pan }; } catch { sound = { off: true }; } } if (sound.off) return;
    const dx = eye.x - AT.x, dz = eye.z - AT.z, d = Math.max(0, Math.hypot(dx, dz) - 1.4), now = sound.c.currentTime; if (want && sound.c.state === 'suspended') sound.c.resume(); sound.g.gain.setTargetAtTime(want ? 1.1 / (1 + (d / 2.6) ** 1.5) : 0, now, 0.25); sound.soft.frequency.setTargetAtTime(2600 + 9000 / (1 + d * 0.7), now, 0.25); const a = Math.atan2(-dx, -dz) - yaw; sound.pan.pan.setTargetAtTime(-Math.sin(a) * -0.65 * Math.min(1, d / 1.5), now, 0.12); }
  return { group, get here() { return here; },
    place(hall, house) { seen = 0.2 + 0.8 * house; here = group.visible = hall.id === 'entrance'; if (here) { words.material.envMap = hall.room; words.material.needsUpdate = true; } },
    update(dt, house, eye, yaw) { own.uTime.value = (own.uTime.value + dt) % 3600; if (here) { words.material.envMapIntensity = (0.2 + 0.8 * house) / seen; words.material.emissiveIntensity = 0.3 * (0.1 + 0.9 * house); } listen(eye, yaw); } };
}
