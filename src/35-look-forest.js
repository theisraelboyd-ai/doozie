// ---------- Magical Forest look pass (Quentin 12-19: the props must hold up next to a Blender-rendered sky) ----------
// Better-modelled pieces for the forest kit (03-x-kit-forest.js calls these when it builds the track):
// layered pines with drooping, ragged tiers; broadleaf trees made of lumpy leaf clumps on forked trunks;
// birches; bushes, ferns and grass tufts; toadstools with gills, skirts and raised spots; mossy, cracked
// rocks; bark with grooves and knots. Everything carries baked shading in its vertex colours (darker deep in
// the canopy and underneath, lighter at the sunny tips) so it reads as solid and round without extra lights,
// and white-ish leaves so the seasons can still tint them (summer green, autumn gold, winter frost).
// Built once per track from merged geometry, stamped out as instanced batches: a few draw calls per kind.
// Nothing here changes the road, the jumps or anything a car can hit.

// a cheap smooth 3D noise (sum of sines), the same at the same place, so split vertices never crack apart
function flNoise(x, y, z) {
  return (Math.sin(x * 1.7 + Math.sin(z * 1.3) * 1.2) * Math.cos(z * 1.9 + Math.sin(y * 1.1)) + Math.sin(y * 2.3 + x * 0.7) * 0.6 + Math.sin(x * 4.1 + y * 3.7 + z * 2.9) * 0.35) / 1.95;
}
// push vertices out along the direction from c by noise (amp), optionally squash below a height
function flLumpy(geo, amp, freq, seed = 0, c = [0, 0, 0]) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), dx = x - c[0], dy = y - c[1], dz = z - c[2], l = Math.hypot(dx, dy, dz) || 1;
    const n = flNoise(x * freq + seed, y * freq - seed * 0.7, z * freq + seed * 1.3);
    p.setXYZ(i, x + dx / l * n * amp, y + dy / l * n * amp, z + dz / l * n * amp);
  }
  g.computeVertexNormals(); return g;
}
// merge [geometry, colourFn(x,y,z,nx,ny,nz) -> [r,g,b] | hex, Matrix4] parts into one geometry with vertex colours
const _flC = new T.Color();
function flMerge(parts) {
  const pos = [], nor = [], col = [];
  for (const [g0, cf, m, nm] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(); if (m) g.applyMatrix4(m); g.computeVertexNormals();
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    // soft round shading: normals point away from a centre (or two, blended), not along each flat face
    if (nm) for (let i = 0; i < p.length; i += 3) {
      let x = 0, y = 0, z = 0;
      for (const [cx, cy, cz, w] of nm) { const dx = p[i] - cx, dy = p[i + 1] - cy, dz = p[i + 2] - cz, l = Math.hypot(dx, dy, dz) || 1; x += dx / l * w; y += dy / l * w; z += dz / l * w; }
      const l = Math.hypot(x, y, z) || 1; n[i] = x / l; n[i + 1] = y / l; n[i + 2] = z / l;
    }
    for (let i = 0; i < p.length; i += 3) {
      pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]);
      const c = typeof cf === 'function' ? cf(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]) : cf;
      if (typeof c === 'number') { _flC.setHex(c); col.push(_flC.r, _flC.g, _flC.b); } else col.push(c[0], c[1], c[2]);
    }
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere(); return out;
}
// a hex colour in linear (what vertex colours need) times a shade
const flHex = (h, k = 1) => { _flC.setHex(h); return [_flC.r * k, _flC.g * k, _flC.b * k]; };
const flMix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const flSm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const flM4 = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(sx, sy, sz));

// leaves: near white (the season's colour multiplies it), dark deep inside and underneath, bright at the sunny tips
function flLeafShade(cx, cy, cz, R, top) {
  return (x, y, z, nx, ny, nz) => {
    const r = Math.hypot(x - cx, (y - cy) * 0.8, z - cz) / R, up = (y - (cy - R)) / (2 * R);
    const ao = 0.38 + 0.62 * flSm(0.35, 1.05, r) * (0.55 + 0.45 * flSm(0, 1, up)), sunny = Math.max(0, nx * -0.5 + ny * 0.7 + nz * 0.3) * 0.25;
    const v = flNoise(x * 0.9, y * 0.9, z * 0.9) * 0.08, k = Math.min(1.25, ao + sunny + v) * (top || 1);
    return [k * (1 + v * 0.6), k * (1.02 - v * 0.3), k * (0.92 - v)];
  };
}
// bark: grooves running up the trunk, darker at the foot
function flBarkShade(base, dark) {
  const a = flHex(base), b = flHex(dark);
  return (x, y, z) => { const ang = Math.atan2(z, x), g = 0.5 + 0.5 * Math.sin(ang * 9 + flNoise(x, y * 0.3, z) * 3), foot = flSm(0, 2.5, y);
    return flMix(b, a, (0.35 + 0.65 * g) * (0.55 + 0.45 * foot)); };
}

