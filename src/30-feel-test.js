// ---------- Feel lane: solo driving scaffold + the automated straight-line test track ----------
// feelSolo runs one car on its own track outside a match (the Feel Lab and the ?autotest replay use it).
// It hooks draw() so it runs every frame after the main loop, in a game state of its own ('lab'):
// the main loop leaves 'lab' alone, Start/Esc still pauses, and B/M on the pause screen goes to the menu.

const feelSolo = { on: false, car: null, frame: null, onExit: null, last: 0 };

function feelEnterSolo(def, frameFn, onExit) {
  if (feelSolo.on) feelExitSolo(true);
  if (typeof clearCreature === 'function') clearCreature();
  feelBuildTrack(def);
  for (const c of cars) { c.active = false; c.alive = false; c.mesh.group.visible = c.mesh.shadow.visible = c.mesh.ring.visible = false; }
  const car = cars[0];
  car.human = true; car.points = 0;
  resetWeapons();
  for (const cr of crates) cr.m.visible = false;
  feelSolo.on = true; feelSolo.car = car; feelSolo.frame = frameFn; feelSolo.onExit = onExit; feelSolo.last = performance.now();
  state = 'lab'; bigMsg('', '');
  document.getElementById('menu').style.display = 'none';
  document.getElementById('hud').style.display = 'none';
  document.getElementById('pause').style.display = 'none';
  document.body.classList.add('playing');
  return car;
}
function feelExitSolo(quiet) {
  if (!feelSolo.on) return;
  feelSolo.on = false;
  const car = feelSolo.car; car.active = car.alive = false;
  car.mesh.group.visible = car.mesh.shadow.visible = car.mesh.ring.visible = false;
  if (feelSolo.onExit) feelSolo.onExit();
  if (quiet) return;
  const back = settings.track === 'random' ? TRACKS[0].id : settings.track;
  buildTrack(back);
  if (state !== 'menu') toMenu();
}
// build a track that may not be in TRACKS (so it never shows in the track picker), dressed
// with whichever theme kit exists: the feel tools don't depend on any particular game track
function feelBuildTrack(def) {
  if (TRACKS.includes(def)) { buildTrack(def.id); return; }
  if (!KITS[def.theme]) def.theme = KITS.harbour ? 'harbour' : Object.keys(KITS)[0];
  TRACKS.push(def);
  try { buildTrack(def.id); } finally { TRACKS.splice(TRACKS.indexOf(def), 1); }
}
// put a car on the centre line at track sample k, still
function feelPlace(car, k, lat = 0) {
  k = ((k % N) + N) % N;
  car.idx = k; car.prog = 0; car.pos.set(P[k].x + NRM[k].x * lat, 0, P[k].z + NRM[k].z * lat);
  car.h = Math.atan2(TAN[k].x, TAN[k].z); car.vel.set(0, 0); car.vy = 0; car.y = 0; car.gy = car.gyTick = carGround(car); car.pitch = 0; car.load = 1; car.air = false;
  car.spin = 0; car.slip = 0; car.boostCd = 0; car.burn = 0; car.ram = 0; car.tBank = 0; car.steer = 0;
}
function feelFwdSpeed(car) { return car.vel.x * Math.sin(car.h) + car.vel.y * Math.cos(car.h); }
// slide angle: how far the car points away from where it is actually going (degrees)
function feelSlideDeg(car) {
  const vf = feelFwdSpeed(car), vl = -car.vel.x * Math.cos(car.h) + car.vel.y * Math.sin(car.h);
  if (Math.hypot(vf, vl) < 2) return 0;
  return Math.atan2(Math.abs(vl), Math.abs(vf)) * 180 / Math.PI;
}
function feelFollowTrack(car) {
  const ni = nearestIdx(car, false);
  let d = ni - car.idx; if (d < -N / 2) d += N; if (d > N / 2) d -= N;
  car.prog += d; car.idx = ni;
}
function feelIdxNear(x, z) { let bi = 0, bd = 1e18; for (let k = 0; k < N; k++) { const d = (P[k].x - x) ** 2 + (P[k].z - z) ** 2; if (d < bd) { bd = d; bi = k; } } return bi; }
function feelLateral(car) { const k = car.idx; return (car.pos.x - P[k].x) * NRM[k].x + (car.pos.z - P[k].z) * NRM[k].z; }
// the solo car shown on screen: mesh in place, and the real game camera following it
function feelShowCar(car, dt) {
  const m = car.mesh;
  m.group.visible = true; m.ring.visible = false;
  car.gy = carGround(car); m.group.position.set(car.pos.x, car.gy + (car.y || 0), car.pos.z); m.group.rotation.order = 'YXZ'; m.group.rotation.set(car.pitch || 0, car.h, 0);
  m.shadow.visible = settings.gfx !== 'fancy'; m.shadow.position.set(car.pos.x, (car.gy || 0) + 0.09, car.pos.z); m.shadow.rotation.z = car.h;
  car.active = car.alive = true; // only while the camera looks at it, so the main loop never drives it
  try { updateCamera(dt); } finally { car.active = car.alive = false; }
}
const feelDraw0 = draw;
draw = function () {
  if (feelSolo.on) {
    const now = performance.now(), dt = Math.max(0, Math.min(0.05, (now - feelSolo.last) / 1000)); feelSolo.last = now;
    if (state === 'menu' || state === 'countdown' || state === 'race') feelExitSolo(state !== 'menu'); // left from the pause screen, or a match started
    else if (state === 'lab' || state === 'paused') { try { feelSolo.frame(dt, state === 'paused'); } catch (e) { console.error(e); feelExitSolo(); } }
  }
  feelDraw0();
};

