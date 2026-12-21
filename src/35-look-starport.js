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
const LOOK_SP = { lanes: [], blink: null, holo: [], built: false, tiles: {} };
// 12-21 scenery pass switches: tiles = the Blender-baked halo floor and rim wall (docs/models/starport/floor.jpg,
// wall.jpg, 2k each); floorGain / wallGain brighten or darken them (they are drawn unlit)
TUNING.spScenery = { tiles: 1, floorGain: 1.0, wallGain: 1.0 };
TUNING_RANGES.spScenery = { tiles: [0, 1, 1, 'Starport: Blender floor and wall tiles'], floorGain: [0.3, 2, 0.05, 'Starport: halo floor brightness'], wallGain: [0.3, 2, 0.05, 'Starport: rim wall brightness'] };
const lookSpBaseKit = KITS.starport;
KITS.starport = function (def) {
  lookSpBaseKit(def);
  try { lookSpDress(def); } catch (e) { console.warn('starport look pass:', e); }
  const baseTick = themeTick;
  themeTick = (dt, t) => { if (baseTick) baseTick(dt, t); lookSpTick(dt, t); };
};
// a glass dome, radius 1: faceted panes in different blues, some lit warm from inside, on a low metal ring
function lookSpDomeGeo() {
  const r = lookRand('sp-dome'), ring = lookGeo([[hdLathe([[1.12, 0], [1.12, 0.07], [1.04, 0.12], [0.98, 0.12]], 24), 0x9aa3b6, [0, 0, 0]], [new T.CylinderGeometry(0.1, 0.14, 0.08, 8), 0xc9d2e2, [0, 0.98, 0]]]);
  const ico = new T.IcosahedronGeometry(1, 3), p = ico.attributes.position, pos = [], nor = [], col = [], c = new T.Color(), v = new T.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    const cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; if (cy < 0.05) continue;
    const q = r(); c.setHex(q < 0.1 ? 0xffd9a0 : q < 0.3 ? 0x5f86a0 : q < 0.6 ? 0x3c5a72 : 0x2a4256).multiplyScalar(0.85 + r() * 0.3);
    v.set(0, 0, 0); for (let j = 0; j < 3; j++) v.x += p.getX(i + j) / 3, v.y += p.getY(i + j) / 3, v.z += p.getZ(i + j) / 3;
    for (let j = 0; j < 3; j++) { pos.push(p.getX(i + j), Math.max(0, p.getY(i + j)), p.getZ(i + j)); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
  }
  const out = new T.BufferGeometry(), a = ring.attributes, join = (x, y) => new T.Float32BufferAttribute([...x.array, ...y], 3);
  out.setAttribute('position', join(a.position, pos)); out.setAttribute('normal', join(a.normal, nor)); out.setAttribute('color', join(a.color, col)); return out;
}
// a bank of radiator panels in a 1 x 1 x 1 box (the kit stretches it: 3 m thick, up to 60 m long)
function lookSpFinGeo() {
  const P = [[new T.BoxGeometry(1.3, 0.12, 1), 0x6a7388, [0, -0.44, 0]], [new T.BoxGeometry(0.5, 0.05, 1), 0xaeb7c8, [0, 0.47, 0]]];
  for (let i = 0; i < 9; i++) { const z = -0.445 + i * 0.111; P.push([new T.BoxGeometry(0.22, 0.78, 0.094), i % 3 === 1 ? 0x2c3a58 : 0x35466a, [0, 0.03, z]]); P.push([new T.BoxGeometry(0.42, 0.9, 0.012), 0x8d96aa, [0, 0.02, z + 0.055]]); P.push([new T.BoxGeometry(0.26, 0.03, 0.094), 0x6f86b8, [0, 0.16, z]]); }
  return lookGeo(P);
}
// painted deck plating: plates, seams, rivets, scuffs; 'kick' has hazard stripes down both sides and tyre marks,
// 'wing' a walkway line and access hatches
function lookSpPlates(g, w, h, nx, ny, kind) {
  const r = lookRand('sp-plates-' + kind), pw = w / nx, ph = h / ny, base = kind === 'kick' ? [70, 78, 98] : [112, 121, 146];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const t = 0.86 + r() * 0.24; g.fillStyle = `rgb(${base.map(v => Math.round(v * t)).join(',')})`; g.fillRect(i * pw, j * ph, pw, ph);
    g.strokeStyle = 'rgba(12,16,28,0.75)'; g.lineWidth = 3; g.strokeRect(i * pw, j * ph, pw, ph); g.strokeStyle = 'rgba(210,222,245,0.22)'; g.lineWidth = 1.5; g.strokeRect(i * pw + 3, j * ph + 3, pw - 6, ph - 6);
    g.fillStyle = 'rgba(16,20,32,0.7)'; for (let k = 0; k < 4; k++) { g.fillRect(i * pw + 9 + k * (pw - 20) / 3, j * ph + 9, 3, 3); g.fillRect(i * pw + 9 + k * (pw - 20) / 3, (j + 1) * ph - 12, 3, 3); }
    if (kind === 'wing' && r() < 0.3) { g.fillStyle = 'rgba(30,36,54,0.55)'; g.fillRect(i * pw + pw * 0.3, j * ph + ph * 0.3, pw * 0.4, ph * 0.4); g.strokeStyle = 'rgba(255,190,60,0.8)'; g.lineWidth = 2; g.strokeRect(i * pw + pw * 0.3, j * ph + ph * 0.3, pw * 0.4, ph * 0.4); }
  }
  for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? 'rgba(14,16,26,0.16)' : 'rgba(200,210,235,0.10)'; g.fillRect(r() * w, r() * h, 1 + r() * 3, 8 + r() * 46); }
  if (kind === 'kick') {
    for (const cx of [0.4, 0.6]) { const gr = g.createLinearGradient((cx - 0.07) * w, 0, (cx + 0.07) * w, 0); gr.addColorStop(0, 'rgba(8,8,14,0)'); gr.addColorStop(0.5, 'rgba(8,8,14,0.45)'); gr.addColorStop(1, 'rgba(8,8,14,0)'); g.fillStyle = gr; g.fillRect((cx - 0.07) * w, 0, 0.14 * w, h); }
    for (const x0 of [0, w - 34]) { g.save(); g.beginPath(); g.rect(x0, 0, 34, h); g.clip(); g.fillStyle = '#14161e'; g.fillRect(x0, 0, 34, h); g.fillStyle = '#f2b632'; for (let y = -40; y < h + 40; y += 44) { g.beginPath(); g.moveTo(x0, y + 34); g.lineTo(x0 + 34, y); g.lineTo(x0 + 34, y + 22); g.lineTo(x0, y + 56); g.fill(); } g.restore(); }
  } else { g.fillStyle = 'rgba(235,240,252,0.75)'; g.fillRect(w / 2 - 3, 0, 6, h * 0.55); }
}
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
  L.lanes = []; L.holo = []; L.built = false; L.tiles = {}; window.__lookSpTiles = () => L.tiles;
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
    if (LOOK_SP.env) LOOK_SP.env.dispose(); { const pm = new T.PMREMGenerator(renderer); LOOK_SP.env = pm.fromScene(es, 0.02).texture; pm.dispose(); } // (one at a time: each visit made a new one and kept the old)
  }
  curTrack.env = LOOK_SP.env;
  // the deck plating: a touch more metal so it picks up the space reflections
  // and panels: seams across every 8 m, a seam down each side, rivets and faint scuffs (the strips get uvs here)
  // (12-21: finer plating: four plates across, two along every 8 m, bevelled seams with rivet rows, brushed
  // grain, darker worn tyre lanes and scuffs; the same picture bumps the light, so the seams catch it)
  const deckTex = lookTex(512, 256, (g, w, h) => {
    g.fillStyle = '#dfe3ea'; g.fillRect(0, 0, w, h);
    const pw = w / 4, ph = h / 2;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const t = 0.9 + rnd() * 0.16; g.fillStyle = `rgb(${Math.round(223 * t)},${Math.round(227 * t)},${Math.round(234 * t)})`; g.fillRect(i * pw, j * ph, pw, ph); }
    for (let i = 0; i < 2600; i++) { const x = rnd() * w, y = rnd() * h; g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '70,78,100'},${0.04 + rnd() * 0.06})`; g.fillRect(x, y, 1, 4 + rnd() * 18); } // brushed grain, along the road
    for (const cx of [0.27, 0.73]) { const gr = g.createLinearGradient((cx - 0.11) * w, 0, (cx + 0.11) * w, 0); gr.addColorStop(0, 'rgba(40,44,60,0)'); gr.addColorStop(0.5, 'rgba(40,44,60,0.16)'); gr.addColorStop(1, 'rgba(40,44,60,0)'); g.fillStyle = gr; g.fillRect((cx - 0.11) * w, 0, 0.22 * w, h);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(30,32,44,${0.05 + rnd() * 0.08})`; g.fillRect((cx + (rnd() - 0.5) * 0.16) * w, rnd() * h, 2 + rnd() * 3, 20 + rnd() * 60); } } // tyre lanes
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(30,34,50,${0.05 + rnd() * 0.1})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 4 + rnd() * 20, 2 + rnd() * 6, rnd() * 3, 0, 6.3); g.fill(); } // scuffs
    for (let i = 0; i <= 4; i++) { g.fillStyle = 'rgba(25,30,48,.7)'; g.fillRect(i * pw - 2, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(i * pw + 1, 0, 1, h); }
    for (let j = 0; j <= 2; j++) { g.fillStyle = 'rgba(25,30,48,.7)'; g.fillRect(0, j * ph - 2, w, 3); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(0, j * ph + 1, w, 1); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(30,36,56,.6)'; g.fillRect(i * pw + 6 + k * (pw - 12) / 7, j * ph + 5, 2, 2); g.fillRect(i * pw + 6 + k * (pw - 12) / 7, j * ph + ph - 7, 2, 2); }
  }, true);
  trackGroup.traverse(o => {
    const m = o.material; if (!(o.isMesh && m && m.isMeshStandardMaterial && m.vertexColors && m.emissive && m.emissive.getHex() === 0x1a2440)) return;
    m.metalness = 0.3; m.roughness = 0.6; m.envMapIntensity = 0.6; m.map = deckTex; // (12-21: less mirror-like under the bright photo sky) m.bumpMap = deckTex; m.bumpScale = 0.6; m.needsUpdate = true;
    const g = o.geometry, n = g.attributes.position.count; if (g.attributes.uv) return;
    const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = i % 2; uv[i * 2 + 1] = Math.floor(i / 2) * SPACING / 8; }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  });
  // the halo's floor and rim walls (12-21): baked in Blender (tools/sky/starport_tiles.py), a city of station
  // blocks, domes, radiator fields, pads and light channels seen from above, and a wall of window decks, ribs,
  // balconies and hangar mouths. They load in the background; the painted tiles stay until they arrive.
  const winTex = lookTex(64, 64, (g, w, h) => { g.fillStyle = '#4a5372'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a4260'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
    for (let i = 0; i < 6; i++) { const on = rnd() < 0.7; g.fillStyle = on ? (rnd() < 0.7 ? '#cfefff' : '#ffd9a0') : '#262c40'; g.fillRect(6 + (i % 3) * 19, 10 + Math.floor(i / 3) * 26, 9, 12); } }, true);
  winTex.repeat.set(220, 220);
  const rimMeshes = [], floorMeshes = [];
  if (S.ring) S.ring.g.traverse(o => { const m = o.material; if (!o.isMesh || !m) return;
    if (m.isMeshLambertMaterial && m.color.getHex() === 0xb4bccf && o.geometry.type === 'RingGeometry') rimMeshes.push(o);
    if (m.isMeshBasicMaterial && m.map && o.geometry.type === 'CylinderGeometry') floorMeshes.push(o); });
  { const rm = rimMeshes[0] && rimMeshes[0].material;
    if (rm && !rm.userData.lookWin) { rm.userData.lookWin = true; rm.map = winTex; rm.color.setHex(0xffffff); rm.emissive.setHex(0x222a40); rm.emissiveMap = winTex; rm.emissiveIntensity = 1; rm.needsUpdate = true; } }
  if (TUNING.spScenery.tiles && S.ring) {
    const ld = new T.TextureLoader(), base = 'models/starport/';
    ld.load(base + 'floor.jpg', t => { if (curTrack.id !== 'starport') return t.dispose();
      const tt = LOOK_SP.tileTex || (LOOK_SP.tileTex = {}); if (tt.floor && tt.floor !== t) tt.floor.dispose(); tt.floor = t; // (each visit loads them again: let the last visit's go, 12-21 memory leak)
      t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
      t.repeat.set(Math.round(2 * Math.PI * HALO.R / 200), HALO.width / 100); // (one tile = 200 m round the ring by 100 m across)
      for (const o of floorMeshes) { if (o.material.map && o.material.map !== t) o.material.map.dispose(); o.material.map = t; o.material.color.setScalar(TUNING.spScenery.floorGain); o.material.needsUpdate = true; } LOOK_SP.tiles.floor = true; });
    ld.load(base + 'wall.jpg', t => { if (curTrack.id !== 'starport') return t.dispose();
      const tt = LOOK_SP.tileTex || (LOOK_SP.tileTex = {}); if (tt.wall && tt.wall !== t) tt.wall.dispose(); tt.wall = t;
      t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 8;
      const wallM = new T.MeshBasicMaterial({ map: t, side: T.DoubleSide, fog: false, color: new T.Color().setScalar(TUNING.spScenery.wallGain) });
      const n = Math.round(2 * Math.PI * HALO.R / 120); // (one tile = 120 m along, the wall's full 68 m tall)
      for (const o of rimMeshes) { const g = o.geometry, uv = g.attributes.uv, seg = g.parameters.thetaSegments + 1;
        if (!g.userData.lookUV) { g.userData.lookUV = true; for (let i = 0; i < uv.count; i++) uv.setXY(i, (i % seg) / (seg - 1) * n, 1 - Math.floor(i / seg) / g.parameters.phiSegments); uv.needsUpdate = true; }
        o.material = wallM; } LOOK_SP.tiles.wall = true; });
  }
  // the spokes out to the hub: open lattice girders (they were solid slabs, wearing the rim's window tiles)
  if (S.ring) {
    const truss = lookTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#9aa3b6'; g.lineCap = 'square';
      g.lineWidth = 12; g.beginPath(); g.moveTo(6, 0); g.lineTo(6, h); g.moveTo(w - 6, 0); g.lineTo(w - 6, h); g.stroke();
      g.lineWidth = 7; g.beginPath(); g.moveTo(6, 0); g.lineTo(w - 6, h / 2); g.lineTo(6, h); g.moveTo(6, h / 2); g.lineTo(w - 6, h / 2); g.stroke();
      g.fillStyle = '#5c6478'; g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h);
      g.fillStyle = '#ff5a4a'; g.fillRect(w / 2 - 3, h / 2 - 3, 6, 6); }, true);
    truss.repeat.set(1, HALO.R / 26);
    S.ring.g.traverse(o => { if (o.isInstancedMesh && o.geometry.type === 'BoxGeometry' && o.material.isMeshLambertMaterial && o.material.color.getHex() === 0xffffff && o.material.emissiveMap) {
      o.material = new T.MeshLambertMaterial({ map: truss, alphaTest: 0.5, side: T.DoubleSide, color: 0xc8cfdc, emissive: 0x141a28, fog: false }); } });
    // the towers on the ring floor: tiered, with a lit band and a crown, not plain posts
    const tower = hdLathe([[0.6, -0.5], [0.6, -0.1], [0.5, -0.06], [0.5, 0.18], [0.36, 0.22], [0.36, 0.38], [0.44, 0.4], [0.44, 0.44], [0.22, 0.47], [0.05, 0.5]], 10);
    S.ring.g.traverse(o => { if (o.isInstancedMesh && o.geometry.type === 'CylinderGeometry' && o.material.isMeshLambertMaterial && o.material.color.getHex() === 0x8e97b0) o.geometry = tower; });
    // the domes: faceted glass over a deck ring, a few panes lit from inside; the long slabs: radiator banks
    const domeG = lookSpDomeGeo(), finG = lookSpFinGeo(), partM = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x10161f, fog: false });
    S.ring.g.traverse(o => { if (!o.isInstancedMesh || !o.material.isMeshLambertMaterial) return; const c = o.material.color.getHex();
      if (o.geometry.type === 'SphereGeometry' && c === 0x7fd0ff) { o.geometry = domeG; o.material = partM; } else if (o.geometry.type === 'BoxGeometry' && c === 0x55607e) { o.geometry = finG; o.material = partM; } });
  }

  // the kicker ramps, the wing crossings and the mothership's drop beam (they were single flat colours)
  {
    const kickT = lookTex(512, 256, (g, w, h) => lookSpPlates(g, w, h, 8, 3, 'kick')), wingT = lookTex(512, 512, (g, w, h) => lookSpPlates(g, w, h, 4, 4, 'wing'), true);
    const kickMt = new T.MeshStandardMaterial({ map: kickT, roughness: 0.78, metalness: 0.15, envMapIntensity: 0.5, emissive: 0x1a2030 }), wingMt = new T.MeshStandardMaterial({ map: wingT, roughness: 0.78, metalness: 0.15, envMapIntensity: 0.5, emissive: 0x141a2c, side: T.DoubleSide });
    const fade = lookTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#cccccc'); gr.addColorStop(0.35, '#555555'); gr.addColorStop(1, '#000000'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(255,255,255,${0.22 * (1 - i / 9)})`; g.fillRect(0, i * h / 9, w, 3); } });
    trackGroup.traverse(o => { if (o.userData.kickRamp) o.material = kickMt; else if (o.userData.wingTop) o.material = wingMt; else if (o.userData.dropBeam) { o.material.map = fade; o.material.needsUpdate = true; } });
  }

  // ---------- materials and shapes ----------
  // (12-21 scenery pass, Quentin: "backgrounds need a full detailed pass" to sit with the photo sky): every
  // module is modelled now, not stacked boxes: lathed hulls with weld bands, rounded plating, struts, nozzles,
  // and painted in the shader with real panelled metal (LOOK_SURF.hull: plates of slightly different metal,
  // dark seams, shine), so they read as machines, not toys. Calmer colours: white and gunmetal hulls, a little
  // safety orange, and lights only where a real station would have them.
  const mat = lookMatHD({ roughness: 0.45, metalness: 0.6, glowOn: 1, ao: 0.25, dust: 0, envMapIntensity: 1.1 }), matlo = mat;
  const deckMat = lookMatHD({ roughness: 0.8, metalness: 0.25, glowOn: 1, ao: 0, dust: 0, envMapIntensity: 0.6 });
  const HS = LOOK_SURF.hull, PS = LOOK_SURF.paint, MS = LOOK_SURF.metal;
  const B = new T.BoxGeometry(1, 1, 1), C8 = new T.CylinderGeometry(1, 1, 1, 8), C16 = new T.CylinderGeometry(1, 1, 1, 16), SPH = new T.SphereGeometry(1, 16, 10), CN4 = new T.ConeGeometry(1, 1, 4);
  const c = { hull: 0xd4d8df, hull2: 0x8f95a1, dark: 0x2c3039, dark2: 0x454b57, white: 0xeceef2, cyan: 0x3ee6ff, pink: 0xff4fa0, gold: 0xffc23a, orange: 0xd9692a, win: 0xcfe9ff, warm: 0xffd8a0, green: 0x7dff9a, panel: 0x16224a, teal: 0x3d7c86, red: 0xff3b3b, rust: 0x9a5a36, slate: 0x4f6178, olive: 0x6f7258 };
  const G = {};
  const rb = (w, h, d, r) => hdRBox(w, h, d, r, 1);
  // a hull lathed round its long axis: prof [[radius, along], ...], laid along +z
  const hullZ = (prof, seg = 20) => hdLathe(prof, seg).rotateX(Math.PI / 2);
  // a ring of window lights round a hull of radius r at z, n windows, between angles a0..a1
  const winRing = (p, r, z, n, a0, a1, col, sz = [0.7, 0.3, 1.2], lit = 0.8) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + 0.5) / n; p.push([B, rnd() < lit ? col : c.dark, [Math.sin(a) * r, Math.cos(a) * r, z], sz, [0, 0, -a], 1, PS]); } };
  const strut = (a, b, r = 0.18) => [hdTube([a, b], r, 6, false), c.dark2, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, MS];
  // habitat: a long pressure hull with domed ends, weld bands, lit window rows, a docking collar, a radiator wing and an antenna
  { const p = [[hullZ([[0.01, -14.6], [2.6, -14.2], [4.7, -13.2], [5.7, -12], [6, -10.8], [6, 10.8], [5.7, 12], [4.7, 13.2], [2.6, 14.2], [0.01, 14.6]], 24), c.hull, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, HS]];
    for (const z of [-10.8, -3.6, 3.6, 10.8]) p.push([new T.TorusGeometry(6.02, 0.22, 6, 32), c.dark2, [0, 0, z], [1, 1, 1], [0, 0, 0], 0, MS]);
    for (const z of [-8.4, -6, 6, 8.4, -1.2, 1.2]) winRing(p, 6.03, z, 9, -2.2, 2.2, rnd() < 0.5 ? c.win : c.warm);
    p.push([C16, c.hull2, [0, 0, 16], [2.2, 3, 2.2], [Math.PI / 2, 0, 0], 0, HS], [new T.TorusGeometry(2.3, 0.18, 6, 24), c.cyan, [0, 0, 17.3], [1, 1, 1], [0, 0, 0], 1, PS]);
    p.push([rb(1.6, 3, 4, 0.3), c.orange, [0, -6.4, -6], [1, 1, 1], [0, 0, 0], 0, PS]);
    for (const s of [-1, 1]) { p.push(strut([s * 5.6, 0, -2], [s * 11, 0, -2], 0.25), [rb(9, 0.18, 7.5, 0.06), c.panel, [s * 15.5, 0, -2], [1, 1, 1], [0, 0, 0], 0, PS]);
      for (let i = 0; i < 3; i++) p.push([B, 0x2c3c78, [s * (12.4 + i * 3), 0.1, -2], [0.08, 0.04, 7.4], [0, 0, 0], 0, PS]); }
    p.push(strut([0, 5.9, 4], [0, 12, 4], 0.14), [SPH, c.red, [0, 12.2, 4], [0.35, 0.35, 0.35], [0, 0, 0], 1, PS], [new T.CylinderGeometry(1.2, 0.1, 0.5, 14), c.white, [0, 9.4, 4], [1, 1, 1], [0, 0, 0], 0, PS]);
    G.hab = lookGeo(p); }
  // landing pad: an octagonal deck on a tapered pylon, ring of lights and markings, a parked shuttle and a little control cab
  { const p = [[C8, c.dark2, [0, -1, 0], [16, 2, 16], [0, Math.PI / 8, 0], 0, HS], [C8, c.hull2, [0, 0.06, 0], [15.2, 0.12, 15.2], [0, Math.PI / 8, 0], 0, HS], [new T.TorusGeometry(10, 0.14, 4, 48), c.gold, [0, 0.14, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 1, PS],
      [B, c.white, [0, 0.14, 0], [0.8, 0.06, 7], [0, 0, 0], 0, PS], [B, c.white, [0, 0.14, 0], [4.6, 0.06, 0.8], [0, 0, 0], 0, PS],
      [hdLathe([[16, 0], [12, -4], [5, -14], [3.5, -18], [0.01, -18.5]], 8), c.dark, [0, -2, 0], [1, 1, 1], [0, Math.PI / 8, 0], 0, HS], [C8, c.cyan, [0, -20, 0], [2, 0.6, 2], [0, 0, 0], 1, PS]];
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; p.push([B, i % 2 ? c.cyan : c.white, [Math.sin(a) * 14.6, 0.2, Math.cos(a) * 14.6], [0.5, 0.12, 0.5], [0, a, 0], 1, PS]); }
    // the shuttle: lathed body, swept wings, a fin, dark canopy, two engines
    const sh = [[hdLathe([[0.01, -5], [1.1, -4.6], [1.5, -3], [1.6, 2], [1.3, 3.6], [0.7, 4.6], [0.01, 5]], 14), c.white, [0, 0, 0], [1, 0.8, 1], [0, 0, 0], 0, HS],
      [rb(9, 0.3, 3.2, 0.12), c.hull2, [0, -0.4, -1.4], [1, 1, 1], [0, 0, 0], 0, HS], [rb(0.3, 2.6, 2.4, 0.1), c.white, [0, 1.6, -3.4], [1, 1, 1], [0.3, 0, 0], 0, HS],
      [SPH, 0x0c1424, [0, 0.85, 2.6], [0.85, 0.55, 1.5], [0, 0, 0], 0.15, PS], [B, c.orange, [0, -0.39, -1.4], [9.02, 0.06, 0.4], [0, 0, 0], 0, PS]];
    for (const s of [-1, 1]) sh.push([C16, c.dark2, [s * 0.8, 0, -5.1], [0.6, 0.8, 0.6], [Math.PI / 2, 0, 0], 0, MS], [C16, c.cyan, [s * 0.8, 0, -5.55], [0.45, 0.1, 0.45], [Math.PI / 2, 0, 0], 1, PS]);
    for (const q of sh) { q[2] = [q[2][0] + 4, q[2][1] + 1.6, q[2][2]]; p.push(q); }
    p.push([rb(3, 7, 3, 0.4), c.hull2, [-10, 3.5, -6], [1, 1, 1], [0, 0, 0], 0, HS], [rb(3.6, 1.4, 3.6, 0.3), c.dark, [-10, 7.6, -6], [1, 1, 1], [0, 0, 0], 0, HS]);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; p.push([B, c.win, [-10 + Math.sin(a) * 1.82, 7.6, -6 + Math.cos(a) * 1.82], [1.1, 0.7, 0.12], [0, a, 0], 1, PS]); }
    G.pad = lookGeo(p); }
  // radar dish: a real bowl on a yoke, a feed horn on struts, a lattice mast
  { const bowl = hdLathe([[0.01, 0], [2.2, 0.25], [4.4, 1.0], [6.4, 2.3], [7, 2.85], [6.8, 3], [6.2, 2.5], [4.2, 1.25], [2.1, 0.5], [0.01, 0.3]], 24);
    const p = [[rb(6, 3, 6, 0.4), c.dark2, [0, 1.5, 0], [1, 1, 1], [0, 0, 0], 0, HS], [C16, c.hull2, [0, 6, 0], [0.9, 8, 0.9], [0, 0, 0], 0, HS], [rb(3.4, 1.4, 1.4, 0.3), c.dark2, [0, 10.4, 0], [1, 1, 1], [0, 0, 0], 0, MS],
      [bowl, c.white, [0, 12, 0.8], [1, 1, 1], [-0.9, 0, 0], 0, PS]];
    const tip = new T.Vector3(0, 6.2, 0).applyEuler(new T.Euler(-0.9, 0, 0)).add(new T.Vector3(0, 12, 0.8));
    for (const a of [0, 2.09, 4.19]) { const e = new T.Vector3(Math.cos(a) * 5.6, 2.2, Math.sin(a) * 5.6).applyEuler(new T.Euler(-0.9, 0, 0)).add(new T.Vector3(0, 12, 0.8)); p.push(strut(e.toArray(), tip.toArray(), 0.1)); }
    p.push([C8, c.dark, tip.toArray(), [0.5, 1.2, 0.5], [-0.9, 0, 0], 0, MS], [SPH, c.red, [0, 7.5, 0.9], [0.3, 0.3, 0.3], [0, 0, 0], 1, PS]);
    G.dish = lookGeo(p); }
  // fuel tanks: three spheres with weld bands in a strut frame, a pipe manifold
  { const p = []; for (let i = 0; i < 3; i++) { const x = (i - 1) * 7.5; p.push([SPH, i === 1 ? c.hull2 : c.white, [x, 6, 0], [3.4, 3.4, 3.4], [0, 0, 0], 0, HS], [new T.TorusGeometry(3.42, 0.12, 5, 32), c.dark2, [x, 6, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0, MS], [new T.TorusGeometry(3.42, 0.1, 5, 32), c.orange, [x, 6, 0], [1, 1, 1], [0, 0, 0], 0, PS]);
      for (const s of [-1, 1]) p.push(strut([x + s * 2.4, 0.6, 0], [x + s * 1.2, 4, 0], 0.22)); }
    p.push([rb(24, 1, 6, 0.3), c.dark2, [0, 0.4, 0], [1, 1, 1], [0, 0, 0], 0, HS], [hdTube([[-11, 9.4, 0], [11, 9.4, 0]], 0.35, 8), c.hull2, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, MS], [B, c.gold, [0, 0.95, 3.05], [24, 0.1, 0.1], [0, 0, 0], 1, PS]);
    G.tanks = lookGeo(p); }
  // cargo: stacked containers in muted shipping colours on a pallet deck, with a gantry crane
  { const p = [[rb(22, 1.2, 12, 0.3), c.dark2, [0, -0.6, 0], [1, 1, 1], [0, 0, 0], 0, HS]], cols = [c.rust, c.slate, c.white, c.olive, c.hull2, c.orange], box = rb(4.6, 2.5, 5.2, 0.1);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) for (let l = 0; l < 3 - (i % 2); l++) { const col = cols[(i * 3 + j * 2 + l) % cols.length], x = -7.5 + i * 5, y = 1.25 + l * 2.6, z = -2.8 + j * 5.6;
      p.push([box, col, [x, y, z], [1, 1, 1], [0, 0, 0], 0, PS]); for (const dz of [-2.0, -1, 0, 1, 2.0]) p.push([B, new T.Color(col).multiplyScalar(0.78).getHex(), [x, y, z + dz], [4.66, 2.2, 0.12], [0, 0, 0], 0, PS]); }
    for (const s of [-1, 1]) p.push([rb(0.8, 14, 0.8, 0.1), c.gold, [s * 10.5, 7, 4.5], [1, 1, 1], [0, 0, 0], 0, PS], [rb(0.8, 14, 0.8, 0.1), c.gold, [s * 10.5, 7, -4.5], [1, 1, 1], [0, 0, 0], 0, PS]);
    p.push([rb(22, 1, 1, 0.1), c.gold, [0, 14, 4.5], [1, 1, 1], [0, 0, 0], 0, PS], [rb(22, 1, 1, 0.1), c.gold, [0, 14, -4.5], [1, 1, 1], [0, 0, 0], 0, PS], [rb(2.4, 1.6, 10, 0.2), c.dark2, [3, 13.6, 0], [1, 1, 1], [0, 0, 0], 0, HS], [C8, c.dark, [3, 10.5, 0], [0.05, 5, 0.05], [0, 0, 0], 0, MS], [SPH, c.red, [10.5, 14.7, 4.5], [0.3, 0.3, 0.3], [0, 0, 0], 1, PS]);
    G.cargo = lookGeo(p); }
  // antenna mast: a four-leg lattice with cross braces, dishes and a whip (the blinking tip is a separate glow point)
  { const p = [[rb(4, 2, 4, 0.3), c.dark2, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, HS]];
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.push(strut([a * 1.4, 0.5, b * 1.4], [a * 0.5, 31, b * 0.5], 0.12));
    for (let i = 0; i < 10; i++) { const y = 2 + i * 2.9, w = 1.4 - 0.9 * y / 31; for (const [a, b, c2, d] of [[-1, -1, 1, 1], [1, -1, -1, 1]]) p.push(strut([a * w, y, b * w], [c2 * w, y + 2.9, d * w], 0.05)); }
    p.push(strut([0, 31, 0], [0, 37, 0], 0.06), [new T.CylinderGeometry(1.4, 0.1, 0.5, 12), c.white, [1.2, 24, 0], [1, 1, 1], [0, 0, -1.4], 0, PS], [rb(0.6, 3.2, 0.3, 0.1), c.white, [-0.9, 19, 0], [1, 1, 1], [0, 0, 0], 0, PS]);
    G.mast = lookGeo(p); }
  // solar array: a truss spine with framed cells
  { const p = [[rb(0.7, 0.7, 60, 0.15), c.hull2, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, HS]];
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { p.push([rb(10, 0.16, 8.6, 0.05), c.panel, [s * 5.6, 0, -25 + i * 10], [1, 1, 1], [0, 0, 0], 0, PS], [B, c.hull2, [s * 5.6, 0.04, -25 + i * 10 - 4.3], [10, 0.2, 0.18], [0, 0, 0], 0, MS], [B, c.hull2, [s * 0.75, 0.04, -25 + i * 10], [0.2, 0.2, 8.6], [0, 0, 0], 0, MS]);
      for (let j = 1; j < 4; j++) p.push([B, 0x2a3d82, [s * (0.6 + j * 2.5), 0.09, -25 + i * 10], [0.06, 0.02, 8.4], [0, 0, 0], 0, PS]); }
    p.push([hullZ([[0.01, -3], [2, -2.6], [2.2, 0], [2, 2.6], [0.01, 3]], 14), c.hull, [0, 0, 32], [1, 1, 1], [0, 0, 0], 0, HS]); G.solar = lookGeo(p); }
  // the truss under the deck: a box beam, two diagonals, a lower chord and a lamp (one per 12 m)
  G.truss = lookGeo([[rb(26, 0.7, 0.7, 0.12), c.dark2, [0, -3.2, 0], [1, 1, 1], [0, 0, 0], 0, MS], strut([4, -3.2, 0], [8.2, -7.4, 0], 0.22), strut([-4, -3.2, 0], [-8.2, -7.4, 0], 0.22), [rb(17, 0.5, 0.5, 0.1), c.dark2, [0, -7.4, 0], [1, 1, 1], [0, 0, 0], 0, MS], [C8, c.cyan, [0, -7.75, 0], [0.5, 0.2, 0.5], [0, 0, 0], 1, PS]]);
  // a lamp post on the deck edge: slim pole leaning out over space, a hooded head with a light bar
  G.post = lookGeo([[rb(0.8, 0.4, 0.8, 0.1), c.dark2, [0, 0.2, 0], [1, 1, 1], [0, 0, 0], 0, MS], [new T.CylinderGeometry(0.09, 0.14, 5, 8), c.hull2, [0, 2.6, 0], [1, 1, 1], [0, 0, 0], 0, MS], [rb(1.6, 0.22, 0.4, 0.08), c.dark2, [0.6, 5.05, 0], [1, 1, 1], [0, 0, 0], 0, MS], [B, c.cyan, [0.9, 4.92, 0], [1.1, 0.06, 0.25], [0, 0, 0], 1, PS]]);
  G.stud = lookGeo([[B, c.cyan, [0, 0, 0], [0.25, 0.08, 0.9], [0, 0, 0], 1, PS]]);
  G.studP = lookGeo([[B, c.white, [0, 0, 0], [0.25, 0.08, 0.9], [0, 0, 0], 1, PS]]);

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
    // (12-21: modelled: a stepped podium, a tapering lathed column with lit window bands, the glass control ring
    // with its outriggers, a domed cap and a mast)
    const p = [[hdLathe([[22, 0], [22, 6], [18, 7], [18, 14], [14, 15], [12.5, 40], [9, 62], [6.5, 80], [6.5, 90], [0.01, 90]], 32), c.hull2, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, HS],
      [hdLathe([[8, 90], [24, 92.5], [25, 96], [24, 99.5], [17, 101], [10, 104], [0.01, 106]], 40), c.hull, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, HS],
      [new T.CylinderGeometry(25.05, 25.05, 2.4, 48, 1, true), c.win, [0, 96, 0], [1, 1, 1], [0, 0, 0], 1, PS], strut([0, 105, 0], [0, 134, 0], 0.5), [SPH, c.red, [0, 134, 0], [1.4, 1.4, 1.4], [0, 0, 0], 1, PS],
      [new T.TorusGeometry(10.5, 0.4, 6, 48), c.cyan, [0, 78, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 1, PS], [new T.TorusGeometry(18.2, 0.5, 6, 48), c.cyan, [0, 14.3, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 1, PS]];
    for (let lv = 0; lv < 14; lv++) { const y = 18 + lv * 4.4, r = 12.5 - (y - 15) * (3.5 / 47) + 0.05; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; if (rnd() < 0.7) p.push([B, rnd() < 0.6 ? c.win : c.warm, [Math.sin(a) * r, y, Math.cos(a) * r], [2.2, 1.6, 0.2], [0, a, 0], 1, PS]); } }
    for (const a of [0, 2.09, 4.19]) p.push([rb(3, 1.6, 18, 0.5), c.hull2, [Math.sin(a) * 33, 96, Math.cos(a) * 33], [1, 1, 1], [0, a, 0], 0, HS], [rb(10, 3, 10, 1), c.dark2, [Math.sin(a) * 44, 96, Math.cos(a) * 44], [1, 1, 1], [0, a, 0], 0, HS], [SPH, c.red, [Math.sin(a) * 49.5, 96, Math.cos(a) * 49.5], [0.8, 0.8, 0.8], [0, 0, 0], 1, PS]);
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
    for (const bz of bands) for (const [side, out, y, v, n, big] of [[-1, 70, 18, 45, 12, 0], [1, 95, -12, -38, 10, 0], [-1, 120, 45, 22, 5, 1], [1, 60, 60, -55, 14, 0]]) {
      const g = new T.Group(); g.userData.dynamic = true; root.add(g); spNoBend(g);
      const list = []; for (let i = 0; i < n; i++) list.push([(i - n / 2) * (big ? 260 : 120) + (rnd() - 0.5) * 30, (rnd() - 0.5) * 6, (rnd() - 0.5) * 8, v > 0 ? 0 : Math.PI, big ? 1.4 : 1]);
      const geo = big ? freighter : craft;
      const im = new T.InstancedMesh(geo, mat, n), d = new T.Object3D();
      // (the shapes point along +x; yaw 0 = flying +x)
      list.forEach((q, i) => { d.position.set(q[0], q[1], q[2]); d.rotation.set(0, q[3], 0); d.scale.setScalar(q[4]); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
      im.frustumCulled = false; g.add(im); spNoBend(im);
      L.lanes.push({ g, off: rnd() * 400, v, y, z: bz + side * (HALO.width / 2 + out), span: n * (big ? 260 : 120) });
    }
  }
  // ---------- ships (12-21): the kit's box-built ships swapped for modelled hulls; the decks, ramps, wing
  // tops and every light the game blinks stay exactly where they were (nothing here is solid) ----------
  {
    const unshell = g => { const kill = []; g.traverse(o => { if (o.userData.shell) kill.push(o); }); for (const o of kill) o.parent.remove(o); };
    const one = (g, parts, m = mat) => { const o = new T.Mesh(lookGeo(parts), m); o.castShadow = false; o.receiveShadow = true; g.add(o); return o; };
    const nozzle = (p, x, y, z, r, dir, glowCol) => { // an engine bell pointing along dir (+1 / -1 on z), lit inside
      p.push([hdLathe([[r * 0.7, 0], [r * 0.78, 0.4 * r], [r * 0.95, 1.2 * r], [r, 1.6 * r], [r * 0.9, 1.62 * r], [r * 0.65, 0.5 * r]], 18), c.dark2, [x, y, z], [1, 1, 1], [dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0], 0, MS]);
      p.push([C16, glowCol, [x, y, z + dir * 0.35 * r], [r * 0.68, 0.1, r * 0.68], [Math.PI / 2, 0, 0], 1, PS]);
    };
    const wingShape = (span, root, tip, sweep, th) => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(span, -sweep); s.lineTo(span, -sweep - tip); s.lineTo(0, -root); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: true, bevelThickness: th * 0.3, bevelSize: th * 0.3, bevelSegments: 1 }); g.translate(0, 0, -th / 2); g.rotateX(Math.PI / 2); return g; }; // (span along +x, length along +z backwards from 0 to root, thickness y)
    const portholes = (p, x, y, z0, z1, n, col, side) => { for (let i = 0; i < n; i++) p.push([B, rnd() < 0.75 ? col : c.dark, [x, y, z0 + (z1 - z0) * (i + 0.5) / n], [0.12, 0.45, 0.8], [0, 0, 0], 1, PS]); };
    // docked ships you drive over: a heavy hull under the deck, a nose fairing under the ramp, swept stub
    // wings, sponsons with lit ports, and an engine block at the tail
    trackGroup.traverse(f => {
      const sh = f.userData.dock; if (!sh) return; unshell(f);
      const W = sh.half * 2, R0 = sh.ramp, L = sh.len, H = sh.H, top = H - 0.75, p = [], dk = [];
      // (the deck and the nose ramp plates keep their exact places, now in panelled hull metal)
      for (const o of [...f.children]) if (o.isMesh && o.geometry.type === 'BoxGeometry' && !o.material.isMeshBasicMaterial && o.material.color) {
        dk.push([B, 0x5d6782, o.position.toArray(), o.scale.toArray(), [o.rotation.x, o.rotation.y, o.rotation.z], 0, HS]); f.remove(o); }
      { const o = new T.Mesh(lookGeo(dk), deckMat); o.receiveShadow = true; f.add(o); } // (audit 12-21: in shiny hull metal the deck blazed white in the sun; driven-on plating is rougher and darker)
      // (audit 12-21: nothing past the tail, z > R0 + L: the cars drop off there straight back onto the road)
      p.push([rb(W + 6, 9, L, 2.4), c.hull2, [0, top - 4.5, R0 + L / 2], [1, 1, 1], [0, 0, 0], 0, HS]);
      p.push([rb(W * 0.55, 4, L * 0.75, 1.6), c.dark2, [0, top - 10, R0 + L / 2], [1, 1, 1], [0, 0, 0], 0, HS]);
      const a = Math.atan2(H, R0), len = Math.hypot(R0, H) * 0.92, off = 0.9 + 2.2;
      p.push([rb(W + 3, 4.4, len, 1.6), c.hull, [0, H / 2 - Math.cos(a) * off, R0 / 2 + Math.sin(a) * off], [1, 1, 1], [-a, 0, 0], 0, HS]);
      for (const s of [-1, 1]) {
        p.push([rb(3.2, 4, L * 0.8, 1.2), c.hull, [s * (W / 2 + 4.6), top - 6.5, R0 + L / 2], [1, 1, 1], [0, 0, 0], 0, HS]);
        portholes(p, s * (W / 2 + 6.25), top - 6.3, R0 + 6, R0 + L - 4, Math.round(L / 3), rnd() < 0.5 ? c.win : c.warm);
        const wg = wingShape(16, L * 0.45, L * 0.16, L * 0.22, 0.9); if (s < 0) wg.scale(-1, 1, 1);
        p.push([wg, c.hull2, [s * (W / 2 + 6), top - 7.5, R0 + L * 0.85], [1, 1, 1], [0, 0, 0], 0, HS]);
        p.push([SPH, s > 0 ? 0x3bff6a : c.red, [s * (W / 2 + 22), top - 7.5, R0 + L * 0.85 - L * 0.3], [0.5, 0.5, 0.5], [0, 0, 0], 1, PS]);
        p.push([B, c.orange, [s * (W / 2 + 3.02), top - 2.5, R0 + L / 2], [0.06, 0.8, L * 0.85], [0, 0, 0], 0, PS]);
      }
      // lift thrusters under the stern, glowing down into space (a docked ship holding station)
      p.push([rb(W + 2, 3, 8, 1), c.dark2, [0, top - 9.5, R0 + L - 6], [1, 1, 1], [0, 0, 0], 0, HS]);
      for (const x of [-W / 3, 0, W / 3]) { p.push([hdLathe([[1.5, 0], [1.7, -0.6], [2.1, -2.2], [1.9, -2.3], [1.2, -0.7]], 16), c.dark2, [x, top - 11, R0 + L - 6], [1, 1, 1], [0, 0, 0], 0, MS], [C16, 0xff9a4e, [x, top - 11.3, R0 + L - 6], [1.4, 0.1, 1.4], [0, 0, 0], 1, PS]); }
      one(f, p);
    });
    // the wing crossings' parked ships: a long lathed fuselage, canopy, tail fin, three engines, lit ports
    trackGroup.traverse(ship => {
      const g = ship.userData.wingShip; if (!g) return;
      for (const o of [...ship.children]) if (o.geometry && (o.geometry.type === 'CylinderGeometry' || o.geometry.type === 'ConeGeometry' || (o.scale.y > 10))) ship.remove(o); // (keep the wing root that reaches under the crossing)
      const L2 = (g.len + 40) / 2, p = [];
      p.push([hullZ([[0.01, -L2 - 3], [5.4, -L2 - 2.6], [7.2, -L2], [8.6, -L2 * 0.4], [8.8, L2 * 0.4], [8.2, L2], [6.6, L2 + 8], [4, L2 + 15], [1.6, L2 + 19], [0.01, L2 + 20]], 28), c.hull, [0, 0, 0], [1, 0.86, 1], [0, 0, 0], 0, HS]);
      for (const z of [-L2 * 0.6, -L2 * 0.2, L2 * 0.2, L2 * 0.6]) p.push([new T.TorusGeometry(8.75, 0.2, 5, 36), c.dark2, [0, 0, z], [1, 0.86, 1], [0, 0, 0], 0, MS]);
      p.push([SPH, 0x0c1424, [0, 4.6, L2 + 6], [3.2, 2.2, 6.5], [0, 0, 0], 0.2, PS]);
      const fin = wingShape(13, 22, 9, 12, 1.0); fin.rotateZ(Math.PI / 2); p.push([fin, c.hull2, [0, 6.5, -L2 + 18], [1, 1, 1], [0, 0, 0], 0, HS]);
      p.push([B, c.orange, [0, 7.39, 0], [0.5, 0.06, L2 * 1.6], [0, 0, 0], 0, PS]);
      for (const s of [-1, 1]) { portholes(p, s * 8.7, 0.6, -L2 * 0.8, L2 * 0.8, Math.round(L2 / 1.6), c.win); portholes(p, s * 8.4, -2.2, -L2 * 0.8, L2 * 0.8, Math.round(L2 / 2.2), c.warm); }
      for (const [x, y] of [[-3.6, -1], [3.6, -1], [0, 3.2]]) nozzle(p, x, y, -L2 - 2.4, 2.6, -1, 0x6fd6ff);
      one(ship, p);
    });
    // the cargo hauler sailing through the Hauler drop: rounded hull, keel, bow, ribbed sides, engine block
    if (S.hauler) {
      const { g, half, wide } = S.hauler; unshell(g); const p = [];
      p.push([rb(wide, 6, half * 2, 1.4), 0x7a4a33, [0, -3.25, 0], [1, 1, 1], [0, 0, 0], 0, HS], [rb(wide * 0.7, 3, half * 1.8, 1.2), 0x4a3024, [0, -7.4, 0], [1, 1, 1], [0, 0, 0], 0, HS]);
      p.push([hullZ([[wide * 0.5, 0], [wide * 0.48, 3], [wide * 0.36, 7], [wide * 0.14, 10], [0.01, 10.5]], 4), 0x7a4a33, [0, -3.6, half - 0.5], [1, 0.32, 1], [0, 0, Math.PI / 4], 0, HS]);
      for (let z = -half + 3; z < half - 2; z += 4) for (const s of [-1, 1]) p.push([rb(0.5, 5.2, 0.7, 0.15), 0x5a3626, [s * (wide / 2 + 0.15), -3.4, z], [1, 1, 1], [0, 0, 0], 0, PS]);
      for (const s of [-1, 1]) portholes(p, s * (wide / 2 + 0.05), -1.6, -half + 2, half - 2, 12, c.warm);
      p.push([rb(wide * 0.8, 6, 5, 1.2), c.dark2, [0, -4, -half - 2], [1, 1, 1], [0, 0, 0], 0, HS]);
      for (const s of [-1, 1]) nozzle(p, s * wide * 0.28, -4, -half - 4.4, 2, -1, 0x7fd0ff);
      one(g, p);
    }
    // the mothership: a layered saucer with window decks, a command tower, eight arms with pods, a lit bay ring
    if (S.mother) {
      const g = S.mother.g; unshell(g); const p = [];
      p.push([hdLathe([[12, -5.2], [28, -5.0], [44, -3.4], [50, -1.2], [52, 0.6], [50, 2.6], [42, 4.8], [31, 8], [22, 12.5], [15, 15], [7, 16.2], [0.01, 16.4]], 48), c.hull2, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, HS]);
      p.push([hdLathe([[12.2, -5.25], [11.6, -4], [11.6, 3], [0.01, 3]], 32), c.dark, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, MS]); // (the bay's well)
      for (const [r, y] of [[52.1, 0.6], [44.5, 4.4], [31.5, 8], [22.5, 12.4]]) p.push([new T.TorusGeometry(r, 0.35, 6, 64), c.dark2, [0, y, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 0, MS]);
      for (const [r, y, n] of [[49.2, 2.9, 64], [39, 6, 52], [27, 10, 40]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283; if (rnd() < 0.8) p.push([B, rnd() < 0.6 ? c.win : c.warm, [Math.sin(a) * r, y, Math.cos(a) * r], [1.6, 0.6, 0.15], [0, a, 0], 1, PS]); }
      p.push([new T.TorusGeometry(12.4, 0.5, 6, 48), 0xffd23f, [0, -5.25, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 1, PS]);
      p.push([rb(10, 14, 18, 2), c.hull, [0, 21, -10], [1, 1, 1], [0, 0, 0], 0, HS], [rb(12, 3, 10, 1.2), c.dark2, [0, 29, -6], [1, 1, 1], [0, 0, 0], 0, HS], [B, c.win, [0, 29, -1.0], [10.6, 1.0, 0.2], [0, 0, 0], 1, PS], strut([0, 30.5, -8], [0, 42, -8], 0.25), [SPH, c.red, [0, 42.3, -8], [0.7, 0.7, 0.7], [0, 0, 0], 1, PS]);
      for (let a = 0; a < 8; a++) { const ang = a * Math.PI / 4, sx = Math.sin(ang), cz = Math.cos(ang);
        p.push([rb(4, 3, 18, 1), c.dark2, [sx * 58, -1, cz * 58], [1, 1, 1], [0, ang, 0], 0, HS], [hullZ([[0.01, -4], [2.4, -3.4], [3, 0], [2.4, 3.4], [0.01, 4]], 14), c.hull, [sx * 68, -1, cz * 68], [1, 1, 1], [0, ang, 0], 0, HS], [SPH, a % 2 ? c.pink : c.cyan, [sx * 72.2, -1, cz * 72.2], [1.1, 1.1, 1.1], [0, 0, 0], 1, PS]); }
      for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + 0.13, r = 20 + (i % 3) * 7; p.push([rb(3 + (i % 2) * 2, 1.6, 2.4, 0.4), c.dark2, [Math.sin(a) * r, -5.4, Math.cos(a) * r], [1, 1, 1], [0, a, 0], 0, HS]); }
      const o = one(g, p); o.castShadow = true;
    }
    // ships out past the rims: freighters (a spine of container blocks, a bridge, engines) and fighters
    const matSky = lookMatHD({ roughness: 0.45, metalness: 0.6, glowOn: 1, ao: 0, dust: 0, fog: false, envMapIntensity: 1.1 });
    const freighterParts = len => { const p = [], u = len / 100;
      p.push([hullZ([[0.01, -50 * u], [5 * u, -49 * u], [6 * u, -44 * u], [6 * u, 38 * u], [5 * u, 44 * u], [2.5 * u, 49 * u], [0.01, 50 * u]], 16), c.hull2, [0, 0, 0], [1, 1, 1], [0, 0, 0], 0, HS]);
      const cols = [c.rust, c.slate, c.white, c.olive, c.orange, c.hull2];
      for (let i = 0; i < 7; i++) for (const [x, y] of [[0, 8.5], [8.5, 0], [-8.5, 0], [0, -8.5]]) if ((i + x + y) % 3 !== 1 || x === 0) p.push([rb(8 * u, 8 * u, 10 * u, 0.6 * u), cols[(i * 2 + Math.abs(x + y)) % cols.length], [x * u, y * u, (-32 + i * 11) * u], [1, 1, 1], [0, 0, 0], 0, PS]);
      p.push([rb(12 * u, 9 * u, 10 * u, 1.5 * u), c.hull, [0, 9 * u, 42 * u], [1, 1, 1], [0, 0, 0], 0, HS], [B, c.win, [0, 11 * u, 47.1 * u], [10 * u, 1.2 * u, 0.2 * u], [0, 0, 0], 1, PS]);
      for (const [x, y] of [[-4, 0], [4, 0], [0, 4], [0, -4]]) nozzle(p, x * u, y * u, -50 * u, 2.6 * u, -1, 0x7fd0ff);
      for (let i = 0; i < 8; i++) p.push([B, c.pink, [6.05 * u, 0, (-36 + i * 9) * u], [0.1, 0.6 * u, 1.6 * u], [0, 0, 0], 1, PS]);
      // (the kit's ships point along +x: turn the parts round)
      for (const q of p) { const [x, y, z] = q[2]; q[2] = [z, y, -x]; q[4] = [q[4][0], (q[4][1] || 0) + Math.PI / 2, q[4][2]]; }
      return p; };
    const fighterParts = () => { const p = [[hullZ([[0.01, -4], [0.9, -3.6], [1.1, 0], [0.7, 3], [0.01, 5]], 10), c.white, [0, 0, 0], [1, 0.6, 1], [0, 0, 0], 0, HS], [wingShape(4, 5, 1.5, 3.5, 0.2), c.hull2, [0.6, 0, 1.5], [1, 1, 1], [0, 0, 0], 0, HS]];
      const w2 = wingShape(4, 5, 1.5, 3.5, 0.2); w2.scale(-1, 1, 1); p.push([w2, c.hull2, [-0.6, 0, 1.5], [1, 1, 1], [0, 0, 0], 0, HS], [SPH, 0x0c1424, [0, 0.5, 1.6], [0.5, 0.35, 1.2], [0, 0, 0], 0.2, PS]);
      nozzle(p, 0, 0, -4, 0.6, -1, 0x7fd0ff); for (const q of p) { const [x, y, z] = q[2]; q[2] = [z, y, -x]; q[4] = [q[4][0], (q[4][1] || 0) + Math.PI / 2, q[4][2]]; } return p; };
    const reship = (g, parts) => { const kill = []; for (const o of g.children) if (o.isMesh && !o.material.transparent) kill.push(o); for (const o of kill) g.remove(o); const o = new T.Mesh(lookGeo(parts), matSky); o.frustumCulled = false; g.add(o); spNoBend(g); };
    for (const o of S.outside || []) { const kids = o.g.children.filter(k => k.isMesh && !k.material.transparent); if (!kids.length) continue;
      const big = kids[0].scale.x; reship(o.g, big > 20 ? freighterParts(big) : fighterParts()); }
    if (S.sweepShip) reship(S.sweepShip.g, freighterParts(280));
    // the shuttle swarm (they cross the Shuttle run): little lathed shuttles with swept wings
    const shut = lookGeo((() => { const p = [[hullZ([[0.01, -2.6], [0.8, -2.3], [1.0, 0], [0.6, 1.8], [0.01, 2.6]], 12), c.white, [0, 0, 0], [1, 0.7, 1], [0, 0, 0], 0, HS], [SPH, 0x0c1424, [0, 0.4, 0.9], [0.45, 0.3, 0.9], [0, 0, 0], 0.2, PS]];
      for (const s of [-1, 1]) { const w = wingShape(2.4, 2.4, 0.8, 1.6, 0.14); if (s < 0) w.scale(-1, 1, 1); p.push([w, c.pink, [s * 0.5, -0.1, 0.4], [1, 1, 1], [0, 0, 0], 0, PS]); }
      nozzle(p, 0, 0, -2.6, 0.45, -1, 0x9fe8ff); return p; })());
    for (const q of S.shuttles || []) { const kill = q.g.children.filter(k => k.isMesh && !k.material.transparent); for (const k of kill) q.g.remove(k); const o = new T.Mesh(shut, mat); o.castShadow = true; q.g.add(o); }
  }
  // (12-21, Quentin: "the small bridges are quite reflective": the wing crossings, kicker ramps and the hauler's
  // deck were half-metal mirrors of the bright photo sky; now matt plating like the road)
  trackGroup.traverse(o => { const m = o.material; if (!o.isMesh || !m || !m.isMeshStandardMaterial || m.userData.hd || m.userData.spMatt) return;
    if ([0x8c96b4, 0x58607a, 0x4b5165, 0x6d7896].includes(m.color.getHex())) { m.userData.spMatt = true; m.roughness = 0.78; m.metalness = 0.15; m.envMapIntensity = 0.5; m.needsUpdate = true; } });
  // ---------- merge the kit's (and our) small static meshes: far fewer draw calls ----------
  const keep = new Set();
  for (const a of [S.navLights, S.beacons, S.warn, S.swarmWarn]) for (const o of a || []) if (o && o.m) keep.add(o.m);
  const saved = lookMergeStatic(trackGroup, keep);
  L.built = true;
  window.__lookSp = { lists: Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.length])), merged: saved };
}
