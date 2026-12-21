// ---------- Car liveries and van detail (Quentin 12-21, after the Showroom) ----------
// "The van is the weakest, it needs a rear window or something. And all the other cars need colour decals or
// multiple shades strips on the body to break it up."
// Liveries are painted by the car's paint shader from where a point sits on the body (car frame, floor at 0,
// nose along +z), so the stripes follow every curve without extra meshes or textures:
//   - racing stripes over the top surfaces (bonnet, roof, boot, wing)
//   - a darker shade of the car's own colour along the lower body, with a thin pin line on top of it
//   - a side flash (a slanted band down each side) on the racer, buggy, monster and van; a two-tone roof on the van
// Stripe colour: off-white on dark paint, graphite on light paint (GOLD). TUNING.livery.on = 0 turns it all off.
// The van also gets rear door windows, door seams and handles, a rear wiper, sliding door lines and a grille.
TUNING.livery = { on: 1, low: 0.36 };
TUNING_RANGES.livery = { on: [0, 1, 1, 'Car liveries: stripes and two-tone paint'], low: [0.2, 0.9, 0.05, 'Livery: how dark the lower body shade is'] };

// per type: stripes [centre offset, half width, from z, to z, lowest y], low [top of the dark band], flash [y at z=0, rise per metre, half width, from z, to z] (null = none)
const LIVERY = {
  classic: { stripe: [0.2, 0.085, -2.4, 2.4, 0], low: 0.56, flash: null },
  racer: { stripe: [0.25, 0.11, -2.5, 2.5, 0], low: 0.47, flash: [0.72, 0.1, 0.055, -1.9, 1.9] },
  buggy: { stripe: [0.17, 0.075, 0.6, 1.9, 0], low: 0.66, flash: [0.98, 0, 0.05, -0.95, 0.75] },
  monster: { stripe: [0.33, 0.12, -2.2, 2.2, 0], low: 1.78, flash: [1.98, -0.12, 0.07, -1.95, 1.95] },
  van: { stripe: [0, 1.2, -2.5, 1.3, 2.2], low: 1.0, flash: [1.33, 0.09, 0.12, -2.3, 1.5] },
};
const LV_VERT_P = 'varying vec3 vLvP;\nvarying vec3 vLvN;\n';
const LV_FRAG = `
float lvBand(float d, float hw) { float aa = max(fwidth(d), 1e-4); return 1.0 - smoothstep(hw - aa, hw + aa, d); }
float lvStep(float edge, float v) { float aa = max(fwidth(v), 1e-4); return smoothstep(edge - aa, edge + aa, v); }`;
function liveryMat(m, type, color) {
  const L = LIVERY[type]; if (!L || m.userData.livery) return;
  const c = new T.Color(color), hsl = {}; c.getHSL(hsl);
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  const stripe = new T.Color(lum > 0.45 ? 0x1b1e23 : 0xf2f1ec);
  const low = new T.Color().setHSL(hsl.h, Math.min(1, hsl.s * 0.95), hsl.l * TUNING.livery.low);
  const flash = type === 'racer' || type === 'buggy' ? new T.Color().setHSL(hsl.h, hsl.s, Math.min(0.85, hsl.l + 0.22)) : stripe.clone();
  const f = L.flash || [0, 0, -1, 0, -1];
  const U = {
    uLvOn: { value: TUNING.livery.on }, uLvS: { value: new T.Vector4(L.stripe[0], L.stripe[1], L.stripe[2], L.stripe[3]) }, uLvSy: { value: L.stripe[4] },
    uLvLow: { value: L.low }, uLvF: { value: new T.Vector4(f[0], f[1], f[2], f[3]) }, uLvFz: { value: f[4] },
    uLvSC: { value: stripe }, uLvLC: { value: low }, uLvFC: { value: flash },
  };
  m.userData.livery = U;
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  m.onBeforeCompile = function (sh, r) {
    if (prev) prev.call(this, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = LV_VERT_P + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLvP = position; vLvN = normal;');
    sh.fragmentShader = LV_VERT_P + 'uniform float uLvOn, uLvSy, uLvLow, uLvFz; uniform vec4 uLvS, uLvF; uniform vec3 uLvSC, uLvLC, uLvFC;' + LV_FRAG + '\n' +
      sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (uLvOn > 0.5) {
        vec3 n = normalize(vLvN), p = vLvP;
        float top = smoothstep(0.3, 0.6, n.y), side = 1.0 - top;
        float lo = side * (1.0 - lvStep(uLvLow, p.y));
        float pin = side * lvBand(abs(p.y - uLvLow - 0.045), 0.018);
        float fl = side * smoothstep(0.3, 0.6, abs(n.x)) * lvBand(abs(p.y - (uLvF.x + uLvF.y * p.z)), uLvF.z) * lvStep(uLvF.w, p.z) * (1.0 - lvStep(uLvFz, p.z));
        float st = top * lvBand(abs(abs(p.x) - uLvS.x), uLvS.y) * lvStep(uLvS.z, p.z) * (1.0 - lvStep(uLvS.w, p.z)) * lvStep(uLvSy, p.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, uLvLC, lo);
        diffuseColor.rgb = mix(diffuseColor.rgb, uLvSC, max(pin, st));
        diffuseColor.rgb = mix(diffuseColor.rgb, uLvFC, fl);
      }`);
  };
  m.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : '') + '|livery'; };
  m.needsUpdate = true;
}
// every stylised body gets its livery as it's fitted (the paint is the one material not shared between cars)
const _lvFit = styledFit;
styledFit = function (g) {
  _lvFit.apply(this, arguments);
  const info = g.userData.styled;
  if (info && info.model && !info.lv) {
    info.lv = true;
    for (const o of info.model.children) if (o.isMesh && !Object.values(SB_MAT).includes(o.material)) liveryMat(o.material, info.type, info.color);
  }
};
let _lvOnWas = TUNING.livery.on;
const _lvPose = carBodyPose;
carBodyPose = function (c) { // the slider works live
  if (_lvOnWas !== TUNING.livery.on) { _lvOnWas = TUNING.livery.on; for (const q of cars) q.mesh.group.traverse(o => { const U = o.material && o.material.userData && o.material.userData.livery; if (U) U.uLvOn.value = TUNING.livery.on; }); }
  _lvPose(c);
};

// ----- the van: rear door windows, door seams, handles, wiper, sliding door lines, grille -----
const _lvVan = STYLED.van.parts;
STYLED.van.parts = function () {
  const P = _lvVan.call(this).filter(p => !(p[1] === 'glass' && p[2] && p[2][2] < -2.3)); // the old thin strip of back window
  for (const x of [-1, 1]) {
    P.push([sbBox(0.86, 0.62, 0.05, 0.06), 'glass', [x * 0.5, 1.78, -2.455]]); // rear door windows
    P.push([sbBox(0.06, 0.2, 0.06, 0.02), 'chrome', [x * 0.1, 1.2, -2.47]]); // door handles
    P.push([new T.BoxGeometry(0.02, 1.62, 0.025), 'trim', [x * 1.062, 1.3, 0.38]]); // sliding door: front edge
    P.push([new T.BoxGeometry(0.02, 1.62, 0.025), 'trim', [x * 1.062, 1.3, -0.95]]); // back edge
    P.push([new T.BoxGeometry(0.02, 0.025, 1.33), 'trim', [x * 1.062, 2.1, -0.285]]); // top edge
    P.push([sbBox(0.04, 0.07, 0.22, 0.02), 'chrome', [x * 1.075, 1.3, 0.2]]); // sliding door handle
    P.push([sbBox(0.05, 0.35, 0.12, 0.02), 'tail', [x * 0.96, 1.75, -2.46]]); // high tail lamps
  }
  P.push([new T.BoxGeometry(0.03, 1.9, 0.03), 'trim', [0, 1.3, -2.455]]); // the split between the back doors
  P.push([sbBar([0.15, 1.52, -2.475], [0.75, 1.9, -2.475], 0.018, 6), 'trim']); // rear wiper
  for (let i = 0; i < 4; i++) P.push([sbBox(1.0, 0.035, 0.04, 0.015), 'chrome', [0, 0.62 + i * 0.065, 2.325]]); // grille bars
  P.push([sbBox(1.3, 0.12, 0.3, 0.04), 'trim', [0, 0.32, -2.55]]); // rear step
  return P;
};
delete SB_GEO.van;
for (const c of cars) styledFit(c.mesh.group); // the four cars made before this file loaded
window.__livery = { LIVERY, mat: liveryMat };

// ----- lobby car pictures: drawn again with the finished cars -----
// (Quentin 12-21: on the title screen the cars "are not rendered properly", wheels missing.) The menu first draws
// its pictures while the game is still loading, before the stylised bodies (38) and the modelled wheels (37, a file
// that arrives a moment later) are fitted, and keeps them. Drop those and draw again now, and once the wheels are in.
function lvRedrawPics() {
  for (const k in carPics) delete carPics[k];
  if (state === 'menu' && typeof buildMenu === 'function') buildMenu();
}
// (43a-car-detail.js draws them once every body is finished)
const lvWheelWait = setInterval(() => { if (CARMOD.wheel && CARMOD.offroad) { clearInterval(lvWheelWait); lvRedrawPics(); } }, 250);
setTimeout(() => clearInterval(lvWheelWait), 60000);
