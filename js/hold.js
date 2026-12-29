// The stand for the Bible: a red marble column on a white marble foot, with a gilded capital of acanthus leaves, carrying a framed walnut book rest lined with velvet.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { walnut } from './gramophone.js';

const PI = Math.PI, smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// The book rest: its middle, how far it leans back from lying flat, and its size. On it, x is to the right, y up the slope and z out of it.
export const TOP = { y: 1.105, z: -0.01, tilt: 0.62, w: 0.5, h: 0.43, pad: 0.039, ledge: -0.156 };
export const onTop = () => new THREE.Matrix4().makeRotationX(TOP.tilt - PI / 2).setPosition(0, TOP.y, TOP.z);

export function marble(base, vein, line, o) { // stone with veins running through it; the shading in its hollows comes with the shape
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, ...o }); m.customProgramCacheKey = () => 'stone' + line;
  m.onBeforeCompile = (s) => {
    s.uniforms.uBase = { value: new THREE.Color(base) }; s.uniforms.uVein = { value: new THREE.Color(vein) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStone;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vStone; uniform vec3 uBase, uVein;
      float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float ns(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float fb(vec3 p) { return ns(p) * 0.55 + ns(p * 2.1 + 7.0) * 0.28 + ns(p * 4.3 + 3.0) * 0.17; }`)
      .replace('#include <color_fragment>', `vec3 st = vStone * 9.0 + 41.0; vec3 bend = (vec3(ns(st * 0.8), ns(st * 0.8 + 19.0), ns(st * 0.8 + 47.0)) - 0.5) * 0.7; float cloud = fb(st * 1.3 + bend * 3.0), k = abs(fb(st * 0.9 + bend * 4.0 + 5.0) - 0.5), k2 = abs(fb(st * 2.3 + bend * 5.0 + 71.0) - 0.5);
      float vline = (1.0 - smoothstep(0.0, 0.016, k)) * smoothstep(0.38, 0.6, cloud) + 0.45 * (1.0 - smoothstep(0.0, 0.014, k2)) * smoothstep(0.45, 0.62, 1.0 - cloud), haze = 1.0 - smoothstep(0.0, 0.12, k);
      diffuseColor.rgb = mix(uBase * (0.45 + 1.1 * cloud), uVein, clamp(vline * ${line} + haze * 0.09, 0.0, 1.0));
      #include <color_fragment>`);
  };
  return m;
}

export function makeHold(light) { // light: registers a material with the hall's light
  const parts = { white: [], red: [], gold: [], wood: [], velvet: [] }, top = onTop(), M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
  // Every piece keeps only what the materials need; dark(x, y, z) says how much light reaches a point of it
  const add = (k, g, m, dark = null) => {
    if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), u = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), v = g.userData.shade ? g.userData.shade[i] : dark ? dark(x, y, z) : 1; c[i * 3] = v; c[i * 3 + 1] = c[i * 3 + 2] = v * (0.92 + 0.08 * v); if (k === 'wood') { const side = Math.abs(n.getX(i)) > 0.6; u[i * 2] = x * 0.9 + (side ? z : 0); u[i * 2 + 1] = (Math.abs(n.getY(i)) > 0.6 ? z : y) * 2; } }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); for (const q of Object.keys(g.attributes)) if (!/^(position|normal|uv|color)$/.test(q)) g.deleteAttribute(q); if (m) g.applyMatrix4(m); parts[k].push(g);
  };
  // Turned pieces. A groove is darker the more its own edges close it in.
  const turned = (k, line, seg = 72) => {
    const near = (i, d) => { let a = 0; for (let j = i + d; j >= 0 && j < line.length; j += d) { const up = Math.abs(line[j][1] - line[i][1]), out = line[j][0] - line[i][0]; if (up > 0.05) break; if (out > 0) a = Math.max(a, Math.atan2(out, up + 0.002) * (1 - up / 0.05)); } return a; };
    const open = line.map((_, i) => 1 - 0.62 * Math.min(1, (near(i, 1) + near(i, -1)) / PI * 1.3)), g = new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), seg), s = new Float32Array(g.attributes.position.count); for (let i = 0; i < s.length; i++) s[i] = open[i % line.length];
    const ix = g.index.array, flat = new Float32Array(ix.length); for (let i = 0; i < ix.length; i++) flat[i] = s[ix[i]]; const f = g.toNonIndexed(); f.userData.shade = flat; add(k, f);
  };
  const line = (...bits) => bits.flat(), at = (r, y) => [[r, y]], roll = (r, y, h, out, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * PI; return [r + Math.sin(a) * out, y + (1 - Math.cos(a)) / 2 * h]; }), sweep = (r0, y0, r1, y1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * PI / 2; return [r0 + (r1 - r0) * Math.sin(a), y0 + (y1 - y0) * (1 - Math.cos(a))]; });
  turned('white', line(at(0.236, 0), at(0.24, 0.004), at(0.24, 0.046), at(0.236, 0.05), at(0.214, 0.052), at(0.21, 0.056), at(0.21, 0.066), roll(0.2, 0.068, 0.034, 0.014), at(0.196, 0.104), at(0.196, 0.11), sweep(0.192, 0.111, 0.146, 0.158), at(0.146, 0.165), roll(0.138, 0.167, 0.026, 0.012), at(0.13, 0.195), at(0.11, 0.196)));
  turned('gold', line(roll(0.2095, 0.05, 0.007, 0.004, 6))); turned('gold', line(roll(0.144, 0.157, 0.009, 0.005, 6)));
  turned('gold', line(at(0.112, 0.194), roll(0.108, 0.196, 0.016, 0.01, 8), at(0.106, 0.214), sweep(0.106, 0.214, 0.096, 0.224, 5)));
  turned('red', Array.from({ length: 29 }, (_, i) => { const t = i / 28; return [0.0965 - 0.018 * t ** 1.7, 0.218 + t * 0.516]; }), 96);
  turned('gold', line(at(0.0785, 0.728), at(0.083, 0.731), at(0.083, 0.735), roll(0.081, 0.736, 0.014, 0.009, 8), at(0.08, 0.752)));
  // The capital: a bell, two rings of leaves, a scroll at each corner, and a slab with hollowed sides
  const bell = (y) => 0.071 + 0.03 * smooth(0.35, 1, (y - 0.75) / 0.13) ** 1.5; turned('gold', Array.from({ length: 13 }, (_, i) => { const y = 0.75 + i / 12 * 0.13; return [bell(y), y]; }), 48);
  const leaf = (len, wide, y0) => {
    const NU = 12, NV = 22, g = new THREE.PlaneGeometry(1, 1, NU, NV), p = g.attributes.position, sh = new Float32Array(p.count); let r = 0.002, y = 0; const mid = [[r, y, 0]];
    for (let j = 1; j <= NV; j++) { const v = j / NV, a = 0.06 + 0.25 * v + 2.5 * smooth(0.62, 1.02, v); r += Math.sin(a) * len / NV; y += Math.cos(a) * len / NV; mid.push([r, y, a]); }
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const k = (NV - j) * (NU + 1) + i, v = j / NV, u = i / NU * 2 - 1, [mr, my, a] = mid[j], tip = Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.55) / 0.45) ** 2.2)), lobe = 1 - 0.26 * Math.abs(Math.sin(v * PI * 4.5)) ** 3 * Math.abs(u) ** 2, x = u * wide * (0.72 + 0.4 * Math.sin(v * PI * 0.8)) * (0.1 + 0.9 * tip) * lobe;
      const ridge = 0.0035 * Math.exp(-((u / 0.16) ** 2)) + 0.0013 * Math.cos((Math.abs(u) * 2.6 - v * 4.5) * PI * 2) * Math.abs(u), cup = 0.004 * u * u, d = ridge + cup, R = bell(y0 + my) - bell(y0) * 1 + mr + Math.cos(a) * d, ang = x / 0.085; p.setXYZ(k, Math.sin(ang) * (0.0 + bell(y0) + R), y0 + my - Math.sin(a) * d, Math.cos(ang) * (bell(y0) + R)); sh[k] = (0.45 + 0.55 * smooth(0, 0.6, v)) * (0.72 + 0.28 * smooth(-0.001, 0.003, ridge)); }
    g.computeVertexNormals(); const ix = g.index.array, f = g.toNonIndexed(); f.userData.shade = Float32Array.from(ix, (q) => sh[q]); return f;
  };
  const turnedBy = (g, a) => { const c = g.clone(); c.userData = g.userData; c.rotateY(a); return c; };
  { const low = leaf(0.078, 0.0275, 0.752), high = leaf(0.118, 0.026, 0.752); for (let i = 0; i < 8; i++) { add('gold', turnedBy(high, (i + 0.5) * PI / 4)); add('gold', turnedBy(low, i * PI / 4)); }
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; if (t < 0.4) { const q = t / 0.4; pts.push(new THREE.Vector3(0, 0.81 + 0.066 * q, 0.092 + 0.032 * q * q)); } else { const q = (t - 0.4) / 0.6, a = -q * PI * 3.2, s = 0.0145 * (1 - q * 0.8); pts.push(new THREE.Vector3(0, 0.8615 + Math.cos(a) * s, 0.124 - Math.sin(a) * s)); } }
    const scroll = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, 0.0042, 8).scale(2.2, 1, 1); for (let i = 0; i < 4; i++) add('gold', turnedBy(scroll, PI / 4 + i * PI / 2), null, (x, y) => 0.6 + 0.4 * smooth(0.82, 0.86, y)); }
  const slab = (r, h) => { const s = new THREE.Shape(), n = 96; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, q = Math.abs(((a / (PI / 2) + 0.5) % 1) - 0.5) * 2, rr = r * (0.74 + 0.26 * smooth(0.25, 0.94, q)); s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * rr, Math.cos(a) * rr); } s.closePath(); return toCreasedNormals(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 3 }), 0.7).rotateX(-PI / 2); };
  add('gold', slab(0.142, 0.012), M(0, 0.879, 0), (x, y, z) => 0.7 + 0.3 * smooth(0, 0.01, y)); add('gold', slab(0.15, 0.006), M(0, 0.898, 0));
  // Bracket between the capital and the rest, with a hollowed front and back
  { const at_ = (s, n) => { const v = new THREE.Vector3(0, s, n).applyMatrix4(top); return [v.z, v.y]; }, a = at_(-0.135, 0.004), b = at_(0.15, 0.004), s = new THREE.Shape(); s.moveTo(0.062, 0.904); s.quadraticCurveTo(0.062, 0.965, a[0], a[1]); s.lineTo(b[0], b[1]); s.quadraticCurveTo(-0.062, 1.02, -0.062, 0.904); s.closePath(); add('wood', toCreasedNormals(new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 20 }), 0.6).translate(0, 0, -0.065).rotateY(-PI / 2), null, (x, y) => 0.55 + 0.45 * smooth(0.9, 0.96, y)); }
  // The rest itself: a walnut board, a carved and gilded frame with a string of beads, and a velvet cushion sunk into it
  const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, r), hw = TOP.w / 2, hh = TOP.h / 2; add('wood', box(TOP.w - 0.012, TOP.h - 0.012, 0.024, 0.006), M(0, 0, 0.012).premultiply(top));
  const frame = (prof, HW, HH) => { const P = [], N = [], I = [], S = []; const side = (cx, cy, dx, dy, len) => { // dx, dy: outward from this side; prof: [how far in from the edge, how high]
      const tx = -dy, ty = dx, b = P.length / 3; prof.forEach(([d, z, s = 1], i) => { const q0 = prof[Math.max(0, i - 1)], q1 = prof[Math.min(prof.length - 1, i + 1)], nd = q1[1] - q0[1], nz = -(q0[0] - q1[0]), l = Math.hypot(nd, nz) || 1; for (const e of [-1, 1]) { const L = len - d; P.push(cx * (1) - dx * d + tx * e * L, cy - dy * d + ty * e * L, z); N.push(-dx * nd / l, -dy * nd / l, nz / l); S.push(s); } });
      for (let i = 0; i < prof.length - 1; i++) { const a = b + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }; side(HW, 0, 1, 0, HH); side(-HW, 0, -1, 0, HH); side(0, HH, 0, 1, HW); side(0, -HH, 0, -1, HW);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const f = g.toNonIndexed(); f.userData.shade = Float32Array.from(I, (q) => S[q]); return f; };
  const arc = (d, z, w, h, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * PI; return [d + (1 - Math.cos(a)) / 2 * w, z + Math.sin(a) * h]; });
  add('gold', frame([[0, 0.002], [0, 0.02], ...arc(0.0, 0.022, 0.012, 0.012), [0.013, 0.025, 0.5], [0.0135, 0.0265, 0.6], [0.026, 0.0265, 0.75], [0.027, 0.028, 0.7], ...arc(0.027, 0.028, 0.006, 0.0035, 5), [0.034, 0.02, 0.4]], hw, hh), top);
  { const bead = new THREE.SphereGeometry(0.0046, 10, 7), dx = hw - 0.0197, dy = hh - 0.0197, nx = 40, ny = 34, put = (x, y) => add('gold', bead.clone(), M(x, y, 0.0275).premultiply(top), (a, b, c) => 0.62 + 0.38 * smooth(-0.002, 0.003, c)); for (let i = 0; i < nx; i++) { const x = -dx + 2 * dx * i / nx; put(x, dy); put(-x, -dy); } for (let i = 0; i < ny; i++) { const y = -dy + 2 * dy * i / ny; put(-dx, y); put(dx, -y); } }
  { const w = hw - 0.031, h = hh - 0.031, g = new THREE.PlaneGeometry(w * 2, h * 2, 48, 42), p = g.attributes.position, sh = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const ex = (1 - Math.abs(p.getX(i)) / w) * w, ey = (1 - Math.abs(p.getY(i)) / h) * h, f = smooth(0, 0.034, ex) ** 0.6 * smooth(0, 0.034, ey) ** 0.6; p.setZ(i, 0.022 + (TOP.pad - 0.022) * f); sh[i] = 0.35 + 0.65 * smooth(0, 0.6, f); } g.computeVertexNormals(); const ix = g.index.array, f = g.toNonIndexed(); f.userData.shade = Float32Array.from(ix, (q) => sh[q]); add('velvet', f, top); }
  // The ledge the book stands on, with a gilded lip
  add('wood', box(0.36, 0.018, 0.05, 0.005), M(0, TOP.ledge - 0.009, 0.05).premultiply(top)); add('gold', box(0.366, 0.024, 0.007, 0.003), M(0, TOP.ledge - 0.007, 0.0775).premultiply(top)); for (const s of [-1, 1]) add('gold', new THREE.SphereGeometry(0.0125, 20, 14), M(s * 0.186, TOP.ledge - 0.007, 0.0735).premultiply(top));
  // The board that carries the sign
  add('wood', box(0.4, 0.086, 0.016, 0.005), M(0, SIGN.y, SIGN.z - 0.015, SIGN.rx));
  const mats = { white: marble(0xe2dacc, 0x857b6e, '0.55', { roughness: 0.3 }), red: marble(0x561214, 0xb98a74, '0.6', { roughness: 0.17 }), gold: new THREE.MeshStandardMaterial({ color: 0xe0ad4c, metalness: 1, roughness: 0.27, vertexColors: true, side: THREE.DoubleSide }), wood: new THREE.MeshStandardMaterial({ map: walnut(), color: 0xa88c7c, roughness: 0.34, vertexColors: true }), velvet: new THREE.MeshPhysicalMaterial({ color: 0x5c0a14, roughness: 0.95, sheen: 1, sheenRoughness: 0.4, sheenColor: 0xb0303c, vertexColors: true }) };
  const hold = new THREE.Group(); for (const k in parts) { light(mats[k]); hold.add(new THREE.Mesh(mergeGeometries(parts[k]), mats[k])); } return hold;
}
export const SIGN = { y: 0.957, z: 0.2, rx: -0.12 };
