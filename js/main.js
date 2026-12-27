// Moving through the gallery: Quest controllers, hands, mouse, touch and keyboard.
import * as THREE from 'three';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';
import { buildWorld, walkable, inside, house, START } from './world.js';

const $ = (id) => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const EYE = 1.65, WALK = 1.9, SNAP = Math.PI / 6;

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFramebufferScaleFactor(1.25);     // sharper than the headset's default, for the paintings
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0705);
const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 90);
const rig = new THREE.Group();                   // the visitor: feet on the floor, camera inside
rig.add(camera); scene.add(rig);
let yaw = START.yaw, pitch = 0;
rig.position.set(START.x, 0, START.z);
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
    if (walkable(x + dx * 12, z + dz * 12) || inside(x + dx, z + dz, 0)) placeHead(x + dx, z + dz);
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

let world = null, lightsOn = true;
function toggleLights() {
  lightsOn = !lightsOn;
  world.switches.forEach((s) => { s.lever.position.addScaledVector(s.up, lightsOn ? 1 : -1); s.lever.updateMatrix(); });
  $('lights').textContent = lightsOn ? 'Lights down' : 'Lights up';
  $('lights').setAttribute('aria-pressed', String(!lightsOn));
}

// ---------- Pointing: a painting, a light switch, or a place on the floor ----------
const ray = new THREE.Raycaster();
function clearPath(x0, z0, x1, z1) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25);
  for (let i = 1; i < n; i++) if (!inside(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, 0.02)) return false;
  return true;
}
function aim(o, d) {
  ray.set(o, d); ray.far = 45;
  const hit = ray.intersectObjects([...world.paintings, ...world.switches.map((s) => s.hit)], false)[0];
  const t = d.y < -0.02 ? -o.y / d.y : Infinity;
  if (hit && hit.distance < t && clearPath(o.x, o.z, hit.point.x, hit.point.z)) {
    return hit.object.userData.view ? { kind: 'art', point: hit.point, art: hit.object.userData } : hit.distance < 6 ? { kind: 'switch', point: hit.point } : null;
  }
  if (t < 16) {
    const x = o.x + d.x * t, z = o.z + d.z * t;
    if (clearPath(o.x, o.z, x, z)) return { kind: walkable(x, z) ? 'floor' : 'blocked', point: V(x, 0.02, z) };
  }
  return null;
}
function choose(h, glide) {
  if (!h) return;
  if (h.kind === 'switch') toggleLights();
  else if (h.kind === 'art') {
    // Stand back at the painting's best distance, or as near to it as there is floor.
    const v = h.art.view; let { x, z } = v;
    for (let k = 0; k < 20 && !walkable(x, z); k++) { x -= Math.sin(v.yaw) * 0.15; z -= Math.cos(v.yaw) * 0.15; }
    if (walkable(x, z)) (glide || jump)(x, z, v.yaw);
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
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2314, roughness: 0.45 }), brass = new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 0.9, roughness: 0.3 });
  const part = (g, m, z) => { const p = new THREE.Mesh(g, m); p.rotation.x = Math.PI / 2; p.position.z = z; grip.add(p); };
  part(new THREE.CylinderGeometry(0.014, 0.017, 0.12, 16), wood, 0.02); part(new THREE.CylinderGeometry(0.006, 0.014, 0.05, 16), brass, -0.065); part(new THREE.SphereGeometry(0.018, 16, 12), brass, 0.085);
  hand.add(new XRHandModelFactory().createHandModel(hand, 'spheres'));
  rig.add(c, grip, hand);
  const w = { c, line, src: null, turned: false, pressed: false };
  c.addEventListener('connected', (e) => { w.src = e.data; });
  c.addEventListener('disconnected', () => { w.src = null; w.line.visible = false; });
  c.addEventListener('selectstart', () => { active = w; choose(aimFrom(w)); });
  return w;
});
let active = wands[1];
const o3 = V(0, 0, 0), d3 = V(0, 0, 0);
function aimFrom(w) { w.c.updateWorldMatrix(true, false); o3.setFromMatrixPosition(w.c.matrixWorld); d3.set(0, 0, -1).transformDirection(w.c.matrixWorld); return aim(o3, d3); }

