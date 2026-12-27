// Lettered cards that hang in the air: hall names and the controls.
import * as THREE from 'three';

const SERIF = '"Cormorant Garamond", "Iowan Old Style", Georgia, serif';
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


// Black lacquer lettered in gold leaf.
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
