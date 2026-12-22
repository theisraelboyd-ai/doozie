// ---------- Tsunami Beach: the 'Welcome to Tsunami Beach' turbo berm ----------
// (Quentin 12-21 16:14, at the U-turn where the 'Cliff bends' roof route ends) "I want to add a raised turbo
// berm, wooden and fitting with the level theme, that follows the course and brings you back to the straight,
// the reason is the other shortcut makes it more easy to win so this balances the routes and still keeps it
// fun. So no jump at the end onto the track a long, curved wooded structure that boosts you back onto the
// main course. Make it looks like a large advertising board that says 'welcome to Tsunami Beach'."
// Off the end of the last roof a wooden deck carries straight on, sweeps round the outside of the U-turn,
// banked, and eases down onto the straight to the beach. Its outer wall is one long billboard. On it you're
// boosted along, and the bank holds you to the curve; the billboard is a soft wall.
// Where it starts, the deck passes over the outside of the road (the roof route ends right at the road's edge),
// so the ground knows which level a car is on: car.bmUp (on the deck) or not (on the road under it).
// Hooks (wraps): KITS.beach (build), tsunamiGround, carVerticalTick, edgeCheck, driveCar, nearestIdx, modeAiTarget.
TUNING.berm = {
  on: 1,
  half: 7,        // half the deck's width (m), the same as the roofs it carries on from
  off: 23,        // how far outside the road's centre line it runs round the corner (m)
  bank: 0.26,     // the bank across the deck (rise per metre, outer side up)
  // (Quentin 12-22: "the cars get stuck into the corner on the very far edge of the curve. So it needs to be really
  // bermed so that the cars can actually ride up the side and then back down") the outside curls up like a skate
  // ramp: cars ride up it and the slope rolls them back down onto the deck, without losing speed
  lip: 2.4,       // how high the curled-up outside edge rises over the bank (m)
  lipW: 3.6,      // ... over this much of the deck's width (m)
  pull: 1,        // how strongly the slope rolls you back down (x gravity)
  boost: 1.3,     // on the deck, heading along it: pushed up to this much of top speed
  boostTime: 1,   // seconds the boost lasts after you leave the deck
  hold: 6,        // how hard the bank holds you to the curve (sideways slide damping per second)
  centre: 2.5,    // ... and draws you to the middle of the deck (sideways m/s per metre off the middle)
  centreMax: 9,   // fastest it moves you sideways (m/s)
  keepGoing: 20,  // the slowest you go round it (m/s): nobody stalls on the deck
  steer: 5,       // how much it turns you along the curve (per second)
  boardH: 4,      // the billboard's height above the deck (m)
  // (Quentin 12-21 19:20: "the camera dips behind it like the old hairpin way, so you lose track of the cars...
  // shift the camera to a sort of higher up view so you can capture all routes on that particular section, like
  // a helicopter looking down") through the U-turn the chase cam rises to a high shot over the road and the berm
  cam: 1, camUp: 80, camBack: 45, camFov: 55, camIn: 1.2, camOut: 0.7, camLeave: 25,
};
TUNING_RANGES.berm = {
  on: [0, 1, 1, 'Berm: on'], boost: [1, 2, 0.05, 'Berm: turbo (x top speed)'], hold: [0, 12, 0.1, 'Berm: bank grip'], centre: [0, 6, 0.1, 'Berm: pull to the middle'],
  steer: [0, 4, 0.1, 'Berm: steer along the curve'], bank: [0, 0.5, 0.01, 'Berm: bank'],
  lip: [0, 5, 0.1, 'Berm: curled-up outside edge (m)'], pull: [0, 3, 0.05, 'Berm: slope rolls you back down'],
  cam: [0, 1, 1, 'Berm: high camera through the U-turn'], camUp: [30, 160, 1, 'Berm: high camera height (m)'],
  camBack: [0, 120, 1, 'Berm: high camera behind the corner (m)'], camFov: [30, 80, 1, 'Berm: high camera lens'], camIn: [0.2, 4, 0.1, 'Berm: high camera swing speed'], camOut: [0.2, 4, 0.1, 'Berm: high camera swing back speed'], camLeave: [0, 120, 5, 'Berm: swings back once the leader is this far past the corner (m)'],
};
// the deck's centre line, about 1 m apart: position, unit tangent, unit outward, deck height, bank, road sample
const BBERM = { n: 0, r: null };