function headsetFrame(dt) {
  let mx = 0, mz = 0;
  for (const w of wands) {
    const g = w.src && w.src.gamepad;
    if (!g || w.src.hand) continue;
    const x = g.axes[2] ?? g.axes[0] ?? 0, y = g.axes[3] ?? g.axes[1] ?? 0;
    if (w.src.handedness === 'left') { if (Math.hypot(x, y) > 0.15) { mx = x; mz = y; } }
    else if (Math.abs(x) > 0.6) { if (!w.turned) { turnBy(-Math.sign(x) * SNAP); w.turned = true; } }
    else if (Math.abs(x) < 0.3) w.turned = false;
    const b = !!(g.buttons[5] && g.buttons[5].pressed);
    if (b && !w.pressed) toggleLights();
    w.pressed = b;
  }
  const moving = mx || mz;
  if (moving) { const a = headYaw(), c = Math.cos(a), s = Math.sin(a), k = WALK * dt; step((mx * c + mz * s) * k, (mz * c - mx * s) * k); }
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
addEventListener('keydown', (e) => { if (!isOpen() || e.ctrlKey || e.metaKey) return; if (KEYS[e.code] || /^(ArrowLeft|ArrowRight|KeyQ|KeyE)$/.test(e.code)) { keys.add(e.code); glideTo = null; e.preventDefault(); } else if (e.code === 'KeyL') toggleLights(); });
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
}

// ---------- Going in and out of the headset ----------
let xrStart = 0;
async function enterVR() {
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['layers', 'hand-tracking'] });
    await renderer.xr.setSession(s);
    openDoors();
  } catch (e) { $('note').textContent = 'The headset did not open VR (' + e.message + '). Close other VR apps and press the button again.'; $('note').hidden = false; }
}
renderer.xr.addEventListener('sessionstart', () => {
  readHead(); xrStart = 3; rig.userData.from = { x: head.x, z: head.z, yaw };
  glideTo = null; keys.clear(); renderer.xr.setFoveation(0.4);
  const s = renderer.xr.getSession();
  if (s.updateTargetFrameRate && s.supportedFrameRates && [...s.supportedFrameRates].includes(90)) s.updateTargetFrameRate(90).catch(() => {});
});
renderer.xr.addEventListener('sessionend', () => {
  readHead(); const x = head.x, z = head.z; yaw = headYaw(); pitch = 0;
  camera.position.set(0, EYE, 0); camera.rotation.set(0, 0, 0); camera.scale.set(1, 1, 1); rig.rotation.y = yaw; rig.position.set(x, 0, z);
  if (!walkable(x, z)) rig.position.set(START.x, 0, START.z);
  veil.material.uniforms.uEdge.value = 0; marker.visible = false; resize();
});
async function checkVR() {
  let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch { /* blocked or missing */ }
  document.body.classList.toggle('vr', ok);
  $('novr').hidden = ok;
}
if (navigator.xr) navigator.xr.addEventListener('devicechange', checkVR);

// ---------- Opening screen ----------
function openDoors() { $('start').hidden = true; $('bar').hidden = false; if (veil.material.uniforms.uFade.value > 0.99) opening = 0; }
let opening = -1;
document.querySelectorAll('.enter-vr').forEach((b) => b.addEventListener('click', enterVR));
$('walk').addEventListener('click', openDoors);
$('lights').addEventListener('click', () => { toggleLights(); $('lights').blur(); });

const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), fade = veil.material.uniforms.uFade;
  if (renderer.xr.isPresenting) {
    if (xrStart > 0) { // first frames: put the head where the visitor was standing, facing the same way
      if (--xrStart === 0) { const f = rig.userData.from; turnBy(f.yaw - headYaw()); placeHead(f.x, f.z); }
    } else headsetFrame(dt);
  } else screenFrame(dt);
  if (opening >= 0) { opening += dt / 1.6; fade.value = Math.max(0, 1 - opening); if (opening >= 1) opening = -1; }
  if (blink) { const was = blink.t; blink.t += dt / 0.13; if (was < 1 && blink.t >= 1) { blink.act(); } fade.value = blink.t < 1 ? blink.t : Math.max(0, 2 - blink.t); if (blink.t >= 2) blink = null; }
  const want = lightsOn ? 1 : 0.07;
  if (house.value !== want) { house.value += (want - house.value) * Math.min(1, dt * 4); if (Math.abs(house.value - want) < 0.01) { house.value = want; veil.visible = marker.visible = false; world.reflect(); } }
  veil.visible = fade.value > 0.001 || veil.material.uniforms.uEdge.value > 0.01;
  renderer.render(scene, camera);
}

buildWorld(renderer, scene, (f) => { $('progress').value = f; }).then((w) => {
  world = w; $('loading').hidden = true; $('ready').hidden = false; checkVR();
  renderer.setAnimationLoop(frame);
}).catch((e) => { console.error(e); $('loading').textContent = 'The gallery could not load. Check your connection and refresh the page.'; });
export { renderer, scene, camera, rig, checkVR };
