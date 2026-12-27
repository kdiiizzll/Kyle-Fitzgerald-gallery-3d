// Lettering and frame finishes that are drawn in the browser: brass nameplates, gold-leaf signs, wall boards, period frames.
import * as THREE from 'three';

export const SERIF = '"Cormorant Garamond", "Iowan Old Style", Georgia, serif';
const SANS = '"Jost", "Segoe UI", system-ui, sans-serif';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w); c.height = Math.round(h);
  return [c, c.getContext('2d')];
}
function texture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function fit(x, text, weight, size, max) {
  do { x.font = weight + ' ' + size + 'px ' + SERIF; size -= 4; } while (x.measureText(text).width > max && size > 20);
  return size + 4;
}

// Engraved antique-brass nameplate.
export function nameplate(title, aspect) {
  const [c, x] = canvas(256 * aspect, 256), w = c.width, h = c.height;
  const base = x.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#dcbd78'); base.addColorStop(0.5, '#c6a25a'); base.addColorStop(1, '#a3803e');
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { x.fillStyle = 'rgba(255,235,190,' + Math.random() * 0.06 + ')'; x.fillRect(0, Math.random() * h, w, 1); }
  x.strokeStyle = 'rgba(255,240,200,0.7)'; x.lineWidth = 5; x.strokeRect(4, 4, w - 8, h - 8);
  x.strokeStyle = 'rgba(70,46,14,0.8)'; x.lineWidth = 2; x.strokeRect(22, 22, w - 44, h - 44);
  const size = fit(x, title, '700', 136, w - 90);
  x.textAlign = 'center';
  x.fillStyle = 'rgba(255,240,200,0.55)'; x.fillText(title, w / 2 + 1, h / 2 + size * 0.3 + 2);
  x.fillStyle = '#3d2a0e'; x.fillText(title, w / 2, h / 2 + size * 0.3);
  return texture(c);
}

// Black-lacquer panel lettered in gold leaf.
export function sign(title, sub, aspect) {
  const [c, x] = canvas(1024, 1024 / aspect), w = c.width, h = c.height;
  const ground = x.createLinearGradient(0, 0, 0, h);
  ground.addColorStop(0, '#1b1714'); ground.addColorStop(1, '#0c0a08');
  x.fillStyle = ground; x.fillRect(0, 0, w, h);
  const leaf = x.createLinearGradient(0, 0, 0, h);
  leaf.addColorStop(0, '#f6dc96'); leaf.addColorStop(0.5, '#d6a84e'); leaf.addColorStop(1, '#b08232');
  x.strokeStyle = leaf; x.lineWidth = 5; x.strokeRect(14, 14, w - 28, h - 28);
  x.lineWidth = 1.5; x.strokeRect(26, 26, w - 52, h - 52);
  x.fillStyle = leaf; x.textAlign = 'center';
  const size = fit(x, title, '600', Math.round(h * (sub ? 0.42 : 0.5)), w - 130);
  x.fillText(title, w / 2, sub ? h * 0.52 : h / 2 + size * 0.3);
  if (sub) { x.font = 'italic 500 ' + Math.round(h * 0.17) + 'px ' + SERIF; x.fillText(sub, w / 2, h * 0.78); }
  return texture(c);
}

// Cream wall board: a heading and rows of [bold, plain] text.
export function board(heading, rows, foot) {
  const [c, x] = canvas(1024, 1280), w = c.width, h = c.height;
  x.fillStyle = '#efe6d6'; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#8a7a60'; x.lineWidth = 4; x.strokeRect(24, 24, w - 48, h - 48);
  x.fillStyle = '#2a221a'; x.font = '600 92px ' + SERIF; x.fillText(heading, 80, 150);
  let y = 250;
  for (const [bold, plain] of rows) {
    x.fillStyle = '#7a2a1c'; x.font = '600 56px ' + SERIF; x.fillText(bold, 80, y); y += 56;
    x.fillStyle = '#2a221a'; x.font = '400 40px ' + SANS;
    let line = '';
    for (const word of plain.split(' ')) {
      if (x.measureText(line + word).width > w - 160) { x.fillText(line, 80, y); y += 52; line = ''; }
      line += word + ' ';
    }
    x.fillText(line, 80, y); y += 100;
  }
  if (foot) { x.font = 'italic 500 44px ' + SERIF; x.fillText(foot, 80, h - 80); }
  return texture(c);
}

