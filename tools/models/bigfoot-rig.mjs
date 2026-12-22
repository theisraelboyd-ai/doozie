// Gives the light Bigfoot copy (from tripo-import.mjs, see tripo.json) his joints, so the game can make him walk.
//   node tools/models/bigfoot-rig.mjs docs/models/forest/bigfoot-tripo.glb      (writes over the file it reads)
// JOINTS are where his bones turn, in the model's own units (2.4 tall, feet at y 0, facing +z). They are saved in
// the file with him; src/17-b-bigfoot.js reads them from there. FLESH is a rough stick man: every point of the
// skin follows the sticks it is nearest to.
import { statSync } from 'node:fs';
const { NodeIO } = await import('@gltf-transform/core');
const { KHRMeshQuantization } = await import('@gltf-transform/extensions');
const { prune } = await import('@gltf-transform/functions');

const JOINTS = { pelvis: [0, 1.03, -.12], spine: [0, 1.20, -.10], chest: [0, 1.45, -.08], neck: [0, 1.86, .02], head: [0, 1.98, .12] };
const FLESH = [['pelvis', [-.12, 1.0, -.12], [.12, 1.0, -.12], .20], ['spine', [0, 1.20, -.05], [0, 1.38, -.05], .28], ['chest', [-.16, 1.62, -.05], [.16, 1.62, -.05], .27],
  ['neck', [0, 1.82, -.06], [0, 1.94, .06], .19], ['head', [0, 1.92, .26], [0, 2.18, .14], .20]];
for (const [s, S] of [[1, 'L'], [-1, 'R']]) {
  const J = { uarm: [s * .42, 1.78, -.08], farm: [s * .68, 1.33, -.05], hand: [s * .75, .90, .06], thigh: [s * .20, 1.0, -.10], shin: [s * .30, .56, .02], foot: [s * .36, .15, -.13] };
  for (const k in J) JOINTS[k + S] = J[k];
  FLESH.push(['uarm' + S, [s * .46, 1.72, -.08], J.farm, .14], ['farm' + S, J.farm, J.hand, .13], ['hand' + S, [s * .75, .84, .07], [s * .70, .66, .12], .10],
    ['thigh' + S, [s * .22, .92, -.08], J.shin, .17], ['shin' + S, J.shin, [s * .36, .20, -.12], .15], ['foot' + S, [s * .37, .07, -.18], [s * .38, .06, .16], .10]);
}
const ORDER = ['pelvis', 'spine', 'chest', 'neck', 'head', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const file = process.argv[2], io = new NodeIO().registerExtensions([KHRMeshQuantization]), doc = await io.read(file);
const node = doc.getRoot().listNodes().find(n => n.getMesh()), prim = node.getMesh().listPrimitives()[0], buf = doc.getRoot().listBuffers()[0];
const a = prim.getAttribute('POSITION'), M = node.getWorldMatrix(), n = a.getCount(), pos = new Float32Array(n * 3), v = [0, 0, 0];
for (let i = 0; i < n; i++) { a.getElement(i, v); for (let k = 0; k < 3; k++) pos[i * 3 + k] = M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k]; }
const seg = (p, A, B) => { const d = B.map((x, k) => x - A[k]), h = Math.max(0, Math.min(1, ((p[0] - A[0]) * d[0] + (p[1] - A[1]) * d[1] + (p[2] - A[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return Math.hypot(...p.map((x, k) => x - A[k] - d[k] * h)); };
// points that share a place move together; then the shares are evened out with the neighbours, so joints bend softly
const at = new Map(), id = new Uint32Array(n), pts = [];
for (let i = 0; i < n; i++) { const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], k = p.map(x => Math.round(x * 2000)).join(); let q = at.get(k); if (q === undefined) { at.set(k, q = pts.length); pts.push(p); } id[i] = q; }
let W = pts.map(p => {
  const d = new Array(17).fill(9); for (const [b, A, B, r] of FLESH) { const i = ORDER.indexOf(b); if (/[LR]$/.test(b) && Math.sign(p[0]) !== (b.endsWith('L') ? 1 : -1)) continue; d[i] = seg(p, A, B) - r; }
  const m = Math.min(...d), w = d.map(x => Math.exp(-(x - m) / .03)), t = w.reduce((x, y) => x + y); return w.map(x => x / t);
});
const nb = pts.map(() => new Set()), ix = prim.getIndices().getArray();
for (let t = 0; t < ix.length; t += 3) for (let e = 0; e < 3; e++) { const p = id[ix[t + e]], q = id[ix[t + (e + 1) % 3]]; if (p !== q) { nb[p].add(q); nb[q].add(p); } }
for (let r = 0; r < 4; r++) W = W.map((w, i) => { const s = nb[i]; if (!s.size) return w; return w.map((x, b) => { let t = 0; for (const j of s) t += W[j][b]; return x * .5 + t / s.size * .5; }); });
const J8 = new Uint8Array(n * 4), W8 = new Uint8Array(n * 4);
for (let i = 0; i < n; i++) {
  const w = W[id[i]], o = w.map((x, b) => [x, b]).sort((x, y) => y[0] - x[0]).slice(0, 4).filter(x => x[0] > .02), t = o.reduce((x, y) => x + y[0], 0); let left = 255;
  o.forEach(([x, b], k) => { J8[i * 4 + k] = b; if (k) { const q = Math.round(x / t * 255); W8[i * 4 + k] = q; left -= q; } }); W8[i * 4] = left;
}
const acc = (type, arr, nrm) => doc.createAccessor().setType(type).setArray(arr).setNormalized(!!nrm).setBuffer(buf);
prim.setAttribute('POSITION', acc('VEC3', pos)).setAttribute('JOINTS_0', acc('VEC4', J8)).setAttribute('WEIGHTS_0', acc('VEC4', W8, true));
node.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]).setExtras({ joints: JOINTS });
prim.getMaterial().setMetallicRoughnessTexture(null).setMetallicFactor(0).setRoughnessFactor(.95);
await doc.transform(prune()); await io.write(file, doc);
console.log(`${file}: ${n} points, ${(statSync(file).size / 1e6).toFixed(2)} MB`);
