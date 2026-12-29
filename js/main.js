// Moving through the gallery: Quest controllers, hands, mouse, touch and keyboard, and the doors between halls.
import * as THREE from 'three';
import { openHall, fetchHall, shared } from './hall.js';
import { board, sign } from './cards.js';
import { music } from './music.js';
import { makeGramophone } from './gramophone.js';
import { makeBible, wakeSound, LEAF, HELD } from './bible.js';
import { makeLabels, READ } from './labels.js';
import { hands, makeHand, gripWrist, graspBook, POSES, DISC } from './hands.js';
import { makePalm } from './palm.js';
import { makeCat } from './cat.js';
import { makeFountain, AT as POOL } from './fountain.js';
import { makeGuestbook } from './guestbook.js';

const $ = (id) => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const EYE = 1.65, WALK = 1.9, SNAP = Math.PI / 6, TURN = 1.9;      // metres and radians a second

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFramebufferScaleFactor(1.2);      // sharper than the headset's default, for the paintings
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0705);
const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 90);
const rig = new THREE.Group();                   // the visitor: feet on the floor, camera inside
rig.add(camera); scene.add(rig);
const soft = new THREE.HemisphereLight(0xfff0d8, 0x4a3520, 1); scene.add(soft);      // only for the hands, the controllers and the record player: the halls carry their own light
let yaw = 0, pitch = 0, world = null, gram = null, bible = null, labels = null, cat = null, fountain = null, guest = null, over = null;      // gram: the record player; over: the record under the mouse
const HOME = { x: 0, z: 3.3 }, walkable = (x, z) => !!world && world.walkable(x, z), inside = (x, z) => !world || world.inside(x, z);
rig.position.set(HOME.x, 0, HOME.z);
camera.position.y = EYE;

const wide = () => (camera.aspect < 0.8 ? 78 : 62);
function resize() { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.fov = wide(); camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); }
addEventListener('resize', resize); resize();

// ---------- Where the visitor's head is, and moving it ----------
const head = V(0, 0, 0), dir = V(0, 0, 0);
const readHead = () => { rig.updateMatrixWorld(); camera.getWorldPosition(head); return head; };
function placeHead(x, z) { readHead(); rig.position.x += x - head.x; rig.position.z += z - head.z; }
function headYaw() { camera.getWorldDirection(dir); return Math.atan2(-dir.x, -dir.z); }
function turnBy(a) {
  readHead(); const x = head.x, z = head.z;
  yaw += a; rig.rotation.y = yaw; placeHead(x, z);
}
// Walking into the fountain carries one round it, by whichever side is nearer, and on
const RIM = 2.55; let around = 0;
function roundPool(x, z, dx, dz) {
  if (!fountain || !fountain.here) return false; const X = x - POOL.x, Z = z - POOL.z, far = Math.hypot(X, Z), len = Math.hypot(dx, dz); if (far > RIM + 0.5) around = 0;
  if (len < 1e-6 || dx * X + dz * Z >= 0 || Math.hypot(X + dx, Z + dz) >= RIM) return false;
  const along = (X * dz - Z * dx) / far; if (!around || Math.abs(along) > len * 0.25) around = along < 0 ? -1 : 1;
  const a = Math.atan2(Z, X) + around * Math.max(Math.abs(along), len * 0.65) / RIM, r = far < RIM ? Math.min(RIM, far + len) : Math.max(RIM, far - len), nx = POOL.x + Math.cos(a) * r, nz = POOL.z + Math.sin(a) * r;
  if (r < RIM || walkable(nx, nz)) placeHead(nx, nz); return true;      // whatever happens, never through it
}
// The same at the welcome desk. Whoever walks straight up to the book comes to rest there; going on pushing, or coming from anywhere else, carries one round
const atDesk = { round: 0, pushed: 0, last: 0 };
function roundDesk(x, z, dx, dz) {
  if (!guest || !guest.here) return false; const e = guest.desk.edge(x, z), len = Math.hypot(dx, dz), now = performance.now(); if (e.d > 0.4) atDesk.round = 0;
  if (len < 1e-6 || dx * e.x + dz * e.z >= 0 || guest.desk.edge(x + dx, z + dz).d >= 0) return false;
  if (now - atDesk.last > 250) atDesk.pushed = now; atDesk.last = now; const tx = -e.z, tz = e.x, along = dx * tx + dz * tz, straight = Math.abs(along) < len * 0.6 && e.b > 0.3 && Math.abs(e.a) < 0.75;
  if (straight && !atDesk.round && now - atDesk.pushed < 1100) { if (e.d > 0.002) placeHead(x - e.x * Math.min(len, e.d), z - e.z * Math.min(len, e.d)); return true; }
  if (!atDesk.round || Math.abs(along) > len * 0.6) atDesk.round = along < 0 ? -1 : 1;
  for (let i = 0; i < 2; i++) { const m = Math.max(Math.abs(along), len * 0.65) * atDesk.round, X = x + tx * m, Z = z + tz * m, f = guest.desk.edge(X, Z), out = e.d < 0 ? Math.min(-f.d, len * 0.7 + e.d - f.d) : Math.max(-f.d, -len), nx = X + f.x * out, nz = Z + f.z * out; if (e.d < -0.1 || walkable(nx, nz)) { placeHead(nx, nz); return true; } atDesk.round = -atDesk.round; }
  return true;
}
// One may lean over the edge to look into the water; whoever really steps further is held there, and the hall moves along with them
const LEAN = 2.15;
function keepOut() { if (guest && guest.here) { readHead(); const e = guest.desk.edge(head.x, head.z), k = -0.45 - e.d; if (k > 0) placeHead(head.x + e.x * k, head.z + e.z * k); } if (!fountain || !fountain.here) return; readHead(); const X = head.x - POOL.x, Z = head.z - POOL.z, far = Math.hypot(X, Z); if (far >= LEAN) return; const k = far > 0.01 ? LEAN / far : 0; placeHead(POOL.x + X * k, POOL.z + (k ? Z * k : LEAN)); }
function step(dx, dz) {
  // Walk, sliding along walls and easels instead of stopping dead.
  readHead(); const x = head.x, z = head.z;
  if (roundPool(x, z, dx, dz) || roundDesk(x, z, dx, dz)) return;
  if (!walkable(x, z)) {
    // Leaned or stepped through something in the real room: allow any move that leads back out.
    if (walkable(x + dx * 12, z + dz * 12) || inside(x + dx, z + dz)) placeHead(x + dx, z + dz);
    return;
  }
  if (walkable(x + dx, z + dz)) placeHead(x + dx, z + dz);
  else {
    const len = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
    for (const t of [0.35, -0.35, 0.8, -0.8, 1.25, -1.25]) {
      const s = len * Math.cos(t), nx = x + Math.sin(a + t) * s, nz = z + Math.cos(a + t) * s;
      if (walkable(nx, nz)) { placeHead(nx, nz); return; }
    }
  }
}

// ---------- A veil over the eyes: blink when jumping, soft edges while gliding ----------
const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: { uFade: { value: 1 }, uEdge: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: 'varying vec2 p; uniform float uFade, uEdge; void main(){ gl_FragColor = vec4(0.02, 0.014, 0.01, max(uFade, uEdge * smoothstep(0.55, 1.05, length(p)))); }'
}));
veil.frustumCulled = false; veil.renderOrder = 999; veil.visible = false; scene.add(veil);
let blink = null;                                // { t, act } : close, act, open
function jump(x, z, face, look, bench) {
  if (blink) return;
  const act = () => { standUp(); if (face !== undefined) turnBy(renderer.xr.isPresenting ? face - headYaw() : face - yaw); if (!renderer.xr.isPresenting && face !== undefined) pitch = 0; placeHead(x, z); if (bench) sitDown(x, z); };
  blink = { t: 0, act };
}

// ---------- Standing height in the headset ----------
// Sitting down, or a headset whose floor is set wrong, would leave the visitor's eyes near the ground: lift them to standing height.
const STAND = 1.7; let measured = 0, lift = 0, away = 0, taller = 0;
try { taller = Math.max(-0.6, Math.min(0.6, Number(localStorage.getItem('gallery-taller')) || 0)); } catch { /* storage blocked */ }
function setHeight() { measured = camera.position.y; away = 0; if (seat) { rig.position.y = SIT + taller - measured; return; } lift = measured < STAND || measured > 2.15 ? STAND - measured : 0; rig.position.y = lift + taller; }
function changeHeight(d) { taller = Math.round(Math.max(-0.6, Math.min(0.6, taller + d)) * 10) / 10; rig.position.y = seat ? SIT + taller - measured : lift + taller; try { localStorage.setItem('gallery-taller', taller); } catch { /* storage blocked */ } }
function watchHeight(dt) { // stood up or sat down since: measure again, behind a blink. A quick crouch is left alone.
  if (seat) { // sitting down for real as well changes nothing; getting up, or stepping away, stands you up here too
    const d = camera.position.y - measured; readHead(); const left = Math.hypot(head.x - seat.x, head.z - seat.z) > 0.75; away = left || Math.abs(d) > 0.28 ? away + dt : 0;
    if (away > 0.8 && !blink) blink = { t: 0, act: () => { if (left || d > 0) standUp(); setHeight(); } }; return;
  }
  const d = camera.position.y - measured, rose = d > 0.12 && lift > 0.05, sank = d < -0.3;
  away = rose || sank ? away + dt : 0; if (away > (rose ? 1.2 : 3) && !blink) blink = { t: 0, act: setHeight };
}

