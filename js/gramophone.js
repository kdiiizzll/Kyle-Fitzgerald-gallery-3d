// The record player and its records. A record can be carried by hand to the turntable, or pointed at and it goes there itself.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { music } from './music.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t);
export const RECORDS = [
  { id: 'bach', title: 'Prelude in C', by: 'J. S. Bach', cloth: '#1c2f4a', mark: 'arches' },
  { id: 'jesu', title: 'Jesu, Joy of Man’s Desiring', by: 'J. S. Bach', cloth: '#5a1720', mark: 'cross' },
  { id: 'grace', title: 'Amazing Grace', by: 'Traditional hymn', cloth: '#1f3d2c', mark: 'dawn' },
  { id: 'canon', title: 'Canon in D', by: 'Johann Pachelbel', cloth: '#d9ccb0', mark: 'rounds', ink: '#5b3a1c' },
  { id: 'lamplight', title: 'Lamplight', by: 'A waltz for this gallery', cloth: '#8a4f1d', mark: 'lamp' },
  { id: 'prayer', title: 'Candle Prayer', by: 'Written for this gallery', cloth: '#2a2130', mark: 'candle' }
];
const LONG = 2.12, DEEP = 0.52, TOP = 0.8, GX = -0.62, R = 0.135, SLEEVE = 0.3, PLATE = V(GX - 0.02, 1.0055, 0.03), PIVOT = V(GX + 0.125, 1.0, -0.135), ARM = 0.2, FRONT = 0.2 + DEEP / 2;
const RACK = V(0.37, TOP + 0.004, 0.13), LEAN = 0.24;
const SERIF = '"Cormorant Garamond", Georgia, serif', SANS = 'Jost, "Segoe UI", sans-serif';