// Floor plan of the gallery, entrance at the bottom, as the visitor stands facing it.
export function plan() {
  const [c, x] = canvas(1024, 1280);
  x.fillStyle = '#efe6d6'; x.fillRect(0, 0, 1024, 1280);
  x.strokeStyle = '#8a7a60'; x.lineWidth = 4; x.strokeRect(24, 24, 976, 1232);
  x.fillStyle = '#2a221a'; x.font = '600 92px ' + SERIF; x.fillText('Three rooms', 80, 150);
  x.save(); x.translate(440, 560); x.scale(14.5, 14.5);
  x.fillStyle = '#d9cab0'; x.strokeStyle = '#4a3a28'; x.lineWidth = 0.35;
  const room = (path) => { x.beginPath(); path(); x.fill(); x.stroke(); };
  room(() => x.rect(14, -5.5, 20, 11));
  room(() => { x.moveTo(-14, -5); x.lineTo(-19, -5); x.arc(-19, 0, 5, -Math.PI / 2, Math.PI / 2, true); x.lineTo(-14, 5); x.closePath(); });
  room(() => x.rect(-3.6, 14, 7.2, 6.5));
  room(() => x.arc(0, 0, 11, 0, Math.PI * 2));
  x.fillStyle = '#d9cab0';
  x.fillRect(10.4, -1.3, 4, 2.6); x.fillRect(-14.4, -1.3, 4, 2.6); x.fillRect(-1.3, 10.4, 2.6, 4);
  x.fillStyle = '#7a2a1c'; x.beginPath(); x.arc(0, 18, 0.6, 0, 7); x.fill();
  x.restore();
  x.fillStyle = '#2a221a'; x.textAlign = 'center';
  const t = (s, px, py, size) => { x.font = '600 ' + size + 'px ' + SERIF; x.fillText(s, px, py); };
  t('The Rotunda', 440, 560, 54); t('The Royal', 788, 552, 46); t('Hall', 788, 600, 46);
  t('Judgement Room', 178, 690, 34);
  x.textAlign = 'left';
  x.font = '400 38px ' + SANS;
  ['The full collection is in the Rotunda.', 'Right: The Savior and Grand Entrance,', 'back to back in a hall of mirrors.', 'Left: both versions of Final Judgement.'].forEach((s, i) => x.fillText(s, 80, 980 + i * 56));
  x.fillStyle = '#7a2a1c'; x.fillText('You are at the red dot.', 80, 1205);
  return texture(c);
}

// The artist's label on the back of the wrapped canvases.
export function backLabel() {
  const [c, x] = canvas(512, 256);
  x.fillStyle = '#efe6d6'; x.fillRect(0, 0, 512, 256);
  x.strokeStyle = '#8a7a60'; x.lineWidth = 4; x.strokeRect(14, 14, 484, 228);
  x.fillStyle = '#2a221a'; x.textAlign = 'center';
  x.font = 'italic 500 52px ' + SERIF; x.fillText('Final Judgement', 256, 112);
  x.font = '500 26px ' + SANS; x.fillText('KYLE FITZGERALD', 256, 170);
  return texture(c);
}

