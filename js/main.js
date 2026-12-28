// Moving through the gallery: Quest controllers, hands, mouse, touch and keyboard, and the doors between halls.
import * as THREE from 'three';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';
import { openHall, fetchHall, shared } from './hall.js';
import { board, sign } from './cards.js';
import { music } from './music.js';

const $ = (id) => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const EYE = 1.65, WALK = 1.9, SNAP = Math.PI / 6;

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
scene.add(new THREE.HemisphereLight(0xfff0d8, 0x4a3520, 3));      // only for the hands and controllers: the halls carry their own light
let yaw = 0, pitch = 0, world = null;
const HOME = { x: 0, z: 3.3 }, walkable = (x, z) => !!world && world.walkable(x, z), inside = (x, z) => !world || world.inside(x, z);
rig.position.set(HOME.x, 0, HOME.z);
camera.position.y = EYE;

function resize() { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 78 : 62; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); }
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
function step(dx, dz) {
  // Walk, sliding along walls and easels instead of stopping dead.
  readHead(); const x = head.x, z = head.z;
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
function jump(x, z, face) {
  if (blink) return;
  const act = () => { if (face !== undefined) turnBy(renderer.xr.isPresenting ? face - headYaw() : face - yaw); if (!renderer.xr.isPresenting && face !== undefined) pitch = 0; placeHead(x, z); };
  blink = { t: 0, act };
}

// ---------- Standing height in the headset ----------
// Sitting down, or a headset whose floor is set wrong, would leave the visitor's eyes near the ground: lift them to standing height.
const STAND = 1.7; let measured = 0, lift = 0, away = 0, taller = 0;
try { taller = Math.max(-0.6, Math.min(0.6, Number(localStorage.getItem('gallery-taller')) || 0)); } catch { /* storage blocked */ }
function setHeight() { measured = camera.position.y; lift = measured < STAND || measured > 2.15 ? STAND - measured : 0; away = 0; rig.position.y = lift + taller; }
function changeHeight(d) { taller = Math.round(Math.max(-0.6, Math.min(0.6, taller + d)) * 10) / 10; rig.position.y = lift + taller; try { localStorage.setItem('gallery-taller', taller); } catch { /* storage blocked */ } }
function watchHeight(dt) { // stood up or sat down since: measure again, behind a blink. A quick crouch is left alone.
  const d = camera.position.y - measured, rose = d > 0.12 && lift > 0.05, sank = d < -0.3;
  away = rose || sank ? away + dt : 0; if (away > (rose ? 1.2 : 3) && !blink) blink = { t: 0, act: setHeight };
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
function aim(o, d) {
  ray.set(o, d); ray.far = 45;
  const hit = ray.intersectObjects([...world.arts, ...world.doors], false)[0];
  const t = d.y < -0.02 ? -o.y / d.y : Infinity;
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
  else if (h.kind === 'art') {
    // Stand back at the painting's best distance, or as near to it as there is floor.
    const v = h.art.view, p = world.nearest(v.x, v.z); if (p) (glide || jump)(p.x, p.z, v.yaw);
  } else if (h.kind === 'floor') (glide || jump)(h.point.x, h.point.z);
}
const marker = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 40), new THREE.MeshBasicMaterial({ color: 0xf0cf86, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false }));
marker.renderOrder = 5; marker.visible = false; scene.add(marker);
function showMarker(h) {
  marker.visible = !!h;
  if (!h) return;
  marker.position.copy(h.point); marker.material.color.set(h.kind === 'blocked' ? 0xa3382a : 0xf0cf86);
  if (h.kind === 'floor' || h.kind === 'blocked') { marker.rotation.set(-Math.PI / 2, 0, 0); marker.scale.setScalar(1); }
  else { readHead(); marker.lookAt(head); marker.scale.setScalar(0.22); }
}

