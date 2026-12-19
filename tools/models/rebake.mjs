// A tidy new texture layout for a light model, and the heavy original's surface copied onto it.
// Tripo cuts its texture into thousands of touching scraps, which smear into each other once shrunk.
const AX = [[0, 2, 1], [1, 0, 2], [2, 0, 1]]; // facing axis -> which two axes lie flat on the page

// corners: each triangle corner gets its own page position. Returns { uv: Float32Array(tris*6), charts }
export function unwrap(pos, idx, W, pad = 2) {
  const nt = idx.length / 3, dir = new Uint8Array(nt), face = new Float32Array(nt * 3), area = new Float32Array(nt), edge = new Map(), nb = new Int32Array(nt * 3).fill(-1), n = pos.length / 3;
  const P = (t, c, a) => pos[idx[t * 3 + c] * 3 + a];
  for (let t = 0; t < nt; t++) {
    const e = [0, 1, 2].map(a => P(t, 1, a) - P(t, 0, a)), f = [0, 1, 2].map(a => P(t, 2, a) - P(t, 0, a));
    const m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], k = m.map(Math.abs), a = k[0] > k[1] ? (k[0] > k[2] ? 0 : 2) : (k[1] > k[2] ? 1 : 2);
    dir[t] = a * 2 + (m[a] < 0 ? 1 : 0); area[t] = Math.hypot(...m); for (let q = 0; q < 3; q++) face[t * 3 + q] = m[q] / (area[t] || 1);
    for (let c = 0; c < 3; c++) { const i = idx[t * 3 + c], j = idx[t * 3 + (c + 1) % 3], key = Math.min(i, j) * n + Math.max(i, j), o = edge.get(key); if (o === undefined) edge.set(key, t * 3 + c); else { nb[t * 3 + c] = (o / 3) | 0; nb[o] = t; } }
  }
  // grow flat patches that face one way and never fold over themselves
  const chart = new Int32Array(nt).fill(-1), charts = [], R = 500;
  const order = Array.from({ length: nt }, (_, t) => t).sort((a, b) => area[b] - area[a]), leans = (t, d) => face[t * 3 + (d >> 1)] * (d & 1 ? -1 : 1) > 0.4;
  for (const seed of order) {
    if (chart[seed] >= 0) continue;
    const id = charts.length, d = dir[seed], [, ua, va] = AX[d >> 1], c = { d, ua, va, tris: [], lo: [9, 9], hi: [-9, -9] }, taken = new Set(), st = [seed], tried = new Set([seed]);
    while (st.length) {
      const t = st.pop(); if (chart[t] >= 0 || (t !== seed && !leans(t, d))) continue;
      const u = [0, 1, 2].map(k => P(t, k, ua) * R), v = [0, 1, 2].map(k => P(t, k, va) * R), cells = [];
      const ar = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0]); let clash = false;
      for (let y = Math.floor(Math.min(...v)); y <= Math.max(...v) && !clash; y++) for (let x = Math.floor(Math.min(...u)); x <= Math.max(...u); x++) {
        const w1 = ((x - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (y - v[0])) / ar, w2 = ((u[1] - u[0]) * (y - v[0]) - (x - u[0]) * (v[1] - v[0])) / ar;
        if (!(w1 > 1e-4 && w2 > 1e-4 && w1 + w2 < 0.9999)) continue;
        const q = (y + 4096) * 8192 + x + 4096; if (taken.has(q)) { clash = true; break; } cells.push(q);
      }
      if (clash) continue;
      for (const q of cells) taken.add(q);
      chart[t] = id; c.tris.push(t);
      for (let k = 0; k < 3; k++) { c.lo[0] = Math.min(c.lo[0], u[k] / R); c.hi[0] = Math.max(c.hi[0], u[k] / R); c.lo[1] = Math.min(c.lo[1], v[k] / R); c.hi[1] = Math.max(c.hi[1], v[k] / R); }
      for (let k = 0; k < 3; k++) { const o = nb[t * 3 + k]; if (o >= 0 && !tried.has(o)) { tried.add(o); st.push(o); } }
    }
    if (c.tris.length) charts.push(c);
  }
  // pack them on shelves, as big as still fits (wide ones lie flat)
  for (const c of charts) { c.w = c.hi[0] - c.lo[0]; c.h = c.hi[1] - c.lo[1]; c.rot = c.h > c.w; if (c.rot) [c.w, c.h] = [c.h, c.w]; }
  const sorted = [...charts].sort((a, b) => b.h - a.h);
  const pack = s => { let x = 0, y = 0, row = 0; for (const c of sorted) { const w = Math.ceil(c.w * s) + pad * 2, h = Math.ceil(c.h * s) + pad * 2; if (w > W) return false; if (x + w > W) { x = 0; y += row; row = 0; } if (y + h > W) return false; c.x = x + pad; c.y = y + pad; x += w; row = Math.max(row, h); } return true; };
  let lo = 1, hi = W * 4; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (pack(m)) lo = m; else hi = m; }
  if (!pack(lo)) throw new Error('the texture is too small for this many patches');
  const uv = new Float32Array(nt * 6), gu = new Float32Array(nt * 3), gv = new Float32Array(nt * 3);
  for (const c of charts) for (const t of c.tris) {
    for (let k = 0; k < 3; k++) { let a = P(t, k, c.ua) - c.lo[0], b = P(t, k, c.va) - c.lo[1]; if (c.rot) [a, b] = [b, a]; uv[t * 6 + k * 2] = c.x + a * lo; uv[t * 6 + k * 2 + 1] = c.y + b * lo; }
    gu[t * 3 + (c.rot ? c.va : c.ua)] = 1; gv[t * 3 + (c.rot ? c.ua : c.va)] = 1; // which way the page's x and y run in space
  }
  return { uv, gu, gv, charts: charts.length, scale: lo };
}

