// For bare hands: turn a palm towards your face and a small panel of buttons floats beside it, to be touched with the other hand.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), W = 0.18, H = 0.162, PX = 5200, SERIF = '"Cormorant Garamond", Georgia, serif', GAP = 0.006;
const KEYS = [['left', 'Turn left'], ['right', 'Turn right'], ['lights', ''], ['music', ''], ['up', 'Taller'], ['down', 'Shorter'], ['help', 'How to get about']];
const cell = (i) => { const h = (H - GAP * 5) / 4, w = i === 6 ? W - GAP * 2 : (W - GAP * 3) / 2; return { x: GAP + (i % 2) * (w + GAP), y: GAP + Math.floor(i / 2) * (h + GAP), w, h }; };

export function makePalm(press, words) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W * PX; c.height = H * PX; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const group = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, toneMapped: false, side: THREE.DoubleSide })); group.visible = false; group.renderOrder = 6; group.frustumCulled = false;
  let shown = 0, side = null, wait = 0, drawn = '', over = -1, lit = 0, last = -1; const armed = new Map(), at = V(0, 0, 0), n = V(0, 0, 0), right = V(0, 0, 0), up = V(0, 0, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), l = V(0, 0, 0);
  function draw() {
    const say = words(), key = over + '|' + lit + '|' + last + '|' + say.lights + say.music; if (key === drawn) return; drawn = key; g.clearRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'middle';
    KEYS.forEach(([id, name], i) => { const b = cell(i), x = b.x * PX, y = b.y * PX, w = b.w * PX, h = b.h * PX, on = lit && last === i; g.beginPath(); g.roundRect(x + 3, y + 3, w - 6, h - 6, 26); g.fillStyle = on ? '#e3bd72' : over === i ? '#3d2a18' : '#15100ce8'; g.fill(); g.strokeStyle = '#d6a84e'; g.lineWidth = over === i ? 8 : 4; g.stroke(); g.fillStyle = on ? '#1a120b' : '#f3e2bb'; g.font = '600 74px ' + SERIF; g.fillText(name || say[id], x + w / 2, y + h / 2 + 4); }); map.needsUpdate = true;
  }
  const keyAt = (x, y) => KEYS.findIndex((_, i) => { const b = cell(i), a = x + W / 2, d = H / 2 - y; return a >= b.x && a <= b.x + b.w && d >= b.y && d <= b.y + b.h; });
  function hit(i, w) { last = i; lit = 0.22; press(KEYS[i][0], w); }
  draw(); document.fonts.load('600 74px "Cormorant Garamond"').then(() => { drawn = ''; draw(); }).catch(() => {});
  return {
    group, get shown() { return shown > 0.6; }, get side() { return side; }, spot: (id) => { const b = cell(KEYS.findIndex((k) => k[0] === id)); return group.localToWorld(V(b.x + b.w / 2 - W / 2, H / 2 - b.y - b.h / 2, 0)); },
    ray(ray) { if (shown < 0.6) return null; const p = ray.intersectObject(group, false)[0]; if (!p) return null; const o = group.worldToLocal(p.point.clone()), i = keyAt(o.x, o.y); return i < 0 ? null : { kind: 'palm', point: p.point, i, distance: p.distance }; },
    tap(h, w) { hit(h.i, w); }, aimed(h) { over = h ? h.i : -1; },
    // `hand`: the open palm being looked at, or null: { side, at, dir }. `tips`: the other hand's fingertip. All in the space of the visitor's feet.
    update(dt, hand, eye, tip, w) {
      if (hand) { wait = side === hand.side && shown > 0 ? 0 : wait + dt; if (shown === 0) side = hand.side; } else wait = 0; const on = hand && hand.side === side && (shown > 0 || wait > 0.18); shown = Math.max(0, Math.min(1, shown + (on ? dt : -dt) / (on ? 0.15 : 0.3))); group.visible = shown > 0; if (!group.visible) { armed.clear(); over = -1; return; }
      let close = 9; if (tip) { l.copy(tip).applyMatrix4(m.compose(group.position, group.quaternion, group.scale).invert()); if (Math.abs(l.x) < W / 2 + 0.03 && Math.abs(l.y) < H / 2 + 0.03) close = Math.abs(l.z); }
      if (on) { n.copy(eye).sub(hand.at).normalize(); up.set(0, 1, 0).addScaledVector(n, -n.y).normalize(); right.crossVectors(up, n); at.copy(hand.at).addScaledVector(right, side === 'left' ? 0.155 : -0.155).addScaledVector(n, 0.03); n.copy(eye).sub(at).normalize(); up.set(0, 1, 0).addScaledVector(n, -n.y).normalize(); right.crossVectors(up, n); q.setFromRotationMatrix(m.makeBasis(right, up, n)); const k = shown < 0.3 ? 1 : 1 - Math.exp(-dt * (close < 0.06 ? 2.5 : 14)); group.position.lerp(at, k); group.quaternion.slerp(q, k); }
      if (tip) { const i = keyAt(l.x, l.y), a = armed.get(w); if (close < 0.05) over = i; else if (over >= 0) over = -1; if (l.z > 0.012) armed.set(w, true); else if (a && l.z < 0.003 && l.z > -0.05) { armed.set(w, false); if (i >= 0 && shown > 0.6) hit(i, w); } }
      if (lit) lit = Math.max(0, lit - dt); group.material.opacity = shown; draw();
    }
  };
}
