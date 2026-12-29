// The visitor's own hands. With bare hands they follow every finger; with controllers the fingers close as the buttons are pressed.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HOLD } from './holdposes.js';
import { shapeHand, paintSkin, skin, BENT } from './skin.js';
import { makeWatch } from './watch.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lit = [];
export const hands = {
  lit(map, level) { lit.forEach((m) => { if (m.envMap !== map) { m.envMap = map; m.needsUpdate = true; } m.envMapIntensity = level; }); }
};

const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'], JOINTS = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
const CHAINS = [['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'], ...FINGERS.map((f) => JOINTS.map((j) => f + '-' + j))];
// How far each finger bends, knuckle by knuckle. The thumb: [across the palm, in, bend].
export const POSES = {
  rest: { f: [0.32, 0.4, 0.46, 0.54], thumb: [0.18, 0.08, 0.25], open: 0.05 },
  fist: { f: [1.12, 1.22, 1.24, 1.26], thumb: [0.45, 0.25, 0.75], open: 0 },
  point: { f: [0.06, 1.2, 1.24, 1.26], thumb: [0.4, 0.2, 0.7], open: 0 },
  pinch: { f: [0.76, 0.76, 0.6, 0.7], thumb: [0.12, 0.31, 0.7], open: 0.02 },
  cradle: { f: [0.03, 0.03, 0.04, 0.06], thumb: [-0.09, 0.36, 0.2], open: 0.1 }
};
// Holding the open Bible: how far the wrist is below its edge and behind its cover, its tilt, the four fingers and the thumb, for a thicker and thicker pile of pages.
// Worked out so that the fingers touch the cover and the thumb the page. Past 3 cm no thumb reaches over: it rests against the edges of the pages. The two hands are not quite alike, so each has its own.
const GRASP = { left: [[0.004, 0.0939, -0.0189, 0.1526, 0.1618, 0.1791, 0.122, 0.041, -0.0863, 0.9761, 0.3172], [0.01, 0.1039, -0.0115, 0.2038, 0.172, 0.191, 0.1298, 0.0258, -0.076, 0.4895, 0.3238], [0.016, 0.0979, -0.0112, 0.2042, 0.1702, 0.1894, 0.128, 0.0188, 0.044, 0.6025, 0.0799], [0.022, 0.1052, -0.0058, 0.2539, 0.1942, 0.2136, 0.149, 0.0263, 0.0597, 0.6568, 0.2899], [0.028, 0.0992, -0.0058, 0.2547, 0.1955, 0.2147, 0.15, 0.023, 0.1797, 0.632, 0.2169]],
  right: [[0.004, 0.1039, -0.0186, 0.1511, 0.153, 0.1753, 0.1181, 0.0358, -0.089, 0.6729, 0.391], [0.01, 0.0983, -0.0186, 0.151, 0.1525, 0.1749, 0.1179, 0.0354, 0.0196, 0.5716, 0.2605], [0.016, 0.0979, -0.0112, 0.2077, 0.1699, 0.1939, 0.1326, 0.0287, 0.0501, 0.1724, 0.39], [0.022, 0.0919, -0.0109, 0.2077, 0.1677, 0.1919, 0.1304, 0.0206, 0.1701, 0.2919, 0.5183], [0.028, 0.1019, -0.011, 0.208, 0.1688, 0.1929, 0.1315, 0.0254, 0.1705, 0.3219, 0.3043]] };
