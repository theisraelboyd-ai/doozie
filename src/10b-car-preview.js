// ---------- Car pictures for the lobby: the real in-game car models, lit like a showroom ----------
// One small offscreen renderer draws each car type in each team colour once and keeps the picture.
// Uses makeCarMesh (04-cars.js), so when the car models change the lobby pictures follow.
const carPics = {};
let carPicR = null, carPicScene = null, carPicCam = null;
function carPicSetup() {
  if (carPicR) return true;
  try {
    const cv = document.createElement('canvas');
    carPicR = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch (e) { carPicR = null; return false; }
  carPicR.setPixelRatio(1); carPicR.setSize(480, 270, false);
  carPicR.setClearColor(0x000000, 0);
  carPicR.toneMapping = T.ACESFilmicToneMapping; carPicR.toneMappingExposure = 1.3;
  carPicR.outputColorSpace = T.SRGBColorSpace;
  carPicScene = new T.Scene();
  // a soft studio for the paint to reflect: dark room, a wide light box overhead and two strip lights
  const studio = new T.Scene();
  studio.add(new T.Mesh(new T.SphereGeometry(20, 24, 12), new T.MeshBasicMaterial({ color: 0x15181d, side: T.BackSide })));
  const panel = (w, h, x, y, z, v) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(v, v, v), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
  panel(16, 6, 0, 14, 0, 2.2); panel(2, 10, -12, 4, 6, 1.4); panel(2, 10, 12, 4, -6, 1.1); panel(10, 1.2, 0, 2, -14, 0.8);
  const pm = new T.PMREMGenerator(carPicR);
  carPicScene.environment = pm.fromScene(studio, 0.03).texture; pm.dispose();
  const key = new T.DirectionalLight(0xfff4e6, 2.8); key.position.set(6, 10, 7); carPicScene.add(key);
  const rim = new T.DirectionalLight(0xc8d8ff, 1.4); rim.position.set(-6, 4, -7); carPicScene.add(rim);
  carPicScene.add(new T.HemisphereLight(0xdde6f0, 0x3a3d44, 1.1));
  const fill = new T.DirectionalLight(0xffffff, 0.9); fill.position.set(-5, 2, 6); carPicScene.add(fill);
  carPicCam = new T.PerspectiveCamera(26, 480 / 270, 0.1, 100);
  return true;
}
// While the page loads the menu shows icons and only notes which pictures it wants. They used to be drawn on the
// spot, three times over (bare bodies, finished bodies, wheels in), which held the page up for seconds, on a
// helicopter rider's phone too. carPicsStart (43-car-livery.js calls it once the wheels are in) draws them one per
// tick with the game already running, then shows them.
const carPicQ = { on: false, want: new Map(), run: 0 };
let carPicOld = []; // the last car's own paints: let go only after the next car is drawn, so its shaders are reused
function carPicsStart() {
  if (URLQ.has('chopper')) return; // riders never see the lobby cards
  for (const k in carPics) delete carPics[k];
  const list = [...carPicQ.want.values()], run = ++carPicQ.run; // a newer start replaces one still going
  const next = () => {
    if (run !== carPicQ.run) return;
    const q = list.shift();
    if (q) { if (state === 'menu') carPicDraw(...q); setTimeout(next, 0); return; }
    carPicQ.on = true; if (state === 'menu') buildMenu();
  };
  setTimeout(next, 0);
}
// a picture (data URL) of car type `type` in colour index `ci`; '' while loading or if WebGL isn't available
function carPic(type, ci) {
  const key = type + ':' + COLORS[ci].hex;
  if (!carPicQ.on) { carPicQ.want.set(ci, [type, ci]); return carPics[key] || ''; }
  return key in carPics ? carPics[key] : carPicDraw(type, ci);
}
function carPicDraw(type, ci) {
  const key = type + ':' + COLORS[ci].hex;
  if (!carPicSetup()) return (carPics[key] = '');
  const unknown = type === 'random' || !CAR_TYPES[type];
  let m;
  try { m = makeCarMesh(unknown ? 0x2a2e35 : COLORS[ci].hex, unknown ? 'classic' : type); } catch (e) { return (carPics[key] = ''); }
  const g = m.group; g.rotation.y = 0.85;
  if (g.userData.headlight) g.userData.headlight.visible = false;
  carPicScene.add(g, m.shadow); m.shadow.material.opacity = 0.45;
  // frame the car whatever its size (the monster truck is much taller)
  const box = new T.Box3().setFromObject(g), c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3());
  const r = Math.max(s.x, s.y * 1.25, s.z) * 0.5;
  const dist = r / Math.sin(T.MathUtils.degToRad(carPicCam.fov * 0.5)) * 0.78;
  const dir = new T.Vector3(0.1, 0.3, 1).normalize();
  carPicCam.position.copy(c).addScaledVector(dir, dist); carPicCam.lookAt(c.x, c.y - s.y * 0.06, c.z);
  carPicR.render(carPicScene, carPicCam);
  let url = '';
  try { url = carPicR.domElement.toDataURL('image/png'); } catch (e) {}
  carPicScene.remove(g, m.shadow);
  // materials every car shares (chrome, glass, tyres...) stay: throwing them away made each picture, and the race
  // itself, build the same shaders again
  const shared = new Set(cars.flatMap(c => { const l = []; c.mesh.group.traverse(o => { if (o.material) l.push(o.material); }); return l; }).concat(Object.values(SB_MAT)));
  const own = new Set([m.shadow.material, m.ring.material]);
  g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !shared.has(o.material)) own.add(o.material); });
  m.shadow.geometry.dispose(); m.ring.geometry.dispose();
  for (const q of carPicOld) q.dispose(); carPicOld = [...own];
  return (carPics[key] = url);
}
// the car's handling as four short bars (0..1), from CAR_TYPES
function carStatBars(ct) {
  if (!ct || ct.top == null) return '';
  const n = (v, lo, hi) => Math.max(0.12, Math.min(1, (v - lo) / (hi - lo) * 0.85 + 0.15));
  const rows = [['Speed', n(ct.top, 0.86, 1.12)], ['Accel', n(ct.acc, 0.85, 1.22)], ['Grip', n(ct.grip, 0.8, 1.14)], ['Weight', n(ct.mass, 0.7, 1.8)]];
  return rows.map(([l, v]) => `<div class="st-stat"><span>${l}</span><i><b style="width:${Math.round(v * 100)}%"></b></i></div>`).join('');
}
// a card being changed from a controller (A on the card): up / down picks a line, left / right changes it.
// row = the line's id (cardRows, 10c-players.js); drv = the driver being pointed at, not yet chosen
const padPick = { slot: -1, pad: -1, row: '', drv: null };
