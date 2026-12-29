// The Bible: a leather-bound King James that can be carried from hall to hall, opened, paged through and read.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, shade } from './gramophone.js';
import { makeHold, onTop, TOP, SIGN } from './hold.js';
import { PAGE, openIndex, fetchPage, drawPage, bookAt, bookOnContents } from './pages.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t), PI = Math.PI;
export const LEAF = { w: 0.158, h: 0.158 * PAGE.h / PAGE.w };
const W = LEAF.w, H = LEAF.h, THICK = 0.032, BOARD = 0.0036, LAP = 0.0055, NX = 22, NY = 5, REST = 1.5;      // its size on the stand
export const HELD = 1.85;                        // it grows to this many times its size when a visitor picks it up
const CLOSED = 'gallery-bible-large', BEFORE = 'gallery-bible';      // where the visitor left off, now and in the smaller print there was before

// ---------- The binding ----------
const canvas = (w, h, f) => paint(w, h, f), plain = (t) => { t.colorSpace = THREE.NoColorSpace; return t; };
let grainMap = null; function grain() { // the pebbled skin of the leather, as heights
  return grainMap ||= plain(canvas(512, 512, (x, w) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, w); for (let i = 0; i < 5200; i++) { const a = Math.random() * w, b = Math.random() * w, r = 3 + Math.random() * 5, k = Math.random(); for (const dx of [0, -w, w]) for (const dy of [0, -w, w]) { if (a + dx < -9 || a + dx > w + 9 || b + dy < -9 || b + dy > w + 9) continue; const g = x.createRadialGradient(a + dx - r * 0.2, b + dy - r * 0.2, 0, a + dx, b + dy, r); g.addColorStop(0, 'rgba(255,255,255,' + (0.25 + k * 0.2) + ')'); g.addColorStop(0.7, 'rgba(120,120,120,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.3)'); x.fillStyle = g; x.beginPath(); x.arc(a + dx, b + dy, r, 0, 7); x.fill(); } } }));
}
const DISPLAY = '"Cormorant Garamond", Georgia, serif';
function tooled(w, h, f) { // black leather with gold: returns its colour and its metal
  const draw = (gold, ground) => (x) => { x.fillStyle = ground; x.fillRect(0, 0, w, h); x.fillStyle = x.strokeStyle = gold; f(x, w, h); };
  const fine = (d) => canvas(w * 2, h * 2, (x) => { x.scale(2, 2); d(x); }); return { map: fine(draw('#e2b565', '#191315')), metalnessMap: plain(fine(draw('#0040ff', '#00a000'))), roughnessMap: null };
}
function leather(t) { const m = new THREE.MeshStandardMaterial({ color: t ? 0xffffff : 0x191315, metalness: t ? 1 : 0, roughness: t ? 1 : 0.62, bumpMap: grain(), bumpScale: 0.9 }); if (t) { m.map = t.map; m.metalnessMap = m.roughnessMap = t.metalnessMap; } return m; }
function boardShape(side) { // one cover, hinged at x = 0; side -1 is the front cover
  const w = W + LAP, h = H + LAP * 2, r = 0.009, s = new THREE.Shape(); s.moveTo(0.004, -h / 2); s.lineTo(w - r, -h / 2); s.absarc(w - r, -h / 2 + r, r, -PI / 2, 0); s.lineTo(w, h / 2 - r); s.absarc(w - r, h / 2 - r, r, 0, PI / 2); s.lineTo(0.004, h / 2); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: BOARD - 0.0016, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, -BOARD + 0.0008); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w, p.getY(i) / h + 0.5);
  if (side < 0) { for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i)); for (let i = 0; i < p.count; i += 3) { for (const a of [p, u]) { const t = []; for (let k = 0; k < a.itemSize; k++) { t[k] = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = t[k]; } } } g.computeVertexNormals(); } return g;
}

