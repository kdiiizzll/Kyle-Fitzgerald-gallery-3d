// The skin of the hands: folds at the joints, the lines of the palm, veins, tendons, fingerprints and nails.
// It is worked out once by the graphics chip, laid out flat as two pictures (relief and colour), and shared by both hands.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TONE = '#c4947a';      // a middle skin tone

// ---------- A rounder hand, with a wrist and the start of a forearm ----------
// Everything is measured from the wrist: x across, y out of the back of the hand, z back towards the elbow.
const SEATS = 4;             // a point of the skin follows up to four bones
export function shapeHand(geometry, toWrist, wristBone, s) {
  const src = geometry.attributes, n0 = src.position.count, nm = new THREE.Matrix3().getNormalMatrix(toWrist), P = [], N = [], U = [], B = [], v = V(0, 0, 0);
  for (let i = 0; i < n0; i++) { P.push(v.fromBufferAttribute(src.position, i).applyMatrix4(toWrist).clone()); N.push(v.fromBufferAttribute(src.normal, i).applyMatrix3(nm).normalize().clone()); U.push([src.uv.getX(i), src.uv.getY(i)]); const b = []; for (let k = 0; k < SEATS; k++) { const w = src.skinWeight.getComponent(i, k); if (w > 0) b.push([src.skinIndex.getComponent(i, k), w]); } B.push(b); }
  // The flat end of the wrist goes: the arm carries on from there
  const ix = geometry.index.array, tri = []; for (let i = 0; i < ix.length; i += 3) { const cap = [0, 1, 2].every((k) => U[ix[i + k]][0] < 0.4 && U[ix[i + k]][1] < 0.3); if (!cap) tri.push([ix[i], ix[i + 1], ix[i + 2]]); }
  // Each triangle becomes four, the new points swelling out to follow the curve between the old ones
  const mid = new Map(), e = V(0, 0, 0), half = (a, b) => {
    const key = a < b ? a * 65536 + b : b * 65536 + a; if (mid.has(key)) return mid.get(key); e.subVectors(P[b], P[a]); const p = P[a].clone().lerp(P[b], 0.5).addScaledVector(N[a], -e.dot(N[a]) / 8).addScaledVector(N[b], e.dot(N[b]) / 8);
    const w = new Map(); for (const [j, k] of [...B[a], ...B[b]]) w.set(j, (w.get(j) || 0) + k / 2); P.push(p); N.push(N[a].clone().add(N[b]).normalize()); U.push([(U[a][0] + U[b][0]) / 2, (U[a][1] + U[b][1]) / 2]); B.push([...w].sort((x, y) => y[1] - x[1]).slice(0, SEATS)); mid.set(key, P.length - 1); return P.length - 1; };
  let out = []; for (const [a, b, c] of tri) { const x = half(a, b), y = half(b, c), z = half(c, a); out.push(a, x, z, x, b, y, z, y, c, x, y, z); }
  // Then once more, only where it still turns a corner: fingertips and the sides of the fingers
  { const more = [], sharp = (a, b) => P[a].z < -0.02 && N[a].dot(N[b]) < 0.955; for (let i = 0; i < out.length; i += 3) { let t = [out[i], out[i + 1], out[i + 2]], k = [0, 1, 2].map((j) => sharp(t[j], t[(j + 1) % 3])); const c = k.filter(Boolean).length; if (!c) { more.push(...t); continue; } while (c === 1 ? !k[0] : c === 2 && k[2]) { t = [t[1], t[2], t[0]]; k = [k[1], k[2], k[0]]; }
    const [p, q, r] = t, x = half(p, q); if (c === 1) more.push(p, x, r, x, q, r); else { const y = half(q, r); if (c === 2) more.push(x, q, y, p, x, y, p, y, r); else { const z = half(r, p); more.push(p, x, z, x, q, y, z, y, r, x, y, z); } } } out = more; }
  // The open rim, as one ring of points round the wrist
  const at = (i) => P[i].x.toFixed(5) + ',' + P[i].y.toFixed(5) + ',' + P[i].z.toFixed(5), edges = new Map(); for (let i = 0; i < out.length; i += 3) for (let k = 0; k < 3; k++) { const a = at(out[i + k]), b = at(out[i + (k + 1) % 3]); if (edges.has(b + '|' + a)) edges.delete(b + '|' + a); else edges.set(a + '|' + b, out[i + k]); }
  const round = (p) => { const a = Math.atan2(p.y, p.x * s); return a / (2 * Math.PI) + 0.5; }, rim = [...edges.values()].filter((i) => P[i].z > 0).sort((a, b) => round(P[a]) - round(P[b]));
  const ROWS = 11, END = 0.13, cols = rim.length + 1, first = P.length, on = (a, z) => { const k = THREE.MathUtils.smoothstep(z, 0.01, 0.12); return [Math.cos(a) * (0.0286 + 0.0046 * k), Math.sin(a) * (0.0202 + 0.0068 * k)]; };
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c < cols; c++) {
    const i = rim[c % rim.length], p = P[i], t = r / ROWS, z = p.z + (END - p.z) * t, k = THREE.MathUtils.smoothstep(z - p.z, 0, 0.03), a = Math.atan2(p.y / 0.0185, p.x / 0.0272), [x, y] = on(a, z);
    P.push(V(p.x + (x - p.x) * k, p.y + (y - p.y) * k, z)); const o = V(Math.cos(a) / 0.0272, Math.sin(a) / 0.0185, 0).normalize().multiplyScalar(k).addScaledVector(N[i], 1 - k).normalize(); N.push(o); const u = c === rim.length ? 1 + round(P[rim[0]]) : round(p); U.push([0.672 + 0.316 * u / 1.04, 0.697 + 0.288 * t]); B.push([[wristBone, 1]]);
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < cols - 1; c++) { const a = first + r * cols + c, b = a + 1, d = a + cols, f = d + 1; if (s > 0) out.push(a, b, d, b, f, d); else out.push(a, d, b, b, d, f); }
  const g = new THREE.BufferGeometry(), n = P.length, skin = new Uint16Array(n * 4), load = new Float32Array(n * 4); B.forEach((b, i) => { const sum = b.reduce((q, w) => q + w[1], 0) || 1; b.forEach(([j, w], k) => { skin[i * 4 + k] = j; load[i * 4 + k] = w / sum; }); });
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.flatMap((p) => p.toArray())), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N.flatMap((p) => p.toArray())), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U.flat()), 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(skin, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(load, 4)); g.setIndex(out); return g;
}