// ---------- trees ----------
// returns { pine, broad, birch, pineFar, broadFar, birchFar }, each { leaf, wood } geometries: wood coloured,
// leaves white-ish (canopy instance colours / the pine material tint them, so they stay separate from the wood)
function forestLookTrees() {
  const out = {};
  const trunkCol = (base, dark) => flBarkShade(base, dark);
  // a pine: 7 drooping tiers, ragged edges, lumpy, on a tapering trunk with a root flare
  const pine = (tiers, seg, detail) => {
    const parts = [], wood = [];
    const trunk = new T.CylinderGeometry(0.28, 0.7, 16, detail ? 8 : 5, detail ? 4 : 1, true).translate(0, 8, 0);
    wood.push([trunk, trunkCol(0x6a4a32, 0x2e2016)]);
    if (detail) for (let r = 0; r < 4; r++) { const a = r / 4 * Math.PI * 2 + 0.4; wood.push([new T.ConeGeometry(0.35, 1.6, 4, 1, true), trunkCol(0x5a3e2a, 0x2e2016), flM4(Math.cos(a) * 0.55, 0.45, Math.sin(a) * 0.55, 1, 1, 1, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9)]); }
    for (let t = 0; t < tiers; t++) {
      const f = t / (tiers - 1), rad = 4.9 - f * 3.9, h = 3.6 - f * 1.2, y = 3.2 + f * 12.2;
      let g = new T.ConeGeometry(rad, h, seg, 2, true);
      // droop the rim, ragged teeth round the edge, a little lift in the middle
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), yy = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z) / rad, a = Math.atan2(z, x);
        const tooth = (Math.sin(a * seg * 0.5 + t * 1.7) * 0.5 + 0.5) * r * 0.55, sag = r * r * 0.9;
        p.setXYZ(i, x * (1 + tooth * 0.18), yy - sag - tooth * 0.6, z * (1 + tooth * 0.18)); }
      g = flLumpy(g, detail ? 0.35 : 0.2, 0.7, t * 3.1);
      // underside: each tier's skirt, so you never see through the tree
      const under = new T.CircleGeometry(rad * 0.92, seg).rotateX(Math.PI / 2).translate(0, -h / 2 - 0.55, 0);
      const sh = (x, yy, z, nx, ny, nz) => { const r = Math.hypot(x, z) / rad, k = (0.34 + 0.66 * flSm(0.1, 1, r)) * (0.75 + 0.25 * f) + Math.max(0, ny) * 0.12 + flNoise(x, yy, z) * 0.06; return [k * 0.98, k, k * 0.95]; };
      parts.push([g, sh, flM4(0, y, 0, 1, 1, 1, 0, t * 0.9, 0), [[0, y - h * 1.2, 0, 0.7], [0, 9, 0, 0.3]]]);
      parts.push([under, () => [0.26, 0.28, 0.26], flM4(0, y, 0, 1, 1, 1, 0, t * 0.9, 0)]);
    }
    parts.push([new T.ConeGeometry(0.45, 2.4, 5), () => [1.05, 1.08, 1.0], flM4(0, 17.2, 0)]); // the leader at the top
    return { leaf: flMerge(parts), wood: flMerge(wood) };
  };
  out.pine = pine(7, 11, true); out.pineFar = pine(4, 7, false);
  // a broadleaf tree: a forked trunk with branches into lumpy leaf clumps
  const broad = (detail) => {
    const parts = [], wood = [], bark = trunkCol(0x7a5638, 0x35261a);
    wood.push([new T.CylinderGeometry(0.45, 0.85, 6.4, detail ? 9 : 5, 2, true).translate(0, 3.2, 0), bark]);
    const limbs = [[1.6, 7.6, 0.5, 0.7, 0.2], [-1.4, 7.9, -0.8, -0.6, -0.35], [0.2, 8.6, -1.4, 0.1, -0.7]];
    for (const [x, y, z, rz, rx] of limbs) { const len = Math.hypot(x, y - 5.6, z); wood.push([new T.CylinderGeometry(0.16, 0.38, len, detail ? 6 : 4, 1, true), bark, flM4(x / 2, 5.6 + (y - 5.6) / 2, z / 2, 1, 1, 1, rx, 0, -rz)]); }
    const clumps = [[0, 9.2, 0, 3.4], [2.5, 8.0, 0.9, 2.6], [-2.2, 8.3, -1.1, 2.7], [0.4, 11.3, -0.5, 2.4], [-0.6, 8.0, 2.2, 2.3], [1.3, 7.4, -2.1, 2.1], [-1.9, 10.4, 1.0, 2.0]];
    const used = detail ? clumps : clumps.slice(0, 4);
    for (const [x, y, z, r] of used) {
      const g = flLumpy(new T.IcosahedronGeometry(r, detail && r >= 2.6 ? 2 : 1), r * 0.22, 1.3 / r * 1.6, x * 3 + z);
      parts.push([g, flLeafShade(0, 9.2, 0, 4.6), flM4(x, y, z, 1, 0.86, 1), [[x, y, z, 0.55], [0, 8.2, 0, 0.45]]]);
    }
    return { leaf: flMerge(parts), wood: flMerge(wood) };
  };
  out.broad = broad(true); out.broadFar = broad(false);
  // a birch: tall white trunk with dark bands, a few small drooping clumps
  const birch = (detail) => {
    const parts = [], wood = [];
    const bark = (x, y, z) => { const band = Math.sin(y * 3.3 + Math.sin(Math.atan2(z, x) * 3) * 0.6) > 0.82 ? 0.18 : 1, k = 0.78 + flNoise(x * 4, y, z * 4) * 0.08; return [k * band * 0.95, k * band * 0.94, k * band * 0.9]; };
    wood.push([new T.CylinderGeometry(0.2, 0.36, 10.5, detail ? 8 : 5, detail ? 12 : 3, true).translate(0, 5.25, 0), bark]);
    wood.push([new T.CylinderGeometry(0.07, 0.14, 3, 4, 1, true), bark, flM4(0.7, 7.8, 0, 1, 1, 1, 0, 0, -0.6)]);
    const cl = [[0, 10.4, 0, 1.9], [1.3, 8.6, 0.3, 1.5], [-1.0, 9.1, -0.6, 1.5], [0.3, 7.6, -1.1, 1.3], [-0.5, 8.0, 1.2, 1.3]];
    for (const [x, y, z, r] of (detail ? cl : cl.slice(0, 3))) parts.push([flLumpy(new T.IcosahedronGeometry(r, detail && r > 1.8 ? 2 : 1), r * 0.25, 2.2, x * 5 + z), flLeafShade(0, 9, 0, 2.8, 1.08), flM4(x, y, z, 1, 1.25, 1), [[x, y, z, 0.6], [0, 8.4, 0, 0.4]]]);
    return { leaf: flMerge(parts), wood: flMerge(wood) };
  };
  out.birch = birch(true); out.birchFar = birch(false);
  return out;
}

