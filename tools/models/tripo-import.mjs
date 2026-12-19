// Turns a heavy Tripo download into a light game model. The original is only read, never changed.
//   node tools/models/tripo-import.mjs <folder with the downloads> [name ...]      (names are in tripo.json)
// What it does, in order: drops the pieces we don't want (Tripo's wheels), paints out badges, puts dark glass
// behind open windows, throws away everything that can't be seen from outside, cuts the triangle count,
// bakes the original's surface onto one small tidy texture, and turns/scales the model to the game's size (metres, nose along +z).
// All positions in tripo.json are in the download's own units (longest side = 1).
import { readFileSync, mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlb, pieces } from './glbraw.mjs';
import { unwrap, bake } from './rebake.mjs';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..', '..');
const sharp = createRequire(import.meta.url)('sharp');
const { Document, NodeIO } = await import('@gltf-transform/core');
const { KHRMeshQuantization } = await import('@gltf-transform/extensions');
const { quantize, prune } = await import('@gltf-transform/functions');
const { MeshoptSimplifier } = await import('meshoptimizer');
await MeshoptSimplifier.ready;

const LIST = JSON.parse(readFileSync(join(here, 'tripo.json'), 'utf8'));
const [folder, ...names] = process.argv.slice(2);
if (!folder) { console.error('Usage: node tools/models/tripo-import.mjs <folder with the downloads> [name ...]'); process.exit(1); }
const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

const filterTris = (idx, keep) => { const out = new Uint32Array(idx.length); let n = 0; for (let t = 0; t < idx.length; t += 3) if (keep(t)) { out[n++] = idx[t]; out[n++] = idx[t + 1]; out[n++] = idx[t + 2]; } return out.slice(0, n); };

// the cabin's outer shape, pulled in a little: dark glass that shows wherever a window is open
async function glassShell(g, idx, box) {
  const { ConvexHull } = await import('three/examples/jsm/math/ConvexHull.js'), { Vector3 } = await import('three');
  const pts = [], seen = new Set();
  for (const i of idx) {
    if (seen.has(i)) continue; seen.add(i);
    const p = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]];
    if (p.every((v, a) => v >= box.min[a] && v <= box.max[a])) pts.push(p);
  }
  // only the outermost points in each of many directions matter, which keeps the shell to a few hundred triangles
  const dirs = []; for (let i = 0; i < 160; i++) { const y = 1 - 2 * (i + 0.5) / 160, r = Math.sqrt(1 - y * y), a = i * 2.399963; dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const best = new Set();
  for (const d of dirs) { let m = -9, b = 0; for (let i = 0; i < pts.length; i++) { const v = pts[i][0] * d[0] + pts[i][1] * d[1] + pts[i][2] * d[2]; if (v > m) { m = v; b = i; } } best.add(b); }
  const c = box.min.map((v, a) => (v + box.max[a]) / 2);
  const hull = new ConvexHull().setFromPoints([...best].map(i => new Vector3(...pts[i].map((v, a) => a === 1 ? Math.min(v, box.top ?? 9) : c[a] + (v - c[a]) * box.inset))));
  const pos = [], nor = [];
  for (const f of hull.faces) { let e = f.edge; do { const p = e.head().point; pos.push(p.x, p.y, p.z); nor.push(f.normal.x, f.normal.y, f.normal.z); e = e.next; } while (e !== f.edge); }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor) };
}