// samples: { p: xyz, n: xyz, c: r g b rough metal mask } one per heavy triangle
export function bake(pos, nor, idx, un, W, S) {
  const G = 240, n = S.p.length / 3, head = new Int32Array(G * G * G).fill(-1), next = new Int32Array(n);
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < n * 3; i++) { const a = i % 3; if (S.p[i] < lo[a]) lo[a] = S.p[i]; if (S.p[i] > hi[a]) hi[a] = S.p[i]; }
  const cell = Math.max(...hi.map((v, a) => v - lo[a])) / (G - 1) + 1e-9, gi = (v, a) => Math.max(0, Math.min(G - 1, ((v - lo[a]) / cell) | 0));
  for (let i = 0; i < n; i++) { const q = (gi(S.p[i * 3], 0) * G + gi(S.p[i * 3 + 1], 1)) * G + gi(S.p[i * 3 + 2], 2); next[i] = head[q]; head[q] = i; }
  const base = Buffer.alloc(W * W * 3), rm = Buffer.alloc(W * W * 3), nm = Buffer.alloc(W * W * 3), full = new Uint8Array(W * W), h2 = (0.6 / un.scale) ** 2, near = [], nd = [];
  for (let t = 0; t < idx.length / 3; t++) {
    const u = [0, 1, 2].map(k => un.uv[t * 6 + k * 2]), v = [0, 1, 2].map(k => un.uv[t * 6 + k * 2 + 1]), ar = (u[1] - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (v[1] - v[0]); if (!ar) continue;
    const V = [0, 1, 2].map(k => idx[t * 3 + k] * 3);
    for (let y = Math.max(0, Math.floor(Math.min(...v)) - 1); y <= Math.min(W - 1, Math.ceil(Math.max(...v))); y++) for (let x = Math.max(0, Math.floor(Math.min(...u)) - 1); x <= Math.min(W - 1, Math.ceil(Math.max(...u))); x++) {
      const X = x + 0.5, Y = y + 0.5, e = 0.001; let w1 = ((X - u[0]) * (v[2] - v[0]) - (u[2] - u[0]) * (Y - v[0])) / ar, w2 = ((u[1] - u[0]) * (Y - v[0]) - (X - u[0]) * (v[1] - v[0])) / ar;
      const inside = w1 >= -e && w2 >= -e && w1 + w2 <= 1 + e, q = y * W + x; if (full[q] === 2 || !inside) continue;
      const w0 = 1 - w1 - w2, p = [0, 1, 2].map(a => pos[V[0] + a] * w0 + pos[V[1] + a] * w1 + pos[V[2] + a] * w2); let N = [0, 1, 2].map(a => nor[V[0] + a] * w0 + nor[V[1] + a] * w1 + nor[V[2] + a] * w2); const nl = Math.hypot(...N) || 1; N = N.map(z => z / nl);
      let best = 1e9; near.length = nd.length = 0;
      for (let r = 1; r <= 5 && !near.length; r += 2) {
        const g = p.map(gi);
        for (let a = Math.max(0, g[0] - r); a <= Math.min(G - 1, g[0] + r); a++) for (let b = Math.max(0, g[1] - r); b <= Math.min(G - 1, g[1] + r); b++) for (let c = Math.max(0, g[2] - r); c <= Math.min(G - 1, g[2] + r); c++)
          for (let i = head[(a * G + b) * G + c]; i >= 0; i = next[i]) {
            if (S.n[i * 3] * N[0] + S.n[i * 3 + 1] * N[1] + S.n[i * 3 + 2] * N[2] < 0.25) continue;
            const dx = S.p[i * 3] - p[0], dy = S.p[i * 3 + 1] - p[1], dz = S.p[i * 3 + 2] - p[2], dn = dx * N[0] + dy * N[1] + dz * N[2], d = dx * dx + dy * dy + dz * dz - dn * dn * 0.7;
            if (d < best) best = d; if (d < best + h2 * 6) { near.push(i); nd.push(d); }
          }
      }
      const C = [0, 0, 0, 0, 0, 0], M = [0, 0, 0]; let ws = 0;
      for (let k = 0; k < near.length; k++) { if (nd[k] > best + h2 * 6) continue; const w = Math.exp(-(nd[k] - best) / h2), i = near[k]; ws += w; for (let a = 0; a < 6; a++) C[a] += S.c[i * 6 + a] * w; for (let a = 0; a < 3; a++) M[a] += S.n[i * 3 + a] * w; }
      if (!ws) continue;
      full[q] = 2; for (let a = 0; a < 3; a++) base[q * 3 + a] = C[a] / ws;
      rm[q * 3] = C[5] / ws; rm[q * 3 + 1] = C[3] / ws; rm[q * 3 + 2] = C[4] / ws;
      // the fine surface direction, written the way three.js reads it back (page x, page y, straight out)
      const flat = (g, s) => { const a = [g[t * 3], g[t * 3 + 1], g[t * 3 + 2]], d = a[0] * N[0] + a[1] * N[1] + a[2] * N[2]; return a.map((z, k) => s * (z - N[k] * d)); };
      const A = flat(un.gu, 1), B = flat(un.gv, -1), s = 1 / Math.max(Math.hypot(...A), Math.hypot(...B), 1e-6);
      for (let k = 0; k < 3; k++) { A[k] *= s; B[k] *= s; }
      const aa = A[0] * A[0] + A[1] * A[1] + A[2] * A[2], bb = B[0] * B[0] + B[1] * B[1] + B[2] * B[2], ab = A[0] * B[0] + A[1] * B[1] + A[2] * B[2], ma = M[0] * A[0] + M[1] * A[1] + M[2] * A[2], mb = M[0] * B[0] + M[1] * B[1] + M[2] * B[2], dt = Math.max(aa * bb - ab * ab, 0.02);
      const o = [(ma * bb - mb * ab) / dt, (mb * aa - ma * ab) / dt, Math.max(0.15 * ws, M[0] * N[0] + M[1] * N[1] + M[2] * N[2])], ol = Math.hypot(...o);
      for (let k = 0; k < 3; k++) nm[q * 3 + k] = Math.round((o[k] / ol * 0.5 + 0.5) * 255);
    }
  }
  // spread the edges outwards so nothing shows when the texture is seen from far away
  let cover = 0; for (const f of full) if (f) cover++;
  let edge = []; for (let q = 0; q < W * W; q++) if (!full[q]) edge.push(q);
  for (let pass = 0; pass < 12; pass++) {
    const put = [], rest = [];
    for (const q of edge) { const x = q % W, y = (q / W) | 0; let from = -1; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < W && b < W && full[b * W + a]) { from = b * W + a; break; } } if (from < 0) rest.push(q); else put.push(q, from); }
    for (let i = 0; i < put.length; i += 2) for (const T of [base, rm, nm]) T.copyWithin(put[i] * 3, put[i + 1] * 3, put[i + 1] * 3 + 3);
    for (let i = 0; i < put.length; i += 2) full[put[i]] = 1; edge = rest;
  }
  for (const q of edge) nm[q * 3] = nm[q * 3 + 1] = 128, nm[q * 3 + 2] = 255;
  return { base, rm, nm, cover: cover / (W * W) };
}