function bermPlace() {
  BBERM.n = 0; BBERM.r = null;
  const C = TUNING.berm;
  if (!C.on || !curTrack || curTrack.theme !== 'beach' || typeof mansions === 'undefined') return;
  const r = mansions.routes.find(x => x.berm); if (!r) return;
  const m1 = r.mans[r.mans.length - 1], E = { x: r.A.x + r.ux * m1.b, z: r.A.z + r.uz * m1.b }, Y0 = roofLine(r, m1.b);
  const kE = roofRoadNear(E.x, E.z).k, kD = roofSecK('Down to the beach', 0); if (kD < 0) return;
  const so = Math.sign((E.x - P[kE].x) * NRM[kE].x + (E.z - P[kE].z) * NRM[kE].z) || -1; // the outside of the corner
  const wrap = k => ((k % N) + N) % N, k1 = wrap(kE + 28), k2 = kD, k3 = wrap(kD + 29);
  const tan = k => { const a = P[wrap(k - 1)], b = P[wrap(k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
  const off = (k, d) => ({ x: P[k].x + NRM[k].x * so * d, z: P[k].z + NRM[k].z * so * d });
  const herm = (p0, t0, p1, t1, out, a0 = 1, a1 = 1) => { // (a0, a1: how far each end's direction carries on)
    const L = Math.hypot(p1.x - p0.x, p1.z - p0.z), n = Math.max(4, Math.ceil(L));
    for (let i = 1; i <= n; i++) {
      const t = i / n, a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = -2 * t ** 3 + 3 * t * t, d = t ** 3 - t * t;
      out.push({ x: a * p0.x + b * t0.x * L * a0 + c * p1.x + d * t1.x * L * a1, z: a * p0.z + b * t0.z * L * a0 + c * p1.z + d * t1.z * L * a1 });
    }
  };
  // off the roof straight on, out to the outside of the corner; round it; back in onto the straight
  const pts = [E];
  herm(E, { x: r.ux, z: r.uz }, off(k1, C.off), tan(k1), pts, 1, 1.4); // (shaped for the widest curve, ~26 m at its tightest)
  let k = k1; while (k !== k2) { k = wrap(k + 1); pts.push(off(k, C.off)); }
  herm(off(k2, C.off), tan(k2), off(k3, ROAD_W + SH[k3] - C.half - 0.5), tan(k3), pts);
  const n = pts.length, A = name => (BBERM[name] = new Float32Array(n));
  const X = A('X'), Z = A('Z'), TX = A('TX'), TZ = A('TZ'), OX = A('OX'), OZ = A('OZ'), Y = A('Y'), B = A('B'), S = A('S'), RY = A('RY');
  BBERM.K = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    X[i] = pts[i].x; Z[i] = pts[i].z;
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    TX[i] = (b.x - a.x) / l; TZ[i] = (b.z - a.z) / l;
    const rn = roofRoadNear(X[i], Z[i]); BBERM.K[i] = rn.k; RY[i] = rn.y;
    let ox = TZ[i], oz = -TX[i]; if ((ox * NRM[rn.k].x + oz * NRM[rn.k].z) * so < 0) { ox = -ox; oz = -oz; }
    OX[i] = ox; OZ[i] = oz;
    S[i] = i ? S[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]) : 0;
  }
  // height: the roof's height at the start, easing down to the road by the time the deck's inner edge meets
  // the road's edge on the way back in (so nowhere is there a step between deck and road)
  let iFlat = n - 1;
  for (let i = Math.floor(n / 2); i < n; i++) { if (roofRoadNear(X[i], Z[i]).e - C.half < 0.5) { iFlat = i; break; } }
  const sF = S[iFlat], H0 = Y0 - RY[0];
  for (let i = 0; i < n; i++) {
    Y[i] = RY[i] + H0 * (1 - smooth01(S[i] / sF));
    B[i] = C.bank * smooth01(S[i] / 25) * (1 - smooth01((S[i] - (sF - 35)) / 30));
  }
  Y[0] = Y0;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const pad = C.half + 8;
  for (let i = 0; i < n; i++) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); z0 = Math.min(z0, Z[i]); z1 = Math.max(z1, Z[i]); }
  Object.assign(BBERM, { n, r, x0: x0 - pad, x1: x1 + pad, z0: z0 - pad, z1: z1 + pad, len: S[n - 1], sF });
}
// where (x, z) is on the deck: segment i, u along it, lo across (+ = outward), deck height there; null if
// it's not beside the deck (within half + 8 m of its centre line, between its ends)
function bermAt(x, z) {
  const b = BBERM; if (!b.n || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return null;
  const X = b.X, Z = b.Z, n = b.n;
  let bi = 0, bd = 1e18;
  for (let i = 0; i < n; i += 4) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  for (let i = Math.max(0, bi - 4), e = Math.min(n - 1, bi + 4); i <= e; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  let i = bi; if (i > 0 && (x - X[i]) * b.TX[i] + (z - Z[i]) * b.TZ[i] < 0) i--; if (i > n - 2) i = n - 2;
  const seg = b.S[i + 1] - b.S[i] || 1, u = ((x - X[i]) * b.TX[i] + (z - Z[i]) * b.TZ[i]) / seg;
  if ((i === 0 && u < 0) || (i === n - 2 && u > 1)) return null;
  const uc = Math.max(0, Math.min(1, u)), cx = X[i] + (X[i + 1] - X[i]) * uc, cz = Z[i] + (Z[i + 1] - Z[i]) * uc;
  const ox = b.OX[i] + (b.OX[i + 1] - b.OX[i]) * uc, oz = b.OZ[i] + (b.OZ[i + 1] - b.OZ[i]) * uc, lo = (x - cx) * ox + (z - cz) * oz;
  if (Math.abs(lo) > TUNING.berm.half + 8) return null;
  const bank = b.B[i] + (b.B[i + 1] - b.B[i]) * uc, ek = TUNING.berm.bank > 0 ? bank / TUNING.berm.bank : 0, L = bermLip(lo, ek);
  return { i, u: uc, lo, s: b.S[i] + seg * uc, y: b.Y[i] + (b.Y[i + 1] - b.Y[i]) * uc + bank * lo + L[0], ox, oz, slope: bank + L[1] };
}
// the curled-up outside edge at lo across (k: 0..1, it eases in and out with the bank): [height, slope]
function bermLip(lo, k) {
  const C = TUNING.berm, a = C.half - C.lipW; if (lo <= a || !(k > 0) || !(C.lip > 0)) return [0, 0];
  const u = Math.min(1, (lo - a) / C.lipW); return [C.lip * k * u * u, 2 * C.lip * k * u / C.lipW];
}
// is the deck the ground for whatever asks about (x, z)? A car: if it's up on the deck. Anything else
// (shots, pickups, the chopper): where the deck isn't over the road.
function bermUpAt(x, z) {
  let best = null, bd = 6.25;
  if (typeof cars !== 'undefined') for (const c of cars) { const d = (c.pos.x - x) ** 2 + (c.pos.z - z) ** 2; if (d < bd) { bd = d; best = c; } }
  if (best && best.bmUp !== undefined) return best.bmUp;
  return roofRoadNear(x, z).e > 0;
}

// ----- the structure -----
let bermTex = null;
function bermBoardTex() {
  if (bermTex) return bermTex;
  const W = 2560, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1e9be0'); g.addColorStop(0.62, '#7fdcff'); g.addColorStop(0.63, '#0a7fa8'); g.addColorStop(1, '#075c80');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // a big low sun and its rays, left of the words
  c.fillStyle = 'rgba(255,236,150,0.35)'; for (let a = 0; a < 12; a++) { c.beginPath(); c.moveTo(150, 150); c.arc(150, 150, 260, a * 0.52, a * 0.52 + 0.22); c.fill(); }
  c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(150, 150, 72, 0, 6.3); c.fill();
  // wave curls along the bottom
  for (let x = -40; x < W + 80; x += 120) {
    c.fillStyle = '#e9fbff'; c.beginPath(); c.moveTo(x, 210); c.quadraticCurveTo(x + 40, 150, x + 95, 175); c.quadraticCurveTo(x + 60, 175, x + 70, 205); c.quadraticCurveTo(x + 90, 228, x + 120, 210); c.lineTo(x + 120, 256); c.lineTo(x, 256); c.fill();
    c.fillStyle = '#0a7fa8'; c.beginPath(); c.arc(x + 72, 192, 12, 0, 6.3); c.fill();
  }
  // the words
  const txt = 'WELCOME TO TSUNAMI BEACH';
  let fs = 150; c.font = `900 ${fs}px "Arial Black", Arial, sans-serif`; const w = c.measureText(txt).width, room = W - 420;
  if (w > room) { fs = Math.floor(fs * room / w); c.font = `900 ${fs}px "Arial Black", Arial, sans-serif`; }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const tx = 300 + (W - 300) / 2, ty = 112;
  c.lineWidth = 18; c.strokeStyle = '#0b2a5c'; c.strokeText(txt, tx, ty);
  c.fillStyle = '#ff7a1a'; c.fillText(txt, tx + 5, ty + 6); c.fillStyle = '#ffffff'; c.fillText(txt, tx, ty);
  // a painted frame
  c.strokeStyle = '#ffd23f'; c.lineWidth = 14; c.strokeRect(7, 7, W - 14, H - 14);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 8;
  return (bermTex = t);
}
function bermBuild() {
  bermPlace();
  const b = BBERM; if (!b.n) return;
  const C = TUNING.berm, n = b.n, hw = C.half;
  const wood = roofTextures().wood.clone(); wood.repeat.set(1, 1); wood.needsUpdate = true;
  const deckM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, map: wood });
  const darkM = new T.MeshStandardMaterial({ color: 0x5a3c22, roughness: 0.9 });
  const postM = new T.MeshStandardMaterial({ color: 0x7a5232, roughness: 0.9 });
  const boardM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, map: bermBoardTex(), emissive: 0xffffff, emissiveMap: bermBoardTex(), emissiveIntensity: 0.18 });
  const trimM = new T.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.5 });
  const pt = (i, lo, dy = 0) => [b.X[i] + b.OX[i] * lo, b.Y[i] + b.B[i] * lo + bermLip(Math.min(lo, hw), C.bank > 0 ? b.B[i] / C.bank : 0)[0] + dy, b.Z[i] + b.OZ[i] * lo];
  // a strip along the deck through cross-section points [lo, dy] (u across them, v along in metres / vScale)
  const strip = (cols, mat, vScale, uOf, cast = true) => {
    const pos = [], uv = [], idx = [], m = cols.length;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < m; j++) { const [lo, dy] = typeof cols[j] === 'function' ? cols[j](i) : cols[j]; pos.push(...pt(i, lo, dy)); uv.push(uOf ? uOf(j, i) : j / (m - 1), b.S[i] / vScale); }
      if (i) for (let j = 0; j < m - 1; j++) { const a = (i - 1) * m + j, c = i * m + j; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    const o = new T.Mesh(g, mat); o.castShadow = cast; o.receiveShadow = true; trackGroup.add(o); return o;
  };
  // the deck (planks along it), its edges and fascia boards
  { const a = hw - C.lipW; strip([[-hw, 0.02], [-hw / 2, 0.02], [0, 0.02], [a, 0.02], [a + C.lipW * 0.25, 0.02], [a + C.lipW * 0.5, 0.02], [a + C.lipW * 0.75, 0.02], [hw, 0.02]], deckM, 8); }
  strip([[-hw, 0.02], [-hw, -1.1], [-hw + 0.3, -1.1]], darkM, 8);
  // the inside rail: posts and a top rail, where the deck stands up off the ground
  const railH = i => (b.Y[i] - b.RY[i] > 1.5 ? 1 : 0) * Math.min(1, (b.Y[i] - b.RY[i] - 1.5) / 1.5 + 0.3);
  strip([i => [-hw - 0.05, 0.6 * railH(i)], i => [-hw - 0.05, 1.05 * railH(i)], i => [-hw + 0.25, 1.05 * railH(i)], i => [-hw + 0.25, 0.6 * railH(i)]], trimM, 8);
  // the billboard along the outside: its face looking in at the deck, wooden back, yellow top rail; it shrinks
  // away over the last few metres where the deck runs back onto the road
  const bh = i => C.boardH * smooth01((b.len - b.S[i]) / 18);
  const face = strip([i => [hw + 0.15, 0], i => [hw + 0.15, bh(i)]], boardM, 1, (j, i) => 0, false);
  { const uv = face.geometry.attributes.uv, rep = C.boardH * 10; for (let i = 0; i < n; i++) { uv.setXY(i * 2, b.S[i] / rep, 0); uv.setXY(i * 2 + 1, b.S[i] / rep, 1); } uv.needsUpdate = true; }
  face.material.side = T.FrontSide;
  // (the face's winding has to look inwards: flip it if its normal points out)
  { const nr = face.geometry.attributes.normal; if (nr.getX(0) * b.OX[0] + nr.getZ(0) * b.OZ[0] > 0) { const ix = face.geometry.index.array; for (let q = 0; q < ix.length; q += 3) { const t = ix[q + 1]; ix[q + 1] = ix[q + 2]; ix[q + 2] = t; } face.geometry.index.needsUpdate = true; face.geometry.computeVertexNormals(); } }
  strip([i => [hw + 0.45, -1.1], i => [hw + 0.45, bh(i) + 0.1], i => [hw + 0.1, bh(i) + 0.1]], darkM, 8).material.side = T.DoubleSide;
  strip([i => [hw + 0.05, bh(i) + 0.05], i => [hw + 0.55, bh(i) + 0.05], i => [hw + 0.55, bh(i) + 0.35], i => [hw + 0.05, bh(i) + 0.35]], trimM, 8);
  // trestle under it: posts down to the ground (none on the road), beams across, braces between
  const groundAt = (x, z) => { const rn = roofRoadNear(x, z); return rn.e < 0.5 ? null : Math.min(BEACH.groundH(x, z), rn.y); };
  const posts = [], beams = [];
  for (let s = 3, i = 0; s < b.len - 6; s += 6) {
    while (i < n - 2 && b.S[i + 1] < s) i++;
    const yaw = Math.atan2(b.TX[i], b.TZ[i]), roll = Math.atan(b.B[i]);
    let any = false;
    for (const lo of [-hw + 0.5, hw + 0.3]) {
      const [x, y, z] = pt(i, lo, -1.1), g = groundAt(x, z); if (g === null || y - g < 0.6) continue;
      posts.push([x, (y + g) / 2, z, 0.55, y - g + 0.4, 0.55, yaw, 0]); any = true;
      if (s + 6 < b.len - 6) { // a diagonal brace to the next post along
        let j = i; while (j < n - 2 && b.S[j + 1] < s + 6) j++;
        const [x2, y2, z2] = pt(j, lo, -1.1), g2 = groundAt(x2, z2);
        if (g2 !== null) { const ax = (x + x2) / 2, az = (z + z2) / 2, ay = (g + 0.4 + y2) / 2, L = Math.hypot(x2 - x, z2 - z), dy = y2 - (g + 0.4); posts.push([ax, ay, az, 0.25, 0.3, Math.hypot(L, dy), Math.atan2(x2 - x, z2 - z), -Math.atan2(dy, L)]); }
      }
    }
    if (any || s % 12 < 6) { const [x, y, z] = pt(i, 0, -1.4), sg = Math.sign(Math.cos(yaw) * b.OX[i] - Math.sin(yaw) * b.OZ[i]) || 1; beams.push([x, y, z, hw * 2 + 0.6, 0.6, 0.7, yaw, sg * roll]); }
  }
  const inst = (list, mat) => {
    if (!list.length) return;
    const im = new T.InstancedMesh(boxGeo, mat, list.length), o = new T.Object3D(); o.rotation.order = 'YXZ';
    list.forEach((p, q) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(p[7], p[6], 0); o.scale.set(p[3], p[4], p[5]); o.updateMatrix(); im.setMatrixAt(q, o.matrix); });
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); trackGroup.add(im);
  };
  for (let i = 0; i < n; i += 3) { const rh = railH(i); if (rh < 0.3) continue; const [x, y, z] = pt(i, -hw + 0.1, 0); posts.push([x, y + rh / 2, z, 0.22, rh, 0.22, Math.atan2(b.TX[i], b.TZ[i]), 0]); } // the rail's posts
  inst(posts, postM);
  // beams across: turned to the deck, then rolled with its bank (about the tangent, the box's z)
  if (beams.length) {
    const im = new T.InstancedMesh(boxGeo, darkM, beams.length), o = new T.Object3D(); o.rotation.order = 'YZX';
    beams.forEach((p, q) => { o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[6], p[7]); o.scale.set(p[3], p[4], p[5]); o.updateMatrix(); im.setMatrixAt(q, o.matrix); });
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); trackGroup.add(im);
  }
  // the turbo strip down the middle of the deck (the game's own pulsing chevrons)
  {
    const pos = [], bs = [], len = [], idx = [], half = 2.6, s0 = 4, s1 = b.sF - 4; let v = 0;
    for (let i = 0; i < n; i++) {
      if (b.S[i] < s0 || b.S[i] > s1) continue;
      for (const sd of [-1, 1]) { pos.push(...pt(i, sd * half, 0.12)); bs.push(-sd * half, b.S[i] - s0, half); len.push(s1 - s0); }
      if (v) idx.push(v - 2, v - 1, v, v - 1, v + 1, v); v += 2;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('bs', new T.Float32BufferAttribute(bs, 3)); g.setAttribute('bsLen', new T.Float32BufferAttribute(len, 1));
    g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new T.Mesh(g, boostStripMat()); m.renderOrder = 3; m.frustumCulled = false; m.userData.dynamic = true;
    m.onBeforeRender = () => { BOOST_STRIP.t.value = performance.now() / 1000; };
    trackGroup.add(m);
  }
}
const bmBaseKit = KITS.beach;
KITS.beach = function (def) { bmBaseKit(def); try { bermBuild(); } catch (e) { console.warn('berm', e); BBERM.n = 0; } };
{ const bmBaseBuildTrack = buildTrack; buildTrack = function () { BBERM.n = 0; return bmBaseBuildTrack.apply(this, arguments); }; }

