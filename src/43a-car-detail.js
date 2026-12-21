// ---------- Car detail pass (Quentin 12-21 evening: "visual passes, polishing... vehicles, weapons" before the kids play) ----------
//   - Windows, chrome and the spaceship's belly mirror a simple sky and ground (sbFakeSky). On tracks with no
//     sky reflections, and at night, they used to be flat black.
//   - A helmeted driver sits behind the wheel of every car: you see them through the windows, and in the open buggy.
//   - Proper headlamps with bezels (they were buried in the noses), grilles, door lines, scoops, rear louvres.
//   - Race numbers on the doors, UK yellow number plates, a sign-written van and "How's my driving?" on the back
//     of the van and the lorry (the bit players look at most).
//   - The monster truck gets real wheel arches, exhaust stacks and hot-rod flames instead of black planks.
// Loads after 43-vehicles.js (it uses that file's materials and vDriver) and rebuilds the cars already made.

// ----- a cheap mirrored sky for shiny parts -----
const SB_SKY = { value: 1 }; // turned down when the track has a real reflection map
function sbFakeSky(m, k, tint) {
  if (!m || m.userData.fsky) return; m.userData.fsky = true;
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey, U = { uFsK: { value: k }, uFsOn: SB_SKY, uFsTint: { value: tint ? 1 : 0 } };
  m.onBeforeCompile = function (sh, r) {
    if (prev) prev.call(this, sh, r);
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = 'uniform float uFsK, uFsOn, uFsTint;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `{
      vec3 fsV = normalize(vViewPosition), fsR = inverseTransformDirection(reflect(-fsV, normal), viewMatrix);
      float fsUp = smoothstep(-0.05, 0.07, fsR.y), fsF = mix(uFsTint > 0.5 ? 0.75 : 0.32, 1.0, pow(1.0 - clamp(dot(fsV, normal), 0.0, 1.0), 3.0));
      vec3 fsSky = mix(vec3(1.0, 0.98, 0.94), vec3(0.42, 0.62, 0.95), smoothstep(0.0, 0.75, fsR.y)), fsC = irradiance * 0.36 * mix(vec3(0.2, 0.18, 0.16) * (1.0 + uFsTint * 1.6), fsSky, fsUp);
      outgoingLight += fsC * mix(vec3(1.0), diffuseColor.rgb, uFsTint) * (fsF * uFsK * uFsOn);
      float fsPk = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); outgoingLight *= min(1.0, 1.6 / max(fsPk, 1e-3)); // a glint, not a white blob, under Fancy's bloom
    }
    #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : '') + '|fsky'; };
  m.needsUpdate = true;
}
// see-through car windows: dark enough to look like glass, clear enough to see the driver
SB_MAT.cabin = new T.MeshPhysicalMaterial({ color: 0x18242e, metalness: 0.1, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.52, depthWrite: false });
SB_MAT.flameY = new T.MeshPhysicalMaterial({ color: 0xffb31a, roughness: 0.35, clearcoat: 1 });
for (const [k, s, tint] of [['glass', 1.1, 0], ['cabin', 1.1, 0], ['tint', 0.8, 0], ['lens', 1, 0], ['eye', 0.9, 0], ['chrome', 0.9, 1], ['silver', 0.8, 1], ['gold', 0.8, 1]]) sbFakeSky(SB_MAT[k], s, tint);

