// Camera test: every track's built-in camera track is sound, the race stays on the chase cam,
// and there are no camera controls in a race (L3/R3/K/C/1-9 do nothing and never freeze it).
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
  // no camera controls in a race (Quentin 12-19): L3, R3, K, C and 1-9 change nothing and never freeze the game
  const before = await page.evaluate(() => ({ t: window.__shunt.raceT }));
  for (const b of [10, 11]) { await page.evaluate(b => window.__padSet(b, 1), b); await page.waitForTimeout(300); await page.evaluate(b => window.__padSet(b, 0), b); await page.waitForTimeout(200); }
  for (const k of ['KeyK', 'KeyC', 'Digit3', 'Digit0']) { await page.keyboard.press(k); await page.waitForTimeout(150); }
  await page.waitForTimeout(800);
  const after = await page.evaluate(() => ({ st: window.__shunt.state, t: window.__shunt.raceT, ed: window.__camRail.ed.open, shot: window.__camRail.dir.shot, cam: window.__shunt.settings.cam, btns: ['camEdBtn'].filter(id => document.getElementById(id)).length }));
  if (after.st === 'race' && after.t > before.t + 1 && !after.ed && after.shot === 'chase' && after.cam === 'director' && !after.btns) pass('Stick clicks and camera keys do nothing: the race keeps going on the chase cam');
  else fail('Camera controls still active: ' + JSON.stringify({ before, after }));

  // the gates the camera ducks under belong to the track being raced, not the first one of the evening
  // (12-22: Thistlebridge's gates stayed for every later track, and Tsunami Beach stopped drawing)
  const gates = [];
  for (const t of ['thistle', 'beach', 'volcano']) {
    await start(t);
    await waitFor(page, t => window.__shunt.trackId === t && window.__shunt.state === 'race', t, 90000, 'race never started on ' + t);
    gates.push(await page.evaluate(() => window.__camClear.covers().length));
  }
  if (gates.join() === '2,0,1') pass('Each track has its own gates for the camera to duck under'); else fail('Camera gates on Thistlebridge, Tsunami Beach, Volcano Run: ' + gates.join(', ') + ' (should be 2, 0, 1)');

  if (errors.length) fail('Console errors: ' + errors.join(' | ')); else pass('No console errors');
} catch (e) { fail(e.message); }
await browser.close(); site.close();
done('Camera track test');
