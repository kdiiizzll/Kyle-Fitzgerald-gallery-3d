// The visitor's own hands. With bare hands they follow every finger; with controllers the fingers close as the buttons are pressed.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HOLD } from './holdposes.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TONE = '#c8936c';      // a middle skin tone
const shared = { uSkin: { value: new THREE.Color(TONE) } }, lit = [];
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
const loader = new GLTFLoader(), E = new THREE.Euler();

function skin(nails) { // skin with knuckle creases, soft veins and real fingernails, all worked out on the hand at rest
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.52, specularIntensity: 0.6, sheen: 0.35, sheenRoughness: 0.5, sheenColor: 0xff9a78, transparent: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uNail: { value: nails } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest, vRestN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vRestN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest, vRestN; uniform vec3 uSkin; uniform mat4 uNail[5]; float nailK = 0.0;
      float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float ns(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 sk = uSkin; float blot = ns(vRest * 90.0) * 0.6 + ns(vRest * 260.0) * 0.4; sk *= 0.93 + 0.14 * blot; float tipK = 0.0, crease = 0.0, rim = 0.0, moon = 0.0, edge = 0.0;
      for (int i = 0; i < 5; i++) { vec3 q = (uNail[i] * vec4(vRest, 1.0)).xyz; float w = i == 0 ? 0.0068 : (i == 4 ? 0.0044 : 0.0053), l = i == 0 ? 0.0078 : (i == 4 ? 0.0054 : 0.0064); if (abs(q.x) < 0.02 && abs(q.y) < 0.02 && q.z > -0.02 && q.z < 0.06) {
          tipK = max(tipK, 1.0 - smoothstep(-0.011, 0.012, q.z)); vec2 e = vec2(q.x / w, (q.z + (i == 0 ? 0.0004 : 0.0026)) / l); float d = pow(pow(abs(e.x), 3.2) + pow(abs(e.y), 3.2), 1.0 / 3.2), up = smoothstep(0.0008, 0.0026, q.y);
          float k = (1.0 - smoothstep(0.9, 1.0, d)) * up; nailK = max(nailK, k); rim = max(rim, (smoothstep(0.86, 1.0, d) - smoothstep(1.0, 1.2, d)) * up); moon = max(moon, k * (1.0 - smoothstep(0.24, 0.34, length(vec2(e.x * 0.8, e.y - 0.92))))); edge = max(edge, k * smoothstep(0.7, 0.8, -e.y));
          float c1 = abs(q.z - (i == 0 ? 0.0155 : 0.0125)); crease = max(crease, (1.0 - smoothstep(0.0, 0.004, c1)) * (0.4 + 0.6 * sin(q.z * 5200.0) * sin(q.z * 5200.0))); } }
      sk = mix(sk, sk * vec3(1.06, 0.83, 0.78), tipK * 0.45); sk = mix(sk, sk * vec3(0.84, 0.7, 0.66), crease * 0.4); vec3 nl = mix(uSkin, vec3(0.93, 0.7, 0.64), 0.42); nl = mix(nl, vec3(0.95, 0.86, 0.8), moon * 0.6 + edge * 0.75); sk = mix(sk, nl, nailK); sk *= 1.0 - rim * 0.32;
      diffuseColor.rgb = sk;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor * (0.92 + 0.16 * blot), 0.24, nailK);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float hh = (ns(vRest * 620.0) * 0.5 + ns(vRest * 1500.0) * 0.3 + crease * -0.6) * 0.00016 * (1.0 - nailK) - rim * 0.0004; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float dt = dot(px, r1); vec3 gr = sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2); normal = normalize(abs(dt) * normal - gr); }`);
  };
  lit.push(m); return m;
}

// A shirt cuff and a dark sleeve. At the wrist it turns with the hand; further back it bends towards the elbow, and fades out before it gets there.
function cuff(side) {
  const bend = { value: V(0, 0, 0) }, mats = [], cloth = (o, fades) => { const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, transparent: true, forceSinglePass: true, ...o }); mats.push(m); lit.push(m); m.customProgramCacheKey = () => 'sleeve' + !!fades;
    m.onBeforeCompile = (s) => { s.uniforms.uBend = bend; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform vec3 uBend; varying float vBack;
      vec3 bent(vec3 p, float z) { float a = length(uBend); if (a < 0.0005) return p; vec3 k = uBend / a; a *= smoothstep(0.004, 0.085, z); return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1.0 - cos(a)); }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = bent(objectNormal, position.z);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = bent(transformed, position.z); vBack = position.z;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBack;'); if (fades) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= 1.0 - smoothstep(0.17, 0.245, vBack);'); };
    return m; };
  const shirt = cloth({ color: 0xf1ece2, roughness: 0.85 }), coat = cloth({ color: 0x17151a, roughness: 0.92 }, true), gold = cloth({ color: 0xd9a748, metalness: 1, roughness: 0.3 });
  const g = new THREE.Group(), tube = (pts, m, folds) => { const geo = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 40).rotateX(Math.PI / 2).scale(1.16, 0.84, 1);
    if (folds) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + 0.028 * THREE.MathUtils.smoothstep(z, 0.05, 0.12) * Math.sin(z * 150 + 1.6 * Math.sin(a) + 0.9 * Math.sin(2 * a + 1)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, z); } geo.computeVertexNormals(); }
    const o = new THREE.Mesh(geo, m); o.frustumCulled = false; g.add(o); };
  const long = []; for (let z = 0.05; z <= 0.2501; z += 0.0065) long.push([0.041 + (z - 0.05) * 0.062, z]);
  tube([[0.0285, 0.05], [0.0305, 0.012], [0.0312, 0.008], [0.0325, 0.0085], [0.0335, 0.014], [0.035, 0.05]], shirt); tube([[0.034, 0.05], [0.036, 0.03], [0.0375, 0.026], [0.0395, 0.028], ...long], coat, true);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 14, 10).scale(1, 0.5, 1).translate(side * 0.03, -0.0235, 0.046 + i * 0.013), gold); b.frustumCulled = false; g.add(b); }
  g.userData = { bend, mats }; return g;
}

async function build(side) {
  const g = await loader.loadAsync('hands/' + side + '.glb'), root = g.scene; let mesh; root.traverse((o) => { if (o.isSkinnedMesh) mesh = o; }); mesh.frustumCulled = false; root.updateMatrixWorld(true);
  const bones = {}, bind = {}; for (const b of mesh.skeleton.bones) { bones[b.name] = b; bind[b.name] = b.matrix.clone(); }
  // Each joint as seen from the one before it
  const local = {}, wristInv = bind.wrist.clone().invert(); for (const c of CHAINS) c.forEach((n, i) => { local[n] = (i ? bind[c[i - 1]].clone().invert() : wristInv.clone()).multiply(bind[n]); });
  const inMesh = mesh.matrixWorld.clone().invert(), nails = CHAINS.map((c) => { const t = c[c.length - 1]; return inMesh.clone().multiply(bones[t].matrixWorld).invert(); }); mesh.material.dispose(); mesh.material = skin(nails);
  mesh.material.customProgramCacheKey = () => 'skin'; const sleeve = cuff(side === 'left' ? 1 : -1); root.add(sleeve); return { root, mesh, bones, local, sleeve, side };
}

const W = new THREE.Matrix4(), M = new THREE.Matrix4(), one = V(1, 1, 1), ts = V(0, 0, 0), p1 = V(0, 0, 0), p2 = V(0, 0, 0), p3 = V(0, 0, 0), q1 = new THREE.Quaternion(), UP = V(0, 1, 0), BACK = V(0, 0, 1);
const FORE = 0.255, UPPER = 0.29;                 // from wrist to elbow, and from elbow to shoulder
const held = {}; for (const side of ['left', 'right']) { const s = side === 'left' ? -1 : 1; held[side] = {}; for (const n in HOLD) held[side][n] = HOLD[n].map(([x, y, z, a, b, c, d]) => ({ p: V(x * s, y, z), q: new THREE.Quaternion(a, b * s, c * s, d) })); }
export async function makeHand(side) {
  const h = await build(side), s = side === 'left' ? 1 : -1, now = { f: [...POSES.rest.f], thumb: [...POSES.rest.thumb], open: 0.05 }, press = [0, 0, 0, 0, 0]; h.root.visible = false; h.sleeve.matrixAutoUpdate = false;
  // Every way of moving the hand sets goals; what is shown glides from one way to the next, so changing from controller to bare hand never jumps.
  const goal = {}, was = {}; for (const n in h.bones) { goal[n] = { p: V(0, 0, 0), q: new THREE.Quaternion() }; was[n] = { p: V(0, 0, 0), q: new THREE.Quaternion() }; }
  let how = '', t = 1; const set = (n, m) => m.decompose(goal[n].p, goal[n].q, ts), wrist = h.bones.wrist, { bend, mats } = h.sleeve.userData; mats.push(h.mesh.material); h.alpha = 0;
  function show(kind, dt) {
    if (kind !== how) { if (how && h.alpha > 0.05 && dt !== undefined) { for (const n in goal) { was[n].p.copy(h.bones[n].position); was[n].q.copy(h.bones[n].quaternion); } t = 0; } else t = 1; how = kind; }
    t = dt === undefined ? 1 : Math.min(1, t + dt / 0.24); const k = t * t * (3 - 2 * t); for (const n in goal) { const b = h.bones[n], g = goal[n]; if (k === 1) { b.position.copy(g.p); b.quaternion.copy(g.q); } else { b.position.copy(was[n].p).lerp(g.p, k); b.quaternion.copy(was[n].q).slerp(g.q, k); } b.scale.set(1, 1, 1); }
    h.sleeve.matrix.compose(wrist.position, wrist.quaternion, one); h.sleeve.matrixWorldNeedsUpdate = true;
  }
  h.fade = (on, dt) => { h.alpha = THREE.MathUtils.clamp(h.alpha + (on ? dt : -dt) / 0.2, 0, 1); for (const m of mats) m.opacity = h.alpha; h.root.visible = h.alpha > 0.01; };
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
    const a = Math.min(1.05, BACK.angleTo(elbow) * 0.85); pole.crossVectors(BACK, elbow); if (pole.lengthSq() > 1e-8) pole.normalize().multiplyScalar(a); now3.lerp(pole, dt === undefined ? 1 : 1 - Math.exp(-dt * 14)); bend.value.copy(now3); h.bend = now3.length();
  };
  // Where finger and thumb meet when they close, seen from the controller
  { gripWrist(side, h.root.userData.w = { position: V(0, 0, 0), quaternion: new THREE.Quaternion() }); h.pose(POSES.pinch, h.root.userData.w); h.pinchAt = goal['index-finger-tip'].p.clone().lerp(goal['thumb-tip'].p, 0.5); h.pose(POSES.rest, h.root.userData.w); how = ''; }
  return h;
}
const T4 = new THREE.Matrix4(); function turn(a, b, c) { return T4.makeRotationFromEuler(E.set(a, b, c)); }
// Where the wrist sits when a controller is held
export function gripWrist(side, out) { out.position.copy(held[side].wrist[0].p); out.quaternion.copy(held[side].wrist[0].q); return out; }
