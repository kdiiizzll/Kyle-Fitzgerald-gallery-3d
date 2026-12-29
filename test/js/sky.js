// The sky outside each hall and the daylight it sends in: where the windows are, where the sun stands, and what the weather is like.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
const at = (el, az) => V(Math.cos(el * D) * Math.sin(az * D), Math.sin(el * D), Math.cos(el * D) * Math.cos(az * D));      // az 0: behind a visitor who has just come in; 90: to the right
const arch = (x, z) => ({ x, z, w: 0.95, y0: 1.42, y1: 4.57 }), roof = (y, w, spans, nx = 0, nz = 0) => spans.map(([a, b]) => ({ y, w, a, b, nx, nz }));
// sun, day: how strong and what colour; the rest paints the sky. nx, nz: panes across and along a glass roof
export const SKIES = {
  entrance: { dir: at(36, 74), sun: [1.8, 1.47, 1.06], day: [0.95, 1.08, 1.3], zenith: [0.035, 0.1, 0.27], horizon: [0.4, 0.46, 0.52], glow: [0.75, 0.5, 0.26], bright: [0.95, 0.88, 0.79], dark: [0.17, 0.2, 0.27], cover: 0.565, scale: 1.0, seed: 3.1, holes: [...[1, -3, -7, -11].flatMap((z) => [arch(-6.49, z), arch(6.49, z)]), ...roof(8.15, 1.75, [[-15, 5]])] },
  gospel: { dir: at(60, 142), sun: [2.3, 1.72, 1.06], day: [0.95, 1.05, 1.22], zenith: [0.03, 0.085, 0.23], horizon: [0.42, 0.38, 0.33], glow: [0.8, 0.48, 0.2], bright: [0.98, 0.83, 0.64], dark: [0.17, 0.17, 0.22], cover: 0.57, scale: 0.9, seed: 11.7, holes: roof(8.6, 2.69, [[-3.18, 4.51], [-11.84, -4.16], [-20.51, -12.82]], 6, 8) },
  judgement: { dir: at(64, 155), sun: [2.1, 1.8, 1.38], day: [0.72, 0.85, 1.08], zenith: [0.02, 0.05, 0.13], horizon: [0.2, 0.22, 0.26], glow: [0.95, 0.68, 0.4], bright: [0.8, 0.68, 0.55], dark: [0.05, 0.06, 0.085], cover: 0.5, scale: 0.8, seed: 27.3, holes: roof(8.6, 1.97, [[-2.76, 4.51], [-11.01, -3.74], [-19.26, -11.99], [-27.51, -20.24]], 4, 8) },
  salon: { dir: at(57, 38), sun: [2.3, 1.55, 1.08], day: [0.92, 0.95, 1.22], zenith: [0.045, 0.07, 0.19], horizon: [0.5, 0.3, 0.26], glow: [0.85, 0.4, 0.22], bright: [0.98, 0.66, 0.52], dark: [0.17, 0.13, 0.22], cover: 0.565, scale: 1.1, seed: 41.9, holes: roof(8.6, 2.45, [[-2.76, 4.51], [-11.01, -3.74], [-19.26, -11.99], [-27.51, -20.24]], 6, 8) }
};
export const BAR = 0.028;                            // half the width of a glazing bar
// GLSL: does daylight pass here? True on the glass of a window or roof, false on its bars and everywhere else.
export function holes(id) {
  const f = (v) => v.toFixed(4);
  return 'bool isOpen(vec3 p) {\n' + SKIES[id].holes.map((h) => h.x !== undefined
    ? `  if (abs(p.x - ${f(h.x)}) < 0.12 && abs(p.z - ${f(h.z)}) < ${f(h.w)} && p.y > ${f(h.y0)} && (p.y < ${f(h.y1 - h.w)} || length(vec2(p.z - ${f(h.z)}, p.y - ${f(h.y1 - h.w)})) < ${f(h.w)})) return true;`
    : `  if (p.y > ${f(h.y - 0.14)} && abs(p.x) < ${f(h.w)} && p.z > ${f(h.a)} && p.z < ${f(h.b)}) return bars(p.xz, vec2(${f(-h.w)}, ${f(h.a)}), vec2(${f(h.w)}, ${f(h.b)}), vec2(${f(h.nx)}, ${f(h.nz)})) < 0.5;`).join('\n') + '\n  return false;\n}\n';
}
export const BARS = `
float bars(vec2 p, vec2 a, vec2 b, vec2 n) { if (n.x < 0.5) return 0.0; vec2 s = (b - a) / n, q = (p - a) / s, d = abs(q - floor(q + 0.5)) * s; return max(step(d.x, ${BAR}), step(d.y, ${BAR})); }
`;

