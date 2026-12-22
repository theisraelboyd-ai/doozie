// ---------- Weapon polish (Quentin 12-21 evening: "visual passes, polishing... vehicles, weapons" before the kids play) ----------
//   - Big hits shout a comic word: POW! (boxing glove), WHACK! (ram), NEIGH! (buck kick), THUD! (hay bale),
//     BRRRR! (air horn), DING DING! (bell), YOINK! (abducto-beam), BOING! (a car bouncing off a shield)
//   - Boxing glove: a real glove with a thumb, laces and cuff on a scissor arm that folds out and snaps back
//   - Shield: a blue glass bubble with a hexagon pattern that fits the vehicle, and flares when something hits it
//   - Air horn: thin shock-wave ripples you can see through (they were solid white arches)
//   - Abducto-beam: a mother ship hangs over the victim, with rings of light travelling up the beam
//   - Hay bales burst into flying straw; the ram and the flamethrower sit right on every vehicle
//   - Road pickups lie in a soft pool of light and hideouts have a beam that fades out (they were hard white
//     plates and solid yellow cones)
// Words and straw reach joined laptops as weapon moments (38d-weapon-moments.js). TUNING.fx.words = 1 turns the words on.
TUNING.fx.words = 0; // off: Quentin 12-22, "not sure it works"
TUNING_RANGES.fx.words = [0, 1, 1, 'Comic words on big hits (0 = off)'];

// ----- comic words -----
const HIT_WORDS = ['POW!', 'WHACK!', 'THUD!', 'BOING!', 'BRRRR!', 'DING DING!', 'NEIGH!', 'YOINK!'];
const HW_COL = ['#e5262e', '#ff7a1a', '#c98a12', '#1f8fe0', '#e5262e', '#e0a400', '#8a4b22', '#2fa83a'];
const hwTex = [];
function hitWordTex(i) {
  if (hwTex[i]) return hwTex[i];
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 300; const x = cv.getContext('2d');
  const star = (k, col) => { x.fillStyle = col; x.beginPath(); for (let j = 0; j < 28; j++) { const a = j / 28 * PI * 2, r = (j % 2 ? 0.72 : 0.92 + 0.08 * Math.sin(j * 5.3)) * k; x.lineTo(256 + Math.cos(a) * 250 * r, 150 + Math.sin(a) * 144 * r); } x.closePath(); x.fill(); };
  star(1, '#1b1e23'); star(0.95, '#fffdf4'); star(0.86, HW_COL[i]);
  x.translate(256, 156); x.rotate(-0.09); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  const w = HIT_WORDS[i]; x.font = `italic 800 ${w.length > 7 ? 84 : w.length > 5 ? 108 : 130}px "Barlow Condensed", "Arial Black", sans-serif`;
  x.lineWidth = 20; x.strokeStyle = '#1b1e23'; x.strokeText(w, 0, 0); x.fillStyle = '#fffdf4'; x.fillText(w, 0, 0);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return (hwTex[i] = t);
}
WM_NAMES.push('word', 'straw', 'shieldHit');
WM_DO.word = (x, y, z, a) => { // a = word + 10 x the car it belongs to: it rides along over that car
  const i = Math.round(a) % 10, car = cars[Math.floor(Math.round(a) / 10)]; if (!TUNING.fx.words || !HIT_WORDS[i]) return;
  const sp = new T.Sprite(new T.SpriteMaterial({ map: hitWordTex(i), transparent: true, depthTest: false, depthWrite: false })); sp.renderOrder = 9; sp.position.set(x, y, z); scene.add(sp);
  const tilt = (Math.random() - 0.5) * 0.35;
  wmLive({ life: 0.95, tick(u) { // springs up, wobbles, then shrinks away
    const s = u < 0.16 ? 1.25 * (u / 0.16) : u < 0.26 ? 1.25 - 0.25 * ((u - 0.16) / 0.1) : u < 0.8 ? 1 : 1 - (u - 0.8) / 0.2;
    if (car && car.alive && car.mesh.group.visible) { const g = car.mesh.group.position; x = g.x; z = g.z; y = Math.max(g.y + 3.4, y - 0.2); }
    sp.position.set(x, y + u * 1.2, z);
    const d = camera.position.distanceTo(sp.position), w = Math.max(2.2, Math.min(8, d * 0.2)) * Math.max(0.01, s); // about the same size on screen near or far
    sp.scale.set(w, w * 0.586, 1); sp.material.opacity = Math.min(1, Math.max(0, d - 2.5) / 2); sp.material.rotation = tilt + 0.05 * Math.sin(this.t * 40) * (1 - u);
  }, end() { scene.remove(sp); sp.material.dispose(); } });
};
// host: shout a word over a car (at most one per car every 0.7 s)
function hitWord(car, i) {
  if (!TUNING.fx.words || !car || !car.mesh || wmT - (car._hwT ?? -9) < 0.7) return; car._hwT = wmT;
  wmSend('word', car.pos.x, carY(car) + 3.4, car.pos.z, i + 10 * car.i);
}
// flying straw
WM_DO.straw = (x, y, z) => {
  for (let i = 0; i < fxCount(46); i++) { const a = Math.random() * 6.28, s = wmR(2, 11); fxEmit({ kind: 'glow', x, y, z, vx: Math.cos(a) * s, vy: wmR(3, 12), vz: Math.sin(a) * s, grav: -13, drag: 0.35, life: wmR(0.7, 1.5), s0: wmR(0.25, 0.5), s1: 0.2, c0: i % 3 ? 0xe9c45c : 0xb98a2c, c1: 0xcaa040, a0: 1, a1: 0.7 }); }
  for (let i = 0; i < fxCount(9); i++) fxEmit({ kind: 'puff', x, y, z, vx: wmR(-4, 4), vy: wmR(1, 4), vz: wmR(-4, 4), drag: 0.3, life: wmR(0.8, 1.4), s0: 1, s1: 3.6, c0: 0xe6c878, c1: 0xefe0b8, a0: 0.6 });
};
const _wpBale = vBaleBurst;
vBaleBurst = function (s) { if (wmOn()) wmSend('straw', s.x, s.y, s.z); else _wpBale(s); };