// ---------- undergrowth: bushes, ferns, grass tufts ----------
function forestLookUnder() {
  const out = {};
  // a bush: three lumpy blobs, white-ish so the season tints it with the canopy
  out.bush = flMerge([[2.0, 0.9, 0, 0, 1.6], [1.6, 0.8, 1.2, 0.5, 1.2], [1.5, 0.7, -1.1, -0.4, 1.1]].map(([r, y, x, z, s]) =>
    [flLumpy(new T.IcosahedronGeometry(r, 1), r * 0.25, 1.4, x * 7), flLeafShade(0, 0.8, 0, 2.4), flM4(x, y, z, s * 0.7, s * 0.55, s * 0.7), [[x, y, z, 0.5], [0, -0.5, 0, 0.5]]]));
  // a fern: arched fronds round a centre
  const frond = new T.PlaneGeometry(0.55, 2.4, 1, 6).translate(0, 1.2, 0), fp = frond.attributes.position;
  for (let i = 0; i < fp.count; i++) { const y = fp.getY(i), t = y / 2.4; fp.setXYZ(i, fp.getX(i) * (1 - t * 0.85), y * (1 - t * 0.25), -t * t * 1.4); }
  const fr = [];
  for (let k = 0; k < 9; k++) fr.push([frond, (x, y, z) => { const t = Math.min(1, y / 2); return flMix(flHex(0x24481a), flHex(0x6aa040), t); }, flM4(0, 0, 0, 1, 1, 1, -0.55 - (k % 3) * 0.12, k / 9 * Math.PI * 2, 0)]);
  out.fern = flMerge(fr);
  // a grass tuft: crossed blades, dark at the root, light at the tips
  const blade = new T.PlaneGeometry(0.16, 1, 1, 2).translate(0, 0.5, 0), tuft = [];
  for (let k = 0; k < 5; k++) tuft.push([blade, (x, y) => { const t = flSm(0, 1.1, y); return flMix(flHex(0x2a4a18), flHex(0x9ac45a), t); }, flM4(Math.sin(k * 2.4) * 0.15, 0, Math.cos(k * 2.4) * 0.15, 1, 0.7 + (k % 3) * 0.25, 1, (k % 2 ? 0.3 : -0.3), k * 0.9, (k % 3 - 1) * 0.25)]);
  out.tuft = flMerge(tuft);
  return out;
}

// ---------- toadstools: stem with a skirt, a domed cap with a curled rim, gills under it, raised spots ----------
function forestLookToadstool(capHex, spotHex, detail = true) {
  const parts = [], seg = detail ? 14 : 10, cap = flHex(capHex), spot = flHex(spotHex);
  // stem: bulb foot, waist, skirt (ring)
  const stem = new T.LatheGeometry([[0, 0], [0.95, 0], [1.05, 0.25], [0.78, 0.7], [0.66, 1.6], [0.6, 2.6], [0.55, 3.1], [0, 3.1]].map(([x, y]) => new T.Vector2(x, y)), seg);
  parts.push([stem, (x, y, z) => { const k = 0.78 + 0.22 * flSm(0, 2.5, y) + flNoise(x * 3, y * 2, z * 3) * 0.05; return [k * 0.97, k * 0.93, k * 0.84]; }]);
  const skirt = new T.LatheGeometry([[0.6, 2.35], [0.95, 2.05], [1.05, 1.9]].map(([x, y]) => new T.Vector2(x, y)), seg);
  parts.push([skirt, () => [0.88, 0.84, 0.76]]);
  // cap: a lathe dome with a curled-under rim
  const prof = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 0.5; prof.push(new T.Vector2(Math.sin(a) * 2.6, Math.cos(a) * 1.55)); }
  prof.push(new T.Vector2(2.55, -0.12), new T.Vector2(2.3, -0.2));
  const capG = new T.LatheGeometry(prof.reverse(), Math.round(seg * 1.6)).translate(0, 3.0, 0);
  parts.push([capG, (x, y, z, nx, ny) => { const r = Math.hypot(x, z) / 2.6, k = 0.62 + 0.38 * Math.max(0, ny) + (1 - r) * 0.12; return [cap[0] * k, cap[1] * k, cap[2] * k]; }]);
  // gills: a dark-ish disc with radial lines in colour
  const gill = new T.CircleGeometry(2.3, seg * 2).rotateX(Math.PI / 2).translate(0, 2.82, 0);
  parts.push([gill, (x, y, z) => { const a = Math.atan2(z, x), r = Math.hypot(x, z); const l = 0.5 + 0.5 * Math.sin(a * 60); return flMix([0.62, 0.54, 0.42], [0.86, 0.80, 0.68], l * flSm(0.4, 2, r)); }]);
  // raised spots sitting on the dome
  if (detail) for (let s = 0; s < 11; s++) { const a = s * 2.399, u = 0.25 + (s % 4) * 0.18, th = u * Math.PI * 0.5, x = Math.sin(th) * Math.cos(a) * 2.6, y = 3.0 + Math.cos(th) * 1.55, z = Math.sin(th) * Math.sin(a) * 2.6;
    const n = new T.Vector3(x / 2.6, (y - 3) / 1.55, z / 2.6).normalize(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), n), r = 0.28 + (s % 3) * 0.1;
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(r, r * 0.35, r));
    parts.push([new T.SphereGeometry(1, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2), spot, m]); }
  return flMerge(parts);
}

// ---------- rocks: lumpy, cracked, mossy on top ----------
function forestLookRock(mossy = true, detail = 2) {
  let g = new T.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = flNoise(x * 2.1, y * 2.1, z * 2.1) * 0.22 + flNoise(x * 5, y * 5, z * 5) * 0.06;
    // a flatter bottom and a few planes cut into it, like a real boulder
    const s = 1 + n; p.setXYZ(i, x * s, Math.max(-0.45, y * s * 0.8), z * s); }
  g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals();
  const stone = flHex(0x6a655d), stone2 = flHex(0x9a948a), moss = flHex(0x587a2c);
  return flMerge([[g, (x, y, z, nx, ny) => { const v = 0.5 + 0.5 * flNoise(x * 4, y * 4, z * 4); let c = flMix(stone, stone2, v);
    if (y < -0.3) c = flMix(c, flHex(0x3a362f), 0.5);
    if (mossy) c = flMix(c, moss, flSm(0.55, 0.85, ny) * (0.6 + 0.4 * v)); return c; }]]);
}