// ----- decals: one picture per car colour (number, plate, van sign, "how's my driving"), one draw per car -----
const CD_RECT = { num: [0, 0, 256, 256], plate: [256, 0, 512, 112], drive: [256, 112, 512, 144], sign: [0, 256, 1024, 256] };
const CD_NUM = [7, 22, 46, 88, 3, 64, 99, 5];
const cdTex = new Map();
function cdDraw(cv, color) {
  const x = cv.getContext('2d'), ci = COLORS.findIndex(c => c.hex === color);
  const F = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
  x.clearRect(0, 0, 1024, 512); x.textAlign = 'center'; x.textBaseline = 'middle';
  // race number in a white roundel
  x.fillStyle = '#f6f5f0'; x.beginPath(); x.arc(128, 128, 120, 0, 7); x.fill();
  x.lineWidth = 10; x.strokeStyle = '#1b1e23'; x.beginPath(); x.arc(128, 128, 108, 0, 7); x.stroke();
  x.fillStyle = '#1b1e23'; x.font = `italic 800 168px ${F}`; x.fillText(String(CD_NUM[(ci < 0 ? 0 : ci) % CD_NUM.length]), 122, 138);
  // UK rear number plate
  x.fillStyle = '#ffd21f'; x.beginPath(); x.roundRect(258, 2, 508, 108, 16); x.fill(); x.lineWidth = 5; x.strokeStyle = '#1b1e23'; x.stroke();
  x.fillStyle = '#14161a'; x.font = `700 104px ${F}`; x.fillText(['D00 ZIE', 'V3R1 FST', 'L4T3 AGN', 'B1G BNG'][(ci < 0 ? 0 : ci) % 4], 512, 62);
  // how's my driving
  x.fillStyle = '#f6f5f0'; x.beginPath(); x.roundRect(258, 114, 508, 138, 12); x.fill();
  x.fillStyle = '#c4161c'; x.font = `italic 800 72px ${F}`; x.fillText("HOW'S MY DRIVING?", 512, 160);
  x.fillStyle = '#1b1e23'; x.font = `700 42px ${F}`; x.fillText('CALL 0800 DOOZIE (NOBODY WILL ANSWER)', 512, 220, 480);
  // the van's side
  const c = new T.Color(color), dark = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 0.45;
  x.fillStyle = dark ? '#1b1e23' : '#f6f5f0';
  x.font = `italic 800 168px ${F}`; x.fillText('DOOZIE! DELIVERIES', 512, 340, 1010);
  x.font = `600 58px ${F}`; x.fillText('PROBABLY NOT BROKEN', 512, 462, 1000);
}
function cdMat(color) {
  let m = cdTex.get(color); if (m) return m;
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; cdDraw(cv, color);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  // the menu font may still be loading: draw again once it's in
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { cdDraw(cv, color); t.needsUpdate = true; });
  m = new T.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  cdTex.set(color, m); return m;
}
// flat pictures on the body: [which, width, height, [x, y, z], turn about y, tilt about x]
function cdGeo(list) {
  const pos = [], nor = [], uv = [], v = new T.Vector3(), n = new T.Vector3(), e = new T.Euler(0, 0, 0, 'YXZ');
  for (const [key, w, h, at, ry = 0, rx = 0] of list) {
    const [px, py, pw, ph] = CD_RECT[key]; e.set(rx, ry, 0); n.set(0, 0, 1).applyEuler(e);
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      v.set((a - 0.5) * w, (b - 0.5) * h, 0).applyEuler(e); pos.push(v.x + at[0], v.y + at[1], v.z + at[2]); nor.push(n.x, n.y, n.z);
      uv.push((px + a * pw) / 1024, 1 - (py + (1 - b) * ph) / 512);
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return g;
}
const cdSides = (key, w, h, x, y, z) => [-1, 1].map(s => [key, w, h, [s * x, y, z], s * PI / 2]);
const CAR_DECALS = {
  classic: [...cdSides('num', 0.5, 0.5, 0.988, 0.71, -0.05), ['plate', 0.56, 0.125, [0, 0.6, -2.325], PI]],
  racer: [...cdSides('num', 0.4, 0.4, 1.03, 0.71, 0.32), ['plate', 0.5, 0.11, [0, 0.72, -2.385], PI]],
  buggy: [...cdSides('num', 0.42, 0.42, 1.04, 0.9, -0.05), ['plate', 0.46, 0.1, [0, 0.66, -1.845], PI]],
  monster: [...cdSides('num', 0.52, 0.52, 1.06, 1.86, 0), ['plate', 0.6, 0.13, [0, 1.8, -2.135], PI]],
  van: [...cdSides('sign', 1.9, 0.46, 1.076, 1.33, -1.05), ['plate', 0.56, 0.125, [0, 0.72, -2.475], PI], ['drive', 0.8, 0.225, [-0.55, 0.92, -2.468], PI]],
  tractor: [['plate', 0.56, 0.125, [0, 1.3, -1.5], PI]],
};

// ----- parts added to each car -----
function cdLamp(P, x, y, z, w, h, r = 0) { // a rectangular lamp unit: dark bezel, two bright lenses
  P.push([sbBox(w, h, 0.1, 0.03), 'trim', [x, y, z], [r, 0, 0]]);
  for (const s of [-1, 1]) P.push([vCyl(h * 0.36, 0.05, 16), 'head', [x + s * w * 0.24, y, z + 0.045], XR]);
}
// a flat side outline seen from the side: seams and handles on a door between z0 and z1
function cdDoor(P, x, z0, z1, y0, y1) {
  for (const s of [-1, 1]) {
    for (const z of [z0, z1]) P.push([new T.BoxGeometry(0.014, y1 - y0, 0.02), 'trim', [s * x, (y0 + y1) / 2, z]]);
    P.push([sbBox(0.04, 0.045, 0.17, 0.015), 'chrome', [s * (x + 0.012), y1 - 0.09, Math.min(z0, z1) + 0.17]]);
  }
}
const helmet = (P, x, y, z) => { // a full-face race helmet over vDriver's head
  P.push([new T.SphereGeometry(0.2, 20, 14), 'paint', [x, y, z], [0, 0, 0], [0.95, 1.05, 1.08]], [sbBox(0.28, 0.12, 0.12, 0.05), 'eye', [x, y + 0.02, z + 0.15]], [sbBox(0.05, 0.03, 0.36, 0.01), 'white', [x, y + 0.2, z - 0.02]]);
};
const _cdParts = {};
function cdExtend(type, fn) { const old = STYLED[type].parts; _cdParts[type] = old; STYLED[type].parts = function () { return fn(old.call(this)); }; delete SB_GEO[type]; }
const isPart = (p, key, test) => p[1] === key && p[2] && test(p[2]);
const seeThrough = P => { for (const p of P) if (p[1] === 'glass') p[1] = 'cabin'; return P; };

cdExtend('classic', P => {
  P = seeThrough(P.filter(p => !isPart(p, 'head', v => v[2] > 2) && !isPart(p, 'white', v => Math.abs(v[0]) > 0.95) && !isPart(p, 'trim', v => v[1] === 0.6)));
  P.push([sbBox(1.44, 0.04, 2.0, 0.02), 'trim', [0, 0.985, -0.08]]); // the inside, below the windows
  for (const x of [-0.36, 0.36]) P.push([sbBox(0.44, 0.44, 0.14, 0.06), 'trim', [x, 1.13, -0.36], [-0.12, 0, 0]]); // front seats
  vDriver(P, -0.36, 0.5, -0.12, { top: 'white' }); helmet(P, -0.36, 1.32, -0.09);
  for (const s of [-1, 1]) { cdLamp(P, s * 0.68, 0.68, 2.3, 0.46, 0.2); P.push([sbBox(0.16, 0.08, 0.05, 0.02), 'amber', [s * 0.68, 0.5, 2.31]], [sbBox(0.05, 0.1, 2.0, 0.03), 'trim', [s * 0.97, 0.32, 0.02]]); }
  P.push([sbBox(0.8, 0.2, 0.08, 0.03), 'trim', [0, 0.67, 2.3]], [sbBox(0.86, 0.03, 0.09, 0.012), 'chrome', [0, 0.78, 2.3]]);
  for (let i = 0; i < 3; i++) P.push([sbBox(0.76, 0.018, 0.05, 0.008), 'chrome', [0, 0.61 + i * 0.05, 2.33]]);
  cdDoor(P, 0.982, 0.62, -0.62, 0.4, 0.94);
  P.push([sbBox(0.52, 0.12, 0.62, 0.05), 'paint', [0, 1.0, 1.2], [0.06, 0, 0]], [sbBox(0.44, 0.07, 0.04, 0.02), 'trim', [0, 1.0, 1.51]]); // bonnet scoop
  return P;
});
cdExtend('racer', P => {
  P = seeThrough(P.filter(p => !isPart(p, 'head', v => v[2] > 2)));
  P.push([sbBox(1.26, 0.04, 1.75, 0.02), 'trim', [0, 1.0, -0.06], [0.05, 0, 0]]);
  vDriver(P, -0.3, 0.26, -0.2, { top: 'white' }); helmet(P, -0.3, 1.1, -0.17);
  for (const s of [-1, 1]) {
    P.push([sbBox(0.5, 0.06, 0.34, 0.025), 'trim', [s * 0.68, 0.73, 2.12], [0.606, 0, s * -0.02]], [sbBox(0.4, 0.05, 0.12, 0.02), 'head', [s * 0.68, 0.745, 2.16], [0.606, 0, 0]], [sbBox(0.4, 0.05, 0.05, 0.02), 'head', [s * 0.68, 0.83, 2.04], [0.606, 0, 0]]);
    P.push([sbBox(0.3, 0.03, 0.22, 0.012), 'trim', [s * 0.92, 0.42, 2.26], [-0.2, 0, s * 0.15]], [sbBox(0.06, 0.12, 1.8, 0.03), 'trim', [s * 1.02, 0.26, 0.05]]); // canards, skirts
    P.push([sbBox(0.3, 0.03, 0.42, 0.012), 'trim', [s * 0.5, 1.045, 1.25], [0.02, 0, 0]]); // bonnet vents
  }
  for (const s of [-1, 1]) P.push([sbBar([s * 0.64, 0.95, 0.9], [s * 0.64, 1.36, 0.14], 0.045, 8), 'paint'], [sbBar([s * 0.64, 1.04, -1.02], [s * 0.64, 1.36, -0.45], 0.045, 8), 'paint']); // roof pillars
  for (let i = 0; i < 4; i++) P.push([sbBox(1.15, 0.035, 0.1, 0.015), 'trim', [0, 1.135, -1.15 - i * 0.17], [-0.35, 0, 0]]); // engine cover louvres
  P.push([sbBox(1.1, 0.12, 0.05, 0.03), 'trim', [0, 0.34, 2.37]]); // front intake
  cdDoor(P, 1.022, 0.62, -0.05, 0.36, 0.94);
  return P;
});
cdExtend('buggy', P => {
  vDriver(P, -0.32, 0.9, -0.35, { top: 'paint', legs: 'denim' }); helmet(P, -0.32, 1.72, -0.32);
  // the co-driver is a teddy bear
  P.push([new T.SphereGeometry(0.2, 14, 10), 'leather', [0.32, 1.32, -0.28], [0, 0, 0], [1, 1.2, 0.9]], [new T.SphereGeometry(0.17, 14, 10), 'leather', [0.32, 1.66, -0.26]], [new T.SphereGeometry(0.08, 10, 8), 'bread', [0.32, 1.62, -0.12]], [new T.SphereGeometry(0.03, 6, 4), 'eye', [0.32, 1.64, -0.045]]);
  for (const s of [-1, 1]) {
    P.push([new T.SphereGeometry(0.065, 8, 6), 'leather', [0.32 + s * 0.13, 1.8, -0.27]], [new T.SphereGeometry(0.022, 6, 4), 'eye', [0.32 + s * 0.065, 1.7, -0.1]], [sbBar([0.32 + s * 0.16, 1.4, -0.22], [0.32 + s * 0.22, 1.25, -0.02], 0.055, 8), 'leather']);
    P.push([sbBar([s * 0.6, 0.62, 1.25], [s * 0.95, 0.46, 1.25], 0.055, 8), 'trim'], [sbBar([s * 0.55, 1.05, 1.1], [s * 0.88, 0.55, 1.25], 0.05, 8), 'yellowRim']); // front arms and shocks
    for (let i = 0; i < 4; i++) { const u = 0.2 + i * 0.2; P.push([new T.TorusGeometry(0.08, 0.02, 6, 12), 'chrome', [s * (0.55 + 0.33 * u), 1.05 - 0.5 * u, 1.1 + 0.15 * u], [PI / 2, s * 0.55, 0]]); }
    cdLamp(P, s * 0.42, 0.78, 1.76, 0.3, 0.2);
  }
  P.push([sbBar([0.62, 1.0, -1.6], [0.62, 3.3, -1.95], 0.018, 6), 'trim'], [sideBody(s => { s.moveTo(0, 0); s.lineTo(-0.55, 0.16); s.lineTo(0, 0.34); s.lineTo(0, 0); }, 0.03, 0.01), 'yellowRim', [0.62, 2.95, -1.93]]); // whip aerial and flag
  return P;
});
// a wheel arch seen from the side: a curved strip of bodywork round the top of a tyre
const cdArchGeo = (r, t, w) => sideBody(s => { const a = 0.32; s.moveTo(Math.cos(a) * r, Math.sin(a) * r); s.absarc(0, 0, r, a, PI - a, false); s.lineTo(-Math.cos(a) * (r + t), Math.sin(a) * (r + t)); s.absarc(0, 0, r + t, PI - a, a, true); s.lineTo(Math.cos(a) * r, Math.sin(a) * r); }, w, 0.03, 24);
cdExtend('monster', P => {
  const L = 1.15;
  P = seeThrough(P.filter(p => !isPart(p, 'trim', v => v[1] === 2.08) && !isPart(p, 'white', v => Math.abs(v[0]) === 1.06) && !isPart(p, 'head', v => v[2] === 2.02)));
  P.push([sbBox(1.76, 0.04, 1.15, 0.02), 'trim', [0, 1.03 + L, 0.1]]);
  vDriver(P, -0.45, 1.72, -0.05, { top: 'white' }); helmet(P, -0.45, 2.54, -0.02);
  for (const s of [-1, 1]) {
    for (const z of [-1.3, 1.3]) {
      P.push([cdArchGeo(1.1, 0.05, 0.78), 'paint', [s * 1.34, 1.0, z]]);
      for (let i = 0; i < 5; i++) { const u = 0.1 + i * 0.2; P.push([new T.TorusGeometry(0.14, 0.03, 6, 14), 'yellowRim', [s * (0.55 + 0.5 * u), 1.7 - 0.55 * u, z * (0.85 + 0.15 * u)], [PI / 2, s * 0.7, 0]]); } // coil springs
    }
    cdLamp(P, s * 0.74, 0.8 + L, 2.05, 0.46, 0.28);
    P.push([sbBar([s * 0.98, 0.95 + L, -0.72], [s * 0.98, 2.15 + L, -0.78], 0.075, 14), 'chrome'], [vCyl(0.085, 0.1, 14), 'trim', [s * 0.98, 2.18 + L, -0.78]]); // stacks
  }
  for (let i = 0; i < 4; i++) P.push([sbBox(1.0, 0.03, 0.05, 0.012), 'chrome', [0, 0.69 + L + i * 0.065, 2.1]]);
  for (const s of [-1, 1]) for (const [a, b] of [[[0.72, 1.0], [0.36, 1.72]], [[-0.44, 1.0], [-0.38, 1.72]]]) P.push([sbBar([s * 0.88, a[1] + L, a[0]], [s * 0.88, b[1] + L, b[0]], 0.06, 8), 'paint']); // roof pillars
  P.push([sbBox(1.0, 0.36, 0.7, 0.1), 'chrome', [0, 1.12 + L, 1.25]], [sbBox(0.8, 0.12, 0.05, 0.03), 'trim', [0, 1.18 + L, 1.61]]); // blower through the bonnet
  return P;
});
cdExtend('van', P => {
  P = P.filter(p => !isPart(p, 'white', v => Math.abs(v[0]) === 1.065) && !isPart(p, 'head', v => v[2] === 2.25));
  for (const s of [-1, 1]) {
    cdLamp(P, s * 0.74, 1.0, 2.33, 0.5, 0.26);
    P.push([sbBox(0.14, 0.12, 0.06, 0.03), 'amber', [s * 0.9, 0.78, 2.33]], [sbBar([s * 0.15, 1.42, 1.76], [s * 0.7, 1.66, 1.63], 0.016, 4), 'trim']); // indicators, wipers
  }
  P.push([sbBox(0.05, 0.86, 0.05, 0.02), 'paint', [0, 1.79, 1.56], [-0.51, 0, 0]]); // split screen
  return P;
});
cdExtend('tractor', P => {
  P.push([sbBar([-0.75, 0.98, -0.85], [0.75, 0.98, -0.85], 0.13, 12), 'trim'], [sbBox(0.6, 0.5, 0.5, 0.08), 'trim', [0, 0.98, -1.2]], [sbBar([0, 0.8, -1.35], [0, 0.55, -1.75], 0.07, 8), 'trim'], [vCyl(0.09, 0.12, 12), 'chrome', [0, 0.66, -1.72]]); // axle, gearbox and tow hitch
  return P;
});

// paint schemes: the van's sign replaces its stripe, the monster truck gets flames
LIVERY.van.flash = null; LIVERY.van.stripe[4] = 2.2;
LIVERY.monster.flash = null; LIVERY.monster.stripe[0] = 9; LIVERY.monster.flames = 1;
const _cdLivery = liveryMat;
liveryMat = function (m, type, color) {
  const had = m.userData.livery; _cdLivery.apply(this, arguments);
  if (had || !LIVERY[type] || !LIVERY[type].flames) return;
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey, c = new T.Color(color), yellow = c.r > 0.6 && c.g > 0.35;
  const U = { uFlA: { value: new T.Color(yellow ? 0xd8262e : 0xffc21a) }, uFlB: { value: new T.Color(yellow ? 0x7a0f14 : 0xff6a1a) } };
  m.onBeforeCompile = function (sh, r) { // tongues of flame lick back from the nose along the bonnet and sides
    prev.call(this, sh, r); Object.assign(sh.uniforms, U);
    sh.fragmentShader = 'uniform vec3 uFlA, uFlB;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', `
      if (uLvOn > 0.5 && vLvP.y > 1.5) {
        float across = abs(normalize(vLvN).y) > 0.5 ? abs(vLvP.x) * 1.15 + 0.12 : (vLvP.y - 1.5) * 1.15;
        float w = across * 4.2 + 0.22 * sin(vLvP.z * 3.6), tip = pow(abs(fract(w) - 0.5) * 2.0, 0.7), len = 1.35 + 0.75 * sin(floor(w) * 2.4 + 1.0);
        float edge = vLvP.z - (1.75 - len * (1.0 - tip)); float aa = max(fwidth(vLvP.z), 0.004) * 1.5;
        float inA = smoothstep(-aa, aa, edge), inB = smoothstep(-aa, aa, edge - 0.1);
        diffuseColor.rgb = mix(diffuseColor.rgb, uFlB, inA); diffuseColor.rgb = mix(diffuseColor.rgb, mix(uFlA, uFlB, smoothstep(0.9, -0.3, vLvP.z)), inB);
      }
      #include <roughnessmap_fragment>`);
  };
  m.customProgramCacheKey = function () { return prevKey.call(this) + '|flames'; };
  m.needsUpdate = true;
};