// ----- who gets a word: the moves already mark their hits by shoving cars -----
const _wpUse = useItem;
useItem = function (car) {
  const id = car && car.item; if (!id || !settings.weapons) return _wpUse.apply(this, arguments);
  const word = { punch: 0, kick: 6 }[id], hit = [];
  const base = shove; if (word != null) shove = function (o) { hit.push(o); return base.apply(this, arguments); };
  let r; try { r = _wpUse.apply(this, arguments); } finally { if (word != null) shove = base; }
  if (id === 'jack') hitWord(car, 4); else if (id === 'bell') hitWord(car, 5);
  else if (hit.length) hitWord(hit[0], word);
  if (id === 'beam') { const b = vShots.find(s => s.kind === 'beam' && s.owner === car && s.t === 0); if (b) hitWord(b.tgt, 7); }
  return r;
};
const _wpBaleStep = vStepBale;
vStepBale = function (s) {
  const base = shove; let o = null; shove = function (c) { o = c; return base.apply(this, arguments); };
  try { return _wpBaleStep.apply(this, arguments); } finally { shove = base; if (o) hitWord(o, 2); }
};
// the ram: a word when the plough really hits someone (cars' speeds jump apart in collide)
const _wpCollide = collide;
collide = function () {
  const rams = cars.filter(c => c.active && c.alive && c.ram > 0);
  if (!rams.length) return _wpCollide.apply(this, arguments);
  const was = cars.map(c => [c.vel.x, c.vel.y]); const r = _wpCollide.apply(this, arguments);
  for (const o of cars) {
    if (!o.active || !o.alive || o.ram > 0 || Math.hypot(o.vel.x - was[o.i][0], o.vel.y - was[o.i][1]) < 7) continue;
    if (rams.some(c => Math.hypot(c.pos.x - o.pos.x, c.pos.z - o.pos.z) < 6)) hitWord(o, 1);
  }
  return r;
};

