// ---------- Starport Loop look pass (Quentin 12-18: "render" it, "so much more parts and pieces") ----------
// Dresses the halo after its kit (03-x-kit-starport.js) has built it. Nothing here is solid or changes the
// road: the new pieces float in space beside and below the decks, so the view ahead stays clear.
//   Space: a painted nebula dome, a bright far sun with a glow, and the deck reflects it (a space sky for
//   the metal to mirror). Lighting: a cooler, harder key light and dim blue fill, so the glows pop.
//   Along both runs: station modules out in space either side (habitats with lit windows, landing pads with
//   parked ships, radar dishes, fuel tanks, cargo stacks, cranes, antenna masts with blinking tips, solar
//   arrays), trusses under the deck, glowing studs along the lanes, lamp posts on the deck edges.
//   Heroes: the Starport control spire beside the start, giant hologram signs, and streams of ship traffic
//   flying in lanes past the halo.
//   Then the kit's hundreds of small static lamps, plates and thrusters are merged into a few meshes
//   (lookMergeStatic): on this track everything is drawn every frame (the world is bent round the halo), so
//   that is what keeps the TV box smooth with all the new detail.
const LOOK_SP = { lanes: [], blink: null, holo: [], built: false };
const lookSpBaseKit = KITS.starport;
KITS.starport = function (def) {
  lookSpBaseKit(def);
  try { lookSpDress(def); } catch (e) { console.warn('starport look pass:', e); }
  const baseTick = themeTick;
  themeTick = (dt, t) => { if (baseTick) baseTick(dt, t); lookSpTick(dt, t); };
};
function lookSpTick(dt, t) {
  if (!curTrack || curTrack.id !== 'starport' || !LOOK_SP.built) return;
  const L = LOOK_SP;
  // ship traffic: each lane slides past the camera and wraps round
  for (const ln of L.lanes) { ln.off += ln.v * dt; if (ln.off > ln.span / 2) ln.off -= ln.span; if (ln.off < -ln.span / 2) ln.off += ln.span; ln.g.position.set(camTarget.x + ln.off, camera.position.y + ln.y, ln.z); }
  if (L.blink) L.blink.material.opacity = 0.35 + 0.65 * (Math.sin(t * 4) > 0 ? 1 : 0.15);
  for (const h of L.holo) { h.m.material.opacity = h.o * (0.85 + 0.15 * Math.sin(t * 9 + h.ph)) * (Math.random() < 0.01 ? 0.4 : 1); if (h.spin) h.m.rotation.y += dt * h.spin; }
  if (L.nebula) L.nebula.position.copy(camera.position);
}

