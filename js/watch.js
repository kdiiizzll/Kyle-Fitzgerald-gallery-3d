// A gold wristwatch on the left arm. It shows the real time and day, from the clock of the headset.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { carry } from './skin.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, mm = 0.001, SERIF = '"Cormorant Garamond", Georgia, serif', DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
export const WEAR = 0.053;             // how far up the arm from the wrist
const SIZE = 1.3, GLANCE = 1.32;       // the case is 52 mm across, larger than life, for a headset shows fewer dots than the eye sees; and it grows by a third when held up to be read
// Built lying flat: y out of the dial, 12 o'clock towards -z, 3 o'clock towards +x.
const clean = (g) => { const p = g.index ? g.toNonIndexed() : g; for (const k in p.attributes) if (k !== 'position' && k !== 'normal') p.deleteAttribute(k); return p; };
const lathe = (pts, n = 72) => clean(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * mm, y * mm)), n));
const hard = (rings, n = 72) => { const g = []; for (let i = 0; i < rings.length - 1; i++) g.push(lathe([rings[i], rings[i + 1]], n)); return mergeGeometries(g); };      // crisp edges between the bands
function fluted() { // the bezel: seventy-two sharp flutes, each two bright facets
  const N = 72, P = [], put = (r, y, a) => [Math.sin(a) * r * mm, y * mm, Math.cos(a) * r * mm]; for (let i = 0; i < N; i++) { const a = i / N * 2 * PI, h = PI / N, top = [15.9, 5.75], low = [19.1, 3.75]; const A = put(...top, a), B = put(top[0], top[1], a + 2 * h), M = put(top[0] - 0.05, top[1] - 0.34, a + h), C = put(low[0] + 0.25, low[1], a), D = put(low[0] + 0.25, low[1], a + 2 * h), L = put(low[0] - 0.35, low[1] - 0.15, a + h); P.push(...A, ...C, ...L, ...A, ...L, ...M, ...M, ...L, ...D, ...M, ...D, ...B); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); return g;
}
function lugs() { // the round body of the case, and its four horns curving down to the bracelet
  const out = [lathe([[17, -3.2], [18.6, -2.9], [19.6, -2.1], [20.0, -0.9], [20.0, 1.2], [19.7, 2.4], [19.0, 3.3], [17.5, 3.5]])], A = 20, B = 16, ss = THREE.MathUtils.smoothstep;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = [], ix = []; for (let j = 0; j <= A; j++) { const t = j / A, z = 7 + 14.4 * t, end = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2)), outer = Math.min(17.0, 17.6 - 3.6 * ss(t, 0.1, 1)), inner = 10.5, w = (outer - inner) / 2, mid = (outer + inner) / 2, h = (2.55 - 0.85 * t) * (0.35 + 0.65 * end), y = 0.55 - 5.4 * t ** 2.6; for (let i = 0; i <= B; i++) { const a = i / B * 2 * PI, c = Math.cos(a), d = Math.sin(a), e = 0.42; p.push(sx * (mid + w * (0.4 + 0.6 * end) * Math.sign(c) * Math.abs(c) ** e) * mm, (y + h * Math.sign(d) * Math.abs(d) ** e) * mm, sz * z * mm); if (i < B && j < A) { const k = j * (B + 1) + i, q = k + B + 1; if (sx * sz > 0) ix.push(k, k + 1, q, k + 1, q + 1, q); else ix.push(k, q, k + 1, k + 1, q, q + 1); } } }
    const m = p.length / 3; const l = A * (B + 1); p.push(sx * 13.0 * mm, (0.55 - 5.4) * mm, sz * 21.45 * mm); for (let i = 0; i < B; i++) if (sx * sz > 0) ix.push(l + i, l + i + 1, m); else ix.push(l + i, m, l + i + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); g.computeVertexNormals(); out.push(clean(g)); }
  return mergeGeometries(out);
}
function link(w, l, h) { const g = new THREE.CylinderGeometry(1, 1, w, 14, 1, false).rotateZ(PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); p.setXYZ(i, p.getX(i), Math.sign(y) * Math.abs(y) ** 0.75 * h / 2, Math.sign(z) * Math.abs(z) ** 0.72 * l / 2); } g.computeVertexNormals(); return clean(g); }
// The bracelet follows the arm from horn to horn: flatter on top, under the case, and round below
const ARM = { x: 31 * mm, y: 23 * mm }, SIT = 22.2 * mm;
function bracelet() {
  const path = [], N = 1440; let far = 0; const at = (t) => { const c = Math.cos(t), d = Math.sin(t), e = c > 0 ? 0.74 : 1; return V(0, ARM.y * Math.sign(c) * Math.abs(c) ** e, ARM.x * Math.sign(d) * Math.abs(d) ** e); }; for (let i = 0; i <= N; i++) { const t = i / N * 2 * PI, p = at(t); if (i) far += p.distanceTo(path[i - 1].p); path.push({ p, far }); }
  const from = 26.5 * mm, use = far - from * 2, rows = Math.round(use / (5 * mm)), step = use / rows, polished = [], brushed = []; for (let r = 0; r < rows; r++) { const d = from + (r + 0.5) * step, i = path.findIndex((q) => q.far >= d), q = path[i], along = path[i + 3].p.clone().sub(path[i - 3].p).normalize(), n = V(0, along.z, -along.y), k = Math.min(1, Math.min(r, rows - 1 - r) / (rows * 0.3)), wide = (25.5 - 5 * k) * mm;
    const M = new THREE.Matrix4().makeBasis(V(1, 0, 0), n, along.clone().negate()).setPosition(q.p.clone().addScaledVector(n, 0.4 * mm)); if (M.determinant() < 0) M.makeBasis(V(-1, 0, 0), n, along.clone().negate()).setPosition(q.p.clone().addScaledVector(n, 0.4 * mm));
    polished.push(link(wide * 0.40, step * 0.97, 3.5 * mm).applyMatrix4(M)); for (const s of [-1, 1]) brushed.push(link(wide * 0.285, step * 0.97, 3.2 * mm).translate(s * wide * 0.352, -0.1 * mm, 0).applyMatrix4(M)); }
  return [mergeGeometries(polished), mergeGeometries(brushed)];
}

