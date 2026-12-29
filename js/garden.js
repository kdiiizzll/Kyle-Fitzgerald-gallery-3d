// The garden on both sides of the Entrance Hall: a stone terrace with a balustrade, cypresses, olive trees, roses, lavender and
// lilies, and climbing roses round every window. It is really there, in depth, so it shifts against the valley as a visitor moves.
// The leaves and flowers are pictures of real little sprigs, grown by tools/garden.html (halls/garden.webp).
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), f = (v) => v.toFixed(4), PI = Math.PI;
const GROUND = -0.7, WALL = 6.76, EDGE = 15, FROM = -27, TO = 17;      // the terrace: its height, the hall's outer wall, the balustrade, and how far it runs along the hall
const SPRIG = { cypress: 0, olive: 1, white: 2, pink: 3, lavender: 4, lily: 5, box: 6, grass: 7 };

function grow(S, side) {
  let seed = side > 0 ? 4711 : 1877; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, R = (a, b) => a + (b - a) * rnd(), sun = S.dir;
  // What throws shade: round clouds of leaves, each with its middle, half widths and thickness
  const shade = [], blob = (c, r, k) => { const b = { c, r, k }; shade.push(b); return b; };
  function lit(p) {                                  // how much sun reaches a place: 0 to 1
    let t = 0; for (const b of shade) { const ox = (p.x - b.c.x) / b.r.x, oy = (p.y - b.c.y) / b.r.y, oz = (p.z - b.c.z) / b.r.z, dx = sun.x / b.r.x, dy = sun.y / b.r.y, dz = sun.z / b.r.z, a = dx * dx + dy * dy + dz * dz, h = ox * dx + oy * dy + oz * dz, c = ox * ox + oy * oy + oz * oz - 1, q = h * h - a * c; if (q <= 0) continue; const w = Math.sqrt(q), far = (-h + w) / a, near = Math.max(0, (-h - w) / a); if (far > near) t += (far - near) * b.k; }
    let l = Math.exp(-t); if (side < 0) { const y = 4.6 - (-p.x - WALL) * sun.y / sun.x; l *= THREE.MathUtils.smoothstep(p.y, y - 0.5, y + 0.5); } return l;      // west of the hall, its own shadow falls on the near part of the terrace
  }

  // ---------- Leaves and flowers: little pictures standing in the air ----------
  const cards = [];
  function card(c, right, up, w, h, sprig, normal, ao, sway, tint = 1, foot = false) { cards.push({ c, right, up, w, h, sprig, normal, ao, sway, tint, foot, flip: rnd() < 0.5 ? -1 : 1 }); }
  const facing = (n, lean, turn) => { const r = V().crossVectors(V(0, 1, 0), n); if (r.lengthSq() < 1e-4) r.set(1, 0, 0); r.normalize(); const u = V().crossVectors(n, r).normalize(); return [r.clone().applyAxisAngle(n, turn), u.applyAxisAngle(n, turn).lerp(V(0, 1, 0), lean).normalize()]; };
  function cypress(x, z, H, wide, thick = 92) {
    const y0 = GROUND, prof = (t) => wide * Math.pow(Math.max(0, 1 - Math.pow(t, 2.3)), 0.75) * Math.min(1, 0.55 + t * 4), n = Math.round(H * wide * thick); for (let i = 0; i < 4; i++) blob(V(x, y0 + H * (0.14 + 0.23 * i), z), V(prof(0.14 + 0.23 * i), H * 0.17, prof(0.14 + 0.23 * i)), 3.2);
    core(x, y0, z, H * 0.96, (t) => prof(t) * 0.7);
    for (let i = 0; i < n; i++) { const t = Math.pow((i + rnd()) / n, 0.92) * 0.985, a = i * 2.39996 + R(-0.4, 0.4), r = prof(t) * R(0.74, 1.0), nrm = V(Math.cos(a), 0.22, Math.sin(a)).normalize(), k = R(0.44, 0.7) * (1 - 0.35 * t); const [r_, u_] = facing(nrm.clone().add(V(R(-0.5, 0.5), 0, R(-0.5, 0.5))).normalize(), 0.7, R(-0.22, 0.22)); card(V(x + Math.cos(a) * r, y0 + 0.15 + t * H, z + Math.sin(a) * r), r_, u_, k * 0.78, k * 1.25, SPRIG.cypress, nrm, 0.62 + 0.38 * r / Math.max(0.05, prof(t)), 0.012 + 0.05 * t * t, R(0.8, 1.2)); }
  }
  function crown(c, r, n, size, sprig, o = {}) {      // a rounded head of leaves
    if (o.k !== 0) blob(c, r, o.k || 1.1); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996 + R(-0.3, 0.3), q = Math.sqrt(1 - y * y), nrm = V(Math.cos(a) * q, y, Math.sin(a) * q), deep = o.fill ? Math.cbrt(R(o.fill, 1)) : R(0.82, 1.04), p = V(c.x + nrm.x * r.x * deep, c.y + nrm.y * r.y * deep, c.z + nrm.z * r.z * deep), s = size * R(0.75, 1.25); const kind = Array.isArray(sprig) ? sprig[Math.floor(rnd() * sprig.length)] : sprig; const [r_, u_] = facing(nrm.clone().add(V(R(-0.7, 0.7), R(-0.4, 0.6), R(-0.7, 0.7))).normalize(), o.lean || 0, R(-PI, PI) * (o.spin ?? 1)); card(p, r_, u_, s, s, kind, nrm, (o.tone ? 0.62 : 0.45) + (o.tone ? 0.38 : 0.55) * deep * (0.7 + 0.3 * nrm.y), o.sway ?? 0.02, 1 + (o.tone ?? 0.15) * R(-1, 1)); }
  }
  function olive(x, z, H) {
    const y0 = GROUND, fork = V(x + R(-0.15, 0.15), y0 + H * 0.3, z + R(-0.15, 0.15)); trunk([V(x, y0 - 0.05, z), V(x + R(-0.12, 0.12), y0 + H * 0.15, z + R(-0.12, 0.12)), fork], 0.2, 0.14, true);
    const n = 9; for (let i = 0; i < n; i++) { const a = i * 2.4 + R(-0.35, 0.35), out = i === n - 1 ? 0.15 : R(0.5, 1.15) * H * 0.25, c = V(x + Math.cos(a) * out, y0 + H * (i === n - 1 ? 0.84 : R(0.5, 0.8)), z + Math.sin(a) * out), s = H * R(0.085, 0.145); trunk([fork, fork.clone().lerp(c, 0.55).add(V(0, -0.12, 0)), c], 0.085, 0.025); crown(c, V(s * 1.25, s * 0.85, s * 1.25), 120, 0.4, SPRIG.olive, { fill: 0.05, tone: 0.05, sway: 0.035, k: 0.75 }); }
  }

  // ---------- Stone, earth and wood ----------
  const sp = [], sn = [], sc = [], ix = [], put = (p, n, c, ao) => { sp.push(p.x, p.y, p.z); sn.push(n.x, n.y, n.z); sc.push(c, ao); return sp.length / 3 - 1; };      // c: 0 stone, 1 ground, 2 bark, 3 the dark heart of a tree
  function lathe(x, y, z, rows, N, kind = 0, ao = () => 1) { const o = sp.length / 3; rows.forEach(([r, h], j) => { const a = rows[Math.max(0, j - 1)], b = rows[Math.min(rows.length - 1, j + 1)], l = Math.hypot(b[1] - a[1], b[0] - a[0]) || 1, ny = (a[0] - b[0]) / l, nr = (b[1] - a[1]) / l; for (let i = 0; i <= N; i++) { const t = i / N * 2 * PI; put(V(x + Math.cos(t) * r, y + h, z + Math.sin(t) * r), V(Math.cos(t) * nr, ny, Math.sin(t) * nr), kind, ao(j / (rows.length - 1))); } }); for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < N; i++) { const a = o + j * (N + 1) + i, b = a + N + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
  function core(x, y, z, H, prof) { lathe(x, y, z, [0, 0.08, 0.3, 0.6, 0.85, 1].map((t) => [prof(t), t * H]), 7, 3); }
  function block(x0, y0, z0, x1, y1, z1, ao = 1, foot = ao) { for (const [n, c] of [[[1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]], [[-1, 0, 0], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]]], [[0, 0, 1], [[x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]]], [[0, 0, -1], [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]]], [[0, 1, 0], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]]]]) { const cuts = Math.max(1, Math.round((n[0] || n[1] ? z1 - z0 : 0) / 0.9)); for (let i = 0; i < cuts; i++) { const at = c.map((p) => put(V(p[0], p[1], n[2] ? p[2] : z0 + (z1 - z0) * (i + (p[2] > (z0 + z1) / 2 ? 1 : 0)) / cuts), V(...n), 0, p[1] === y0 ? foot : ao)); ix.push(at[0], at[1], at[2], at[0], at[2], at[3]); } } }
  function trunk(pts, r0, r1, gnarled) { const curve = new THREE.CatmullRomCurve3(pts), M = gnarled ? 9 : 5, N = gnarled ? 10 : 5, o = sp.length / 3; for (let j = 0; j <= M; j++) { const t = j / M, p = curve.getPoint(t), d = curve.getTangent(t), a = V().crossVectors(d, V(0.3, 0, 1)).normalize(), b = V().crossVectors(d, a); for (let i = 0; i <= N; i++) { const w = (i % N) / N * 2 * PI, n = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)), r = (r0 + (r1 - r0) * t) * (gnarled ? 1 + 0.22 * Math.sin(w * 3 + t * 5) + 0.14 * Math.sin(w * 5 - t * 7) + 0.7 * Math.pow(1 - t, 6) : 1); put(p.clone().addScaledVector(n, r), n, 2, 0.85); } } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const k = o + j * (N + 1) + i, l = k + N + 1; ix.push(k, k + 1, l, k + 1, l + 1, l); } }

  const at = side > 0 ? { cypress: [[13.2, 12.6, 7.6], [13.9, 8.6, 8.8], [13.4, -0.8, 8.2], [12.7, -9.2, 7.2], [13.9, -10.6, 8.9], [13.4, -18.2, 8.4], [13.2, -23, 7.8]], olive: [[12.6, 4.3, 4.7], [13.0, -5.2, 4.3], [12.4, -14.6, 4.8]] }
    : { cypress: [[13.4, 13.2, 8.1], [13.2, 6.4, 7.4], [13.9, 5.1, 8.9], [13.5, -5.2, 8.3], [13.4, -14.2, 7.9], [13.9, -15.6, 9.0], [13.3, -23.4, 8.2]], olive: [[12.7, 9.8, 4.5], [12.8, 0.6, 4.7], [12.6, -9.8, 4.6], [12.6, -19.2, 4.6]] };
  for (const [x, z, H] of at.cypress) cypress(side * x, z, H, R(0.52, 0.66)); for (const [x, z, H] of at.olive) olive(side * x, z, H);
  for (const z of [FROM - 0.6, TO + 0.6]) for (let k = 0; k < 6; k++) cypress(side * (8 + k * 1.35), z + R(-0.3, 0.3), R(5.6, 7.4), 0.72, 42);      // the ends of the terrace are closed by a row of cypresses

  // the balustrade: piers with urns of flowers, a rail, turned balusters
  const X = side * EDGE, STEP = 4.4, x0 = X - 0.2, x1 = X + 0.2, URN = [[0.1, 0], [0.17, 0.02], [0.17, 0.06], [0.07, 0.11], [0.06, 0.17], [0.15, 0.24], [0.25, 0.36], [0.27, 0.46], [0.24, 0.53], [0.3, 0.58], [0.31, 0.62], [0.25, 0.62], [0.2, 0.56]];
  block(x0 - 0.03, GROUND - 0.4, FROM, x1 + 0.03, GROUND + 0.16, TO, 0.9, 0.5); block(x0, GROUND + 0.8, FROM, x1, GROUND + 0.95, TO, 1, 0.6);
  let pier = 0; for (let z = FROM; z <= TO + 0.01; z += STEP, pier++) { block(X - 0.28, GROUND - 0.4, z - 0.28, X + 0.28, GROUND + 0.98, z + 0.28, 1, 0.6); block(X - 0.34, GROUND + 0.98, z - 0.34, X + 0.34, GROUND + 1.08, z + 0.34); lathe(X, GROUND + 1.08, z, URN, 14); const c = V(X, GROUND + 1.95, z), kind = pier % 2 ? SPRIG.pink : SPRIG.white; crown(c, V(0.46, 0.36, 0.46), 30, 0.44, SPRIG.box, { k: 2.4, sway: 0.006 }); crown(c, V(0.5, 0.4, 0.5), 26, 0.46, kind, { k: 0, sway: 0.006, spin: 0.3 });
    if (z + 1 < TO) for (let i = 1; i < 14; i++) lathe(X, GROUND + 0.16, z + 0.28 + (STEP - 0.56) * (i - 0.5) / 13, [[0.075, 0.03], [0.045, 0.09], [0.088, 0.22], [0.078, 0.3], [0.04, 0.45], [0.072, 0.58], [0.072, 0.64]], 6, 0, (t) => 0.55 + 0.35 * Math.sin(t * PI)); }
  // beds along the balustrade: lavender, lilies and roses by turns, with a low box edging
  for (let z = FROM + 0.4; z < TO - 0.4; z += 0.3) { const k = Math.sin(z * 0.9 + side) + 0.6 * Math.sin(z * 2.1 + 1.3 * side), kind = k > 0.85 ? SPRIG.lily : k > -0.35 ? SPRIG.lavender : SPRIG.pink; for (let i = 0; i < 2; i++) { const p = V(X - side * R(0.45, 1.35), GROUND, z + R(-0.12, 0.12)); if (kind === SPRIG.pink) { crown(p.clone().setY(GROUND + 0.36), V(0.34, 0.34, 0.3), 9, 0.42, [SPRIG.box, SPRIG.pink, rnd() < 0.3 ? SPRIG.white : SPRIG.pink], { sway: 0.01, spin: 0.3, k: 0.9 }); continue; } const h = kind === SPRIG.lily ? R(0.95, 1.2) : R(0.6, 0.78), a = R(0, PI); for (const b of [0, PI / 2]) card(p.clone().setY(GROUND + h / 2), V(Math.cos(a + b), 0, Math.sin(a + b)), V(0, 1, 0), h * 0.92, h, kind, V(-side * 0.25, 0.95, 0.1).normalize(), 0.9, 0.04, R(0.88, 1.12), true); } }
  for (let z = FROM + 0.3; z < TO; z += 0.24) { const p = V(X - side * 1.72, GROUND + 0.16, z); for (let i = 0; i < 2; i++) { const nrm = V(-side * R(0.2, 1), R(0.4, 1), R(-0.4, 0.4)).normalize(), [r_, u_] = facing(nrm, 0, R(-PI, PI)); card(p.clone().add(V(R(-0.06, 0.06), R(-0.02, 0.09), 0)), r_, u_, 0.36, 0.36, SPRIG.box, nrm, 0.85, 0.002, R(0.85, 1.1)); } }
  for (let i = 0; i < 260; i++) { const p = V(side * R(11.0, 13.0), GROUND, R(FROM, TO)), h = R(0.16, 0.34), a = R(0, PI); card(p.setY(GROUND + h / 2), V(Math.cos(a), 0, Math.sin(a)), V(0, 1, 0), h * 1.5, h, SPRIG.grass, V(0, 1, 0), 0.9, 0.03, R(0.85, 1.15), true); }

  // climbing roses round the outside of each window: thickest at one shoulder, with a few loose ends
  const windows = S.holes.filter((h) => h.x !== undefined && Math.sign(h.x) === side); windows.forEach((w, wi) => {
    const spring = w.y1 - w.w, heavy = (wi % 2 ? 0.72 : 0.28), n = 120; for (let i = 0; i < n; i++) { const t = (i + rnd()) / n, more = Math.exp(-(((t - heavy) / 0.2) ** 2)), L = spring - w.y0, whole = 2 * L + PI * w.w, s = t * whole; let y, z, ny, nz; if (s < L) { y = w.y0 + s; z = -w.w; ny = 0; nz = -1; } else if (s < L + PI * w.w) { const a = PI - (s - L) / w.w; y = spring + Math.sin(a) * w.w; z = Math.cos(a) * w.w; ny = Math.sin(a); nz = Math.cos(a); } else { y = spring - (s - L - PI * w.w); z = w.w; ny = 0; nz = 1; }
      const end = Math.min(t, 1 - t); if (end < 0.07 + 0.05 * Math.sin(wi * 2.3 + (t > 0.5 ? 2 : 0))) continue; const in_ = R(-0.2, 0.02) + 0.13 * more * rnd(), c = V(side * (WALL + R(0.06, 0.3)), y - ny * in_, w.z + z - nz * in_), nrm = V(-side * 0.75, 0.3 - ny * 0.4, -nz * 0.5).normalize(), size = R(0.2, 0.36) * (1 + 0.25 * more) * Math.min(1, 0.55 + end * 3), kind = rnd() < 0.26 + 0.3 * more ? (wi % 2 ? SPRIG.pink : SPRIG.white) : SPRIG.box; const [r_, u_] = facing(V(-side, R(-0.3, 0.3), R(-0.4, 0.4)).normalize(), 0, kind === SPRIG.box ? R(-PI, PI) : R(-0.6, 0.6)); card(c, r_, u_, size * (kind === SPRIG.box ? 1.35 : 1), size * (kind === SPRIG.box ? 1.35 : 1), kind, nrm, 0.95, 0.012, R(0.85, 1.12)); } });

  // the ground, laid last so that it can lie in everyone's shade
  const gx = 20, gz = 76, o = sp.length / 3; for (let j = 0; j <= gz; j++) for (let i = 0; i <= gx; i++) put(V(side * (WALL + (EDGE - WALL) * i / gx), GROUND, FROM - 1.5 + (TO - FROM + 3) * j / gz), V(0, 1, 0), 1, 1); for (let j = 0; j < gz; j++) for (let i = 0; i < gx; i++) { const a = o + j * (gx + 1) + i, b = a + gx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }

  // ---------- Into the shapes the headset draws: one for the solid things, one for the leaves ----------
  const p = V(), light = new Float32Array(sp.length / 3); for (let i = 0; i < light.length; i++) { p.set(sp[i * 3], sp[i * 3 + 1], sp[i * 3 + 2]); light[i] = sc[i * 2] > 2.5 ? 0.45 : lit(p.addScaledVector(sun, 0.12)); }
  const solid = new THREE.BufferGeometry(); solid.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); solid.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3)); solid.setAttribute('aKind', new THREE.Float32BufferAttribute(sc, 2)); solid.setAttribute('aSun', new THREE.BufferAttribute(light, 1)); solid.setIndex(ix);
  cards.sort((a, b) => Math.abs(a.c.x) - Math.abs(b.c.x));      // the nearest first, so that what they hide need not be painted
  const n = cards.length, lp = new Float32Array(n * 12), ln = new Float32Array(n * 12), lu = new Float32Array(n * 8), la = new Float32Array(n * 16), li = new Uint32Array(n * 6);
  cards.forEach((c, k) => { const l = lit(c.c), u0 = (c.sprig % 4) / 4, v0 = c.sprig < 4 ? 0.5 : 0, e = 0.004; for (let q = 0; q < 4; q++) { const a = q & 1 ? 1 : -1, b = q & 2 ? 1 : -1, i = k * 4 + q; p.copy(c.c).addScaledVector(c.right, a * c.w / 2).addScaledVector(c.up, b * c.h / 2); lp.set([p.x, p.y, p.z], i * 3); ln.set([c.normal.x, c.normal.y, c.normal.z], i * 3); lu.set([u0 + e + (a * c.flip * 0.5 + 0.5) * (0.25 - 2 * e), v0 + e * 2 + (b * 0.5 + 0.5) * (0.5 - 4 * e)], i * 2); la.set([l, c.ao, c.foot ? (b > 0 ? c.sway : 0) : c.sway * (b > 0 ? 1.3 : 0.7), c.tint], i * 4); } li.set([0, 1, 2, 2, 1, 3].map((q) => k * 4 + q), k * 6); });
  const leaves = new THREE.BufferGeometry(); leaves.setAttribute('position', new THREE.BufferAttribute(lp, 3)); leaves.setAttribute('normal', new THREE.BufferAttribute(ln, 3)); leaves.setAttribute('uv', new THREE.BufferAttribute(lu, 2)); leaves.setAttribute('aLeaf', new THREE.BufferAttribute(la, 4)); leaves.setIndex(new THREE.BufferAttribute(li, 1)); return { solid, leaves };
}