// ---------- Pages as textures: the open ones and their neighbours are kept ready ----------
// Printed at one and a half times the layout's size on a headset, twice on a computer: enough for the page to stay crisp held close to the eyes.
const FINE = /Quest|OculusBrowser/i.test(navigator.userAgent) ? 1.5 : 2;
function printer(renderer, slots = 8) {
  const press = document.createElement('canvas'), x = press.getContext('2d'); press.width = PAGE.w * FINE; press.height = PAGE.h * FINE; x.fontKerning = 'normal'; if ('textRendering' in x) x.textRendering = 'geometricPrecision';      // one sheet, used for every page
  const pool = Array.from({ length: slots }, () => { const t = new THREE.CanvasTexture(press); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return { t, p: -1, used: 0, ready: false, lit: -1 }; }), wish = []; let busy = false, tick = 0;
  const print = (s, p, lit) => { x.setTransform(FINE, 0, 0, FINE, 0, 0); drawPage(x, p, lit); s.t.needsUpdate = true; renderer.initTexture(s.t); };
  async function draw(s, p, lit) { s.p = p; s.ready = false; s.lit = lit; try { await fetchPage(p); if (s.p !== p) return; print(s, p, lit); s.ready = true; } catch (e) { console.error(e); if (s.p === p) { s.p = -1; s.used = 0; } } }
  const again = () => pool.forEach((s) => { s.p = -1; s.ready = false; s.used = 0; }); renderer.domElement.addEventListener('webglcontextrestored', again);
  if (!TYPE.every((f) => document.fonts.check(f, 'Aa'))) document.fonts.addEventListener('loadingdone', again);      // the proper typeface came late: print the pages again
  return {
    get(p, lit = -1) { tick++; let s = pool.find((q) => q.p === p); if (!s) { s = pool.reduce((a, b) => (a.used <= b.used ? a : b)); s.used = tick; draw(s, p, lit); } else if (s.lit !== lit && s.ready) { s.lit = lit; print(s, p, lit); } s.used = tick; return s; },
    ready: (p) => pool.some((q) => q.p === p && q.ready),
    soon(list) { wish.length = 0; wish.push(...list); },
    async work() { if (busy) return; while (wish.length) { const p = wish.shift(); if (pool.some((q) => q.p === p)) continue; busy = true; const s = pool.reduce((a, b) => (a.used <= b.used ? a : b)); s.used = tick; await draw(s, p, -1); busy = false; return; } }
  };
}

const TYPE = ['500 31px "Crimson Pro"', 'italic 500 31px "Crimson Pro"', '700 31px "Crimson Pro"', '700 40px "Cormorant Garamond"'];
// ---------- The rustle of a page ----------
let sound = null, noise = null;
export function wakeSound() { try { sound ||= new AudioContext(); if (sound.state === 'suspended') sound.resume(); } catch { /* no sound */ } }
export function rustle(k) {
  if (!sound || sound.state !== 'running') return; const n = sound.sampleRate; if (!noise) { noise = sound.createBuffer(1, n, n); const d = noise.getChannelData(0); let g = 0; for (let i = 0; i < n; i++) { if (Math.random() < 0.004) g = Math.random(); g *= 0.9985; d[i] = (Math.random() * 2 - 1) * (0.3 + g); } }
  const s = sound.createBufferSource(), f = sound.createBiquadFilter(), v = sound.createGain(), t = sound.currentTime, len = 0.16 + 0.24 * k; s.buffer = noise; f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(2200 + Math.random() * 900, t); f.frequency.linearRampToValueAtTime(4600, t + len); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(0.05 * (0.5 + 0.5 * k), t + len * 0.35); v.gain.exponentialRampToValueAtTime(0.0004, t + len); s.connect(f).connect(v).connect(sound.destination); s.start(t, Math.random() * 0.5, len);
}

