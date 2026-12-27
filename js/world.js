// The gallery building: an entrance hall, the Rotunda, the Royal Hall and the Judgement Room, joined by passages.
// Light is worked out once when the page loads and stored in the walls, so the headset has very little to do per frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nameplate, sign, board, plan, backLabel, FRAME_STYLES, frameFinish, glow, softShadow } from './painters.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
export const house = { value: 1 };          // house lights: 1 up, near 0 down; picture lights always stay on

// ---------- The collection ----------
const W = {
  dame: { title: 'La Dame de Fer', src: 'la-dame-de-fer.jpg', w: 1538, h: 2048, scale: 1.4 },
  joseph: { title: "Joseph's First Message", src: 'josephs-first-message.jpg', w: 1792, h: 1008 },
  peace: { title: 'Peace, Be Still', src: 'peace-be-still.jpg', w: 1792, h: 1008 },
  sermon: { title: 'The Sermon on the Mount', src: 'the-sermon-on-the-mount.jpg', w: 1728, h: 1152 },
  savior: { title: 'The Savior', src: 'the-savior.jpg', w: 1792, h: 1008 },
  judgeP: { title: 'Final Judgement', src: 'final-judgement-portrait.jpg', w: 1008, h: 1792 },
  judgeL: { title: 'Final Judgement', src: 'final-judgement-landscape.jpg', w: 1792, h: 1008 },
  kneeL: { title: 'Every Knee Shall Bow', src: 'every-knee-landscape.jpg', w: 1792, h: 1008 },
  kneeP: { title: 'Every Knee Shall Bow', src: 'every-knee-portrait.jpg', w: 1008, h: 1792 },
  pont: { title: "Le Cadenas de l'Amour", src: 'pont-des-amours.jpg', w: 958, h: 1022 },
  entrance: { title: 'Grand Entrance', src: 'the-savior-back.jpg', w: 1792, h: 1008 }
};
// Quarter by quarter round the Rotunda. Angle 0 is the entrance (south), a quarter turn is the Royal Hall (east),
// half is La Dame de Fer (north), three quarters is the Judgement Room (west).
const QUARTERS = [
  [0, 0.5, ['savior', 'sermon'], true, true],
  [0.5, 1, ['peace', 'judgeP', 'joseph'], true, false],
  [1, 1.5, ['judgeL', 'kneeP', 'pont'], false, true],
  [1.5, 2, ['kneeL', 'entrance'], true, true]
];

// ---------- Plan (metres) ----------
const RW = 11, RH = 6.8, DOOR = 1.3, DOOR_H = 3.2, DA = Math.asin(DOOR / RW), RE = 9;
const ENTRY = { a: 0, hw: 3.6, z1: 20.5, h: 5 };
const HALL = { a: PI / 2, hw: 5.5, z1: 36, h: 5.2 };
const JUDGE = { a: 1.5 * PI, hw: 5, z1: 19, h: 5.6 };
const Z0 = 14;                               // where the outer rooms begin, measured from the Rotunda's centre
export const START = { x: 0, z: 18.6, yaw: 0 };

const obstacles = [];
const toLocal = (a, x, z) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
export function inside(x, z, m = 0.3) {
  if (Math.hypot(x, z) < RW - m) return true;
  for (const r of [ENTRY, HALL, JUDGE]) {
    const [lx, lz] = toLocal(r.a, x, z), ax = Math.abs(lx);
    if (ax < DOOR - m && lz > RW - 0.6 && lz < Z0 + 0.6) return true;
    if (ax < r.hw - m && lz > Z0 + m && lz < (r === JUDGE ? r.z1 + 0.01 : r.z1 - m)) return true;
    if (r === JUDGE && lz >= r.z1 && Math.hypot(lx, lz - r.z1) < r.hw - m) return true;
  }
  return false;
}
export function walkable(x, z, m = 0.28) {
  if (!inside(x, z, m)) return false;
  for (const o of obstacles) {
    if (o.r) { if (Math.hypot(x - o.x, z - o.z) < o.r + m) return false; continue; }
    const [lx, lz] = toLocal(o.a, x - o.x, z - o.z);
    if (Math.abs(lx) < o.hw + m && lz > o.back - m && lz < o.front + m) return false;
  }
  return true;
}

