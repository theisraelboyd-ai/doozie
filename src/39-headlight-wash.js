// ---------- Headlights light the road, not the car in front (visual audit 12-19) ----------
// On night tracks every car has a SpotLight headlight (04-cars.js). The beam is strong enough to light the
// road 40 m ahead, so a car a few metres in front was blown out to a white blob, worst on the new glossy
// stylised paint. Cars and their roof weapons now take only a share of headlight light
// (TUNING.headlights.onCars); the road and scenery still get the full beam. Headlights are the only
// SpotLights in the game, so this touches nothing else. 1 brings back the old look.
TUNING.headlights = { onCars: 0.12 };
TUNING_RANGES.headlights = { onCars: [0, 1, 0.02, 'Headlights on other cars (1 = full)'] };
const HL_WASH = { k: { value: TUNING.headlights.onCars }, done: new WeakSet() };
function hlWashMat(m) {
  if (!m || HL_WASH.done.has(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) return;
  HL_WASH.done.add(m);
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  m.onBeforeCompile = function (sh, r) {
    if (prev) prev.call(this, sh, r);
    sh.uniforms.uHlOnCars = HL_WASH.k;
    sh.fragmentShader = 'uniform float uHlOnCars;\n' + sh.fragmentShader.replace('#include <lights_fragment_begin>',
      T.ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight ); directLight.color *= uHlOnCars;'));
  };
  m.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : '') + '|hlwash'; };
  m.needsUpdate = true;
}
function hlWashGroup(o) { if (o) o.traverse(q => { if (q.isMesh) for (const m of [].concat(q.material)) hlWashMat(m); }); }
// cars are patched when made, and again now and then: wheel models and styled bodies can arrive later
const _hlMake = makeCarMesh;
makeCarMesh = function () { const m = _hlMake.apply(this, arguments); hlWashGroup(m.group); return m; };
for (const c of cars) hlWashGroup(c.mesh.group);
let _hlTick = 0;
const _hlPose = carBodyPose;
carBodyPose = function (c) {
  _hlPose(c);
  HL_WASH.k.value = TUNING.headlights.onCars;
  if (c === cars[0] && ++_hlTick % 60 === 0) for (const d of cars) { hlWashGroup(d.mesh.group); hlWashGroup(d.mount); }
};
window.__hlWash = HL_WASH;