// ---------- Sitting on a bench ----------
let seat = null; const SIT = 1.3;                 // where one sits, and how high one's eyes are then
function sitDown(x, z) { seat = { x, z }; if (renderer.xr.isPresenting) setHeight(); }
function standUp() { if (!seat) return; seat = null; if (renderer.xr.isPresenting) setHeight(); }
function sitAt(h, go) { // facing the nearest painting that lies most in the direction one is already looking
  const b = h.bench, x = b.x, z = b.z + Math.max(-0.75, Math.min(0.75, h.point.z - b.z)), a = renderer.xr.isPresenting ? headYaw() : yaw; let list = world.info.arts.map((q) => ({ far: Math.hypot(q.p[0] - x, q.p[2] - z), yaw: Math.atan2(x - q.p[0], z - q.p[2]), up: q.p[1] - SIT })); const least = Math.min(...list.map((q) => q.far)); list = list.filter((q) => q.far < least * 1.35).sort((p, q) => Math.cos(q.yaw - a) - Math.cos(p.yaw - a));
  go(x, z, list[0].yaw, Math.atan2(list[0].up, list[0].far) * 0.75, true);
}

let lightsOn = true;
function toggleLights() {
  lightsOn = !lightsOn;
  $('lights').textContent = lightsOn ? 'Lights down' : 'Lights up';
  $('lights').setAttribute('aria-pressed', String(!lightsOn));
}

// ---------- Pointing: a painting, a light switch, or a place on the floor ----------
const ray = new THREE.Raycaster();
function clearPath(x0, z0, x1, z1) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25);
  for (let i = 1; i < n; i++) if (!inside(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return false;
  return true;
}
// How far along a look or a beam the fountain is: its pool, its bowl and the figure, each as wide and as high as here
function toPool(o, d) {
  let best = Infinity; if (!fountain || !fountain.here) return best; const X = o.x - POOL.x, Z = o.z - POOL.z, a = d.x * d.x + d.z * d.z, b = X * d.x + Z * d.z;
  for (const [r, h] of [[2.2, 0.53], [1.03, 1.53], [0.42, 3.6]]) {
    const q = b * b - a * (X * X + Z * Z - r * r), t = q > 0 && a > 1e-9 ? (-b - Math.sqrt(q)) / a : -1, y = o.y + d.y * t; if (t > 0 && y > 0 && y < h) best = Math.min(best, t);
    const s = d.y < 0 ? (h - o.y) / d.y : -1; if (s > 0 && Math.hypot(X + d.x * s, Z + d.z * s) < r) best = Math.min(best, s);
  }
  return best;
}
function aim(o, d) {
  ray.set(o, d); ray.far = 45;
  if (bible.state === 'held') { const p = ray.intersectObject(bible.pageHit, false)[0]; if (p && bible.open > 0.9) { const q = bible.uvOf(bible.book.worldToLocal(p.point.clone())); if (bible.on(q)) return { kind: 'page', point: p.point, q }; } }
  const all = ray.intersectObjects([...world.arts, ...world.doors, ...world.seats, ...labels.hits, ...gram.hits, ...(cat && cat.here ? [cat.hit] : []), ...(guest ? guest.hits : []), ...(bible.state === 'stand' ? bible.hits : [])], false); let hit = all[0]; if (hit && hit.object.userData.console) hit = all.find((h) => h.object.userData.record) || hit;
  const t = d.y < -0.02 ? -o.y / d.y : Infinity;
  const pool = toPool(o, d); if (pool < t && (!hit || pool < hit.distance)) return { kind: 'blocked', solid: true, point: V(o.x + d.x * pool, o.y + d.y * pool, o.z + d.z * pool) };
  if (hit && hit.object.userData.seat) return { kind: 'seat', point: hit.point, bench: hit.object.userData.seat };
  if (hit && hit.object.userData.guest) return { kind: 'guest', point: hit.point, what: guest.what(hit) };
  if (hit && hit.object.userData.cat) return { kind: 'cat', point: hit.point };
  if (hit && hit.object.userData.label) return { kind: 'label', point: hit.point, label: hit.object.userData.label };
  if (hit && hit.object.userData.bible) return { kind: 'bible', point: hit.point };
  if (hit && hit.object.userData.record) return { kind: 'record', point: hit.point, record: hit.object.userData.record };
  if (hit && hit.object.userData.console) return { kind: 'console', point: hit.point };
  if (hit && hit.distance < t) return hit.object.userData.view ? { kind: 'art', point: hit.point, art: hit.object.userData } : { kind: 'door', point: hit.point, door: hit.object.userData.door };
  if (t < 16) {
    const x = o.x + d.x * t, z = o.z + d.z * t;
    if (clearPath(o.x, o.z, x, z)) return { kind: walkable(x, z) ? 'floor' : 'blocked', point: V(x, 0.02, z) };
  }
  return null;
}
function choose(h, glide) {
  if (!h) return;
  if (h.kind === 'door') enter(h.door.to, world.id);
  else if (h.kind === 'record') gram.tap(h.record);
  else if (h.kind === 'bible') { if (glide) takeOnScreen(); else { const s = bible.spot, p = world.nearest(s.x, s.z); jump(p.x, p.z, s.yaw, -0.4); } }
  else if (h.kind === 'console') { const s = gram.spot, p = world.nearest(glide ? s.back + Math.max(0, 1.2 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect) - 1.5) : s.x, s.z);      // further back on a narrow screen, to see all of it
    (glide || jump)(p.x, p.z, s.yaw, -0.24); }
  else if (h.kind === 'guest') { if (guest.press(h.what)) return; if (glide) openGuestBook(); else { const s = guest.spot, p = world.nearest(s.x, s.z); readHead(); if (Math.hypot(head.x - p.x, head.z - p.z) > 0.5) jump(p.x, p.z, s.yaw); } }
  else if (h.kind === 'cat') cat.call(cat.near());
  else if (h.kind === 'seat') sitAt(h, glide || jump);
  else if (h.kind === 'label') { const l = h.label, d = camera.aspect < 0.95 && glide ? READ + 0.1 : READ, p = world.nearest(l.x + l.dx * d, l.z + l.dz * d); (glide || jump)(p.x, p.z, l.yaw, -0.8); }
  else if (h.kind === 'art') {
    // Stand back at the painting's best distance, or as near to it as there is floor.
    const v = h.art.view, p = world.nearest(v.x, v.z); if (p) (glide || jump)(p.x, p.z, v.yaw);
  } else if (h.kind === 'floor') (glide || jump)(h.point.x, h.point.z);
}
const marker = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 40), new THREE.MeshBasicMaterial({ color: 0xf0cf86, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false }));
marker.renderOrder = 5; marker.visible = false; scene.add(marker);
function showMarker(h) {
  marker.visible = !!h && h.kind !== 'record' && h.kind !== 'page' && h.kind !== 'palm' && !h.solid;
  if (marker.visible && h.kind === 'guest' && h.point.distanceTo(readHead()) < 1.5) marker.visible = false;      // it would cover the page
  if (!marker.visible) return;
  marker.position.copy(h.point); marker.material.color.set(h.kind === 'blocked' ? 0xa3382a : 0xf0cf86);
  if (h.kind === 'floor' || h.kind === 'blocked') { marker.rotation.set(-Math.PI / 2, 0, 0); marker.scale.setScalar(1); }
  else { readHead(); marker.lookAt(head); marker.scale.setScalar(0.22); }
}