// ---------- Lettering and surfaces, drawn on canvases ----------
export const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function fitted(x, text, weight, size, max, font) { do { x.font = weight + ' ' + size + 'px ' + font; size -= 2; } while (x.measureText(text).width > max && size > 14); }
const MARKS = {                                      // one emblem for each record, in gilt line
  arches(x) { for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(0, 60, 26 + i * 27, Math.PI, 0); x.stroke(); } x.beginPath(); x.moveTo(-150, 60); x.lineTo(150, 60); x.stroke(); for (let i = 0; i < 8; i++) { const a = Math.PI + (i + 0.5) / 8 * Math.PI; x.beginPath(); x.arc(Math.cos(a) * 154, 60 + Math.sin(a) * 154, 5, 0, 7); x.fill(); } },
  cross(x) { x.fillRect(-9, -88, 18, 176); x.fillRect(-52, -46, 104, 18); for (let i = 0; i < 32; i++) { const a = (i + 0.5) / 32 * 2 * Math.PI, r = i % 2 ? 128 : 108; x.beginPath(); x.moveTo(Math.cos(a) * 74, -37 + Math.sin(a) * 74); x.lineTo(Math.cos(a) * r, -37 + Math.sin(a) * r); x.stroke(); } },
  dawn(x) { x.beginPath(); x.arc(0, 40, 52, Math.PI, 0); x.fill(); for (let i = 0; i < 13; i++) { const a = Math.PI + i / 12 * Math.PI, r = i % 2 ? 120 : 142; x.beginPath(); x.moveTo(Math.cos(a) * 68, 40 + Math.sin(a) * 68); x.lineTo(Math.cos(a) * r, 40 + Math.sin(a) * r); x.stroke(); } for (let k = 0; k < 3; k++) { x.beginPath(); for (let i = -150; i <= 150; i += 6) x.lineTo(i, 52 + k * 16 + Math.sin(i / 34 + k * 1.4) * 6); x.stroke(); } },
  rounds(x) { for (const [a, b] of [[0, -40], [-46, 38], [46, 38]]) for (const r of [74, 62]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.stroke(); } },
  lamp(x) { x.beginPath(); x.moveTo(-34, -40); x.lineTo(34, -40); x.lineTo(46, 50); x.lineTo(-46, 50); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(-46, -40); x.lineTo(0, -84); x.lineTo(46, -40); x.stroke(); x.beginPath(); x.arc(0, -94, 9, 0, 7); x.stroke(); x.strokeRect(-54, 50, 108, 13); x.beginPath(); x.moveTo(0, -26); x.bezierCurveTo(24, 6, 16, 32, 0, 36); x.bezierCurveTo(-16, 32, -24, 6, 0, -26); x.fill(); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.34; x.beginPath(); x.moveTo(s * Math.cos(a) * 78, Math.sin(a) * 78); x.lineTo(s * Math.cos(a) * 128, Math.sin(a) * 128); x.stroke(); } },
  candle(x) { x.strokeRect(-17, -6, 34, 88); x.beginPath(); x.moveTo(0, -82); x.bezierCurveTo(32, -40, 20, -16, 0, -12); x.bezierCurveTo(-20, -16, -32, -40, 0, -82); x.fill(); x.beginPath(); x.ellipse(0, 88, 58, 13, 0, 0, 7); x.stroke(); for (const r of [62, 88, 114]) { x.beginPath(); x.arc(0, -42, r, Math.PI * 0.8, Math.PI * 2.2); x.stroke(); } }
};
const cover = (r) => paint(512, 512, (x, w) => {
  x.fillStyle = r.cloth; x.fillRect(0, 0, w, w); x.globalAlpha = 0.06; for (let i = 0; i < 2600; i++) { x.fillStyle = i % 2 ? '#fff' : '#000'; x.fillRect(Math.random() * w, Math.random() * w, 1 + Math.random() * 14, 1); } x.globalAlpha = 1;
  const ink = r.ink || '#e3bd72'; x.strokeStyle = x.fillStyle = ink; x.lineWidth = 5; x.strokeRect(20, 20, w - 40, w - 40); x.lineWidth = 1.5; x.strokeRect(31, 31, w - 62, w - 62);
  x.save(); x.translate(w / 2, 190); x.lineWidth = 4; x.lineCap = 'round'; MARKS[r.mark](x); x.restore(); x.textAlign = 'center';
  const words = r.title.split(' '), two = r.title.length > 18, lines = two ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : [r.title]; lines.forEach((t, i) => { fitted(x, t, '700', two ? 52 : 66, w - 100, SERIF); x.fillText(t, w / 2, two ? 358 + i * 52 : 388); });
  fitted(x, r.by, '500', 30, w - 110, SANS); x.fillText(r.by, w / 2, 456);
});
const face = (r) => paint(512, 512, (x, w) => {
  const m = w / 2; x.fillStyle = '#0d0c0d'; x.fillRect(0, 0, w, w); for (let q = 96; q < 248; q += 2) { x.strokeStyle = q % 22 < 3 ? '#050505' : q % 4 ? '#1d1b1c' : '#121112'; x.lineWidth = 1.4; x.beginPath(); x.arc(m, m, q, 0, 7); x.stroke(); }
  x.fillStyle = r.cloth; x.beginPath(); x.arc(m, m, 86, 0, 7); x.fill(); x.strokeStyle = x.fillStyle = r.ink || '#e3bd72'; x.lineWidth = 2; for (const q of [82, 77]) { x.beginPath(); x.arc(m, m, q, 0, 7); x.stroke(); }
  x.textAlign = 'center'; const t = r.title.split(' '), two = r.title.length > 18; if (two) { fitted(x, t.slice(0, 2).join(' '), '700', 24, 118, SERIF); x.fillText(t.slice(0, 2).join(' '), m, m - 40); fitted(x, t.slice(2).join(' '), '700', 22, 132, SERIF); x.fillText(t.slice(2).join(' '), m, m - 18); } else { fitted(x, r.title, '700', 28, 128, SERIF); x.fillText(r.title, m, m - 26); } fitted(x, r.by, '500', 15, 118, SANS); x.fillText(r.by, m, m + 36); x.fillStyle = '#080808'; x.beginPath(); x.arc(m, m, 7, 0, 7); x.fill();
});
export const walnut = () => { const t = paint(512, 512, (x, w) => {
  x.fillStyle = '#7a4826'; x.fillRect(0, 0, w, w); for (let i = 0; i < 230; i++) { const y = Math.random() * w, d = Math.random(); x.strokeStyle = d < 0.6 ? 'rgba(40,18,7,' + (0.06 + d * 0.28) + ')' : 'rgba(206,140,80,' + (d - 0.55) * 0.6 + ')'; x.lineWidth = 0.6 + Math.random() * 3; const a = 5 + Math.random() * 10, p = Math.random() * 6; x.beginPath(); for (let k = 0; k <= 32; k++) x.lineTo(k * 16, y + Math.sin(k / 32 * 2 * Math.PI + p) * a + Math.sin(k / 16 * 2 * Math.PI + p * 2) * a * 0.35); x.stroke(); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export const shade = (w, h, soft) => paint(128, 128, (x) => { const d = x.createImageData(128, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const a = (v, s) => ease(clamp((1 - Math.abs(v)) / s, 0, 1)), k = a(i / 63.5 - 1, soft / w * 2) * a(j / 63.5 - 1, soft / h * 2); d.data[(j * 128 + i) * 4 + 3] = 255 * k; } x.putImageData(d, 0, 0); });

export async function makeGramophone(changed = () => {}) {
  try { await Promise.race([Promise.all([document.fonts.load('700 40px "Cormorant Garamond"', 'A'), document.fonts.load('500 30px Jost', 'A')]), new Promise((r) => setTimeout(r, 2500))]); } catch { /* lettering falls back to another serif */ }
  const group = new THREE.Group(), std = (o) => new THREE.MeshStandardMaterial(o), mats = {
    wood: std({ map: walnut(), color: 0x9c8478, roughness: 0.36 }), brass: std({ color: 0xd9a748, metalness: 1, roughness: 0.24, side: THREE.DoubleSide }), dark: std({ color: 0x2a160c, roughness: 0.35 }), marble: std({ color: 0x34100f, roughness: 0.16 }), felt: std({ color: 0x7a1a22, roughness: 0.95 })
  }, lit = Object.values(mats), parts = { wood: [], brass: [], dark: [], marble: [] };
  // Every fixed piece goes into one shape per material, so the whole cabinet is only a few draws.
  const put = (m, g, x, y, z, rx = 0, ry = 0, rz = 0, space) => {
    g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); if (m === 'wood') { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); if (b > a && b > c) u.setXY(i, p.getX(i) * 0.9, p.getZ(i) * 2); else if (a > c) u.setXY(i, p.getZ(i) * 0.9, p.getY(i) * 2); else u.setXY(i, p.getX(i) * 0.9, p.getY(i) * 2); } }
    if (space) g.applyMatrix4(space); for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(k)) g.deleteAttribute(k); parts[m].push(g);
  };
  const box = (w, h, d, r = 0.006) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), rod = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n), turned = (pts, n = 40) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n);
  // Cabinet
  put('marble', box(LONG, 0.03, DEEP, 0.012), 0, TOP - 0.015, 0); put('wood', box(LONG - 0.05, 0.035, DEEP - 0.04, 0.014), 0, TOP - 0.047, 0); put('wood', box(LONG - 0.12, 0.6, DEEP - 0.1), 0, 0.44, 0); put('wood', box(LONG - 0.06, 0.05, DEEP - 0.05, 0.016), 0, 0.135, 0);
  const front = (DEEP - 0.1) / 2; put('brass', box(LONG - 0.115, 0.007, 0.006, 0.002), 0, TOP - 0.075, front);
  for (const x of [-0.655, 0, 0.655]) { const w = 0.6, h = 0.44, y = 0.44; put('wood', box(w - 0.07, h - 0.07, 0.022, 0.009), x, y, front); for (const s of [-1, 1]) { put('brass', box(w, 0.012, 0.014, 0.004), x, y + s * h / 2, front + 0.002); put('brass', box(0.012, h, 0.014, 0.004), x + s * w / 2, y, front + 0.002); } put('brass', turned([[0, 0.018], [0.01, 0.017], [0.016, 0.01], [0.008, 0.004], [0.02, 0]], 20), x, y, front + 0.006, Math.PI / 2); }
  for (const x of [-0.95, 0.95]) for (const z of [-0.18, 0.18]) put('dark', turned([[0.022, 0], [0.036, 0.02], [0.042, 0.05], [0.034, 0.08], [0.046, 0.115]], 24), x, 0, z);
  // Record player: box, turntable, horn, crank
  put('wood', box(0.44, 0.028, 0.44, 0.01), GX, TOP + 0.014, 0); put('wood', box(0.4, 0.15, 0.4, 0.008), GX, TOP + 0.098, 0); put('wood', box(0.43, 0.022, 0.43, 0.009), GX, TOP + 0.181, 0); for (const y of [0.04, 0.16]) put('brass', box(0.405, 0.005, 0.405, 0.002), GX, TOP + y, 0);
  put('brass', turned([[0, 0.013], [0.01, 0.0125], [0.02, 0.0105], [0.028, 0.007], [0.031, 0.003], [0.033, 0.0055], [0.038, 0.0055], [0.041, 0.003], [0.044, 0]], 32), GX, TOP + 0.1, 0.2, Math.PI / 2);
  put('brass', rod(0.007, 0.007, 0.07), GX + 0.23, TOP + 0.1, 0.05, 0, 0, Math.PI / 2); put('brass', rod(0.006, 0.006, 0.08), GX + 0.262, TOP + 0.066, 0.05); put('dark', rod(0.011, 0.009, 0.045), GX + 0.285, TOP + 0.028, 0.05, 0, 0, Math.PI / 2);
  put('brass', turned([[0.024, 0], [0.022, 0.012], [0.012, 0.018], [0.012, 0.05]], 28), PIVOT.x, PIVOT.y - 0.009, PIVOT.z); put('brass', turned([[0.034, 0], [0.03, 0.014], [0.016, 0.02], [0.014, 0.04]], 28), GX - 0.06, PIVOT.y - 0.009, -0.17);
  { // The horn: a tube along a curve that opens into a bell with eight soft petals
    const path = new THREE.CatmullRomCurve3([V(GX - 0.06, 1.02, -0.17), V(GX - 0.06, 1.13, -0.185), V(GX - 0.055, 1.26, -0.18), V(GX - 0.045, 1.39, -0.13), V(GX - 0.03, 1.5, -0.03), V(GX - 0.01, 1.575, 0.075)]), N = 56, M = 96, f = path.computeFrenetFrames(N), pos = [], uv = [], ix = [];
    for (let i = 0; i <= N; i++) { const t = i / N, c = path.getPointAt(t), bell = Math.pow(t, 7), r = 0.012 + 0.05 * t * t + 0.2 * bell; for (let j = 0; j <= M; j++) { const a = j / M * 2 * Math.PI, q = r * (1 + 0.055 * bell * Math.abs(Math.cos(a * 4)) ** 0.7), curl = -0.02 * Math.max(0, t - 0.93) / 0.07; const n = f.normals[i], b = f.binormals[i], g = f.tangents[i]; pos.push(c.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * q + g.x * curl, c.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * q + g.y * curl, c.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * q + g.z * curl); uv.push(j / M, t); if (i < N && j < M) { const k = i * (M + 1) + j; ix.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); put('brass', g, 0, 0, 0);
  }
  // Record stand
  const rack = new THREE.Matrix4().compose(RACK, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -LEAN), V(1, 1, 1)), rackQ = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -LEAN), col = (i) => (i % 3 - 1) * 0.355, row = (i) => (i < 3 ? 0.378 : 0) + 0.024;
  put('wood', box(1.16, 0.9, 0.02, 0.008), 0, 0.45, -0.016, 0, 0, 0, rack); for (const y of [0.016, 0.394]) { put('wood', box(1.13, 0.016, 0.034, 0.005), 0, y, 0.01, 0, 0, 0, rack); put('brass', box(1.13, 0.012, 0.005, 0.002), 0, y + 0.007, 0.028, 0, 0, 0, rack); } for (const x of [-0.45, 0.45]) put('wood', box(0.03, 0.7, 0.02), RACK.x + x, TOP + 0.33, -0.16, 0.14);
  for (const k in parts) { const m = new THREE.Mesh(mergeGeometries(parts[k]), mats[k]); m.matrixAutoUpdate = false; group.add(m); }
  const plate = (w, h, map, m, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.applyMatrix4(new THREE.Matrix4().multiplyMatrices(rack, new THREE.Matrix4().makeTranslation(0, z, -0.0045))); group.add(o); return o; }, words = std({ map: paint(1024, 88, (x, w, h) => { x.fillStyle = '#1b100a'; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = '#e3bd72'; x.lineWidth = 2; x.strokeRect(5, 5, w - 10, h - 10); x.textAlign = 'center'; x.font = '600 46px ' + SERIF; x.fillText('Choose a record and lay it on the turntable', w / 2, 58); }), roughness: 0.4 }); lit.push(words); plate(1.04, 0.0894, null, words, 0.837);
  const lamp = new THREE.PointLight(0xffdfae, 2.4, 7, 0); lamp.position.set(0.9, 2.6, 2.2); group.add(lamp);      // gives the wood and brass their shape
  // Soft shadows where things stand
  const dim = (w, h, soft, a, x, y, z, order) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: shade(w, h, soft), color: 0, transparent: true, opacity: a, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); o.renderOrder = order; group.add(o); return o; };
  dim(LONG + 0.5, DEEP + 0.6, 0.38, 0.75, 0, 0.012, 0.04, 3); dim(0.62, 0.62, 0.16, 0.6, GX, TOP + 0.002, 0, 3); dim(1.3, 0.3, 0.12, 0.55, RACK.x, TOP + 0.002, 0.1, 3);

  // ---------- Things that move ----------
  const table = new THREE.Group(); table.position.set(PLATE.x, 0, PLATE.z); group.add(table); const tg = new THREE.Mesh(turned([[0.142, 0.992], [0.146, 0.994], [0.146, 1.001], [0.142, 1.003], [0, 1.003]], 72), mats.felt), rim = new THREE.Mesh(turned([[0.1405, 1.0035], [0.1475, 1.003], [0.1485, 0.997], [0.147, 0.991]], 72), mats.brass), pin = new THREE.Mesh(rod(0.0028, 0.003, 0.018, 12), mats.brass); pin.position.y = 1.011; table.add(tg, rim, pin);
  const arm = new THREE.Group(), tilt = new THREE.Group(); arm.position.set(PIVOT.x, PIVOT.y + 0.045, PIVOT.z); arm.add(tilt); { const list = [rod(0.0048, 0.0062, ARM - 0.02, 14).rotateX(Math.PI / 2).translate(0, 0.002, ARM / 2 - 0.01), new THREE.SphereGeometry(0.0125, 20, 14), rod(0.0195, 0.0195, 0.011, 28).rotateZ(Math.PI / 2).translate(0, -0.006, ARM - 0.012), rod(0.0009, 0.0012, 0.024, 8).translate(0, -0.026, ARM), rod(0.01, 0.01, 0.03, 18).rotateX(Math.PI / 2).translate(0, 0, -0.028)].map((g) => g.toNonIndexed()); tilt.add(new THREE.Mesh(mergeGeometries(list), mats.brass)); } group.add(arm);
  const between = Math.hypot(PLATE.x - PIVOT.x, PLATE.z - PIVOT.z), aim0 = Math.atan2(PLATE.x - PIVOT.x, PLATE.z - PIVOT.z), swing = (r) => aim0 + Math.acos(clamp((between * between + ARM * ARM - r * r) / (2 * between * ARM), -1, 1)), REST = swing(0.168);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.162, 72), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(PLATE.x, PLATE.y + 0.004, PLATE.z); ring.renderOrder = 7; group.add(ring);

  const disc = turned([[0, 0.0014], [0.045, 0.0014], [0.0465, 0.0009], [R - 0.002, 0.0009], [R, 0], [R - 0.002, -0.0009], [0.0465, -0.0009], [0.045, -0.0014], [0, -0.0014]], 96); { const p = disc.attributes.position, u = disc.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + p.getX(i) / (2 * R + 0.002), 0.5 - p.getZ(i) / (2 * R + 0.002)); }
  const paper = box(SLEEVE, SLEEVE, 0.0022, 0.001), upright = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), hidden = new THREE.MeshBasicMaterial({ visible: false }), hits = [];
  const records = RECORDS.map((r, i) => {
    const cloth = std({ color: r.cloth, roughness: 0.8 }), front = std({ map: cover(r), roughness: 0.62 }), vinyl = std({ map: face(r), roughness: 0.27 }); lit.push(cloth, front, vinyl); const at = (y, z) => V(col(i), row(i) + SLEEVE / 2 + y, z).applyMatrix4(rack);
    const back = new THREE.Mesh(paper, cloth), card = new THREE.Mesh(paper, cloth), art = new THREE.Mesh(new THREE.PlaneGeometry(SLEEVE - 0.002, SLEEVE - 0.002), front); for (const [o, z] of [[back, 0.002], [card, 0.0125], [art, 0.0142]]) { o.position.copy(at(0, z)); o.quaternion.copy(rackQ); group.add(o); }
    const mesh = new THREE.Mesh(disc, vinyl); mesh.renderOrder = 1; group.add(mesh); const hit = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), hidden); group.add(hit); hits.push(hit);
    const rec = Object.assign({ mesh, hit, state: 'home', lift: 0, hot: 0, t: 0, homeAt: (up, out = 0) => at(0.084 + up, 0.007 + out), homeQ: rackQ.clone().multiply(upright), sleeve: at(0, 0.02) }, r); hit.userData.record = rec; return rec;
  });
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(LONG, 1.65, DEEP), hidden); cabinet.position.y = 0.825; cabinet.userData.console = true; group.add(cabinet); hits.push(cabinet);

  // ---------- State ----------
  const ONE = V(1, 1, 1); let on = null, needle = 0, speed = 0, spin = 0, held = null, last = 'bach', time = 0, spot = null, seen = 1, warm = 0, here = true; const p = V(0, 0, 0), q = new THREE.Quaternion(), flat = new THREE.Quaternion(), Y = V(0, 1, 0), up = V(0, 1, 0), ghost = V(0, 0, 0);
  try { const s = localStorage.getItem('gallery-record'); if (RECORDS.some((r) => r.id === s)) last = s; } catch { /* storage blocked */ }
  const find = (id) => records.find((r) => r.id === id), buzz = (w, a, ms) => { try { const g = w && w.src && w.src.gamepad, h = g && (g.hapticActuators || [])[0]; if (h) h.pulse(a, ms); } catch { /* no rumble */ } };
  function send(rec, to) { rec.state = 'fly'; rec.to = to; rec.t = 0; rec.p0 = rec.mesh.position.clone(); rec.q0 = rec.mesh.quaternion.clone(); rec.inSleeve = rec.p0.distanceTo(rec.homeAt(0)) < 0.08; }
  function lift() { if (on) { const r = on; on = null; needle = Math.min(needle, 0.999); music.needle(false); music.record(null); changed(); return r; } return null; }
  function lay(rec) { const old = on !== rec && lift(); if (old) send(old, 'home'); records.forEach((r) => { if (r !== rec && r.state === 'fly' && r.to === 'plate') send(r, 'home'); }); send(rec, 'plate'); }
  function landed(rec) { rec.state = 'on'; on = rec; last = rec.id; spin = 2 * Math.atan2(rec.mesh.quaternion.y, rec.mesh.quaternion.w); music.record(rec.id); music.toggle(true); try { localStorage.setItem('gallery-record', rec.id); } catch { /* storage blocked */ } changed(); }
  function tap(rec) { if (rec.state === 'on') { lift(); send(rec, 'home'); } else if (!(rec.state === 'fly' && rec.to === 'plate')) lay(rec); }
  const local = (v) => group.worldToLocal(v), hand = V(0, 0, 0);
  function handAt(w) { const j = w.joints && w.joints['index-finger-tip']; if (j && j.visible) j.getWorldPosition(hand); else { w.c.updateWorldMatrix(true, false); hand.set(0, 0, -0.06).applyMatrix4(w.c.matrixWorld); } return local(hand.clone()); }
  function within(w, far) { if (!here) return null; const h = handAt(w); let best = null, bd = far; for (const r of records) { if (r.state === 'held') continue; const d = Math.min(h.distanceTo(r.mesh.position), r.state === 'home' ? h.distanceTo(r.sleeve) : 9); if (d < bd) { bd = d; best = r; } } return best; }
  { const r = find(last); r.state = 'on'; on = r; needle = music.on ? 1 : 0; music.record(r.id); music.needle(music.on); }

  function wake() { warm = 12; group.traverse((o) => { o.frustumCulled = false; }); }      // draw all of it for a moment behind the curtain, so turning to look at it never stutters

  return {
    group, wake, get hits() { return here ? hits : []; }, get here() { return here; }, records, get on() { return on && on.id; }, get held() { return held && held.rec.id; }, get needle() { return needle; }, get spot() { return spot; }, get busy() { return !!on || !!held || records.some((r) => r.state === 'fly' && r.to === 'plate'); }, tap, plate: PLATE,
    again() { if (!on) lay(find(last)); },
    holding: (w) => !!held && held.w === w,
    lying: (out) => { const m = held.rec.mesh; group.updateWorldMatrix(true, false); return out.compose(m.position, m.quaternion, ONE).premultiply(group.matrixWorld); },      // how the record in the hand lies
    place(hall, house) { // against an empty bay on the left of the Entrance Hall, in view from the doors; its music follows you through the other halls
      seen = 0.2 + 0.8 * house; here = group.visible = hall.id === 'entrance';
      if (held) { send(held.rec, 'home'); held = null; } if (!here) return;
      const x = -hall.info.W / 2 + FRONT, z = -3; group.position.set(x, 0, z); group.rotation.y = Math.PI / 2; group.updateMatrixWorld(true); lit.forEach((m) => { m.envMap = hall.room; m.needsUpdate = true; }); wake(); spot = { x: x + DEEP / 2 + 0.52, back: x + DEEP / 2 + 1.5, z, yaw: Math.PI / 2 }; hall.block((a, b) => a < x + DEEP / 2 + 0.24 && Math.abs(b - z) < LONG / 2 + 0.26);
    },
    near: (w) => within(w, 0.17),
    // A press beside a record picks it up; a press while pointing at one draws it to the hand. A quick press sends it to the turntable by itself.
    press(w, how, rec) { if (held) return held.w === w; const close = within(w, 0.17), r = close || rec; if (!r) return false; if (r.state === 'on') lift(); r.state = 'held'; held = { rec: r, w, how, t: 0, was: r === close && Math.abs(r.mesh.position.x - PLATE.x) < 0.02 && Math.abs(r.mesh.position.y - PLATE.y) < 0.03, from: r.mesh.position.clone() }; if (!held.was) held.was = r.mesh.position.distanceTo(PLATE) < 0.03; buzz(w, 0.45, 45); return true; },
    release(w, how) {
      if (!held || held.w !== w || held.how !== how) return false; const { rec, t, was } = held; held = null; const m = rec.mesh.position, beside = Math.hypot(m.x - PLATE.x, m.z - PLATE.z) < 0.24 && Math.abs(m.y - PLATE.y) < 0.36;
      if (t < 0.35) { if (was) send(rec, 'home'); else lay(rec); } else if (beside) { buzz(w, 0.8, 60); lay(rec); } else send(rec, 'home'); return true;
    },
    let(w) { if (held && held.w === w) { send(held.rec, 'home'); held = null; } },
    update(dt, house, hot, eye) {
      time += dt; const glow = (0.2 + 0.8 * house) / seen; lit.forEach((m) => { m.envMapIntensity = glow; }); lamp.intensity = 2.4 * (0.12 + 0.88 * house);
      const want = !!on && music.on; needle = clamp(needle + (want ? dt / 1.5 : -dt / 0.8), 0, 1); music.needle(want && needle === 1); speed += ((want ? 3.5 : 0) - speed) * Math.min(1, dt * 1.6); spin -= speed * dt; table.rotation.y = spin;
      const pl = music.player, along = pl.duration > 0 ? pl.currentTime / pl.duration : 0, over = ease(clamp(needle / 0.65, 0, 1)), low = ease(clamp((needle - 0.65) / 0.35, 0, 1)); arm.rotation.y = REST + (swing(0.124 - 0.066 * along) - REST) * over; tilt.rotation.x = -0.1 + 0.1 * low + (low === 1 && speed > 1 ? Math.sin(spin) * 0.0025 : 0);
      if (eye) { const d = Math.hypot(eye.x - group.position.x, eye.z - group.position.z); music.near(0.4 + (here ? 0.22 : 0) * clamp(1 - (d - 1.2) / 9, 0, 1)); }
      for (const r of records) {
        const m = r.mesh; r.hot += ((hot.includes(r) && !held ? 1 : 0) - r.hot) * Math.min(1, dt * 10);
        if (r.state === 'home') { m.position.copy(r.homeAt(0.035 * r.hot)); m.quaternion.copy(r.homeQ); }
        else if (r.state === 'on') { m.position.set(PLATE.x, PLATE.y + 0.012 * r.hot * (needle < 0.6 ? 1 : 0), PLATE.z); m.quaternion.setFromAxisAngle(Y, spin); }
        else if (r.state === 'held') {
          held.t += dt; const h = held.w, tip = h.bare; if (tip) { p.copy(handAt(h)); ghost.copy(eye || p); local(ghost); const a = Math.atan2(p.x - ghost.x, p.z - ghost.z); p.x += Math.sin(a) * 0.1; p.z += Math.cos(a) * 0.1; q.setFromAxisAngle(Y, a + Math.PI); } else { h.c.updateWorldMatrix(true, false); p.set(0, 0, -0.18).applyMatrix4(h.c.matrixWorld); local(p); h.c.getWorldQuaternion(q); q.premultiply(flat.copy(group.quaternion).invert()); }
          const away = Math.hypot(p.x - PLATE.x, p.z - PLATE.z), pull = ease(clamp((0.26 - away) / 0.16, 0, 1)) * clamp((0.4 - Math.abs(p.y - PLATE.y)) / 0.15, 0, 1) * 0.75; if (pull) { p.lerp(ghost.set(PLATE.x, PLATE.y + 0.05, PLATE.z), pull); up.copy(Y).applyQuaternion(q); q.slerp(flat.setFromUnitVectors(up, Y).multiply(q), pull); }   // drawn level and centred over the turntable
          const k = 1 - Math.exp(-dt * (6 + 60 * Math.min(1, held.t * 2.5))); m.position.lerp(p, k); m.quaternion.slerp(q, k);
        } else { // on its own way: out of the sleeve, over in an arc, and down
          r.t = Math.min(1, r.t + dt / (r.to === 'plate' ? 1.15 : 0.95)); const home = r.to === 'home', end = home ? r.homeAt(0) : ghost.set(PLATE.x, PLATE.y, PLATE.z).clone(), a = r.inSleeve ? r.homeAt(0.2, 0.05) : r.p0.clone().add(V(0, 0.06, 0.04)), b = home ? r.homeAt(0.2, 0.05) : end.clone().add(V(0, 0.13, 0.02)), t = ease(r.t), s = 1 - t; m.position.set(0, 0, 0).addScaledVector(r.p0, s * s * s).addScaledVector(a, 3 * s * s * t).addScaledVector(b, 3 * s * t * t).addScaledVector(end, t * t * t); m.quaternion.copy(r.q0).slerp(home ? r.homeQ : flat.identity(), ease(clamp((r.t - 0.15) / 0.65, 0, 1))); if (r.t === 1) { if (home) r.state = 'home'; else landed(r); }
        }
        if (r.state === 'home') { r.hit.position.copy(r.sleeve).add(V(0, 0.02, 0)); r.hit.quaternion.copy(rackQ); r.hit.scale.set(0.33, 0.35, 0.04); } else { r.hit.position.copy(m.position); r.hit.quaternion.identity(); r.hit.scale.set(0.3, r.state === 'on' ? 0.07 : 0.001, 0.3); }
      }
      const show = held ? 0.55 + 0.35 * Math.sin(time * 5) : 0; ring.material.opacity += (show - ring.material.opacity) * Math.min(1, dt * 8); ring.visible = ring.material.opacity > 0.01 || warm > 0; if (warm && !--warm) group.traverse((o) => { o.frustumCulled = true; });
    }
  };
}