// ---------- Quest controllers and hands ----------
const wands = [0, 1].map((i) => {
  const c = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i), hand = renderer.xr.getHand(i);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, -0.04), V(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xf0cf86, transparent: true, opacity: 0.55 }));
  line.visible = false; c.add(line);
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2314, roughness: 0.45 }), brass = new THREE.MeshStandardMaterial({ color: 0xe0b45c, metalness: 0.25, roughness: 0.35 });
  const part = (g, m, z) => { const p = new THREE.Mesh(g, m); p.rotation.x = Math.PI / 2; p.position.z = z; grip.add(p); };
  part(new THREE.CylinderGeometry(0.014, 0.017, 0.12, 16), wood, 0.02); part(new THREE.CylinderGeometry(0.006, 0.014, 0.05, 16), brass, -0.065); part(new THREE.SphereGeometry(0.018, 16, 12), brass, 0.085);
  hand.add(new XRHandModelFactory().createHandModel(hand, 'spheres'));
  rig.add(c, grip, hand);
  const w = { c, line, src: null, turned: false, pressed: false, tuned: false };
  c.addEventListener('connected', (e) => { w.src = e.data; });
  c.addEventListener('disconnected', () => { w.src = null; w.line.visible = false; });
  c.addEventListener('selectstart', () => { active = w; music.nudge(); choose(aimFrom(w)); });
  return w;
});
let active = wands[1];
const o3 = V(0, 0, 0), d3 = V(0, 0, 0);
function aimFrom(w) { w.c.updateWorldMatrix(true, false); o3.setFromMatrixPosition(w.c.matrixWorld); d3.set(0, 0, -1).transformDirection(w.c.matrixWorld); return aim(o3, d3); }

let slow = 0;
function headsetFrame(dt) {
  // If the headset cannot keep up, spend less on the edges of the view, where the eye does not look.
  slow = Math.max(0, slow + (dt > 0.0165 ? dt : -dt)); if (slow > 1.5) { slow = 0; renderer.xr.setFoveation(Math.min(1, (renderer.xr.getFoveation() || 0) + 0.3)); }
  let mx = 0, mz = 0;
  for (const w of wands) {
    const g = w.src && w.src.gamepad;
    if (!g || w.src.hand) continue;
    const x = g.axes[2] ?? g.axes[0] ?? 0, y = g.axes[3] ?? g.axes[1] ?? 0;
    if (w.src.handedness === 'left') { if (Math.hypot(x, y) > 0.15) { mx = x; mz = y; } }
    else if (Math.abs(x) > 0.6) { if (!w.turned) { turnBy(-Math.sign(x) * SNAP); w.turned = true; } }
    else if (Math.abs(y) > 0.75 && Math.abs(x) < 0.4) { if (!w.turned) { changeHeight(-Math.sign(y) * 0.1); w.turned = true; } }
    else if (Math.abs(x) < 0.3 && Math.abs(y) < 0.3) w.turned = false;
    const b = !!(g.buttons[5] && g.buttons[5].pressed);
    if (b && !w.pressed) toggleLights();
    w.pressed = b;
    const a = !!(g.buttons[4] && g.buttons[4].pressed);
    if (a && !w.tuned) music.toggle();
    w.tuned = a;
  }
  watchHeight(dt);
  const moving = mx || mz;
  if (moving) { const a = headYaw(), c = Math.cos(a), s = Math.sin(a), k = WALK * dt; step((mx * c + mz * s) * k, (mz * c - mx * s) * k); }
  if (moving) { walked += dt; throughDoor(); }
  const edge = veil.material.uniforms.uEdge; edge.value += ((moving ? 0.8 : 0) - edge.value) * Math.min(1, dt * 7);
  const live = wands.filter((w) => w.src);
  if (live.length && !live.includes(active)) active = live[0];
  let shown = null;
  for (const w of wands) { w.line.visible = !!w.src && w === active; if (w.line.visible) { shown = aimFrom(w); w.line.scale.z = shown ? o3.distanceTo(shown.point) : 4; } }
  showMarker(shown);
}

