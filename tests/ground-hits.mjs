// Spectator rockets, chopper bombs and car weapons land on the real road surface on every track
// (Quentin, 12-16: "rockets go through the ground whenever it's above zero")
//  - the mouse crosshair finds the road under it on raised road, and locks on to a car up there
//  - a rocket fired at a car up a hill hits it, and the blast sits at the car's height
//  - where a track passes over itself, a blast on one level doesn't hit cars on the other
//   node tests/ground-hits.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
const frames = n => page.evaluate(n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__weapons, null, 30000, 'game never loaded');
  // these checks park or idle cars on purpose: no too-far-back knock-outs here (tests/ai-ko.mjs covers them)
  await page.evaluate(() => { window.__shunt.tuning.ko.maxGap = 0; });
  for (const track of (process.env.TRACKS || 'test,beach,volcano,starport').split(',')) {
    await page.evaluate(t => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = t; s.settings.mode = 'knockout'; s.settings.weapons = true; s.settings.gunner = true; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); }, track);
    await waitFor(page, () => window.__shunt.state === 'race', null, 30000, track + ': race never started');
    await frames(30);
    // put the leader somewhere high and hold everyone still for the checks
    const r = await page.evaluate(async () => {
      const W = window.__weapons, s = window.__shunt;
      const al = s.cars.filter(c => c.active && c.alive);
      // highest sample on the track
      let best = null; for (let k = 0; ; k += 5) { let p; try { p = W.sample(k); } catch (e) { break; } if (!p || isNaN(p.y)) break; if (!best || p.y > best.p.y) best = { k, p }; if (k > 5000) break; }
      const c = al[0], others = al.slice(1);
      // the others wait on the road a little way back (far enough to be clear of the blast, close
      // enough that nobody leaves the picture and ends the round)
      const back = W.sample(Math.max(0, best.k - 40)) || best.p;
      const park = () => {
        c.pos.x = best.p.x; c.pos.z = best.p.z; c.vel.set(0, 0); c.idx = best.k;
        others.forEach((o, j) => { o.pos.x = back.x + (j - 1) * 3; o.pos.z = back.z; o.vel.set(0, 0); o.idx = Math.max(0, best.k - 40); });
        for (const o of s.cars) o.off = Math.min(o.off, -60);
      };
      for (let f = 0; f < 10; f++) { park(); await new Promise(r => requestAnimationFrame(r)); }
      park();
      const gy = W.carY(c) - (c.y || 0);
      // aim the mouse straight at the car: point the camera at it first (same tick, so the game's own
      // camera can't move away before the aim is read), then project the car to the screen
      const cam = s.camera, gyc = W.carY(c);
      cam.position.set(c.pos.x + 18, gyc + 26, c.pos.z + 18); cam.lookAt(c.pos.x, gyc, c.pos.z); cam.updateMatrixWorld(true);
      const v = new (cam.position.constructor)(c.pos.x, gy, c.pos.z).project(cam);
      const aim = W.aimAt(v.x, v.y);
      // fire a rocket at it and see that it's thrown
      c.spin = 0; c.vy = 0; c.shield = 0; c.ghostT = 0;
      W.rocketAt(c.i);
      const t0 = s.raceT; let thrown = false;
      for (let f = 0; f < 600 && s.state === 'race' && s.raceT - t0 < 1.5; f++) { park(); c.vel.set(0, 0); await new Promise(r => requestAnimationFrame(r)); if (c.vy > 2 || c.spin > 0.2) { thrown = true; break; } }
      const fx = W.fx.filter(f => f.kind === 'scorch').slice(-1)[0];
      return { car: c.i, gy, aim, thrown, scorchY: fx && fx.y, high: best.p.y, cx: c.pos.x, cz: c.pos.z, v: [v.x, v.y, v.z], cam: s.camera.position.toArray() };
    });
    if (r.aim.ok && Math.abs(r.aim.y - r.gy) < 1.5 && r.aim.lock === r.car) pass(`${track}: the mouse crosshair finds the road ${r.gy.toFixed(1)} m up and locks on to the car there`);
    else fail(`${track}: crosshair not on the raised road: ` + JSON.stringify(r));
    if (r.thrown) pass(`${track}: a rocket at a car ${r.gy.toFixed(1)} m up hits it`); else fail(`${track}: rocket missed a raised car: ` + JSON.stringify(r));
    if (r.scorchY != null && Math.abs(r.scorchY - r.gy) < 1.5) pass(`${track}: the blast sits on the road at the car's height`); else fail(`${track}: blast at the wrong height: ` + JSON.stringify(r));
    // a road over a road: a blast on the top level leaves a car on the bottom one alone
    const st = await page.evaluate(async () => {
      const W = window.__weapons, s = window.__shunt, sk = W.stacked(); if (!sk) return null;
      const lo = W.sample(sk.lo), hi = W.sample(sk.hi), c = s.cars.find(q => q.active && q.alive);
      if (s.state !== 'race') return { skipped: true };
      for (let f = 0; f < 6; f++) { c.pos.x = lo.x; c.pos.z = lo.z; c.idx = sk.lo; c.vel.set(0, 0); await new Promise(r => requestAnimationFrame(r)); }
      c.spin = 0; c.vy = 0; c.shield = 0;
      W.blast(hi.x, hi.z, 9, 20, undefined, hi.y);
      return { spin: c.spin, vy: c.vy, lo: lo.y, hi: hi.y, carY: W.carY(c) };
    });
    if (st && st.skipped) fail(`${track}: the round ended before the two-level check`);
    else if (!st) pass(`${track}: no road passes over itself (nothing to check)`);
    else if (st.spin < 0.1 && st.vy < 1) pass(`${track}: a blast on the upper road (${st.hi.toFixed(0)} m) leaves a car on the road below (${st.lo.toFixed(0)} m) alone`);
    else fail(`${track}: a blast hit a car on another level: ` + JSON.stringify(st));
  }
  if (errors.length) fail('Page errors: ' + errors.join(' | ')); else pass('No page errors');
} catch (e) { fail(e.message); }
await browser.close(); site.close && site.close();
done('ground hits');