function lookSpDress(def) {
  const S = STARPORT, L = LOOK_SP, rnd = lookRand('starport-look');
  L.lanes = []; L.holo = []; L.built = false;
  const root = new T.Group(); root.name = 'starportLook'; trackGroup.add(root);
  const edgeW = k => ROAD_W + SH[k];
  // ---------- lighting and a space sky to reflect ----------
  curTrack.light = { sun: 0xfff1e0, hemi: 0x7f96ff, ground: 0x1a1030, fancy: { sunI: 2.9, hemiI: 0.55, exposure: 1.0 }, simple: { sunI: 1.5, hemiI: 1.3 } };
  // the nebula: soft clouds of colour painted on a canvas, on a dome round the camera (behind everything)
  const neb = lookTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#03040c'; g.fillRect(0, 0, w, h);
    const blob = (x, y, r, c, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
    for (let i = 0; i < 70; i++) { const x = rnd() * w, y = h * (0.25 + rnd() * 0.5) + Math.sin(x / w * 6.28) * 60; blob(x, y, 50 + rnd() * 160, ['120,60,200', '40,120,220', '220,60,140', '30,190,200', '90,40,160'][i % 5], 0.12 + rnd() * 0.2); }
    for (let i = 0; i < 18; i++) blob(rnd() * w, rnd() * h, 20 + rnd() * 60, '255,200,240', 0.05 + rnd() * 0.06);
    for (let i = 0; i < 1600; i++) { const b = rnd(); g.fillStyle = `rgba(${200 + b * 55},${210 + b * 45},255,${0.3 + rnd() * 0.7})`; const s = rnd() < 0.97 ? 1 : 2; g.fillRect(rnd() * w, rnd() * h, s, s); }
    // (wrap the seam: fade the last strip into the first)
    const img = g.getImageData(0, 0, 24, h); g.globalAlpha = 0.5; g.putImageData(img, w - 24, 0); g.globalAlpha = 1;
  });
  const nebula = new T.Mesh(new T.SphereGeometry(4700, 48, 24), new T.MeshBasicMaterial({ map: neb, side: T.BackSide, fog: false, depthWrite: false, transparent: true, opacity: 0.18, blending: T.AdditiveBlending })); // (12-19: Quentin wants space darker)
  nebula.renderOrder = -20; nebula.frustumCulled = false; nebula.userData.dynamic = true;
  if (S.sky) S.sky.add(nebula); // (turns with the stars; never bent)
  // a bright far sun with a glow
  if (S.sky) {
    const sunM = new T.Sprite(new T.SpriteMaterial({ map: lookDotTex(), color: 0xfff0d0, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    sunM.scale.setScalar(900); sunM.position.copy(SUN_OFF).normalize().multiplyScalar(4300); S.sky.add(sunM);
    const core = new T.Sprite(new T.SpriteMaterial({ map: lookDotTex(), color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); core.scale.setScalar(220); core.position.copy(sunM.position); S.sky.add(core);
  }
  // the reflections: a little scene of the same space colours, made into an environment map once
  if (!LOOK_SP.env) {
    const es = new T.Scene(), sg = new T.SphereGeometry(100, 32, 16), cc = [], p = sg.attributes.position;
    const top = new T.Color(0x2a3a8a), mid = new T.Color(0x6a3aa0), low = new T.Color(0x0a0c20), c = new T.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 100; c.copy(y > 0 ? mid.clone().lerp(top, y) : mid.clone().lerp(low, -y * 2)); cc.push(c.r * 0.6, c.g * 0.6, c.b * 0.6); }
    sg.setAttribute('color', new T.Float32BufferAttribute(cc, 3));
    es.add(new T.Mesh(sg, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    for (const [x, y, z, col, r] of [[60, 40, -40, 0xffffff, 9], [-50, 20, 60, 0x3ee6ff, 14], [20, -30, 70, 0xff4fa0, 12]]) { const s = new T.Mesh(new T.SphereGeometry(r, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(3) })); s.position.set(x, y, z); es.add(s); }
    LOOK_SP.env = new T.PMREMGenerator(renderer).fromScene(es, 0.02).texture;
  }
  curTrack.env = LOOK_SP.env;
  // the deck plating: a touch more metal so it picks up the space reflections
  // and panels: seams across every 8 m, a seam down each side, rivets and faint scuffs (the strips get uvs here)
  const deckTex = lookTex(128, 256, (g, w, h) => {
    g.fillStyle = '#e8ecf6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '60,70,100'},${rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 1 + rnd() * 2); }
    g.fillStyle = 'rgba(30,36,60,.55)'; g.fillRect(0, 0, w, 3); g.fillRect(0, h / 2, w, 2);
    g.fillStyle = 'rgba(30,36,60,.35)'; g.fillRect(w / 2 - 1, 0, 2, h);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 4, w, 1);
    for (const y of [10, h / 2 + 8]) for (let x = 6; x < w; x += 20) { g.fillStyle = 'rgba(30,36,60,.5)'; g.fillRect(x, y, 3, 3); }
  }, true);
  trackGroup.traverse(o => {
    const m = o.material; if (!(o.isMesh && m && m.isMeshStandardMaterial && m.vertexColors && m.emissive && m.emissive.getHex() === 0x1a2440)) return;
    m.metalness = 0.5; m.roughness = 0.42; m.envMapIntensity = 0.8; m.map = deckTex; m.needsUpdate = true;
    const g = o.geometry, n = g.attributes.position.count; if (g.attributes.uv) return;
    const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = i % 2; uv[i * 2 + 1] = Math.floor(i / 2) * SPACING / 8; }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  });
  // the halo's rim walls: dark plating dotted with thousands of lit windows
  const winTex = lookTex(64, 64, (g, w, h) => { g.fillStyle = '#4a5372'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a4260'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
    for (let i = 0; i < 6; i++) { const on = rnd() < 0.7; g.fillStyle = on ? (rnd() < 0.7 ? '#cfefff' : '#ffd9a0') : '#262c40'; g.fillRect(6 + (i % 3) * 19, 10 + Math.floor(i / 3) * 26, 9, 12); } }, true);
  winTex.repeat.set(220, 220);
  if (S.ring) S.ring.g.traverse(o => { const m = o.material; if (o.isMesh && m && m.isMeshLambertMaterial && m.color.getHex() === 0xb4bccf && o.geometry.type === 'RingGeometry') { if (!m.userData.lookWin) { m.userData.lookWin = true; m.map = winTex; m.color.setHex(0xffffff); m.emissive.setHex(0x222a40); m.emissiveMap = winTex; m.emissiveIntensity = 1; m.needsUpdate = true; } } });

  // ---------- materials and shapes ----------
  const mat = lookMat({ roughness: 0.5, metalness: 0.45, glowOn: 1 }), matlo = lookMat({ roughness: 0.7, metalness: 0.2, glowOn: 1 });
  const B = new T.BoxGeometry(1, 1, 1), C8 = new T.CylinderGeometry(1, 1, 1, 8), C16 = new T.CylinderGeometry(1, 1, 1, 16), SPH = new T.SphereGeometry(1, 10, 7), CN4 = new T.ConeGeometry(1, 1, 4), TOR = new T.TorusGeometry(1, 0.08, 6, 24);
  const c = { hull: 0xb8c0d6, hull2: 0x8a93ad, dark: 0x2a3044, dark2: 0x3b4152, white: 0xe8ecf6, cyan: 0x3ee6ff, pink: 0xff4fa0, gold: 0xffd23f, orange: 0xff8a3a, win: 0xbfe8ff, green: 0x7dff9a, panel: 0x1b2a6a, teal: 0x2aa3a0, red: 0xff3b3b };
  const G = {};
  // habitat: a long cylinder hull with end caps, rows of lit windows, a docking ring and an antenna (along +z)
  { const p = [[C16, c.hull, [0, 0, 0], [6, 24, 6], [Math.PI / 2, 0, 0]], [SPH, c.hull2, [0, 0, 12], [6, 6, 3]], [SPH, c.hull2, [0, 0, -12], [6, 6, 3]], [C16, c.dark2, [0, 0, 0], [6.3, 2, 6.3], [Math.PI / 2, 0, 0]], [C16, c.dark2, [0, 0, 7], [6.3, 1, 6.3], [Math.PI / 2, 0, 0]], [C16, c.dark2, [0, 0, -7], [6.3, 1, 6.3], [Math.PI / 2, 0, 0]]];
    for (let i = 0; i < 8; i++) for (const a of [0.5, 1.3, 2.1, -0.5, -1.3, -2.1]) p.push([B, c.win, [Math.sin(a) * 6.02, Math.cos(a) * 6.02, -10 + i * 2.8], [0.9, 0.5, 1.2], [0, 0, -a], i % 3 ? 1 : 0.4]);
    p.push([C8, c.hull2, [0, 8, 4], [0.25, 6, 0.25]], [SPH, c.red, [0, 11.2, 4], [0.45, 0.45, 0.45], [0, 0, 0], 1], [B, c.panel, [12, 0, 0], [14, 0.2, 6]], [B, c.panel, [-12, 0, 0], [14, 0.2, 6]], [C8, c.dark2, [0, 0, 0], [0.35, 28, 0.35], [0, 0, Math.PI / 2]]);
    G.hab = lookGeo(p); }
  // landing pad: an octagonal deck, glowing ring and H, light posts, a parked shuttle and a little tower
  { const p = [[C8, c.dark2, [0, -1, 0], [16, 2, 16]], [C8, c.hull2, [0, 0.05, 0], [15, 0.1, 15]], [TOR, c.gold, [0, 0.15, 0], [10, 10, 10], [Math.PI / 2, 0, 0], 1], [B, c.gold, [0, 0.15, 0], [1, 0.1, 8], [0, 0, 0], 1], [B, c.gold, [0, 0.15, 0], [5, 0.1, 1], [0, 0, 0], 1],
      [CN4, c.dark, [0, -9, 0], [10, 14, 10], [Math.PI, Math.PI / 8, 0]], [C8, c.cyan, [0, -16.5, 0], [2.4, 1, 2.4], [0, 0, 0], 1]];
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; p.push([C8, c.hull, [Math.sin(a) * 15, 1.5, Math.cos(a) * 15], [0.2, 3, 0.2]], [SPH, i % 2 ? c.cyan : c.pink, [Math.sin(a) * 15, 3.2, Math.cos(a) * 15], [0.45, 0.45, 0.45], [0, 0, 0], 1]); }
    // the shuttle: a wedge body, cockpit, fins, glowing engines
    p.push([CN4, c.white, [5, 2.3, 0], [2.6, 9, 1.4], [Math.PI / 2, Math.PI / 4, 0]], [B, c.pink, [5, 1.8, -2], [9, 0.3, 3]], [SPH, c.cyan, [5, 2.9, 2.2], [0.9, 0.6, 1.4], [0, 0, 0], 0.6], [B, c.white, [5, 3.8, -3.6], [0.3, 2.6, 2]], [C8, c.cyan, [3.6, 2, -4.6], [0.7, 0.6, 0.7], [Math.PI / 2, 0, 0], 1], [C8, c.cyan, [6.4, 2, -4.6], [0.7, 0.6, 0.7], [Math.PI / 2, 0, 0], 1]);
    p.push([B, c.hull, [-10, 4, -6], [3, 8, 3]], [B, c.win, [-10, 7, -6], [3.2, 1.2, 3.2], [0, 0, 0], 1], [B, c.dark2, [-10, 8.3, -6], [4, 0.6, 4]]);
    G.pad = lookGeo(p); }
  // radar dish on a lattice mast
  { const p = [[B, c.dark2, [0, 0, 0], [6, 3, 6]], [C8, c.hull2, [0, 6, 0], [0.8, 10, 0.8]], [new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, 1.1), c.white, [0, 12, 0], [7, 3, 7], [-0.9, 0, 0]], [C8, c.hull2, [0, 13.5, 2.2], [0.15, 6, 0.15], [-0.9, 0, 0]], [SPH, c.red, [0, 15.4, 4.4], [0.5, 0.5, 0.5], [0, 0, 0], 1]];
    for (let i = 0; i < 4; i++) p.push([B, c.dark2, [0, 3 + i * 2.2, 0], [2.4, 0.15, 0.15], [0, i * 0.8, 0.6]]);
    G.dish = lookGeo(p); }
  // fuel tanks: three spheres in a frame, striped
  { const p = []; for (let i = 0; i < 3; i++) { const x = (i - 1) * 7.5; p.push([SPH, c.white, [x, 6, 0], [3.4, 3.4, 3.4]], [C16, c.orange, [x, 6, 0], [3.45, 0.8, 3.45]], [C8, c.dark2, [x, 1.5, 0], [0.4, 3, 0.4]]); }
    p.push([B, c.dark2, [0, 0, 0], [24, 1, 6]], [C8, c.hull2, [0, 9.6, 0], [0.35, 22, 0.35], [0, 0, Math.PI / 2]], [B, c.gold, [0, 0.55, 3.05], [24, 0.3, 0.1], [0, 0, 0], 1]);
    G.tanks = lookGeo(p); }
  // cargo: stacked containers in station colours on a pallet deck with a crane arm
  { const p = [[B, c.dark2, [0, -0.6, 0], [22, 1.2, 12]]], cols = [c.orange, c.teal, c.white, c.pink, 0x5a6aa0, c.gold];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) for (let l = 0; l < 3 - (i % 2); l++) p.push([B, cols[(i * 3 + j * 2 + l) % cols.length], [-7.5 + i * 5, 1.25 + l * 2.6, -2.8 + j * 5.6], [4.6, 2.5, 5.2]]);
    p.push([B, c.gold, [10, 7, 0], [1, 14, 1]], [B, c.gold, [4, 14, 0], [13, 0.9, 0.9]], [C8, c.dark, [0, 11, 0], [0.06, 6, 0.06]], [B, c.orange, [0, 7.6, 0], [4.6, 2.5, 5.2]], [SPH, c.red, [10, 14.6, 0], [0.4, 0.4, 0.4], [0, 0, 0], 1]);
    G.cargo = lookGeo(p); }
  // antenna mast: a tall lattice with cross bars and a blinking tip (the tips are separate glow points)
  { const p = [[B, c.dark2, [0, 0, 0], [4, 2, 4]]]; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.push([C8, c.hull2, [a * 0.8, 15, b * 0.8], [0.12, 30, 0.12]]);
    for (let i = 0; i < 10; i++) p.push([B, c.hull2, [0, 2 + i * 2.8, 0], [1.8, 0.1, 0.1], [0, i * 0.5, 0]]);
    p.push([C8, c.hull, [0, 33, 0], [0.08, 6, 0.08]], [B, c.white, [0, 24, 0], [5, 0.2, 0.2]], [B, c.white, [0, 20, 0], [3.4, 0.2, 0.2], [0, 1.57, 0]]);
    G.mast = lookGeo(p); }
  // solar array: a long spine with blue panels
  { const p = [[B, c.hull2, [0, 0, 0], [0.5, 0.5, 60]]]; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { p.push([B, c.panel, [s * 5.5, 0, -25 + i * 10], [10, 0.15, 8.6]], [B, 0x3a5ab0, [s * 5.5, 0.08, -25 + i * 10], [9.6, 0.02, 0.1]], [B, 0x3a5ab0, [s * 5.5, 0.08, -25 + i * 10], [0.1, 0.02, 8.4]]); }
    p.push([C16, c.hull, [0, 0, 32], [2, 6, 2], [Math.PI / 2, 0, 0]]); G.solar = lookGeo(p); }
  // the truss under the deck: a cross beam, two diagonals, a lamp (one per 12 m)
  G.truss = lookGeo([[B, c.dark2, [0, -3.2, 0], [26, 0.6, 0.6]], [B, c.dark2, [6, -5.2, 0], [0.5, 4.8, 0.5], [0, 0, 0.7]], [B, c.dark2, [-6, -5.2, 0], [0.5, 4.8, 0.5], [0, 0, -0.7]], [B, c.dark2, [0, -7.4, 0], [6, 0.5, 0.5]], [SPH, c.cyan, [0, -7.9, 0], [0.4, 0.4, 0.4], [0, 0, 0], 1]]);
  // a lamp post on the deck edge: slim pole leaning out over space, a glowing head
  G.post = lookGeo([[B, c.dark2, [0, 0.2, 0], [0.8, 0.4, 0.8]], [C8, c.hull2, [0, 2.6, 0], [0.12, 5, 0.12]], [B, c.hull2, [0.6, 5.0, 0], [1.4, 0.15, 0.25]], [B, c.cyan, [1.2, 4.85, 0], [0.9, 0.15, 0.5], [0, 0, 0], 1]]);
  G.stud = lookGeo([[B, c.cyan, [0, 0, 0], [0.25, 0.08, 0.9], [0, 0, 0], 1]]);
  G.studP = lookGeo([[B, c.pink, [0, 0, 0], [0.25, 0.08, 0.9], [0, 0, 0], 1]]);

  // ---------- where the decks are ----------
  const inJump = k => S.jumps && S.jumps.some(J => { let d = k - J.k0; if (d < 0) d += N; return d <= J.len + 4; });
  const inTube = k => { const t = S.tube; if (!t) return false; let d = k - t.k0; if (d < 0) d += N; return d <= t.len + 2; };
  const lists = {}, add = (kind, x, y, z, ry, s) => (lists[kind] || (lists[kind] = [])).push(s && s.length ? [x, y, z, ry, ...s] : [x, y, z, ry, s || 1]);
  const at = (k, lat, y) => [P[k].x + NRM[k].x * lat, P[k].y + y, P[k].z + NRM[k].z * lat];
  const yaw = k => Math.atan2(TAN[k].x, TAN[k].z);
  const tips = [];
  // station modules out in space either side of the runs, every ~45 m, kept below the deck near it and only
  // rising tall well out to the side (the road ahead always stays in view)
  const kinds = ['hab', 'pad', 'dish', 'tanks', 'cargo', 'mast', 'solar'];
  const step = Math.round(42 / SPACING);
  for (let k = 0; k < N; k += step) {
    if (inJump(k)) continue;
    for (const sd of [-1, 1]) {
      if (rnd() < 0.15) continue;
      const kind = kinds[Math.floor(rnd() * kinds.length)], kk = (k + Math.floor(rnd() * step)) % N;
      let lat = sd * (edgeW(kk) + 26 + rnd() * 60), y = -14 - rnd() * 26;
      if (kind === 'mast') { lat = sd * (edgeW(kk) + 50 + rnd() * 50); y = -30 - rnd() * 10; }
      if (kind === 'solar') { y = -6 - rnd() * 14; lat = sd * (edgeW(kk) + 30 + rnd() * 40); }
      const [x, yy, z] = at(kk, lat, y), ry = yaw(kk) + (kind === 'hab' || kind === 'solar' ? 0 : rnd() * 6.28);
      add(kind, x, yy, z, ry, kind === 'pad' ? 1 : 0.9 + rnd() * 0.5);
      if (kind === 'mast') tips.push(x, yy + 36, z);
      if (kind === 'hab' && rnd() < 0.6) { const [x2, y2, z2] = at(kk, lat + sd * 22, y - 6); add('solar', x2, y2, z2, ry, 0.7); }
    }
  }
  // trusses under the decks, lamp posts on the edges, studs along the lanes
  for (let k = 0; k < N; k++) {
    if (inJump(k) || inTube(k)) continue;
    const g = S.gaps.concat(S.wings).some(g => { let d = k - g.k0; if (d < 0) d += N; return d >= -2 && d <= Math.round((g.len) / SPACING) + 2; }) || S.ships.some(sh => { let d = k - sh.k0; if (d < 0) d += N; return d >= 0 && d <= Math.round((sh.ramp + sh.len + 10) / SPACING); });
    if (g) continue;
    const ry = yaw(k), d = Math.round(k * SPACING);
    if (k % Math.round(12 / SPACING) === 0) add('truss', ...at(k, 0, 0), ry + Math.PI / 2, [edgeW(k) / 13, 1, 1]);
    if (k % Math.round(24 / SPACING) === 0) for (const sd of [-1, 1]) add('post', ...at(k, sd * (edgeW(k) + 0.25), 0), ry + (sd > 0 ? -Math.PI / 2 : Math.PI / 2), 1);
    if (k % Math.round(6 / SPACING) === 0) for (const sd of [-1, 1]) add(d % 48 < 24 ? 'stud' : 'studP', ...at(k, sd * (ROAD_W - 1.2), 0.07), ry, 1);
  }
  for (const kd in lists) {
    const small = kd === 'stud' || kd === 'studP';
    const im = lookBatch(root, G[kd], kd === 'pad' || kd === 'hab' ? mat : kd === 'truss' || small || kd === 'post' ? matlo : mat, lists[kd], { shadow: false, cell: 100000 });
    if (im) im.castShadow = false;
  }
  L.blink = lookGlowPts(root, tips, 6, 0xff3b3b, { fog: false });

  // ---------- hero: the Starport control spire beside the start, rising from the halo floor ----------
  {
    const k = Math.round(N * 0.985) % N, sd = 1, [x, , z] = at(k, sd * 70, 0), base = HALO.floor;
    const p = [[C16, c.dark2, [0, 30, 0], [14, 60, 14]], [C16, c.hull, [0, 70, 0], [6, 40, 6]], [C16, c.hull2, [0, 96, 0], [24, 6, 24]], [C16, c.win, [0, 96, 0], [24.3, 2, 24.3], [0, 0, 0], 1], [SPH, c.hull, [0, 101, 0], [18, 5, 18]],
      [C8, c.hull2, [0, 118, 0], [0.6, 30, 0.6]], [SPH, c.red, [0, 133, 0], [1.4, 1.4, 1.4], [0, 0, 0], 1], [TOR, c.cyan, [0, 85, 0], [10, 10, 10], [Math.PI / 2, 0, 0], 1], [TOR, c.pink, [0, 60, 0], [15.5, 15.5, 15.5], [Math.PI / 2, 0, 0], 1]];
    for (let i = 0; i < 12; i++) p.push([B, c.win, [Math.sin(i / 12 * 6.28) * 14.05, 10 + (i % 4) * 12, Math.cos(i / 12 * 6.28) * 14.05], [2, 6, 0.3], [0, i / 12 * 6.28, 0], 1]);
    for (const a of [0, 2.09, 4.19]) p.push([B, c.hull2, [Math.sin(a) * 20, 96, Math.cos(a) * 20], [3, 1, 18], [0, a, 0]], [B, c.dark2, [Math.sin(a) * 30, 96, Math.cos(a) * 30], [10, 2.5, 10], [0, a, 0]]);
    lookBatch(root, lookGeo(p), mat, [[x, base, z, 0, 1]], { cell: 100000 });
    tips.push(x, base + 133, z);
  }
  // ---------- hologram signs floating beside the runs ----------
  {
    const holoTex = (lines, colA, colB) => lookTex(512, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.strokeStyle = colA; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = colA; g.globalAlpha = 0.15; g.fillRect(8, 8, w - 16, h - 16); g.globalAlpha = 1;
      for (let y = 12; y < h; y += 6) { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(8, y, w - 16, 2); }
      g.fillStyle = colB; g.textAlign = 'center'; g.font = 'bold 72px Arial Black, Arial'; g.fillText(lines[0], w / 2, lines[1] ? 112 : 150);
      if (lines[1]) { g.font = 'bold 44px Arial Black, Arial'; g.fillStyle = colA; g.fillText(lines[1], w / 2, 190); }
    });
    const signs = [[['STARPORT', 'LOOP'], '#3ee6ff', '#ffffff'], [['WARP', 'GATE AHEAD'], '#ff4fa0', '#ffffff'], [['HALO', 'JUMP'], '#ffd23f', '#ffffff'], [['DOCK 7', 'CARGO'], '#7dff9a', '#ffffff'], [['NO', 'BRAKES'], '#ff4fa0', '#ffd23f'], [['FUEL', 'STOP'], '#3ee6ff', '#ffd23f']];
    let n = 0;
    for (const frac of [0.02, 0.12, 0.27, 0.45, 0.55, 0.68, 0.8, 0.9]) {
      const k = Math.round(frac * N) % N; if (inJump(k)) continue;
      const sd = n % 2 ? 1 : -1, [x, y, z] = at(k, sd * (edgeW(k) + 34), 12), s = signs[n % signs.length]; n++;
      const m = new T.Mesh(new T.PlaneGeometry(30, 15), new T.MeshBasicMaterial({ map: holoTex(...s), transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false, opacity: 0.9 }));
      m.position.set(x, y, z); m.rotation.y = yaw(k) + Math.PI + sd * 0.5; m.userData.dynamic = true; root.add(m);
      L.holo.push({ m, o: 0.9, ph: n * 1.7 });
      // a projector under each sign
      const pj = lookGeo([[C8, c.dark2, [0, 0, 0], [3, 1.4, 3]], [CN4, c.cyan, [0, 4, 0], [3, 6, 3], [0, Math.PI / 4, 0], 1], [C8, c.hull2, [0, -10, 0], [0.5, 20, 0.5]]]);
      lookBatch(root, pj, matlo, [[x, y - 11, z, 0, 1]], { cell: 100000 });
    }
    // a slowly turning hologram planet over the start
    { const k = Math.round(N * 0.995) % N, [x, y, z] = at(k, -(edgeW(k) + 45), 26);
      const m = new T.Mesh(new T.SphereGeometry(12, 24, 16), new T.MeshBasicMaterial({ color: 0x3ee6ff, wireframe: true, transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
      m.position.set(x, y, z); m.userData.dynamic = true; root.add(m); L.holo.push({ m, o: 0.35, ph: 0, spin: 0.3 });
      const r = new T.Mesh(new T.TorusGeometry(20, 0.4, 6, 64), new T.MeshBasicMaterial({ color: 0xff4fa0, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending, fog: false })); r.rotation.x = 1.2; m.add(r); }
  }
  // ---------- ship traffic: lanes of little craft streaming past the halo ----------
  {
    const craft = lookGeo([[CN4, c.white, [0, 0, 0], [1.2, 5, 0.7], [0, Math.PI / 4, -Math.PI / 2]], [B, c.pink, [-0.8, 0, 0], [1.6, 0.15, 4]], [SPH, c.cyan, [-3, 0, 0], [0.9, 0.5, 0.5], [0, 0, 0], 1]]);
    const freighter = lookGeo([[B, c.hull2, [0, 0, 0], [24, 4, 6]], [B, c.orange, [-3, 3, 0], [12, 2, 5]], [B, c.dark2, [10, 2.6, 0], [3, 3, 4]], [SPH, c.cyan, [-12.5, 0, 1.6], [1, 1.2, 1.2], [0, 0, 0], 1], [SPH, c.cyan, [-12.5, 0, -1.6], [1, 1.2, 1.2], [0, 0, 0], 1], [B, c.win, [11.6, 2.8, 0], [0.2, 0.8, 3], [0, 0, 0], 1]]);
    const bands = S.ring ? S.ring.bands : [0];
    let li = 0;
    for (const bz of bands) for (const [side, out, y, v, n, big] of [[-1, 70, 18, 45, 12, 0], [1, 95, -12, -38, 10, 0], [-1, 120, 45, 22, 5, 1], [1, 60, 60, -55, 14, 0]]) {
      const g = new T.Group(); g.userData.dynamic = true; root.add(g); spNoBend(g);
      const list = []; for (let i = 0; i < n; i++) list.push([(i - n / 2) * (big ? 260 : 120) + (rnd() - 0.5) * 30, (rnd() - 0.5) * 6, (rnd() - 0.5) * 8, v > 0 ? 0 : Math.PI, big ? 1.4 : 1]);
      const geo = big ? freighter : craft;
      const im = new T.InstancedMesh(geo, mat, n), d = new T.Object3D();
      // (the shapes point along +x; yaw 0 = flying +x)
      list.forEach((q, i) => { d.position.set(q[0], q[1], q[2]); d.rotation.set(0, q[3], 0); d.scale.setScalar(q[4]); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
      im.frustumCulled = false; g.add(im); spNoBend(im);
      L.lanes.push({ g, off: rnd() * 400, v, y, z: bz + side * (HALO.width / 2 + out), span: n * (big ? 260 : 120) });
      li++;
    }
  }
  // ---------- merge the kit's (and our) small static meshes: far fewer draw calls ----------
  const keep = new Set();
  for (const a of [S.navLights, S.beacons, S.warn, S.swarmWarn]) for (const o of a || []) if (o && o.m) keep.add(o.m);
  const saved = lookMergeStatic(trackGroup, keep);
  L.built = true;
  window.__lookSp = { lists: Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.length])), merged: saved };
}