// ---------- The relief and the colour ----------
const CURVES = [ // seen from above, x across and z along the hand: [points, half width, height, on the palm, tapering]
  [[[-0.0405, -0.066], [-0.022, -0.071], [-0.004, -0.0785], [0.0115, -0.0905]], 0.00062, -0.00062, 1],                                      // the heart line
  [[[0.0395, -0.071], [0.021, -0.0655], [0.001, -0.0565], [-0.0245, -0.0425]], 0.0006, -0.0006, 1],                                          // the head line
  [[[0.0395, -0.0725], [0.0215, -0.0625], [0.0075, -0.043], [0.0035, -0.022], [0.0085, -0.005]], 0.0006, -0.00066, 1],                       // the line of life
  [[[-0.001, -0.012], [-0.0035, -0.038], [-0.002, -0.07]], 0.00045, -0.00016, 1],                                                          // fate
  [[[-0.0125, -0.082], [-0.0085, -0.06], [-0.0125, -0.036], [-0.006, -0.013], [-0.010, 0.02], [-0.014, 0.06], [-0.012, 0.13]], 0.0018, 0.00062, 0],      // veins on the back
  [[[0.0125, -0.083], [0.0085, -0.062], [0.0125, -0.043], [0.004, -0.026], [-0.0065, -0.012]], 0.0016, 0.00055, 0],
  [[[-0.0275, -0.071], [-0.0215, -0.052], [-0.0215, -0.03], [-0.0095, -0.02]], 0.0014, 0.0005, 0],
  [[[0.030, -0.045], [0.0215, -0.03], [0.0175, -0.008], [0.0145, 0.02], [0.018, 0.06], [0.015, 0.13]], 0.0018, 0.00055, 0],
  [[[-0.0085, -0.06], [0.0, -0.053], [0.0095, -0.056]], 0.0012, 0.0004, 0],
];
const STEPS = 10, LINES = CURVES.length;
const BAKE = /* glsl */`
  precision highp float; varying vec3 vP, vN; uniform mat4 uJ[24]; uniform vec4 uLine[${LINES * STEPS}]; uniform vec4 uKind[${LINES}]; uniform vec3 uSkin; uniform float uColour, uEnd[4];
  float h, crease, blood, dark, nail, moon, edge, rim, fine, vein;
  float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float ns(vec3 x) { vec3 i = floor(x) + 200.0, f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float cells(vec3 x) { vec3 i = floor(x), f = fract(x); float a = 9.0, b = 9.0; for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int l = -1; l <= 1; l++) { vec3 g = vec3(l, j, k), r = g + 0.15 + 0.7 * h33(i + g + 200.0) - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return sqrt(b) - sqrt(a); }
  float bell(float d, float w) { d /= w; return exp(-d * d); }
  // A joint: folds across its back, creases on the inside
  void joint(int k, vec3 p, vec3 n, float size, float back, float inside) {
    vec3 q = (uJ[k] * vec4(p, 1.0)).xyz; if (abs(q.z) > 0.016 || length(q.xy) > 0.019) return; vec3 m = mat3(uJ[k]) * n;
    float side = smoothstep(0.0125 * size, 0.0102 * size, abs(q.x)), dor = smoothstep(-0.05, 0.5, m.y) * side, pal = smoothstep(0.35, -0.3, m.y) * side, u = q.x / (0.0095 * size), wob = (ns(p * 380.0) - 0.5) * 0.0016;
    float z = q.z + 0.0004, near = exp(-pow(abs(z) / (0.0050 * size), 2.4)), pinch = 1.0 - 0.42 * u * u, lap = (z + wob) / (0.00205 * size * max(pinch, 0.4)), fold = pow(0.5 + 0.5 * cos(6.2832 * lap), 2.2) * near * dor * (0.45 + 0.55 * ns(vec3(p.x * 300.0, p.y * 300.0, floor(lap + 0.5) * 7.3)));
    h -= fold * 0.00034 * back; crease += fold * 0.42 * back; h += near * dor * 0.0006 * back; blood += near * dor * 0.5 * back; dark += near * dor * 0.42 * back;
    float c = bell(z - 0.0012 + wob * 0.55, 0.0005) + 0.75 * bell(z + 0.0014 - wob * 0.6, 0.00045) * step(0.9, inside) + 0.3 * bell(z + 0.0036 + wob, 0.0004); c = min(c, 1.2);
    h -= c * pal * 0.00068 * inside; h -= bell(z, 0.0034) * pal * 0.0006 * inside; crease += c * pal * 0.85 * inside;
  }
  void plate(int k, float w, float l, float off, vec3 p) { // a nail, seen from the tip of its finger
    vec3 q = (uJ[k] * vec4(p, 1.0)).xyz; if (abs(q.x) > 0.02 || abs(q.y) > 0.02 || q.z < -0.02 || q.z > 0.03) return;
    blood += 0.75 * (1.0 - smoothstep(-0.012, 0.012, q.z)); vec2 e = vec2(q.x / w, (q.z + off) / l); float d = pow(pow(abs(e.x), 3.0) + pow(abs(e.y), 3.0), 1.0 / 3.0), up = smoothstep(0.0004, 0.0024, q.y), K = (1.0 - smoothstep(0.95, 1.02, d)) * up;
    nail = max(nail, K); float skinSide = smoothstep(-1.05, -0.7, e.y); h += K * (0.00022 + 0.0000025 * sin(q.x * 11000.0)) * 1.0; h -= bell(d - 1.05, 0.05) * up * 0.00026; h += bell(d - 1.26, 0.13) * up * 0.00038 * skinSide; rim = max(rim, bell(d - 1.03, 0.05) * up * mix(0.6, 1.0, skinSide));
    moon = max(moon, K * (1.0 - smoothstep(0.30, 0.44, length(vec2(e.x * 0.85, e.y - 1.0))))); edge = max(edge, K * smoothstep(0.66, 0.76, -e.y - 0.10 * e.x * e.x + 0.05)); crease += bell(d - 1.16, 0.08) * up * 0.25 * skinSide;
  }
  void look(vec3 p, vec3 n) {
    h = crease = blood = dark = nail = moon = edge = rim = fine = vein = 0.0; float dor = smoothstep(-0.15, 0.45, n.y), pal = smoothstep(0.15, -0.45, n.y), body = smoothstep(-0.112, -0.098, p.z), warpA = (ns(p * 130.0) - 0.5), warpB = (ns(p * 130.0 + 40.0) - 0.5); vec2 g = p.xz + vec2(warpA, warpB) * 0.0032;
    joint(1, p, n, 1.25, 0.45, 0.55); joint(2, p, n, 1.15, 0.85, 0.8); for (int f = 0; f < 4; f++) { float s = f == 3 ? 0.88 : 1.0; joint(6 + f * 5, p, n, s, 1.0, 1.0); joint(7 + f * 5, p, n, s * 0.92, 0.5, 0.75); }
    plate(3, 0.0071, 0.0080, 0.0006, p); plate(8, 0.0055, 0.0066, 0.0028, p); plate(13, 0.0056, 0.0068, 0.0028, p); plate(18, 0.0054, 0.0065, 0.0028, p); plate(23, 0.0046, 0.0055, 0.0026, p);
    for (int f = 0; f < 4; f++) { // knuckles, the tendons running to them, the hollows between, and the crease where each finger starts
      vec3 q = (uJ[5 + f * 5] * vec4(p, 1.0)).xyz; float big = f == 1 ? 1.0 : 0.85, kn = exp(-(q.x * q.x / 0.00006 + q.z * q.z / 0.00011)) * dor; h += kn * 0.0016 * big; blood += kn * 0.42; dark += kn * 0.2; float lines = pow(0.5 + 0.5 * cos((q.z + warpA * 0.004 + q.x * q.x * 40.0) * 6.2832 / 0.0019), 2.0) * kn * ns(p * 700.0); h -= lines * 0.0002; crease += lines * 0.4;
      float t = clamp(p.z / -0.085, 0.0, 1.0), end = uEnd[f]; float d = p.x - mix(end * 0.22, end, t) + warpA * 0.0014; h += bell(d, 0.0022) * dor * 0.00085 * smoothstep(0.0, -0.025, p.z) * smoothstep(-0.094, -0.078, p.z) * big;
      if (f < 3) { vec3 q2 = (uJ[10 + f * 5] * vec4(p, 1.0)).xyz; float hollow = exp(-pow((abs(q.x) - abs(q2.x)) / 0.006, 2.0)) * bell(0.5 * (q.z + q2.z) + 0.004, 0.011) * step(abs(q.x) + abs(q2.x), 0.034); h -= hollow * dor * 0.0009; }
      if (abs(q.x) < 0.0135 && q.z < -0.01 && q.z > -0.034) { float c = bell(q.z + 0.0215 + warpB * 0.0025 + 12.0 * q.x * q.x, 0.00055) + 0.55 * bell(q.z + 0.0240 + warpA * 0.003, 0.0005); float in2 = smoothstep(0.2, -0.35, (mat3(uJ[5 + f * 5]) * n).y) * smoothstep(0.0135, 0.011, abs(q.x)); h -= c * in2 * 0.00065; crease += c * in2 * 0.85; h -= bell(q.z + 0.0225, 0.0035) * in2 * 0.0005; }
    }
    for (int c = 0; c < ${LINES}; c++) { float d = 1.0, t = 0.0; for (int i = 0; i < ${STEPS - 1}; i++) { vec2 a = uLine[c * ${STEPS} + i].xy, b = uLine[c * ${STEPS} + i + 1].xy, r = g - a, l = b - a; float k = clamp(dot(r, l) / dot(l, l), 0.0, 1.0), e = length(r - l * k); if (e < d) { d = e; t = (float(i) + k) / ${(STEPS - 1).toFixed(1)}; } }
      vec4 w = uKind[c]; float on = w.z > 0.5 ? pal * smoothstep(-0.108, -0.1, p.z) : dor, taper = smoothstep(0.0, 0.14, t) * mix(1.0, smoothstep(1.0, 0.7, t), w.w); if (w.z > 0.5) { float s = bell(d, w.x * (0.6 + 0.6 * taper)) * on * (0.35 + 0.65 * taper) * (0.75 + 0.5 * ns(p * 260.0)); h += s * w.y; crease += s * 0.72 * abs(w.y) / 0.0007; h -= bell(d, 0.0032) * on * taper * 0.0004 * abs(w.y) / 0.0007; } else { float s = bell(d, w.x) * on * taper * (0.55 + 0.6 * ns(p * 60.0 + 9.0)); h += s * w.y; vein += s; } }
    // Small lines of the palm, and the folds at the wrist
    float palm = pal * body; float r1 = abs(ns(vec3(p.x * 150.0 + p.z * 70.0, p.y * 60.0, p.z * 420.0 - p.x * 120.0) ) - 0.5), r2 = abs(ns(vec3(p.x * 430.0, p.y * 80.0, p.z * 110.0 + 7.0)) - 0.5); float small = (1.0 - smoothstep(0.0, 0.06, r1)) * 0.7 + (1.0 - smoothstep(0.0, 0.05, r2)) * 0.5; h -= small * palm * 0.00007; crease += small * palm * 0.14;
    float wr = (bell(p.z - 0.0015 + warpA * 0.004 - p.x * p.x * 6.0, 0.0006) + 0.7 * bell(p.z - 0.0085 + warpB * 0.004 - p.x * p.x * 5.0, 0.0006)) * smoothstep(0.1, -0.35, n.y); h -= wr * 0.00055; crease += wr * 0.7; float two = (bell(p.x - 0.0035, 0.0021) + 0.7 * bell(p.x + 0.0045, 0.002)) * pal * smoothstep(-0.004, 0.02, p.z); h += two * 0.0011;
    { float d = length(p.xz - vec2(-0.0195, 0.012)); h += bell(d, 0.0085) * dor * 0.0016; }      // the bone at the side of the wrist
    // The weave of the skin: small diamonds, finer inside the hand, drawn out along the forearm
    float c1 = cells(p * vec3(1050.0, 1050.0, 820.0)), c2 = cells(p * 2100.0 + 11.0), cut = (1.0 - smoothstep(0.0, 0.2, c1)); h -= (cut * 0.000050 + (1.0 - smoothstep(0.0, 0.25, c2)) * 0.000018) * (1.0 - nail) * mix(0.65, 1.0, dor); fine = cut * (1.0 - nail); h += (ns(p * 300.0) - 0.5) * 0.00007 * (1.0 - nail);
    // Fingerprints
    for (int f = 0; f < 5; f++) { int k = f == 0 ? 3 : 3 + f * 5; vec3 q = (uJ[k] * vec4(p, 1.0)).xyz; if (abs(q.x) < 0.012 && abs(q.y) < 0.02 && q.z > -0.014 && q.z < 0.014) { float in2 = smoothstep(0.1, -0.45, (mat3(uJ[k]) * n).y); vec2 a = q.xz * vec2(1.0, q.z > 0.0 ? 0.62 : 0.9); a += (vec2(ns(p * 240.0), ns(p * 240.0 + 5.0)) - 0.5) * 0.0026; float ridge = sin(length(a) * 6.2832 / 0.00066); h += ridge * in2 * 0.000034 * smoothstep(0.013, 0.008, abs(q.z)); } }
  }
  void main() {
    vec3 n = normalize(vN); look(vP, n); if (uColour < 0.5) { float rough = mix(0.56 + 0.12 * ns(vP * 500.0) - 0.07 * clamp(blood, 0.0, 1.0) + 0.1 * clamp(crease, 0.0, 1.0), 0.3, nail); gl_FragColor = vec4(h * 1000.0, rough, 0.0, 1.0); return; }
    float dor = smoothstep(-0.25, 0.45, n.y), blot = ns(vP * 85.0) * 0.5 + ns(vP * 230.0) * 0.3 + ns(vP * 720.0) * 0.2; vec3 c = uSkin * (0.88 + 0.24 * blot);
    c *= mix(vec3(1.10, 1.01, 0.98), vec3(0.96, 0.93, 0.90), dor); float patchy = ns(vP * 48.0 + 3.0); blood += (1.0 - dor) * (0.18 + 0.5 * smoothstep(0.45, 0.75, patchy)); c *= mix(vec3(1.0), vec3(1.07, 0.80, 0.75), clamp(blood, 0.0, 1.15) * 0.62); c *= mix(vec3(1.0), vec3(0.83, 0.74, 0.70), clamp(dark, 0.0, 1.0) * 0.6);
    c *= mix(vec3(1.0), vec3(0.86, 0.95, 0.97), clamp(vein, 0.0, 1.0) * 0.62); c *= mix(vec3(1.0), vec3(0.62, 0.42, 0.36), clamp(crease, 0.0, 1.2) * 0.62); c *= 1.0 - fine * 0.10; vec3 cellAt = floor(vP * 210.0); vec3 off = h33(cellAt + 300.0); float spot = step(0.93, off.x) * (1.0 - smoothstep(0.08, 0.2, length(fract(vP * 210.0) - 0.3 - 0.4 * off.yzx))) * dor; c *= mix(vec3(1.0), vec3(0.72, 0.58, 0.5), spot * 0.55);
    vec3 bed = mix(uSkin, vec3(0.80, 0.47, 0.40), 0.55); bed = mix(bed, vec3(0.82, 0.58, 0.50), moon * 0.5); bed = mix(bed, vec3(0.80, 0.66, 0.55), edge * 0.7); bed *= 0.97 + 0.06 * ns(vP * vec3(900.0, 900.0, 900.0)); c = mix(c, bed, nail); c *= 1.0 - rim * vec3(0.22, 0.34, 0.38); gl_FragColor = vec4(sqrt(clamp(c, 0.0, 1.0)), 1.0);
  }`;
