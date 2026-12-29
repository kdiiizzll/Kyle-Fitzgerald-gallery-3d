// The welcome desk in the Entrance Hall: a gently bowed counter of walnut, red and white marble and gold, with a place behind it for whoever receives the guests: a lower worktop, drawers, a reading lamp and an armchair.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { walnut, shade, paint } from './gramophone.js';
import { marble } from './hold.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Where it stands. Seen from the desk, x runs along it, y is up and z points towards the guest.
export const DESK = { x: 3.4, z: -0.95, yaw: -0.8, top: 1.06 };
const BOW = 2.6, HW = 1.15, FRONT = 0.4;
const bow = (x, y, z, o) => { const a = x / BOW; return o.set((BOW + z) * Math.sin(a), y, (BOW + z) * Math.cos(a) - BOW); }, straight = (x, y, z, o) => o.set(x, y, z);

// Sunlight on something that stands in the hall, from the same picture of the sun that the hall itself uses
export function sunlit(m, shared) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => 'sun' + key;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); for (const k of ['tSun', 'uSunAt', 'uSunDir', 'uSun', 'uHouse']) s.uniforms[k] = shared[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSunP, vSunN; uniform mat4 uSunAt; uniform vec3 uSunDir;').replace('#include <project_vertex>', '#include <project_vertex>\nvSunN = normalize(mat3(modelMatrix) * objectNormal); vSunP = (uSunAt * vec4((modelMatrix * vec4(transformed, 1.0)).xyz + vSunN * 0.02 + uSunDir * 0.012, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSunP, vSunN; uniform highp sampler2DShadow tSun; uniform vec3 uSun, uSunDir; uniform float uHouse;`)
      .replace('#include <opaque_fragment>', `{ float su = dot(normalize(vSunN), uSunDir) * (gl_FrontFacing ? 1.0 : -1.0), noon = clamp((uHouse - 0.12) / 0.88, 0.0, 1.0); if (su > 0.0 && noon > 0.0) { const float q = 0.0003; float on = 0.25 * (texture(tSun, vSunP + vec3(q, q * 0.4, 0.0)) + texture(tSun, vSunP + vec3(-q * 0.4, q, 0.0)) + texture(tSun, vSunP + vec3(-q, -q * 0.4, 0.0)) + texture(tSun, vSunP + vec3(q * 0.4, -q, 0.0))); outgoingLight += uSun * su * on * noon * diffuseColor.rgb * (1.0 - metalnessFactor * 0.75); } }
      #include <opaque_fragment>`);
  };
  return m;
}

// A soft patch of light, white all through, to be tinted: clear at its edges
export const gleam = (w, h, soft) => paint(256, 128, (x, W, H) => { const d = x.createImageData(W, H), side = (i, n, size) => smooth(0, soft, Math.min(i, n - 1 - i) / n * size); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = 255; d.data[k + 3] = 255 * side(i, W, w) * side(j, H, h); } x.putImageData(d, 0, 0); });

