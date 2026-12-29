// What each painting says about itself: an engraved brass nameplate beneath it, and a reading stand beside it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, walnut, shade } from './gramophone.js';

// The words are the artist's own, from the main gallery. `edge` is how far the frame reaches past the picture.
export const WORKS = {
  'josephs-first-message': { edge: 0.3, ref: 'Matthew 1:20', verse: 'Behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not.', about: 'An angel in rose and white descends through an open colonnade to Joseph the carpenter, who sits among his tools in a plain brown coat. Beside him a court in silk and brocade carries on, unaware. Heaven passes over the palace and comes to the workman.' },
  'the-sermon-on-the-mount': { ref: 'Matthew 5:3', verse: 'Blessed are the poor in spirit: for theirs is the kingdom of heaven.', about: 'Christ stands on the hilltop with arms raised, his red mantle caught by the wind, while the crowd presses up the slope toward him. A low golden horizon opens behind the teaching.' },
  'the-savior': { ref: 'Matthew 21:9', verse: 'Hosanna to the Son of David: Blessed is he that cometh in the name of the Lord; Hosanna in the highest.', about: 'Robed in gold, Christ rides a white donkey through a crowd waving palm branches on the road into Jerusalem: the triumphal entry, painted close and crowded, as if you stood at the roadside.' },
  'grand-entrance': { ref: 'John 12:13', verse: 'Took branches of palm trees, and went forth to meet him, and cried, Hosanna: Blessed is the King of Israel that cometh in the name of the Lord.', about: 'The companion to The Savior: Christ in shining gold, lit by rays from above, among a reaching crowd. The two paintings were made to be shown back to back.' },
  'good-shepherd': { edge: 0.33, ref: 'John 10:11', verse: 'I am the good shepherd: the good shepherd giveth his life for the sheep.', about: 'Christ walks through a meadow in flower with a lamb held close against his chest, and the flock follows at his heels. Low golden light pours over the hills, catching his robe, the olive trees and the wool of every sheep.' },
  'peace-be-still': { edge: 0.66, out: 1.5, ref: 'Mark 4:39', verse: 'And he arose, and rebuked the wind, and said unto the sea, Peace, be still. And the wind ceased, and there was a great calm.', about: 'Lightning splits a black sky as Christ comes across the storm toward the disciples in their boat. The light is all his; the sea is all chaos. The painting holds the moment just before the calm.' },
  'final-judgement-portrait': { ref: 'Revelation 20:2', verse: 'And he laid hold on the dragon, that old serpent, which is the Devil, and Satan, and bound him a thousand years.', about: 'Christ raises a hand from the temple steps above a chained red demon kneeling before the assembled clergy. The tall version gives the steps and the vaulted space their full height.' },
  'final-judgement-landscape': { ref: 'Revelation 20:2', verse: 'And he laid hold on the dragon, that old serpent, which is the Devil, and Satan, and bound him a thousand years.', about: 'The same judgement seen wide: the risen Christ, the bound adversary and the gathered witnesses spread across the temple court.' },
  'every-knee-shall-bow-portrait': { ref: 'Philippians 2:10', verse: 'That at the name of Jesus every knee should bow, of things in heaven, and things in earth, and things under the earth.', about: 'A vertical meditation on Philippians 2: Christ exalted above, the multitude bowed below, the composition rising like a cathedral nave.' },
  'every-knee-shall-bow-landscape': { ref: 'Philippians 2:10', verse: 'That at the name of Jesus every knee should bow, of things in heaven, and things in earth, and things under the earth.', about: 'The wide version: the bowed multitude stretches the full breadth of the canvas toward the light at its center.' },
  'la-sainte-couronne': { edge: 0.27, ref: 'John 19:2', verse: 'And the soldiers platted a crown of thorns, and put it on his head.', about: 'Gold glows out of the dark. Beneath a rim of jewelled fleurs-de-lis, the apostles stand guard around a heart of deep crimson, and below them crowned figures keep watch, one holding the cross, the other the crown of thorns. King Louis IX brought the Holy Crown to Paris in 1239, and this shrine was later made in its honour: all the splendour of kings, gathered around a crown of suffering.' },
  'notre-dame-de-paris': { edge: 0.53, about: 'The great west front of Notre-Dame at night, its towers and rose window warm against a dark sky. Gold light spills from the three carved doorways and runs in long reflections across the empty square.' },
  'le-cadenas-de-lamour': { about: 'The Lock of Love: padlocks clustered on a Paris bridge railing, each one a promise. At the center, a pink lock carries two initials, K and H.' },
  'la-dame-de-fer': { edge: 0.3, out: 1.75, aside: 2.75, about: 'The Iron Lady, as Paris calls the Eiffel Tower, blazing gold against a heavy night sky. A single blue beam sweeps from the summit through the clouds, while far below the crowds and lamplight stream toward the great arch.' }
};
const TITLE = '"Cormorant Garamond", Georgia, serif', TEXT = '"Crimson Pro", Georgia, serif', PI = Math.PI;
const PLATE = { w: 0.7, h: 0.165 }, CARD = { w: 0.52, h: 0.4 }, TOP = 1.09, LEAN = PI / 4;      // the card leans back halfway, to meet the eyes of someone standing over it
export const READ = 0.56;                            // how far in front of a stand one stands to read it