// ----- the shield: hexagon glass that fits the vehicle, flares when hit -----
const SHIELD_SIZE = { lorry: 1.55, monster: 1.25, tractor: 1.35, buggy: 1.05, van: 1.1, bike: 0.85, horse: 1, ufo: 1.05 };
const WP_FLARE = []; // { x, y, z, t }: recent hits, newest last
WM_DO.shieldHit = (x, y, z) => {
  WP_FLARE.push({ x, y, z, t: wmT }); if (WP_FLARE.length > 8) WP_FLARE.shift();
  wsRing(x, y, z, 7, 0x6fd0ff, 0xd8f4ff, 0x3cc8ff, true);
  for (let i = 0; i < fxCount(24); i++) { const a = Math.random() * 6.28, b = Math.random() * 1.5, s = wmR(6, 13); fxEmit({ add: true, kind: 'glow', x: x + Math.cos(a) * 2, y: y + 1, z: z + Math.sin(a) * 2, vx: Math.cos(a) * Math.cos(b) * s, vy: Math.sin(b) * s, vz: Math.sin(a) * Math.cos(b) * s, grav: -10, drag: 0.4, life: wmR(0.4, 0.8), s0: 0.45, s1: 0.1, c0: 0xd8f4ff, c1: 0x2a9cff }); }
};
const _wpShieldLook = wsShieldLook;
wsShieldLook = function (m) {
  if (!m || !m.isMesh || m.userData.ws || !TUNING.models.styled) return _wpShieldLook.apply(this, arguments);
  m.userData.ws = true;
  const U = m.userData.wpU = { uFlare: { value: 0 }, uShT: { value: 0 } };
  const mat = new T.MeshBasicMaterial({ color: 0x46b6ff, transparent: true, opacity: m.material.opacity, depthWrite: false });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRim; varying vec3 vShP;').replace('#include <project_vertex>', '#include <project_vertex>\n  vShP = normalize(position); vec3 wsN = normalize(normalMatrix * normal); vRim = 1.0 - abs(dot(wsN, normalize(-mvPosition.xyz)));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying float vRim; varying vec3 vShP; uniform float uFlare, uShT;
      float shHex(vec2 p) { p.x *= 1.1547; p.y += mod(floor(p.x), 2.0) * 0.5; p = abs(mod(p, 1.0) - 0.5); return abs(max(p.x * 1.5 + p.y, p.y * 2.0) - 1.0); }`)
      .replace('#include <opaque_fragment>', `
      float hx = shHex(vec2(atan(vShP.x, vShP.z) * 3.82, asin(clamp(vShP.y, -1.0, 1.0)) * 4.2)); float ln = 1.0 - smoothstep(0.03, 0.11, hx);
      ln *= 1.0 - smoothstep(0.75, 0.95, abs(vShP.y)); // the pattern pinches at the poles
      float band = smoothstep(0.12, 0.0, abs(fract(vShP.y * 0.5 - uShT * 0.45) - 0.5)); // a light sweeping up it
      float al = 0.12 + pow(vRim, 2.2) * 0.95 + ln * (0.22 + 0.5 * band + uFlare * 0.6) + uFlare * 0.45;
      diffuseColor.a = clamp(al * (diffuseColor.a / 0.18), 0.0, 0.95);
      outgoingLight = mix(outgoingLight, vec3(0.86, 0.97, 1.0), clamp(pow(vRim, 4.0) + ln * (0.35 + band * 0.5) + uFlare * 0.7, 0.0, 1.0));
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'wp-shield';
  m.material = mat;
};
const _wpShielded = shielded;
shielded = function (car) { // host: something hit the bubble
  const was = car && car.shield > 0, r = _wpShielded.apply(this, arguments);
  if (was && r) { wmSend('shieldHit', car.pos.x, carY(car) + 1.1, car.pos.z); hitWord(car, 3); }
  return r;
};

