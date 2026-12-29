// The visitor's own hands. With bare hands they follow every finger; with controllers the fingers close as the buttons are pressed.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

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
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.52, specularIntensity: 0.6, sheen: 0.35, sheenRoughness: 0.5, sheenColor: 0xff9a78 });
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

const cuffs = {}; function cuff(side) { // a shirt cuff and a dark sleeve, so the wrist does not simply end
  if (!cuffs.shirt) { cuffs.shirt = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.85, side: THREE.DoubleSide }); cuffs.coat = new THREE.MeshStandardMaterial({ color: 0x17151a, roughness: 0.92, side: THREE.DoubleSide }); cuffs.gold = new THREE.MeshStandardMaterial({ color: 0xd9a748, metalness: 1, roughness: 0.3 }); lit.push(cuffs.shirt, cuffs.coat, cuffs.gold); }
  const g = new THREE.Group(), tube = (pts, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 36).rotateX(Math.PI / 2), m); o.scale.set(1.16, 0.84, 1); g.add(o); };
  tube([[0.0285, 0.05], [0.0305, 0.012], [0.0312, 0.008], [0.0325, 0.0085], [0.0335, 0.014], [0.035, 0.05]], cuffs.shirt); tube([[0.034, 0.05], [0.036, 0.03], [0.0375, 0.026], [0.0395, 0.028], [0.041, 0.05], [0.046, 0.13], [0.05, 0.2]], cuffs.coat);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 14, 10), cuffs.gold); b.scale.y = 0.5; b.position.set(side * 0.03, -0.0235, 0.046 + i * 0.013); g.add(b); } return g;
}

async function build(side) {
  const g = await loader.loadAsync('hands/' + side + '.glb'), root = g.scene; let mesh; root.traverse((o) => { if (o.isSkinnedMesh) mesh = o; }); mesh.frustumCulled = false; root.updateMatrixWorld(true);
  const bones = {}, bind = {}; for (const b of mesh.skeleton.bones) { bones[b.name] = b; bind[b.name] = b.matrix.clone(); }
  // Each joint as seen from the one before it
  const local = {}, wristInv = bind.wrist.clone().invert(); for (const c of CHAINS) c.forEach((n, i) => { local[n] = (i ? bind[c[i - 1]].clone().invert() : wristInv.clone()).multiply(bind[n]); });
  const inMesh = mesh.matrixWorld.clone().invert(), nails = CHAINS.map((c) => { const t = c[c.length - 1]; return inMesh.clone().multiply(bones[t].matrixWorld).invert(); }); mesh.material.dispose(); mesh.material = skin(nails);
  const sleeve = cuff(side === 'left' ? 1 : -1); root.add(sleeve); return { root, mesh, bones, local, sleeve, side };
}

const W = new THREE.Matrix4(), M = new THREE.Matrix4(), one = V(1, 1, 1), ts = V(0, 0, 0);
export async function makeHand(side) {
  const h = await build(side), s = side === 'left' ? 1 : -1, now = { f: [...POSES.rest.f], thumb: [...POSES.rest.thumb], open: 0.05 }; h.root.visible = false; h.sleeve.matrixAutoUpdate = false;
  const setBone = (n, m) => { const b = h.bones[n]; m.decompose(b.position, b.quaternion, ts); b.scale.set(1, 1, 1); };
  h.pose = (want, wrist, dt) => { // bend towards a pose, with the wrist at a place
    const k = dt === undefined ? 1 : 1 - Math.exp(-dt * 16); want.f.forEach((v, i) => { now.f[i] += (v - now.f[i]) * k; }); want.thumb.forEach((v, i) => { now.thumb[i] += (v - now.thumb[i]) * k; }); now.open += (want.open - now.open) * k;
    W.compose(wrist.position, wrist.quaternion, one); setBone('wrist', W); h.sleeve.matrix.copy(W); h.sleeve.matrixWorldNeedsUpdate = true;
    CHAINS.forEach((c, f) => { M.copy(W); c.forEach((n, i) => {
      M.multiply(h.local[n]); if (f === 0) { if (i === 0) M.multiply(turn(-now.thumb[1], now.thumb[0] * s * -1, 0)); else if (i < 3) M.multiply(turn(-now.thumb[2] * (i === 1 ? 0.7 : 1), 0, 0)); } else { const a = now.f[f - 1], spread = (f - 2.3) * now.open; if (i === 1) M.multiply(turn(-a * 0.95, spread * s, 0)); else if (i === 2) M.multiply(turn(-a * 1.15, 0, 0)); else if (i === 3) M.multiply(turn(-a * 0.7, 0, 0)); }
      setBone(n, M);
    }); });
  };
  h.follow = (joints) => { // bare hands: every joint where the headset sees it
    for (const n in h.bones) { const j = joints[n]; if (j && j.visible) { h.bones[n].position.copy(j.position); h.bones[n].quaternion.copy(j.quaternion); } } const w = joints.wrist; if (w) { h.sleeve.matrix.compose(w.position, w.quaternion, one); h.sleeve.matrixWorldNeedsUpdate = true; }
  };
  return h;
}
const T4 = new THREE.Matrix4(); function turn(a, b, c) { return T4.makeRotationFromEuler(E.set(a, b, c)); }
// Where the wrist sits when a controller is held: the palm around its handle, back of the hand outwards.
export function gripWrist(side, out) {
  const s = side === 'left' ? -1 : 1, X = V(0, 0, s), Y = V(s, 0, 0), Z = V(0, 1, 0); out.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0, 0))); out.position.set(s * 0.028, 0.078, 0.012); return out;
}