// ----- the straight-line test track -----
// 800 m straight, a loop back, and nothing else: no mud, no narrow zones.
const FEEL_STRAIGHT = {
  id: 'feel-straight', name: 'Test straight', theme: 'harbour',
  points: [[0, 0], [200, 0], [400, 0], [600, 0], [800, 0], [900, 70], [800, 140], [600, 140], [400, 140], [200, 140], [0, 140], [-100, 70]],
  zones: [],
};

// The scripted drives. Each is a program: (t, car, s) -> input, run until it returns null.
// They drive a stand-in car (no mesh, no sound) at one frame per physics tick.
function feelSimCar() {
  return { i: 9, pos: new T.Vector3(), vel: new T.Vector2(), h: 0, y: 0, idx: 0, prog: 0, human: true, stats: CAR_TYPES.classic,
    slip: 0, spin: 0, boostCd: 0, burn: 0, ram: 0, tBank: 0, steer: 0 };
}
const holdSpeed = (car, v) => (feelFwdSpeed(car) < v ? 1 : 0);
const FEEL_DRIVES = {
  throttle: { label: 'Full throttle from a standstill', prog: t => (t < 8 ? { thr: 1, st: 0 } : null) },
  brake: { label: 'Brake hard at the marker', prog: (t, car, s) => {
    if (!s.braking) { if (t < 6) return { thr: 1, st: 0 }; s.braking = true; s.from = car.pos.clone(); s.t0 = t; }
    return feelFwdSpeed(car) > 0.5 && t - s.t0 < 6 ? { thr: -1, st: 0 } : null;
  } },
  step: { label: 'One steering step at 20 m/s', lat: 6, prog: (t, car) => (t < 3 ? { thr: holdSpeed(car, 20), st: 0 } : t < 4.5 ? { thr: holdSpeed(car, 20), st: 1 } : null) },
  slalom: { label: 'Slalom at 25 m/s', prog: (t, car) => (t < 3 ? { thr: holdSpeed(car, 25), st: 0 } : t < 9 ? { thr: holdSpeed(car, 25), st: Math.floor((t - 3 + 0.25) / 0.5) % 2 ? -0.5 : 0.5 } : null) },
  // mixed inputs for the determinism check
  mixed: { label: 'Mixed drive', prog: t => (t < 2 ? { thr: 1, st: 0 } : t < 3 ? { thr: 1, st: 0.7 } : t < 4 ? { thr: 0.5, st: -0.7 } : t < 5 ? { thr: -1, st: 0.3 } : null) },
};