// ----- the boxing glove -----
const WP_GLOVE = (() => {
  const g = sbMerge([[sbBox(0.95, 1.05, 1.25, 0.42, 5), 'red', [0.1, 0, 0]], [sbBox(0.62, 0.42, 0.55, 0.2, 4), 'red', [-0.05, 0.42, 0.52], [0.3, 0, 0.2]], [cyl(0.4, 0.42, 20, 0.46), 'white', [-0.55, 0, 0], [0, 0, PI / 2]], [cyl(0.47, 0.09, 20), 'red', [-0.72, 0, 0], [0, 0, PI / 2]],
    [sbBox(0.05, 0.5, 0.04, 0.01), 'white', [0.05, 0.53, -0.1], [PI / 2, 0, PI / 2]], ...[-0.16, 0, 0.16].map(z => [sbBox(0.3, 0.03, 0.04, 0.01), 'white', [-0.12, 0.535, z - 0.1]])]);
  // the scissor arm, one unit long: it stretches with the punch, so the lattice opens out
  const P = [], n = 5;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) for (const z of [-0.09, 0.09]) P.push([sbBar([i / n, s * 0.24, z * s], [(i + 1) / n, -s * 0.24, z * s], 0.045, 6), 'chrome']);
  return { g, arm: sbMerge(P).chrome };
})();
const _wpAtt = makeAttObj;
makeAttObj = function (kind) {
  if ((kind !== 'gloveL' && kind !== 'gloveR') || !TUNING.models.styled) return _wpAtt.apply(this, arguments);
  const g = new T.Group(), sx = kind === 'gloveL' ? 1 : -1;
  const arm = new T.Group(), am = new T.Mesh(WP_GLOVE.arm, WS.chrome); am.scale.x = sx; arm.add(am); g.add(arm);
  const glove = new T.Group(); for (const k in WP_GLOVE.g) { const m = new T.Mesh(WP_GLOVE.g[k], WS[k]); m.castShadow = true; m.scale.x = sx; glove.add(m); } g.add(glove);
  glove.scale.setScalar(1.15); g.userData.arm = arm; g.userData.glove = glove; g.userData.sx = sx;
  return g;
};
// everything bolted to a car sits right on each vehicle: [forward, up] for the ram, [up] for the glove
const ATT_FIT = { ram: { lorry: [0.6, 0], tractor: [1.2, 0], monster: [0.1, 0.75], ufo: [-0.3, 0.75], buggy: [-0.3, 0], horse: [-0.3, 0.1], bike: [-0.6, 0.1] }, glove: { lorry: 0.5, tractor: 0.6, monster: 1.1, ufo: 0.7, horse: 0.4 } };
const _wpAttach = attach;
attach = function (car, kind, on) {
  _wpAttach.apply(this, arguments);
  const m = car['att_' + kind]; if (!m) return;
  const f = fwd(car);
  if (kind === 'ram') { const o = ATT_FIT.ram[car.type]; if (o) { m.position.x += f.x * o[0]; m.position.z += f.z * o[0]; m.position.y += o[1]; } }
  else if (kind === 'flame') {
    if (car.type === 'lorry' && car._va) { // out of the back of the trailer, not into it
      const a = car.h + (car._va.rel || 0); m.position.x += -f.x * 0.6 - Math.sin(a) * 4.9; m.position.z += -f.z * 0.6 - Math.cos(a) * 4.9; m.rotation.y = a;
    } else if (car.type === 'ufo') m.position.y += 0.75;
  } else m.position.y += ATT_FIT.glove[car.type] || 0;
};

// ----- the air horn's ripples and the abducto-beam -----
const WP_WAVE = { // thin bands of light, clear in between
  geo: (() => { const g = new T.RingGeometry(0.42, 1.12, 56, 1, -0.05 * PI, 1.1 * PI), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - 0.42) / 0.7, 0.5); return g; })(),
  tex: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 4; const x = c.getContext('2d'); for (let i = 0; i < 256; i++) { const u = i / 255, a = Math.pow(u, 1.6) * (0.12 + 0.88 * Math.pow(Math.max(0, Math.cos((1 - u) * 18.85)), 3)) * Math.min(1, (1 - u) * 14); x.fillStyle = `rgba(255,255,255,${a})`; x.fillRect(i, 0, 1, 4); } return new T.CanvasTexture(c); })(),
};
const WP_SHIP = (() => sbMerge([
  [new T.LatheGeometry([[0.02, -0.5], [1.6, -0.35], [3.4, 0.2], [3.7, 0.42]].map(([r, y]) => new T.Vector2(r, y)), 40), 'silver'], [new T.LatheGeometry([[3.7, 0.42], [3.2, 0.62], [1.8, 0.95], [0.02, 1.05]].map(([r, y]) => new T.Vector2(r, y)), 40), 'graph'],
  [new T.SphereGeometry(1.25, 24, 10, 0, PI * 2, 0, PI / 2), 'dome', [0, 0.95, 0]], [new T.SphereGeometry(0.5, 16, 12), 'alien', [0, 1.45, 0], [0, 0, 0], [1, 1.15, 1]], ...[-1, 1].map(x => [new T.SphereGeometry(0.17, 10, 8), 'eye', [x * 0.2, 1.5, 0.42], [0, 0, 0], [1, 1.5, 0.6]]),
  ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * PI * 2; return [new T.SphereGeometry(0.17, 8, 6), i % 2 ? 'glowY' : 'glowG', [Math.sin(a) * 3.66, 0.42, Math.cos(a) * 3.66]]; }),
]))();
const WP_SHIPMAT = Object.assign({}, SB_MAT, WS);
const wpBeamTex = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0.35)'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); return new T.CanvasTexture(c); })();
const _wpNetMesh = vNetMesh;
vNetMesh = function (r) {
  if (r === 'wave') return new T.Mesh(WP_WAVE.geo, new T.MeshBasicMaterial({ map: WP_WAVE.tex, color: 0xb4ddff, transparent: true, opacity: 0.95, depthWrite: false, side: T.DoubleSide }));
  if (r === 'beam') {
    const H = 11, m = new T.Mesh(new T.CylinderGeometry(1.5, 2.7, H, 28, 1, true).translate(0, H / 2, 0), new T.MeshBasicMaterial({ map: wpBeamTex, color: 0x5fe84a, transparent: true, opacity: 0.34, depthWrite: false, side: T.DoubleSide }));
    const ship = new T.Group(); ship.position.y = H + 0.4; m.add(ship);
    for (const k in WP_SHIP) ship.add(new T.Mesh(WP_SHIP[k], WP_SHIPMAT[k]));
    const rings = [0, 1, 2].map(() => { const q = new T.Mesh(new T.TorusGeometry(1, 0.07, 6, 36).rotateX(PI / 2), new T.MeshBasicMaterial({ color: 0xc8ffb8, transparent: true, depthWrite: false })); m.add(q); return q; });
    const born = performance.now(); // (moves by itself, so joined laptops see it too)
    m.onBeforeRender = () => { const t = (performance.now() - born) / 1000; ship.rotation.y = t * 1.8; ship.position.y = H + 0.4 + 7 * Math.max(0, 1 - t * 4) + 0.15 * Math.sin(t * 5); rings.forEach((q, i) => { const u = (t * 1.1 + i / 3) % 1; q.position.y = u * H; q.scale.setScalar(2.7 - 1.2 * u); q.material.opacity = 0.9 * Math.sin(u * PI); }); };
    return m;
  }
  return _wpNetMesh.apply(this, arguments);
};