// ----- fitting: decals go on with the body -----
const _cdFit = styledFit;
styledFit = function (g) {
  _cdFit.apply(this, arguments);
  const info = g.userData.styled; if (!info || !info.model || info.cd) return;
  info.cd = true;
  if (CAR_DECALS[info.type]) { const d = new T.Mesh(cdGeo(CAR_DECALS[info.type]), cdMat(info.color)); d.renderOrder = 1; info.model.add(d); }
  if (info.type === 'lorry' && info.rig) { // the back doors, and the roof the chase camera looks down on
    const d = new T.Mesh(cdGeo([['drive', 1.9, 0.54, [0, 1.75, -6.83], PI], ['plate', 0.6, 0.13, [0, 0.62, -6.79], PI], ['num', 1.7, 1.7, [0, 3.665, -5.2], PI, -PI / 2], ['num', 1.3, 1.3, [0, 2.75, -6.83], PI]]), cdMat(info.color));
    d.renderOrder = 1; info.rig.trailer.add(d);
  }
};
for (const c of cars) { // the cars made before this file loaded: build them again
  const g = c.mesh.group, info = g.userData.styled; if (!info || g.userData.mat) continue;
  if (info.model) { info.model.removeFromParent(); info.model = null; info.lv = info.cd = false; info.rig = null; }
  styledFit(g);
}
const _cdPose = carBodyPose;
carBodyPose = function (c) { if (c === cars[0]) SB_SKY.value = scene.environment ? 0.3 : 1; _cdPose(c); };
lvRedrawPics();
window.__carDetail = { CAR_DECALS, sky: SB_SKY };