// ----- hooks -----
const bmBaseGround = tsunamiGround;
tsunamiGround = function (x, z, k) {
  const g = bmBaseGround(x, z, k);
  if (!BBERM.n) return g;
  const at = bermAt(x, z); if (!at || Math.abs(at.lo) > TUNING.berm.half || !bermUpAt(x, z)) return g;
  return Math.max(g === null ? roofRoadNear(x, z).y : g, at.y); // (never below the road)
};
// which level each car is on, worked out before its ground is read
const bmBaseVertical = carVerticalTick;
carVerticalTick = function (car, dt) {
  if (BBERM.n) {
    const at = bermAt(car.pos.x, car.pos.z), jumped = car.bmPx !== undefined && Math.hypot(car.pos.x - car.bmPx, car.pos.z - car.bmPz) > 6;
    if (at && Math.abs(at.lo) <= TUNING.berm.half && !jumped) {
      const h = (car.gyTick == null ? roofRoadNear(car.pos.x, car.pos.z).y : car.gyTick) + (car.y || 0);
      car.bmUp = h > at.y - (car.bmUp ? 2.5 : 1.2);
    } else car.bmUp = false;
    car.bmPx = car.pos.x; car.bmPz = car.pos.z;
  }
  const wasAir = car.air;
  bmBaseVertical(car, dt);
  if (car.bmUp && car.air && !wasAir && car.vy > TUNING.roofs.maxLift) car.vy = TUNING.roofs.maxLift; // the deck never throws you
};
// on the deck, or in the gap between it and the road: fine. The billboard is a soft wall.
const bmBaseEdgeCheck = edgeCheck;
edgeCheck = function (car, dt) {
  if (BBERM.n) {
    const at = bermAt(car.pos.x, car.pos.z), C = TUNING.berm;
    if (at && at.lo < C.half + 1.5) {
      // (and a low rail along the inside wherever the deck stands up off the ground)
      if (car.bmUp && at.lo < -(C.half - 0.8) && at.y - roofRoadNear(car.pos.x, car.pos.z).y > 1.5) {
        const push = -(C.half - 0.8) - at.lo; car.pos.x += at.ox * push; car.pos.z += at.oz * push;
        const vn = -(car.vel.x * at.ox + car.vel.y * at.oz);
        if (vn > 0) { car.vel.x += at.ox * vn * 1.3; car.vel.y += at.oz * vn * 1.3; if (vn > 6) { noise(0.1, 0.12, 400); rumble(car, 0.35, 0.3, 90); } }
      }
      if (car.bmUp && at.lo > C.half - 0.8) bermWall(car, at, dt);
      return;
    }
  }
  bmBaseEdgeCheck(car, dt);
};
// up the curl against the billboard: slide along it and roll back in, never stuck there
function bermWall(car, at, dt) {
  const push = at.lo - (TUNING.berm.half - 0.8); car.pos.x -= at.ox * push; car.pos.z -= at.oz * push;
  const vn = car.vel.x * at.ox + car.vel.y * at.oz;
  if (vn > -3) { car.vel.x -= at.ox * (vn + 3); car.vel.y -= at.oz * (vn + 3); if (vn > 8) { noise(0.1, 0.1, 400); rumble(car, 0.25, 0.25, 90); } }
  const tx = BBERM.TX[at.i], tz = BBERM.TZ[at.i];
  if (Math.sin(car.h) * tx + Math.cos(car.h) * tz > -0.3) { let d = Math.atan2(tx, tz) - car.h; d = Math.atan2(Math.sin(d), Math.cos(d)); car.h += d * Math.min(1, dt * 6); }
}
// the turbo, and the bank holding you to the curve
const bmBaseDriveCar = driveCar;
driveCar = function (car, inp, dt) {
  const C = TUNING.berm, F = TUNING.feel;
  let at = null, fw = 0;
  if (BBERM.n && car.alive && car.bmUp && !car.air) { at = bermAt(car.pos.x, car.pos.z); if (at && Math.abs(at.lo) > C.half) at = null; }
  if (at) {
    const tx = BBERM.TX[at.i], tz = BBERM.TZ[at.i]; fw = Math.sin(car.h) * tx + Math.cos(car.h) * tz;
    if (fw > 0.3) {
      car.rfBoost = 0; // (the roof's own boost hands over to this one)
      const want = F.topSpeed * C.boost, vf = car.vel.x * tx + car.vel.y * tz;
      if (vf < want) { const add = Math.min(want - vf, 70 * dt); car.vel.x += tx * add; car.vel.y += tz * add; }
      if (!(car.bmBoost > 0.2)) { sfx('boost.pad', car, 0.7); burst(car.pos.x, (car.gy || 0) + 0.5, car.pos.z, 0xffb030, 10, 6, 3, 0.5); if (car.human) rumble(car, 0.3, 0.5, 120); }
      car.bmBoost = C.boostTime;
    }
  }
  let res; const px = car.pos.x, pz = car.pos.z, atW = at || (BBERM.n && car.alive && car.bmUp ? bermAt(px, pz) : null);
  if (car.bmBoost > 0) {
    car.bmBoost -= dt; const t0 = F.topSpeed; F.topSpeed *= 1 + (C.boost - 1) * Math.min(1, car.bmBoost / 0.5);
    try { res = bmBaseDriveCar(car, inp, dt); } finally { F.topSpeed = t0; }
  } else res = bmBaseDriveCar(car, inp, dt);
  // (a slow frame moves a car several metres: it never gets through the billboard between two checks)
  if (atW && Math.abs(atW.lo) <= C.half && car.alive) { const a2 = bermAt(car.pos.x, car.pos.z); if ((!a2 && atW.s < BBERM.len - 3) || (a2 && a2.lo > C.half - 0.8)) { if (!a2 || a2.lo > C.half + 0.5) { car.pos.x = px; car.pos.z = pz; } const a3 = bermAt(car.pos.x, car.pos.z) || atW; if (a3.lo > C.half - 0.8) bermWall(car, a3, dt); } }
  // (Quentin 12-22 10:55: "players getting stuck into the wall constantly... we might need to force the players
  // central") on the deck every car is drawn to the middle and lined up with the curve, and kept moving round it
  const atC = at || (atW && Math.abs(atW.lo) <= C.half + 0.5 ? bermAt(car.pos.x, car.pos.z) : null); // (in the air off the curl too)
  if (atC && Math.abs(atC.lo) <= C.half + 0.5 && car.alive) {
    const at = atC, tx = BBERM.TX[at.i], tz = BBERM.TZ[at.i], keep = Math.exp(-dt * C.hold), cap = F.topSpeed * C.boost * 1.15;
    let vf = car.vel.x * tx + car.vel.y * tz, vl = car.vel.x * at.ox + car.vel.y * at.oz;
    const want = Math.max(-C.centreMax, Math.min(C.centreMax, -at.lo * C.centre)); // sideways speed that brings you to the middle
    vl = want + (vl - want) * keep;
    if (fw > -0.6) {
      if (vf > cap) vf = cap + (vf - cap) * Math.exp(-dt * 3); // (a boost on top of the turbo: eased back, the curve isn't for rockets)
      if (vf < C.keepGoing) vf = Math.min(C.keepGoing, vf + 40 * dt); // never stalled on the deck
      // turned towards a point on the middle line a little way ahead (the tyres would scrub off a sideways push alone)
      let j = at.i; while (j < BBERM.n - 1 && BBERM.S[j] < at.s + 14) j++;
      let d = Math.atan2(BBERM.X[j] - car.pos.x, BBERM.Z[j] - car.pos.z) - car.h; d = Math.atan2(Math.sin(d), Math.cos(d)); car.h += d * Math.min(1, dt * C.steer);
    }
    car.vel.x = tx * vf + at.ox * vl; car.vel.y = tz * vf + at.oz * vl;
    const slide = at.lo * Math.min(1, dt * C.centre * 0.4); car.pos.x -= at.ox * slide; car.pos.z -= at.oz * slide; // and slid in a little
  }
  return res;
};
// on the deck your place on the lap is the road sample beside you (never going backwards)
const bmBaseNearestIdx = nearestIdx;
nearestIdx = function (car, full) {
  if (car && car.bmUp && BBERM.n) {
    const at = bermAt(car.pos.x, car.pos.z);
    if (at && Math.abs(at.lo) <= TUNING.berm.half) { const k = BBERM.K[at.i]; let d = k - car.idx; if (d > N / 2) d -= N; if (d < -N / 2) d += N; return d >= 0 ? k : car.idx; }
  }
  return bmBaseNearestIdx(car, full);
};
// computer cars: off the end of the roof they follow the deck round
const bmBaseAiTarget = modeAiTarget;
modeAiTarget = function (car) {
  if (BBERM.n && !car.bsFly) {
    const C = TUNING.berm, r = BBERM.r; let s = null;
    if (car.bmUp) { const at = bermAt(car.pos.x, car.pos.z); if (at && Math.abs(at.lo) <= C.half + 0.5) s = at.s; }
    else if (roofOpen(r)) {
      const [rs, l] = roofLocal(r, car.pos.x, car.pos.z), m1 = r.mans[r.mans.length - 1];
      if (rs > m1.b - 25 && rs <= m1.b + 1 && Math.abs(l) < C.half && (car.gy || 0) > roofLine(r, Math.min(rs, m1.b)) - 1) s = rs - m1.b;
    }
    if (s !== null && s >= -26) {
      const want = s + 18; if (want < BBERM.len - 2) {
        let i = 0; while (i < BBERM.n - 1 && BBERM.S[i] < want) i++;
        car.roofLine = true;
        return want <= 0 ? { x: r.A.x + r.ux * (r.mans[r.mans.length - 1].b + want), y: 0, z: r.A.z + r.uz * (r.mans[r.mans.length - 1].b + want) } : { x: BBERM.X[i], y: 0, z: BBERM.Z[i] };
      }
    }
  }
  return bmBaseAiTarget(car);
};