// ----- pickups on the road: a soft pool of light; hideouts: a beam that fades out upwards and at its sides -----
const wpSoft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.65)'); g.addColorStop(0.72, 'rgba(255,255,255,0.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
haloGeo.scale(1.35, 1, 1.35); haloGeo.translate(0, -0.18, 0);
for (const [m, o] of [[haloMat.plain, 0.5], [haloMat.good, 0.8], [superHalo, 0.95]]) { m.map = wpSoft; m.opacity = o; m.needsUpdate = true; }
hideBeamMat.map = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), im = x.createImageData(64, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const u = (i - 31.5) / 32, v = j / 127, k = (j * 64 + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = 255 * Math.pow(Math.max(0, 1 - u * u), 2.5) * Math.pow(v, 1.3); } x.putImageData(im, 0, 0); return new T.CanvasTexture(c); })();
hideBeamMat.side = T.DoubleSide; hideBeamMat.opacity = 0.3; hideBeamMat.needsUpdate = true;
{ // three upright sheets crossed through the middle, in place of the cone
  const sheets = [0, 1, 2].map(i => new T.PlaneGeometry(3, 11).translate(0, 5.5, 0).rotateY(i * PI / 3)), pos = [], nor = [], uv = [], idx = [];
  for (const s of sheets) { const o = pos.length / 3; pos.push(...s.attributes.position.array); nor.push(...s.attributes.normal.array); uv.push(...s.attributes.uv.array); for (const q of s.index.array) idx.push(q + o); s.dispose(); }
  hideBeamGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); hideBeamGeo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); hideBeamGeo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); hideBeamGeo.setIndex(idx); hideBeamGeo.computeBoundingSphere();
}

const _wpFx = updateWeaponFx;
updateWeaponFx = function (dt) {
  const r = _wpFx.apply(this, arguments);
  for (const c of cars) { const m = c.shieldMesh; if (m && m.visible) { m.scale.setScalar(SHIELD_SIZE[c.type] || 1); if (c.type === 'lorry' || c.type === 'monster' || c.type === 'tractor') m.position.y += 0.6; } }
  scene.children.forEach(m => { // every bubble on show, on laptops too: keep its clock going and flare the ones just hit
    const U = m.userData.wpU; if (!U) return; U.uShT.value = wmT; let f = 0;
    for (const q of WP_FLARE) if (Math.hypot(q.x - m.position.x, q.z - m.position.z) < 5) f = Math.max(f, 1 - (wmT - q.t) / 0.4);
    U.uFlare.value = Math.max(0, f);
  });
  return r;
};
window.__weaponPolish = { HIT_WORDS, hitWord: (i, w) => hitWord(cars[i], w), flares: WP_FLARE };