// From heights to slopes
const SLOPE = /* glsl */`precision highp float; varying vec3 vP; uniform sampler2D uHigh; void main() { ivec2 i = ivec2(gl_FragCoord.xy); vec4 c = texelFetch(uHigh, i, 0), r = texelFetch(uHigh, i + ivec2(1, 0), 0), l = texelFetch(uHigh, i - ivec2(1, 0), 0), u = texelFetch(uHigh, i + ivec2(0, 1), 0), d = texelFetch(uHigh, i - ivec2(0, 1), 0);
  vec2 s = vec2((r.x - c.x) * r.a + (c.x - l.x) * l.a, (u.x - c.x) * u.a + (c.x - d.x) * d.a) / max(vec2(r.a + l.a, u.a + d.a), 1.0) * 0.001 / max(vec2(length(dFdx(vP)), length(dFdy(vP))), 1e-7); s /= max(1.0, length(s) / 1.1); gl_FragColor = vec4(normalize(vec3(-s, 1.0)).xy * 0.5 + 0.5, c.y, 1.0); }`;
let relief = null, colour = null, again = null;
const skinMaps = { uRelief: { value: null }, uColourMap: { value: null } };
export function paintSkin(renderer, left, right, joints) { // both hands lie on the same picture; the joints are the left hand's, and the right one is its mirror
  const quest = /Quest|OculusBrowser/i.test(navigator.userAgent), target = (size) => { const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); t.texture.anisotropy = 4; return t; };
  relief ||= target(2048); colour ||= target(quest ? 1024 : 2048); skinMaps.uRelief.value = relief.texture; skinMaps.uColourMap.value = colour.texture;
  const line = [], kind = []; for (const [pts, w, high, palm] of CURVES) { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, z, 0)), false, 'centripetal'); for (let i = 0; i < STEPS; i++) { const p = c.getPointAt(i / (STEPS - 1)); line.push(new THREE.Vector4(p.x, p.y, 0, 0)); } kind.push(new THREE.Vector4(w, high, palm, palm)); }
  const uSide = { value: 1 }, m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { uSide, uJ: { value: joints }, uLine: { value: line }, uKind: { value: kind }, uSkin: { value: new THREE.Color(TONE) }, uColour: { value: 0 }, uEnd: { value: [5, 10, 15, 20].map((k) => V(0, 0, 0).setFromMatrixPosition(joints[k].clone().invert()).x) } }, vertexShader: 'varying vec3 vP, vN; uniform float uSide; void main() { vec3 m = vec3(uSide, 1.0, 1.0); vP = position * m; vN = normal * m; gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }', fragmentShader: BAKE }), slope = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, uniforms: { uSide, uHigh: { value: null } }, vertexShader: m.vertexShader, fragmentShader: SLOPE });
  const flat = new THREE.Mesh(left, m), scene = new THREE.Scene(), cam = new THREE.Camera(); flat.frustumCulled = false; scene.add(flat);
  again = () => { const t = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; const xr = renderer.xr.enabled, col = renderer.getClearColor(new THREE.Color()).clone(), al = renderer.getClearAlpha(); renderer.xr.enabled = false; const mean = new THREE.Color(TONE);
    const high = new THREE.WebGLRenderTarget(2048, 2048, { depthBuffer: false, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), draw = (to, mat, r, g, b, a) => { flat.material = mat; renderer.setClearColor(new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace), a); renderer.setRenderTarget(to); renderer.clear(); for (const [geo, s] of [[right, -1], [left, 1]]) { flat.geometry = geo; uSide.value = s; renderer.render(scene, cam); } };
    m.uniforms.uColour.value = 0; draw(high, m, 0, 0, 0, 0); slope.uniforms.uHigh.value = high.texture; draw(relief, slope, 0.5, 0.5, 0.6, 1); m.uniforms.uColour.value = 1; draw(colour, m, Math.sqrt(mean.r), Math.sqrt(mean.g), Math.sqrt(mean.b), 1); high.dispose();
    renderer.setRenderTarget(t); renderer.setClearColor(col, al); renderer.xr.enabled = xr; renderer.autoClear = auto; };
  again(); renderer.domElement.addEventListener('webglcontextrestored', () => setTimeout(again, 0));
}

