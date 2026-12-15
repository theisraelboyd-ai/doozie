// ---------- Theme kit: Test Hill ----------
// A plain proving ground for testing driving and the camera, not for racing. The road runs on
// solid walls over a grid floor 12 m below the start line, so you can always read the height:
//   walls are banded every 5 m (white / grey, with a yellow band every 10 m),
//   the floor grid is 10 m squares,
//   each section's name (and its steepest grade) is painted on the road where it starts,
//   brake boards (150 / 100 / 50 m) stand before every hairpin, and the lap distance is painted every 100 m.
const TEST_FLOOR = -12;
function testCanvasTex(w, h, draw, repeat) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
  return t;
}
// a flat mesh lying on the road at sample k, tilted with the slope; text reads upright when driving forwards
function testOnRoad(mesh, k, lat, lift) {
  const fwd = new T.Vector3(TAN[k].x, GRADE[k], TAN[k].z).normalize();
  const x = NRM[k].clone(), zAx = fwd.clone().negate(), y = new T.Vector3().crossVectors(zAx, x).normalize();
  mesh.geometry.rotateX(-Math.PI / 2); // lie flat, top of the text pointing forwards
  mesh.matrixAutoUpdate = false;
  mesh.matrix.makeBasis(x, y, zAx).setPosition(P[k].x + NRM[k].x * lat, P[k].y + lift, P[k].z + NRM[k].z * lat);
  mesh.matrixWorldNeedsUpdate = true;
  return addTo(mesh);
}
KITS.test = function (def) {
  curTrack.fallText = 'fell off the test rig';
  curTrack.sky = { fancy: 0xcfdbe6, simple: 0xbfd2e2, fogNear: 260, fogFar: 700 };
  const cVerge = new T.Color(0x8a9a7b), cNarrow = new T.Color(0xc9a227), cRoad = new T.Color(0x3b3e44);
  const cRed = new T.Color(0xd32f2f), cWhite = new T.Color(0xf2f2f2), cLine = new T.Color(0xe8e8e8), cMud = new T.Color(0x5d4630);
  // how sharp the road bends at each sample (radians per metre), for kerbs
  const bendAt = k => { const a = TAN[(k + N - 3) % N], b = TAN[(k + 3) % N]; return Math.abs(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z)) / (6 * SPACING); };
  ribbon(k => -(ROAD_W + SH[k]), k => ROAD_W + SH[k], 0, k => cVerge.clone().lerp(cNarrow, NARROW[k]));
  ribbon(k => -ROAD_W, k => ROAD_W, 0.03, k => cRoad.clone().lerp(cMud, MUD[k]));
  // red / white kerbs on bends, a plain white edge line on straights
  const kerb = (k, i) => (bendAt(k) > 1 / 70 ? ((i >> 1) % 2 ? cRed : cWhite) : cLine);
  ribbon(k => ROAD_W - 0.9, k => ROAD_W, 0.06, kerb);
  ribbon(k => -ROAD_W, k => -ROAD_W + 0.9, 0.06, kerb);
  ribbon(k => -0.2, k => 0.2, 0.05, (k, i) => ((i >> 2) % 2 ? cRoad : cLine));

  // walls from the verge edge down to the floor, banded by height so altitude is easy to read
  const bandTex = testCanvasTex(16, 256, (c, w, h) => {
    // one texture = 10 m of height: 0-5 m white, 5-10 m grey, a yellow line at 0, 10, 20, 30 m
    c.fillStyle = '#e9e9e4'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#a7abb0'; c.fillRect(0, 0, w, h / 2);
    c.fillStyle = '#f5c518'; c.fillRect(0, h - 10, w, 10);
  }, true);
  const wallMat = new T.MeshStandardMaterial({ map: bandTex, side: T.DoubleSide, roughness: 0.9 });
  for (const sgn of [-1, 1]) {
    const pos = [], uv = [], idx = [];
    let run = 0;
    for (let i = 0; i <= N; i++) {
      const k = i % N, p = P[k], n = NRM[k], w = sgn * (ROAD_W + SH[k]);
      const x = p.x + n.x * w, z = p.z + n.z * w;
      pos.push(x, p.y, z, x, TEST_FLOOR, z);
      uv.push(run / 10, p.y / 10, run / 10, TEST_FLOOR / 10); // bands sit at fixed heights above the start line
      run += SPACING;
      if (i < N) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, wallMat); m.receiveShadow = true; m.castShadow = true; addTo(m);
  }

  // grid floor, 10 m squares
  const gridTex = testCanvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#9fb0a0'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#7b8c7c'; c.lineWidth = 4; c.strokeRect(0, 0, w, h);
  }, true);
  gridTex.repeat.set(300, 300);
  const floor = new T.Mesh(new T.PlaneGeometry(3000, 3000), new T.MeshStandardMaterial({ map: gridTex, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(P[0].x + 100, TEST_FLOOR, P[0].z - 200); floor.receiveShadow = true; addTo(floor);

  // section names painted on the road where each section starts, with its steepest grade
  for (const s of def.sections || []) {
    const k0 = Math.round(s.from * N) % N, k1 = Math.round(s.to * N);
    let g = 0, up = 0;
    for (let k = k0; k < k1; k++) { const v = GRADE[k % N]; if (Math.abs(v) > Math.abs(g)) g = v; }
    up = Math.round(Math.abs(g) * 100);
    const label = up >= 3 ? `${s.name.toUpperCase()} ${g > 0 ? '▲' : '▼'}${up}%` : s.name.toUpperCase();
    const tex = testCanvasTex(1024, 256, (c, w, h) => {
      c.fillStyle = 'rgba(255,255,255,0.92)'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'bold 120px Arial Black, Arial'; c.fillText(label, w / 2, h / 2 + 6, w - 30);
    });
    const m = new T.Mesh(new T.PlaneGeometry(ROAD_W * 2 - 2, (ROAD_W * 2 - 2) / 4), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    testOnRoad(m, (k0 + 4) % N, 0, 0.08);
  }

  // brake boards before every hairpin: 150 / 100 / 50 m, on the outside of the bend
  const boardMat = n => new T.MeshStandardMaterial({ map: testCanvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1b1b1b'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
    c.fillStyle = '#1b1b1b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 60px Arial Black, Arial'; c.fillText(String(n), w / 2, h / 2 + 3);
  }), roughness: 0.6 });
  const boards = { 150: boardMat(150), 100: boardMat(100), 50: boardMat(50) };
  for (const s of def.sections || []) {
    if (!/hairpin|switchback 1|switchback 2/i.test(s.name)) continue;
    const k0 = Math.round(s.from * N);
    // which way the hairpin turns: boards go on the outside
    const a = TAN[k0 % N], b = TAN[(k0 + Math.round(30 / SPACING)) % N], turn = a.x * b.z - a.z * b.x;
    for (const dist of [150, 100, 50]) {
      const k = ((k0 - Math.round(dist / SPACING)) % N + N) % N, lat = (turn > 0 ? -1 : 1) * (ROAD_W + 2.5);
      const p = trackPoint(k, lat), yaw = Math.atan2(TAN[k].x, TAN[k].z) + Math.PI;
      box(p.x, p.y + 1.1, p.z, 0.2, 2.2, 0.2, 0x37474f);
      const m = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), boards[dist]);
      m.position.set(p.x, p.y + 2.8, p.z); m.rotation.y = yaw; m.castShadow = true; addTo(m);
    }
  }
  // the lap distance every 100 m, painted on the verge
  const L = def.length || N * SPACING;
  for (let d = 100; d < L - 50; d += 100) {
    const k = Math.round(d / SPACING) % N;
    const tex = testCanvasTex(128, 64, (c, w, h) => {
      c.fillStyle = '#263238'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'bold 40px Arial'; c.fillText(String(d), w / 2, h / 2 + 2);
    });
    testOnRoad(new T.Mesh(new T.PlaneGeometry(2.4, 1.2), new T.MeshBasicMaterial({ map: tex })), k, -(ROAD_W + SH[k] - 1.4), 0.12);
  }
};