// ---------- The dial ----------
const PX = 1024, UNIT = PX / 32.4;      // dots per millimetre
function crown(x, cx, cy, s) { // a small five-pointed crown
  x.save(); x.translate(cx, cy); x.scale(s, s); x.beginPath(); const tips = [[-1.05, -0.52], [-0.56, -0.95], [0, -1.12], [0.56, -0.95], [1.05, -0.52]]; x.moveTo(-0.62, 0.62); for (let i = 0; i < 5; i++) { x.lineTo(tips[i][0] - 0.06, tips[i][1]); x.lineTo(tips[i][0] + 0.06, tips[i][1]); if (i < 4) x.lineTo((tips[i][0] + tips[i + 1][0]) / 2 * 0.62, 0.16); } x.lineTo(0.62, 0.62); x.quadraticCurveTo(0, 0.88, -0.62, 0.62); x.fill(); for (const [a, b] of tips) { x.beginPath(); x.arc(a, b - 0.08, 0.15, 0, 7); x.fill(); } x.restore();
}
function drawDial(x, now) {
  const c = PX / 2, u = UNIT, r = 16.2 * u; const g = x.createRadialGradient(c, c, 0, c, c, r); g.addColorStop(0, '#1d5a3a'); g.addColorStop(0.65, '#0f3d26'); g.addColorStop(1, '#051a10'); x.fillStyle = g; x.fillRect(0, 0, PX, PX);
  x.save(); x.translate(c, c); for (let i = 0; i < 900; i++) { const a = i / 900 * 2 * PI, k = Math.sin(i * 12.9898) * 43758.5; x.strokeStyle = (k - Math.floor(k)) > 0.5 ? 'rgba(150,230,180,0.07)' : 'rgba(0,0,0,0.10)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); x.stroke(); }
  x.fillStyle = '#f3dfa8'; for (let i = 0; i < 60; i++) { x.save(); x.rotate(i / 60 * 2 * PI); const big = i % 5 === 0; x.fillRect(-(big ? 0.24 : 0.09) * u, -15.2 * u, (big ? 0.48 : 0.18) * u, (big ? 1.0 : 0.8) * u); x.restore(); } x.restore();
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const word = (t, y, size, weight = 700, gap = 0) => { x.font = weight + ' ' + size * u + 'px ' + SERIF; if ('letterSpacing' in x) x.letterSpacing = gap * u + 'px'; x.fillText(t, c + gap * u / 2, c + y * u); };
  x.fillStyle = '#f0cf7d'; crown(x, c, c - 6.6 * u, 1.05 * u); x.fillStyle = '#f7e8bd'; word('ROLEX', -3.2, 2.3, 700, 0.18); word('DAY-DATE', -1.75, 1.05, 700, 0.08); word('SUPERLATIVE CHRONOMETER', 5.5, 0.9, 700, 0.03); word('OFFICIALLY CERTIFIED', 6.6, 0.9, 700, 0.03);
  // The day, in an arc below twelve, and the date at three
  const ring = (a, b, w) => { x.beginPath(); x.arc(c, c, a, -PI / 2 - w, -PI / 2 + w); x.arc(c, c, b, -PI / 2 + w, -PI / 2 - w, true); x.closePath(); }; ring(14.1 * u, 9.9 * u, 0.452); x.fillStyle = '#d9ae55'; x.fill(); ring(13.85 * u, 10.15 * u, 0.432); x.fillStyle = '#fbf6e8'; x.fill();
  x.fillStyle = '#161008'; x.font = '700 ' + 2.75 * u + 'px ' + SERIF; if ('letterSpacing' in x) x.letterSpacing = '0px'; const day = DAYS[now.getDay()], widths = [...day].map((l) => x.measureText(l).width + 0.1 * u), all = widths.reduce((a, b) => a + b, 0), fit = Math.min(1, 9.5 * u / all); let a = -all * fit / 2 / (11.2 * u); [...day].forEach((l, i) => { const w = widths[i] * fit / (11.2 * u); x.save(); x.translate(c, c); x.rotate(a + w / 2); x.scale(fit, 1); x.fillText(l, 0, -11.05 * u); x.restore(); a += w; });
  x.fillStyle = '#d9ae55'; x.fillRect(c + 7.9 * u, c - 2.3 * u, 6.2 * u, 4.6 * u); x.fillStyle = '#fbf6e8'; x.fillRect(c + 8.2 * u, c - 2.0 * u, 5.6 * u, 4.0 * u); x.fillStyle = '#161008'; x.font = '700 ' + 4.4 * u + 'px ' + SERIF; x.fillText(String(now.getDate()), c + 11.0 * u, c + 1.42 * u);
}
function ridge(w, l, y, h) { const g = new THREE.CylinderGeometry(1, 1, l * mm, 3, 1, false).toNonIndexed().rotateX(PI / 2), p = g.attributes.position; let lo = 9, hi = -9, x = 0; for (let i = 0; i < p.count; i++) { lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); x = Math.max(x, Math.abs(p.getX(i))); } const up = Math.abs(hi) > Math.abs(lo) ? 1 : -1; for (let i = 0; i < p.count; i++) { const t = up > 0 ? (p.getY(i) - lo) / (hi - lo) : (hi - p.getY(i)) / (hi - lo); p.setXYZ(i, p.getX(i) / x * w / 2 * mm * up, (y + t * h) * mm, p.getZ(i)); } g.computeVertexNormals(); return clean(g); }      // a bar with a sharp ridge, one side bright and one dark
const hand = (len, w, back, y) => ridge(w, len + back, y, Math.min(0.34, w * 0.4)).translate(0, 0, -(len - back) / 2 * mm);

