// ---------- Real car models: wheels first (Quentin 12-19: "a model pass on the cars ... and the weapons") ----------
// Every car's plain cylinder wheels become a modelled wheel (docs/models/cars/wheel.glb: tyre with tread
// and sidewall, five-spoke alloy rim, brake disc and red calliper; buggy and monster get the chunky
// off-road tyre), and the wheels now roll with the car's speed. Until the model has loaded, or with
// TUNING.models.wheels at 0, the old cylinders stay. Front wheels still steer (09b-body.js turns
// g.userData.front). Car bodies follow once the Tripo pilot arrives.
TUNING.models.wheels = 1;
TUNING_RANGES.models.wheels = [0, 1, 1, 'Modelled wheels (0 = old)'];
const CARMOD = { groups: new Set(), wheel: null, offroad: null };
const _cmOffroad = { buggy: 1, monster: 1 };

// find the old wheels (tyre + hub cylinders sitting on the car group) and give each a holder to hang a model on
function carWheelSlots(g, type) {
  if (g.userData.wheelSlots) return g.userData.wheelSlots;
  const cyl = g.children.filter(o => o.isMesh && o.geometry && o.geometry.type === 'CylinderGeometry');
  const slots = [];
  for (const t of cyl) {
    const p = t.geometry.parameters;
    const hub = cyl.find(h => h !== t && h.position.distanceTo(t.position) < 1e-3 && h.geometry.parameters.radiusTop < p.radiusTop);
    if (!hub) continue; // this one is a hub
    const hold = new T.Group(); hold.rotation.order = 'YXZ'; hold.position.copy(t.position);
    const spin = new T.Group(); hold.add(spin);
    hold.visible = false; g.add(hold);
    slots.push({ tyre: t, hub, hold, spin, r: p.radiusTop, w: p.height, front: g.userData.front.includes(t), off: !!_cmOffroad[type] });
  }
  g.userData.wheelSlots = slots;
  return slots;
}
function carWheelsFit(g) {
  const slots = g.userData.wheelSlots; if (!slots) return;
  const on = !!TUNING.models.wheels;
  for (const s of slots) {
    const src = s.off ? CARMOD.offroad || CARMOD.wheel : CARMOD.wheel;
    if (src && !s.model) {
      s.model = src.clone(true); s.model.scale.set(s.w, s.r, s.r);
      // the rim faces out on both sides of the car
      if (s.hold.position.x < 0) s.model.rotation.y = Math.PI;
      s.spin.add(s.model);
    }
    const use = on && !!s.model;
    s.hold.visible = use; s.tyre.visible = s.hub.visible = !use;
    // the steering in 09b-body.js turns whatever is in userData.front
    if (s.front) {
      const fr = g.userData.front, drop = use ? [s.tyre, s.hub] : [s.hold], keep = use ? [s.hold] : [s.tyre, s.hub];
      for (const o of drop) { const i = fr.indexOf(o); if (i >= 0) fr.splice(i, 1); }
      for (const o of keep) if (!fr.includes(o)) fr.push(o);
    }
  }
  g.userData.wheelsOn = on;
}
const _cmMake = makeCarMesh;
makeCarMesh = function (color, type = 'classic') {
  const m = _cmMake(color, type);
  carWheelSlots(m.group, type);
  CARMOD.groups.add(m.group);
  carWheelsFit(m.group);
  return m;
};
for (const c of cars) { carWheelSlots(c.mesh.group, c.type); CARMOD.groups.add(c.mesh.group); }
Promise.all([modelLoad('cars/wheel.glb'), modelLoad('cars/wheel_offroad.glb')]).then(([w, o]) => {
  CARMOD.wheel = w; CARMOD.offroad = o;
  for (const g of CARMOD.groups) carWheelsFit(g);
});

// the wheels roll with the car (forward speed / radius), after the body pose has been set
const _cmPose = carBodyPose;
carBodyPose = function (c) {
  _cmPose(c);
  const g = c.mesh.group, slots = g.userData.wheelSlots;
  if (!slots) return;
  if (g.userData.wheelsOn !== !!TUNING.models.wheels) carWheelsFit(g);
  const now = performance.now() / 1000, dt = Math.min(0.1, now - (c._wheelT || now)); c._wheelT = now;
  const fwd = c.vel.x * Math.sin(c.h) + c.vel.y * Math.cos(c.h);
  for (const s of slots) if (s.model) s.spin.rotation.x += fwd * dt / s.r;
};
window.__carModels = Object.assign(CARMOD, { setType: (i, t) => setCarType(cars[i], t) });