// look at the model from 26 sides and keep only the triangles something can see
function visibleOnly(pos, idx, shell) {
  const S = 1000, K = S / 1.9, seen = new Uint8Array(idx.length / 3), z = new Float32Array(S * S), n = pos.length / 3;
  let lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const i of idx) for (let a = 0; a < 3; a++) { const v = pos[i * 3 + a]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
  const c = lo.map((v, a) => (v + hi[a]) / 2);
  const X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
  const draw = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    const ar = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(ar) < 1e-12) return;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(S - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(S - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const w1 = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / ar, w2 = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / ar;
      if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
      const d = az + (bz - az) * w1 + (cz - az) * w2, q = y * S + x; if (d > z[q]) z[q] = d;
    }
  };
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
    if (!dx && !dy && !dz) continue;
    const l = Math.hypot(dx, dy, dz), f = [dx / l, dy / l, dz / l], u0 = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let r = [u0[1] * f[2] - u0[2] * f[1], u0[2] * f[0] - u0[0] * f[2], u0[0] * f[1] - u0[1] * f[0]]; const rl = Math.hypot(...r); r = r.map(v => v / rl);
    const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    const proj = (p, i) => { const x = p[i] - c[0], y = p[i + 1] - c[1], w = p[i + 2] - c[2]; return [S / 2 + (x * r[0] + y * r[1] + w * r[2]) * K, S / 2 + (x * u[0] + y * u[1] + w * u[2]) * K, x * f[0] + y * f[1] + w * f[2]]; };
    z.fill(-9);
    for (let i = 0; i < n; i++) { const x = pos[i * 3] - c[0], y = pos[i * 3 + 1] - c[1], w = pos[i * 3 + 2] - c[2]; X[i] = S / 2 + (x * r[0] + y * r[1] + w * r[2]) * K; Y[i] = S / 2 + (x * u[0] + y * u[1] + w * u[2]) * K; Z[i] = x * f[0] + y * f[1] + w * f[2]; }
    if (shell) for (let t = 0; t < shell.pos.length; t += 9) draw(...proj(shell.pos, t), ...proj(shell.pos, t + 3), ...proj(shell.pos, t + 6));
    for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], e = idx[t + 2]; draw(X[a], Y[a], Z[a], X[b], Y[b], Z[b], X[e], Y[e], Z[e]); }
    for (let t = 0; t < idx.length; t += 3) {
      if (seen[t / 3]) continue;
      const a = idx[t], b = idx[t + 1], e = idx[t + 2], x = Math.round((X[a] + X[b] + X[e]) / 3), y = Math.round((Y[a] + Y[b] + Y[e]) / 3);
      if (x < 0 || y < 0 || x >= S || y >= S || (Z[a] + Z[b] + Z[e]) / 3 >= z[y * S + x] - 0.004) seen[t / 3] = 1;
    }
  }
  // and a rim round everything seen, so no pinholes open up at the edges
  for (let pass = 0; pass < 2; pass++) {
    const v = new Uint8Array(n); for (let t = 0; t < idx.length; t++) if (seen[(t / 3) | 0]) v[idx[t]] = 1;
    for (let t = 0; t < idx.length; t += 3) if (v[idx[t]] || v[idx[t + 1]] || v[idx[t + 2]]) seen[t / 3] = 1;
  }
  return filterTris(idx, t => seen[t / 3]);
}

const raw = async (buf) => { const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, w: info.width, h: info.height }; };

const median = a => a.sort((x, y) => x - y)[a.length >> 1] ?? 0;

