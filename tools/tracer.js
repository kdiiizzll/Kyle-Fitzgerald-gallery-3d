// Worker: traces light through a hall. Holds the triangles in a tree and answers batches of points.
let P, N0, nodeB, nodeI, order, cast, alb, emi, E, I, lights = [], DIRS = null, inst = 0;
onmessage = (m) => { const d = m.data; const r = ({ build, scene, direct, gather, light })[d.op](d); postMessage(r.out, r.move || []); };
// Binned tree over triangles
function build(d) {
  const { pos, idx } = d, n = idx.length / 3, bmin = new Float32Array(n * 3), bmax = new Float32Array(n * 3), cen = new Float32Array(n * 3);
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const a = pos[idx[t * 3] * 3 + k], b = pos[idx[t * 3 + 1] * 3 + k], c = pos[idx[t * 3 + 2] * 3 + k]; bmin[t * 3 + k] = Math.min(a, b, c); bmax[t * 3 + k] = Math.max(a, b, c); cen[t * 3 + k] = (bmin[t * 3 + k] + bmax[t * 3 + k]) / 2; }
  const ord = new Uint32Array(n); for (let i = 0; i < n; i++) ord[i] = i;
  const B = new Float32Array(n * 2 * 6), Q = new Int32Array(n * 2 * 2); let nn = 1; const stack = [[0, 0, n]], NB = 16;
  while (stack.length) {
    const [id, s, e] = stack.pop(); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9];
    for (let i = s; i < e; i++) { const t = ord[i] * 3; for (let k = 0; k < 3; k++) { if (bmin[t + k] < lo[k]) lo[k] = bmin[t + k]; if (bmax[t + k] > hi[k]) hi[k] = bmax[t + k]; if (cen[t + k] < cl[k]) cl[k] = cen[t + k]; if (cen[t + k] > ch[k]) ch[k] = cen[t + k]; } }
    for (let k = 0; k < 3; k++) { B[id * 6 + k] = lo[k]; B[id * 6 + 3 + k] = hi[k]; }
    const cnt = e - s; let best = 1e30, bk = -1, bs = 0;
    if (cnt > 4) for (let k = 0; k < 3; k++) {
      const w = ch[k] - cl[k]; if (w < 1e-6) continue; const c = new Int32Array(NB), l = new Float32Array(NB * 3).fill(1e9), h = new Float32Array(NB * 3).fill(-1e9);
      for (let i = s; i < e; i++) { const t = ord[i] * 3, b = Math.min(NB - 1, (cen[t + k] - cl[k]) / w * NB | 0); c[b]++; for (let j = 0; j < 3; j++) { if (bmin[t + j] < l[b * 3 + j]) l[b * 3 + j] = bmin[t + j]; if (bmax[t + j] > h[b * 3 + j]) h[b * 3 + j] = bmax[t + j]; } }
      const ra = new Float32Array(NB), rc = new Int32Array(NB); const area = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
      let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], q = 0; for (let i = NB - 1; i > 0; i--) { for (let j = 0; j < 3; j++) { a[j] = Math.min(a[j], l[i * 3 + j]); b[j] = Math.max(b[j], h[i * 3 + j]); } q += c[i]; ra[i] = area(a, b); rc[i] = q; }
      a = [1e9, 1e9, 1e9]; b = [-1e9, -1e9, -1e9]; q = 0; for (let i = 0; i < NB - 1; i++) { for (let j = 0; j < 3; j++) { a[j] = Math.min(a[j], l[i * 3 + j]); b[j] = Math.max(b[j], h[i * 3 + j]); } q += c[i]; if (!q || !rc[i + 1]) continue; const cost = area(a, b) * q + ra[i + 1] * rc[i + 1]; if (cost < best) { best = cost; bk = k; bs = cl[k] + w * (i + 1) / NB; } }
    }
    if (bk < 0) { Q[id * 2] = s; Q[id * 2 + 1] = cnt; continue; }
    const w = ch[bk] - cl[bk]; let i = s, j = e - 1; const side = (t) => (cen[t * 3 + bk] - cl[bk]) / w * NB; const cut = Math.round((bs - cl[bk]) / w * NB);
    while (i <= j) { if ((Math.min(NB - 1, side(ord[i]) | 0)) < cut) i++; else { const t = ord[i]; ord[i] = ord[j]; ord[j] = t; j--; } }
    if (i === s || i === e) i = (s + e) >> 1;
    const L = nn; nn += 2; Q[id * 2] = L; Q[id * 2 + 1] = 0; stack.push([L, s, i], [L + 1, i, e]);
  }
  return { out: { nodeB: B.slice(0, nn * 6), nodeI: Q.slice(0, nn * 2), order: ord } };
}
function scene(d) {
  nodeB = d.nodeB; nodeI = d.nodeI; order = d.order; const n = order.length; I = d.idx; const pos = d.pos;
  P = new Float32Array(n * 9); cast = new Uint8Array(n); alb = d.alb; emi = d.emi; lights = d.lights;
  for (let i = 0; i < n; i++) { const t = order[i]; for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) P[i * 9 + v * 3 + k] = pos[I[t * 3 + v] * 3 + k]; for (let v = 1; v < 3; v++) for (let k = 0; k < 3; k++) P[i * 9 + v * 3 + k] -= P[i * 9 + k]; cast[i] = d.cast[t]; }
  return { out: 1 };
}
function light(d) { E = d.E; return { out: 1 }; }
const st = new Int32Array(96); let hT, hU, hV, hI, hB;
function trace(ox, oy, oz, dx, dy, dz, tmax, any) {
  const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); hT = tmax; hI = -1; let sp = 0; st[sp++] = 0;
  const box = (n) => { const b = n * 6; let a = (nodeB[b] - ox) * ix, c = (nodeB[b + 3] - ox) * ix, lo = a < c ? a : c, hi = a < c ? c : a; a = (nodeB[b + 1] - oy) * iy; c = (nodeB[b + 4] - oy) * iy; if (a > c) { const t = a; a = c; c = t; } if (a > lo) lo = a; if (c < hi) hi = c; a = (nodeB[b + 2] - oz) * iz; c = (nodeB[b + 5] - oz) * iz; if (a > c) { const t = a; a = c; c = t; } if (a > lo) lo = a; if (c < hi) hi = c; return hi >= lo && hi > 0 && lo < hT ? lo : 1e30; };
  while (sp) {
    const n = st[--sp], c = nodeI[n * 2 + 1], f = nodeI[n * 2];
    if (c) for (let i = f; i < f + c; i++) {
      if (any && !(cast[i] & 1)) continue; const p = i * 9, ax = P[p + 3], ay = P[p + 4], az = P[p + 5], bx = P[p + 6], by = P[p + 7], bz = P[p + 8];
      const px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz; if (det > -1e-12 && det < 1e-12) continue; const q = 1 / det;
      const tx = ox - P[p], ty = oy - P[p + 1], tz = oz - P[p + 2], u = (tx * px + ty * py + tz * pz) * q; if (u < 0 || u > 1) continue;
      const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (dx * qx + dy * qy + dz * qz) * q; if (v < 0 || u + v > 1) continue;
      const t = (bx * qx + by * qy + bz * qz) * q; if (t > 1e-4 && t < hT) { hT = t; hU = u; hV = v; hI = i; hB = det < 0 && !(cast[i] & 2); if (any) return true; }
    } else { const a = box(f), b = box(f + 1); if (a < b) { if (b < 1e29) st[sp++] = f + 1; if (a < 1e29) st[sp++] = f; } else { if (a < 1e29) st[sp++] = f; if (b < 1e29) st[sp++] = f + 1; } }
  }
  return hI >= 0;
}
// Direct light at points: out 7 floats [r,g,b, dirx,diry,dirz, share from picture lamps] + quick openness
const disk = [[0, 0], [0.7, 0.2], [-0.5, 0.6], [0.1, -0.85], [-0.75, -0.35], [0.45, 0.75], [0.8, -0.5], [-0.2, 0.25]];
function direct(d) {
  const { p, n, quick } = d, c = p.length / 3, o = new Float32Array(c * 8), O = 0.004;
  for (let i = 0; i < c; i++) {
    const nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2], x = p[i * 3] + nx * O, y = p[i * 3 + 1] + ny * O, z = p[i * 3 + 2] + nz * O; let pic = 0, tot = 0;
    for (const l of lights) {
      let lx = l.p[0] - x, ly = l.p[1] - y, lz = l.p[2] - z, dist = Math.hypot(lx, ly, lz), a = 1;
      if (l.dir && !l.cone) { lx = -l.dir[0]; ly = -l.dir[1]; lz = -l.dir[2]; dist = 30; } else { if (dist > l.dist) continue; lx /= dist; ly /= dist; lz /= dist; a = Math.pow(1 - dist / l.dist, l.decay); }
      const nl = nx * lx + ny * ly + nz * lz; if (nl <= 0) continue;
      if (l.cone) { const g = -(lx * l.dir[0] + ly * l.dir[1] + lz * l.dir[2]); if (g <= l.cone[0]) continue; let q = Math.min(1, (g - l.cone[0]) / (l.cone[1] - l.cone[0])); a *= q * q * (3 - 2 * q); }
      if (a * nl * l.I < 0.001) continue;
      let vis = 1;
      if (l.r) { const m = quick ? 4 : 8, ux = Math.abs(ly) > 0.9 ? 1 : 0, uy = ux ? 0 : 1, ax = uy * lz, ay = -ux * lz, az = ux * ly - uy * lx, al = Math.hypot(ax, ay, az), bx = (ly * az - lz * ay) / al, by = (lz * ax - lx * az) / al, bz = (lx * ay - ly * ax) / al; let h = 0;
        for (let s = 0; s < m; s++) { const e = disk[s], tx = lx * dist + (ax / al * e[0] + bx * e[1]) * l.r, ty = ly * dist + (ay / al * e[0] + by * e[1]) * l.r, tz = lz * dist + (az / al * e[0] + bz * e[1]) * l.r, q = Math.hypot(tx, ty, tz); if (!trace(x, y, z, tx / q, ty / q, tz / q, q - 0.05, true)) h++; } vis = h / m; }
      const k = a * nl * vis * l.I; if (!k) continue; const w = k * (l.c[0] + l.c[1] + l.c[2]) / 3;
      o[i * 8] += k * l.c[0]; o[i * 8 + 1] += k * l.c[1]; o[i * 8 + 2] += k * l.c[2]; o[i * 8 + 3] += lx * w; o[i * 8 + 4] += ly * w; o[i * 8 + 5] += lz * w; tot += w; if (l.cone) pic += w;
    }
    o[i * 8 + 6] = pic;
    if (quick) { const D = dirs(20); let open = 0, hid = 0; frame(nx, ny, nz); for (let s = 0; s < 20; s++) { const a = D[s * 3], b = D[s * 3 + 1], e = D[s * 3 + 2]; const h = trace(x, y, z, T0 * a + B0 * b + nx * e, T1 * a + B1 * b + ny * e, T2 * a + B2 * b + nz * e, 1.2, false); open += h ? hT / 1.2 : 1; if (h && (hB || hT < 0.03)) hid++; } o[i * 8 + 7] = open / 20; o[i * 8 + 6] = hid / 20; }
  }
  return { out: o, move: [o.buffer] };
}
const cacheD = {};
function dirs(n) { if (cacheD[n]) return cacheD[n]; const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, a = i * 2.399963, r = Math.sqrt(u); o[i * 3] = r * Math.cos(a); o[i * 3 + 1] = r * Math.sin(a); o[i * 3 + 2] = Math.sqrt(1 - u); } return (cacheD[n] = o); }
let T0, T1, T2, B0, B1, B2;
function frame(x, y, z) { const s = z >= 0 ? 1 : -1, a = -1 / (s + z), b = x * y * a; T0 = 1 + s * x * x * a; T1 = s * b; T2 = -s * x; B0 = b; B1 = s + y * y * a; B2 = -y; }
// Light arriving from every other surface: out 9 floats [r,g,b, dir xyz, openness, crevice, facing the back of things]
function gather(d) {
  const { p, n, rays } = d, c = p.length / 3, o = new Float32Array(c * 10), D = dirs(rays), O = 0.004;
  for (let i = 0; i < c; i++) {
    const nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2], x = p[i * 3] + nx * O, y = p[i * 3 + 1] + ny * O, z = p[i * 3 + 2] + nz * O; frame(nx, ny, nz); let r = 0, g = 0, b = 0, sx = 0, sy = 0, sz = 0, op = 0, cr = 0, back = 0, near = 0;
    for (let s = 0; s < rays; s++) {
      const a = D[s * 3], e = D[s * 3 + 1], h = D[s * 3 + 2], dx = T0 * a + B0 * e + nx * h, dy = T1 * a + B1 * e + ny * h, dz = T2 * a + B2 * e + nz * h;
      if (!trace(x, y, z, dx, dy, dz, 60, false)) { op++; continue; }
      if (hB) { back++; continue; } if (hT < 0.03) near++; const t = order[hI], v0 = I[t * 3] * 3, v1 = I[t * 3 + 1] * 3, v2 = I[t * 3 + 2] * 3, w = 1 - hU - hV, q = t * 3;
      const lr = alb[q] * (E[v0] * w + E[v1] * hU + E[v2] * hV) + emi[q], lg = alb[q + 1] * (E[v0 + 1] * w + E[v1 + 1] * hU + E[v2 + 1] * hV) + emi[q + 1], lb = alb[q + 2] * (E[v0 + 2] * w + E[v1 + 2] * hU + E[v2 + 2] * hV) + emi[q + 2];
      r += lr; g += lg; b += lb; const m = (lr + lg + lb) / 3; sx += dx * m; sy += dy * m; sz += dz * m; op += Math.min(1, hT / 2.2); if (hT < 0.06) cr += 1 - hT / 0.06;
    }
    const k = 1 / Math.max(rays * 0.2, rays - back), j = i * 10; o[j] = r * k; o[j + 1] = g * k; o[j + 2] = b * k; o[j + 3] = sx * k; o[j + 4] = sy * k; o[j + 5] = sz * k; o[j + 6] = op * k; o[j + 7] = cr * k; o[j + 9] = (back + near) / rays;
  }
  return { out: o, move: [o.buffer] };
}