// ---------- Mouse, touch and keyboard ----------
const view = $('view'), keys = new Set(), ndc = new THREE.Vector2();
let glideTo = null, drag = null;
const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
const isOpen = () => $('start').hidden;
addEventListener('keydown', (e) => { if (!isOpen() || e.ctrlKey || e.metaKey) return; if (KEYS[e.code] || /^(ArrowLeft|ArrowRight|KeyQ|KeyE)$/.test(e.code)) { keys.add(e.code); glideTo = null; e.preventDefault(); } else if (e.code === 'KeyL') toggleLights(); else if (e.code === 'KeyM') music.toggle(); });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const aimScreen = (e) => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, camera); return aim(ray.ray.origin.clone(), ray.ray.direction.clone()); };
function glide(x, z, face) { readHead(); const turn = face === undefined ? 0 : Math.atan2(Math.sin(face - yaw), Math.cos(face - yaw)); glideTo = { x0: head.x, z0: head.z, x, z, y0: yaw, turn, p0: pitch, p1: face === undefined ? pitch : 0, t: 0, len: Math.max(0.7, Math.hypot(x - head.x, z - head.z) / 5) }; }
view.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, far: 0 }; try { view.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } });
view.addEventListener('pointermove', (e) => {
  if (!world || !isOpen()) return;
  if (!drag) { const h = aimScreen(e); showMarker(h); view.style.cursor = h && h.kind !== 'blocked' ? 'pointer' : 'grab'; return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.abs(dx) + Math.abs(dy);
  if (drag.far > 6) { glideTo = null; marker.visible = false; yaw += dx * 0.0042; pitch = Math.max(-1.2, Math.min(1.3, pitch + dy * 0.0042)); }
});
view.addEventListener('pointerup', (e) => { if (drag && drag.far <= 6 && world && isOpen()) choose(aimScreen(e), glide); drag = null; });
view.addEventListener('pointercancel', () => { drag = null; });
function screenFrame(dt) {
  if (keys.has('ArrowLeft') || keys.has('KeyQ')) yaw += dt * 1.7;
  if (keys.has('ArrowRight') || keys.has('KeyE')) yaw -= dt * 1.7;
  let mx = 0, mz = 0; for (const k of keys) if (KEYS[k]) { mx += KEYS[k][0]; mz += KEYS[k][1]; }
  if (glideTo) {
    const g = glideTo; g.t = Math.min(1, g.t + dt / g.len); const s = g.t * g.t * (3 - 2 * g.t);
    yaw = g.y0 + g.turn * s; pitch = g.p0 + (g.p1 - g.p0) * s; rig.rotation.y = yaw; placeHead(g.x0 + (g.x - g.x0) * s, g.z0 + (g.z - g.z0) * s);
    if (g.t >= 1) glideTo = null;
  }
  rig.rotation.y = yaw; camera.rotation.x = pitch;
  if (mx || mz) { const l = Math.hypot(mx, mz), k = 2.6 * dt / l, c = Math.cos(yaw), s = Math.sin(yaw); step((mx * c + mz * s) * k, (mz * c - mx * s) * k); }
  if (mx || mz) throughDoor();
}

// ---------- Going from hall to hall ----------
const curtain = { now: 1, to: 1, time: 0.35 }; let busy = false, walked = 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function redraw() { const v = veil.visible, m = marker.visible, c = cards.visible; veil.visible = marker.visible = cards.visible = false; wands.forEach((w) => { w.line.visible = false; }); rig.visible = false; world.reflect(scene); rig.visible = true; veil.visible = v; marker.visible = m; cards.visible = c; }
async function load(id, onProgress) {
  const next = await openHall(id, renderer, onProgress), old = world;
  if (old) { scene.remove(old.scene); old.close(); }
  world = next; scene.add(world.scene); redraw();
  world.info.doors.forEach((d) => { if (d.to !== id) fetchHall(d.to).catch(() => {}); });      // have the next halls ready
}
async function enter(id, from) {
  if (busy) return; busy = true; glideTo = null; const door = world.info.doors.find((d) => d.to === id);
  try {
    curtain.time = 0.35; curtain.to = 1; showCard(sign(door ? door.name : 'The Gallery', 'Opening the doors', 2.6)); await wait(420); await load(id);
    // Going back a hall, arrive beside the door that leads on again; otherwise come in at the near end.
    const back = from && world.info.doors.find((d) => d.to === from && !d.back), p = back ? world.nearest(back.x, back.z + 1.5) : world.home; const face = back ? Math.PI : world.home.yaw; pitch = 0;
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
function showGuide() { if (!guide.material.map) { guide.material.map = board('Finding your way', [['Walk', 'Push the left stick, or just walk in your own room.'], ['Turn', 'Flick the right stick left or right.'], ['Taller or shorter', 'Flick the right stick up or down.'], ['Jump ahead', 'Point at the floor and pull the trigger, or pinch.'], ['See a painting', 'Point at it and pull the trigger.'], ['Change halls', 'Walk up to a door, or point at it and pull the trigger.'], ['Lights and music', 'Press B or Y for the lights, A or X for the music.']]); guide.material.needsUpdate = true; } ahead(guide, 1.5, 0.15); guideFor = 14; walked = 0; }
function placeCards(dt) {
  if (guideFor > 0) { guideFor -= dt; if (walked > 1.2) guideFor = Math.min(guideFor, 0.5); if (!renderer.xr.isPresenting) guideFor = 0; }
  for (const [m, on] of [[notice, !!notice.userData.on], [guide, guideFor > 0]]) { m.material.opacity += ((on ? 1 : 0) - m.material.opacity) * Math.min(1, dt * 8); m.visible = m.material.opacity > 0.02; }
}

// ---------- Going in and out of the headset ----------
let xrStart = 0;
async function enterVR() {
  music.begin();                                   // browsers only allow sound that starts from a press
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['layers', 'hand-tracking'] });
    await renderer.xr.setSession(s);
    openDoors();
    s.addEventListener('visibilitychange', () => music.rest(s.visibilityState === 'hidden')); music.nudge();
  } catch (e) { if (!isOpen()) music.leave(); $('note').textContent = 'The headset did not open VR (' + e.message + '). Close other VR apps and press the button again.'; $('note').hidden = false; }
}
renderer.xr.addEventListener('sessionstart', () => {
  readHead(); xrStart = 3; rig.userData.from = { x: head.x, z: head.z, yaw };
  glideTo = null; keys.clear(); renderer.xr.setFoveation(0.4);
});
renderer.xr.addEventListener('sessionend', () => {
  readHead(); const x = head.x, z = head.z; yaw = headYaw(); pitch = 0;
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
$('walk').addEventListener('click', () => { music.begin(); openDoors(); });
$('lights').addEventListener('click', () => { toggleLights(); $('lights').blur(); });
$('music').addEventListener('click', () => { music.toggle(); $('music').blur(); });
music.onChange((on) => { $('music').textContent = on ? 'Mute music' : 'Play music'; });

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
  veil.visible = fade.value > 0.001 || veil.material.uniforms.uEdge.value > 0.01;
  placeCards(dt);
  renderer.render(scene, camera);
}

load(new URLSearchParams(location.search).get('hall') || 'entrance', (f) => { $('progress').value = f; }).then(() => {
  $('loading').hidden = true; $('ready').hidden = false; checkVR(); renderer.setAnimationLoop(frame);
}).catch((e) => { console.error(e); $('loading').textContent = 'The gallery could not load. Check your connection and refresh the page.'; });
export { renderer, scene, camera, rig, checkVR, enter, load, veil, curtain, shared };
export const hall = () => world;