async function convert(name) {
  const o = LIST[name]; if (!o) throw new Error('no "' + name + '" in tripo.json');
  const t0 = Date.now(), src = join(folder, o.source), g = readGlb(src), log = [];
  let idx = g.idx; const before = idx.length / 3;
  if (o.dropPieces) {
    const p = pieces(g.pos, idx), drop = new Set(p.list.filter(e => o.dropPieces.some(d => e.max[1] < d.maxY)).map(e => e.root));
    log.push(`dropped ${drop.size} loose pieces`); idx = filterTris(idx, t => !drop.has(p.find(idx[t])));
  }
  if (o.cutBelow) idx = filterTris(idx, t => Math.max(g.pos[idx[t] * 3 + 1], g.pos[idx[t + 1] * 3 + 1], g.pos[idx[t + 2] * 3 + 1]) > o.cutBelow);

  const shell = o.glass ? await glassShell(g, idx, o.glass) : null;
  idx = visibleOnly(g.pos, idx, shell); log.push(`${Math.round(idx.length / 3000)}k triangles can be seen`);

  // what the surface looks like at the middle of every heavy triangle
  const [base, rm] = [await raw(g.base), await raw(g.rm)], ns = idx.length / 3, S = { p: new Float32Array(ns * 3), n: new Float32Array(ns * 3), c: new Uint8Array(ns * 6) };
  for (let t = 0; t < ns; t++) {
    const v = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]], mid = (A, k, a) => (A[v[0] * k + a] + A[v[1] * k + a] + A[v[2] * k + a]) / 3;
    for (let a = 0; a < 3; a++) { S.p[t * 3 + a] = mid(g.pos, 3, a); S.n[t * 3 + a] = mid(g.nor, 3, a); }
    const px = tex => (Math.min(tex.h - 1, Math.max(0, (mid(g.uv, 2, 1) * tex.h) | 0)) * tex.w + Math.min(tex.w - 1, Math.max(0, (mid(g.uv, 2, 0) * tex.w) | 0))) * 3, b = px(base), r = px(rm);
    S.c[t * 6] = base.data[b]; S.c[t * 6 + 1] = base.data[b + 1]; S.c[t * 6 + 2] = base.data[b + 2]; S.c[t * 6 + 3] = rm.data[r + 1]; S.c[t * 6 + 4] = rm.data[r + 2];
  }
  const inBall = (b, f) => { for (let t = 0; t < ns; t++) { const d = Math.hypot(S.p[t * 3] - b.at[0], S.p[t * 3 + 1] - b.at[1], S.p[t * 3 + 2] - b.at[2]); if (d < b.r) f(t, d); } };
  for (const b of o.erase || []) { // fill a badge with the colour just outside it
    const ring = [[], [], [], [], []]; inBall({ at: b.at, r: b.r * 1.4 }, (t, d) => { if (d > b.r) for (let a = 0; a < 5; a++) ring[a].push(S.c[t * 6 + a]); });
    const fill = ring.map(median); inBall(b, t => { for (let a = 0; a < 5; a++) S.c[t * 6 + a] = fill[a]; });
  }
  if (o.paint) { // where the bodywork is (white, dull, not chrome): kept in the spare red channel of the rough/metal picture
    for (let t = 0; t < ns; t++) {
      const c = [0, 1, 2].map(a => S.c[t * 6 + a] / 255), hi = Math.max(...c), lo = Math.min(...c);
      S.c[t * 6 + 5] = 255 * step(0.36, 0.5, hi) * (1 - step(0.18, 0.3, (hi - lo) / (hi + 1e-6))) * (1 - step(0.45, 0.7, S.c[t * 6 + 4] / 255));
    }
    for (const b of o.paint.not || []) inBall(b, t => { S.c[t * 6 + 5] = 0; });
  }

  // join up the points (Tripo splits them along its texture scraps), then cut the triangle count
  const used = new Map(), P0 = [], N0 = [], pk = new Uint32Array(idx.length), q5 = v => Math.round(v * 5e4) + 65536;
  for (let i = 0; i < idx.length; i++) {
    const v = idx[i] * 3, key = (q5(g.pos[v]) * 131072 + q5(g.pos[v + 1])) * 131072 + q5(g.pos[v + 2]); let k = used.get(key);
    if (k === undefined) { used.set(key, k = P0.length / 3); P0.push(g.pos[v], g.pos[v + 1], g.pos[v + 2]); N0.push(0, 0, 0); }
    for (let a = 0; a < 3; a++) N0[k * 3 + a] += g.nor[v + a]; pk[i] = k;
  }
  for (let i = 0; i < N0.length; i += 3) { const l = Math.hypot(N0[i], N0[i + 1], N0[i + 2]) || 1; N0[i] /= l; N0[i + 1] /= l; N0[i + 2] /= l; }
  const pos = Float32Array.from(P0), nor = Float32Array.from(N0);
  // game size: floor at y 0, nose along +z
  const size = o.metres, ang = (o.turn || 0) * Math.PI / 180, cs = Math.cos(ang), sn = Math.sin(ang), y0 = o.cutBelow || 0;
  const turn = (x, z) => [x * cs + z * sn, -x * sn + z * cs];
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(name);
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  const A = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const part = (n2, ...prims) => { const m = doc.createMesh(n2); for (const p of prims) m.addPrimitive(p); scene.addChild(doc.createNode(n2).setMesh(m)); };

  // the model at one level of detail: 'near' for close-ups, 'far' for the rest of the race, each with its own textures
  const level = async (n2, tris, W) => {
    const [low, err] = MeshoptSimplifier.simplifyWithAttributes(pk, pos, 3, nor, 3, [0.25, 0.25, 0.25], null, tris * 3, n2 === 'far' ? 0.5 : 0.1, ['Prune']);
    const un = unwrap(pos, low, W), pic = bake(pos, nor, low, un, W, S), P = [], Nn = [], UV = [], I = [], seen = new Map();
    for (let c = 0; c < low.length; c++) {
      const i = low[c] * 3, u = un.uv[c * 2], v = un.uv[c * 2 + 1], key = low[c] + '|' + u.toFixed(2) + '|' + v.toFixed(2); let k = seen.get(key);
      if (k === undefined) { seen.set(key, k = seen.size); const [x, z] = turn(pos[i], pos[i + 2]), [nx, nz] = turn(nor[i], nor[i + 2]); P.push(x * size, (pos[i + 1] - y0) * size, z * size); Nn.push(nx, nor[i + 1], nz); UV.push(u / W, v / W); }
      I.push(k);
    }
    const T = async (t, data, q) => doc.createTexture(n2 + '_' + t).setMimeType('image/jpeg').setImage(new Uint8Array(await sharp(data, { raw: { width: W, height: W, channels: 3 } }).jpeg({ quality: q, chromaSubsampling: '4:4:4' }).toBuffer()));
    const mat = doc.createMaterial(o.paint ? 'paint' : 'body').setBaseColorTexture(await T('base', pic.base, 88)).setMetallicRoughnessTexture(await T('rm', pic.rm, 82)).setNormalTexture(await T('normal', pic.nm, 88)).setMetallicFactor(1).setRoughnessFactor(1);
    if (o.paint) mat.setExtras({ white: o.paint.white });
    part(n2, doc.createPrimitive().setMaterial(mat).setAttribute('POSITION', A('VEC3', Float32Array.from(P))).setAttribute('NORMAL', A('VEC3', Float32Array.from(Nn))).setAttribute('TEXCOORD_0', A('VEC2', Float32Array.from(UV))).setIndices(A('SCALAR', seen.size < 65535 ? Uint16Array.from(I) : Uint32Array.from(I))));
    log.push(`${n2}: ${low.length / 3} triangles, ${W} px textures ${Math.round(pic.cover * 100)}% used, error ${(err * 100).toFixed(1)}%`);
    return low;
  };
  const low = await level('near', o.tris, o.texture);
  // with farTris: also a light far-away version, and a very plain copy that only casts the shadow
  if (o.farTris) {
  await level('far', o.farTris, o.texture / 2);
  const [dark] = MeshoptSimplifier.simplify(low, pos, 3, (o.shadowTris || 400) * 3, 1, ['Prune']), ids = new Map(), sp = [], si = [];
  for (const i of dark) { let k = ids.get(i); if (k === undefined) { ids.set(i, k = ids.size); const [x, z] = turn(pos[i * 3], pos[i * 3 + 2]); sp.push(x * size, (pos[i * 3 + 1] - y0) * size, z * size); } si.push(k); }
  part('shadow', doc.createPrimitive().setMaterial(doc.createMaterial('shadow')).setAttribute('POSITION', A('VEC3', Float32Array.from(sp))).setIndices(A('SCALAR', Uint16Array.from(si))));
  }
  if (shell) {
    const gp = shell.pos.map((v, i) => { const t = i % 3; if (t === 1) return (v - y0) * size; const [x, z] = turn(shell.pos[i - t], shell.pos[i - t + 2]); return (t ? z : x) * size; });
    const gn = shell.nor.map((v, i) => { const t = i % 3; if (t === 1) return v; const [x, z] = turn(shell.nor[i - t], shell.nor[i - t + 2]); return t ? z : x; });
    part('glass', doc.createPrimitive().setMaterial(doc.createMaterial('glass').setBaseColorFactor([0.012, 0.02, 0.03, 1]).setRoughnessFactor(0.08).setMetallicFactor(0.2)).setAttribute('POSITION', A('VEC3', gp)).setAttribute('NORMAL', A('VEC3', gn)));
  }
  await doc.transform(prune(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }));
  const out = join(root, 'docs', 'models', o.out); mkdirSync(dirname(out), { recursive: true });
  await new NodeIO().registerExtensions([KHRMeshQuantization]).write(out, doc);
  console.log(`${name}: ${(before / 1e6).toFixed(1)}M triangles, ${(statSync(src).size / 1e6).toFixed(0)} MB -> ${(statSync(out).size / 1e6).toFixed(2)} MB in ${((Date.now() - t0) / 1000).toFixed(0)} s; ${log.join('; ')}`);
}
for (const n of names.length ? names : Object.keys(LIST)) await convert(n);