const LEAN = { left: [0, 0.115, -0.0241, 0.0908, 0.1191, 0.1372, 0.0843, 0.0078, -0.11, 0.41, 0.297], right: [0, 0.1148, -0.0239, 0.0914, 0.115, 0.1368, 0.084, 0.0071, -0.1455, 0.2781, 0.2971] };
const now = [...LEAN.left]; let leaning = false;
export function graspBook(side, pages, dt, out) { // eases from one hold to the next as the pages go over
  leaning = pages > (leaning ? 0.027 : 0.03); const grasp = GRASP[side]; let to = LEAN[side]; if (!leaning) { let i = 0; while (i < grasp.length - 2 && pages > grasp[i + 1][0]) i++; const a = grasp[i], b = grasp[i + 1], k = THREE.MathUtils.clamp((pages - a[0]) / (b[0] - a[0]), 0, 1); to = a.map((v, j) => v + (b[j] - v) * k); }
  const k = 1 - Math.exp(-dt * 9); now.forEach((v, i) => { now[i] = v + (to[i] - v) * k; }); out.below = now[1]; out.behind = now[2]; out.tilt = now[3]; for (let i = 0; i < 4; i++) out.f[i] = now[4 + i]; for (let i = 0; i < 3; i++) out.thumb[i] = now[8 + i]; return out;
}
// A record, held by its edge like a plate
export const DISC = { left: { f: [0.152, 0.171, 0.112, 0.019], thumb: [-0.193, 0.506, 0.083], open: 0.1, below: 0.097, behind: -0.013, tilt: 0.163 }, right: { f: [0.145, 0.169, 0.11, 0.016], thumb: [-0.196, 0.486, 0.017], open: 0.1, below: 0.107, behind: -0.0127, tilt: 0.1625 } };
const loader = new GLTFLoader(), E = new THREE.Euler();

// A shirt cuff and a dark sleeve. At the wrist it turns with the hand; further back it bends towards the elbow, and fades out before it gets there.
function cuff(side, bend, back) { // back: how far up the arm it has slipped
  const mats = [], cloth = (o, fades) => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, transparent: true, forceSinglePass: true, ...o }); mats.push(m); lit.push(m); m.customProgramCacheKey = () => 'sleeve' + !!fades;
    m.onBeforeCompile = (s) => { s.uniforms.uBend = bend; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying float vBack; ${BENT}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = bent(objectNormal, position.z);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = bent(transformed, position.z); vBack = position.z;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBack;'); if (fades) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= 1.0 - smoothstep(0.17, 0.245, vBack);'); };
    return m; };
  const shirt = cloth({ color: 0xf1ece2, roughness: 0.85 }), coat = cloth({ color: 0x17151a, roughness: 0.92 }, true), gold = cloth({ color: 0xd9a748, metalness: 1, roughness: 0.3 });
  const g = new THREE.Group(), tube = (pts, m, folds) => { const geo = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 40).rotateX(Math.PI / 2).scale(1.16, 0.9, 1);
    if (folds) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + 0.028 * THREE.MathUtils.smoothstep(z, 0.05, 0.12) * Math.sin(z * 150 + 1.6 * Math.sin(a) + 0.9 * Math.sin(2 * a + 1)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, z); } geo.computeVertexNormals(); }
    geo.translate(0, 0, back); const o = new THREE.Mesh(geo, m); o.frustumCulled = false; g.add(o); };
  const long = []; for (let z = 0.05; z <= 0.2501; z += 0.0065) long.push([0.041 + (z - 0.05) * 0.062, z]);
  tube([[0.0285, 0.05], [0.0305, 0.012], [0.0312, 0.008], [0.0325, 0.0085], [0.0335, 0.014], [0.035, 0.05]], shirt); tube([[0.034, 0.05], [0.036, 0.03], [0.0375, 0.026], [0.0395, 0.028], ...long], coat, true);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 14, 10).scale(1, 0.5, 1).translate(side * 0.03, -0.0252, back + 0.046 + i * 0.013), gold); b.frustumCulled = false; g.add(b); }
  g.userData = { mats }; return g;
}

const pair = {};
async function build(side, renderer) {
  const g = await loader.loadAsync('hands/' + side + '.glb'), root = g.scene; let mesh; root.traverse((o) => { if (o.isSkinnedMesh) mesh = o; }); mesh.frustumCulled = false; root.updateMatrixWorld(true);
  const bones = {}, bind = {}; for (const b of mesh.skeleton.bones) { bones[b.name] = b; bind[b.name] = b.matrix.clone(); }
  // Each joint as seen from the one before it
  const local = {}, wristInv = bind.wrist.clone().invert(); for (const c of CHAINS) c.forEach((n, i) => { local[n] = (i ? bind[c[i - 1]].clone().invert() : wristInv.clone()).multiply(bind[n]); });
  // The skin is measured from the wrist, made rounder, and carried on up the arm
  const s = side === 'left' ? 1 : -1, bend = { value: V(0, 0, 0) }, home = mesh.matrixWorld.clone().invert().multiply(bones.wrist.matrixWorld), old = mesh.geometry; mesh.geometry = shapeHand(old, home.clone().invert(), mesh.skeleton.bones.indexOf(bones.wrist), s); old.dispose(); mesh.material.dispose(); mesh.material = skin(bend); lit.push(mesh.material); mesh.bindMatrix.copy(home);
  pair[side] = mesh.geometry; if (s > 0) { const at = bones.wrist.matrixWorld.clone(); pair.joints = CHAINS.flat().map((n) => at.clone().invert().multiply(bones[n].matrixWorld).invert()); } if (pair.left && pair.right) paintSkin(renderer, pair.left, pair.right, pair.joints);
  const sleeve = cuff(s, bend, s > 0 ? 0.05 : 0.012); root.add(sleeve); return { root, mesh, bones, local, sleeve, side, bend };
}