// ---------- Quest controllers and hands ----------
// The headset lists whatever it sees at the moment: controllers, bare hands, or for an instant both. Each lands in a slot. A `wand` is one side
// of the visitor and lasts the whole visit: it uses whichever slot is awake, so what it holds stays held when a controller is put down.
const slots = [0, 1, 2, 3].map((i) => {
  const s = { c: renderer.xr.getController(i), grip: renderer.xr.getControllerGrip(i), hand: renderer.xr.getHand(i), src: null, side: '' }; rig.add(s.c, s.grip, s.hand);
  const with_ = (f) => () => { const w = s.src && wands.find((q) => q.side === s.side); if (w) { if (w.slot !== s || w.was !== s.src) change(w, s); f(w); } };
  s.c.addEventListener('connected', (e) => { s.src = e.data; s.side = e.data.handedness === 'left' ? 'left' : 'right'; });
  s.c.addEventListener('disconnected', () => { s.src = null; });
  s.c.addEventListener('selectstart', with_((w) => { active = w; music.nudge(); const h = aimFrom(w); w.touch = null; if (h && h.kind === 'palm') return palm.tap(h, w); if (useGuest(w, 'trigger', h) || useBible(w, 'trigger', h) || gram.press(w, 'trigger', h && h.record)) return; if (w.bare) w.pinch = { h, from: knuckle(w, V(0, 0, 0)), ring: pinched(w, V(0, 0, 0)), pull: false, t: 0 }; else choose(h); }));
  s.c.addEventListener('selectend', with_((w) => { const p = w.pinch; w.pinch = null; letPage(w); if (!gram.release(w, 'trigger') && p && !p.pull) choose(p.h); }));
  s.c.addEventListener('squeezestart', with_((w) => { active = w; music.nudge(); const h = aimFrom(w); if (!useGuest(w, 'grip', h) && !useBible(w, 'grip', h)) gram.press(w, 'grip', h && h.record); }));
  s.c.addEventListener('squeezeend', with_((w) => { if (writing(w)) { if (performance.now() - w.squeezed < 350) guest.back(); return; } letPage(w); gram.release(w, 'grip'); }));
  return s;
});
const wands = ['left', 'right'].map((side, i) => {
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, -0.04), V(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xf0cf86, transparent: true, opacity: 0.55 })); line.visible = false; slots[i].c.add(line);
  const puck = new THREE.Group(), gold = (o) => new THREE.MeshBasicMaterial({ color: 0xf0cf86, transparent: true, opacity: o, side: THREE.DoubleSide, depthTest: false }), knob = new THREE.Mesh(new THREE.SphereGeometry(0.011, 16, 12), gold(0.95)); puck.add(new THREE.Mesh(new THREE.RingGeometry(0.052, 0.058, 40).rotateX(-Math.PI / 2), gold(0.7)), knob); puck.children.forEach((o) => { o.renderOrder = 7; }); puck.visible = false; rig.add(puck);
  return { side, slot: slots[i], line, puck, knob, was: null, dull: 0, gone: 9, blind: 9, pull: V(0, 0, 0), turned: false, pressed: false, tuned: false, pinch: null, touch: null, squeezed: 0, grasp: false, over: 0, off: 9, up: false,
    get c() { return this.slot.c; }, get grip() { return this.slot.grip; }, get hand() { return this.slot.hand; }, get src() { return this.slot.side === side ? this.slot.src : null; }, get bare() { return !!(this.src && this.src.hand); }, get joints() { const j = this.bare && this.slot.hand.joints; return j && j.wrist && j.wrist.visible ? j : null; } };
});
const awake = (s) => (s.src.hand ? !!(s.hand.joints.wrist && s.hand.joints.wrist.visible) : s.grip.visible);
const met = new Set();                            // which ways of moving about have been explained
function change(w, s) { // a controller was put down and the bare hand is seen, or the other way round
  const before = w.was; w.slot = s; w.was = s.src; w.dull = 0; s.c.add(w.line); letPage(w); gram.let(w); w.pinch = w.touch = null; w.grasp = false; w.over = 0; w.turned = w.pressed = w.tuned = true;
  const kind = s.src.hand ? 'hands' : 'wands'; if (before && xrStart === 0 && !met.has(kind)) showGuide(); active = w;
}
function settle(w, dt) {
  const mine = slots.filter((s) => s.src && s.side === w.side); if (!mine.length) { w.gone += dt; w.pinch = w.touch = null; if (w.was) { w.was = null; letPage(w); gram.let(w); } if (w.gone > 2 && bible.holder === w) bible.back(scene); if (w.gone > 2 && writing(w)) guest.back(); return; }
  w.gone = 0; const now = w.src ? w.slot : null; if (now && awake(now)) w.dull = 0; else w.dull += dt; const s = now && (awake(now) || w.dull < 0.12) ? now : mine.find(awake) || now || mine[0]; if (s !== w.slot || w.was !== s.src) change(w, s);
}
let active = wands[1];
const o3 = V(0, 0, 0), d3 = V(0, 0, 0);
function aimFrom(w) { if (!w.src || !w.c.visible) return null; w.c.updateWorldMatrix(true, false); o3.setFromMatrixPosition(w.c.matrixWorld); d3.set(0, 0, -1).transformDirection(w.c.matrixWorld); ray.set(o3, d3); return (palm.side !== w.side && palm.ray(ray)) || aim(o3, d3); }

// Muting lifts the needle. With no record on, asking for music puts the last one back.
function toggleMusic() { if (music.on && gram && !gram.busy) gram.again(); else { music.toggle(); if (music.on && gram && !gram.busy) gram.again(); } }
function musicLabel() { $('music').textContent = music.on && (!gram || gram.busy) ? 'Mute music' : 'Play music'; }
const hot = [];                                   // records the hands or the mouse are about to take

// ---------- The Bible in the visitor's hands ----------
// It is taken with a squeeze and stays in the hand; another squeeze sends it back to its stand. The other hand turns the pages.
const reading = { by: null, how: '', dir: 0, long: 0 };      // the hand (or 'screen') that is on a page: carrying a leaf over, or held down to leaf quickly
const tip = V(0, 0, 0), pageAt = (w) => { fingertip(w); return bible.touch(tip); };
function fingertip(w) { const j = w.joints && w.joints['index-finger-tip']; if (j && j.visible) j.getWorldPosition(tip); else if (w.grip.visible) { w.grip.updateWorldMatrix(true, false); pinchPoint(w, tip).applyMatrix4(w.grip.matrixWorld); } else { w.c.updateWorldMatrix(true, false); tip.set(0, 0, -0.06).applyMatrix4(w.c.matrixWorld); } return tip; }
const pinchPoint = (w, out) => (models[w.side] ? out.copy(models[w.side].pinchAt) : out.set(0, -0.04, -0.05));      // between finger and thumb
const nearStand = (w) => bible.here && bible.state === 'stand' && fingertip(w).distanceTo(bible.book.getWorldPosition(V(0, 0, 0)).lerp(bible.standHit.getWorldPosition(V(0, 0, 0)), 0.7)) < 0.24;
function useBible(w, how, h) {
  if (bible.holder === w) { if (how === 'grip') bible.back(scene); else if (!w.bare) bible.turn(1); return true; }      // a bare hand lets go by turning its palm over
  if (bible.state === 'held' && how !== 'grasp') {
    const q = pageAt(w), close = Math.abs(q.z) < 0.13 && bible.on(q);
    if (close) { if (close === 'page' && bible.grab(q)) { reading.by = w; reading.how = 'carry'; } else bible.tap(q); buzz(w, 0.35, 25); return true; }
    if (h && h.kind === 'page') { const at = bible.on(h.q); bible.tap(h.q); if (at === 'page') { reading.by = w; reading.how = 'hold'; reading.dir = h.q.side; reading.long = 0; } buzz(w, 0.25, 20); return true; }
  }
  if (!gram.holding(w) && (nearStand(w) || (h && h.kind === 'bible' && Math.hypot(h.point.x - readHead().x, h.point.z - head.z) < 2.2))) { bible.take(w, rig); w.up = false; buzz(w, 0.6, 50); return true; }      // from further off, choosing it walks up to it
  return false;
}
// ---------- The guest book ----------
// The pen is taken with a squeeze, the trigger or a pinch, and stays in the hand. A short squeeze, an open hand or walking away puts it back; whatever was written is kept.
const writing = (w) => !!guest && guest.holding(w);
function useGuest(w, how, h) {
  if (!guest || !guest.here) return false; const there = h && h.kind === 'guest', far = there ? h.point.distanceTo(readHead()) : 9;
  if (writing(w)) { if (how === 'grip') w.squeezed = performance.now(); else if (there && guest.press(h.what)) buzz(w, 0.4, 30); return true; }
  if (bible.holder === w || gram.holding(w)) return false;
  if (!guest.holder && (guest.near(fingertip(w)) || (how !== 'grasp' && far < 1.7 && (h.what === 'pen' || h.what === 'book')))) { if (guest.take(w)) { w.squeezed = 0; w.touch = null; buzz(w, 0.5, 40); return true; } }
  if (there && far < 3 && how !== 'grasp' && guest.press(h.what)) { buzz(w, 0.4, 30); return true; }
  return false;
}
let scratch = 0; function feelInk(w, got) { const t = performance.now(); if (got === 'touch') { buzz(w, 0.4, 20); scratch = t; } else if (got === 'write' && t - scratch > 70) { buzz(w, 0.09, 60); scratch = t; } }      // the paper, felt in the controller
function letPage(w) { if (reading.by !== w) return false; const over = reading.how === 'carry' && bible.drop(); bible.riffle(0); reading.by = null; return over; }
function buzz(w, a, ms) { try { const g = w.src && w.src.gamepad, h = g && (g.hapticActuators || [])[0]; if (h) h.pulse(a, ms); } catch { /* no rumble */ } }
const bp = V(0, 0, 0), bq = new THREE.Quaternion(), bx = V(0, 0, 0), by = V(0, 0, 0), bz = V(0, 0, 0), basis = new THREE.Matrix4();
// The open pages turn most of the way towards the eyes, about the hand that holds them; turned well away, the book is left as it is held
const toEye = new THREE.Quaternion(), some = new THREE.Quaternion();
function faceEyes(hand, up, out, reach) {
  const e = bp.copy(camera.position).sub(hand).addScaledVector(up, -reach).normalize(), off = Math.acos(clamp(out.dot(e), -1, 1)), t = clamp((off - 1.1) / 0.9, 0, 1), k = 0.85 * (1 - t * t * (3 - 2 * t));
  some.identity().slerp(toEye.setFromUnitVectors(out, e), k); up.applyQuaternion(some); out.applyQuaternion(some);
}
function holdBible(dt) {
  if (reading.by && reading.how === 'hold') { reading.long += dt; if (reading.long > 0.55) bible.riffle(reading.dir); }
  const w = bible.holder; let beside = 0; if (bible.state !== 'held') return;
  if (w === 'screen') onScreen();
  else {
    beside = w.side === 'left' ? 0.045 : -0.045;      // the palm lies next to the spine, so the ribbon hangs free
    const j = w.joints && w.joints['middle-finger-phalanx-proximal'], wrist = j && w.joints.wrist; if (!w.src || (w.bare ? !j : !w.c.visible)) return void bible.follow(bp, bq, dt);      // out of sight for a moment: it waits where it is
    if (j && wrist) { // on the open palm, tipped a little towards the eyes
      by.set(0, 0, -1).applyQuaternion(wrist.quaternion); bz.set(0, -1, 0).applyQuaternion(wrist.quaternion); bx.copy(camera.position).sub(j.position).normalize(); bz.multiplyScalar(0.8).addScaledVector(bx, 0.6).normalize(); by.addScaledVector(bz, -by.dot(bz)).normalize(); faceEyes(j.position, by, bz, 0.02 + LEAF.h * (HELD - 1) / 2); bp.copy(j.position).addScaledVector(bz, 0.034).addScaledVector(by, 0.02 + LEAF.h * (HELD - 1) / 2);
    } else { // held up from below by its spine
      w.c.updateMatrix(); const f = bx.set(0, 0, -1).applyQuaternion(w.c.quaternion).clone(), u = by.set(0, 1, 0).applyQuaternion(w.c.quaternion).clone(); by.copy(u).multiplyScalar(0.64).addScaledVector(f, 0.77).normalize(); bz.copy(u).multiplyScalar(0.77).addScaledVector(f, -0.64).normalize(); faceEyes(w.c.position, by, bz, LEAF.h * HELD / 2 + 0.035); bp.copy(w.c.position).addScaledVector(f, 0.02).addScaledVector(by, LEAF.h * HELD / 2 + 0.035);
    }
    bx.crossVectors(by, bz); bp.addScaledVector(bx, beside); bq.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
  }
  bible.follow(bp, bq, dt);
}
// On a screen it is held up to read, or carried lower down while walking and looking about.
const sheet = { up: true, side: 1 };
function onScreen() {
  const t = Math.tan(camera.fov * Math.PI / 360), one = camera.aspect < 0.95, full = Math.max((LEAF.h / 2 + 0.014) / t, ((one ? LEAF.w / 2 : LEAF.w) + 0.007) / (t * camera.aspect)), d = sheet.up ? full : Math.max(full * 1.9, 0.5);
  bp.set(sheet.up && one ? -sheet.side * LEAF.w / 2 : 0, sheet.up ? (one ? 0.012 : 0.004) : -d * t * 0.72, -d - 0.046); bq.setFromEuler(new THREE.Euler(sheet.up ? 0 : -0.75, 0, 0)); camera.updateMatrix(); bp.applyMatrix4(camera.matrix); bq.premultiply(camera.quaternion);
}
function takeOnScreen() { sheet.up = true; sheet.side = -1; bible.take('screen', rig); }
function lowerBible() { if (bible && bible.holder === 'screen') sheet.up = false; }
// A phone shows one page at a time: on or back by one page, turning the leaf only when needed
const narrow = () => camera.aspect < 0.95;
function onePage(dir) { if (sheet.side !== dir) sheet.side = dir; else if (bible.turn(dir)) sheet.side = -dir; }
function pressPage(q) {
  const at = bible.on(q); if (at === 'page' && narrow()) { const middle = sheet.side * LEAF.w / 2; return onePage(q.x < middle ? -1 : 1); }
  if (typeof at === 'number') sheet.side = bible.info.books[at].p % 2 ? 1 : -1; else if (at === 'ribbon') sheet.side = -1; bible.tap(q);
}