// ---------- the forest floor: a fine grass-and-moss detail texture over the ground's own colours ----------
function forestLookGroundTex() {
  const r = lookRand('forest-ground');
  const t = lookTex(512, 512, (g, w, h) => {
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h);
    // soft patches
    for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rr = 20 + r() * 60, gr = g.createRadialGradient(x, y, 0, x, y, rr), v = r() < 0.5 ? '255,255,240' : '170,175,150';
      gr.addColorStop(0, `rgba(${v},.35)`); gr.addColorStop(1, `rgba(${v},0)`); g.fillStyle = gr; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.save(); g.translate(ox, oy); g.fillRect(x - rr, y - rr, rr * 2, rr * 2); g.restore(); } }
    // grass blades: short strokes, light and dark
    for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h, l = 3 + r() * 6, a = -Math.PI / 2 + (r() - 0.5) * 0.9, v = r();
      g.strokeStyle = v < 0.5 ? `rgba(90,100,70,${0.18 + r() * 0.25})` : `rgba(255,255,235,${0.15 + r() * 0.25})`; g.lineWidth = 1 + r();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    // little clover and stones
    for (let i = 0; i < 300; i++) { g.fillStyle = r() < 0.7 ? 'rgba(120,135,95,.35)' : 'rgba(200,195,180,.4)'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 2.2, 0, 7); g.fill(); }
  }, true);
  t.repeat.set(5, 5); return t;
}

// ---------- undergrowth: grass tufts, ferns, bushes (the kit passes its helpers in) ----------
const FOREST_LOOK = { tuftM: null, fernM: null };
function forestLookUndergrowth(o) {
  const { F, gH, inSec, inVillage, isHollowLog, lake, brookD, oak, lion, falls, low } = o, r = lookRand('forest-under'), U = forestLookUnder();
  const tufts = [], ferns = [], bushes = [], ok = (x, z) => lake.d(x, z) > 1.12 && brookD(x, z) > 9 && Math.hypot(x - oak.x, z - oak.z) > 26 && Math.hypot(x - lion.x, z - lion.z) > 16 && Math.hypot(x - falls.x, z - falls.z) > 26;
  const step = low ? 3 : 1.6;
  for (let d = 0; d < F.L; d += step) {
    const k = Math.floor(d / SPACING) % N; if (isHollowLog(k)) continue;
    const mead = inSec(k, 'Deer Meadow') || inVillage(k), woods = !mead;
    for (const sd of [-1, 1]) {
      // tufts in a band just off the road (thick), thinning out further away
      const n = mead ? 3 : 2;
      for (let q = 0; q < n; q++) { const e = sd * (F.verge + 0.6 + Math.pow(r(), 1.6) * (mead ? 26 : 12)), a = (r() - 0.5) * step, x = P[k].x + NRM[k].x * e + TAN[k].x * a, z = P[k].z + NRM[k].z * e + TAN[k].z * a;
        if (ok(x, z)) tufts.push([x, gH(x, z) - 0.05, z, r() * 6.3, 0.9 + r() * 0.9]); }
      if (woods && r() < (low ? 0.08 : 0.16)) { const e = sd * (F.verge + 3 + r() * 16), x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e; if (ok(x, z)) ferns.push([x, gH(x, z) - 0.1, z, r() * 6.3, 0.9 + r() * 0.8]); }
      if (r() < (low ? 0.04 : 0.08)) { const e = sd * (F.verge + 5 + r() * 20), x = P[k].x + NRM[k].x * e, z = P[k].z + NRM[k].z * e; if (ok(x, z)) bushes.push({ x, y: gH(x, z) - 0.2, z, s: 0.9 + r() * 0.9, ci: Math.floor(r() * 5), ry: r() * 6.3 }); }
    }
  }
  const tm = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: T.DoubleSide }), fm = tm.clone();
  tm.userData.keep = fm.userData.keep = true; FOREST_LOOK.tuftM = tm; FOREST_LOOK.fernM = fm;
  const grp = trackGroup;
  lookBatch(grp, U.tuft, tm, tufts, { cell: 120, shadow: false, detail: false });
  lookBatch(grp, U.fern, fm, ferns, { cell: 160, shadow: false });
  // bushes take the canopy's season colours (like the broadleaf trees)
  const bm = forestLookLeafy(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 1); bm.userData.keep = true;
  const cell = new Map(); for (const b of bushes) { const kk = Math.floor(b.x / 180) * 4096 + Math.floor(b.z / 180); (cell.get(kk) || cell.set(kk, []).get(kk)).push(b); }
  const d3 = new T.Object3D(), cc = new T.Color(0x4f9a3a);
  for (const list of cell.values()) { const im = new T.InstancedMesh(U.bush, bm, list.length);
    list.forEach((b, i) => { d3.position.set(b.x, b.y, b.z); d3.rotation.set(0, b.ry, 0); d3.scale.setScalar(b.s); d3.updateMatrix(); im.setMatrixAt(i, d3.matrix); im.setColorAt(i, cc); });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); grp.add(im); F.live.canopy.push({ inst: im, list }); }
  F.lookUnder = { tufts: tufts.length, ferns: ferns.length, bushes: bushes.length };
}
// season tint for the grass and ferns: green, gold, frosted
function forestLookSeason() {
  if (!FOREST_LOOK.tuftM || typeof forestSeason !== 'function') return;
  const s = forestSeason(), tint = { summer: [1, 1, 1], autumn: [1.35, 1.0, 0.55], winter: [2.2, 2.3, 2.4] }, a = tint[s.a.name], b = tint[s.b.name], e = s.e;
  FOREST_LOOK.tuftM.color.setRGB(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e);
  FOREST_LOOK.fernM.color.copy(FOREST_LOOK.tuftM.color);
  // under the snow: no grass tufts
  const snow = (s.a.name === 'winter' ? 1 - e : 0) + (s.b.name === 'winter' ? e : 0);
  for (const m of [FOREST_LOOK.tuftM, FOREST_LOOK.fernM]) m.visible = snow < 0.5;
}