// ---------- Joinery ----------
// Collects shapes by material. Every point carries how much light reaches it (as a colour) and where it lies on the grain of the wood.
export function joinery() {
  const parts = {}, a = V(), b = V(), c = V(), n = V(), o = V();
  function add(k, g, { dark = null, grain = 'x', m = null, keep = false } = {}) {
    if (g.index) g = g.toNonIndexed(); if (m) g.applyMatrix4(m); const p = g.attributes.position, N = g.attributes.normal, col = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = g.userData.shade ? g.userData.shade[i] : dark ? dark(x, y, z) : 1; col[i * 3] = v; col[i * 3 + 1] = col[i * 3 + 2] = v * (0.93 + 0.07 * v); const side = Math.abs(N.getX(i)) > 0.7, up = Math.abs(N.getY(i)) > 0.7; if (grain === 'x') { uv[i * 2] = (side ? z : x) * 0.9; uv[i * 2 + 1] = (up ? z : y) * 2; } else { uv[i * 2] = (up ? z : y) * 0.9; uv[i * 2 + 1] = (side ? z : x) * 2; } }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (!keep) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); for (const q of Object.keys(g.attributes)) if (!/^(position|normal|uv|color)$/.test(q)) g.deleteAttribute(q); (parts[k] ||= []).push(g);
  }
  const raw = () => ({ p: [], s: [] }), tri = (G, q, dir, sh) => { a.copy(q[0]); b.copy(q[1]).sub(a); c.copy(q[2]).sub(a); n.crossVectors(b, c); const order = n.dot(dir) >= 0 ? [0, 1, 2] : [0, 2, 1]; for (const i of order) { G.p.push(q[i].x, q[i].y, q[i].z); G.s.push(sh[i]); } };
  const finish = (k, G, o) => { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g = toCreasedNormals(g, 0.65); g.userData.shade = G.s; add(k, g, o); };
  // A moulding: an outline [z, y] run along x from x0 to x1, its ends eased by `soft`
  function run(k, line, x0, x1, { map = bow, soft = 0.004, dark = () => 1, grain = 'x', step = 0.12 } = {}) {
    let area = 0; line.forEach(([z, y], i) => { const [z2, y2] = line[(i + 1) % line.length]; area += z * y2 - z2 * y; }); const w = Math.sign(area), L = line.length;
    const edge = line.map(([z, y], i) => { const [z2, y2] = line[(i + 1) % L], l = Math.hypot(z2 - z, y2 - y) || 1; return [(y2 - y) / l * w, -(z2 - z) / l * w]; }), nor = line.map((_, i) => { const e = edge[i], f = edge[(i + L - 1) % L], x = e[0] + f[0], y = e[1] + f[1], l = Math.hypot(x, y) || 1, cs = Math.max(0.5, (x * e[0] + y * e[1]) / l); return [x / l / cs, y / l / cs]; });
    const count = Math.max(1, Math.ceil((x1 - x0) / step)), st = [[x0, soft], [x0 + soft * 0.3, soft * 0.3], [x0 + soft, 0]]; for (let i = 1; i < count; i++) st.push([x0 + soft + (x1 - x0 - 2 * soft) * i / count, 0]); st.push([x1 - soft, 0], [x1 - soft * 0.3, soft * 0.3], [x1, soft]);
    const G = raw(), pt = ([x, s], i) => { const [z, y] = line[i % L], [nz, ny] = nor[i % L]; const q = map(x, y - ny * s, z - nz * s, V()); q.k = dark(x, y, z); return q; }, dir = V();
    for (let j = 0; j < st.length - 1; j++) for (let i = 0; i < L; i++) { const p = [pt(st[j], i), pt(st[j + 1], i), pt(st[j + 1], i + 1), pt(st[j], i + 1)]; map(st[j][0], line[i][1] + edge[i][1], line[i][0] + edge[i][0], dir).sub(map(st[j][0], line[i][1], line[i][0], o)); for (const t of [[0, 1, 2], [0, 2, 3]]) tri(G, t.map((q) => p[q]), dir, t.map((q) => p[q].k)); }
    const flat = THREE.ShapeUtils.triangulateShape(line.map(([z, y]) => new THREE.Vector2(z, y)), []); for (const [s, d] of [[st[0], -1], [st[st.length - 1], 1]]) { map(s[0] + d, 1, 0, dir).sub(map(s[0], 1, 0, o)); for (const t of flat) { const p = t.map((i) => pt(s, i)); tri(G, p, dir, p.map((q) => q.k)); } }
    finish(k, G, { grain });
  }
  // A framed panel lying on a face: rings of [how far in, how high, light], and a flat field in the middle when `fill` is on
  function panel(k, map, x0, x1, y0, y1, rings, { fill = false, grain = 'x', step = 0.13 } = {}) {
    const G = raw(), nx = Math.max(1, Math.ceil((x1 - x0) / step)), dir = V(), pts = ([d, h, s = 1]) => { const r = [], A = x0 + d, B = x1 - d, C = y0 + d, D = y1 - d, put = (x, y) => { const q = map(x, y, h, V()); q.k = s; r.push(q); }; for (let i = 0; i <= nx; i++) put(A + (B - A) * i / nx, C); for (let i = 0; i <= nx; i++) put(B - (B - A) * i / nx, D); return r; };
    map(0, y0, 1, dir).sub(map(0, y0, 0, o)); const all = rings.map(pts);
    const wall = (r, s, i, j) => { const p = [r[i], r[j], s[j], s[i]]; for (const t of [[0, 1, 2], [0, 2, 3]]) { a.copy(p[t[0]]); const e = map((x0 + x1) / 2, (y0 + y1) / 2, 0, V()), out = p[t[0]].clone().sub(e).normalize().multiplyScalar(0.02).addScaledVector(dir, 1); tri(G, t.map((q) => p[q]), out, t.map((q) => p[q].k)); } };
    for (let q = 0; q < all.length - 1; q++) { const r = all[q], s = all[q + 1]; for (let i = 0; i < r.length; i++) wall(r, s, i, (i + 1) % r.length); }
    if (fill) { const r = all[all.length - 1]; for (let i = 0; i < nx; i++) { const p = [r[i], r[i + 1], r[r.length - 2 - i], r[r.length - 1 - i]]; for (const t of [[0, 1, 2], [0, 2, 3]]) tri(G, t.map((q) => p[q]), dir, t.map((q) => p[q].k)); } }
    finish(k, G, { grain });
  }
  return { add, run, panel, build(mats) { const g = new THREE.Group(); for (const k in parts) { const m = new THREE.Mesh(mergeGeometries(parts[k]), mats[k]); m.name = k; g.add(m); } return g; } };
}
export const slab = (z0, z1, y0, y1, r = 0.006, n = 4) => { r = Math.min(r, (z1 - z0) / 2.05, (y1 - y0) / 2.05); const p = []; for (const [z, y, a] of [[z1 - r, y0 + r, -PI / 2], [z1 - r, y1 - r, 0], [z0 + r, y1 - r, PI / 2], [z0 + r, y0 + r, PI]]) for (let i = 0; i <= n; i++) { const t = a + i / n * PI / 2; p.push([z + Math.cos(t) * r, y + Math.sin(t) * r]); } return p; };
const lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n), at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), box = (w, h, d, r = 0.005) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