function bibleLabel() { $('book').hidden = !bible || bible.state !== 'held' || renderer.xr.isPresenting; }

const { clamp } = THREE.MathUtils;

// ---------- Hands ----------
const spot = { position: V(0, 0, 0), quaternion: new THREE.Quaternion() }, pose = { f: [0, 0, 0, 0], thumb: [0, 0, 0], open: 0 }, mix = (a, b, k) => a + (b - a) * k, models = {}, cradle = { f: [...POSES.cradle.f], thumb: [...POSES.cradle.thumb], open: POSES.cradle.open }, tilt = new THREE.Quaternion(), held = { position: V(0, 0, 0), quaternion: new THREE.Quaternion() }, lie = new THREE.Matrix4(), back = new THREE.Matrix4(), wristAt = new THREE.Matrix4(), goal = V(0, 0, 0);
Promise.all(['left', 'right'].map((s) => makeHand(s, renderer).then((h) => { models[s] = h; rig.add(h.root); }))).catch((e) => console.error('hands', e));
const face = { now: 0, first: true }; // which way the body faces: it follows the head, but not every glance
const nibAt = V(0, 0, 0), shift = V(0, 0, 0);
function moveHands(dt) {
  rig.updateMatrixWorld();
  camera.getWorldDirection(bx); const look = Math.atan2(-bx.x, -bx.z) - yaw, off = Math.atan2(Math.sin(look - face.now), Math.cos(look - face.now)); if (face.first) { face.now = look; face.first = false; } else face.now += (Math.abs(off) > 0.5 ? off - Math.sign(off) * 0.5 : 0) * Math.min(1, dt * 8) + off * Math.min(1, dt * 0.8);
  for (const w of wands) {
    const m = models[w.side]; if (!m) continue; const holding = bible.holder === w, joints = w.joints, seen = !!w.src && (w.bare ? !!joints : w.grip.visible); w.blind = seen ? 0 : w.blind + dt; m.fade(seen || (w.blind < 0.35 && m.alpha > 0), dt);
    if (!seen) { if (m.root.visible) m.still(dt); continue; }
    m.root.position.set(0, 0, 0); if (joints) { m.follow(joints, dt); if (writing(w)) { feelInk(w, guest.withHand(w, joints, rig, dt, shift)); m.root.position.copy(shift); } m.arm(camera.position, face.now, dt); continue; }
    const g = w.src.gamepad || { buttons: [], axes: [] }, val = (i) => (g.buttons[i] ? g.buttons[i].value : 0), touched = (i) => !!(g.buttons[i] && g.buttons[i].touched), down = (i) => !!(g.buttons[i] && g.buttons[i].pressed);
    w.grip.updateMatrix(); gripWrist(w.side, spot); spot.position.applyMatrix4(w.grip.matrix); spot.quaternion.premultiply(w.grip.quaternion);
    if (writing(w) && m.penHold) { w.c.updateWorldMatrix(true, false); nibAt.set(0, -0.004, -0.035).applyMatrix4(w.c.matrixWorld); w.pull.set(0, 0, 0); feelInk(w, guest.withController(w, nibAt, spot, m, rig, dt)); m.pose(POSES.write, spot, dt); }
    else if (holding && bible.state === 'held') { // behind the book, with the thumb hooked over the edge of the pages, however thick they are
      const k = w.side === 'left' ? -1 : 1; graspBook(w.side, bible.height(k) * HELD, dt, cradle); tilt.setFromAxisAngle(bx.set(1, 0, 0), cradle.tilt);
      held.position.set(k * 0.045, -(LEAF.h / 2 + 0.0055) * HELD - cradle.below, cradle.behind).applyQuaternion(bible.book.quaternion).add(bible.book.position); held.quaternion.setFromRotationMatrix(basis.makeBasis(bx.set(-1, 0, 0), by.set(0, 0, -1), bz.set(0, -1, 0))).multiply(tilt).premultiply(bible.book.quaternion);
      const near = clamp((0.34 - held.position.distanceTo(spot.position)) / 0.2, 0, 1); w.reach = held.position.distanceTo(spot.position); spot.position.lerp(held.position, near); spot.quaternion.slerp(held.quaternion, near); m.pose(near > 0.3 ? cradle : POSES.rest, spot, dt);
    } else if (gram.holding(w)) { // a record lies on the fingers with the thumb on top, clear of its label
      const d = DISC[w.side]; gram.lying(lie).premultiply(back.copy(rig.matrixWorld).invert()); wristAt.makeBasis(bx.set(-1, 0, 0), by.set(0, -1, 0), bz.set(0, 0, 1)).multiply(back.makeRotationX(d.tilt)).setPosition(0, d.behind, 0.135 + d.below).premultiply(lie).decompose(held.position, held.quaternion, bx);
      const near = clamp((0.4 - held.position.distanceTo(spot.position)) / 0.2, 0, 1); spot.position.lerp(held.position, near); spot.quaternion.slerp(held.quaternion, near); w.pull.set(0, 0, 0); m.pose(near > 0.3 ? d : POSES.pinch, spot, dt);
    } else {
      // Holding a leaf, the hand is drawn the last little way so that finger and thumb really close on it
      const carrying = reading.by === w && reading.how === 'carry' && bible.dragging; goal.set(0, 0, 0);
      if (carrying) { bible.edge(bible.touch(fingertip(w)).y, goal); rig.worldToLocal(goal); pinchPoint(w, bp).applyMatrix4(w.grip.matrix); goal.sub(bp).clampLength(0, 0.14); }
      w.pull.lerp(goal, 1 - Math.exp(-dt * 16)); spot.position.add(w.pull);
      if (carrying) m.pose(POSES.pinch, spot, dt);
      else { // round the controller: each finger does what the real one does, as far as the buttons can tell
        const index = val(0) > 0.02 ? val(0) : touched(0) ? 0.1 : -0.15, grip = 0.22 + 0.78 * val(1), thumb = [3, 4, 5].some(down) ? 1 : [2, 3, 4, 5, 6].some(touched) ? 0.65 : grip > 0.6 ? -0.2 : 0; held.position.copy(w.grip.position).add(w.pull); held.quaternion.copy(w.grip.quaternion); m.hold(held, [thumb, index, grip, grip, grip], dt);
      }
    }
    m.arm(camera.position, face.now, dt);
  }
}

