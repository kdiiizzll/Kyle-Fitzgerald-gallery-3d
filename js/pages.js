// The printed pages of the Bible: fetches a page's lines (already broken and paged, see bible/) and draws it.
// A line starts with its kind. In the words: _ turns italics on or off (words the translators supplied), ~ turns the red letters of Jesus on or off, #3; is a verse number.
export const PAGE = { w: 1024, h: 1456, top: 122, line: 35, rows: 36, col: 421, gap: 28, outer: 62, title: 8, size: 31 };
const SERIF = '"Crimson Pro", "Iowan Old Style", Georgia, serif', INK = '#1b1613', RED = '#a01c16', P = PAGE;
const face = (it, size, bold) => (it ? 'italic ' : '') + (bold ? 700 : 500) + ' ' + size + 'px ' + SERIF;
let on = null; const pen = (x, f) => { if (on !== x || x.font0 !== f) { x.font = f; x.font0 = f; on = x; } };

// ---------- Words: LORD and GOD in small capitals, italics, red, verse numbers ----------
function pieces(word) {
  const out = []; let m = /^#(\d+);/.exec(word); if (m) { out.push({ n: m[1] }); word = word.slice(m[0].length); }
  for (const bit of word.split(/([_~]|LORD(?:’S)?|GOD)/)) { if (!bit) continue; if (bit === '_') out.push({ it: 1 }); else if (bit === '~') out.push({ red: 1 }); else if (/^(LORD|GOD)/.test(bit)) { out.push({ t: bit[0] }, { t: bit.slice(1), small: 1 }); } else out.push({ t: bit }); }
  return out;
}
export function put(x, word, st, at, y, draw = true) { // returns where the word ends; st carries italics and red along the line
  for (const b of pieces(word)) {
    if (b.it) st.it = !st.it; else if (b.red) st.red = !st.red;
    else if (b.n) { pen(x, face(false, 20, true)); if (draw) { x.fillStyle = INK; x.fillText(b.n, at, y - 8); } at += x.measureText(b.n).width + 5; }
    else { pen(x, face(st.it, b.small ? 25 : P.size, false)); if (draw) { x.fillStyle = st.red ? RED : INK; x.fillText(b.t, at, y); } at += x.measureText(b.t).width; }
  }
  return at;
}
export const space = (x) => { pen(x, face(false, P.size, false)); return x.measureText(' ').width; };
export const capWidth = (x, c) => { pen(x, face(false, 86, false)); return x.measureText(c).width + 9; };
export const LOOSE = 4.2;                            // a line that would need wider gaps than this is left ragged
function line(x, words, x0, w, y, full) {
  const st = {}, list = words.split(' '); let sum = 0; for (const v of list) sum += put(x, v, st, 0, 0, false);
  const s = space(x), n = list.length - 1, even = (w - sum) / n, gap = full && n && even < s * LOOSE ? even : s; st.it = st.red = false; let at = x0;
  const squeeze = full && gap < s * 0.6 ? w / (sum + n * s * 0.6) : 1; if (squeeze < 1) { x.save(); x.translate(x0, 0); x.scale(squeeze, 1); x.translate(-x0, 0); }      // only if another typeface had to stand in
  for (const v of list) at = put(x, v, st, at, y) + (squeeze < 1 ? s * 0.6 : gap); if (squeeze < 1) x.restore();
}
function spaced(x, text, cx, y, font, track) { x.letterSpacing = track + 'px'; pen(x, font); x.textAlign = 'center'; x.fillText(text, cx + track / 2, y); x.textAlign = 'left'; x.letterSpacing = '0px'; }
function fitted(x, text, cx, y, size, max, track) { do { x.letterSpacing = track + 'px'; pen(x, face(false, size, true)); size -= 3; } while (x.measureText(text).width > max && size > 16); x.textAlign = 'center'; x.fillText(text, cx + track / 2, y); x.textAlign = 'left'; x.letterSpacing = '0px'; }

function paper(x, p) {
  const left = p % 2 === 0; x.fillStyle = '#f4ecda'; x.fillRect(0, 0, P.w, P.h); const g = x.createLinearGradient(left ? P.w : 0, 0, left ? 0 : P.w, 0); g.addColorStop(0, 'rgba(120,84,40,0.16)'); g.addColorStop(0.12, 'rgba(120,84,40,0.03)'); g.addColorStop(0.9, 'rgba(120,84,40,0)'); g.addColorStop(1, 'rgba(120,84,40,0.1)'); x.fillStyle = g; x.fillRect(0, 0, P.w, P.h);
}
const ornament = (x, cx, y, w) => { x.strokeStyle = x.fillStyle = INK; x.lineWidth = 1.6; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(cx + s * 16, y); x.lineTo(cx + s * w, y); x.stroke(); } x.beginPath(); x.moveTo(cx, y - 8); x.lineTo(cx + 8, y); x.lineTo(cx, y + 8); x.lineTo(cx - 8, y); x.fill(); };