// run one drive. frames: a function n -> frame dt, or null for one frame per tick.
// legacy: call the per-frame step directly (how physics ran before the fixed tick).
function feelRun(name, opts = {}) {
  const drv = FEEL_DRIVES[name], car = feelSimCar(), s = {};
  feelPlace(car, feelIdxNear(200, 0), opts.lat != null ? opts.lat : drv.lat || 0);
  const tick = 1 / TUNING.feel.tickHz, frameDt = opts.frames || (() => tick);
  const samples = [], keepEvery = opts.record ? 1 / 30 : Infinity;
  let t = 0, n = 0, nextKeep = 0, lastH = car.h;
  const log = [];
  for (;;) {
    const inp = drv.prog(t + 1e-7, car, s); // + a hair, so a change due at 2.000 s never waits a frame for rounding
    if (!inp || n > 100000) break;
    const dt = frameDt(n++);
    inp.boost = false;
    if (opts.legacy) driveTick(car, inp, dt); else driveCar(car, inp, dt);
    feelFollowTrack(car);
    t += dt;
    const yaw = (lastH - car.h) / dt; lastH = car.h;
    log.push({ t, v: feelFwdSpeed(car), sp: car.vel.length(), yaw, slide: feelSlideDeg(car), x: car.pos.x, z: car.pos.z, inp });
    if (t >= nextKeep) { samples.push([+t.toFixed(3), +car.pos.x.toFixed(2), +car.pos.z.toFixed(2), +car.h.toFixed(4)]); nextKeep += keepEvery; }
  }
  return { car, s, log, samples, t };
}

// the numbers the build report shows
function feelMeasure() {
  const r = {};
  const a = feelRun('throttle'), vTop = a.log[a.log.length - 1].v;
  r.topSpeed = vTop;
  r.timeToTop = (a.log.find(e => e.v >= 0.95 * vTop) || { t: NaN }).t;
  r.time0to20 = (a.log.find(e => e.v >= 20) || { t: NaN }).t;
  const b = feelRun('brake');
  r.brakeDist = b.s.from ? Math.hypot(b.car.pos.x - b.s.from.x, b.car.pos.z - b.s.from.z) : NaN;
  r.brakeTime = b.s.t0 != null ? b.t - b.s.t0 : NaN;
  const st = feelRun('step'), after = st.log.filter(e => e.t > 3), endYaw = after[after.length - 1].yaw;
  r.steerResponse = (after.find(e => Math.abs(e.yaw) >= 0.9 * Math.abs(endYaw)) || { t: NaN }).t - 3;
  r.turnRadius = Math.abs(after[after.length - 1].sp / endYaw);
  r.stepSlide = Math.max(...after.map(e => e.slide));
  const sl = feelRun('slalom'), sla = sl.log.filter(e => e.t > 3);
  r.slalomSlide = Math.max(...sla.map(e => e.slide));
  r.slalomMinSpeed = Math.min(...sla.map(e => e.sp));
  // determinism: the same inputs twice must land in exactly the same place
  const m1 = feelRun('mixed').car, m2 = feelRun('mixed').car;
  r.repeatGap = Math.hypot(m1.pos.x - m2.pos.x, m1.pos.z - m2.pos.z);
  // ... and nearly the same place at any frame rate (30, 60, 144 fps and a wobbly 50-70 fps)
  let seed = 1; const wobble = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const steady = [n => 1 / 30, n => 1 / 60, n => 1 / 144], wobbly = [n => 1 / 60, n => 1 / 70 + wobble() * (1 / 50 - 1 / 70)];
  const spread = (legacy, rates = steady) => {
    const ends = rates.map(f => { seed = 1; return feelRun('mixed', { frames: f, legacy }).car.pos; });
    let worst = 0; for (const p of ends) for (const q of ends) worst = Math.max(worst, Math.hypot(p.x - q.x, p.z - q.z));
    return worst;
  };
  r.fpsGap = spread(false);
  r.fpsGapOld = spread(true);
  r.wobbleGap = spread(false, wobbly);
  // physics cost: one car, one second of ticks
  const pc = feelSimCar(); feelPlace(pc, feelIdxNear(200, 0));
  const t0 = performance.now(), ticks = TUNING.feel.tickHz * 20;
  for (let i = 0; i < ticks; i++) { driveTick(pc, { thr: 1, st: i % 240 < 120 ? 0.4 : -0.4 }, 1 / TUNING.feel.tickHz); if (i % 8 === 0) feelFollowTrack(pc); }
  r.physicsMsPerFrame = (performance.now() - t0) / 20 / 60 * 4; // four cars at 60 fps
  return r;
}