export async function makeBible(renderer, changed = () => {}) {
  const [info] = await Promise.all([openIndex(), Promise.race([Promise.all(TYPE.map((f) => document.fonts.load(f, 'Aa’'))).catch(() => {}), new Promise((r) => setTimeout(r, 4000))])]), last = Math.floor(info.pages / 2) - 1;
  const book = new THREE.Group(), lit = [], std = (o) => { const m = new THREE.MeshStandardMaterial(o); lit.push(m); return m; }, dimmed = [], prints = printer(renderer);

  // Covers and spine
  const front = tooled(700, Math.round(700 * (H + LAP * 2) / (W + LAP)), (x, w, h) => { x.lineWidth = 5; x.strokeRect(34, 34, w - 68, h - 68); x.lineWidth = 2; x.strokeRect(46, 46, w - 92, h - 92); x.textAlign = 'center'; x.font = '700 124px ' + DISPLAY; x.fillText('HOLY', w / 2, h * 0.4); x.fillText('BIBLE', w / 2, h * 0.4 + 128); x.fillRect(w / 2 - 9, h * 0.6 + 6, 18, 128); x.fillRect(w / 2 - 42, h * 0.6 + 42, 84, 18); });
  const spineArt = tooled(200, 1160, (x, w, h) => { for (const y of [0.1, 0.27, 0.62, 0.82]) for (const d of [-26, 26]) x.fillRect(0, h * y + d - 2, w, 4); x.textAlign = 'center'; x.font = '700 58px ' + DISPLAY; x.fillText('HOLY', w / 2, h * 0.42); x.fillText('BIBLE', w / 2, h * 0.42 + 66); x.font = '600 29px ' + DISPLAY; x.fillText('KING JAMES', w / 2, h * 0.715); x.fillText('VERSION', w / 2, h * 0.715 + 38); x.fillRect(w / 2 - 4, h * 0.875, 8, 62); x.fillRect(w / 2 - 20, h * 0.875 + 18, 40, 8); });
  const mFront = leather(front), mBack = leather(null), mSpine = leather(spineArt); mSpine.side = THREE.DoubleSide; lit.push(mFront, mBack, mSpine); mBack.bumpMap = grain(); for (const m of [mFront, mBack]) m.bumpMap = grain();
  const leftHalf = new THREE.Group(), rightHalf = new THREE.Group(), leftBoard = new THREE.Mesh(boardShape(-1), mFront), rightBoard = new THREE.Mesh(boardShape(1), mBack); leftHalf.add(leftBoard); rightHalf.add(rightBoard); book.add(leftHalf, rightHalf);
  const SN = 20, SR = 60, spineGeo = new THREE.PlaneGeometry(1, 1, SN, SR), spine = new THREE.Mesh(spineGeo, mSpine); spine.frustumCulled = false; book.add(spine);
  // Page blocks: a paper surface, and three gilded edges
  const gilt = std({ map: canvas(64, 256, (x, w, h) => { x.fillStyle = '#d9a94f'; x.fillRect(0, 0, w, h); for (let i = 0; i < h; i++) { x.fillStyle = i % 2 ? 'rgba(120,76,20,' + (0.15 + Math.random() * 0.4) + ')' : 'rgba(255,232,170,' + Math.random() * 0.35 + ')'; x.fillRect(0, i, w, 1); } }), metalness: 0.75, roughness: 0.36, side: THREE.DoubleSide });
  // Small print seen from arm's length shimmers or turns pale: look at four places inside every dot of the view, in a sharper copy of the page, and press the ink a little harder
  // Fingers over the page: each a rod with a thickness, casting a shadow that is dark where it touches and fades as it lifts
  const over = { uFrom: { value: Array.from({ length: 7 }, () => new THREE.Vector4(0, 0, 9, 0)) }, uTo: { value: Array.from({ length: 7 }, () => V(0, 0, 9)) }, uOver: { value: 0 } }, toBook = new THREE.Matrix4();
  const inked = (s) => { Object.assign(s.uniforms, over); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBook;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBook = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBook; uniform vec4 uFrom[7]; uniform vec3 uTo[7]; uniform int uOver;').replace('#include <map_fragment>', `#ifdef USE_MAP
      vec2 ax = dFdx(vMapUv), ay = dFdy(vMapUv); vec3 ink = (texture2D(map, vMapUv + ax * 0.125 + ay * 0.375, -1.0).rgb + texture2D(map, vMapUv - ax * 0.125 - ay * 0.375, -1.0).rgb + texture2D(map, vMapUv + ax * 0.375 - ay * 0.125, -1.0).rgb + texture2D(map, vMapUv - ax * 0.375 + ay * 0.125, -1.0).rgb) * 0.25;
      diffuseColor.rgb *= ink * pow(clamp(ink / vec3(0.905, 0.838, 0.7), 0.0, 1.0), vec3(0.6));
    #endif
      float shade = 0.0; for (int i = 0; i < 7; i++) { if (i >= uOver) break; vec3 a = uFrom[i].xyz, b = uTo[i]; float r = uFrom[i].w; vec2 l = b.xy - a.xy; vec3 c = mix(a, b, clamp(dot(vBook.xy - a.xy, l) / max(dot(l, l), 1e-7), 0.0, 1.0)); float gap = max(0.0, c.z - vBook.z - r); if (c.z < vBook.z - 0.004) continue; float d = length(vBook.xy - c.xy - vec2(-0.22, -0.3) * gap); shade = max(shade, (1.0 - smoothstep(r * 0.55, r * 1.55 + 0.002 + gap * 0.9, d)) * 0.62 / (1.0 + gap * 42.0)); }
      diffuseColor.rgb *= 1.0 - shade * vec3(0.92, 1.0, 1.06);`); };
  const sheet = (o) => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, ...o }); dimmed.push(m); m.onBeforeCompile = inked; m.customProgramCacheKey = () => 'inked'; return m; };
  function grid(ny, flip) { const g = new THREE.BufferGeometry(), n = (NX + 1) * ny, uv = new Float32Array(n * 2), ix = []; for (let j = 0; j < ny; j++) for (let i = 0; i <= NX; i++) { const k = j * (NX + 1) + i; uv[k * 2] = flip ? 1 - i / NX : i / NX; uv[k * 2 + 1] = j / (ny - 1); if (j < ny - 1 && i < NX) { const a = k, b = k + 1, c = k + NX + 1, d = c + 1; if (flip) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); } } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); return g; }
  function block(side) {
    const top = new THREE.Mesh(grid(2, side < 0), sheet({})), eg = new THREE.BufferGeometry(), pos = new Float32Array(((NX + 1) * 4 + 4) * 3), uv = new Float32Array(((NX + 1) * 4 + 4) * 2), ix = [];
    for (let e = 0; e < 2; e++) for (let i = 0; i < NX; i++) { const a = e * (NX + 1) * 2 + i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } const f = (NX + 1) * 4; ix.push(f, f + 1, f + 2, f + 2, f + 1, f + 3); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); eg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); eg.setIndex(ix); const edge = new THREE.Mesh(eg, gilt); top.frustumCulled = edge.frustumCulled = false; (side < 0 ? leftHalf : rightHalf).add(top, edge); return { top, edge, side };
  }
  const L = block(-1), R = block(1);
  let thickL = 0, open = 0, shape = null;
  const gutter = () => THICK / 2 - 0.0075 * open, rise = (side, s) => { const t = side < 0 ? thickL : THICK - thickL, g = gutter(), lam = 0.009 + Math.abs(g - t) * 0.55; return t + (g - t) * Math.exp(-s / lam) * open; };
  function reshape() { // page blocks and spine follow how far the book is open and where in it we are
    for (const b of [L, R]) {
      const p = b.top.geometry.attributes.position, c = b.top.geometry.attributes.color, e = b.edge.geometry.attributes.position, eu = b.edge.geometry.attributes.uv; let was = 0;
      for (let i = 0; i <= NX; i++) { const s = W * (i / NX) ** 1.5, z = rise(b.side, s), slope = i ? (z - was) / (s - W * ((i - 1) / NX) ** 1.5) : 1; was = z; const v = 1 - 0.42 * Math.exp(-s / 0.013) * open - 0.1 * clamp(Math.abs(slope), 0, 1); for (let j = 0; j < 2; j++) { const k = j * (NX + 1) + i, y = (j - 0.5) * H; p.setXYZ(k, b.side * s, y, z); c.setXYZ(k, v, v * 0.985, v * 0.96); const q = j * (NX + 1) * 2 + i * 2; e.setXYZ(q, b.side * s, y, 0); e.setXYZ(q + 1, b.side * s, y, z); eu.setXY(q, i / NX, 0); eu.setXY(q + 1, i / NX, z / THICK); } b.top.geometry.attributes.uv.setX(i, b.side < 0 ? 1 - s / W : s / W); b.top.geometry.attributes.uv.setX(NX + 1 + i, b.side < 0 ? 1 - s / W : s / W); }
      const f = (NX + 1) * 4, z = rise(b.side, W); for (let j = 0; j < 2; j++) { e.setXYZ(f + j * 2, b.side * W, (j - 0.5) * H, 0); e.setXYZ(f + j * 2 + 1, b.side * W, (j - 0.5) * H, z); eu.setXY(f + j * 2, j, 0); eu.setXY(f + j * 2 + 1, j, z / THICK); } p.needsUpdate = c.needsUpdate = e.needsUpdate = eu.needsUpdate = b.top.geometry.attributes.uv.needsUpdate = true; b.edge.geometry.computeVertexNormals(); b.top.visible = open > 0.002; b.edge.visible = true;
    }
    // Front cover and its pages swing over about the middle of the book's thickness
    const a = (1 - open) * PI; leftHalf.position.set(-Math.sin(a) * THICK / 2, 0, (1 - Math.cos(a)) * THICK / 2); leftHalf.rotation.y = a;
    const hx = -0.004 * Math.cos(a), lx = leftHalf.position.x + hx - Math.sin(a) * BOARD * 0.5, lz = leftHalf.position.z + 0.004 * Math.sin(a) - Math.cos(a) * BOARD * 0.5, rx = 0.004, rz = -BOARD * 0.5, dx = lx - rx, dz = lz - rz, d = Math.hypot(dx, dz) || 1e-6, S = THICK * 1.13, sag = Math.sqrt(Math.max(0, 3 * (S * S - d * d) / 16)), nx = -dz / d, nz = dx / d, p = spineGeo.attributes.position, h = H + LAP * 2;
    for (let j = 0; j <= SR; j++) for (let i = 0; i <= SN; i++) { const v = j / SR, u = i / SN, y = (0.5 - v) * h; let bump = 0; for (const b of [0.1, 0.27, 0.62, 0.82]) bump = Math.max(bump, 1 - ((v - b) * h / 0.0042) ** 2); const q = 4 * u * (1 - u), o = sag * q + 0.0016 * Math.max(0, bump) * Math.min(1, q * 3); p.setXYZ(j * (SN + 1) + i, lx + (rx - lx) * (1 - u) + nx * o, y, lz + (rz - lz) * (1 - u) + nz * o); } p.needsUpdate = true; spineGeo.computeVertexNormals();
    shape = thickL + ':' + open;
  }

  // ---------- A ribbon to come back to the contents ----------
  const silk = std({ color: 0x9c1420, roughness: 0.45, side: THREE.DoubleSide }), RN = 26, ribbonGeo = new THREE.PlaneGeometry(1, 1, 1, RN), ribbon = new THREE.Mesh(ribbonGeo, silk); ribbon.frustumCulled = false; book.add(ribbon);
  let tail = 0;      // how much of its end hangs out: none while the book stands on its ledge
  function layRibbon(t) { const p = ribbonGeo.attributes.position; for (let j = 0; j <= RN; j++) { const v = j / RN, y = H / 2 - v * (H + 0.042 * tail), over = Math.max(0, -H / 2 - y), z = over ? Math.max(0.001, rise(1, 0.0058) + 0.0007 - over * 0.25 - over * over * 9) : rise(1, 0.0058) + 0.0007, sway = over * Math.sin(t * 1.1) * 0.08 * open, wide = 0.0027; for (let i = 0; i < 2; i++) p.setXYZ(j * 2 + i, 0.0058 + (i ? wide : -wide) + sway + over * 0.12, y - (over > 0.04 && i ? 0.004 : 0), open > 0.02 ? z : over ? THICK / 2 - over * 0.2 : THICK / 2); } p.needsUpdate = true; ribbonGeo.computeVertexNormals(); }

  // ---------- Leaves in the air ----------
  const leaves = Array.from({ length: 4 }, () => { const a = grid(NY, false), b = grid(NY, true); b.setAttribute('position', a.attributes.position); b.setAttribute('color', a.attributes.color); const f = new THREE.Mesh(a, sheet({})), k = new THREE.Mesh(b, sheet({})); f.frustumCulled = k.frustumCulled = false; f.visible = k.visible = false; book.add(f, k); return { f, k, geo: a }; });
  // The grid's own front faces are drawn from both sides by two meshes: the front page, and the page on its back
  const curve = { x: new Float32Array(NX + 1), z: new Float32Array(NX + 1), a: new Float32Array(NX + 1) };
  function bend(leaf, t, lead, over, under) { // t from 0 (lying on the right) to 1 (lying on the left)
    const p = leaf.geo.attributes.position, c = leaf.geo.attributes.color;
    for (let j = 0; j < NY; j++) {
      const row = clamp(t + (0.5 - j / (NY - 1)) * lead * Math.sin(t * PI), 0, 1); let x = 0, z = gutter(), ps = 0;
      for (let i = 0; i <= NX; i++) { const s = W * (i / NX) ** 1.5, q = s / W, a = PI * ease(clamp(row * 1.55 - 0.55 * (1 - q), 0, 1)), ds = s - ps; ps = s; x += Math.cos(a) * ds; z += Math.sin(a) * ds; curve.x[i] = x; curve.z[i] = z; curve.a[i] = a; }
      for (let i = 0; i <= NX; i++) { const side = curve.x[i] < 0 ? -1 : 1, d = Math.min(W, Math.abs(curve.x[i])), floor = rise(side, d) + 0.0007 + (side > 0 ? over : under) * 0.0005, k = j * (NX + 1) + i, v = 0.7 + 0.3 * Math.abs(Math.cos(curve.a[i])) - 0.3 * Math.exp(-Math.abs(curve.x[i]) / 0.012) * Math.abs(Math.cos(curve.a[i])); p.setXYZ(k, curve.x[i], (j / (NY - 1) - 0.5) * H, Math.max(curve.z[i], floor)); c.setXYZ(k, v, v * 0.985, v * 0.96); }
    } p.needsUpdate = c.needsUpdate = true;
  }
  const ends = Array.from({ length: 49 }, (_, n) => { let x = 0, was = 0; for (let i = 1; i <= NX; i++) { const q = (i / NX) ** 1.5; x += Math.cos(PI * ease(clamp(n / 48 * 1.55 - 0.55 * (1 - q), 0, 1))) * (q - was) * W; was = q; } return x; });      // how far across the leaf's edge is at each point of its turn
  const turnFor = (x) => { let n = 1; while (n < 48 && ends[n] > x) n++; return clamp((n - 1 + (ends[n - 1] - x) / (ends[n - 1] - ends[n] || 1)) / 48, 0, 1); };
  { const fix = (g, flip) => { const u = g.attributes.uv; for (let j = 0; j < NY; j++) for (let i = 0; i <= NX; i++) { const s = (i / NX) ** 1.5; u.setX(j * (NX + 1) + i, flip ? 1 - s : s); } }; leaves.forEach((l) => { fix(l.f.geometry, false); fix(l.k.geometry, true); }); }
  let blur = null; const filler = () => { if (!blur) { const c = document.createElement('canvas'); c.width = 256; c.height = 364; const x = c.getContext('2d'); x.fillStyle = '#f2ead8'; x.fillRect(0, 0, 256, 364); x.fillStyle = 'rgba(50,38,28,0.55)'; for (let y = 34; y < 346; y += 11.75) { const end = 218 * (Math.random() < 0.3 ? 0.55 : 1); for (let a = 0; a < end;) { const b = Math.min(end - a, 5 + Math.random() * 15); x.fillRect(18 + a, y, b, 3.4); a += b + 3; } } blur = new THREE.CanvasTexture(c); blur.colorSpace = THREE.SRGBColorSpace; } return blur; };

  // ---------- The stand it rests on ----------
  const stand = new THREE.Group(), hold = makeHold((m) => lit.push(m)); stand.add(hold);
  const plate = std({ map: canvas(1350, 240, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#c99a45'); g.addColorStop(0.5, '#e2bb68'); g.addColorStop(1, '#c2913d'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = '#4a3010'; x.lineWidth = 5; x.strokeRect(16, 16, w - 32, h - 32); x.fillStyle = '#24140a'; x.textAlign = 'center'; x.font = '700 84px ' + DISPLAY; x.fillText('Take the Bible with you as you walk', w / 2, 112); x.font = '600 54px ' + DISPLAY; x.fillText('Hold it in one hand and turn its pages with the other', w / 2, 186); }), metalness: 0.25, roughness: 0.42 }); plate.map.anisotropy = 16; plate.emissiveMap = plate.map; plate.emissive.set(0x4a4a4a);
  const brass = std({ color: 0xd9a748, metalness: 1, roughness: 0.3 }), sign = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.0676, 0.008, 3, 0.003), brass), face = new THREE.Mesh(new THREE.PlaneGeometry(0.374, 0.0638), plate); face.position.z = 0.0043; sign.add(face); sign.position.set(0, SIGN.y, SIGN.z); sign.rotation.x = SIGN.rx; stand.add(sign);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), new THREE.MeshBasicMaterial({ map: shade(0.86, 0.86, 0.36), color: 0, transparent: true, opacity: 0.62, depthWrite: false })); shadow.rotation.x = -PI / 2; shadow.position.y = 0.012; shadow.renderOrder = 3; stand.add(shadow);
  const lamp = new THREE.PointLight(0xffdfae, 2.2, 5, 0); lamp.position.set(0.85, 2.7, 1.55); stand.add(lamp);
  const unseen = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }), standHit = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.46), unseen); standHit.position.set(0, TOP.y + 0.03, TOP.z); standHit.userData.bible = 'stand'; stand.add(standHit);
  const pageHit = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 + 0.03, H + 0.09), unseen); pageHit.position.set(0, -0.02, THICK / 2 + 0.004); pageHit.userData.bible = 'page'; book.add(pageHit);
  // Resting place, in the stand's own space: closed, face up
  const rest = new THREE.Object3D(); { onTop().multiply(new THREE.Matrix4().makeTranslation(-W / 2 * REST, TOP.ledge + (H / 2 + 0.004) * REST, TOP.pad + BOARD * REST)).decompose(rest.position, rest.quaternion, V(1, 1, 1)); stand.add(rest); }

  // ---------- State ----------
  let at = 1, base = 1, state = 'stand', turns = [], drag = null, time = 0, seen = 1, want = 0, fly = null, glow = -1, warm = 0, held = null, riffle = 0, here = true;
  const since = (s) => { const p = s * 2 + 1, w = info.was, i = w.findLastIndex((q) => q <= p); if (i < 0 || !info.books[i]) return s; const b = info.books[i]; return Math.floor((b.p + Math.min(b.n - 1, Math.floor((p - w[i]) / (w[i + 1] - w[i]) * b.n))) / 2); };      // the same place in the larger print
  try { const now = localStorage.getItem(CLOSED), old = localStorage.getItem(BEFORE); at = clamp(Math.round(now !== null ? Number(now) : old !== null ? since(Number(old)) : 1) || 1, 0, last); } catch { /* storage blocked */ } base = at; thickL = THICK * clamp((at + 0.5) / (last + 1), 0.03, 0.97);
  const keep = () => { try { localStorage.setItem(CLOSED, at); } catch { /* storage blocked */ } }, leftOf = (s) => s * 2, rightOf = (s) => s * 2 + 1;
  const show = (mesh, p, quick) => { const s = quick && !prints.ready(p) ? null : prints.get(p, p === 2 || p === 3 ? glow : -1), t = s && s.ready ? s.t : filler(); if (mesh.material.map !== t) { const first = !mesh.material.map; mesh.material.map = t; if (first) mesh.material.needsUpdate = true; } };
  const near = () => prints.soon([rightOf(at + 1), leftOf(at + 1), leftOf(at - 1), rightOf(at - 1), rightOf(at + 2), leftOf(at + 2)].filter((p) => p >= 0 && p <= last * 2 + 1));
  function turn(dir, to = at + dir, secs = 0.62) { // one leaf goes over, landing on spread `to`
    to = clamp(to, 0, last); if (to === at || turns.length >= leaves.length || (turns.length && turns[0].dir !== dir)) return null; const leaf = leaves.find((l) => !turns.some((t) => t.leaf === l)), t = { leaf, dir, from: at, to, t: 0, secs, quick: secs < 0.4 }; turns.push(t); rustle(secs < 0.4 ? 0.35 : 1); at = to; near(); if (turns.length === 1) keep(); changed(); return t;
  }
  function jump(to) { to = clamp(to, 0, last); if (to === at) return; const dir = Math.sign(to - at), gap = Math.abs(to - at), n = Math.min(4, gap), from = at; prints.get(leftOf(to)); prints.get(rightOf(to)); if (n === 1) return void turn(dir, to); for (let i = 1; i <= n; i++) { const t = turn(dir, i === n ? to : from + dir * Math.round(gap * i / n), 0.5); if (t) t.wait = (i - 1) * 0.11; } keep(); }
  const uvOf = (p) => ({ x: p.x, y: p.y, side: p.x < 0 ? -1 : 1, u: p.x < 0 ? 1 + p.x / W : p.x / W, v: 0.5 - p.y / H });
  const local = (v) => book.worldToLocal(v), tmp = V(0, 0, 0);
  const on = (q) => { if (q.y < -H / 2 - 0.004 && Math.abs(q.x - 0.012) < 0.025) return 'ribbon'; if (Math.abs(q.x) > W + 0.012 || Math.abs(q.y) > H / 2 + 0.012) return null; const p = q.side < 0 ? leftOf(at) : rightOf(at), b = turns.length ? -1 : bookOnContents(p, q.u, q.v); return b >= 0 ? b : 'page'; };
  function tap(q) { const w = on(q); if (w === 'ribbon') jump(1); else if (typeof w === 'number') jump(Math.floor(info.books[w].p / 2)); else if (w === 'page') turn(q.side); return !!w; }

  reshape(); layRibbon(0);
  const api = {
    book, stand, info, standHit, pageHit, tap, turn, jump, uvOf, on,
    get at() { return at; }, get last() { return last; }, get state() { return state; }, get open() { return open; }, get holder() { return held; }, get size() { return book.scale.x; }, get turning() { return turns.length; }, get dragging() { return drag; }, pagesNow: () => [leftOf(at), rightOf(at)], ready: (p) => prints.ready(p),
    name() { const i = bookAt(rightOf(at)); return i < 0 ? '' : info.books[i].name; },
    get here() { return here; }, get hits() { return state === 'held' ? [pageHit] : state === 'stand' && here ? [standHit] : []; },
    wake() { warm = 12; for (const g of [book, stand]) g.traverse((o) => { if (o.userData.cull === undefined) o.userData.cull = o.frustumCulled; o.frustumCulled = false; }); },
    place(hall, house) { // at the front of the Entrance Hall, below the painting. Its leather is lit by whichever hall it is carried through.
      seen = 0.2 + 0.8 * house; here = stand.visible = hall.id === 'entrance'; lit.forEach((m) => { m.envMap = hall.room; m.needsUpdate = true; }); if (state !== 'held') api.settle(); api.wake(); if (!here) return; const x = 0, z = -12.4; stand.position.set(x, 0, z); stand.updateMatrixWorld(true); hall.block((a, b) => Math.hypot(a - x, b - z) < 0.48); api.spot = { x, z: z + 0.68, yaw: 0 }; if (state !== 'held') api.settle(); api.wake(); },
    settle() { state = 'stand'; fly = null; open = want = 0; held = null; riffle = 0; drag = null; turns = []; base = at; leaves.forEach((l) => { l.f.visible = l.k.visible = false; }); stand.parent.add(book); rest.matrixWorld.decompose(book.position, book.quaternion, tmp); shape = null; book.scale.setScalar(REST); book.visible = here; },
    take(who, rig) { if (state === 'held') return; rig.attach(book); state = 'held'; held = who; book.visible = true; want = 1; fly = { t: 0, p: book.position.clone(), q: book.quaternion.clone(), s: book.scale.x }; prints.get(leftOf(at)); prints.get(rightOf(at)); near(); changed(); },
    back(scene) { if (state !== 'held') return; scene.attach(book); state = 'home'; held = null; drag = null; want = 0; fly = { t: 0, p: book.position.clone(), q: book.quaternion.clone(), s: book.scale.x }; keep(); changed(); },
    // Where the book should be, in the space of the visitor's feet; it eases there from the stand, then stays with the hand
    follow(p, q, dt) { if (state !== 'held') return; const size = held === 'screen' ? 1 : HELD; if (fly) { fly.t = Math.min(1, fly.t + dt / 0.7); const k = ease(fly.t); book.position.copy(fly.p).lerp(p, k); book.position.y += Math.sin(k * PI) * 0.08; book.quaternion.copy(fly.q).slerp(q, k); book.scale.setScalar(fly.s + (size - fly.s) * k); if (fly.t === 1) fly = null; } else { const k = 1 - Math.exp(-dt * 22); book.position.lerp(p, k); book.quaternion.slerp(q, k); } },
    touch: (world) => { const p = local(tmp.copy(world)); return { ...uvOf(p), z: (p.z - rise(p.x < 0 ? -1 : 1, Math.min(W, Math.abs(p.x)))) * book.scale.x }; },
    // A hand takes hold of a leaf and carries it over; let go past the middle and it falls to the other side
    grab(q) { if (drag || on(q) !== 'page' || Math.abs(q.x) < 0.02) return false; const t = turn(q.side); if (!t) return false; t.held = t.drawn = true; drag = { t, x: q.x, x0: q.x, side: q.side, long: 0 }; return true; },
    move(q) { if (drag) { drag.x = q.x; } },
    drop() { if (!drag) return false; const d = drag; drag = null; d.t.held = false; const quick = d.long < 0.3 && Math.abs(d.x - d.x0) < 0.03; if (!quick && d.t.t < 0.42) d.t.undo = true; return !d.t.undo; },
    riffle(dir) { riffle = dir; }, height: (side) => rise(side, 0.085),
    // The edge of the leaf being carried, level with the hand
    edge(y, out) { const p = drag.t.leaf.geo.attributes.position, r = clamp((y / H + 0.5) * (NY - 1), 0.1, NY - 1.1), j = Math.floor(r), a = j * (NX + 1) + NX, b = a + NX + 1; return book.localToWorld(out.fromBufferAttribute(p, a).lerp(tmp.fromBufferAttribute(p, b), r - j)); },
    glow(b) { glow = b; },
    under(i, a, b, r) { if (!a) { over.uOver.value = i; return; } if (!i) toBook.copy(book.matrix).invert(); const f = over.uFrom.value[i]; tmp.copy(a).applyMatrix4(toBook); f.set(tmp.x, tmp.y, tmp.z, r / book.scale.x); over.uTo.value[i].copy(b).applyMatrix4(toBook); },
    update(dt, house) {
      time += dt; const level = (0.2 + 0.8 * house) / seen, page = 0.36 + 0.6 * house; lit.forEach((m) => { m.envMapIntensity = level; }); lamp.intensity = 2.2 * (0.12 + 0.88 * house); dimmed.forEach((m) => m.color.setScalar(page));
      open += clamp(want - open, -dt / 0.75, dt / 0.75); const soft = ease(clamp(open, 0, 1));
      if (state === 'home') { fly.t = Math.min(1, fly.t + dt / 1.05); const k = ease(fly.t); if (here) rest.matrixWorld.decompose(tmp, rq, rs); else { tmp.copy(fly.p); tmp.y += 0.1; rq.copy(fly.q); } book.scale.setScalar(here ? fly.s + (REST - fly.s) * k : Math.max(0.001, fly.s * (1 - ease(clamp((k - 0.55) / 0.45, 0, 1))))); book.position.copy(fly.p).lerp(tmp, k); book.position.y += Math.sin(k * PI) * 0.18; book.quaternion.copy(fly.q).slerp(rq, k); if (fly.t === 1 && open === 0) api.settle(); }
      if (drag) drag.long += dt; if (riffle && state === 'held') { api.wait = (api.wait || 0) - dt; if (api.wait <= 0) { api.runs = (api.runs || 0) + 1; const n = api.runs < 8 ? 1 : api.runs < 20 ? 3 : 12; turn(riffle, at + riffle * n, 0.3); api.wait = 0.085; } } else { if (api.runs) keep(); api.runs = 0; api.wait = 0; }
      // Leaves
      for (const t of turns) {
        if (t.wait > 0) { t.wait -= dt; } else if (t.held) { const x = turnFor(clamp(drag.x * clamp(W / Math.abs(drag.x0), 1, 1.6), -W, W)), goal = clamp(t.dir > 0 ? x : 1 - x, 0.05, 0.96); if (drag.long > 0.12 || Math.abs(drag.x - drag.x0) > 0.01) t.t += (goal - t.t) * Math.min(1, dt * 16); }
        else t.t = clamp(t.t + (t.undo ? -dt / 0.4 : dt / t.secs), 0, 1);
      }
      while (turns.length && ((turns[0].t >= 1 && !turns[0].held) || (turns[0].undo && turns[0].t <= 0))) { const t = turns.shift(); if (t.undo) { at = t.from; near(); } else base = t.to; t.leaf.f.visible = t.leaf.k.visible = false; if (!turns.length) { base = at; keep(); changed(); } }
      const target = THICK * clamp((at + 0.5) / (last + 1), 0.03, 0.97); thickL += (target - thickL) * Math.min(1, dt * 7); if (Math.abs(target - thickL) < 0.00002) thickL = target;
      tail += clamp((state === 'held' ? 1 : 0) - tail, -dt * 2.5, dt * 2.5); const real = open; open = soft; if (shape !== thickL + ':' + open) reshape(); layRibbon(time);
      if (real > 0.002) {
        const fwd = !turns.length || turns[0].dir > 0, end = turns.length ? turns[turns.length - 1].to : at, quick = turns.length > 1 || riffle !== 0; const idle = turns.find((t) => t.wait > 0), beneath = idle ? idle.from : end; show(L.top, leftOf(fwd ? base : beneath), quick); show(R.top, rightOf(fwd ? beneath : base), quick);
        turns.forEach((t, i) => { t.leaf.f.visible = t.leaf.k.visible = !(t.wait > 0); if (t.wait > 0) return; const lo = Math.min(t.from, t.to), hi = Math.max(t.from, t.to); show(t.leaf.f, rightOf(lo), quick); show(t.leaf.k, leftOf(hi), quick); const s = t.held || t.drawn ? t.t : ease(t.t); bend(t.leaf, t.dir > 0 ? s : 1 - s, t.held ? 0.12 : 0.2, t.dir > 0 ? turns.length - i : i, t.dir > 0 ? i : turns.length - i); });
        if (!turns.length) prints.work();
      }
      open = real; if (warm && !--warm) for (const g of [book, stand]) g.traverse((o) => { o.frustumCulled = o.userData.cull; });
    }
  };
  const rq = new THREE.Quaternion(), rs = V(0, 0, 0); return api;
}