export async function buildWorld(renderer, scene, onProgress) {
  const manager = new THREE.LoadingManager();
  manager.onProgress = (u, n, total) => onProgress(n / total);
  const loader = new THREE.TextureLoader(manager);
  const image = (src, repeat) => loader.loadAsync(src).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
  const T = {}, jobs = [];
  for (const n of ['dome', 'sky-1', 'sky-2', 'sky-3', 'window', 'granite', 'flagstones', 'plaster', 'parquet', 'mirror', 'fresco', 'carpet', 'stone', 'damask', 'walnut', 'oldwood']) jobs.push(image('tex/' + n + '.jpg', true).then((t) => { T[n] = t; }));
  for (const w of Object.values(W)) jobs.push(image('art/' + w.src).then((t) => { t.anisotropy = 16; w.tex = t; }));
  jobs.push(document.fonts.load('600 40px "Cormorant Garamond"'), document.fonts.load('700 40px "Cormorant Garamond"'), document.fonts.load('italic 500 40px "Cormorant Garamond"'), document.fonts.load('400 40px "Jost"'));
  await Promise.all(jobs.map((j, i) => i < 27 ? j : j.catch(() => {})));

  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromEquirectangular(glow()).texture;

  // ---------- Materials: ordinary ones, with the stored light multiplied in ----------
  function lit(mat, flat) {
    mat.userData.flat = flat;
    mat.onBeforeCompile = (s) => {
      s.uniforms.uHouse = house;
      s.vertexShader = 'attribute vec3 aHouse;\nattribute vec3 aPic;\nvarying vec3 vHouse;\nvarying vec3 vPic;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHouse = aHouse; vPic = aPic;');
      s.fragmentShader = 'uniform float uHouse;\nvarying vec3 vHouse;\nvarying vec3 vPic;\n' + (mat.isMeshBasicMaterial
        ? s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vHouse * uHouse + vPic;')
        : s.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\nvec3 stored = vHouse * uHouse + vPic;\nreflectedLight.indirectDiffuse = diffuseColor.rgb * (1.0 - metalnessFactor) * stored;\nreflectedLight.indirectSpecular *= clamp(dot(stored, vec3(0.45)) + 0.12, 0.0, 1.5);'));
    };
    mat.customProgramCacheKey = () => 'stored-light-' + mat.type;
    return mat;
  }
  const flatMat = (o, f) => lit(new THREE.MeshBasicMaterial(o), f);
  const shiny = (o) => lit(new THREE.MeshStandardMaterial(o));
  const D2 = { side: THREE.DoubleSide };
  const M = {
    plaster: flatMat({ map: T.plaster, ...D2 }), damask: flatMat({ map: T.damask, ...D2 }),
    flag: flatMat({ map: T.flagstones }), stone: flatMat({ map: T.stone, color: 0xffffff }), granite: flatMat({ map: T.granite }),
    parquet: shiny({ map: T.parquet, roughness: 0.42, metalness: 0 }), carpet: flatMat({ map: T.carpet, color: 0xb9a9a4 }),
    walnut: flatMat({ map: T.walnut }), oldwood: flatMat({ map: T.oldwood }),
    trim: flatMat({ color: 0x5a4f43 }), ceiling: flatMat({ color: 0x3a2a1c, ...D2 }), cream: flatMat({ color: 0xc9bb9c, ...D2 }),
    dome: flatMat({ map: T.dome, ...D2 }, [0.95, 0.22]), fresco: flatMat({ map: T.fresco, ...D2 }, [0.85, 0.12]),
    sky1: flatMat({ map: T['sky-1'] }, [0.75, 0.2]), sky2: flatMat({ map: T['sky-2'] }, [0.75, 0.2]), sky3: flatMat({ map: T['sky-3'] }, [0.75, 0.2]),
    window: flatMat({ map: T.window }, [1.05, 0.3]), oculus: flatMat({ color: 0xcfd6d4 }, [1, 0.3]),
    redMarble: shiny({ color: 0x5a1712, roughness: 0.28 }), whiteMarble: shiny({ color: 0xb8ae9c, roughness: 0.3 }),
    velvet: flatMat({ color: 0x6a0f16 }), iron: flatMat({ color: 0x1d1a17 }), candle: flatMat({ color: 0xd9cdb2 }, [0.9, 0.5]),
    flame: flatMat({ color: 0xffd08a }, [1, 1]), dark: flatMat({ color: 0x241e18 }), linen: flatMat({ color: 0x9c8f78 }), pine: flatMat({ color: 0x9a7650 }),
    gold: shiny({ color: 0xf0bd5c, metalness: 1, roughness: 0.27, envMapIntensity: 1.5 }), gilt: shiny({ color: 0xc9964a, metalness: 0.9, roughness: 0.38, envMapIntensity: 1.25 }),
    brass: shiny({ color: 0xdcb466, metalness: 0.9, roughness: 0.3, envMapIntensity: 1.3 }), crystal: lit(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe9c0, emissiveIntensity: 0.75, roughness: 0.05 }), [1, 0.6]),
    jewel: shiny({ color: 0x8a0f1a, roughness: 0.1, metalness: 0.2 }), lacquer: flatMat({ color: 0x14100d })
  };
  const shadowMat = new THREE.MeshBasicMaterial({ map: softShadow(), transparent: true, depthWrite: false });
  const mirrorMat = lit(new THREE.MeshBasicMaterial({ map: T.mirror, combine: THREE.MixOperation, reflectivity: 0.72 }), [0.9, 0.25]);

  // ---------- Building kit ----------
  const buckets = new Map();
  function add(room, mat, geo, m4) {
    const g = geo.clone();
    if (m4) g.applyMatrix4(m4);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    const key = room + '|' + mat.uuid;
    if (!buckets.has(key)) buckets.set(key, { room, mat, geos: [] });
    buckets.get(key).geos.push(g);
  }
  const e = new THREE.Euler(), q = new THREE.Quaternion();
  const mx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), V(1, 1, 1));
  // A placer puts pieces relative to a frame of reference (a room, an easel, a chandelier).
  function placer(room, frame) {
    const p = (mat, geo, x, y, z, rx, ry, rz) => add(room, mat, geo, frame.clone().multiply(mx(x, y, z, rx, ry, rz)));
    p.box = (mat, w, h, d, x, y, z, rx, ry, rz) => p(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
    p.cyl = (mat, r1, r2, h, x, y, z, rx, ry, rz, seg = 14) => p(mat, new THREE.CylinderGeometry(r1, r2, h, seg), x, y, z, rx, ry, rz);
    p.ball = (mat, r, x, y, z) => p(mat, new THREE.SphereGeometry(r, 14, 10), x, y, z);
    p.ring = (mat, r, t, x, y, z, seg = 48) => p(mat, new THREE.TorusGeometry(r, t, 8, seg), x, y, z, PI / 2);
    p.beam = (mat, a, b, t, turn) => {
      const d = b.clone().sub(a), len = d.length(), g = new THREE.CylinderGeometry(t, t * 1.15, len, 10);
      if (turn) turnGrain(g, 0.3, len / 2);
      add(room, mat, g, frame.clone().multiply(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))));
    };
    p.shadow = (w, d, x, z, ry = 0, y = 0.012) => add(room, shadowMat, new THREE.PlaneGeometry(w, d), frame.clone().multiply(mx(x, y, z, 0, ry)).multiply(mx(0, 0, 0, -PI / 2)));
    p.sub = (x, y, z, ry = 0) => placer(room, frame.clone().multiply(mx(x, y, z, 0, ry)));
    p.frame = frame; p.room = room;
    return p;
  }
  function turnGrain(g, su, sv) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * sv, uv.getX(i) * su); }
  // A surface from a formula, cut finely enough to hold smooth light.
  function sheet(nu, nv, f) {
    const pos = [], nor = [], uv = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const r = f(i / nu, j / nv); pos.push(...r[0]); nor.push(...r[1]); uv.push(...r[2]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, d, a, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  const cuts = (len, step = 0.45) => Math.max(1, Math.round(len / step));
  // Flat wall from (x0,z0) to (x1,z1), facing (nx,nz). The texture's full height always spans 0..H, so panels line up.
  const wall = (x0, z0, x1, z1, y0, y1, H, nx, nz, uMetres, u0 = 0) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    return sheet(cuts(L), cuts(y1 - y0), (u, v) => { const y = y0 + (y1 - y0) * v; return [[x0 + (x1 - x0) * u, y, z0 + (z1 - z0) * u], [nx, 0, nz], [u0 + u * L / uMetres, y / H]]; });
  };
  const flat = (x0, x1, z0, z1, y, up, tile) => sheet(cuts(x1 - x0), cuts(z1 - z0), (u, v) => {
    const x = x0 + (x1 - x0) * u, z = up > 0 ? z1 + (z0 - z1) * v : z0 + (z1 - z0) * v; return [[x, y, z], [0, up, 0], [x / tile, z / tile]];
  });
  const disc = (r0, r1, a0, a1, cx, cz, y, up, tile) => sheet(cuts((a1 - a0) * r1), cuts(r1 - r0), (u, v) => {
    const a = a0 + (a1 - a0) * u, r = up > 0 ? r1 + (r0 - r1) * v : r0 + (r1 - r0) * v, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
    return [[x, y, z], [0, up, 0], [x / tile, z / tile]];
  });
  const halfMoon = (r) => { const g = new THREE.CircleGeometry(r, 40, 0, PI), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * r) + 0.5, p.getY(i) / r); return g; };

  // ---------- Lights to be stored ----------
  const lights = { entry: [], rotunda: [], hall: [], judge: [] };
  const ambient = { entry: [0.4, 0.34, 0.27], rotunda: [0.34, 0.29, 0.235], hall: [0.5, 0.44, 0.35], judge: [0.3, 0.24, 0.2] };
  const lamp = (room, p, c, reach, pic = 0) => lights[room].push({ p, c, reach, pic });
  const spot = (room, p, target, c, half, reach = 6) => lights[room].push({ p, c, reach, pic: 1, dir: target.clone().sub(p).normalize(), out: Math.cos(half), inn: Math.cos(half * 0.55) });
  const WARM = [1, 0.82, 0.58], PICTURE = [2.5, 2.1, 1.58];

  const paintings = [], switches = [], loose = [];
  const looseMesh = (room, geo, mat, m4) => { const m = new THREE.Mesh(geo, mat); m.applyMatrix4(m4); loose.push({ m, room }); return m; };
  function picture(room, tex, title, w, h, frame, distance) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
    m.applyMatrix4(frame); m.updateMatrixWorld();
    const n = V(0, 0, 1).transformDirection(m.matrixWorld), p = V(0, 0, 0).applyMatrix4(m.matrixWorld);
    m.userData.view = { x: p.x + n.x * distance, z: p.z + n.z * distance, yaw: Math.atan2(n.x, n.z) };
    m.userData.title = title;
    scene.add(m); paintings.push(m);
    return { n, p };
  }
  function signAt(p, title, sub, w, h, x, y, z, ry = 0) {
    p.box(M.lacquer, w, h, 0.05, x, y, z, 0, ry);
    for (const s of [-1, 1]) { p.sub(x, y, z, ry).box(M.gilt, w + 0.06, 0.03, 0.08, 0, s * (h / 2 + 0.01), 0); p.sub(x, y, z, ry).box(M.gilt, 0.03, h, 0.08, s * (w / 2 + 0.01), 0, 0); }
    looseMesh(p.room, new THREE.PlaneGeometry(w, h), flatMat({ map: sign(title, sub, w / h) }, [0.75, 0.35]), p.frame.clone().multiply(mx(x, y, z, 0, ry)).multiply(mx(0, 0, 0.027)));
  }
  function switchAt(p, x, y, z, ry) {
    const f = p.frame.clone().multiply(mx(x, y, z, 0, ry)), k = placer(p.room, f);
    k.box(M.brass, 0.1, 0.16, 0.012, 0, 0, 0.006);
    const lever = looseMesh(p.room, new THREE.BoxGeometry(0.022, 0.05, 0.03), M.whiteMarble, f.clone().multiply(mx(0, 0.02, 0.02)));
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.1), new THREE.MeshBasicMaterial({ visible: false }));
    hit.applyMatrix4(f); scene.add(hit); switches.push({ hit, lever, up: V(0, 0.04, 0) });
  }
  function sconce(p, x, y, z, ry) {
    const s = p.sub(x, y, z, ry);
    s.box(M.gilt, 0.14, 0.42, 0.03, 0, 0, 0.015);
    for (const k of [-1, 1]) {
      s.beam(M.gilt, V(0, -0.1, 0.03), V(k * 0.13, -0.05, 0.2), 0.012);
      s.cyl(M.gilt, 0.05, 0.025, 0.04, k * 0.13, -0.03, 0.2);
      s.cyl(M.candle, 0.018, 0.018, 0.16, k * 0.13, 0.07, 0.2, 0, 0, 0, 8);
      const f = new THREE.SphereGeometry(0.02, 8, 6); f.scale(1, 2, 1); s(M.flame, f, k * 0.13, 0.19, 0.2);
    }
    lamp(p.room, V(0, 0.25, 0.45).applyMatrix4(s.frame), [0.75, 0.52, 0.28], 1.3, 0.35);
  }

  // ---------- The Rotunda ----------
  const rot = placer('rotunda', mx());
  rot(M.flag, disc(0.01, 7.6, 0, 2 * PI, 0, 0, 0, 1, 3.5));
  rot(M.brass, disc(7.6, 7.68, 0, 2 * PI, 0, 0, 0, 1, 1));
  rot(M.granite, disc(7.68, RW, 0, 2 * PI, 0, 0, 0, 1, 2.4));
  const curve = (a0, a1, y0, y1) => sheet(cuts((a1 - a0) * RW, 0.35), cuts(y1 - y0, 0.35), (u, v) => {
    const a = a0 + (a1 - a0) * u, y = y0 + (y1 - y0) * v; return [[Math.sin(a) * RW, y, Math.cos(a) * RW], [-Math.sin(a), 0, -Math.cos(a)], [a / (2 * PI) * 14, y / RH]];
  });
  rot(M.plaster, curve(DA, PI / 2 - DA, 0, RH));
  rot(M.plaster, curve(PI / 2 + DA, 1.5 * PI - DA, 0, RH));
  rot(M.plaster, curve(1.5 * PI + DA, 2 * PI - DA, 0, RH));
  for (const a of [0, PI / 2, 1.5 * PI]) rot(M.plaster, curve(a - DA, a + DA, DOOR_H, RH));
  rot(M.dome, sheet(96, 24, (u, v) => {
    const a = u * 2 * PI, t = PI / 2 - v * (PI / 2 - 0.11), s = Math.sin(t);
    return [[Math.sin(a) * RW * s, RH + RW * Math.cos(t), Math.cos(a) * RW * s], [-Math.sin(a) * s, -Math.cos(t), -Math.cos(a) * s], [u, v]];
  }));
  rot(M.oculus, disc(0.01, 1.3, 0, 2 * PI, 0, 0, RH + RW * Math.cos(0.11), -1, 1));
  rot.ring(M.gold, 1.22, 0.09, 0, RH + RW * Math.cos(0.11) - 0.03, 0, 64);
  rot.ring(M.gold, RW - 0.1, 0.17, 0, RH - 0.05, 0, 128);
  rot.ring(M.gilt, RW - 0.06, 0.09, 0, RH - 0.42, 0, 128);

  const between = [];
  const paintSize = (w) => { const r = w.w / w.h, H = Math.min(Math.sqrt(4.2 / r), 2.8) * (w.scale || 1); return [H * r, H]; };
  let styleIndex = 0;
  function easel(work, a) {
    const st = FRAME_STYLES[styleIndex++ % FRAME_STYLES.length], F = st.width, [w, h] = paintSize(work);
    const bottom = Math.max(0.92, 1.72 - h / 2), cy = bottom + h / 2, fb = bottom - F, top = bottom + h + F;
    const g = placer('rotunda', mx(Math.sin(a) * RE, 0, Math.cos(a) * RE, 0, a + PI));
    const { p, n } = picture('rotunda', work.tex, work.title, w, h, g.frame.clone().multiply(mx(0, cy, 0.03)), Math.max(2.3, h * 1.15, w * 0.95));
    g.box(M.dark, w, h, 0.05, 0, cy, 0);
    // Bevelled frame and the thin slip inside it.
    const loop = (ow, oh, iw, ih) => { const s = new THREE.Shape([[-ow, -oh], [ow, -oh], [ow, oh], [-ow, oh]].map((c) => new THREE.Vector2(...c))); s.holes.push(new THREE.Path([[-iw, -ih], [-iw, ih], [iw, ih], [iw, -ih]].map((c) => new THREE.Vector2(...c)))); return s; };
    const bv = st.bevel, fg = new THREE.ExtrudeGeometry(loop(w / 2 + F - bv, h / 2 + F - bv, w / 2 + bv, h / 2 + bv), { depth: 0.05, bevelThickness: bv, bevelSize: bv, bevelSegments: 4, curveSegments: 1 });
    const fp = fg.attributes.position, fu = fg.attributes.uv;
    for (let i = 0; i < fp.count; i++) fu.setXY(i, fp.getX(i) / (w + 2 * F) + 0.5, fp.getY(i) / (h + 2 * F) + 0.5);
    g(shiny({ map: frameFinish(st, w, h), roughness: st.rough, metalness: st.metal }), fg, 0, cy, -0.01);
    g(flatMat({ color: st.slip }), new THREE.ExtrudeGeometry(loop(w / 2 + 0.03, h / 2 + 0.03, w / 2 - 0.006, h / 2 - 0.006), { depth: 0.045, bevelEnabled: false }), 0, cy, 0);
    // Walnut easel.
    const head = top - 0.2, lz = -0.14, lx = w * 0.34;
    for (const s of [-1, 1]) {
      g.beam(M.walnut, V(s * lx, 0, lz), V(s * 0.26, head, lz), 0.034, true);
      g.cyl(M.brass, 0.048, 0.054, 0.04, s * lx, 0.02, lz);
    }
    g.box(M.walnut, 0.72, 0.16, 0.08, 0, head, lz);
    g.beam(M.walnut, V(0, head - 0.05, lz - 0.04), V(0, 0, -1.15), 0.03, true);
    g.cyl(M.brass, 0.044, 0.05, 0.04, 0, 0.02, -1.15);
    g.box(M.walnut, w * 0.95, 0.07, 0.28, 0, fb - 0.035, 0);
    g.box(M.walnut, w * 0.95, 0.06, 0.03, 0, fb - 0.03, 0.15);
    // Nameplate, tilted up toward a standing visitor.
    const pw = Math.min(1.15, w * 0.8), ph = 0.2, py = fb - 0.24, tilt = -0.42;
    g.box(M.brass, pw + 0.02, ph + 0.02, 0.012, 0, py, 0.12, tilt);
    looseMesh('rotunda', new THREE.PlaneGeometry(pw, ph), flatMat({ map: nameplate(work.title, pw / ph) }, [0.45, 0.5]), g.frame.clone().multiply(mx(0, py, 0.12, tilt)).multiply(mx(0, 0, 0.008)));
    for (const s of [-1, 1]) g.beam(M.brass, V(s * pw * 0.35, py, 0.11), V(s * pw * 0.35, fb - 0.05, 0.02), 0.008);
    g.shadow(w + 0.9, 1.7, 0, -0.35);
    obstacles.push({ x: Math.sin(a) * RE, z: Math.cos(a) * RE, a: a + PI, hw: w / 2 + 0.15, back: -1.9, front: 0.3 });
    spot('rotunda', p.clone().addScaledVector(n, 3.6).setY(top + 2.6), p, PICTURE, Math.atan((Math.max(w, h) / 2 + 0.9) / 4.2));
    return { w, h, top };
  }
  // Space each quarter's paintings evenly between its doors.
  const spanOf = (k) => { const [w] = paintSize(W[k]); return 2 * Math.atan((w / 2 + 0.3) / RE); };
  const hang = [];
  for (const [s, t, keys, d0, d1] of QUARTERS) {
    const a0 = s * PI + (d0 ? DA + 0.08 : spanOf('dame') / 2), a1 = t * PI - (d1 ? DA + 0.08 : spanOf('dame') / 2);
    const gap = (a1 - a0 - keys.reduce((n, k) => n + spanOf(k), 0)) / (keys.length + 1);
    let a = a0;
    keys.forEach((k, i) => {
      if (i > 0 || !d0) between.push(a + gap / 2);
      a += gap; hang.push([k, a + spanOf(k) / 2]); a += spanOf(k);
    });
    if (!d1) between.push(a + gap / 2);
  }
  const dame = easel(W.dame, PI);
  hang.forEach(([k, a], i) => {
    easel(W[k], a);
    // A painted half-moon of heaven above each work.
    const l = rot.sub(Math.sin(a) * (RW - 0.09), 5.05, Math.cos(a) * (RW - 0.09), a + PI);
    l(M.gilt, halfMoon(1.27), 0, -0.07, 0); l(M['sky' + (i % 3 + 1)], halfMoon(1.15), 0, 0, 0.03);
  });
  // The newest work's hanging sign.
  signAt(rot, 'Newest Work', 'La Dame de Fer', 2.1, 0.56, 0, dame.top + 0.5, -RE + 0.12);
  for (const s of [-1, 1]) rot.cyl(M.gilt, 0.012, 0.012, 8.2, s * 0.85, dame.top + 0.78 + 4.1, -RE + 0.12, 0, 0, 0, 6);
  // Pilasters with candles between the paintings.
  for (const a of between) {
    const p = rot.sub(Math.sin(a) * (RW - 0.12), 0, Math.cos(a) * (RW - 0.12), a + PI);
    p.box(M.trim, 0.5, RH - 0.9, 0.24, 0, RH / 2 - 0.05, 0); p.box(M.trim, 0.66, 0.36, 0.32, 0, 0.18, 0); p.box(M.gilt, 0.68, 0.28, 0.32, 0, RH - 0.55, 0);
    sconce(p, 0, 2.55, 0.12, 0);
  }
  // A round velvet settee in the middle.
  rot.cyl(M.walnut, 1.12, 1.12, 0.14, 0, 0.07, 0, 0, 0, 0, 48); rot.cyl(M.velvet, 1.1, 1.08, 0.3, 0, 0.29, 0, 0, 0, 0, 48);
  rot(M.velvet, new THREE.TorusGeometry(1.04, 0.07, 10, 48), 0, 0.43, 0, PI / 2); rot.cyl(M.velvet, 0.34, 0.46, 0.55, 0, 0.7, 0, 0, 0, 0, 32);
  rot.ring(M.gold, 0.34, 0.03, 0, 0.98, 0); rot.cyl(M.walnut, 0.33, 0.33, 0.04, 0, 0.98, 0, 0, 0, 0, 32); rot.ball(M.gold, 0.11, 0, 1.1, 0); rot.shadow(3.4, 3.4, 0, 0);
  obstacles.push({ x: 0, z: 0, r: 1.1 });
  lamp('rotunda', V(0, 9, 0), [1.0, 0.86, 0.66], 9);
  for (let i = 0; i < 4; i++) lamp('rotunda', V(Math.sin(i * PI / 2 + 0.8) * 5, 5.5, Math.cos(i * PI / 2 + 0.8) * 5), [0.4, 0.31, 0.21], 5);

  // ---------- Passages and doorways ----------
  function passage(room, r, title, sub) {
    const p = placer(room, mx(0, 0, 0, 0, r.a)), inn = placer('rotunda', p.frame), zi = RW - 0.12;
    for (const s of [-1, 1]) p(M.plaster, wall(s * DOOR, zi, s * DOOR, Z0, 0, DOOR_H, RH, -s, 0, 4.9));
    p(M.stone, flat(-DOOR, DOOR, zi + 0.1, Z0, 0, 1, 2.6)); p(M.ceiling, flat(-DOOR, DOOR, zi, Z0, DOOR_H, -1, 1));
    inn.box(M.trim, 2 * DOOR + 0.2, 0.02, 0.4, 0, 0.004, zi + 0.02);
    for (const [q, z, face] of [[inn, zi, -1], [p, Z0 + 0.02, 1]]) {
      for (const s of [-1, 1]) { q.box(M.trim, 0.3, DOOR_H + 0.1, 0.34, s * (DOOR + 0.13), (DOOR_H + 0.1) / 2, z); q.box(M.gilt, 0.36, 0.1, 0.4, s * (DOOR + 0.13), DOOR_H - 0.2, z); q.box(M.trim, 0.38, 0.3, 0.4, s * (DOOR + 0.13), 0.15, z); }
      q.box(M.trim, 2 * DOOR + 0.6, 0.34, 0.36, 0, DOOR_H + 0.16, z); q.box(M.gilt, 2 * DOOR + 0.8, 0.08, 0.46, 0, DOOR_H + 0.37, z);
      if (face < 0) signAt(q, title, sub, 2.4, 0.56, 0, DOOR_H + 0.78, z - 0.06, PI);
    }
    lamp(room, V(0, 2.7, 12.4).applyMatrix4(p.frame), [0.45, 0.34, 0.2], 1.8, 0.2);
    // Wall with the doorway in it, on the far side.
    const mat = { entry: M.plaster, hall: M.cream, judge: M.damask }[room], um = { entry: 4.9, hall: 1, judge: 2.6 }[room];
    p(mat, wall(-r.hw, Z0, -DOOR, Z0, 0, r.h, r.h, 0, 1, um)); p(mat, wall(DOOR, Z0, r.hw, Z0, 0, r.h, r.h, 0, 1, um)); p(mat, wall(-DOOR, Z0, DOOR, Z0, DOOR_H, r.h, r.h, 0, 1, um));
    switchAt(p, DOOR + 0.6, 1.25, Z0 + 0.005, 0);
    return p;
  }
  const ent = passage('entry', ENTRY, 'Entrance', '');
  const hal = passage('hall', HALL, 'The Royal Hall', 'The Savior and Grand Entrance');
  const jud = passage('judge', JUDGE, 'The Judgement Room', 'Final Judgement, two versions');
  { const a = DA + 0.075; switchAt(rot, Math.sin(a) * (RW - 0.03), 1.25, Math.cos(a) * (RW - 0.03), a + PI); }

  // ---------- Entrance ----------
  { const { hw, z1, h } = ENTRY, zc = (Z0 + z1) / 2;
    ent(M.stone, flat(-hw, hw, Z0, z1, 0, 1, 2.6)); ent(M.ceiling, flat(-hw, hw, Z0, z1, h, -1, 1));
    for (const s of [-1, 1]) ent(M.plaster, wall(s * hw, Z0, s * hw, z1, 0, h, h, -s, 0, 4.9));
    ent(M.plaster, wall(-hw, z1, hw, z1, 0, h, h, 0, -1, 4.9));
    for (let z = Z0 + 1.1; z < z1; z += 1.1) ent.box(M.walnut, 2 * hw, 0.2, 0.18, 0, h - 0.1, z);
    for (const s of [-1, 1]) ent.box(M.gilt, 0.14, 0.18, z1 - Z0, s * (hw - 0.07), h - 0.3, zc);
    for (const z of [Z0 + 0.07, z1 - 0.07]) ent.box(M.gilt, 2 * hw, 0.18, 0.14, 0, h - 0.3, z);
    signAt(ent, 'The Gallery of Kyle Fitzgerald', 'Sacred and romantic works', 4.2, 0.8, 0, 4.13, Z0 + 0.1);
    const runner = new THREE.PlaneGeometry(1.5, z1 - 0.8 - RW, 3, 16), ru = runner.attributes.uv; for (let i = 0; i < ru.count; i++) ru.setY(i, ru.getY(i) * 1.5);
    ent(M.carpet, runner, 0, 0.012, (z1 - 0.8 + RW) / 2 + 0.1, -PI / 2);
    const panel = (tex, s) => { ent.box(M.walnut, 1.44, 1.78, 0.05, s * (hw - 0.03), 1.62, 17, 0, -s * PI / 2); looseMesh('entry', new THREE.PlaneGeometry(1.32, 1.65), flatMat({ map: tex }, [0.6, 0.4]), mx(s * (hw - 0.06), 1.62, 17, 0, -s * PI / 2)); };
    panel(board('Finding your way', [['Walk', 'Push the left stick, or just walk in your own room.'], ['Turn', 'Flick the right stick left or right.'], ['Jump ahead', 'Point at the floor and pull the trigger, or pinch.'], ['Stand before a painting', 'Point at it and pull the trigger.'], ['Lights', 'Press B or Y, or use a brass switch by the doors.']], ''), -1);
    panel(plan(), 1);
    for (const s of [-1, 1]) { sconce(ent, s * hw, 2.5, 15.4, -s * PI / 2); sconce(ent, s * hw, 2.5, 18.7, -s * PI / 2); }
    lamp('entry', V(0, 4.3, 17), [0.75, 0.6, 0.42], 3.5);
    spot('entry', V(-1, 4.6, 17), V(-hw, 1.6, 17), [0.8, 0.68, 0.5], 0.5, 5); spot('entry', V(1, 4.6, 17), V(hw, 1.6, 17), [0.8, 0.68, 0.5], 0.5, 5);
  }

  // ---------- The Royal Hall ----------
  { const { hw, z1, h } = HALL, L = z1 - Z0, zc = (Z0 + z1) / 2, bay = L / 6;
    hal(M.parquet, flat(-hw, hw, Z0, z1, 0, 1, 2.2));
    for (const s of [-1, 1]) hal(M.cream, wall(s * hw, Z0, s * hw, z1, 0, h, h, -s, 0, 1));
    hal(M.cream, wall(-hw, z1, hw, z1, 0, h, h, 0, -1, 1));
    for (const [z, ry] of [[Z0, 0], [z1, PI]]) hal(M.sky2, halfMoon(hw), 0, h, z, 0, ry);
    hal(M.fresco, sheet(cuts(L), 32, (u, v) => { const a = v * PI; return [[Math.cos(a) * hw, h + Math.sin(a) * hw, Z0 + u * L], [-Math.cos(a), -Math.sin(a), 0], [v, u * 3]]; }));
    const trimRun = (mat, y, th, d) => { for (const s of [-1, 1]) hal.box(mat, d, th, L, s * (hw - d / 2), y, zc); hal.box(mat, 2 * hw, th, d, 0, y, z1 - d / 2); for (const s of [-1, 1]) hal.box(mat, hw - DOOR - 0.3, th, d, s * (hw + DOOR + 0.3) / 2, y, Z0 + d / 2); };
    trimRun(M.redMarble, 0.4, 0.8, 0.1); trimRun(M.gold, 0.83, 0.06, 0.13);
    for (const s of [-1, 1]) hal.box(M.gold, 0.3, 0.36, L, s * (hw - 0.15), h - 0.1, zc);
    for (const z of [Z0 + 0.15, z1 - 0.15]) hal.box(M.gold, 2 * hw, 0.36, 0.3, 0, h - 0.1, z);
    const arch = (w, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, r); s.absarc(0, r, w / 2, 0, PI); s.lineTo(-w / 2, 0); const g = new THREE.ShapeGeometry(s, 20), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / (r + w / 2)); return g; };
    for (let i = 0; i < 6; i++) {
      const z = Z0 + bay * (i + 0.5);
      for (const s of [-1, 1]) {
        const b = hal.sub(s * hw, 0, z, -s * PI / 2);
        b(M.gold, arch(2.3, 2.5), 0, 0.9, 0.02);
        if (s > 0) looseMesh('hall', arch(2.06, 2.5), mirrorMat, b.frame.clone().multiply(mx(0, 1.0, 0.04)));
        else { b(M.window, arch(2.06, 2.5), 0, 1.0, 0.04); for (const x of [-0.34, 0.34]) b.box(M.gold, 0.035, 3.3, 0.03, x, 2.65, 0.05); for (let k = 1; k < 6; k++) b.box(M.gold, 2.06, 0.035, 0.03, 0, 1 + k * 0.5, 0.05); lamp('hall', V(0, 2.6, 0.9).applyMatrix4(b.frame), [0.34, 0.35, 0.38], 2.4); }
        b.ball(M.gold, 0.15, 0, 4.62, 0.1);
        for (const side of i === 5 ? [-1, 1] : [-1]) { const px = side * bay / 2 * 0.999; if (i === 0 && side * -s < 0) continue; b.box(M.redMarble, 0.5, h - 1.2, 0.16, px, 0.85 + (h - 1.2) / 2, 0.08); b.box(M.gold, 0.64, 0.24, 0.24, px, h - 0.42, 0.12); b.box(M.gold, 0.62, 0.1, 0.22, px, 0.92, 0.11); }
      }
    }
    const chandelier = (z, y) => {
      const c = hal.sub(0, y, z);
      c.cyl(M.gilt, 0.015, 0.015, h + hw - y, 0, (h + hw - y) / 2, 0, 0, 0, 0, 6); c.ball(M.gold, 0.16, 0, 0, 0);
      for (const [r, ry] of [[0.85, 0], [0.5, 0.45]]) {
        c.ring(M.gold, r, 0.028, 0, ry, 0, 40);
        const n = Math.round(r * 24);
        for (let i = 0; i < n; i++) {
          const a = i / n * 2 * PI, x = Math.cos(a) * r, zz = Math.sin(a) * r;
          c(M.crystal, new THREE.OctahedronGeometry(0.045), x, ry - 0.11, zz);
          if (i % 2) continue;
          c.beam(M.gold, V(0, ry * 0.5, 0), V(x, ry, zz), 0.01);
          c.cyl(M.candle, 0.018, 0.018, 0.14, x, ry + 0.09, zz, 0, 0, 0, 8); const f = new THREE.SphereGeometry(0.022, 8, 6); f.scale(1, 2, 1); c(M.flame, f, x, ry + 0.2, zz);
        }
      }
      c(M.crystal, new THREE.OctahedronGeometry(0.1), 0, -0.32, 0);
      lamp('hall', V(0, y, z).applyMatrix4(hal.frame), [1.05, 0.85, 0.58], 3.6);
    };
    chandelier(18.2, 5.2); chandelier(26, 6.6); chandelier(33.4, 5.2);

    // The showpiece: The Savior and Grand Entrance back to back, in one old wood frame on a crowned gold stand.
    const Z = 26, H = 2, wd = H * 16 / 9, F = 0.19, D = 0.07, LIFT = 0.72, TOP = LIFT + H + F + 0.45, cy = LIFT + H / 2, PX = wd / 2 + F + 0.1, fd = D + 0.1;
    hal.cyl(M.whiteMarble, 2.55, 2.65, 0.18, 0, 0.09, Z, 0, 0, 0, 72); hal.ring(M.gold, 2.56, 0.025, 0, 0.18, Z, 96);
    hal.cyl(M.redMarble, 2.3, 2.35, 0.14, 0, 0.25, Z, 0, 0, 0, 72); hal.ring(M.gold, 2.31, 0.022, 0, 0.32, Z, 96); hal.shadow(6.6, 6.6, 0, Z);
    const t = hal.sub(0, 0.32, Z, PI);
    picture('hall', W.savior.tex, 'The Savior', wd, H, t.frame.clone().multiply(mx(0, cy, D / 2 + 0.001)), 4.3);
    picture('hall', W.entrance.tex, 'Grand Entrance', wd, H, t.frame.clone().multiply(mx(0, cy, -D / 2 - 0.001, 0, PI)), 4.3);
    const rail = (w, hh, x, y, turn) => { const g = new THREE.BoxGeometry(w, hh, fd); if (turn) turnGrain(g, 1, 1); t(M.oldwood, g, x, cy + y, 0); };
    for (const s of [-1, 1]) {
      rail(wd + 2 * F, F, 0, s * (H + F) / 2, false); rail(F, H, s * (wd + F) / 2, 0, true);
      t.box(M.dark, wd + 0.06, 0.04, fd + 0.04, 0, cy + s * (H / 2 + 0.02), 0); t.box(M.dark, 0.04, H, fd + 0.04, s * (wd / 2 + 0.02), cy, 0);
      const x = s * PX;
      t.cyl(M.gold, 0.05, 0.06, TOP, x, TOP / 2, 0, 0, 0, 0, 20); t.ball(M.gold, 0.08, x, TOP + 0.05, 0); t.ball(M.gold, 0.06, x, cy, 0);
      for (const y of [0.25, cy, TOP - 0.25]) t.ring(M.gold, 0.065, 0.018, x, y, 0, 24);
      t.box(M.gold, 0.14, 0.18, D + 0.16, s * (wd / 2 + F + 0.04), cy, 0);
      for (const z of [-0.5, 0.5]) { t.beam(M.gold, V(x, 0.18, 0), V(x, 0.03, z), 0.03); t.ball(M.gold, 0.055, x, 0.05, z); }
      for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const bx = s * (wd + F) / 2, by = cy + sy * (H + F) / 2; t(M.dark, new THREE.TorusGeometry(0.075, 0.025, 8, 24), bx, by, sz * (fd / 2 + 0.01)); t.ball(M.oldwood, 0.045, bx, by, sz * (fd / 2 + 0.02)); }
    }
    t.cyl(M.gold, 0.04, 0.04, 2 * PX, 0, TOP - 0.1, 0, 0, 0, PI / 2); t.cyl(M.gold, 0.03, 0.03, 2 * PX, 0, 0.3, 0, 0, 0, PI / 2); t.cyl(M.gold, 0.025, 0.025, 0.4, 0, TOP - 0.25, 0);
    const c = t.sub(0, TOP - 0.02, 0);
    c(M.gold, new THREE.CylinderGeometry(0.26, 0.22, 0.16, 32), 0, 0.08, 0); c.ring(M.gold, 0.25, 0.03, 0, 0, 0, 32); c(M.velvet, new THREE.SphereGeometry(0.2, 20, 10, 0, 2 * PI, 0, PI / 2), 0, 0.13, 0);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; c(M.gold, new THREE.ConeGeometry(0.055, 0.2, 10), Math.cos(a) * 0.24, 0.25, Math.sin(a) * 0.24); c.ball(M.gold, 0.034, Math.cos(a) * 0.24, 0.37, Math.sin(a) * 0.24); c.ball(M.jewel, 0.032, Math.cos(a + 0.52) * 0.26, 0.08, Math.sin(a + 0.52) * 0.26); }
    c.box(M.gold, 0.035, 0.18, 0.035, 0, 0.42, 0); c.box(M.gold, 0.12, 0.035, 0.035, 0, 0.44, 0);
    for (const [title, z, ry] of [['The Savior', -2.68, PI], ['Grand Entrance', 2.68, 0]]) { const m = hal.frame.clone().multiply(mx(0, 0.3, Z + z * 1.0, 0, ry)); placer('hall', m).box(M.brass, 1.0, 0.2, 0.02, 0, 0, 0, -0.35); looseMesh('hall', new THREE.PlaneGeometry(0.98, 0.18), flatMat({ map: nameplate(title, 0.98 / 0.18) }, [0.5, 0.5]), m.clone().multiply(mx(0, 0, 0, -0.35)).multiply(mx(0, 0, 0.012))); }
    // Velvet ropes, and a carpet up to them.
    const R = 3.1, posts = 14, at = (i) => V(Math.sin((i + 0.5) / posts * 2 * PI) * R, 0.92, Z + Math.cos((i + 0.5) / posts * 2 * PI) * R);
    for (let i = 0; i < posts; i++) {
      const a = at(i), b = at(i + 1);
      hal.cyl(M.gold, 0.14, 0.17, 0.05, a.x, 0.025, a.z, 0, 0, 0, 20); hal.cyl(M.gold, 0.028, 0.033, 0.92, a.x, 0.48, a.z); hal.ball(M.gold, 0.06, a.x, 0.97, a.z);
      const mid = a.clone().add(b).multiplyScalar(0.5).setY(0.55); hal(M.velvet, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 14, 0.028, 8), 0, 0, 0);
    }
    for (const [z0, z2] of [[Z0 + 0.3, Z - R - 0.3], [Z + R + 0.3, z1 - 0.8]]) { const g = new THREE.PlaneGeometry(1.7, z2 - z0, 4, 16), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (z2 - z0) / 6); hal(M.carpet, g, 0, 0.012, (z0 + z2) / 2, -PI / 2); }
    const o = V(0, 0, Z).applyMatrix4(hal.frame); obstacles.push({ x: o.x, z: o.z, r: R + 0.05 });
    for (const s of [-1, 1]) spot('hall', V(0.6, 7.5, Z + s * 5).applyMatrix4(hal.frame), V(0, 1.6, Z).applyMatrix4(hal.frame), [1.5, 1.35, 1.08], 0.42, 7);
  }

  // ---------- The Judgement Room ----------
  { const { hw, z1, h } = JUDGE;
    jud(M.stone, flat(-hw, hw, Z0, z1, 0, 1, 2.6)); jud(M.stone, disc(0.01, hw, -PI / 2, PI / 2, 0, z1, 0, 1, 2.6));
    jud(M.ceiling, flat(-hw, hw, Z0, z1, h, -1, 1)); jud(M.ceiling, disc(0.01, hw, -PI / 2, PI / 2, 0, z1, h, -1, 1));
    for (const s of [-1, 1]) jud(M.damask, wall(s * hw, Z0, s * hw, z1, 0, h, h, -s, 0, 2.6));
    jud(M.damask, sheet(48, 14, (u, v) => { const a = -PI / 2 + u * PI; return [[Math.sin(a) * hw, v * h, z1 + Math.cos(a) * hw], [-Math.sin(a), 0, -Math.cos(a)], [u * 6, v]]; }));
    jud(M.gilt, new THREE.TorusGeometry(hw - 0.08, 0.12, 8, 64, PI), 0, h - 0.2, z1, PI / 2);
    for (const s of [-1, 1]) jud.box(M.gilt, 0.2, 0.24, z1 - Z0, s * (hw - 0.1), h - 0.2, (Z0 + z1) / 2); jud.box(M.gilt, 2 * hw, 0.24, 0.2, 0, h - 0.2, Z0 + 0.1);
    for (let i = 0; i <= 6; i++) { const a = -PI / 2 + i / 6 * PI; jud.box(M.gilt, 0.16, h - 0.3, 0.1, Math.sin(a) * (hw - 0.04), (h - 0.3) / 2, z1 + Math.cos(a) * (hw - 0.04), 0, a); }
    const station = (work, H, x, z, ry, r, ph) => {
      const w = H * work.w / work.h, D = 0.09, cy = ph + 0.02 + H / 2;
      const drum = new THREE.CylinderGeometry(r, r + 0.06, ph, 64), du = drum.attributes.uv; for (let i = 0; i < 130; i++) du.setXY(i, du.getX(i) * 2 * PI * r / 1.6, du.getY(i) * ph / 1.6); jud(M.granite, drum, x, ph / 2, z); jud.ring(M.brass, r + 0.01, 0.012, x, ph - 0.03, z, 64); jud.shadow(2 * r + 1.4, 2 * r + 1.4, x, z);
      const g = jud.sub(x, cy, z, ry + PI);
      const { p, n } = picture('judge', work.tex, work.title, w, H, g.frame.clone().multiply(mx(0, 0, D / 2 + 0.001)), Math.max(3, H * 1.2, w));
      // Gallery wrap: the picture's own edges carry on round the sides.
      const b = new THREE.BoxGeometry(w, H, D), uv = b.attributes.uv, rx = D / w, ry2 = D / H;
      for (let i = 0; i < 4; i++) { uv.setX(i, 1 - uv.getX(i) * rx); uv.setX(4 + i, rx * (1 - uv.getX(4 + i))); uv.setY(8 + i, 1 - uv.getY(8 + i) * ry2); uv.setY(12 + i, ry2 * (1 - uv.getY(12 + i))); }
      g(flatMat({ map: work.tex }, [0.3, 0.55]), b, 0, 0, 0);
      g.box(M.linen, w - 0.01, H - 0.01, 0.004, 0, 0, -D / 2 - 0.002);
      for (const s of [-1, 1]) { g.box(M.pine, w - 0.02, 0.07, 0.024, 0, s * (H / 2 - 0.045), -D / 2 - 0.014); g.box(M.pine, 0.07, H - 0.02, 0.024, s * (w / 2 - 0.045), 0, -D / 2 - 0.014); }
      g.box(M.pine, 0.07, H - 0.02, 0.024, 0, 0, -D / 2 - 0.014);
      looseMesh('judge', new THREE.PlaneGeometry(0.44, 0.22), flatMat({ map: backLabel() }, [0.4, 0.4]), g.frame.clone().multiply(mx(w / 4, -H / 4, -D / 2 - 0.03, 0, PI)));
      const c = V(x, 0, z).applyMatrix4(jud.frame); obstacles.push({ x: c.x, z: c.z, r: r + 0.08 }, { x: c.x, z: c.z, a: JUDGE.a + ry + PI, hw: w / 2, back: -0.1, front: 0.1 });
      const pp = V(x, 0, z - r - 0.05); jud.box(M.brass, 0.92, 0.2, 0.02, pp.x, ph / 2 + 0.06, pp.z, -0.25, PI, 0);
      looseMesh('judge', new THREE.PlaneGeometry(0.9, 0.18), flatMat({ map: nameplate(work.title, 5) }, [0.4, 0.5]), jud.frame.clone().multiply(mx(pp.x, ph / 2 + 0.06, pp.z, -0.25, PI, 0)).multiply(mx(0, 0, 0.012)));
      spot('judge', p.clone().addScaledVector(n, 3.4).setY(5.4), p, PICTURE, 0.52);
    };
    station(W.judgeP, 2.5, 2.25, 20.1, -0.16, 0.95, 0.32);
    station(W.judgeL, 1.85, -1.6, 20.1, 0.12, 1.25, 0.62);
    lamp('judge', V(0, 5, 17).applyMatrix4(jud.frame), [0.6, 0.44, 0.3], 3.6); lamp('judge', V(0, 4.8, 21.8).applyMatrix4(jud.frame), [0.45, 0.3, 0.2], 3);
    for (const s of [-1, 1]) sconce(jud, s * hw, 2.6, 16.5, -s * PI / 2);
  }

  // ---------- Store the light ----------
  const P = V(0, 0, 0), N = V(0, 0, 0), Lv = V(0, 0, 0);
  function store(geo, mat, room, m4) {
    const pos = geo.attributes.position, nor = geo.attributes.normal, n = pos.count;
    const hArr = new Float32Array(n * 3), pArr = new Float32Array(n * 3), f = mat.userData.flat, amb = ambient[room];
    if (f) { hArr.fill(f[0]); pArr.fill(f[1]); } else for (let i = 0; i < n; i++) {
      P.fromBufferAttribute(pos, i); N.fromBufferAttribute(nor, i);
      if (m4) { P.applyMatrix4(m4); N.transformDirection(m4); }
      const up = 0.72 + 0.28 * N.y;
      let hr = amb[0] * up, hg = amb[1] * up, hb = amb[2] * up, pr = 0.035, pg = 0.03, pb = 0.026;
      for (const l of lights[room]) {
        Lv.copy(l.p).sub(P); const d = Lv.length(); Lv.multiplyScalar(1 / (d || 1));
        let s = Math.max(0, N.dot(Lv) * 0.88 + 0.12) / (1 + (d / l.reach) ** 2);
        if (l.dir) { const c = -Lv.dot(l.dir); s *= THREE.MathUtils.smoothstep(c, l.out, l.inn); }
        if (s <= 0.001) continue;
        const a = s * (1 - l.pic), b = s * l.pic;
        hr += l.c[0] * a; hg += l.c[1] * a; hb += l.c[2] * a; pr += l.c[0] * b; pg += l.c[1] * b; pb += l.c[2] * b;
      }
      hArr[3 * i] = hr; hArr[3 * i + 1] = hg; hArr[3 * i + 2] = hb; pArr[3 * i] = pr; pArr[3 * i + 1] = pg; pArr[3 * i + 2] = pb;
    }
    geo.setAttribute('aHouse', new THREE.BufferAttribute(hArr, 3)); geo.setAttribute('aPic', new THREE.BufferAttribute(pArr, 3));
  }
  for (const { room, mat, geos } of buckets.values()) {
    const g = mergeGeometries(geos);
    if (mat !== shadowMat) store(g, mat, room);
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; if (mat === shadowMat) m.renderOrder = 1; scene.add(m);
  }
  for (const { m, room } of loose) { m.updateMatrix(); store(m.geometry, m.material, room, m.matrix); scene.add(m); }

  // ---------- Mirrors: one reflection of the hall, redrawn when the lights change ----------
  const cube = new THREE.CubeCamera(0.2, 60, new THREE.WebGLCubeRenderTarget(512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
  cube.position.set(20.5, 1.8, -1); scene.add(cube);
  const mirrors = loose.filter((l) => l.m.material === mirrorMat).map((l) => l.m);
  function reflect() { mirrors.forEach((m) => { m.visible = false; }); cube.update(renderer, scene); mirrors.forEach((m) => { m.visible = true; }); }
  reflect(); mirrorMat.envMap = cube.renderTarget.texture; mirrorMat.needsUpdate = true;

  return { paintings, switches, reflect };
}