const NOISE = `
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
float fbm(vec2 p, int n) { float a = 0.5, s = 0.0, t = 0.0; for (int i = 0; i < n; i++) { s += a * ns(p); t += a; a *= 0.52; p = mat2(1.62, 1.18, -1.18, 1.62) * p + 7.3; } return s / t; }
`;
const PAINT = NOISE + `
varying vec3 w; uniform vec3 sun, zenith, horizon, glow, bright, dark; uniform float cover, scale, seed;
float puff(vec2 p, int n) {                            // rounded heaps: soft large shapes, broken up by billows at the edges
  vec2 q = p + 0.55 * vec2(fbm(p * 0.8 + seed, 4), fbm(p * 0.8 + seed + 31.0, 4)); float big = fbm(q * 0.75 + seed, 3), a = 0.5, s = 0.0, t = 0.0; vec2 r = q * 2.1 + seed;
  for (int i = 0; i < n; i++) { s += a * (1.0 - abs(2.0 * ns(r) - 1.0)); t += a; a *= 0.55; r = mat2(1.62, 1.18, -1.18, 1.62) * r + 3.7; }
  return big * 0.68 + (s / t) * 0.32;
}
void main() {
  vec3 d = normalize(w); float up = max(d.y, 0.0), to = max(dot(d, sun), 0.0);
  vec3 c = mix(horizon, zenith, pow(smoothstep(-0.02, 0.8, up), 0.5)); c += glow * (0.2 * pow(to, 6.0) + 0.5 * pow(to, 48.0) + 6.0 * smoothstep(0.99955, 0.9998, to));
  vec2 p = d.xz / (up + 0.22) * 1.55 * scale, l = normalize(sun.xz + 1e-4) * 0.13 * scale;
  float hi = fbm(vec2(p.x * 0.55 + p.y * 0.25, p.y * 1.9 - p.x * 0.4) * 1.3 + seed * 2.0, 6); c = mix(c, bright * 0.7, 0.3 * smoothstep(0.52, 0.8, hi) * smoothstep(0.02, 0.3, up));      // high thin streaks
  float f = puff(p, 7), edge = cover - 0.03, a = smoothstep(edge, edge + 0.085, f), thick = smoothstep(edge, edge + 0.3, f);
  float shade = clamp(0.62 + (f - puff(p + l, 6)) * 7.0 - thick * 0.6, 0.0, 1.0); vec3 k = mix(dark, bright, shade); k += glow * (1.0 - thick) * (0.25 * pow(to, 4.0) + 0.9 * pow(to, 24.0)); k = mix(k, mix(horizon, k, 0.55), 1.0 - smoothstep(0.05, 0.4, up));
  c = mix(c, k, a * smoothstep(0.0, 0.1, up));
  float az = atan(d.x, d.z); vec3 haze = mix(horizon, zenith, 0.22) * 0.92;      // four rows of hills, paler and bluer the further off
  for (int i = 0; i < 4; i++) {
    float k = float(i), n = 2.2 + k * 1.7, hill = 0.082 - k * 0.026 + (0.075 - k * 0.011) * (fbm(vec2(az * n + seed * (1.0 + k), k * 5.0), 6) - 0.5), below = hill - d.y; if (below < -0.003) continue;
    vec2 g = vec2(az * (38.0 + k * 30.0), below * (300.0 + k * 60.0)); float slope = fbm(vec2(az * n * 3.0 + k * 9.0, below * 34.0), 4), wood = smoothstep(0.3, 0.72, fbm(g * vec2(0.7, 0.4), 6));
    vec3 land = mix(vec3(0.3, 0.29, 0.13), vec3(0.075, 0.115, 0.045), wood) * mix(vec3(0.62, 0.68, 0.8), bright * 1.25, smoothstep(0.34, 0.62, slope)); land = mix(land, haze, clamp(0.9 - k * 0.13 + smoothstep(0.0, 0.05, below) * 0.06, 0.0, 1.0)); c = mix(c, land, smoothstep(-0.0016, 0.0016, below));
  }
  float grain = (h(gl_FragCoord.xy) - 0.5) / 255.0; gl_FragColor = vec4(sqrt(clamp(c, 0.0, 8.0) / 8.0) + grain, 1.0);
}`;
// Paints the sky once onto the inside of a cube, to be looked up by direction: far away, in both eyes alike.
export function paintSky(renderer, id, size = 1024) {
  const S = SKIES[id], cube = new THREE.WebGLCubeRenderTarget(size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }), u = { sun: { value: S.dir } };
  for (const k of ['zenith', 'horizon', 'glow', 'bright', 'dark']) u[k] = { value: V(...S[k]) }; for (const k of ['cover', 'scale', 'seed']) u[k] = { value: S[k] };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthTest: false, depthWrite: false, vertexShader: 'varying vec3 w; void main() { w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: PAINT }), g = new THREE.BoxGeometry(10, 10, 10), s = new THREE.Scene(); s.add(new THREE.Mesh(g, m));
  const xr = renderer.xr.enabled, tone = renderer.toneMapping; renderer.xr.enabled = false; renderer.toneMapping = THREE.NoToneMapping; new THREE.CubeCamera(0.1, 30, cube).update(renderer, s); renderer.xr.enabled = xr; renderer.toneMapping = tone; g.dispose(); m.dispose(); return cube;
}