// ---------- The book's contents ----------
const files = new Map(); let index = null;
const get = (u, how) => { if (!files.has(u)) files.set(u, fetch(u).then((r) => { if (!r.ok) throw new Error(u + ' is missing'); return r[how](); }).catch((e) => { files.delete(u); throw e; })); return files.get(u); };
export async function openIndex() { index = await get('bible/index.json', 'json'); return index; }
export const FRONT = 5;                              // pages before Genesis: endpaper, title page, two pages of contents, Old Testament
export function bookAt(p) { let i = -1; if (index) for (let k = 0; k < index.books.length; k++) if (index.books[k].p <= p) i = k; return i; }
const texts = new Map(); export async function fetchPage(p) { const i = bookAt(p); if (i >= 0 && !texts.has(i)) texts.set(i, (await get('bible/' + String(i + 1).padStart(2, '0') + '.txt', 'text')).split('\f')); }
const listing = (p) => (p === 2 ? [0, 39, 20, 53] : [39, 66, 14, 74]), LISTED = 318;      // each contents page: which books, how many to a column, how far apart
const listLeft = (p, k) => (p % 2 ? P.w - P.outer - P.col * 2 - P.gap : P.outer) + k * (P.col + P.gap);
export function bookOnContents(p, u, v) { if (p !== 2 && p !== 3) return -1; const [a, b, n, s] = listing(p), i = Math.floor((v * P.h - LISTED + s * 0.68) / s), k = u * P.w < listLeft(p, 1) - P.gap / 2 ? 0 : 1, q = a + k * n + i; return i >= 0 && i < n && q < b && u > 0.03 && u < 0.97 ? q : -1; }