// Where each nameplate hangs: height of its middle, and how far off the wall. Under Joseph a gilded rail runs along the wall, so it hangs just
// below the rail; Notre-Dame's stone frame reaches down almost to the rail and far out, so its plate hangs from the frame itself.
const HANG = { 'josephs-first-message': [1.44, 0.004], 'notre-dame-de-paris': [1.262, 0.135], 'good-shepherd': [1.402, 0.016], 'la-sainte-couronne': [1.432, 0.016], 'peace-be-still': [1.4, 0.016], 'la-dame-de-fer': [1.428, 0.016] }, USUAL = [1.452, 0.016];

function engrave(x, y0, w, h, title, sub) {
  const g = x.createLinearGradient(0, y0, w, y0 + h); g.addColorStop(0, '#c99a45'); g.addColorStop(0.5, '#e2bb68'); g.addColorStop(1, '#c2913d'); x.fillStyle = g; x.fillRect(0, y0, w, h);
  x.strokeStyle = '#4a3010'; x.lineWidth = 7; x.strokeRect(30, y0 + 30, w - 60, h - 60); x.fillStyle = '#24140a'; x.textAlign = 'center'; let s = sub ? 142 : 160; do { x.font = '700 ' + s + 'px ' + TITLE; s -= 4; } while (x.measureText(title).width > w - 190); x.textBaseline = 'alphabetic';
  x.fillText(title, w / 2, y0 + h * (sub ? 0.56 : 0.5) + (sub ? 0 : s * 0.29)); if (sub) { x.font = '600 50px "Jost", sans-serif'; x.letterSpacing = '9px'; x.fillText(sub.toUpperCase(), w / 2 + 4, y0 + h * 0.79); x.letterSpacing = '0px'; }
}
const curl = (t) => t.replace(/'/g, '’');
function lines(x, text, max) { const out = []; let l = ''; for (const w of text.split(' ')) { if (l && x.measureText(l + ' ' + w).width > max) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; } out.push(l); return out; }
function card(art, work) { // one printed card
  return paint(1248, 960, (x, w, h) => {
    x.fillStyle = '#f1e9d8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#a98645'; x.lineWidth = 4; x.strokeRect(28, 28, w - 56, h - 56); x.textBaseline = 'alphabetic';
    const L = 82, room = w - 2 * L; let s = 96; x.fillStyle = '#241a12'; do { x.font = '700 ' + s + 'px ' + TITLE; s -= 3; } while (x.measureText(curl(art.title)).width > room - (art.version ? 210 : 0)); x.fillText(curl(art.title), L, 142); const tw = x.measureText(curl(art.title)).width;
    if (art.version) { x.font = '500 34px "Jost", sans-serif'; x.fillStyle = '#7d6236'; x.fillText(art.version, L + tw + 26, 140); }
    x.font = 'italic 500 46px ' + TEXT; x.fillStyle = '#6d4d22'; x.fillText('Kyle Fitzgerald', L, 204); x.fillStyle = '#a98645'; x.fillRect(L, 236, room, 3);
    const bottom = h - 66; let size = 54, a, v, need; do { size -= 1; x.font = '500 ' + size + 'px ' + TEXT; a = lines(x, work.about, room); x.font = 'italic 500 ' + size * 0.94 + 'px ' + TEXT; v = work.verse ? lines(x, '“' + work.verse + '”', room - 34) : []; need = a.length * size * 1.26 + (v.length ? size * 0.85 + (v.length + 1) * size * 1.2 : 0); } while (need > bottom - 262 && size > 30);
    let y = 256 + size * 1.02 + Math.min(40, (bottom - 262 - need) / 3); x.font = '500 ' + size + 'px ' + TEXT; x.fillStyle = '#2b211a'; for (const l of a) { x.fillText(l, L, y); y += size * 1.26; }
    if (v.length) { y += size * 0.85 - size * 0.2; x.fillStyle = '#a98645'; x.fillRect(L, y - size * 0.8, 5, (v.length + 1) * size * 1.2 - size * 0.1); x.font = 'italic 500 ' + size * 0.94 + 'px ' + TEXT; x.fillStyle = '#5a1d16'; for (const l of v) { x.fillText(l, L + 34, y); y += size * 1.2; } x.font = '700 ' + size * 0.8 + 'px ' + TEXT; x.fillStyle = '#7d6236'; x.fillText(work.ref, L + 34, y); }
  });
}

let wood = null, brass = null, dark = null;
export async function makeLabels(hall, renderer) {
  await Promise.race([Promise.all(['700 40px "Cormorant Garamond"', '500 40px "Crimson Pro"', 'italic 500 40px "Crimson Pro"', '700 40px "Crimson Pro"', '500 40px "Jost"'].map((f) => document.fonts.load(f, 'Aa’'))).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
  wood ||= new THREE.MeshStandardMaterial({ map: walnut(), color: 0xc4aa98, roughness: 0.36 }); brass ||= new THREE.MeshStandardMaterial({ color: 0xe2b254, metalness: 0.85, roughness: 0.3, emissive: 0x8a5a18 }); dark ||= new THREE.MeshBasicMaterial({ map: shade(0.6, 0.6, 0.28), color: 0, transparent: true, opacity: 0.7, depthWrite: false });
  const group = new THREE.Group(), hits = [], cards = [], bin = [], parts = { w: [], b: [], p: [], s: [] }, arts = hall.info.arts, M = new THREE.Matrix4(), E = new THREE.Matrix4(), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const put = (k, g, m) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(m); for (const q of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(q)) g.deleteAttribute(q); parts[k].push(g); }, at = (x, y, z, rx = 0) => E.clone().makeRotationX(rx).setPosition(x, y, z), box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r), lathe = (p) => new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 32);

  // Nameplates: thick bevelled brass held off the wall by four round-headed screws. All of a hall's lettering is on one sheet.
  const PW = 1400, PH = 330, sheet = paint(PW, PH * arts.length, (x) => arts.forEach((a, i) => engrave(x, i * PH, PW, PH, curl(a.title), a.version))); sheet.anisotropy = 16; const face = new THREE.MeshStandardMaterial({ map: sheet, metalness: 0.2, roughness: 0.45, emissiveMap: sheet, emissive: 0xffffff }); bin.push(sheet, face);
  arts.forEach((a, i) => {
    const [y, off] = HANG[a.work] || USUAL, n = V(...a.n), turn = Math.atan2(n.x, n.z), m = M.clone().makeRotationY(turn).setPosition(a.p[0] + n.x * (off - 0.05), y, a.p[2] + n.z * (off - 0.05)), on = (x, yy, z, rx) => m.clone().multiply(at(x, yy, z, rx)), { w, h } = PLATE, T = 0.011;
    put('b', box(w, h, T, 0.004), on(0, 0, T / 2)); const f = new THREE.PlaneGeometry(w - 0.012, h - 0.012), u = f.attributes.uv; for (let k = 0; k < u.count; k++) u.setY(k, 1 - (i + 1 - u.getY(k)) / arts.length); put('p', f, on(0, 0, T + 0.0012));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) put('b', new THREE.SphereGeometry(0.0062, 14, 8, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).scale(1, 1, 0.6), on(sx * (w / 2 - 0.0145), sy * (h / 2 - 0.0145), T + 0.0012));
    if (off > 0.1) for (const sx of [-1, 1]) for (let k = 0; k < 10; k++) put('b', new THREE.TorusGeometry(0.0085, 0.002, 8, 18).scale(0.75, 1, 1).rotateY(k % 2 ? PI / 2 : 0), on(sx * 0.24, h / 2 + 0.004 + k * 0.0125, T / 2));      // two short chains up to the frame

    // Reading stand, to the right of the picture and turned a little towards whoever is looking at it
    const work = WORKS[a.work]; if (!work) return; const right = V(n.z, 0, -n.x), out = (work.out || 0.66) - 0.05, side = work.aside || a.w / 2 + (work.edge || 0.24) + 0.42, x = a.p[0] + n.x * out + right.x * side, z = a.p[2] + n.z * out + right.z * side, yaw = turn - 0.26, s = M.clone().makeRotationY(yaw).setPosition(x, 0, z), st = (g, k, px, py, pz, rx) => put(k, g, s.clone().multiply(at(px, py, pz, rx)));
    st(lathe([[0, 0], [0.15, 0], [0.154, 0.014], [0.146, 0.028], [0.1, 0.038], [0.06, 0.06], [0.034, 0.1], [0.026, 0.16], [0.023, 0.4], [0.025, 0.62], [0.036, 0.68], [0.028, 0.71], [0.021, 0.75], [0.021, 0.93], [0.034, 0.98], [0.036, 1.02], [0, 1.03]]), 'w', 0, 0, 0); for (const [r, y] of [[0.0355, 0.68], [0.0275, 0.14], [0.147, 0.03]]) st(new THREE.TorusGeometry(r, 0.0026, 8, 40).rotateX(PI / 2), 'b', 0, y, 0);
    const c = Math.cos(LEAN), q = Math.sin(LEAN), tilt = (k, g, px, py, pz) => st(g, k, px, TOP + py * c + pz * q, -py * q + pz * c, -LEAN), B = 0.017; tilt('w', box(CARD.w + 0.05, CARD.h + 0.05, 0.022, 0.007), 0, 0, -0.0125); tilt('w', box(0.12, 0.12, 0.05, 0.012), 0, -0.01, -0.044);
    for (const v of [-1, 1]) { tilt('b', box(CARD.w + B * 2, B, 0.009, 0.0035), 0, v * (CARD.h + B) / 2, 0.002); tilt('b', box(B, CARD.h + B * 2, 0.009, 0.0035), v * (CARD.w + B) / 2, 0, 0.002); }
    const map = card(a, work); map.anisotropy = 16; const mat = new THREE.MeshBasicMaterial({ map, toneMapped: false }), page = new THREE.Mesh(new THREE.PlaneGeometry(CARD.w, CARD.h), mat); page.applyMatrix4(s.clone().multiply(at(0, TOP + 0.0015 * q, 0.0015 * c, -LEAN))); group.add(page); cards.push(mat); bin.push(map, mat, page.geometry); renderer.initTexture(map);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(CARD.w + 0.08, 0.42, 0.42), new THREE.MeshBasicMaterial({ visible: false })); hit.applyMatrix4(s.clone().multiply(at(0, TOP - 0.02, 0))); const f3 = V(Math.sin(yaw), 0, Math.cos(yaw)); hit.userData.label = { work: a.work, x, z, dx: f3.x, dz: f3.z, yaw }; group.add(hit); hits.push(hit); bin.push(hit.geometry, hit.material);
    put('s', new THREE.PlaneGeometry(0.6, 0.6).rotateX(-PI / 2), M.clone().makeTranslation(x, 0.012, z)); hall.block((p, r) => Math.hypot(p - x, r - z) < 0.3);
  });
  for (const [k, m] of [['w', wood], ['b', brass], ['p', face], ['s', dark]]) if (parts[k].length) { const g = mergeGeometries(parts[k]), o = new THREE.Mesh(g, m); if (k === 's') o.renderOrder = 3; bin.push(g); group.add(o); }
  for (const m of [wood, brass, face]) { m.envMap = hall.room; m.needsUpdate = true; } renderer.initTexture(sheet);
  return { group, hits, light(house) { for (const m of [wood, brass, face]) m.envMapIntensity = 0.25 + 0.75 * house; brass.emissiveIntensity = 0.5 * (0.2 + 0.8 * house); face.emissiveIntensity = 0.42 * (0.2 + 0.8 * house); cards.forEach((m) => m.color.setScalar(0.34 + 0.56 * house)); }, close() { bin.forEach((o) => o.dispose()); } };
}