// Pale limestone, made on the graphics chip: an even cream with faint beds, small fossils and pits. It tiles.
const STONE = `
varying vec2 q; uniform float N;
float h(vec2 p) { vec3 a = fract(vec3(p.xyx) * 0.1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
float ns(vec2 p, vec2 n) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(mod(i, n)), h(mod(i + vec2(1, 0), n)), f.x), mix(h(mod(i + vec2(0, 1), n)), h(mod(i + 1.0, n)), f.x), f.y); }
float fb(vec2 u, vec2 n, int k) { float a = 0.5, s = 0.0, t = 0.0; for (int i = 0; i < k; i++) { s += a * ns(u * n + float(i) * 0.37, n); t += a; a *= 0.55; n *= 2.0; } return s / t; }
float cells(vec2 u, float n, float size) { vec2 p = u * n, i = floor(p); float d = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(x, y), m = mod(c, n); vec2 o = vec2(h(m + 3.1), h(m + 17.7)); float r = size * (0.3 + 0.7 * h(m + 41.0)) * step(0.55, h(m + 9.9)), a = 6.28 * h(m + 5.0); vec2 v = c + o - p; v = mat2(cos(a), sin(a), -sin(a), cos(a)) * v; v.y *= 1.9; d = min(d, length(v) - r); } return d; }
void main() {
  vec2 u = q + 0.02 * vec2(fb(q, vec2(5.0), 4), fb(q + 0.5, vec2(5.0), 4)); float wide = fb(u, vec2(3.0), 5), bed = fb(u, vec2(2.0, 14.0), 5), fine = fb(q, vec2(96.0), 4), grit = ns(q * 700.0, vec2(700.0));
  vec3 c = vec3(0.52, 0.462, 0.372) * (0.9 + 0.2 * wide) * (0.93 + 0.14 * bed) * (0.9 + 0.2 * fine) * (0.955 + 0.09 * grit); c = mix(c, c * vec3(1.05, 0.985, 0.88), smoothstep(0.45, 0.75, fb(u + 0.3, vec2(4.0), 4)));
  c *= 1.0 - 0.24 * smoothstep(0.03, -0.05, cells(q, 46.0, 0.2)); c = mix(c, c * 1.13, 0.7 * smoothstep(0.03, -0.03, cells(q + 0.31, 30.0, 0.24)));
  float vein = abs(fb(u + 0.11, vec2(4.0), 5) - 0.5); c *= 1.0 - 0.1 * smoothstep(0.012, 0.0, vein) * smoothstep(0.45, 0.65, wide);
  gl_FragColor = vec4(c, 1.0);
}`;
let stone = null;
export function limestone(renderer) {
  if (stone) return stone.texture; stone = new THREE.WebGLRenderTarget(2048, 2048, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8, colorSpace: THREE.SRGBColorSpace });
  const m = new THREE.ShaderMaterial({ uniforms: { N: { value: 1 } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: STONE }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); quad.frustumCulled = false; const s = new THREE.Scene(); s.add(quad);
  const xr = renderer.xr.enabled, old = renderer.getRenderTarget(); renderer.xr.enabled = false; renderer.setRenderTarget(stone); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(old); renderer.xr.enabled = xr; m.dispose(); quad.geometry.dispose(); return stone.texture;
}