// The soft shadow of thumb and fingers on the open page
const REST = [['thumb-phalanx-proximal', 'thumb-phalanx-distal', 0.0105], ['thumb-phalanx-distal', 'thumb-tip', 0.0095]], ABOVE = [['thumb-phalanx-distal', 'thumb-tip', 0.0095], ['index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 0.0085], ['index-finger-phalanx-distal', 'index-finger-tip', 0.0075], ['middle-finger-phalanx-distal', 'middle-finger-tip', 0.0078], ['ring-finger-phalanx-distal', 'ring-finger-tip', 0.0075]];
function shadeBook() {
  let i = 0; if (bible.state === 'held' && bible.holder !== 'screen') { bible.book.updateMatrix(); for (const w of wands) { const m = models[w.side]; if (!m || m.alpha < 0.5) continue; for (const [a, b, r] of bible.holder === w ? REST : ABOVE) bible.under(i++, m.bones[a].position, m.bones[b].position, r); } } bible.under(i);
}


// ---------- Bare hands ----------
// Pinch: choose what the hand points at. Pinch and pull: the left hand walks, the right hand turns. Grab: records and the Bible. A finger swipes the pages.
const pinched = (w, out) => (w.joints ? out.copy(w.joints['thumb-tip'].position).lerp(w.joints['index-finger-tip'].position, 0.5) : out.copy(w.c.position));
const knuckle = (w, out) => out.copy(w.joints ? w.joints['index-finger-phalanx-proximal'].position : w.c.position);      // steady while finger and thumb close
function curl(j) { let k = 0; for (const f of ['middle', 'ring', 'pinky']) k += j[f + '-finger-tip'].position.distanceTo(j.wrist.position) / Math.max(0.01, j[f + '-finger-phalanx-proximal'].position.distanceTo(j.wrist.position)); return k / 3; }      // about 1.8 for a flat hand, 1 for a fist
const stick = { x: 0, y: 0 }, pt = V(0, 0, 0), palmDir = V(0, 0, 0), palmAt = V(0, 0, 0);
function feel(w, dt) {
  stick.x = stick.y = 0; const j = w.joints; w.puck.visible = false; if (!j) { w.pinch = w.touch = null; return stick; }
  const mine = bible.holder === w, bend = curl(j); palmDir.set(0, -1, 0).applyQuaternion(j.wrist.quaternion);
  if (mine) { if (palmDir.y > 0.15) w.up = true; w.over = w.up && palmDir.y < -0.35 ? w.over + dt : 0; if (w.over > 0.5) { w.over = 0; bible.back(scene); } return stick; }      // held up and then turned over: the Bible goes back. Taking it palm down does not count.
  if (writing(w)) { const apart = j['thumb-tip'].position.distanceTo(j['index-finger-tip'].position) > 0.07 && bend > 1.6; w.over = apart ? w.over + dt : 0; if (w.over > 0.5) { w.over = 0; guest.back(); } w.pinch = w.touch = null; return stick; }      // a hand opened wide lets go of the pen
  // Grabbing with the whole hand
  if (!w.grasp && bend < 1.2) { w.grasp = true; if (!w.pinch && !gram.holding(w) && reading.by !== w) { if (useGuest(w, 'grasp') || useBible(w, 'grasp')) w.touch = null; else if (gram.near(w)) gram.press(w, 'grasp'); } } else if (w.grasp && bend > 1.4) { w.grasp = false; gram.release(w, 'grasp'); }
  // A finger on the page: a tap chooses a book in the contents, a stroke turns the leaf
  if (bible.state === 'held' && !w.pinch && !gram.holding(w)) {
    const q = pageAt(w), there = bible.on(q);
    if (w.touch) { const t = w.touch; t.t += dt; if (t.leaf) { if (Math.abs(q.z) > 0.12 || reading.by !== w) { letPage(w); w.touch = null; w.off = 9; } } else if ((t.q.x - q.x) * t.q.side > 0.022 && q.z < 0.065 && !reading.by && t.what !== 'ribbon' && bible.grab(t.q)) { t.leaf = true; reading.by = w; reading.how = 'carry'; } else if (q.z > 0.034 || !there) { if (t.t < 0.7 && there && t.what !== 'page' && t.what === there) bible.tap(t.q); w.touch = null; } }
    else { // a touch counts only when a finger comes down on the open page from in front; a hand brushing past the book does nothing
      w.off = there && q.z > 0.02 && q.z < 0.2 && bible.open === 1 ? 0 : there && q.z > -0.035 ? w.off + dt : 9; bx.copy(j['index-finger-tip'].position).sub(j['index-finger-phalanx-distal'].position).normalize(); by.set(0, 0, 1).applyQuaternion(bible.book.quaternion);
      if (there && q.z < 0.013 && q.z > -0.035 && w.off < 0.8 && bx.dot(by) < 0.35) w.touch = { q, what: there, t: 0, leaf: false };
    }
  } else if (w.touch && !w.touch.leaf) w.touch = null;
  // Pinch and pull, like a small joystick in the air
  const p = w.pinch; if (p) {
    p.t += dt; if (p.t < 0.1) { knuckle(w, p.from); pinched(w, p.ring); } knuckle(w, pt).sub(p.from); const far = Math.hypot(pt.x, pt.z); if (far > 0.035) p.pull = true;
    if (p.pull) { bx.set(0, 0, -1).applyQuaternion(camera.quaternion); const a = Math.atan2(-bx.x, -bx.z), c = Math.cos(a), s = Math.sin(a), k = clamp((far - 0.025) / 0.085, 0, 1) / Math.max(far, 1e-4), x = pt.x * k, z = pt.z * k; stick.x = x * c - z * s; stick.y = x * s + z * c; w.puck.visible = true; w.puck.position.copy(p.ring); w.knob.position.set(pt.x, 0, pt.z).clampLength(0, 0.055); if (w.side === 'right') { stick.y = 0; w.knob.position.set(stick.x * 0.055 * c, 0, -stick.x * 0.055 * s); } }
  }
  return stick;
}
const palm = makePalm((key) => { if (key === 'left' || key === 'right') turnBy(key === 'left' ? SNAP : -SNAP); else if (key === 'lights') toggleLights(); else if (key === 'music') toggleMusic(); else if (key === 'help') showGuide(); else changeHeight(key === 'up' ? 0.1 : -0.1); }, () => ({ lights: lightsOn ? 'Lights down' : 'Lights up', music: music.on && (!gram || gram.busy) ? 'Mute music' : 'Play music' })); rig.add(palm.group);
function movePalm(dt) { // shown while an open, empty, bare hand is held up to be looked at
  let who = null; for (const w of wands) { const j = w.joints; if (!j || bible.holder === w || w.pinch || gram.holding(w) || writing(w) || reading.by === w) continue; palmAt.copy(j['middle-finger-phalanx-proximal'].position).lerp(j.wrist.position, 0.35); palmDir.set(0, -1, 0).applyQuaternion(j.wrist.quaternion); bx.copy(camera.position).sub(palmAt); const far = bx.length(); bx.divideScalar(far); by.set(0, 0, 1).applyQuaternion(camera.quaternion); const open = palm.shown && palm.side === w.side; if (far < 0.75 && curl(j) > (open ? 1.3 : 1.45) && palmDir.dot(bx) > (open ? 0.5 : 0.72) && by.dot(bx) > (open ? 0.6 : 0.75)) { who = { side: w.side, at: palmAt.clone() }; if (open || !palm.side) break; } }
  const other = wands.find((w) => w.side !== (palm.group.visible ? palm.side : who && who.side)), j = other && other.joints; palm.update(dt, who, camera.position, j ? j['index-finger-tip'].position : null, other);
}
let slow = 0, fine = false;
let spin = 0;                                     // how fast the right stick is turning the visitor
function headsetFrame(dt) {
  // If the headset cannot keep up, spend less on the edges of the view, where the eye does not look. Never while reading: the page has to stay sharp wherever it is held.
  slow = Math.max(0, slow + (dt > 0.0165 ? dt : -dt)); if (slow > 1.5) { slow = 0; if (!fine) renderer.xr.setFoveation(Math.min(1, (renderer.xr.getFoveation() || 0) + 0.3)); }
  let mx = 0, mz = 0, turn = 0;
  for (const w of wands) settle(w, dt);
  for (const w of wands) {
    const g = w.bare ? { axes: [], buttons: [] } : w.src && w.src.gamepad; if (!w.bare) w.puck.visible = false;
    if (!g) continue; const air = w.bare ? feel(w, dt) : null;
    const x = air ? air.x : g.axes[2] ?? g.axes[0] ?? 0, y = air ? air.y : g.axes[3] ?? g.axes[1] ?? 0;
    if (w.side === 'left') { if (Math.hypot(x, y) > 0.15) { mx = x; mz = y; } }
    else if (Math.abs(x) > 0.15 && Math.abs(x) > Math.abs(y) * 0.6) turn = -Math.sign(x) * ((Math.min(1, Math.abs(x)) - 0.15) / 0.85) ** 1.4 * TURN;      // the further it is pushed, the faster
    else if (Math.abs(y) > 0.75 && Math.abs(x) < 0.4) { if (!w.turned) { changeHeight(-Math.sign(y) * 0.1); w.turned = true; } }
    else if (Math.abs(x) < 0.3 && Math.abs(y) < 0.3) w.turned = false;
    const b = !!(g.buttons[5] && g.buttons[5].pressed);
    if (b && !w.pressed) toggleLights();
    w.pressed = b;
    const a = !!(g.buttons[4] && g.buttons[4].pressed);
    if (a && !w.tuned) toggleMusic();
    w.tuned = a;
  }
  spin += (turn - spin) * Math.min(1, dt * 14); if (!turn && Math.abs(spin) < 0.01) spin = 0; if (spin) turnBy(spin * dt);      // eases in and out
  watchHeight(dt);
  const moving = mx || mz;
  if (moving && seat) { if (!blink) { const a = headYaw(), c = Math.cos(a), s = Math.sin(a), p = world.nearest(seat.x + (mx * c + mz * s) * 0.9, seat.z + (mz * c - mx * s) * 0.9); jump(p.x, p.z); } }
  else if (moving) { const a = headYaw(), c = Math.cos(a), s = Math.sin(a), k = WALK * dt; step((mx * c + mz * s) * k, (mz * c - mx * s) * k); }
  keepOut();
  if (moving) { walked += dt; throughDoor(); }
  const edge = veil.material.uniforms.uEdge; edge.value += ((moving ? 0.8 : 0) - edge.value) * Math.min(1, dt * 7);
  const live = wands.filter((w) => w.src);
  if (live.length && (!live.includes(active) || !active.c.visible)) active = live.find((w) => w.c.visible) || active;
  let shown = null; hot.length = 0;
  for (const w of wands) { const by = w.src && gram.near(w), busy = gram.holding(w); if (by) hot.push(by); w.line.visible = !!w.src && w.c.visible && w === active && !(w.pinch && w.pinch.pull) && !w.touch && !(palm.shown && palm.side === w.side) && !by && !busy && bible.holder !== w && reading.how !== 'carry' && !writing(w) && !(guest && guest.near(fingertip(w))); if (w.line.visible) { shown = aimFrom(w); w.line.scale.z = shown ? o3.distanceTo(shown.point) : 4; } }
  if (shown && shown.record) hot.push(shown.record);
  const near = bible.state === 'held' || !!(guest && guest.holder); if (near !== fine) { fine = near; renderer.xr.setFoveation(near ? 0 : 0.4); }      // while reading, the whole view is drawn sharply, not only its middle
  movePalm(dt); if (shown && shown.kind === 'palm') palm.aimed(shown);
  let row = -1; if (bible.state === 'held') { if (shown && shown.kind === 'page') row = bible.on(shown.q); for (const w of wands) if (w.src && bible.holder !== w) { const q = pageAt(w); if (Math.abs(q.z) < 0.1) { const b = bible.on(q); if (typeof b === 'number') row = b; w.line.visible = false; } if (reading.by === w && reading.how === 'carry') bible.move(q); } } bible.glow(typeof row === 'number' ? row : -1);
  if (guest && guest.here) { if (shown && shown.kind === 'guest') guest.glow(shown.what); for (const w of wands) if (w.src && !writing(w) && bible.holder !== w && (w.joints || w.grip.visible) && guest.poke(w.side, fingertip(w))) buzz(w, 0.4, 30); }
  showMarker(shown); holdBible(dt); moveHands(dt); shadeBook();
  if (guest && guest.holder && (guest.lost || guest.leftBy(readHead()))) guest.back();
}

// ---------- Mouse, touch and keyboard ----------
const view = $('view'), keys = new Set(), ndc = new THREE.Vector2();
let glideTo = null, drag = null;
const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
const isOpen = () => $('start').hidden;
addEventListener('keydown', (e) => { if (!isOpen() || e.ctrlKey || e.metaKey) return; if (KEYS[e.code] || /^(ArrowLeft|ArrowRight|KeyQ|KeyE)$/.test(e.code)) { if (bible.holder === 'screen' && sheet.up && /^Arrow(Left|Right)$/.test(e.code)) { bible.turn(e.code === 'ArrowLeft' ? -1 : 1); e.preventDefault(); return; } keys.add(e.code); glideTo = null; if (KEYS[e.code]) lowerBible(); leaveGuestBook(); e.preventDefault(); }
  else if (e.code === 'Escape' || (e.code === 'Enter' && document.activeElement === document.body)) leaveGuestBook();
  else if (e.code === 'PageDown' || e.code === 'PageUp') { if (bible.holder === 'screen') { bible.turn(e.code === 'PageUp' ? -1 : 1); e.preventDefault(); } }
  else if (e.code === 'KeyL') toggleLights(); else if (e.code === 'KeyM') toggleMusic(); });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
// Signing on a screen: the visitor bends over the book, and the mouse or a finger holds the pen
const nibRay = new THREE.Ray(), sign_ = { on: false, close: 0, k: 0, down: false, fov: 62, t: 0 };
function overBook() { const s = guest.spot, p = world.nearest(s.x, s.z), one = camera.aspect < 0.95, at = guest.pageAt(one), dx = at.x - p.x, dy = at.y - EYE, dz = at.z - p.z, far = Math.hypot(dx, dy, dz); return { p, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov: Math.atan(Math.max(one ? 0.2 : 0.265, (one ? 0.168 : 0.36) / camera.aspect) / far) * 360 / Math.PI }; }
function openGuestBook() { if (bible.holder === 'screen') bible.back(scene); const v = overBook(); if (!sign_.on) { glide(v.p.x, v.p.z, v.yaw, v.pitch); sign_.fov = v.fov; } sign_.on = true; sign_.close = 0; sign_.down = false; ndc.set(0.3, -0.3); guest.take('screen'); signLabel(); }
function leaveGuestBook() { if (!sign_.on) return; sign_.down = false; if (guest.holder === 'screen') guest.back(); sign_.on = false; signLabel(); }
function signLabel() { const on = sign_.on && !!guest && guest.holder === 'screen' && !renderer.xr.isPresenting; $('signed').hidden = !on; $('again').hidden = !(on && guest.wet); $('signed').textContent = on && guest.wet ? 'I am finished' : 'Step back'; }
const nibTo = (e) => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, camera); nibRay.copy(ray.ray); return nibRay; };
function signFrame(dt) {
  if (guest && sign_.on) { if (guest.holder === 'screen') { if (!sign_.down) { ray.setFromCamera(ndc, camera); guest.withPointer(ray.ray, false, dt); } } else if ((sign_.close += dt) > 2.4) sign_.on = false; signLabel(); }      // stays a moment to see the name dated
  sign_.k += clamp((sign_.on ? 1 : 0) - sign_.k, -dt / 0.9, dt / 0.9); const f = wide() + (sign_.fov - wide()) * sign_.k * sign_.k * (3 - 2 * sign_.k); if (Math.abs(f - camera.fov) > 0.001) { camera.fov = f; camera.updateProjectionMatrix(); }
}
const aimScreen = (e) => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, camera); return aim(ray.ray.origin.clone(), ray.ray.direction.clone()); };
// The way from one place to another: straight, or round the fountain when that stands between. Gives its length, and the place reached after a share of it.
function wayTo(x0, z0, x1, z1) { // round the welcome desk too: one piece of the way after another
  const p = guest && guest.here ? guest.desk.way(x0, z0, x1, z1) : [[x0, z0], [x1, z1]], legs = p.slice(1).map((q, i) => pastPool(...p[i], ...q)), long = legs.reduce((s, l) => s + l.long, 0); if (legs.length === 1) return legs[0];
  return { long, at(s) { let w = s * long; for (const l of legs) { if (w <= l.long || l === legs[legs.length - 1]) return l.at(l.long > 1e-6 ? Math.min(1, w / l.long) : 1); w -= l.long; } } };
}
function pastPool(x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), straight = { long: L, at: (s) => [x0 + dx * s, z0 + dz * s] }; if (!fountain || !fountain.here || L < 0.01) return straight;
  const X0 = x0 - POOL.x, Z0 = z0 - POOL.z, X1 = x1 - POOL.x, Z1 = z1 - POOL.z, k = clamp(-(X0 * dx + Z0 * dz) / (L * L), 0, 1), d0 = Math.hypot(X0, Z0), d1 = Math.hypot(X1, Z1), r = Math.min(RIM, d0 - 0.001, d1 - 0.001); if (r < 1 || Math.hypot(X0 + dx * k, Z0 + dz * k) >= r) return straight;
  const a0 = Math.atan2(Z0, X0), a1 = Math.atan2(Z1, X1), b0 = Math.acos(r / d0), b1 = Math.acos(r / d1), full = Math.PI * 2, turn = (g) => (((g * (a1 - a0) - b0 - b1) % full) + full) % full, g = turn(1) <= turn(-1) ? 1 : -1, arc = turn(g), l0 = Math.sqrt(d0 * d0 - r * r), l1 = Math.sqrt(d1 * d1 - r * r), long = l0 + arc * r + l1;
  const on = (a) => [POOL.x + Math.cos(a) * r, POOL.z + Math.sin(a) * r], from = a0 + g * b0, A = on(from), B = on(from + g * arc);
  return { long, at(s) { const w = s * long; if (w < l0) return [x0 + (A[0] - x0) * w / l0, z0 + (A[1] - z0) * w / l0]; if (w < l0 + arc * r) return on(from + g * (w - l0) / r); const q = Math.min(1, (w - l0 - arc * r) / Math.max(l1, 1e-6)); return [B[0] + (x1 - B[0]) * q, B[1] + (z1 - B[1]) * q]; } };
}
function glide(x, z, face, look = 0, bench) { readHead(); standUp(); marker.visible = false; const turn = face === undefined ? 0 : Math.atan2(Math.sin(face - yaw), Math.cos(face - yaw)); const way = wayTo(head.x, head.z, x, z); glideTo = { bench, way, x, z, y0: yaw, turn, p0: pitch, p1: face === undefined ? pitch : look, t: 0, len: Math.max(0.7, way.long / 5) }; }
view.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, far: 0 }; if (world && isOpen() && sign_.on && guest.holder === 'screen' && !glideTo) { const h = aimScreen(e); if (h && h.kind === 'guest' && /^(book|prev|next)$/.test(h.what)) { drag.ink = true; sign_.down = true; sign_.t = e.timeStamp; guest.withPointer(nibTo(e), 'first', 0); } } if (world && isOpen() && bible.holder === 'screen' && sheet.up) { const h = aimScreen(e); if (h && h.kind === 'page') { drag.q = h.q; if (bible.on(h.q) === 'page') { reading.by = 'screen'; reading.how = 'hold'; reading.dir = h.q.side; reading.long = 0; } } } try { view.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } });
view.addEventListener('pointermove', (e) => {
  if (!world || !isOpen()) return;
  if (drag && drag.ink) { const list = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of list.length ? list : [e]) { const dt = Math.max(0, (q.timeStamp - sign_.t) / 1000); sign_.t = q.timeStamp; guest.withPointer(nibTo(q), true, dt); } return; }
  if (!drag) { const h = aimScreen(e); if (h && h.kind === 'guest') guest.glow(h.what); over = h && h.record || null; showMarker(h); const b = h && h.kind === 'page' ? bible.on(h.q) : -1; bible.glow(typeof b === 'number' ? b : -1); view.style.cursor = sign_.on && h && h.what === 'book' ? 'crosshair' : h && h.kind !== 'blocked' ? 'pointer' : 'grab'; return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.abs(dx) + Math.abs(dy);
  if (drag.q) { if (drag.far > 6 && reading.how !== 'carry' && !drag.dead) { const way = e.clientX < drag.x0 ? 1 : -1; if (narrow() && way !== drag.q.side) { drag.dead = true; drag.swipe = way; letPage('screen'); } else if (reading.long < 0.55 && bible.grab(drag.q)) { reading.by = 'screen'; reading.how = 'carry'; } else drag.dead = true; } if (reading.by === 'screen' && reading.how === 'carry') { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, camera); const p = ray.intersectObject(bible.pageHit, false)[0], q = p && bible.uvOf(bible.book.worldToLocal(p.point.clone())); if (q) bible.move(q); } return; }
  if (drag.far > 6) { lowerBible(); glideTo = null; marker.visible = false; yaw += dx * 0.0042; pitch = Math.max(-1.2, Math.min(1.3, pitch + dy * 0.0042)); }
});
view.addEventListener('pointerup', (e) => {
  if (drag && drag.ink) { sign_.down = false; guest.withPointer(nibTo(e), false, 0); signLabel(); }
  else if (drag && drag.q) { const carried = reading.how === 'carry' && reading.by === 'screen', long = reading.long > 0.55 && reading.by === 'screen'; const over = letPage('screen'); if (drag.swipe) onePage(drag.swipe); else if (over && narrow()) sheet.side = -drag.q.side; if (!carried && !long && drag.far <= 6) pressPage(drag.q); }
  else if (drag && drag.far <= 6 && world && isOpen()) { const h = aimScreen(e); if (h && h.kind === 'page') sheet.up = true; else if (bible.holder === 'screen' && sheet.up) lowerBible(); else if (sign_.on && !(h && h.kind === 'guest')) leaveGuestBook(); else if (!glideTo || !sign_.on) choose(h, glide); }
  drag = null;
});
view.addEventListener('pointercancel', () => { letPage('screen'); if (sign_.down) { sign_.down = false; ray.setFromCamera(ndc, camera); guest.withPointer(ray.ray, false, 0); } drag = null; });