const END = `
  l *= mix(vec3(0.018, 0.024, 0.045), vec3(1.0), clamp((uHouse - 0.12) / 0.88, 0.0, 1.0)); gl_FragColor = vec4(l, `;
export function garden(S, sprigs, shared) {
  const group = new THREE.Group(), u = { uTime: shared.uTime, uHouse: shared.uHouse, uDir: { value: S.dir }, uDay: { value: V(...S.sun) }, uBlue: { value: V(...S.day) }, tSprigs: { value: sprigs } };
  const stone = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: 'attribute vec2 aKind; attribute float aSun; varying vec3 vP, vN; varying vec3 vK; void main() { vP = position; vN = normal; vK = vec3(aKind, aSun); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec3 vP, vN, vK; uniform vec3 uDir, uDay, uBlue; uniform float uHouse;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
void main() {
  vec3 n = normalize(vN), c; vec2 q = vK.x > 0.5 && vK.x < 1.5 ? vP.xz : vec2(vP.x + vP.z, vP.y * 1.3 + vP.x * 0.4); float a = ns(q * 1.7), b = ns(q * 7.0 + 3.0), d = ns(q * 31.0), grit = a * 0.4 + b * 0.35 + d * 0.25;
  if (vK.x < 0.5) { c = mix(vec3(0.42, 0.37, 0.29), vec3(0.72, 0.66, 0.55), grit); c = mix(c, vec3(0.2, 0.2, 0.13), 0.55 * smoothstep(0.55, 0.8, a * 0.5 + b * 0.5)); }      // old limestone with a little moss
  else if (vK.x < 1.5) { float x = abs(vP.x); vec2 t = vec2(x, vP.z) / 0.62; t.x += 0.5 * mod(floor(t.y), 2.0); vec2 e = abs(fract(t) - 0.5); float gap = smoothstep(0.468, 0.49, max(e.x, e.y)), w = clamp(fwidth(t.x) * 6.0, 0.0, 1.0); vec3 flag = mix(vec3(0.46, 0.41, 0.33), vec3(0.68, 0.61, 0.5), grit) * (0.82 + 0.3 * h(floor(t))); flag = mix(flag, vec3(0.13, 0.14, 0.07), gap * (1.0 - 0.7 * w)); vec3 lawn = mix(vec3(0.05, 0.11, 0.02), vec3(0.15, 0.23, 0.05), a * 0.3 + b * 0.3 + d * 0.4); float bed = smoothstep(13.25, 13.35, x); c = mix(flag, lawn, smoothstep(10.95, 11.05, x + 0.08 * (d - 0.5))); c = mix(c, mix(vec3(0.05, 0.08, 0.02), vec3(0.1, 0.075, 0.045), b), bed); }
  else c = vK.x < 2.5 ? mix(vec3(0.1, 0.085, 0.065), vec3(0.3, 0.26, 0.21), ns(vec2((vP.x + vP.z) * 26.0, vP.y * 5.0)) * 0.7 + 0.3 * d) : vec3(0.035, 0.075, 0.022);
  vec3 l = c * (uDay * max(dot(n, uDir), 0.0) * vK.z + uBlue * vK.y * (0.34 + 0.2 * n.y) + vec3(0.16, 0.13, 0.08) * vK.y * (0.5 - 0.5 * n.y));` + END + `1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  // Leaves: lit in front, glowing when the sun stands behind them, stirring in a light breeze
  const leaf = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: `attribute vec4 aLeaf; uniform float uTime; varying vec3 vP, vN; varying vec4 vL; varying vec2 vUv;
void main() { vec3 p = position; float t = uTime, gust = 0.55 + 0.45 * sin(t * 0.31 + p.z * 0.12) * sin(t * 0.17 + 1.3); p += aLeaf.z * gust * vec3(sin(t * 1.3 + p.z * 0.6 + p.y * 0.3) + 0.4 * sin(t * 3.1 + p.x * 5.0 + p.y * 4.0), 0.3 * sin(t * 2.3 + p.x * 3.0 + p.z * 4.0), 0.8 * sin(t * 1.1 + p.x * 0.7 + p.y * 0.4) + 0.4 * sin(t * 2.7 + p.z * 6.0)); vP = p; vN = normal; vL = aLeaf; vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, fragmentShader: `varying vec3 vP, vN; varying vec4 vL; varying vec2 vUv; uniform vec3 uDir, uDay, uBlue; uniform float uHouse; uniform sampler2D tSprigs;
void main() {
  vec4 t = texture2D(tSprigs, vUv); vec2 px = fwidth(vUv) * vec2(2048.0, 1024.0); float small = max(0.0, log2(max(px.x, px.y))), a = t.a * (1.0 + small * 0.2); a = clamp((a - 0.45) / max(fwidth(a), 0.02) + 0.5, 0.0, 1.0); if (a < 0.03) discard;      // leaves keep their fullness when they are far away
  vec3 c = t.rgb / max(t.a, 0.01); c = c * c * (0.6 + 0.4 * c); c *= vL.w; vec3 see = normalize(cameraPosition - vP), n = normalize(vN); float s = dot(n, uDir), pale = smoothstep(0.1, 0.5, min(c.r, c.b)), back = max(dot(-see, uDir), 0.0); vec3 through = mix(c * vec3(1.35, 1.35, 0.5), c * vec3(0.75, 0.62, 0.5), pale) * (0.2 * max(-s, 0.0) + 0.42 * back * back * back);
  vec3 l = (c * (0.18 + 0.82 * clamp(s * 0.8 + 0.2, 0.0, 1.0)) + through) * uDay * vL.x + c * uBlue * vL.y * (0.42 + 0.2 * n.y);` + END + `a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const made = [], sides = []; for (const side of [-1, 1]) { const part = new THREE.Group(); part.userData.side = side; group.add(part); sides.push(part); const g = grow(S, side); for (const [geo, m, order] of [[g.solid, stone, 2], [g.leaves, leaf, 3]]) { geo.computeBoundingSphere(); const o = new THREE.Mesh(geo, m); o.matrixAutoUpdate = false; o.renderOrder = order; o.userData.noShadow = true; part.add(o); made.push(geo); } }
  group.userData.noShadow = true; // A garden is seen only through the windows on its side: whoever looks another way need not have it drawn
  const at = V(), way = V(), WIDE = Math.cos(75 * PI / 180), zs = S.holes.filter((h) => h.x !== undefined).flatMap((h) => [h.z - h.w, h.z + h.w]), z0 = Math.min(...zs), z1 = Math.max(...zs);
  function watch(camera) { camera.getWorldPosition(at); camera.getWorldDirection(way); const steep = Math.abs(way.y) > 0.6, l = Math.hypot(way.x, way.z) || 1; for (const part of sides) { let seen = steep; for (const z of [z0, z0 * 0.67 + z1 * 0.33, z0 * 0.33 + z1 * 0.67, z1, Math.min(z1, Math.max(z0, at.z))]) { const dx = part.userData.side * 6.49 - at.x, dz = z - at.z; if ((dx * way.x + dz * way.z) / (l * (Math.hypot(dx, dz) || 1)) > WIDE) seen = true; } part.visible = seen; } }
  return { group, watch, close() { made.forEach((g) => g.dispose()); stone.dispose(); leaf.dispose(); sprigs.dispose(); } };
}