// ----- the high shot through the U-turn -----
// Any car on the stretch from just before the last mansion to the end of the berm (on the road, the roofs or
// the deck) brings the camera up over the corner, aimed between the corner's middle and the pack, from behind
// the way they come in; once they're all through it swings back down to the chase.
const bermCam = { w: 0, aim: new T.Vector3(), look: new T.Vector3(), want: new T.Vector3(), dir: new T.Vector3(), mid: null };
function bermCamTick(dt) {
  const C = TUNING.berm, b = BBERM, H = bermCam;
  let on = false, sx = 0, sz = 0, n = 0, lead = null, leadD = -1e9;
  if (b.n && C.cam > 0 && state === 'race') {
    if (!H.mid) { let x = 0, z = 0; for (let i = 0; i < b.n; i++) { x += b.X[i]; z += b.Z[i]; } H.mid = { x: x / b.n, z: z / b.n, y: b.Y[b.n >> 1] }; }
    const k0 = b.K[0] - 22, k1 = b.K[b.n - 1];
    for (const c of activeCars()) {
      if (!c.alive || c.falling) continue;
      let d = c.idx - k0; if (d > N / 2) d -= N; if (d < -N / 2) d += N;
      if (!lead || c.prog > lead.prog) { lead = c; leadD = d - (k1 - k0); }
      if (d < -10 || d > k1 - k0 + 8) continue;
      if (d >= 0 && d < k1 - k0 - 4) on = true;
      sx += c.pos.x; sz += c.pos.z; n++;
    }
    // the leader is away down the next road: go with it (it used to drive out of the picture while the shot waited for the last car)
    if (lead && leadD > C.camLeave / SPACING && leadD < N / 4) on = false;
  } else H.mid = b.n ? H.mid : null;
  H.w = Math.max(0, Math.min(1, H.w + (on ? C.camIn : -C.camOut) * dt));
  if (H.w <= 0 || !H.mid) return;
  let tx = n ? (H.mid.x + sx / n) / 2 : H.mid.x, tz = n ? (H.mid.z + sz / n) / 2 : H.mid.z;
  // from 40 m before the end of the corner the aim slides from the pack to the leader
  const fl = lead ? smooth01(Math.max(0, Math.min(1, (leadD * SPACING + 40) / 40))) * 0.75 : 0; tx += lead ? (lead.pos.x - tx) * fl : 0; tz += lead ? (lead.pos.z - tz) * fl : 0;
  if (H.w <= dt * C.camIn + 1e-6) H.aim.set(tx, H.mid.y, tz);
  H.aim.x += (tx - H.aim.x) * Math.min(1, dt * 1.5); H.aim.z += (tz - H.aim.z) * Math.min(1, dt * 1.5); H.aim.y = H.mid.y;
  const e = H.w * H.w * (3 - 2 * H.w), r = b.r;
  H.want.set(H.aim.x - r.ux * C.camBack, H.aim.y + C.camUp, H.aim.z - r.uz * C.camBack);
  camera.getWorldDirection(H.dir);
  H.look.copy(camera.position).addScaledVector(H.dir, Math.max(10, camera.position.distanceTo(camTarget))).lerp(H.aim, e);
  camera.position.lerp(H.want, e); camera.lookAt(H.look);
  const fov = camera.fov + (C.camFov - camera.fov) * e;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  if (e > 0.5 && !netClient) for (const c of cars) if (c.alive) c.off = Math.min(c.off || 0, 0); // everyone's in this shot
}
{ const bmBaseUpdateCamera = updateCamera; updateCamera = function (dt) { bmBaseUpdateCamera(dt); bermCamTick(dt); }; }
{ const bmBaseBuild2 = buildTrack; buildTrack = function () { bermCam.w = 0; bermCam.mid = null; return bmBaseBuild2.apply(this, arguments); }; }