function screenFrame(dt) {
  hot.length = 0; if (over) hot.push(over);
  if (keys.has('ArrowLeft') || keys.has('KeyQ')) yaw += dt * 1.7;
  if (keys.has('ArrowRight') || keys.has('KeyE')) yaw -= dt * 1.7;
  let mx = 0, mz = 0; for (const k of keys) if (KEYS[k]) { mx += KEYS[k][0]; mz += KEYS[k][1]; }
  if (glideTo) {
    const g = glideTo; g.t = Math.min(1, g.t + dt / g.len); const s = g.t * g.t * (3 - 2 * g.t);
    yaw = g.y0 + g.turn * s; pitch = g.p0 + (g.p1 - g.p0) * s; rig.rotation.y = yaw; placeHead(...g.way.at(s));
    if (g.bench && !seat && g.t > 0.6) sitDown(g.x, g.z); if (g.t >= 1) glideTo = null;
  }
  rig.rotation.y = yaw; camera.rotation.x = pitch; if ((mx || mz) && seat) standUp(); camera.position.y += ((seat ? SIT : EYE) - camera.position.y) * Math.min(1, dt * 5);
  if (mx || mz) { const l = Math.hypot(mx, mz), k = 2.6 * dt / l, c = Math.cos(yaw), s = Math.sin(yaw); step((mx * c + mz * s) * k, (mz * c - mx * s) * k); }
  if (mx || mz) throughDoor();
  signFrame(dt); for (const s in models) models[s].fade(false, 1); camera.updateMatrixWorld(); holdBible(dt);
}

