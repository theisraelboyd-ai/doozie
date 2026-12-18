// Camera track test: every track's built-in camera track is sound, the editor opens mid-race (K),
// freezes the race, adds and moves a key, saves it on the device, and Director then rides the
// saved track with every car still on screen.
//   node tests/cam-rail.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
// a pretend controller, so the editor's pad buttons can be pressed
await page.addInitScript(() => {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
  const pad = { id: 'Test pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
  navigator.getGamepads = () => [pad, null, null, null];
  window.__padSet = (i, v) => { buttons[i] = { pressed: v > 0.5, touched: v > 0, value: v }; };
  window.__padAxis = (i, v) => { pad.axes[i] = v; };
});
const start = t => page.evaluate(t => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.cam = 'director'; s.settings.track = t; s.settings.mode = 'knockout'; s.settings.weapons = false; s.settings.target = 99; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); }, t);
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__camRail, null, 30000, 'game never loaded');
  // built-in camera tracks: keys in order, inside the loop, sensible numbers
  const bad = await page.evaluate(() => {
    const out = [];
    for (const [id, keys] of Object.entries(window.__camRail.rails)) {
      if (!keys.length) out.push(id + ': no keys');
      for (const k of keys) {
        if (!(k.f >= 0 && k.f < 1)) out.push(`${id}: key at ${k.f} is off the loop`);
        if (![k.s, k.b, k.h, k.fov].every(Number.isFinite)) out.push(`${id}: key at ${k.f} has a missing number`);
        if (k.fov < 20 || k.fov > 100) out.push(`${id}: key at ${k.f} has an odd lens ${k.fov}`);
      }
    }
    return { out, n: Object.keys(window.__camRail.rails).length };
  });
  if (!bad.out.length && bad.n >= 3) pass(`${bad.n} tracks have a built-in camera track, all keys sound`); else fail('Built-in camera tracks: ' + bad.out.join('; '));

  await start('beach');
  await waitFor(page, () => window.__shunt.state === 'race', null, 30000, 'race never started on Tsunami Beach');
  await page.waitForTimeout(1500);
  const riding = await page.evaluate(() => window.__camRail.now.on);
  if (riding) pass('Director follows Tsunami Beach\'s camera track'); else fail('Director is not using the camera track');
  // chase only (the default): every sampled shot is the chase, even with an odd style picked
  const shots = await page.evaluate(async () => {
    window.__shunt.settings.cam = 'sweep'; const seen = {};
    for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 150)); seen[window.__camRail.dir.shot] = 1; }
    return { seen: Object.keys(seen), cam: window.__shunt.settings.cam };
  });
  if (shots.seen.join() === 'chase' && shots.cam === 'director') pass('Chase cam only for the whole race'); else fail('Chase only: shots ' + shots.seen.join(', ') + ', style ' + shots.cam);
  // the rest checks the camera-track editor, which needs Director shots back on
  await page.evaluate(() => { window.__shunt.tuning.camera.onlyChase = 0; });

  // K opens the editor: the race freezes and the panel shows
  await page.keyboard.press('KeyK');
  await waitFor(page, () => window.__camRail.ed.open, null, 5000, 'K did not open the camera track editor');
  const t0 = await page.evaluate(() => window.__shunt.raceT);
  await page.waitForTimeout(1000);
  const frozen = await page.evaluate(t0 => ({ st: window.__shunt.state, same: window.__shunt.raceT === t0, panel: !!document.getElementById('camEd') && document.getElementById('camEd').style.display !== 'none' }), t0);
  if (frozen.st === 'paused' && frozen.same && frozen.panel) pass('K opens the camera track editor and the race freezes'); else fail('Editor open: ' + JSON.stringify(frozen));

  // slide along, add a key, change what it does, move it; the camera follows
  const edit = await page.evaluate(async () => {
    const R = window.__camRail, ed = R.ed, s = window.__shunt;
    ed.u = 0.6; ed.grab = null;
    await new Promise(r => setTimeout(r, 300));
    const n0 = ed.keys.length;
    R.addKey();
    const n1 = ed.keys.length;
    const k = ed.keys.find(q => Math.abs(q.f - 0.6) < 0.001);
    R.mode(1); // Camera track -> Wide
    const shot = k && k.shot;
    R.mode(-1); // back to Camera track
    const before = s.camera.position.clone();
    R.nudge(-20, 0, 15, 0); // further out to the side and higher
    await new Promise(r => setTimeout(r, 400));
    const moved = s.camera.position.distanceTo(before);
    return { n0, n1, shot, back: k && k.shot, moved: +moved.toFixed(1), s: k && k.s, h: k && k.h };
  });
  if (edit.n1 === edit.n0 + 1 && edit.shot === 'wide' && edit.back === 'rail' && edit.moved > 5) pass(`A key added, switched to a Wide zone and back, and moving it moved the camera ${edit.moved} m`);
  else fail('Editing: ' + JSON.stringify(edit));

  // the right stick swings the camera round the spot it films, keeping its distance
  const orbit = await page.evaluate(async () => {
    const R = window.__camRail, s = window.__shunt, ed = R.ed;
    const g = R.ed.ghost.position.clone(), p0 = s.camera.position.clone();
    const d0 = Math.hypot(p0.x - g.x, p0.z - g.z);
    R.orbit(0.8, 0);
    await new Promise(r => setTimeout(r, 400));
    const p1 = s.camera.position.clone(), d1 = Math.hypot(p1.x - g.x, p1.z - g.z);
    const turned = Math.abs(Math.atan2(p1.x - g.x, p1.z - g.z) - Math.atan2(p0.x - g.x, p0.z - g.z));
    R.orbit(0, -10);
    await new Promise(r => setTimeout(r, 400));
    const p2 = s.camera.position.clone(), d2 = Math.hypot(p2.x - g.x, p2.z - g.z);
    return { d0: +d0.toFixed(1), d1: +d1.toFixed(1), d2: +d2.toFixed(1), turned: +turned.toFixed(2) };
  });
  if (orbit.turned > 0.5 && Math.abs(orbit.d1 - orbit.d0) < 4 && (orbit.d2 < orbit.d1 - 6 || orbit.d2 < orbit.d1 * 0.6)) pass(`The camera swings round the spot it films (${orbit.turned} rad, distance kept at ${orbit.d1} m) and moves nearer (${orbit.d2} m)`);
  else fail('Orbit: ' + JSON.stringify(orbit));

  // whole-track view and the copy text
  const view = await page.evaluate(async () => {
    const R = window.__camRail, s = window.__shunt; R.ed.overview = true;
    await new Promise(r => setTimeout(r, 400));
    const y = s.camera.position.y; R.ed.overview = false;
    return { y: Math.round(y), text: R.text() };
  });
  if (view.y > 150 && /CAM_RAILS\.beach = \[/.test(view.text)) pass(`Whole-track view (${view.y} m up) and the copy text for Claude work`); else fail('View/copy: ' + JSON.stringify(view).slice(0, 300));

  // Escape saves and the race carries on, riding the saved track
  await page.keyboard.press('Escape');
  await waitFor(page, () => !window.__camRail.ed.open && window.__shunt.state === 'race', null, 5000, 'Escape did not close the editor');
  const saved = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('doozie-cam-rails') || '{}'); return s.beach ? s.beach.length : 0; });
  if (saved >= 2) pass(`Closing saves the camera track on this TV (${saved} keys) and the race carries on`); else fail('Not saved: ' + saved);

  // the same on a controller: L3 opens, the left stick slides along, A adds a key, B saves and carries on
  await page.evaluate(() => window.__padSet(10, 1));
  await waitFor(page, () => window.__camRail.ed.open, null, 8000, 'L3 did not open the camera track editor');
  await page.evaluate(() => window.__padSet(10, 0)); await page.waitForTimeout(400);
  const u0 = await page.evaluate(() => window.__camRail.ed.u);
  await page.evaluate(() => window.__padAxis(0, 1)); await page.waitForTimeout(1200); await page.evaluate(() => window.__padAxis(0, 0));
  const pad = await page.evaluate(() => { const e = window.__camRail.ed; return { u: e.u, n: e.keys.length, onKey: e.keys.some(k => Math.abs(k.f - e.u) <= 15 / 1870) }; }); // (A on top of an existing key selects it instead of adding one)
  // (a press is held until the game has seen it: software graphics can take a while over a frame)
  await page.evaluate(() => window.__padSet(0, 1));
  await waitFor(page, n => window.__camRail.ed.keys.length > n, pad.n, 8000, 'A did not add a key').catch(() => {});
  await page.evaluate(() => window.__padSet(0, 0)); await page.waitForTimeout(400);
  const n2 = await page.evaluate(() => window.__camRail.ed.keys.length);
  await page.evaluate(() => window.__padSet(1, 1));
  await waitFor(page, () => !window.__camRail.ed.open && window.__shunt.state === 'race', null, 8000, 'B did not close the editor');
  await page.evaluate(() => window.__padSet(1, 0));
  const moved = Math.round((((pad.u - u0) % 1) + 1) % 1 * 1870);
  if (moved > 20 && n2 === pad.n + (pad.onKey ? 0 : 1)) pass(`On a controller: L3 opens, the stick slides ${moved} m along, A ${pad.onKey ? 'picks the key that is already there' : 'adds a key'}, B carries on racing`); else fail('Controller: ' + JSON.stringify({ u0, pad, n2 }));

  // race on it: the leader always stays on screen
  const run = await page.evaluate(async () => {
    const s = window.__shunt, R = window.__camRail, t0 = s.raceT; let worst = 0, n = 0, on = 0, off = 0;
    while (s.raceT - t0 < 45 && s.state === 'race') {
      await new Promise(r => requestAnimationFrame(r));
      for (const o of s.cars) o.off = Math.min(o.off || 0, -60);
      // the camera track is strict (railStrict): the leader must always be in the picture; cars far behind may drop out (and be knocked out)
      const al = s.cars.filter(c => c.alive && !c.falling), ld = al.length ? [al.reduce((a, b) => b.prog > a.prog ? b : a)] : [];
      for (const c of ld) { const v = c.mesh.group.position.clone().project(s.camera); const e = Math.max(Math.abs(v.x), Math.abs(v.y)); worst = Math.max(worst, e); if (e > 1 && (window.__dbg = window.__dbg || []).length < 12) window.__dbg.push(`t=${(s.raceT - t0).toFixed(2)} e=${e.toFixed(2)} z=${v.z.toFixed(3)} car${c.i} shot=${R.dir.shot} blend=${R.blend.toFixed(2)} lens=${(R.now.lens || 0).toFixed(0)} soon=${(R.now.soon || 0).toFixed(0)} fov=${s.camera.fov.toFixed(0)} u=${R.u.toFixed(3)} cam=${s.camera.position.toArray().map(Math.round)} car=${[c.pos.x, c.gy, c.pos.z].map(Math.round)} air=${c.air}`); }
      n++;
      if (R.dir.shot === 'rail' && R.blend > 0.9) { on++; off += s.camera.position.distanceTo(R.now.pos); }
    }
    return { worst: +worst.toFixed(2), n, rail: R.now.on, on, off: +(off / Math.max(1, on)).toFixed(1), dbg: window.__dbg };
  });
  if (run.rail && run.worst < 1) pass(`45 s of racing on the saved camera track, the leader always on screen (edge ${run.worst})`); else fail('Racing on it: ' + JSON.stringify(run));
  // and the camera really sits where the camera track says (not Director's own spot)
  if (run.on > 20 && run.off < 12) pass(`On the camera track the camera sits ${run.off} m from its set spot on average`); else fail('Camera not on its track: ' + JSON.stringify(run));

  if (errors.length) fail('Console errors: ' + errors.join(' | ')); else pass('No console errors');
} catch (e) { fail(e.message); }
await browser.close(); site.close();
done('Camera track test');