export function brassware() { return { wood: new THREE.MeshStandardMaterial({ map: walnut(), color: 0xa88c7c, roughness: 0.34, vertexColors: true }), gold: new THREE.MeshStandardMaterial({ color: 0xe0ad4c, metalness: 1, roughness: 0.27, vertexColors: true, side: THREE.DoubleSide }) }; }

export async function makeWelcome(shared) {
  await Promise.race([document.fonts.load('700 90px "Cormorant Garamond"', 'WELCOME').catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
  const J = joinery(), { add, run, panel } = J, group = new THREE.Group(), lit = [], low = (x, y) => 0.45 + 0.55 * smooth(0, 0.12, y), under = (x, y, z) => 1 - 0.5 * smooth(0.84, 1.0, y) * smooth(0.36, 0.4, z);
  // ---------- The counter, seen from in front ----------
  run('red', [[-0.02, 0], [0.436, 0], [0.436, 0.074], [0.432, 0.08], [0.424, 0.082], [0.418, 0.088], [0.418, 0.094], [-0.02, 0.094]], -HW - 0.036, HW + 0.036, { dark: low, soft: 0.006 });
  run('gold', slab(0.39, 0.416, 0.092, 0.104, 0.005), -HW - 0.014, HW + 0.014);
  run('wood', slab(0.33, FRONT, 0.09, 1.0, 0.004), -HW + 0.02, HW - 0.02, { dark: (x, y, z) => (0.72 + 0.28 * smooth(0.1, 0.2, y)) * under(x, y, z) });
  { const curve = [[0.0, 0.94]]; for (let i = 0; i <= 10; i++) { const t = i / 10; curve.push([0.402 + 0.05 * (0.5 - 0.5 * Math.cos(t * PI)), 0.945 + 0.068 * t]); } curve.push([0.452, 1.027], [0.0, 1.027]); run('wood', curve, -HW - 0.03, HW + 0.03, { dark: (x, y) => 0.62 + 0.3 * smooth(1.0, 0.95, y), soft: 0.003 }); }
  run('gold', slab(0.398, 0.411, 0.932, 0.944, 0.005), -HW - 0.008, HW + 0.008);
  run('white', slab(-0.07, 0.482, 1.026, DESK.top, 0.0155, 6), -HW - 0.056, HW + 0.056, { soft: 0.012, dark: (x, y) => 0.72 + 0.28 * smooth(1.028, 1.045, y) });
  const face = (x, y, d, o) => bow(x, y, FRONT + d, o), FRAME = [[0, 0, 0.6], [0.0005, 0.007, 0.8], [0.006, 0.013], [0.014, 0.0145], [0.021, 0.012], [0.025, 0.006, 0.7]], BEAD = [[0.025, 0.004, 0.6], [0.0265, 0.0088], [0.0305, 0.0108], [0.0345, 0.0088], [0.036, 0.0035, 0.6]], FIELD = [[0.036, 0.0035, 0.55], [0.05, 0.003, 0.8], [0.056, 0.004, 0.85], [0.086, 0.0125], [0.09, 0.0135]];
  for (const [x0, x1] of [[-1.07, -0.53], [0.53, 1.07]]) { panel('wood', face, x0, x1, 0.18, 0.88, FRAME); panel('gold', face, x0, x1, 0.18, 0.88, BEAD); panel('wood', face, x0, x1, 0.18, 0.88, FIELD, { fill: true, grain: 'y' }); }
  panel('wood', face, -0.45, 0.45, 0.18, 0.88, FRAME); panel('gold', face, -0.45, 0.45, 0.18, 0.88, BEAD); panel('red', face, -0.45, 0.45, 0.18, 0.88, [[0.036, 0.0035, 0.6], [0.046, 0.003, 0.9], [0.05, 0.003]], { fill: true });
  // The two ends: high in front, swept down to the height of a table behind
  const END = [[FRONT - 0.002, 0.09], [FRONT - 0.002, 1.0], [-0.03, 1.027]]; for (let i = 0; i <= 14; i++) { const t = i / 14; END.push([-0.05 - 0.21 * t, 1.01 - 0.24 * (0.5 - 0.5 * Math.cos(t * PI)) - 0.0]); } END.push([-0.56, 0.77], [-0.56, 0.0], [-0.0, 0.0]);
  for (const s of [-1, 1]) { const a = s < 0 ? -HW : HW - 0.045; run('wood', END, a, a + 0.045, { grain: 'y', dark: (x, y) => 0.5 + 0.5 * smooth(0, 0.14, y), soft: 0.005 }); const side = (z, y, d, o) => bow(s * (HW + d), y, z, o); panel('wood', side, -0.48, 0.32, 0.17, 0.68, FRAME); panel('gold', side, -0.48, 0.32, 0.17, 0.68, BEAD); panel('wood', side, -0.48, 0.32, 0.17, 0.68, FIELD, { fill: true }); }
  // ---------- Behind it: the place of whoever receives the guests ----------
  run('wood', slab(-0.615, 0.03, 0.742, 0.772, 0.009), -HW - 0.018, HW + 0.018, { soft: 0.007, dark: (x, y, z) => 1 - 0.35 * smooth(-0.1, 0.0, z) }); run('gold', slab(-0.6105, -0.58, 0.733, 0.7415, 0.004), -HW - 0.01, HW + 0.01);
  run('wood', slab(0.0, 0.025, 0.76, 1.028, 0.004), -HW + 0.03, HW - 0.03, { dark: (x, y) => 0.5 + 0.5 * smooth(0.77, 0.86, y) * smooth(1.03, 0.96, y) }); run('wood', slab(0.3, 0.335, 0.0, 0.75, 0.003), -HW + 0.03, HW - 0.03, { dark: () => 0.42 });
  const back = (x, y, d, o) => bow(x, y, -0.545 - d, o); for (const s of [-1, 1]) { const x0 = s < 0 ? -HW + 0.04 : 0.62, x1 = s < 0 ? -0.62 : HW - 0.04; run('wood', slab(-0.545, 0.3, 0.05, 0.74, 0.004), x0, x1, { dark: (x, y) => 0.45 + 0.55 * smooth(0.05, 0.2, y) }); for (const [y0, y1] of [[0.09, 0.33], [0.345, 0.535], [0.55, 0.72]]) { panel('wood', back, x0 + 0.02, x1 - 0.02, y0, y1, [[0, 0, 0.6], [0.001, 0.012, 0.9], [0.005, 0.016], [0.022, 0.016], [0.026, 0.013, 0.8], [0.03, 0.014]], { fill: true }); const k = bow((x0 + x1) / 2, (y0 + y1) / 2, -0.561, V()); add('gold', lathe([[0, 0.026], [0.009, 0.025], [0.0145, 0.019], [0.0135, 0.014], [0.006, 0.009], [0.006, 0.004], [0.016, 0.003], [0.017, 0]], 20), { m: at(k.x, k.y, k.z, -PI / 2) }); } }
  add('green', box(0.66, 0.008, 0.42, 0.003), { m: at(0, 0.776, -0.36) }); for (const x of [-1, 1]) for (const z of [-1, 1]) add('gold', box(0.05, 0.0025, 0.05, 0.001), { m: at(x * 0.306, 0.7808, -0.36 + z * 0.186) });
  // ---------- The armchair ----------
  { const X = (m) => at(0, 0, -1.0).multiply(m), leg = [[0, 0], [0.013, 0], [0.018, 0.008], [0.019, 0.024], [0.0135, 0.04], [0.0125, 0.05], [0.019, 0.15], [0.0245, 0.25], [0.026, 0.285], [0.0175, 0.303], [0.0165, 0.31], [0.0265, 0.322], [0.0265, 0.334], [0.0185, 0.346], [0.0185, 0.36], [0, 0.36]]; const dim = (x, y) => 0.55 + 0.45 * smooth(0, 0.2, y);
    for (const s of [-1, 1]) { add('wood', lathe(leg, 16), { m: X(at(s * 0.255, 0, 0.22)), dark: dim }); add('gold', new THREE.TorusGeometry(0.021, 0.0034, 6, 18).rotateX(PI / 2), { m: X(at(s * 0.255, 0.296, 0.22)) }); add('wood', box(0.056, 0.09, 0.056), { m: X(at(s * 0.255, 0.4, 0.22)) });
      const post = new THREE.CatmullRomCurve3([V(s * 0.235, 0.0, -0.31), V(s * 0.24, 0.2, -0.262), V(s * 0.245, 0.42, -0.24), V(s * 0.245, 0.6, -0.25)]); add('wood', new THREE.TubeGeometry(post, 12, 0.0225, 8), { dark: dim, m: X(at(0, 0, 0)), grain: 'y' });
      const arm = new THREE.CatmullRomCurve3([V(s * 0.25, 0.74, -0.27), V(s * 0.285, 0.715, -0.14), V(s * 0.305, 0.7, 0.03), V(s * 0.3, 0.695, 0.15), V(s * 0.296, 0.668, 0.205), V(s * 0.292, 0.62, 0.2), V(s * 0.276, 0.54, 0.165), V(s * 0.262, 0.44, 0.17)]); add('wood', new THREE.TubeGeometry(arm, 30, 0.0185, 8), { m: X(at(0, 0, 0)) }); add('velvet', new THREE.CapsuleGeometry(0.027, 0.17, 4, 12).rotateX(PI / 2).scale(1, 0.62, 1), { m: X(at(s * 0.299, 0.722, -0.045, -0.06, s * -0.09)) }); add('gold', new THREE.SphereGeometry(0.015, 18, 12).scale(0.5, 1, 1), { m: X(at(s * 0.314, 0.668, 0.2)) }); }
    for (const z of [0.228, -0.245]) add('wood', box(0.46, 0.075, 0.026), { m: X(at(0, 0.405, z)) }); for (const s of [-1, 1]) add('wood', box(0.026, 0.075, 0.44), { m: X(at(s * 0.262, 0.405, -0.01)) }); add('gold', box(0.555, 0.008, 0.53, 0.0038), { m: X(at(0, 0.447, -0.008)) });
    const seat = new RoundedBoxGeometry(0.55, 0.075, 0.525, 6, 0.034), p = seat.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + 0.022 * (1 - (p.getX(i) / 0.275) ** 2) * (1 - (p.getZ(i) / 0.265) ** 2)); seat.computeVertexNormals(); add('velvet', seat, { m: X(at(0, 0.484, -0.006)) });
    const arch = (w, y0, y1, r) => { const s = new THREE.Shape(); s.moveTo(-w + 0.02, y0); s.lineTo(w - 0.02, y0); s.quadraticCurveTo(w, y0, w, y0 + 0.02); s.lineTo(w + r * 0.3, y1 - 0.09); s.bezierCurveTo(w + r * 0.4, y1 - 0.02, w * 0.75, y1 - 0.03, w * 0.55, y1 + 0.005); s.bezierCurveTo(w * 0.3, y1 + 0.05, -w * 0.3, y1 + 0.05, -w * 0.55, y1 + 0.005); s.bezierCurveTo(-w * 0.75, y1 - 0.03, -w - r * 0.4, y1 - 0.02, -w - r * 0.3, y1 - 0.09); s.lineTo(-w, y0 + 0.02); s.quadraticCurveTo(-w, y0, -w + 0.02, y0); return s; }, B = X(at(0, 0.55, -0.262, -0.15)), thick = (s, d, b, seg = 5) => toCreasedNormals(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: seg, curveSegments: 12 }).translate(0, 0, -d / 2), 0.8);
    add('wood', thick(arch(0.24, 0, 0.56, 0.05), 0.022, 0.008), { m: B, grain: 'y' }); add('gold', thick(arch(0.205, 0.035, 0.525, 0.045), 0.038, 0.0025, 2), { m: B }); add('velvet', thick(arch(0.186, 0.052, 0.508, 0.04), 0.03, 0.016, 4), { m: B }); }
  // ---------- The lamp ----------
  const L = bow(-0.86, DESK.top, 0.2, V()), turnL = -0.86 / BOW, M = (x, y, z, rx = 0, ry = 0, rz = 0) => at(L.x, L.y, L.z, 0, turnL).multiply(at(x, y, z, rx, ry, rz));
  add('lamp', lathe([[0, 0.03], [0.012, 0.03], [0.02, 0.024], [0.05, 0.019], [0.072, 0.014], [0.082, 0.008], [0.083, 0.002], [0.08, 0]], 56), { m: M(0, 0, 0) }); add('lamp', lathe([[0.012, 0.02], [0.0135, 0.034], [0.0075, 0.045], [0.0065, 0.1], [0.0065, 0.17], [0.011, 0.178], [0.0135, 0.19], [0.011, 0.202], [0.0065, 0.21], [0.0065, 0.33], [0.012, 0.337], [0.012, 0.345], [0, 0.352]], 28), { m: M(0, 0, 0) });
  for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([V(0, 0.2, 0), V(s * 0.05, 0.215, 0), V(s * 0.112, 0.25, 0), V(s * 0.128, 0.3, 0), V(s * 0.128, 0.326, 0)]); add('lamp', new THREE.TubeGeometry(c, 18, 0.0045, 8), { m: M(0, 0, 0) }); add('lamp', new THREE.SphereGeometry(0.0095, 16, 12), { m: M(s * 0.131, 0.329, 0) }); }
  const shell = (r, l, open) => new THREE.LatheGeometry(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * PI; return new THREE.Vector2(Math.max(0.0001, Math.sin(a) ** 0.55 * r), -Math.cos(a) * l); }), 40, PI / 2 - open, PI + 2 * open).rotateZ(PI / 2);      // half of a long rounded shell, open below
  const glass = new THREE.MeshStandardMaterial({ color: 0x0a4a2c, roughness: 0.12, emissive: 0x18a056, emissiveIntensity: 0.12, side: THREE.FrontSide, emissiveMap: paint(128, 8, (x, W, H) => { const g = x.createLinearGradient(0, 0, W, 0); for (const [t, c] of [[0, '#fff'], [0.12, '#b8b8b8'], [0.3, '#5c5c5c'], [0.5, '#2c2c2c'], [0.7, '#5c5c5c'], [0.88, '#b8b8b8'], [1, '#fff']]) g.addColorStop(t, c); x.fillStyle = g; x.fillRect(0, 0, W, H); }) }), warm = new THREE.MeshBasicMaterial({ color: 0xfff0cc, side: THREE.DoubleSide }); lit.push(glass);
  const hood = new THREE.Mesh(shell(0.062, 0.133, 0.12), glass), inside = new THREE.Mesh(shell(0.0585, 0.129, 0.1), warm), hood0 = M(0, 0.327, 0); for (const o of [hood, inside]) { o.applyMatrix4(at(0, 0, 0, PI / 2)); o.applyMatrix4(hood0); group.add(o); }
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.5), new THREE.MeshBasicMaterial({ map: gleam(0.72, 0.5, 0.24), color: 0xffb45c, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })); pool.applyMatrix4(M(0.02, 0.0016, 0, -PI / 2)); pool.renderOrder = 4; pool.userData.noShadow = true; group.add(pool);

  const mats = { ...brassware(), lamp: brassware().gold, white: marble(0xe6dfd2, 0x857b6e, '0.5', { roughness: 0.2 }), red: marble(0x561214, 0xb98a74, '0.6', { roughness: 0.17 }), velvet: new THREE.MeshStandardMaterial({ color: 0x4c0a14, roughness: 0.9, vertexColors: true }), green: new THREE.MeshStandardMaterial({ color: 0x123a2a, roughness: 0.7, vertexColors: true }) };
  mats.lamp.emissive.set(0x4a2c08); lit.push(...Object.values(mats)); group.add(J.build(mats));
  // The word on its front, in gold
  { const word = paint(1536, 512, (x, w, h) => { const g = x.createLinearGradient(0, 120, 0, 330); g.addColorStop(0, '#fff0bd'); g.addColorStop(0.5, '#f0c868'); g.addColorStop(1, '#c98f35'); x.textAlign = 'center'; x.font = '700 236px "Cormorant Garamond", Georgia, serif'; x.letterSpacing = '14px'; for (const [dx, dy, f] of [[4, 6, 'rgba(18,3,2,0.8)'], [0, 0, g]]) { x.fillStyle = f; x.fillText('WELCOME', w / 2 + 7 + dx, 300 + dy); } x.fillStyle = g; x.fillRect(330, 372, 330, 5); x.fillRect(w - 660, 372, 330, 5); x.save(); x.translate(w / 2, 374); x.rotate(PI / 4); x.fillRect(-15, -15, 30, 30); x.restore(); for (const s of [-1, 1]) { x.save(); x.translate(w / 2 + s * 62, 374); x.rotate(PI / 4); x.fillRect(-7, -7, 14, 14); x.restore(); } }), w = 0.86, h = w / 3, g = new THREE.PlaneGeometry(w, h, 12, 1), p = g.attributes.position, q = V(); for (let i = 0; i < p.count; i++) { bow(p.getX(i), p.getY(i) + 0.55, FRONT + 0.0045, q); p.setXYZ(i, q.x, q.y, q.z); } g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ map: word, color: 0xffe6b0, metalness: 0.5, roughness: 0.35, emissive: 0xffd9a0, emissiveMap: word, emissiveIntensity: 0.3, transparent: true, depthWrite: false }), o = new THREE.Mesh(g, m); o.renderOrder = 2; o.userData.noShadow = true; lit.push(m); group.add(o); group.userData.word = m; }
  // Soft shadows on the floor
  for (const [w, d, z, s, a] of [[2.66, 1.36, -0.09, 0.3, 0.6], [0.9, 0.9, -1.0, 0.3, 0.45]]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shade(w, d, s), color: 0, transparent: true, opacity: a, depthWrite: false })); o.rotation.x = -PI / 2; o.position.set(0, 0.008, z); o.renderOrder = 3; o.userData.noShadow = true; group.add(o); }
  for (const m of lit) if (m.isMeshStandardMaterial && !m.transparent) sunlit(m, shared);
  group.position.set(DESK.x, 0, DESK.z); group.rotation.y = DESK.yaw; group.updateMatrixWorld(true);
  const body = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 + 0.06, DESK.top, 1.02), new THREE.MeshBasicMaterial({ visible: false })); body.position.set(0, DESK.top / 2, -0.09); body.userData.guest = 'desk'; body.userData.noShadow = true; group.add(body);
  const c = Math.cos(DESK.yaw), s = Math.sin(DESK.yaw), inDesk = (x, z) => { const a = x - DESK.x, b = z - DESK.z; return [a * c - b * s, a * s + b * c]; };
  // Where one walks round it: a box with round corners about the counter and the chair. edge() gives how far a place is from that line (less than nothing: inside) and the way straight out.
  const MID = -0.42, BX = 0.79, BZ = 0.5, ROUND = 0.6, edge = (x, z) => { const [a, b0] = inDesk(x, z), b = b0 - MID, qx = Math.abs(a) - BX, qz = Math.abs(b) - BZ, ox = Math.max(qx, 0), oz = Math.max(qz, 0), out = Math.hypot(ox, oz); let nx, nz, d; if (out > 1e-6) { nx = ox / out; nz = oz / out; d = out - ROUND; } else { nx = qx > qz ? 1 : 0; nz = 1 - nx; d = Math.max(qx, qz) - ROUND; } nx *= a < 0 ? -1 : 1; nz *= b < 0 ? -1 : 1; return { d, a, b: b0, x: nx * c + nz * s, z: nz * c - nx * s }; };
  const ring = Array.from({ length: 40 }, (_, i) => { const t = (i + 0.5) * PI / 20, X = Math.cos(t), Z = Math.sin(t), r = ROUND + 0.01, a = Math.sign(X) * BX + X * r, b = MID + Math.sign(Z) * BZ + Z * r; return [DESK.x + a * c + b * s, DESK.z + b * c - a * s]; });
  // The corners of the shortest way from one place to another that does not cross the desk
  function way(x0, z0, x1, z1) {
    const A = [x0, z0], B = [x1, z1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 0.05); let hits = false; for (let i = 1; i < n && !hits; i++) hits = edge(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n).d < -0.03; if (!hits) return [A, B];
    const e = edge(x0, z0), S = e.d < 0.02 ? [x0 + e.x * (0.02 - e.d), z0 + e.z * (0.02 - e.d)] : A, f = edge(x1, z1), T = f.d < 0.02 ? [x1 + f.x * (0.02 - f.d), z1 + f.z * (0.02 - f.d)] : B, cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const pts = [S, T, ...ring].sort((p, q) => p[0] - q[0] || p[1] - q[1]), half = (l) => { const h = []; for (const p of l) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }, hull = [...half(pts), ...half([...pts].reverse())], i = hull.indexOf(S), j = hull.indexOf(T); if (i < 0 || j < 0) return [A, B];
    const walk = (g) => { const o = [S]; for (let k = i; k !== j;) { k = (k + g + hull.length) % hull.length; o.push(hull[k]); } return o; }, long = (l) => l.reduce((m, p, k) => (k ? m + Math.hypot(p[0] - l[k - 1][0], p[1] - l[k - 1][1]) : 0), 0), one = walk(1), two = walk(-1), best = long(one) <= long(two) ? one : two; if (S !== A) best.unshift(A); if (T !== B) best.push(B); return best;
  }
  let seen = 1; return { group, edge, way, hit: body, lit, inDesk, toWorld: (x, z) => ({ x: DESK.x + x * c + z * s, z: DESK.z + z * c - x * s }),
    place(hall, house) { seen = 0.2 + 0.8 * house; lit.forEach((m) => { m.envMap = hall.room; m.needsUpdate = true; }); hall.block((x, z) => edge(x, z).d < -0.09); },
    light(house) { lit.forEach((m) => { m.envMapIntensity = (0.2 + 0.8 * house) / seen; }); group.userData.word.emissiveIntensity = 0.3 * (0.15 + 0.85 * house); pool.material.opacity = 0.08 + 0.5 * (1 - house); glass.emissiveIntensity = 0.12 + 0.75 * (1 - house); mats.lamp.emissiveIntensity = 1 - house; } };
}