// ---------- Going from hall to hall ----------
const curtain = { now: 1, to: 1, time: 0.35 }; let busy = false, walked = 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const props = () => (gram ? [gram.group, bible.stand, bible.book, labels.group, cat && cat.group, fountain && fountain.group, guest && guest.group].filter((o) => o).filter((o) => o.visible && o.parent === scene) : []);
function redraw() { const v = veil.visible, m = marker.visible, c = cards.visible; veil.visible = marker.visible = cards.visible = false; wands.forEach((w) => { w.line.visible = false; }); rig.visible = false; const away = props(); for (const o of away) o.visible = false; world.reflect(scene); for (const o of away) o.visible = true; rig.visible = true; veil.visible = v; marker.visible = m; cards.visible = c; }
async function load(id, onProgress) {
  const [next, player, holy] = await Promise.all([openHall(id, renderer, onProgress), gram || makeGramophone(musicLabel), bible || makeBible(renderer, bibleLabel), cat || makeCat(shared).then((c) => { cat = c; scene.add(c.group); }).catch((e) => console.error('cat', e)), fountain || makeFountain(shared).then((f) => { fountain = f; scene.add(f.group); }).catch((e) => console.error('fountain', e)), guest || makeGuestbook(shared).then((g) => { guest = g; scene.add(g.group); }).catch((e) => console.error('guest book', e))]), old = world; sign_.on = false;
  const tags = await makeLabels(next, renderer); if (old) { scene.remove(old.scene); old.close(); }
  if (labels) { scene.remove(labels.group); labels.close(); }
  world = next; scene.add(world.scene); redraw(); labels = tags; scene.add(labels.group); if (!gram) { gram = player; bible = holy; scene.add(gram.group, bible.stand); musicLabel(); } gram.place(world, shared.uHouse.value); gram.update(0, shared.uHouse.value, hot, readHead()); bible.place(world, shared.uHouse.value); bible.update(0, shared.uHouse.value); if (guest) guest.place(world, shared.uHouse.value); if (cat) cat.place(world, shared.uHouse.value); if (fountain) fountain.place(world, shared.uHouse.value); rig.visible = false; world.shade(scene); rig.visible = true;
  world.info.doors.forEach((d) => { if (d.to !== id) fetchHall(d.to).catch(() => {}); });      // have the next halls ready
}
async function enter(id, from) {
  if (busy) return; busy = true; glideTo = null; const door = world.info.doors.find((d) => d.to === id);
  try {
    curtain.time = 0.35; curtain.to = 1; showCard(sign(door ? door.name : 'The Gallery', 'Opening the doors', 2.6)); await wait(420); await load(id);
    // Going back a hall, arrive beside the door that leads on again; otherwise come in at the near end.
    const back = from && world.info.doors.find((d) => d.to === from && !d.back), p = back ? world.nearest(back.x, back.z + 1.5) : world.home; const face = back ? Math.PI : world.home.yaw; pitch = 0; standUp();
    if (renderer.xr.isPresenting) turnBy(face - headYaw()); else rig.rotation.y = yaw = face; placeHead(p.x, p.z);
  } catch (e) { console.error(e); showCard(sign('The door is stuck', 'Check your connection and try again', 2.6)); await wait(2200); }
  hideCard(); curtain.time = 0.9; curtain.to = 0; busy = false;
}
function throughDoor() { readHead(); if (busy) return; for (const d of world.info.doors) if (Math.abs(head.x - d.x) < d.w / 2 - 0.1 && head.z < d.z + 0.62 && Math.cos(renderer.xr.isPresenting ? headYaw() : yaw) > 0.5) { enter(d.to, world.id); return; } }