// Period frames, one finish per painting, carried over from the web gallery.
export const FRAME_STYLES = [
  { kind: 'metal', base: ['#8d8f8f', '#5c5f61', '#7a7d7e'], wear: '120,135,130', width: 0.15, bevel: 0.045, slip: 0x1c1e20, rough: 0.42, metal: 0.55 },
  { kind: 'gilt', base: ['#b98a36', '#8a5f22', '#a5782f'], wear: '245,210,120', width: 0.16, bevel: 0.05, slip: 0x3a2814, rough: 0.45, metal: 0.5 },
  { kind: 'gilt', base: ['#c99a40', '#9a6c26', '#b88a36'], wear: '250,220,140', width: 0.17, bevel: 0.03, slip: 0x5a1a14, rough: 0.4, metal: 0.5 },
  { kind: 'lacquer', base: ['#151311', '#0b0a09', '#1a1714'], wear: '60,55,48', width: 0.14, bevel: 0.025, slip: 0x0a0908, line: '#c9a04a', rough: 0.3, metal: 0.05 },
  { kind: 'metal', base: ['#7a5a32', '#4c3418', '#6a4c28'], wear: '90,120,90', width: 0.15, bevel: 0.04, slip: 0x20160c, rough: 0.5, metal: 0.5 },
  { kind: 'gilt', base: ['#d9b07a', '#b8865a', '#c99d6c'], wear: '255,225,200', width: 0.13, bevel: 0.055, slip: 0xe7dccb, rough: 0.5, metal: 0.4 },
  { kind: 'wood', base: ['#4a2c18', '#2e1a0c', '#3e2414'], wear: '120,80,45', width: 0.15, bevel: 0.03, slip: 0x14100c, line: '#b8913f', rough: 0.55, metal: 0 },
  { kind: 'lacquer', base: ['#4a1210', '#2c0806', '#3d0e0c'], wear: '110,40,30', width: 0.14, bevel: 0.035, slip: 0x120605, line: '#c9a04a', rough: 0.32, metal: 0.05 },
  { kind: 'gilt', base: ['#d7a843', '#a87826', '#c4943a'], wear: '255,230,150', width: 0.17, bevel: 0.06, slip: 0x2a1c0e, rough: 0.35, metal: 0.55 }
];
export function frameFinish(st, W, H) {
  const F = st.width, TW = W + 2 * F, TH = H + 2 * F;
  const [c, x] = canvas(768, 768 * TH / TW), w = c.width, h = c.height;
  const fx = F / TW * w, fy = F / TH * h;
  const g = x.createLinearGradient(0, 0, w, h);
  st.base.forEach((col, i) => g.addColorStop(i / 2, col));
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  if (st.kind === 'wood') {
    for (let k = 0; k < 140; k++) {
      x.strokeStyle = Math.random() < 0.6 ? 'rgba(15,8,3,0.35)' : 'rgba(150,100,55,0.18)';
      const a = Math.random() * fy, b = Math.random() * fx;
      for (const y of [a, h - a]) { x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * 0.3, y + 2, w * 0.7, y - 2, w, y); x.stroke(); }
      for (const v of [b, w - b]) { x.beginPath(); x.moveTo(v, fy); x.bezierCurveTo(v + 2, h * 0.3, v - 2, h * 0.7, v, h - fy); x.stroke(); }
    }
  } else {
    for (let k = 0; k < 260; k++) {
      const px = Math.random() * w, py = Math.random() * h, r = 10 + Math.random() * 30;
      const sp = x.createRadialGradient(px, py, 0, px, py, r);
      sp.addColorStop(0, Math.random() < 0.55 ? 'rgba(' + st.wear + ',' + (0.05 + Math.random() * 0.12) + ')' : 'rgba(20,12,6,' + (0.03 + Math.random() * 0.08) + ')');
      sp.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = sp; x.fillRect(px - r, py - r, 2 * r, 2 * r);
    }
  }
  if (st.line) { x.strokeStyle = st.line; x.lineWidth = Math.max(3, fx * 0.07); x.strokeRect(fx * 0.82, fy * 0.82, w - fx * 1.64, h - fy * 1.64); }
  return texture(c);
}

// Warm, softly lit room used only for the shine on gold and brass.
export function glow() {
  const [c, x] = canvas(512, 256);
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#fff0cc'); g.addColorStop(0.4, '#c9a878'); g.addColorStop(0.5, '#7a5a38'); g.addColorStop(0.62, '#a08058'); g.addColorStop(1, '#2a1a0e');
  x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 9; i++) {
    const px = (i + 0.5) * 512 / 9, r = x.createRadialGradient(px, 76, 0, px, 76, 26);
    r.addColorStop(0, 'rgba(255,248,225,1)'); r.addColorStop(1, 'rgba(255,248,225,0)');
    x.fillStyle = r; x.fillRect(px - 26, 50, 52, 52);
  }
  const t = texture(c); t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
export function softShadow() {
  const [c, x] = canvas(128, 128);
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.5, 'rgba(0,0,0,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return texture(c);
}