// What each number means, how it is shown, and how far it may move from the approved build before
// the report flags it. Hard checks fail the build; the rest are flagged so Quentin can judge.
const FEEL_METRICS = [
  { k: 'topSpeed', name: 'Top speed', unit: 'm/s', d: 1, tol: 0.03 },
  { k: 'timeToTop', name: 'Time to top speed', unit: 's', d: 2, tol: 0.05 },
  { k: 'time0to20', name: 'Time from 0 to 20 m/s', unit: 's', d: 2, tol: 0.05 },
  { k: 'brakeDist', name: 'Braking distance from top speed', unit: 'm', d: 1, tol: 0.05 },
  { k: 'brakeTime', name: 'Braking time', unit: 's', d: 2, tol: 0.05 },
  { k: 'steerResponse', name: 'Steering response (to 90% turn rate)', unit: 's', d: 3, tol: 0.1, abs: 0.02 },
  { k: 'turnRadius', name: 'Turning circle at 20 m/s (radius)', unit: 'm', d: 1, tol: 0.05 },
  { k: 'stepSlide', name: 'Slide angle in the steering step', unit: '°', d: 1, tol: 0.1, abs: 1 },
  { k: 'slalomSlide', name: 'Biggest slide angle in the slalom', unit: '°', d: 1, tol: 0.1, abs: 1 },
  { k: 'slalomMinSpeed', name: 'Slowest speed in the slalom', unit: 'm/s', d: 1, tol: 0.05 },
  { k: 'repeatGap', name: 'Same inputs twice: gap between the two runs', unit: 'm', d: 4, hard: v => v === 0, hardText: 'must be exactly 0' },
  { k: 'fpsGap', name: 'Same inputs at 30, 60 and 144 fps: biggest gap', unit: 'm', d: 3, hard: v => v < 0.05, hardText: 'must stay under 5 cm' },
  { k: 'fpsGapOld', name: '…the same with the old per-frame physics', unit: 'm', d: 2, info: true },
  { k: 'wobbleGap', name: 'Steady 60 fps against a wobbly 50-70 fps: gap', unit: 'm', d: 2, info: true },
  { k: 'physicsMsPerFrame', name: 'Physics cost per frame (4 cars)', unit: 'ms', d: 3, hard: v => v < 2, hardText: 'budget is 2 ms', info: true },
  { k: 'frameMs', name: 'Frame time while the test replays', unit: 'ms', d: 1, info: true },
];
// The last build Quentin approved. `node tests/feel.mjs --approve` rewrites this line.
const FEEL_BASELINE = {"build":138,"date":"2026-12-18","values":{"topSpeed":34.15717,"timeToTop":1.38333,"time0to20":0.825,"brakeDist":11.87123,"brakeTime":0.70833,"steerResponse":0.11667,"turnRadius":10.61542,"stepSlide":7.45577,"slalomSlide":4.66238,"slalomMinSpeed":24.82045,"repeatGap":0,"fpsGap":0,"fpsGapOld":1.22087,"wobbleGap":0,"physicsMsPerFrame":0.01767}};