// ---------- Cards that hang in the air: the name of the next hall, and the controls ----------
const cards = new THREE.Group(); scene.add(cards);
const card = (w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthTest: false, toneMapped: false })); m.renderOrder = 1001; m.visible = false; cards.add(m); return m; };
const notice = card(1.3, 0.5), guide = card(0.95, 1.19); let guideFor = 0;
function ahead(m, dist, drop) { readHead(); const a = renderer.xr.isPresenting ? headYaw() : yaw; m.position.set(head.x - Math.sin(a) * dist, head.y - drop, head.z - Math.cos(a) * dist); m.rotation.set(0, a, 0); }
function showCard(map) { if (notice.material.map) notice.material.map.dispose(); notice.material.map = map; notice.material.needsUpdate = true; ahead(notice, 2, 0.05); notice.userData.on = true; }
function hideCard() { notice.userData.on = false; }
const GUIDES = {
  wands: ['Finding your way', [['Walk', 'Push the left stick, or just walk in your own room.'], ['Turn, or change height', 'Push the right stick sideways, or flick it up or down.'], ['Jump ahead, or sit down', 'Point at the floor, a painting, its stand or a bench, and pull the trigger.'], ['Records, Bible and guest book', 'In the Entrance Hall. Take one, or the pen, with a squeeze.'], ['Change halls', 'Walk up to a door, or point and pull the trigger.'], ['Lights and music', 'Press B or Y for the lights, A or X for the music.'], ['Use your bare hands', 'Just put the controllers down.']]],
  hands: ['With your bare hands', [['Go somewhere, or sit down', 'Point at it, then pinch finger and thumb together.'], ['Walk', 'Pinch with your left hand, hold, and push forward.'], ['Turn', 'Pinch with your right hand, hold, and pull sideways.'], ['Records, Bible and guest book', 'Grab them, or pinch the pen to sign. Swipe the pages with a finger. Turn your palm over to put the Bible back.'], ['Lights, music and height', 'Look into your open palm, then touch a button.'], ['Use the controllers', 'Just pick them up.']]]
}, boards = {};
function showGuide() { const kind = wands.some((w) => w.bare) ? 'hands' : 'wands'; met.add(kind); guide.material.map = boards[kind] ||= board(...GUIDES[kind]); guide.material.needsUpdate = true; ahead(guide, 1.5, 0.15); guideFor = 14; walked = 0; }
function placeCards(dt) {
  if (guideFor > 0) { guideFor -= dt; if (walked > 1.2) guideFor = Math.min(guideFor, 0.5); if (!renderer.xr.isPresenting) guideFor = 0; }
  for (const [m, on] of [[notice, !!notice.userData.on], [guide, guideFor > 0]]) { m.material.opacity += ((on ? 1 : 0) - m.material.opacity) * Math.min(1, dt * 8); m.visible = m.material.opacity > 0.02; }
}

// ---------- Going in and out of the headset ----------
let xrStart = 0;
async function enterVR() {
  wakeSound();
  music.begin();                                   // browsers only allow sound that starts from a press
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['layers', 'hand-tracking'] });
    await renderer.xr.setSession(s);
    openDoors();
    s.addEventListener('visibilitychange', () => music.rest(s.visibilityState === 'hidden')); music.nudge();
  } catch (e) { if (!isOpen()) music.leave(); $('note').textContent = 'The headset did not open VR (' + e.message + '). Close other VR apps and press the button again.'; $('note').hidden = false; }
}
renderer.xr.addEventListener('sessionstart', () => {
  readHead(); xrStart = 3; gram.wake(); bible.wake(); if (bible.state === 'held') bible.back(scene); bibleLabel(); leaveGuestBook(); if (guest) guest.wake(); sign_.k = 0; const up = seat ? world.nearest(head.x, head.z) : head; seat = null; rig.userData.from = { x: up.x, z: up.z, yaw };
  glideTo = null; keys.clear(); renderer.xr.setFoveation(0.4); fine = false; met.clear(); face.first = true;
});
renderer.xr.addEventListener('sessionend', () => {
  for (const w of wands) { gram.let(w); w.was = null; w.gone = w.blind = 9; w.pinch = w.touch = null; w.grasp = w.puck.visible = w.line.visible = false; } palm.group.visible = false;
  readHead(); const up = seat ? world.nearest(head.x, head.z) : head, x = up.x, z = up.z; seat = null; yaw = headYaw(); pitch = 0; if (bible.state === 'held') bible.back(scene); reading.by = null; bible.riffle(0); bibleLabel(); if (guest) guest.back();
  camera.position.set(0, EYE, 0); camera.rotation.set(0, 0, 0); camera.scale.set(1, 1, 1); rig.rotation.y = yaw; rig.position.set(x, 0, z);
  if (!walkable(x, z)) rig.position.set(HOME.x, 0, HOME.z);
  veil.material.uniforms.uEdge.value = 0; marker.visible = false; resize(); music.rest(document.hidden);
});
document.addEventListener('visibilitychange', () => { if (!renderer.xr.isPresenting) music.rest(document.hidden); });
async function checkVR() {
  let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch { /* blocked or missing */ }
  document.body.classList.toggle('vr', ok);
  $('send').hidden = $('tosend').hidden = /OculusBrowser/.test(navigator.userAgent);      // already on a Quest
}
if (navigator.xr) navigator.xr.addEventListener('devicechange', checkVR);

// ---------- Opening screen ----------
function openDoors() { $('start').hidden = true; $('bar').hidden = false; curtain.time = 1.5; curtain.to = 0; }
document.querySelectorAll('.enter-vr').forEach((b) => b.addEventListener('click', enterVR));
$('walk').addEventListener('click', () => { music.begin(); wakeSound(); openDoors(); });
$('book').addEventListener('click', () => { bible.back(scene); $('book').blur(); });
$('signed').addEventListener('click', () => { $('signed').blur(); if (guest.wet) guest.press('done'); else leaveGuestBook(); signLabel(); });
$('again').addEventListener('click', () => { $('again').blur(); guest.press('again'); signLabel(); });
$('lights').addEventListener('click', () => { toggleLights(); $('lights').blur(); });
$('music').addEventListener('click', () => { toggleMusic(); $('music').blur(); });
music.onChange(musicLabel);

// Hands that may stroke the cat
function strokers() { if (!renderer.xr.isPresenting) return []; return strokers.at = wands.filter((w) => w.src && bible.holder !== w && !gram.holding(w) && !writing(w) && (w.joints || w.grip.visible)).map((w) => { const p = V(0, 0, 0); if (w.joints) w.joints['middle-finger-phalanx-proximal'].getWorldPosition(p); else w.grip.getWorldPosition(p); p.w_ = w; return p; }); }
strokers.t = 0; strokers.felt = () => { if (performance.now() - strokers.t < 95) return; strokers.t = performance.now(); for (const p of strokers.at) if (p.on) buzz(p.w_, 0.12, 40); };      // its purr, felt in the controller

const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), fade = veil.material.uniforms.uFade;
  if (renderer.xr.isPresenting) {
    if (xrStart > 0) { // first frames: put the head where the visitor was standing, facing the same way
      if (--xrStart === 0) { const f = rig.userData.from; setHeight(); turnBy(f.yaw - headYaw()); placeHead(f.x, f.z); showGuide(); }
    } else headsetFrame(dt);
  } else screenFrame(dt);
  curtain.now += Math.sign(curtain.to - curtain.now) * Math.min(Math.abs(curtain.to - curtain.now), dt / curtain.time); fade.value = curtain.now;
  if (blink) { const was = blink.t; blink.t += dt / 0.13; if (was < 1 && blink.t >= 1) { blink.act(); } fade.value = Math.max(curtain.now, blink.t < 1 ? blink.t : Math.max(0, 2 - blink.t)); if (blink.t >= 2) blink = null; }
  const want = lightsOn ? 1 : 0.12;
  const house = shared.uHouse;
  if (world && house.value !== want) { house.value += (want - house.value) * Math.min(1, dt * 4); if (Math.abs(house.value - want) < 0.01) { house.value = want; redraw(); } world.glows.forEach((g) => { g.material.opacity = g.userData.a * (0.25 + 0.75 * house.value); }); }
  soft.intensity = 1 * (0.2 + 0.8 * house.value); if (gram) { hands.lit(world.room, 0.25 + 0.75 * house.value); gram.update(dt, house.value, hot, readHead()); bible.update(dt, house.value); labels.light(house.value); }
  if (world && world.watch) world.watch(camera);
  if (guest) guest.update(dt, house.value);
  if (fountain) fountain.update(dt, house.value, readHead(), renderer.xr.isPresenting ? headYaw() : yaw);
  if (cat && cat.update(dt, house.value, readHead(), renderer.xr.isPresenting ? headYaw() : yaw, seat, strokers(), renderer.xr.isPresenting)) strokers.felt();
  veil.visible = fade.value > 0.001 || veil.material.uniforms.uEdge.value > 0.01;
  placeCards(dt);
  renderer.render(scene, camera);
}

load(new URLSearchParams(location.search).get('hall') || 'entrance', (f) => { $('progress').value = f; }).then(() => {
  $('loading').hidden = true; $('ready').hidden = false; checkVR(); renderer.setAnimationLoop(frame);
}).catch((e) => { console.error(e); $('loading').textContent = 'The gallery could not load. Check your connection and refresh the page.'; });
export { renderer, scene, camera, rig, checkVR, enter, load, veil, curtain, shared };
export const hall = () => world, player = () => gram, holyBible = () => bible, pet = () => cat, guestBook = () => guest, signing = sign_, handModels = models, onSheet = sheet, touchPoint = fingertip, handSets = wands, palmMenu = palm, bareCurl = curl, seated = () => seat, tags = () => labels;