const W = new THREE.Matrix4(), M = new THREE.Matrix4(), one = V(1, 1, 1), ts = V(0, 0, 0), p1 = V(0, 0, 0), p2 = V(0, 0, 0), p3 = V(0, 0, 0), q1 = new THREE.Quaternion(), UP = V(0, 1, 0), BACK = V(0, 0, 1);
const FORE = 0.255, UPPER = 0.29;                 // from wrist to elbow, and from elbow to shoulder
const held = {}; for (const side of ['left', 'right']) { const s = side === 'left' ? -1 : 1; held[side] = {}; for (const n in HOLD) held[side][n] = HOLD[n].map(([x, y, z, a, b, c, d]) => ({ p: V(x * s, y, z), q: new THREE.Quaternion(a, b * s, c * s, d) })); }
export async function makeHand(side, renderer) {
  const h = await build(side, renderer), s = side === 'left' ? 1 : -1, now = { f: [...POSES.rest.f], thumb: [...POSES.rest.thumb], open: 0.05 }, press = [0, 0, 0, 0, 0]; h.root.visible = false; h.sleeve.matrixAutoUpdate = false;
  // Every way of moving the hand sets goals; what is shown glides from one way to the next, so changing from controller to bare hand never jumps.
  const goal = {}, was = {}; for (const n in h.bones) { goal[n] = { p: V(0, 0, 0), q: new THREE.Quaternion() }; was[n] = { p: V(0, 0, 0), q: new THREE.Quaternion() }; }
  let how = '', t = 1; const set = (n, m) => m.decompose(goal[n].p, goal[n].q, ts), wrist = h.bones.wrist, { mats } = h.sleeve.userData, bend = h.bend; mats.push(h.mesh.material); h.alpha = 0; if (side === 'left') { h.watch = makeWatch((m) => lit.push(m), mats); h.root.add(h.watch.group); }
  function show(kind, dt) {
    if (kind !== how) { if (how && h.alpha > 0.05 && dt !== undefined) { for (const n in goal) { was[n].p.copy(h.bones[n].position); was[n].q.copy(h.bones[n].quaternion); } t = 0; } else t = 1; how = kind; }
    t = dt === undefined ? 1 : Math.min(1, t + dt / 0.24); const k = t * t * (3 - 2 * t); for (const n in goal) { const b = h.bones[n], g = goal[n]; if (k === 1) { b.position.copy(g.p); b.quaternion.copy(g.q); } else { b.position.copy(was[n].p).lerp(g.p, k); b.quaternion.copy(was[n].q).slerp(g.q, k); } b.scale.set(1, 1, 1); }
    h.sleeve.matrix.compose(wrist.position, wrist.quaternion, one); h.sleeve.matrixWorldNeedsUpdate = true;
  }
  h.fade = (on, dt) => { h.alpha = THREE.MathUtils.clamp(h.alpha + (on ? dt : -dt) / 0.2, 0, 1); for (const m of mats) m.opacity = h.alpha * (m.userData.most || 1); h.root.visible = h.alpha > 0.01; };
  h.pose = (want, at, dt) => { // bend towards a pose, with the wrist at a place
    const k = dt === undefined ? 1 : 1 - Math.exp(-dt * 16); want.f.forEach((v, i) => { now.f[i] += (v - now.f[i]) * k; }); want.thumb.forEach((v, i) => { now.thumb[i] += (v - now.thumb[i]) * k; }); now.open += (want.open - now.open) * k;
    W.compose(at.position, at.quaternion, one); set('wrist', W);
    CHAINS.forEach((c, f) => { M.copy(W); c.forEach((n, i) => {
      M.multiply(h.local[n]); if (f === 0) { if (i === 0) M.multiply(turn(-now.thumb[1], now.thumb[0] * s * -1, 0)); else if (i < 3) M.multiply(turn(-now.thumb[2] * (i === 1 ? 0.7 : 1), 0, 0)); } else { const a = now.f[f - 1], spread = (f - 2.3) * now.open; if (i === 1) M.multiply(turn(-a * 0.95, spread * s, 0)); else if (i === 2) M.multiply(turn(-a * 1.15, 0, 0)); else if (i === 3) M.multiply(turn(-a * 0.7, 0, 0)); }
      set(n, M);
    }); }); show('pose', dt);
  };
  h.hold = (grip, want, dt) => { // round a controller: how far the thumb, index, middle, ring and little finger are pressed
    const k = dt === undefined ? 1 : 1 - Math.exp(-dt * 22); want.forEach((v, i) => { press[i] += (v - press[i]) * k; });
    for (const n in goal) { const [a, b] = held[side][n], i = n[0] === 't' ? 0 : n[0] === 'i' ? 1 : n[0] === 'm' ? 2 : n[0] === 'r' ? 3 : n[0] === 'p' ? 4 : -1, v = i < 0 ? press[2] : press[i], g = goal[n]; g.p.lerpVectors(a.p, b.p, v).applyQuaternion(grip.quaternion).add(grip.position); g.q.slerpQuaternions(a.q, b.q, v).premultiply(grip.quaternion); }
    show('hold', dt);
  };
  h.follow = (joints, dt) => { // bare hands: every joint where the headset sees it
    for (const n in goal) { const j = joints[n]; if (j && j.visible) { goal[n].p.copy(j.position); goal[n].q.copy(j.quaternion); } } show('follow', dt);
  };
  h.still = (dt) => { if (how) show(how, dt); };      // lost from sight for a moment: stay where it was
  // The forearm: from the wrist to where the elbow must be, given where the head is and which way the body faces
  const now3 = V(0, 0, 0); h.arm = (eye, facing, dt) => {
    q1.setFromAxisAngle(UP, facing); const shoulder = p1.set(-s * 0.17, -0.21, 0.05).applyQuaternion(q1).add(eye), to = shoulder.sub(wrist.position), far = Math.max(0.08, to.length()), dir = to.normalize(), L = Math.min(far, FORE + UPPER - 0.004), x = (FORE * FORE + L * L - UPPER * UPPER) / (2 * L), out = Math.sqrt(Math.max(0, FORE * FORE - x * x));
    const pole = p2.set(-s * 0.55, -1, 0.3).applyQuaternion(q1); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); const elbow = p3.copy(dir).multiplyScalar(x).addScaledVector(pole, out).normalize().applyQuaternion(q1.copy(wrist.quaternion).invert());
    const a = Math.min(1.05, BACK.angleTo(elbow) * 0.85); pole.crossVectors(BACK, elbow); if (pole.lengthSq() > 1e-8) pole.normalize().multiplyScalar(a); now3.lerp(pole, dt === undefined ? 1 : 1 - Math.exp(-dt * 14)); bend.value.copy(now3); h.bend = now3.length(); if (h.watch) h.watch.update(wrist, now3);
  };
  // Where finger and thumb meet when they close, seen from the controller
  { gripWrist(side, h.root.userData.w = { position: V(0, 0, 0), quaternion: new THREE.Quaternion() }); h.pose(POSES.pinch, h.root.userData.w); h.pinchAt = goal['index-finger-tip'].p.clone().lerp(goal['thumb-tip'].p, 0.5); h.pose(POSES.rest, h.root.userData.w); how = ''; }
  return h;
}
const T4 = new THREE.Matrix4(); function turn(a, b, c) { return T4.makeRotationFromEuler(E.set(a, b, c)); }
// Where the wrist sits when a controller is held
export function gripWrist(side, out) { out.position.copy(held[side].wrist[0].p); out.quaternion.copy(held[side].wrist[0].q); return out; }