export function drawPage(x, p, lit = -1) {           // after fetchPage. lit: a book in the contents that is being pointed at
  const i = bookAt(p), b = index.books[i], body = b && p < b.p + b.n ? (texts.get(i) || [])[p - b.p] : null, left = p % 2 === 0, x0 = left ? P.outer : P.w - P.outer - P.col * 2 - P.gap, cx = x0 + P.col + P.gap / 2; on = null;
  paper(x, p); x.fillStyle = INK; x.textBaseline = 'alphabetic';
  if (p === 1) {
    x.strokeStyle = INK; x.lineWidth = 5; x.strokeRect(96, 90, P.w - 160, P.h - 180); x.lineWidth = 1.5; x.strokeRect(108, 102, P.w - 184, P.h - 204); const c = 528; spaced(x, 'THE', c, 240, face(false, 40, false), 10); fitted(x, 'HOLY BIBLE', c, 370, 128, 760, 6); spaced(x, 'CONTAINING THE', c, 450, face(false, 28, false), 5); spaced(x, 'OLD AND NEW TESTAMENTS', c, 516, face(false, 48, true), 4); ornament(x, c, 580, 190);
    ['TRANSLATED OUT OF THE ORIGINAL TONGUES', 'AND WITH THE FORMER TRANSLATIONS', 'DILIGENTLY COMPARED AND REVISED', 'BY HIS MAJESTY’S SPECIAL COMMAND'].forEach((t, k) => spaced(x, t, c, 660 + k * 46, face(false, 27, false), 3)); spaced(x, 'Appointed to be read in Churches', c, 880, face(true, 36, false), 0); ornament(x, c, 950, 120); spaced(x, 'AUTHORIZED', c, 1080, face(false, 34, false), 9); fitted(x, 'KING JAMES VERSION', c, 1148, 58, 760, 5); spaced(x, 'The words of Christ in red', c, 1230, face(true, 32, false), 0); return;
  }
  if (p === 2 || p === 3) {
    const [a, e, n, s] = listing(p); spaced(x, p === 2 ? 'THE NAMES AND ORDER OF' : 'THE BOOKS OF', cx, 116, face(false, 26, false), 4); fitted(x, p === 2 ? 'THE OLD TESTAMENT' : 'THE NEW TESTAMENT', cx, 188, 60, 830, 3); ornament(x, cx, 232, 160);
    for (let k = a; k < e; k++) { const c = Math.floor((k - a) / n), y = LISTED + ((k - a) % n) * s, xl = listLeft(p, c) + 8, xr = xl + P.col - 16, q = index.books[k]; if (k === lit) { x.fillStyle = 'rgba(190,140,50,0.38)'; x.fillRect(xl - 8, y - s * 0.68, P.col, s); } x.fillStyle = INK; pen(x, face(false, 34, false)); x.fillText(q.name, xl, y); const from = xl + x.measureText(q.name).width + 12; pen(x, face(false, 28, false)); const r = String(q.p - FRONT + 1), to = xr - x.measureText(r).width; x.fillText(r, to, y); x.fillStyle = '#8a7a60'; for (let d = Math.ceil(from / 14) * 14; d < to - 10; d += 14) x.fillRect(d, y - 3, 2.4, 2.4); }
    x.fillStyle = INK; spaced(x, p === 2 ? 'Touch a book to turn to it' : 'Touch the ribbon to come back here', cx, P.h - 50, face(true, 30, false), 0); return;
  }
  if (p === FRONT - 1 || (index.nt && p === index.nt)) { const old = p === FRONT - 1; spaced(x, 'THE', cx, 560, face(false, 38, false), 8); fitted(x, old ? 'OLD TESTAMENT' : 'NEW TESTAMENT', cx, 670, 96, 800, 5); if (!old) spaced(x, 'OF OUR LORD AND SAVIOUR JESUS CHRIST', cx, 740, face(false, 30, true), 3); ornament(x, cx, 800, 200); return; }
  if (body === null || body === undefined) return;

  const cols = body.split('\v'), first = cols[0].split('\n'), head = first.shift().slice(1); cols[0] = first.join('\n'); let start = 0;
  spaced(x, '', 0, 0, face(false, 25, true), 0); pen(x, face(false, 27, true)); const label = b.name.toUpperCase() + ' ' + head, no = String(p - FRONT + 1); x.textAlign = left ? 'left' : 'right'; x.fillText(label, left ? x0 : x0 + P.col * 2 + P.gap, 76); x.textAlign = left ? 'right' : 'left'; pen(x, face(false, 25, false)); x.fillText(no, left ? x0 + P.col * 2 + P.gap : x0, 76); x.textAlign = 'left'; x.fillRect(x0, 90, P.col * 2 + P.gap, 1.6);
  if (p === b.p) { const [a, big, c] = b.title; start = P.title; if (a) spaced(x, a.toUpperCase(), cx, 158, face(false, 27, false), 3); fitted(x, big.toUpperCase(), cx, 252, 92, 800, 4); if (c) spaced(x, c.toUpperCase(), cx, 304, face(false, 24, false), 2); ornament(x, cx, 346, 170); }
  let deep = 0;
  cols.forEach((text, k) => {
    let y = P.top + start * P.line + 24, cx0 = x0 + k * (P.col + P.gap), pad = 0;
    for (const l of text ? text.split('\n') : []) {
      const kind = l[0], s = l.slice(1);
      if (kind === 'C') { x.fillStyle = INK; spaced(x, s, cx0 + P.col / 2, y + P.line - 5, face(false, 25, true), 3); y += P.line * 2; }
      else if (kind === 'B') { x.fillStyle = INK; spaced(x, s.toUpperCase(), cx0 + P.col / 2, y + 2, face(false, 28, true), 4); y += P.line; }
      else if (kind === 'H') { const st = {}; let w = 0; for (const v of s.split(' ')) w += put(x, v, st, 0, 0, false) + space(x); st.it = st.red = false; let at = cx0 + (P.col - w + space(x)) / 2; for (const v of s.split(' ')) at = put(x, v, st, at, y) + space(x); y += P.line; }
      else if (kind === '-') y += P.line;
      else if (kind === 'D' || kind === 'E') { const c = s[0], r = s[1] === '~'; if (kind === 'D') { x.fillStyle = r ? RED : INK; pen(x, face(false, 86, false)); x.fillText(c, cx0, y + P.line); } pad = capWidth(x, c); line(x, s.slice(3), cx0 + pad, P.col - pad, y, s[2] === 'j'); y += P.line; }
      else { pad = kind === 'J' || kind === 'L' ? 16 : 0; line(x, s, cx0 + pad, P.col - pad, y, kind === 'j' || kind === 'J'); y += P.line; }
    }
    deep = Math.max(deep, y);
  });
  if (i === index.books.length - 1 && p === b.p + b.n - 1) { ornament(x, cx, deep + 40, 200); spaced(x, "THE END", cx, deep + 120, face(false, 40, true), 8); }
  x.fillStyle = 'rgba(40,30,22,0.55)'; x.fillRect(x0 + P.col + P.gap / 2 - 0.7, P.top + start * P.line - 6, 1.4, deep - P.top - start * P.line - 8);
}
