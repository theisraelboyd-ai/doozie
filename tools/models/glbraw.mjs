// Reads a Tripo .glb (one big fused mesh, textures embedded) into plain arrays. Never writes to the source file.
import { readFileSync } from 'node:fs';

export function readGlb(path) {
  const d = readFileSync(path);
  if (d.readUInt32LE(0) !== 0x46546c67) throw new Error(path + ' is not a .glb file');
  const jl = d.readUInt32LE(12), j = JSON.parse(d.toString('utf8', 20, 20 + jl)), base = 20 + jl + 8;
  const view = i => { const v = j.bufferViews[i]; return d.subarray(base + (v.byteOffset || 0), base + (v.byteOffset || 0) + v.byteLength); };
  const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, A = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array };
  const acc = i => {
    const a = j.accessors[i], v = view(a.bufferView), C = A[a.componentType], n = a.count * N[a.type], o = a.byteOffset || 0;
    if (!C || j.bufferViews[a.bufferView].byteStride) throw new Error('unexpected vertex layout in ' + path);
    const out = new C(n); Buffer.from(out.buffer).set(v.subarray(o, o + n * C.BYTES_PER_ELEMENT)); return out;
  };
  const prims = j.meshes.flatMap(m => m.primitives);
  if (prims.length !== 1 || j.nodes.some(n => n.matrix || n.rotation || n.scale || n.translation)) throw new Error('expected one mesh with no transform in ' + path);
  const p = prims[0], m = j.materials[p.material], pbr = m.pbrMetallicRoughness || {};
  const img = t => t ? Buffer.from(view(j.images[j.textures[t.index].source].bufferView)) : null;
  return { pos: acc(p.attributes.POSITION), nor: acc(p.attributes.NORMAL), uv: acc(p.attributes.TEXCOORD_0), idx: Uint32Array.from(acc(p.indices)),
    base: img(pbr.baseColorTexture), rm: img(pbr.metallicRoughnessTexture), normal: img(m.normalTexture) };
}

// which loose piece every triangle belongs to (points at the same place count as joined)
export function pieces(pos, idx) {
  const n = pos.length / 3, key = new Map(), weld = new Uint32Array(n);
  const q = v => Math.round(v * 5e4) + 65536; // 17 bits an axis, so one whole number holds all three
  for (let i = 0; i < n; i++) {
    const k = (q(pos[i * 3]) * 131072 + q(pos[i * 3 + 1])) * 131072 + q(pos[i * 3 + 2]);
    const w = key.get(k); if (w === undefined) { key.set(k, i); weld[i] = i; } else weld[i] = w;
  }
  const up = Uint32Array.from(weld), find = a => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; };
  for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]), b = find(idx[t + 1]); if (a !== b) up[b] = a; const c = find(idx[t + 2]), a2 = find(a); if (a2 !== c) up[c] = a2; }
  const list = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const r = find(idx[t]); let e = list.get(r); if (!e) list.set(r, e = { root: r, tris: 0, min: [9, 9, 9], max: [-9, -9, -9] });
    e.tris++;
    for (let c = 0; c < 3; c++) for (let a = 0; a < 3; a++) { const v = pos[idx[t + c] * 3 + a]; if (v < e.min[a]) e.min[a] = v; if (v > e.max[a]) e.max[a] = v; }
  }
  return { find, list: [...list.values()].sort((a, b) => b.tris - a.tris) };
}