// The sun's shadows: the hall drawn once as the sun sees it, with the glass left out.
export function sunShadows(renderer, id, info, size = 4096) {
  const S = SKIES[id], cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80), mid = V(0, info.H / 2, (info.zF - info.L) / 2); cam.position.copy(mid).addScaledVector(S.dir, 40); cam.up.set(0, 0, 1); cam.lookAt(mid); cam.updateMatrixWorld();
  const lo = V(9e9, 9e9, 9e9), hi = V(-9e9, -9e9, -9e9), p = V(0, 0, 0); for (const x of [-info.W / 2, info.W / 2]) for (const y of [0, info.H + 1]) for (const z of [-info.L, info.zF]) { p.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); lo.min(p); hi.max(p); }
  cam.left = lo.x - 0.1; cam.right = hi.x + 0.1; cam.bottom = lo.y - 0.1; cam.top = hi.y + 0.1; cam.near = -hi.z - 1; cam.far = -lo.z + 1; cam.updateProjectionMatrix();
  const depth = new THREE.DepthTexture(size, size, THREE.UnsignedShortType); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
  const rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: depth, format: THREE.RedFormat, generateMipmaps: false }), matrix = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  const frag = 'varying vec3 vP;\n' + BARS + holes(id) + 'void main() { if (isOpen(vP)) discard; gl_FragColor = vec4(1.0); }', loose = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), own = new Map(), top = Math.max(info.H, ...S.holes.map((o) => o.y || 0)) + 0.04;
  // a tight shell round the hall, so that light comes in only through the glass, between its bars
  const shell = new THREE.Mesh(new THREE.BoxGeometry(info.W + 0.1, top + 0.2, info.L + info.zF + 0.1), new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }', fragmentShader: frag })); shell.position.set(0, top / 2 - 0.1, (info.zF - info.L) / 2);
  function draw(scene) {
    const swap = [], hide = []; scene.traverse((o) => {
      if (o.isSprite || o.isLine || o.userData.noShadow) { if (o.visible) hide.push(o); return; } if (!o.isMesh) return; const m = o.material;
      if (Array.isArray(m)) { if (o.visible) hide.push(o); return; }
      if (!m.visible || m.transparent || (m.defines && (m.defines.SKY || m.defines.GLOWING))) { if (o.visible) hide.push(o); return; }
      let n = loose; if (o.geometry.attributes.aPos) { n = own.get(m); if (!n) own.set(m, n = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uLo: m.uniforms.uLo, uSize: m.uniforms.uSize }, vertexShader: 'attribute vec4 aPos; uniform vec3 uLo, uSize; varying vec3 vP; void main() { vP = uLo + aPos.xyz * uSize; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }', fragmentShader: frag })); }
      swap.push([o, m]); o.material = n;
    });
    hide.forEach((o) => { o.visible = false; }); const xr = renderer.xr.enabled, old = renderer.getRenderTarget(); renderer.xr.enabled = false; renderer.setRenderTarget(rt); renderer.clear(); scene.add(shell); renderer.render(scene, cam); scene.remove(shell); renderer.setRenderTarget(old); renderer.xr.enabled = xr;
    swap.forEach(([o, m]) => { o.material = m; }); hide.forEach((o) => { o.visible = true; });
  }
  return { map: depth, matrix, draw, close() { own.forEach((m) => m.dispose()); shell.geometry.dispose(); shell.material.dispose(); loose.dispose(); depth.dispose(); rt.dispose(); } };
}