// ---------- The bends at wrist and elbow, shared by skin, sleeve and watch ----------
// The arm curves through each joint like a hose round a drum, so nothing folds sharply or gets thinner.
export const FORE = 0.262, JOINT = [-0.02, 0.034], ELBOW = [FORE - 0.05, FORE + 0.05];
const num = (v) => v.toFixed(4);
export const BENT = /* glsl */`uniform vec3 uBend, uElbow;
  vec3 spun(vec3 p, vec3 k, float a) { return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1.0 - cos(a)); }
  vec3 curved(vec3 p, float z, vec3 b, float z0, float z1, float isPoint) { float a = length(b); if (a < 0.0005) return p; vec3 k = b / a; float t = clamp((z - z0) / (z1 - z0), 0.0, 1.0), w = a * t, r = (z1 - z0) / a; if (isPoint < 0.5) return spun(p, k, w); return vec3(0.0, 0.0, z0) + r * (vec3(0.0, 0.0, 1.0) * sin(w) + vec3(k.y, -k.x, 0.0) * (1.0 - cos(w))) + spun(p - vec3(0.0, 0.0, mix(z0, z1, t)), k, w); }
  vec3 bent(vec3 p, float z, float isPoint) { return curved(curved(p, z, uElbow, ${num(ELBOW[0])}, ${num(ELBOW[1])}, isPoint), z, uBend, ${num(JOINT[0])}, ${num(JOINT[1])}, isPoint); }`;