// compare with the approved build: returns { lines: [{ok, flag, hard, text}], failed, flagged }
function feelCompare(r, base = FEEL_BASELINE) {
  const lines = []; let failed = 0, flagged = 0;
  const fmt = (m, v) => (v == null || !isFinite(v) ? 'n/a' : v.toFixed(m.d) + ' ' + m.unit);
  for (const m of FEEL_METRICS) {
    const v = r[m.k]; if (v === undefined) continue;
    const b = base.values[m.k];
    let text = `${m.name}: ${fmt(m, v)}`, ok = true, flag = false, hard = false;
    if (m.hard) { hard = true; ok = isFinite(v) && m.hard(v); if (!ok) { failed++; text += ` (${m.hardText})`; } }
    else if (!isFinite(v)) { ok = false; failed++; text += ' (could not measure)'; }
    if (!m.info && !m.hard && b != null && isFinite(v)) {
      const lim = Math.max(Math.abs(b) * (m.tol || 0.05), m.abs || 0);
      if (Math.abs(v - b) > lim) { flag = true; flagged++; text += ` · CHANGED from ${fmt(m, b)} in approved build B${base.build} (${v > b ? 'up' : 'down'} ${Math.abs((v - b) / (b || 1) * 100).toFixed(0)}%)`; }
      else text += ` · same as approved B${base.build}`;
    }
    lines.push({ ok, flag, hard, text });
  }
  return { lines, failed, flagged };
}
function feelReportText(r, cmp) {
  const head = `Driving test track · build B${BUILD.n} (${BUILD.name || 'no name'}) · physics model: ${TUNING.feel.model ? 'new tyre model' : 'old model'}`;
  const verdict = cmp.failed ? `FAILED: ${cmp.failed} check(s) broke` : cmp.flagged ? `PASSED, with ${cmp.flagged} change(s) from the approved build to judge on the pad` : (FEEL_BASELINE.build ? 'PASSED: drives the same as the approved build' : 'PASSED (no approved build to compare with yet)');
  return [head, verdict, '', ...cmp.lines.map(l => `${!l.ok ? 'FAIL ' : l.flag ? 'FLAG ' : 'ok   '} ${l.text}`)].join('\n');
}

// ----- ?autotest: the same drives replayed on the TV, then the report -----
function feelAutotestShow() {
  let r = null, shows = null;
  const box = document.createElement('div');
  box.id = 'feelTest';
  box.style.cssText = 'position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:45;background:rgba(5,12,24,.85);color:#fff;border:3px solid #ffca28;border-radius:12px;padding:10px 18px;font:700 22px system-ui,sans-serif;text-align:center;max-width:94vw;white-space:pre-wrap';
  document.body.appendChild(box);
  let si = 0, t = 0, frames = 0, ftSum = 0;
  feelEnterSolo(FEEL_STRAIGHT, (dt, paused) => {
    const car = feelSolo.car;
    if (!r) { r = feelMeasure(); shows = ['throttle', 'brake', 'step', 'slalom'].map(n => ({ n, label: FEEL_DRIVES[n].label, run: feelRun(n, { record: true }) })); }
    if (paused) { feelShowCar(car, dt); return; }
    if (si < shows.length) {
      const sh = shows[si], S = sh.run.samples;
      if (t === 0) { feelPlace(car, feelIdxNear(200, 0)); box.textContent = `Test drive ${si + 1} of ${shows.length}: ${sh.label}`; }
      t += dt; frames++; ftSum += dt * 1000;
      let j = 0; while (j < S.length - 1 && S[j + 1][0] < t) j++;
      const p = S[j], q = S[Math.min(j + 1, S.length - 1)], f = q[0] > p[0] ? Math.max(0, Math.min(1, (t - p[0]) / (q[0] - p[0]))) : 0;
      car.pos.set(p[1] + (q[1] - p[1]) * f, 0, p[2] + (q[2] - p[2]) * f); car.h = p[3] + (q[3] - p[3]) * f;
      const ni = nearestIdx(car, false); car.idx = ni;
      if (t > S[S.length - 1][0] + 0.8) { si++; t = 0; }
      if (si === shows.length) {
        r.frameMs = ftSum / frames;
        const cmp = feelCompare(r);
        box.style.textAlign = 'left'; box.style.font = '600 17px/1.35 system-ui,sans-serif';
        box.innerHTML = feelReportText(r, cmp).replace(/&/g, '&amp;').replace(/</g, '&lt;')
          .replace(/^(FAIL .*)$/gm, '<span style="color:#ff8a80">$1</span>').replace(/^(FLAG .*)$/gm, '<span style="color:#ffd54f">$1</span>')
          + '\n\n<span style="opacity:.7">Press A, Enter or Esc for the menu</span>';
        window.__feel.lastReport = { r, cmp };
      }
    } else {
      const ps = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of ps || []) if (p && p.connected && (pressed(p, 0) || pressed(p, 1))) feelExitSolo();
    }
    feelShowCar(car, dt);
  }, () => { box.remove(); window.removeEventListener('keydown', key, true); });
  const key = e => { if (feelSolo.on && shows && si >= shows.length && ['Enter', 'Escape', 'Space'].includes(e.code)) { e.stopImmediatePropagation(); feelExitSolo(); } };
  window.addEventListener('keydown', key, true);
}

