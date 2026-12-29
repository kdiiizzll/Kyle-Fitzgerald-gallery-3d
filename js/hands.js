// The visitor's own hands. With bare hands they follow every finger; with controllers the fingers close as the buttons are pressed.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HOLD } from './holdposes.js';
import { shapeHand, paintSkin, skin, carry, BENT, FORE } from './skin.js';
import { makeWatch } from './watch.js';
import { penHold } from './guestbook.js';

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
  write: { f: [0.6, 0.72, 0.98, 1.1], thumb: [0.14, 0.33, 0.6], open: 0 },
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

// A shirt cuff and the sleeve of a dark jacket, past the elbow and on towards the shoulder, where it fades out beside the visitor's own.
function cuff(side, bend, elbow, back) { // back: how far up the arm the cuff has slipped
  const mats = [], cloth = (o, coat) => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, transparent: true, forceSinglePass: true, ...o }); mats.push(m); lit.push(m); m.customProgramCacheKey = () => 'sleeve' + !!coat;
    m.onBeforeCompile = (s) => { s.uniforms.uBend = bend; s.uniforms.uElbow = elbow; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vArm; ${BENT}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = bent(objectNormal, position.z, 0.0);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = bent(transformed, position.z, 1.0); vArm = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vArm;');
      if (coat) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.a *= 1.0 - smoothstep(${(FORE + 0.15).toFixed(3)}, ${(FORE + 0.27).toFixed(3)}, vArm.z);
        { float a = atan(vArm.y, vArm.x) * 0.045, wide = max(fwidth(a), fwidth(vArm.z)) * 900.0, twill = sin((a + vArm.z) * 2800.0) * (1.0 - smoothstep(0.5, 1.6, wide * 3.1)); diffuseColor.rgb *= 1.0 + 0.16 * twill; }`); };
    return m; };
  const shirt = cloth({ color: 0xf1ece2, roughness: 0.85 }), coat = cloth({ color: 0x2b2d3a, roughness: 0.82 }, true), gold = cloth({ color: 0xd9a748, metalness: 1, roughness: 0.3 }), ss = THREE.MathUtils.smoothstep;
  const g = new THREE.Group(), tube = (pts, m, folds) => { const geo = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), folds ? 56 : 40).rotateX(Math.PI / 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { // oval at the wrist, rounder further up; soft folds in the cloth, most of them at the elbow
      const z = p.getZ(i), r = ss(z, back + 0.05, FORE), a = Math.atan2(p.getY(i), p.getX(i)); let k = 1; if (folds) { const lower = ss(z, back + 0.06, back + 0.13) * 0.016, near = Math.exp(-(((z - FORE) / 0.075) ** 2)) * 0.036; k += lower * Math.sin(z * 118 + 1.9 * Math.sin(a + 0.6) + 1.1 * Math.sin(2 * a + 1)) + near * Math.sin(z * 205 + 1.3 * Math.sin(a) + 0.8 * Math.sin(3 * a + 2)) + lower * 0.7 * Math.sin(3 * a + z * 31); }
      p.setXY(i, p.getX(i) * (1.16 - 0.14 * r) * k, p.getY(i) * (0.9 + 0.1 * r) * k); }
    geo.computeVertexNormals(); { const n = geo.attributes.normal, row = pts.length, last = p.count - row; for (let j = 0; j < row; j++) { const x = n.getX(j) + n.getX(last + j), y = n.getY(j) + n.getY(last + j), z = n.getZ(j) + n.getZ(last + j), l = Math.hypot(x, y, z) || 1; n.setXYZ(j, x / l, y / l, z / l); n.setXYZ(last + j, x / l, y / l, z / l); } }
    { const ix = [...geo.index.array], t = []; for (let i = 0; i < ix.length; i += 3) t.push([ix[i], ix[i + 1], ix[i + 2], p.getZ(ix[i]) + p.getZ(ix[i + 1]) + p.getZ(ix[i + 2])]); t.sort((a, b) => a[3] - b[3]); geo.setIndex(t.flatMap((q) => q.slice(0, 3))); }      // drawn from the hand upwards, so that the part that fades never hides the forearm
    const o = new THREE.Mesh(geo, m); o.frustumCulled = false; g.add(o); };
  const long = [], from = back + 0.05; for (let z = from; z <= FORE + 0.275; z += 0.0062) long.push([0.041 + 0.0135 * ss(z, from, FORE) + 0.007 * ss(z, FORE, FORE + 0.17), z]);
  tube([[0.0285, 0.05], [0.0305, 0.012], [0.0312, 0.008], [0.0325, 0.0085], [0.0335, 0.014], [0.035, 0.05]].map(([r, z]) => [r, z + back]), shirt); tube([...[[0.034, 0.05], [0.036, 0.03], [0.0375, 0.026], [0.0395, 0.028]].map(([r, z]) => [r, z + back]), ...long], coat, true);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 14, 10).scale(1, 0.5, 1).translate(side * 0.03, -0.0262, back + 0.046 + i * 0.013), gold); b.frustumCulled = false; g.add(b); }
  g.userData = { mats }; return g;
}

const pair = {};
async function build(side, renderer) {
  const g = await loader.loadAsync('hands/' + side + '.glb'), root = g.scene; let mesh; root.traverse((o) => { if (o.isSkinnedMesh) mesh = o; }); mesh.frustumCulled = false; root.updateMatrixWorld(true);
  const bones = {}, bind = {}; for (const b of mesh.skeleton.bones) { bones[b.name] = b; bind[b.name] = b.matrix.clone(); }
  // Each joint as seen from the one before it
  const local = {}, wristInv = bind.wrist.clone().invert(); for (const c of CHAINS) c.forEach((n, i) => { local[n] = (i ? bind[c[i - 1]].clone().invert() : wristInv.clone()).multiply(bind[n]); });
  // The skin is measured from the wrist, made rounder, and carried on up the arm
  const s = side === 'left' ? 1 : -1, bend = { value: V(0, 0, 0) }, elbow = { value: V(0, 0, 0) }, home = mesh.matrixWorld.clone().invert().multiply(bones.wrist.matrixWorld), old = mesh.geometry; mesh.geometry = shapeHand(old, home.clone().invert(), mesh.skeleton.bones.indexOf(bones.wrist), s); old.dispose(); mesh.material.dispose(); mesh.material = skin(bend); lit.push(mesh.material); mesh.bindMatrix.copy(home);
  pair[side] = mesh.geometry; if (s > 0) { const at = bones.wrist.matrixWorld.clone(); pair.joints = CHAINS.flat().map((n) => at.clone().invert().multiply(bones[n].matrixWorld).invert()); } if (pair.left && pair.right) paintSkin(renderer, pair.left, pair.right, pair.joints);
  const sleeve = cuff(s, bend, elbow, s > 0 ? 0.072 : 0.012); root.add(sleeve); return { root, mesh, bones, local, sleeve, side, bend, elbow };
}

const W = new THREE.Matrix4(), M = new THREE.Matrix4(), one = V(1, 1, 1), ts = V(0, 0, 0), q1 = new THREE.Quaternion(), UP = V(0, 1, 0), BACK = V(0, 0, 1), rad = Math.PI / 180;
const UPPER = 0.29;                 // from elbow to shoulder
// How far a wrist bends: towards the back of the hand, towards the palm, towards the thumb, towards the little finger
const LIMIT = { back: 52 * rad, palm: 52 * rad, thumb: 16 * rad, little: 27 * rad };
const shoulder = V(0, 0, 0), axis = V(0, 0, 0), side1 = V(0, 0, 0), side2 = V(0, 0, 0), dir = V(0, 0, 0), want = V(0, 0, 0), seen = V(0, 0, 0), qi = new THREE.Quaternion(), qf = new THREE.Quaternion(), strain = [0, 0, 0];
function strained(d, s) { // d: from the wrist to the elbow, as seen from the hand
  const up = Math.atan2(d.y, Math.hypot(d.x, d.z) * Math.sign(d.z || 1)), over = Math.atan2(d.x * s, Math.hypot(d.y, d.z)); strain[0] = up; strain[1] = over; strain[2] = Math.hypot(up / (up > 0 ? LIMIT.back : LIMIT.palm), over / (over > 0 ? LIMIT.thumb : LIMIT.little)); return strain[2];
}
const held = {}; for (const side of ['left', 'right']) { const s = side === 'left' ? -1 : 1; held[side] = {}; for (const n in HOLD) held[side][n] = HOLD[n].map(([x, y, z, a, b, c, d]) => ({ p: V(x * s, y, z), q: new THREE.Quaternion(a, b * s, c * s, d) })); }
export async function makeHand(side, renderer) {
  const h = await build(side, renderer), s = side === 'left' ? 1 : -1, now = { f: [...POSES.rest.f], thumb: [...POSES.rest.thumb], open: 0.05 }, press = [0, 0, 0, 0, 0]; h.root.visible = false; h.sleeve.matrixAutoUpdate = false;
  // Every way of moving the hand sets goals; what is shown glides from one way to the next, so changing from controller to bare hand never jumps.
  const bend = h.bend, elbow = h.elbow, goal = {}, was = {}; for (const n in h.bones) { goal[n] = { p: V(0, 0, 0), q: new THREE.Quaternion() }; was[n] = { p: V(0, 0, 0), q: new THREE.Quaternion() }; }
  let how = '', t = 1; const set = (n, m) => m.decompose(goal[n].p, goal[n].q, ts), wrist = h.bones.wrist, { mats } = h.sleeve.userData; mats.push(h.mesh.material); h.alpha = 0; if (side === 'left') { h.watch = makeWatch((m) => lit.push(m), mats); h.root.add(h.watch.group); }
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
  // The arm. The elbow swings round the line from shoulder to wrist until the wrist is at ease, as a real one does; what is left over bends the wrist, never further than a wrist goes.
  const arc = V(0, 0, 0), fold = V(0, 0, 0); let swing = null; h.bendNow = arc; h.elbowAt = V(0, 0, 0);
  h.arm = (eye, facing, dt) => {
    q1.setFromAxisAngle(UP, facing); shoulder.set(-s * 0.18, -0.23, 0.09).applyQuaternion(q1).add(eye); axis.copy(shoulder).sub(wrist.position); const far = Math.max(0.05, axis.length()); axis.divideScalar(far); qi.copy(wrist.quaternion).invert();
    const L = THREE.MathUtils.clamp(far, UPPER - FORE + 0.03, FORE + UPPER - 0.003), x = (FORE * FORE + L * L - UPPER * UPPER) / (2 * L), out = Math.sqrt(Math.max(0, FORE * FORE - x * x)) / FORE, along = x / FORE;
    side1.set(-s * 0.6, -1, 0.25).applyQuaternion(q1); side1.addScaledVector(axis, -side1.dot(axis)).normalize(); side2.crossVectors(axis, side1);      // hanging down and a little out: where an elbow likes to be
    const cost = (a) => { dir.copy(axis).multiplyScalar(along).addScaledVector(side1, Math.cos(a) * out).addScaledVector(side2, Math.sin(a) * out); seen.copy(dir).multiplyScalar(FORE).add(wrist.position).sub(shoulder); const inward = seen.applyQuaternion(qf.copy(q1).invert()).x * s, high = seen.y; const k = strained(seen.copy(dir).applyQuaternion(qi), s);
      return 2.6 * k * k + 0.5 * (1 - Math.cos(a)) + 60 * Math.max(0, inward - 0.03) ** 2 + 14 * Math.max(0, high) ** 2 + (swing === null ? 0 : 0.12 * (1 - Math.cos(a - swing))); };
    let best = 0, low = Infinity; for (let i = -12; i < 12; i++) { const a = i * Math.PI / 12, c = cost(a); if (c < low) { low = c; best = a; } } for (let w = Math.PI / 24; w > 0.004; w /= 2) for (const a of [best - w, best + w]) { const c = cost(a); if (c < low) { low = c; best = a; } }
    if (swing === null || dt === undefined) swing = best; else { const d = Math.atan2(Math.sin(best - swing), Math.cos(best - swing)); swing += d * (1 - Math.exp(-dt * 8)); }
    cost(swing); const k = strain[2], soft = k > 1e-4 ? Math.tanh(k * 0.62) / k : 0.62, up = strain[0] * soft, over = strain[1] * soft * s; want.set(Math.sin(over), Math.sin(up) * Math.cos(over), Math.cos(up) * Math.cos(over));      // from the wrist to the elbow, as seen from the hand
    const a = BACK.angleTo(want), ease = dt === undefined ? 1 : 1 - Math.exp(-dt * 18); seen.crossVectors(BACK, want); if (seen.lengthSq() > 1e-9) seen.normalize().multiplyScalar(a); arc.lerp(seen, ease); bend.value.copy(arc); h.bend = arc.length();
    // From the elbow on towards the shoulder
    carry(arc, FORE, M).decompose(seen, qf, ts); h.elbowAt.copy(seen).applyQuaternion(wrist.quaternion).add(wrist.position); dir.copy(shoulder).sub(h.elbowAt).normalize().applyQuaternion(qi).applyQuaternion(qf.invert()); const b = Math.min(2.35, BACK.angleTo(dir)); seen.crossVectors(BACK, dir); if (seen.lengthSq() > 1e-9) seen.normalize().multiplyScalar(b); fold.lerp(seen, ease); elbow.value.copy(fold);
    if (h.watch) h.watch.update(wrist, arc, eye, dt);
  };
  h.foreDir = (o) => o.copy(h.elbowAt).sub(wrist.position).normalize();
  // Where finger and thumb meet when they close, seen from the controller
  { gripWrist(side, h.root.userData.w = { position: V(0, 0, 0), quaternion: new THREE.Quaternion() }); h.pose(POSES.pinch, h.root.userData.w); h.pinchAt = goal['index-finger-tip'].p.clone().lerp(goal['thumb-tip'].p, 0.5); h.pose(POSES.write, { position: V(0, 0, 0), quaternion: new THREE.Quaternion() }); h.penHold = penHold(goal['index-finger-tip'].p.clone().lerp(goal['thumb-tip'].p, 0.5), goal['index-finger-phalanx-proximal'].p); h.pose(POSES.rest, h.root.userData.w); how = ''; }
  return h;
}
const T4 = new THREE.Matrix4(); function turn(a, b, c) { return T4.makeRotationFromEuler(E.set(a, b, c)); }
// Where the wrist sits when a controller is held
export function gripWrist(side, out) { out.position.copy(held[side].wrist[0].p); out.quaternion.copy(held[side].wrist[0].q); return out; }
