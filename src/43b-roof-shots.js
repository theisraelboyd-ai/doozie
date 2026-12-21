// ---------- Shots leave from the roof weapon (Quentin 12-21: "The missiles fire out the bumper in some cases
// (machine gun, missile) but the weapon is on the roof which doesn't look right") ----------
// Missiles, homing missiles and machine-gun rounds now start at the muzzle of the weapon on the car's roof and
// drop to their usual flying height (just over the road) over the first few metres, so they still hit cars.
// Hits, speeds and ranges are unchanged. TUNING.roofShots.on = 0 brings back the old bumper start.
TUNING.roofShots = { on: 1, settle: 0.3 };
TUNING_RANGES.roofShots = { on: [0, 1, 1, 'Shots start at the roof weapon'], settle: [0.05, 1, 0.05, 'Seconds a shot takes to drop to road height'] };
const RS_KINDS = { missile: 1, homing: 1, bullet: 1 };
const _rsV = new T.Vector3();
const _rsAdd = addShot;
addShot = function (kind, car, extra) {
  const s = _rsAdd.apply(this, arguments);
  const w = TUNING.roofShots.on && RS_KINDS[kind] && car && car.mount && car.mount.userData.model;
  if (!w) return s;
  w.updateWorldMatrix(true, false);
  const p = w.localToWorld(_rsV.copy(w.userData.muzzle || new T.Vector3(0, 0.6, 0.8)));
  const gy = s.m.position.y - s.lift; // the road under the old start point
  s.m.position.set(p.x, p.y, p.z);
  s.rsBase = s.lift; s.rsFrom = Math.max(s.lift, p.y - gy); s.rsT = 0;
  s.lift = s.rsFrom;
  return s;
};
// each frame, before the shots move: ease the height down from the muzzle to the usual flying height
const _rsUpd = updateWeapons;
updateWeapons = function (dt) {
  for (const s of shots) {
    if (s.rsBase == null) continue;
    s.rsT += dt;
    const u = Math.min(1, s.rsT / Math.max(0.05, TUNING.roofShots.settle)), k = 1 - u * u * (3 - 2 * u);
    const was = s.lift; s.lift = s.rsBase + (s.rsFrom - s.rsBase) * k;
    if (!HGT.length) s.m.position.y += s.lift - was; // flat tracks don't re-seat shots on the road each frame
    if (u >= 1) s.rsBase = null;
  }
  return _rsUpd.apply(this, arguments);
};
