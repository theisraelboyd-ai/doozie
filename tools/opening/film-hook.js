// ===== film hook: only ever added to the page by tools/opening/film.mjs, never part of the game =====
// Stages shots on the real tracks and puts the camera where a shot asks for it. Runs inside the game's own scope.
const FILM = { cam: null, t: 0, base: 0, hold: false, inp: null, tick: null, shake: 0 };
{
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const wrapK = k => ((Math.round(k) % N) + N) % N;
  // a point by the road: metres along from the shot's start, metres to the side, metres up from the road there
  const road = (m, lat = 0, up = 0) => { const f = FILM.base + m / SPACING, a = Math.floor(f), u = f - a, p = P[wrapK(a)], q = P[wrapK(a + 1)], n = NRM[wrapK(a)], o = NRM[wrapK(a + 1)];
    return V3(p.x + (q.x - p.x) * u + (n.x + (o.x - n.x) * u) * lat, p.y + (q.y - p.y) * u + up, p.z + (q.z - p.z) * u + (n.z + (o.z - n.z) * u) * lat); };
  const car = (i, f = 0, l = 0, up = 0) => { const c = cars[i], g = c.mesh.group.position, s = Math.sin(c.h), k = Math.cos(c.h); return V3(g.x + s * f + k * l, g.y + up, g.z + k * f - s * l); };
  // the same but squared to the road instead of the car (metres to the RIGHT), so the view doesn't spin when the car does
  const by = (i, f = 0, r = 0, up = 0) => { const g = cars[i].mesh.group.position, k = wrapK(FILM.base), t = TAN[k], n = NRM[k]; return V3(g.x + t.x * f + n.x * r, g.y + up, g.z + t.z * f + n.z * r); };
  // steer a car along the road, this far to the side of the middle, whatever the computer driver had in mind
  const lane = (c, o, lat) => { const k = Math.round(c.idx + (10 + c.vel.length() * 0.35) / SPACING) % N, d = wrapAng(Math.atan2(P[k].x + NRM[k].x * lat - c.pos.x, P[k].z + NRM[k].z * lat - c.pos.z) - c.h); o.st = Math.max(-1, Math.min(1, -d * 2.4)); };
  // (car: metres ahead of it, metres to its LEFT, metres up; road: a positive side is the RIGHT of the road)
  const pack = (up = 0) => { const v = V3(0, 0, 0), a = cars.filter(c => c.active && c.mesh.group.visible); for (const c of a) v.add(c.mesh.group.position); return v.multiplyScalar(1 / Math.max(1, a.length)).add(V3(0, up, 0)); };
  const mix = (a, b, u) => a.clone().lerp(b, u), ez = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  Object.assign(FILM, { road, car, by, lane, pack, mix, ez, V3 });

  FILM.put = (i, m, lat, v = 0) => {
    const c = cars[i], f = FILM.base + m / SPACING, k = wrapK(f), p = road(m, lat);
    c.idx = k; c.pos.set(p.x, 0, p.z); c.h = Math.atan2(TAN[k].x, TAN[k].z); settleCar(c);
    c.vel.set(TAN[k].x * v, TAN[k].z * v); c.alive = true; c.falling = false; c.lost = false; c.off = 0; c.gapT = 0; c.warn = 0; c.spin = 0; c.boostCd = 0; c.ghostT = 0;
    c.mesh.group.visible = c.mesh.shadow.visible = true; c.mesh.group.rotation.set(0, c.h, 0); c.prog = 40 * N + FILM.base + Math.round(m / SPACING); c.item = null; c.ammo = 0;
  };
  FILM.types = list => { list.forEach((t, i) => setCarType(cars[i], t)); applyGfx(); };
  FILM.take = (src, pre) => { const s = eval('(' + src + ')'); FILM.lead = pre; FILM.start(s); }; // (evaluated here, so a shot can reach anything in the game)
  FILM.start = s => { // s: { at: share of the lap, cars: [[metres, side, speed], ...], types, state }
    hideBeamMat.visible = false; for (const e of crates) if (!e.hide) { e.gone = 1e9; e.m.visible = false; }
    if (curTrack.id === 'beach') tsunamiReset();
    FILM.base = s.at * N; if (s.types) FILM.types(s.types);
    resetWeapons(); for (const e of crates) if (!e.hide) { e.gone = 1e9; e.m.visible = false; }
    (s.cars || []).forEach((c, i) => FILM.put(i, ...c));
    for (let i = (s.cars || []).length; i < 4; i++) { FILM.put(i, -400 - i * 20, 0, 0); cars[i].mesh.group.visible = false; }
    camTarget.copy(cars[0].pos); camTarget.y = P[cars[0].idx].y; camLook.copy(camTarget);
    log = []; FILM.t = 0; FILM.inp = s.inp || null; FILM.tick = s.tick || null; FILM.cam = s.cam || null; FILM.dist = s.dist || 60; FILM.focus = s.focus || null; FILM.pre = s.before || null; FILM.n = (s.cars || []).length;
    state = 'race'; raceT = 0; bigMsg('', '');
    if (s.init) s.init(FILM);
  };
  const ai0 = aiInput; aiInput = function (c, dt) { const o = ai0.apply(this, arguments); if (!FILM.cam) return o; o.fire = false; o.boost = false; if (c.i >= FILM.n) return { thr: 0, st: 0, boost: false, fire: false }; if (FILM.inp) FILM.inp(c, o, FILM.t - FILM.lead, FILM); return o; };
  const ko0 = knockOut; knockOut = function (c) { if (FILM.cam) { c.off = 0; c.gapT = 0; return; } return ko0.apply(this, arguments); };
  const cam0 = updateCamera; updateCamera = function (dt) { cam0.apply(this, arguments); if (FILM.cam) { FILM.t += dt; if (FILM.tick) FILM.tick(FILM.t - FILM.lead, FILM, dt); } };
  const pop0 = makePopSprite; makePopSprite = function () { const p = pop0.apply(this, arguments); p.material.visible = false; return p; }; // no weapon badges over the cars
  const anim0 = animateWorld; animateWorld = function (dt) { if (FILM.pre) FILM.pre(FILM.t - FILM.lead, FILM); return anim0.apply(this, arguments); };
  const draw0 = draw; draw = function () {
    if (FILM.cam) {
      const c = FILM.cam(FILM.t - FILM.lead, FILM);
      camera.position.copy(c.pos); camera.up.set(0, 1, 0); camera.lookAt(c.look); if (c.roll) camera.rotateZ(c.roll);
      if (camera.view) camera.view.enabled = false; camera.fov = c.fov || 45; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      const far = c.focus || FILM.focus; if (far) camTarget.copy(typeof far === 'function' ? far(FILM) : far);
      camDist = FILM.dist;
      for (const k of cars) if (k.mesh.ring) k.mesh.ring.visible = false;
    }
    return draw0.apply(this, arguments);
  };
  let log = []; // when each car is off the ground, to time the jumps
  FILM.note = () => { if (FILM.t < 0.05) log = []; cars.slice(0, FILM.n).forEach((c, i) => { if (c.y > 0.7) log.push([i, FILM.t, c.y, c.idx / N]); }); };
  FILM.air = pre => [0, 1, 2, 3].map(i => { const l = log.filter(x => x[0] === i); if (!l.length) return '-'; const m = l.reduce((a, b) => (b[2] > a[2] ? b : a)); return `${(l[0][1] - pre).toFixed(2)}..${(l[l.length - 1][1] - pre).toFixed(2)} top ${m[2].toFixed(1)} m at ${m[3].toFixed(3)}`; }).join(' | ');
  FILM.build = id => { buildTrack(id); applyGfx(); };
  Object.defineProperties(FILM, { P: { get: () => P }, N: { get: () => N }, SP: { get: () => SPACING }, secs: { get: () => (curTrack.sections || []).map(s => [s.name.trim(), +s.from.toFixed(3), +s.to.toFixed(3)]) } });
  window.__film = FILM;
}