// ----- a standard lap: a simple robot driver round any track (for hills and corners) -----
// Returns lap time, how often it fell off, the biggest jump and slide, and the slowest climb.
function feelAutoLap(maxT = 240) {
  const car = feelSimCar(), tick = 1 / TUNING.feel.tickHz;
  feelPlace(car, 0);
  const out = { lapTime: NaN, falls: 0, maxAir: 0, maxSlide: 0, minClimbSpeed: 1e9, topSpeed: 0, airTime: 0 };
  let t = 0;
  while (t < maxT) {
    const sp = car.vel.length(), k = car.idx;
    const ti = (k + Math.round((8 + sp * 0.6) / SPACING)) % N;
    const lat = Math.max(-3, Math.min(3, -feelLateral(car) * 0.2));
    const want = Math.atan2(P[ti].x + NRM[ti].x * lat - car.pos.x, P[ti].z + NRM[ti].z * lat - car.pos.z), diff = wrapAng(want - car.h);
    const far = (k + Math.round(35 / SPACING)) % N, bend = Math.abs(wrapAng(Math.atan2(TAN[far].x, TAN[far].z) - Math.atan2(TAN[k].x, TAN[k].z)));
    let thr = 1; if (bend > 0.7 && sp > 16) thr = -0.6; if (Math.abs(diff) > 0.6 && sp > 10) thr = -0.4;
    driveCar(car, { thr, st: Math.max(-1, Math.min(1, -diff * 2.5)), boost: false }, tick);
    feelFollowTrack(car); t += tick;
    if (!isFinite(car.h + car.pos.x + car.pos.z + car.y)) { out.broke = `numbers blew up at ${t.toFixed(2)} s`; break; }
    if (Math.abs(feelLateral(car)) > ROAD_W + SH[car.idx] + 0.6) { out.falls++; const p = car.prog; feelPlace(car, car.idx); car.prog = p; }
    out.maxAir = Math.max(out.maxAir, car.y); if (car.air) out.airTime += tick;
    out.maxSlide = Math.max(out.maxSlide, feelSlideDeg(car)); out.topSpeed = Math.max(out.topSpeed, sp);
    if (carGrade(car) > 0.15) out.minClimbSpeed = Math.min(out.minClimbSpeed, sp);
    if (car.prog >= N) { out.lapTime = t; break; }
  }
  if (out.minClimbSpeed === 1e9) out.minClimbSpeed = NaN;
  return out;
}

// for the headless test (tests/feel.mjs)
window.__feel = {
  measure() {
    const keep = curTrack ? curTrack.id : null;
    feelBuildTrack(FEEL_STRAIGHT);
    const r = feelMeasure(), cmp = feelCompare(r);
    if (keep) buildTrack(keep);
    return { r, cmp, text: feelReportText(r, cmp), build: BUILD, baseline: FEEL_BASELINE, model: TUNING.feel.model || 0 };
  },
  metrics: FEEL_METRICS,
  autoLap(id, maxT) { const def = TRACKS.find(d => d.id === id) || (id === 'lab' && typeof FEEL_LAB_TRACK !== 'undefined' ? feelLabDef() : null); if (def) feelBuildTrack(def); return feelAutoLap(maxT); },
  autotest: feelAutotestShow,
};
if (URLQ.has('autotest')) setTimeout(feelAutotestShow, 300);