// The same for something fastened to the forearm: where it is, as seen from the wrist
const kk = V(0, 0, 0), qq = new THREE.Quaternion(), pp = V(0, 0, 0), ones = V(1, 1, 1);
export function carry(bend, z, out) { const a = bend.length(), [z0, z1] = JOINT, t = THREE.MathUtils.clamp((z - z0) / (z1 - z0), 0, 1), w = a * t; if (a < 5e-4) return out.makeTranslation(0, 0, z); kk.copy(bend).divideScalar(a); qq.setFromAxisAngle(kk, w); const r = (z1 - z0) / a; pp.set(0, 0, z - (z0 + (z1 - z0) * t)).applyQuaternion(qq); pp.x += r * kk.y * (1 - Math.cos(w)); pp.y -= r * kk.x * (1 - Math.cos(w)); pp.z += z0 + r * Math.sin(w); return out.compose(pp, qq, ones); }

// ---------- The skin as it is seen ----------
export function skin(bend) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, transparent: true }); m.customProgramCacheKey = () => 'skin';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, skinMaps, { uBend: bend, uElbow: { value: V(0, 0, 0) } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSkin; ' + BENT).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = bent(objectNormal, position.z, 0.0);').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = uv; transformed = bent(transformed, position.z, 1.0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSkin; uniform sampler2D uRelief, uColourMap; vec3 even, fleshy;').replace('#include <color_fragment>', '#include <color_fragment>\nvec3 tint = texture2D(uColourMap, vSkin).rgb, rel = texture2D(uRelief, vSkin, -0.5).rgb; diffuseColor.rgb = tint * tint;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rel.b;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition); vec2 u = dFdx(vSkin), v = dFdy(vSkin); vec3 bp = cross(b, normal), ap = cross(normal, a), T = bp * u.x + ap * v.x, B = bp * u.y + ap * v.y; float d = max(dot(T, T), dot(B, B)), k = d == 0.0 ? 0.0 : inversesqrt(d); vec2 r = rel.xy * 2.0 - 1.0; even = normal; normal = normalize(T * k * r.x + B * k * r.y + normal * sqrt(max(0.05, 1.0 - dot(r, r)))); }`)
      // Light from the skylight picks out the relief; it goes deeper into skin in red than in blue, so shadows stay warm
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { vec3 up = normalize((viewMatrix * vec4(0.25, 1.0, 0.45, 0.0)).xyz); float a = dot(even, up), b = dot(normal, up) - a; vec3 soft = vec3(1.0 + 0.13 * a, 1.0 + 0.18 * a, 1.0 + 0.20 * a) * (1.0 + vec3(0.75, 1.05, 1.15) * b); reflectedLight.indirectDiffuse *= max(soft, vec3(0.05)); float graze = 1.0 - abs(dot(even, normalize(vViewPosition))); reflectedLight.indirectDiffuse *= 1.0 + vec3(0.10, 0.02, 0.0) * graze * graze; reflectedLight.indirectSpecular *= 0.85 * clamp(1.0 + 1.2 * b, 0.0, 1.6); }`);
  };
  return m;
}