export function makeWatch(light, fades) {
  const g = new THREE.Group(), body = new THREE.Group(), band = new THREE.Group(); g.add(body, band); body.scale.setScalar(SIZE); const mat = (o) => { const m = new THREE.MeshStandardMaterial({ transparent: true, ...o }); light(m); fades.push(m); return m; };
  const shiny = mat({ metalness: 1, roughness: 0.17 }), satin = mat({ metalness: 1, roughness: 0.38 }), bright = mat({ metalness: 1, roughness: 0.24 }), plain = mat({ color: 0xfff1cc, metalness: 0.15, roughness: 0.4, emissive: 0xffe2a0, emissiveIntensity: 0.22 }), add = (geo, m, order = 0, to = body) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = order; to.add(o); return o; };
  shiny.color.setRGB(1.36, 0.9, 0.33); satin.color.setRGB(1.22, 0.8, 0.29); bright.color.setRGB(1.6, 1.13, 0.5);      // a little brighter than real gold: the hall is mostly pale stone
  const [mid, sides] = bracelet(), under = -SIT; for (const b of [mid, sides]) b.translate(0, under, 0);
  // The winding crown at three o'clock, with its fine teeth
  const N = 30, teeth = new THREE.CylinderGeometry(3.1 * mm, 3.1 * mm, 3.2 * mm, N * 2, 1), tp = teeth.attributes.position; for (let i = 0; i < tp.count; i++) { const a = Math.round(Math.atan2(tp.getX(i), tp.getZ(i)) / PI * N); if (Math.abs(a) % 2) { tp.setX(i, tp.getX(i) * 0.93); tp.setZ(i, tp.getZ(i) * 0.93); } } const wind = clean(teeth); wind.computeVertexNormals(); wind.rotateZ(-PI / 2).translate(22.6 * mm, 0.6 * mm, 0);
  // The first links, filling the space between the horns
  const ends = [], middle = []; for (const s of [-1, 1]) for (const [z, y, lean] of [[18.4, -1.7, 0.25], [21.6, -3.3, 0.62], [24.2, -5.9, 0.95], [25.9, -9.0, 1.15], [27.0, -12.4, 1.3]]) { const put = (g) => g.rotateX(s * lean).translate(0, y * mm, s * z * mm); middle.push(put(link(8 * mm, 3.7 * mm, 3 * mm))); for (const e of [-1, 1]) ends.push(put(link(5.9 * mm, 3.7 * mm, 2.8 * mm).translate(e * 7.05 * mm, 0, 0))); }
  const markers = []; for (let i = 0; i < 12; i++) { if (i === 0 || i === 3) continue; markers.push(ridge(1.7, 3.6, 3.85, 0.5).translate(0, 0, -12.2 * mm).rotateY(-i / 12 * 2 * PI)); }
  add(mergeGeometries([fluted(), hard([[15.9, 5.75], [15.5, 5.6], [15.5, 3.7]]), hard([[19.3, 3.62], [19.45, 3.3], [19.45, 2.2]]), ...middle]), shiny); add(mergeGeometries([lugs(), wind, ...ends]), satin); add(mid, shiny, 0, band); add(sides, satin, 0, band); add(mergeGeometries(markers), plain);
  const paper = document.createElement('canvas'); paper.width = paper.height = PX; const x = paper.getContext('2d'), face = new THREE.CanvasTexture(paper); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 8;
  const disc = new THREE.CircleGeometry(15.9 * mm, 72).rotateX(-PI / 2).translate(0, 3.8 * mm, 0), uv = disc.attributes.uv, dp = disc.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + dp.getX(i) / (32.4 * mm), 0.5 - dp.getZ(i) / (32.4 * mm)); const dial = mat({ map: face, metalness: 0.18, roughness: 0.4 }); add(disc, dial);
  const hours = add(hand(8.8, 2.1, 1.6, 4.5), plain), minutes = add(hand(13.6, 1.45, 1.6, 4.85), plain), seconds = add(mergeGeometries([hand(14.2, 0.4, 3.6, 5.12), clean(new THREE.CylinderGeometry(0.62 * mm, 0.62 * mm, 0.9 * mm, 20).translate(0, 4.85 * mm, 0))]), bright);
  const dark = new THREE.MeshBasicMaterial({ color: 0x1c0f02, transparent: true, depthWrite: false }); dark.userData.most = 0.42; fades.push(dark); const drop = (geo, y) => { const o = add(geo.clone().scale(1.25, 0.02, 1.012).translate(0, y * mm, 0), dark, 1); return o; }, below = [[drop(hours.geometry, 3.80), hours], [drop(minutes.geometry, 3.81), minutes], [drop(seconds.geometry, 3.82), seconds]]; for (const [o] of below) o.position.set(-0.28 * mm, 0, 0.42 * mm);
  // Sapphire over the dial, with the little lens over the date
  const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.03, transparent: true, depthWrite: false }); light(glass); fades.push(glass); glass.userData.most = 0.10; add(lathe([[0, 5.95], [8, 5.92], [14.8, 5.78], [15.5, 5.45]], 48), glass, 2);
  const lens = add(clean(new THREE.SphereGeometry(1, 24, 10, 0, 2 * PI, 0, PI / 2).scale(3.3 * mm, 0.55 * mm, 2.6 * mm).translate(11.0 * mm, 5.75 * mm, 0)), glass, 3); lens.name = 'lens';
  let shown = ''; const draw = (now) => { drawDial(x, now); face.needsUpdate = true; }; const typeface = document.fonts.load('700 40px "Cormorant Garamond"', 'ROLEX').catch(() => {}).then(() => { shown = ''; });
  // On the left arm: twelve points away from the thumb, three towards the hand
  const onArm = new THREE.Matrix4().makeBasis(V(0, 0, -1), V(0, 1, 0), V(1, 0, 0)).setPosition(0, SIT - 0.2 * mm, 0), at = new THREE.Matrix4(), one = V(1, 1, 1), up = V(0, 0, 0), to = V(0, 0, 0); let near = 0; g.matrixAutoUpdate = false; g.userData.ready = typeface;
  return {
    group: g, clock: () => new Date(),
    update(wrist, bend, eye, dt) { // rides on the forearm just behind the wrist
      const now = this.clock(), s = now.getSeconds() + Math.floor(now.getMilliseconds() / 125) / 8, m = now.getMinutes() + s / 60, h = now.getHours() % 12 + m / 60; seconds.rotation.y = -s / 60 * 2 * PI; minutes.rotation.y = -m / 60 * 2 * PI; hours.rotation.y = -h / 12 * 2 * PI; for (const [o, of] of below) o.rotation.y = of.rotation.y; const key = now.toDateString(); if (key !== shown) { shown = key; draw(now); }
      g.matrix.compose(wrist.position, wrist.quaternion, one).multiply(carry(bend, WEAR, at)).multiply(onArm);
      if (eye) { up.setFromMatrixColumn(g.matrix, 1); to.setFromMatrixPosition(g.matrix).sub(eye).negate(); const far = to.length(), ss = THREE.MathUtils.smoothstep, read = ss(up.dot(to) / far, 0.62, 0.85) * (1 - ss(far, 0.5, 0.62)); near += (read - near) * (dt === undefined ? 1 : 1 - Math.exp(-dt * 7)); body.scale.setScalar(SIZE * (1 + (GLANCE - 1) * near)); } g.matrixWorldNeedsUpdate = true;
    }
  };
}