// Cleaner, paler paint and stone than the halls were first given
const FRESH = [['agedstone', [1, 1, 1], [1, 1, 1]], ['agedstone', [0.745, 0.644, 0.491], [0.94, 0.89, 0.79]], ['agedstone', [0.815, 0.716, 0.552], [1, 0.95, 0.85]], ['agedstone', [0.791, 0.723, 0.631], [0.95, 0.91, 0.83]], ['agedstone', [0.323, 0.242, 0.15], [0.62, 0.55, 0.43]], ['marbleentrance', [0.451, 0.376, 0.283], [0.66, 0.61, 0.53]], ['', [0.178, 0.13, 0.078], [0.33, 0.29, 0.22]], ['', [0.366, 0.287, 0.184], [0.6, 0.545, 0.44]], ['', [0.332, 0.266, 0.181], [0.58, 0.53, 0.43]]];
export function freshen(m) {
  if (!m.color) return m; for (const [map, was, now] of FRESH) if ((map ? (m.map || '').startsWith(map) : !m.map && m.kind === 'solid') && was.every((v, k) => Math.abs(v - m.color[k]) < 0.004)) { m.color = now; break; } return m;
}
export const isSky = (m) => /^(sky|heaven)/.test(m.map || '');
export const DAYMAX = 2;                             // brightest daylight the stored points can hold

// Dust hanging in the air: each mote looks at the sun's shadows for itself and shows only where a sunbeam falls on it.
export function dust(S, info, shared) {
  const n = 1500, p = new Float32Array(n * 3), top = Math.min(info.H, 5.5); for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * info.W; p[i * 3 + 1] = Math.random() * top; p[i * 3 + 2] = -info.L + Math.random() * (info.L + info.zF); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const u = { uTime: { value: 0 }, uTop: { value: top }, uHigh: { value: 1000 }, tSun: shared.tSun, uSunAt: shared.uSunAt, uSun: shared.uSun, uHouse: shared.uHouse };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: `uniform float uTime, uTop, uHigh, uHouse; uniform mat4 uSunAt; uniform highp sampler2DShadow tSun; varying float vA;
void main() { vec3 q = position; float k = fract(position.x * 7.13 + position.z * 3.7), t = uTime * (0.6 + k); q += vec3(sin(t * 0.11 + k * 40.0) * 0.35, 0.0, cos(t * 0.09 + k * 70.0) * 0.35); q.y = mod(q.y - t * 0.012 + sin(t * 0.17 + k * 9.0) * 0.08, uTop);
  vec4 v = viewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * v; float size = uHigh * projectionMatrix[1][1] * (0.0016 + 0.0018 * k) / max(0.3, -v.z); gl_PointSize = clamp(size, 1.0, 9.0);
  vA = texture(tSun, (uSunAt * vec4(q, 1.0)).xyz) * clamp((uHouse - 0.12) / 0.88, 0.0, 1.0) * min(1.0, size * size) * smoothstep(0.25, 0.7, -v.z) * (0.45 + 0.4 * sin(t * 0.9 + k * 60.0)); if (vA < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`, fragmentShader: `uniform vec3 uSun; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uSun * 0.3, vA * smoothstep(0.5, 0.05, d));
#include <colorspace_fragment>
}` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 7; o.userData.noShadow = true; o.onBeforeRender = (r, s, c) => { u.uTime.value = performance.now() / 1000; u.uHigh.value = r.xr.isPresenting && c.viewport ? c.viewport.w * 0.5 : r.domElement.height * 0.5; m.uniformsNeedUpdate = true; }; return o;
}