// ---------- leaf detail in the shader: clusters of light and dark leaves over the canopy, from world position ----------
// (no textures or extra triangles: a 3D noise breaks the smooth clumps into leafy masses, and the tips catch light)
function forestLookLeafy(mat, amt = 1) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeafW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ vec4 lw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n lw = instanceMatrix * lw;\n#endif\n vLeafW = (modelMatrix * lw).xyz; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vLeafW;
float lfH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float lfN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(lfH(i), lfH(i + vec3(1,0,0)), f.x), mix(lfH(i + vec3(0,1,0)), lfH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(lfH(i + vec3(0,0,1)), lfH(i + vec3(1,0,1)), f.x), mix(lfH(i + vec3(0,1,1)), lfH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float a = lfN(vLeafW * 1.7), b = lfN(vLeafW * 4.3 + 7.0), c = lfN(vLeafW * 0.45);
  float k = 0.72 + 0.34 * smoothstep(0.25, 0.75, a) + 0.16 * (b - 0.5) + 0.12 * (c - 0.5);
  diffuseColor.rgb *= mix(1.0, k, ${amt.toFixed(2)}); }`);
  };
  mat.customProgramCacheKey = () => 'forestLeafy' + amt;
  return mat;
}

// ---------- Toadstool Village houses: a plastered stem on a stone footing, an arched plank door with a step
// and a lamp, round framed windows with window boxes, a curled cap with gills, a stone chimney, a little fence ----------
// returns { body (vertex-coloured), cap (uses the kit's spotted cap texture), glow (window panes) }
function forestLookHouse(r, h, rnd) {
  const body = [], glow = [], seg = 22;
  const plaster = flHex(0xf3e6c8), plasterD = flHex(0xcdb894), stone = flHex(0x9a948a), wood = flHex(0x6b4224), woodL = flHex(0x8a5a32), frame = flHex(0x5a3a22);
  // stem: bulges a little in the middle, narrower at the top
  const prof = []; for (let i = 0; i <= 8; i++) { const t = i / 8; prof.push(new T.Vector2(r * (1 - t * 0.17 + Math.sin(t * Math.PI) * 0.06), t * h)); }
  body.push([new T.LatheGeometry(prof, seg), (x, y, z) => { const v = flNoise(x * 0.9, y * 0.9, z * 0.9), k = 0.86 + 0.14 * flSm(0, h * 0.4, y) + v * 0.05; return flMix(plasterD, plaster, Math.min(1, Math.max(0, k))); }]);
  // stone footing: a ring of lumpy stones
  const st = flLumpy(new T.IcosahedronGeometry(1, 1), 0.2, 2.2, 3);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, s = 0.55 + (i % 3) * 0.12; body.push([st, (x, y, z) => flMix(stone, [0.25, 0.24, 0.22], 0.3 + 0.3 * flNoise(x * 3, y * 3, z * 3)), flM4(Math.cos(a) * r * 1.02, 0.25, Math.sin(a) * r * 1.02, s * 1.3, s * 0.7, s, 0, -a, 0)]); }
  // door: arched planks in a frame, a stone step, a lamp beside it (local +z faces the road)
  const dw = 1.0, dh = 2.4, sh = new T.Shape(); sh.moveTo(-dw, 0); sh.lineTo(-dw, dh); sh.absarc(0, dh, dw, Math.PI, 0, true); sh.lineTo(dw, 0); sh.lineTo(-dw, 0);
  const door = new T.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: false, curveSegments: 10 });
  body.push([door, (x) => { const pl = 0.5 + 0.5 * Math.sin(x * 9); return flMix(wood, woodL, pl * 0.6); }, flM4(0, 0.35, r * 0.93)]);
  const fr = new T.TorusGeometry(dw + 0.12, 0.14, 6, 14, Math.PI); body.push([fr, frame, flM4(0, 0.35 + dh, r * 0.96 + 0.2)]);
  for (const s2 of [-1, 1]) body.push([new T.BoxGeometry(0.28, dh, 0.3), frame, flM4(s2 * (dw + 0.12), 0.35 + dh / 2, r * 0.96 + 0.2)]);
  body.push([new T.SphereGeometry(0.12, 6, 4), flHex(0xd8b040), flM4(0.62, 1.55, r * 0.93 + 0.32)]); // knob
  body.push([flLumpy(new T.CylinderGeometry(1.5, 1.7, 0.35, 12), 0.08, 2, 5), stone, flM4(0, 0.17, r + 0.65, 1, 1, 0.6)]);
  body.push([new T.CylinderGeometry(0.06, 0.06, 0.7, 5), frame, flM4(dw + 0.75, 2.35, r * 0.93 + 0.35, 1, 1, 1, Math.PI / 2, 0, 0)]);
  glow.push([new T.SphereGeometry(0.28, 8, 6), flHex(0xffd890), flM4(dw + 0.75, 2.05, r * 0.93 + 0.72)]);
  // windows: round, framed, with a cross bar and a box of flowers under each
  for (const s2 of [-1, 1]) {
    const a = s2 * 0.62, wx = Math.sin(a) * r * 0.9, wz = Math.cos(a) * r * 0.9, wy = h * 0.6;
    glow.push([new T.CircleGeometry(0.62, 14), flHex(0xffe08a), flM4(wx, wy, wz + 0.04, 1, 1, 1, 0, a, 0)]);
    body.push([new T.TorusGeometry(0.66, 0.12, 6, 16), frame, flM4(wx, wy, wz + 0.06, 1, 1, 1, 0, a, 0)]);
    body.push([new T.BoxGeometry(1.25, 0.09, 0.06), frame, flM4(wx, wy, wz + 0.1, 1, 1, 1, 0, a, 0)]);
    body.push([new T.BoxGeometry(0.09, 1.25, 0.06), frame, flM4(wx, wy, wz + 0.1, 1, 1, 1, 0, a, 0)]);
    body.push([new T.BoxGeometry(1.4, 0.35, 0.45), woodL, flM4(wx + Math.sin(a) * 0.2, wy - 0.85, wz + Math.cos(a) * 0.2, 1, 1, 1, 0, a, 0)]);
    for (let f = 0; f < 5; f++) body.push([new T.IcosahedronGeometry(0.17, 0), flHex([0xff7ab8, 0xffe04a, 0xffffff, 0xc58cff, 0xff5a4a][(f + (s2 > 0 ? 2 : 0)) % 5]), flM4(wx + Math.sin(a) * 0.25 + Math.cos(a) * (f - 2) * 0.26, wy - 0.6, wz + Math.cos(a) * 0.25 - Math.sin(a) * (f - 2) * 0.26)]);
  }
  // the cap: a dome with a curled-under rim (spotted texture on it), gills underneath
  const R = r * 2.1, H = r * 1.4, cp = [];
  cp.push(new T.Vector2(R * 0.92, -0.25), new T.Vector2(R * 1.0, 0.05));
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI / 2; cp.push(new T.Vector2(Math.cos(a) * R, Math.sin(a) * H + 0.05)); }
  const cap = new T.LatheGeometry(cp, 32).translate(0, h - 0.4, 0);
  body.push([new T.CircleGeometry(R * 0.93, 32).rotateX(Math.PI / 2).translate(0, h - 0.62, 0), (x, y, z) => { const a = Math.atan2(z, x), q = Math.hypot(x, z) / R; return flMix([0.55, 0.47, 0.36], [0.85, 0.78, 0.64], (0.5 + 0.5 * Math.sin(a * 70)) * flSm(0.25, 0.9, q)); }]);
  // a stone chimney through the cap, with a cap stone
  for (let i = 0; i < 5; i++) body.push([st, (x, y, z) => flMix(stone, [0.3, 0.28, 0.26], 0.4 + 0.3 * flNoise(x * 3, y * 3, z * 3)), flM4(r * 0.62, h + r * 0.75 + i * 0.62, 0.2, 0.62, 0.38, 0.62, 0, i * 1.3, 0)]);
  body.push([new T.CylinderGeometry(0.62, 0.55, 0.2, 8), [0.22, 0.21, 0.2], flM4(r * 0.62, h + r * 0.75 + 3.2, 0.2)]);
  // a little picket fence round a flower bed by the door
  for (let i = -4; i <= 4; i++) { if (Math.abs(i) < 2) continue; const a = i * 0.16, fx = Math.sin(a) * (r + 2.6), fz = Math.cos(a) * (r + 2.6);
    body.push([new T.BoxGeometry(0.16, 1.0, 0.08), [0.86, 0.82, 0.74], flM4(fx, 0.5, fz, 1, 1, 1, 0, a, 0)]);
    body.push([new T.ConeGeometry(0.12, 0.22, 4), [0.86, 0.82, 0.74], flM4(fx, 1.1, fz, 1, 1, 1, 0, a + 0.78, 0)]); }
  for (const s2 of [-1, 1]) { const a0 = s2 * 0.32, a1 = s2 * 0.64, mid = (a0 + a1) / 2, len = (r + 2.6) * Math.abs(a1 - a0);
    body.push([new T.BoxGeometry(len, 0.09, 0.05), [0.8, 0.76, 0.68], flM4(Math.sin(mid) * (r + 2.6), 0.75, Math.cos(mid) * (r + 2.6), 1, 1, 1, 0, mid, 0)]); }
  return { body: flMerge(body), cap, glow: flMerge(glow) };
}

// ---------- a flower: five petals round a golden middle on a short stem (the instance colour tints the petals) ----------
function forestLookFlower() {
  const parts = [[new T.CylinderGeometry(0.03, 0.04, 0.7, 4, 1, true).translate(0, 0.35, 0), [0.35, 0.5, 0.25]]];
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; parts.push([new T.SphereGeometry(0.2, 6, 3), (x, y, z) => { const r = Math.hypot(x, z); return [1, 1, 1].map(v => v * (0.75 + 0.25 * Math.min(1, r / 0.35))); }, flM4(Math.cos(a) * 0.2, 0.72, Math.sin(a) * 0.2, 1, 0.3, 0.6, 0, -a, 0)]); }
  parts.push([new T.SphereGeometry(0.11, 6, 3), [1.0, 0.75, 0.15], flM4(0, 0.76, 0, 1, 0.6, 1)]);
  return flMerge(parts);
}

// ---------- the road: packed earth with pebbles, ruts, leaf litter and a ragged grassy edge ----------
// (white-ish: the kit's road colour, which follows the season, tints it)
function forestLookPathTex() {
  const r = lookRand('forest-path');
  const t = lookTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#efe6da'; g.fillRect(0, 0, w, h);
    const wrap = (f) => { for (const oy of [-h, 0, h]) { g.save(); g.translate(0, oy); f(); g.restore(); } };
    // soft damp and dry patches
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, rr = 25 + r() * 70, dark = r() < 0.55, gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, dark ? 'rgba(120,95,70,.22)' : 'rgba(255,250,240,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); wrap(() => { g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }); }
    // two worn ruts
    for (const u of [0.3, 0.7]) { const gr = g.createLinearGradient(u * w - 40, 0, u * w + 40, 0); gr.addColorStop(0, 'rgba(90,70,50,0)'); gr.addColorStop(0.5, 'rgba(90,70,50,.16)'); gr.addColorStop(1, 'rgba(90,70,50,0)'); g.fillStyle = gr; g.fillRect(u * w - 40, 0, 80, h); }
    // grit
    for (let i = 0; i < 26000; i++) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(80,62,45,${0.08 + r() * 0.2})` : `rgba(255,252,245,${0.1 + r() * 0.25})`; g.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5); }
    // pebbles with a little shadow and a highlight
    for (let i = 0; i < 520; i++) { const x = w * (0.08 + r() * 0.84), y = r() * h, rr = 1.5 + Math.pow(r(), 2) * 5, c = 150 + r() * 80;
      wrap(() => { g.fillStyle = 'rgba(60,45,30,.35)'; g.beginPath(); g.ellipse(x + 1.2, y + 1.6, rr, rr * 0.75, 0, 0, 7); g.fill();
        g.fillStyle = `rgb(${c},${c * 0.95},${c * 0.88})`; g.beginPath(); g.ellipse(x, y, rr, rr * 0.75, r() * 3, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(x - rr * 0.3, y - rr * 0.3, rr * 0.4, rr * 0.3, 0, 0, 7); g.fill(); }); }
    // fallen leaves and twigs
    for (let i = 0; i < 140; i++) { const x = r() * w, y = r() * h, a = r() * 6.3, c = ['200,110,40', '230,180,60', '170,80,40', '120,140,60'][Math.floor(r() * 4)];
      wrap(() => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgba(${c},.55)`; g.beginPath(); g.ellipse(0, 0, 5, 2.4, 0, 0, 7); g.fill(); g.restore(); }); }
    for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, a = r() * 6.3, l = 8 + r() * 14; g.strokeStyle = 'rgba(90,60,35,.5)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    // ragged grassy edges: moss creeping in, with blades over the edge
    for (const side of [0, 1]) for (let y = 0; y < h; y += 2) { const e = 0.03 + 0.025 * (Math.sin(y * 0.031) * 0.5 + Math.sin(y * 0.087 + side) * 0.5 + 1) * 0.5 + r() * 0.01, px = e * w;
      g.fillStyle = 'rgba(185,196,150,.85)'; g.fillRect(side ? w - px : 0, y, px, 2);
      if (r() < 0.5) { g.strokeStyle = `rgba(${r() < 0.5 ? '80,120,45' : '120,150,70'},.8)`; g.lineWidth = 1; const x0 = side ? w - px : px, dx = (side ? -1 : 1) * (3 + r() * 9); g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + dx, y - 2 + r() * 4); g.stroke(); } }
  }, true);
  return t;
}

// ---------- the Great Oak: a flared, grooved trunk standing on arching roots (leaving the secret tunnel along
// local x clear), thick limbs curving up and out into a big lumpy canopy ----------
// clumps: [[x, y, z, sx, sy, sz], ...] from the kit (so it keeps its old shape); returns { wood, leaf }
function forestLookOak(clumps) {
  const wood = [], leaf = [], bark = flBarkShade(0x6e4c30, 0x2e1f14);
  const tube = (pts, r0, r1, seg = 8) => { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(c, 14, 1, seg, false), p = g.attributes.position, n = 15;
    // taper along the tube: scale each ring about the curve
    for (let i = 0; i < p.count; i++) { const ring = Math.floor(i / (seg + 1)), t = ring / n, pt = c.getPointAt(Math.min(1, t)), rr = r0 + (r1 - r0) * t;
      p.setXYZ(i, pt.x + (p.getX(i) - pt.x) * rr, pt.y + (p.getY(i) - pt.y) * rr, pt.z + (p.getZ(i) - pt.z) * rr); }
    return flLumpy(g, 0.25, 0.6, pts[0][0]); };
  // roots: from under the trunk out and down to the ground, round the room under the oak
  for (let q = 0; q < 16; q++) { const a = q / 16 * Math.PI * 2 + 0.1; if (Math.abs(Math.cos(a)) > 0.8) continue;
    const c = Math.cos(a), s = Math.sin(a), j = (q % 3) * 0.8;
    wood.push([tube([[c * 10, 13, s * 10], [c * 14.5, 9, s * 14.5], [c * 17.5 + j, 3.5, s * 17.5], [c * (21 + j), -0.5, s * (21 + j)]], 4.2, 1.4), bark]); }
  // trunk: a lathe that flares at the foot and the crown, its surface grooved
  const prof = []; for (let i = 0; i <= 14; i++) { const t = i / 14, y = 10.5 + t * 42; prof.push(new T.Vector2(11 + 4.5 * Math.pow(1 - t, 3) + 2.5 * Math.pow(t, 6), y)); }
  let trunk = new T.LatheGeometry(prof, 28); { const p = trunk.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), gr = 1 + 0.045 * Math.sin(a * 11 + Math.sin(y * 0.15) * 1.5) + 0.02 * flNoise(x * 0.4, y * 0.2, z * 0.4); p.setXYZ(i, x * gr, y, z * gr); } }
  wood.push([trunk, (x, y, z) => { const a = Math.atan2(z, x), g = 0.5 + 0.5 * Math.sin(a * 11 + Math.sin(y * 0.15) * 1.5); return flMix(flHex(0x2e1f14), flHex(0x6e4c30), 0.3 + 0.7 * g * (0.7 + 0.3 * flNoise(x * 0.3, y * 0.3, z * 0.3))); }]);
  // a knot hole with a little door-like dark inside, on the side away from the tunnel
  wood.push([new T.TorusGeometry(2.4, 0.9, 8, 16), [0.2, 0.14, 0.09], flM4(0, 30, 13.4, 1, 1.3, 1)]);
  wood.push([new T.CircleGeometry(2.3, 16), [0.03, 0.02, 0.015], flM4(0, 30, 13.2, 1, 1.3, 1)]);
  // the ceiling of the room under the oak
  wood.push([new T.CircleGeometry(15.5, 24).rotateX(Math.PI / 2), [0.14, 0.1, 0.07], flM4(0, 11, 0)]);
  // limbs: up and out
  for (let q = 0; q < 7; q++) { const a = q / 7 * Math.PI * 2 + 0.3, c = Math.cos(a), s = Math.sin(a), L = 26 + (q % 3) * 6;
    wood.push([tube([[c * 7, 44, s * 7], [c * 14, 54, s * 14], [c * L * 0.8, 62, s * L * 0.8], [c * L, 66 + (q % 2) * 4, s * L]], 3.8, 1.0, 9), bark]); }
  // canopy: the kit's clumps, made lumpy, each with its own round shading
  for (const [x, y, z, sx, sy, sz] of clumps) leaf.push([flLumpy(new T.IcosahedronGeometry(1, 2), 0.16, 2.3, x * 0.1 + z * 0.07), flLeafShade(0, 62, 0, 48), flM4(x, y, z, sx, sy, sz), [[x, y, z, 0.6], [0, 50, 0, 0.4]]]);
  return { wood: flMerge(wood), leaf: flMerge(leaf) };
}

// ---------- Lion Rock: a friendly golden stone lion lying on a mossy carved plinth (weathered, with darker
// crevices), a curly mane of many locks, big paws with toes, a tufted tail ----------
function forestLookLion() {
  const parts = [], gold = flHex(0xc08a2e), goldL = flHex(0xe0b45a), goldD = flHex(0x6e4a14);
  const stoneSh = (cx, cy, cz, R) => (x, y, z, nx, ny) => { const v = flNoise(x * 1.3, y * 1.3, z * 1.3), r = Math.hypot(x - cx, y - cy, z - cz) / R;
    let c = flMix(gold, goldL, 0.45 + 0.35 * v + 0.2 * Math.max(0, ny)); c = flMix(goldD, c, 0.55 + 0.45 * flSm(0.4, 1, r)); return c; };
  const blob = (r, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, d = 2) => parts.push([flLumpy(new T.IcosahedronGeometry(r, d), r * 0.06, 1.2, x + z), stoneSh(x, y, z, r * Math.max(sx, sy, sz)), flM4(x, y, z, sx, sy, sz, rx, ry, rz), [[x, y, z, 1]]]);
  // plinth: a rough block with a carved rim, moss on top
  const pl = flLumpy(new T.CylinderGeometry(9.5, 11, 4, 18, 2), 0.35, 0.5, 2);
  parts.push([pl, (x, y, z, nx, ny) => { const v = 0.5 + 0.5 * flNoise(x * 0.8, y * 0.8, z * 0.8); let c = flMix(flHex(0x6a655c), flHex(0x9a948a), v); return flMix(c, flHex(0x4f7a2a), flSm(0.6, 0.9, ny) * 0.8 * (0.5 + 0.5 * v)); }, flM4(0, 1, 0, 1.25, 1, 1)]);
  parts.push([new T.TorusGeometry(9.6, 0.5, 6, 28), flHex(0x7a756a), flM4(0, 2.9, 0, 1.25, 1, 1, Math.PI / 2)]);
  // body lying down (facing +z), haunches, chest
  blob(1, 0, 6.6, -1, 3.1, 2.5, 6.2);
  for (const s of [-1, 1]) { blob(1, s * 2.3, 6.6, -4.3, 1.7, 2.3, 2.7); blob(1, s * 1.8, 4.6, 5.2, 1.05, 0.8, 3.0); // haunch, front leg
    for (let t = -1; t <= 1; t++) blob(0.38, s * 1.8 + t * 0.55, 4.25, 8.05, 1, 0.8, 1.1, 0, 0, 0, 1); } // toes
  blob(1, 0, 8.4, 3.6, 2.5, 2.4, 2.4); // chest
  // mane: rings of curly locks round the head
  for (let ring = 0; ring < 3; ring++) { const R = 3.9 - ring * 0.7, n = 16 - ring * 3; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + ring * 0.3;
    const x = Math.cos(a) * R, y = 11.2 + Math.sin(a) * R * 0.95, z = 3.3 + ring * 0.75; parts.push([flLumpy(new T.IcosahedronGeometry(1.25, 1), 0.2, 1.8, i + ring * 7),
      (px, py, pz) => { const k = Math.hypot(px - x, py - y) / 1.4; return flMix(goldD, flHex(0xb87a22), 0.4 + 0.6 * flSm(0.1, 1, k)); }, flM4(x, y, z, 1, 1, 0.8, 0, 0, a), [[x, y, z, 0.6], [0, 11.2, 3, 0.4]]]); } }
  // head, muzzle, nose, eyes, ears, a happy mouth
  blob(2.55, 0, 11.2, 5.4, 1, 1, 1);
  blob(1, 0, 10.2, 7.5, 1.6, 1.1, 1.25);
  parts.push([new T.SphereGeometry(0.55, 10, 8), flHex(0x4a2a14), flM4(0, 10.9, 8.6, 1, 0.7, 0.8)]);
  for (const s of [-1, 1]) { parts.push([new T.SphereGeometry(0.42, 10, 8), [0.08, 0.06, 0.04], flM4(s * 1.0, 12.1, 7.4)]); parts.push([new T.SphereGeometry(0.14, 6, 4), [0.9, 0.9, 0.85], flM4(s * 1.0 + 0.1, 12.25, 7.75)]);
    blob(0.8, s * 2.0, 13.6, 4.8, 1, 1, 0.6); parts.push([new T.TorusGeometry(0.55, 0.12, 5, 10, Math.PI * 0.8), goldD, flM4(s * 0.55, 9.8, 8.62, 1, 1, 1, 0, 0, Math.PI * 1.1)]); }
  // tail curling round the side, with a tuft
  const tc = new T.CatmullRomCurve3([[2.6, 5.5, -7.5], [4.6, 4.6, -9.5], [6.4, 4.2, -7], [6.8, 4.4, -3]].map(p => new T.Vector3(...p)));
  parts.push([new T.TubeGeometry(tc, 16, 0.45, 7), stoneSh(4.5, 4.5, -7, 3)]);
  parts.push([flLumpy(new T.IcosahedronGeometry(1.0, 1), 0.2, 2, 9), flHex(0x8a5a1a), flM4(6.8, 4.5, -2.6)]);
  return flMerge(parts);
}

// ---------- bark: deep vertical grooves, ridges catching light, a few knots and moss (tiles round any trunk) ----------
let _flBark = null;
function forestLookBarkTex() {
  if (_flBark) return _flBark;
  const r = lookRand('forest-bark');
  _flBark = lookTex(256, 512, (g, w, h) => {
    g.fillStyle = '#6b4a30'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { const x0 = r() * w, wd = 3 + r() * 9, dark = r() < 0.6;
      g.strokeStyle = dark ? `rgba(30,18,10,${0.35 + r() * 0.3})` : `rgba(160,120,85,${0.25 + r() * 0.25})`; g.lineWidth = wd;
      for (const ox of [-w, 0, w]) { g.beginPath(); let x = x0 + ox; g.moveTo(x, 0); for (let y = 0; y <= h; y += 16) { x += (r() - 0.5) * 6; g.lineTo(x, y); } g.stroke(); } }
    for (let i = 0; i < 2500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(25,15,8,.25)' : 'rgba(190,150,110,.18)'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 2 + r() * 5); }
    for (let i = 0; i < 5; i++) { const x = r() * w, y = r() * h, rr = 6 + r() * 8; g.fillStyle = 'rgba(40,25,14,.8)'; g.beginPath(); g.ellipse(x, y, rr * 0.7, rr, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(150,110,75,.6)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, rr * 0.9, rr * 1.25, 0, 0, 7); g.stroke(); }
    for (let i = 0; i < 26; i++) { const x = r() * w, y = h * (0.75 + r() * 0.25), rr = 8 + r() * 18, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(95,140,55,.75)'); gr.addColorStop(1, 'rgba(95,140,55,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  }, true);
  return _flBark;
}