// (Quentin 12-22 11:45: "the players are dying much quicker, within maybe 10-20 meters from the leader") the
// 'dropped too far back' rule counts road behind the leader, and the roof routes and the berm cut across bends,
// so a leader on a shortcut counts as far ahead of cars really only a short way behind. On the beach: a car
// really close to the leader (TUNING.ko.near m) can't be knocked out at all, and the road count never runs more
// than the real distance plus a bit (the knock-out check runs straight after the camera each frame)
TUNING.ko.near = TUNING.ko.near == null ? 35 : TUNING.ko.near; TUNING_RANGES.ko.near = [0, 80, 1, 'Tsunami Beach: never out this close to the leader (m)'];
function bermKoFair() {
  if (state !== 'race' || !curTrack || curTrack.theme !== 'beach') return;
  const racing = activeCars().filter(c => c.alive && !c.falling); if (racing.length < 2) return;
  const lead = racing.reduce((a, b) => (b.prog > a.prog ? b : a)), KO = TUNING.ko;
  for (const c of racing) {
    if (c === lead) continue;
    const dist = Math.hypot(lead.pos.x - c.pos.x, lead.pos.z - c.pos.z), road = (lead.prog - c.prog) * SPACING;
    if (dist < KO.near) c.off = Math.min(c.off || 0, -0.05); // right behind the leader: always in the race
    else if (road > dist + 15 && dist < KO.maxGap) c.gapT = 0; // the road count is unfair (a shortcut): go by the real distance
  }
}
{ const bmBaseUpdateCamera2 = updateCamera; updateCamera = function (dt) { bmBaseUpdateCamera2(dt); if (!netClient) bermKoFair(); }; }

window.__berm = { BBERM, at: bermAt, up: bermUpAt, cam: bermCam };
