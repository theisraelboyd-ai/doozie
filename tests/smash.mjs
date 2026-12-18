// Beach smash test: spectators break the Tsunami Beach scenery. A mouse-gunner rocket smashes a beach hut
// (a weapon crate drops by the road), two hits topple the lighthouse into a hump across part of the road
// (a clear lane stays), and with the boat ramp blown up a car driving into the river falls in.   node tests/smash.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
try {
  await page.goto(site.url + '?wave=24');
  await waitFor(page, () => window.__shunt && window.__smash, null, 30000, 'game never loaded');
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'beach'; s.settings.weapons = true; s.settings.slots = ['keys', 'ai', 'ai', 'ai']; s.settings.target = 99; s.startMatch(); });
  await waitFor(page, () => window.__smash.smash.on && window.__shunt.state === 'race', null, 30000, 'race on the beach never started');
  pass(`Race on Tsunami Beach: ${await page.evaluate(() => window.__smash.targets().length)} things spectators can break`);

  // boat ramp: wait for the sea to drain, blow the ramp, drive a car into the river
  // rounds end fast (instant knock-outs): try the run in a live round, up to three times
  let run = null;
  for (let attempt = 0; attempt < 3 && !(run && run.down && run.fell); attempt++) {
    await waitFor(page, () => { const o = window.__tsu.open(); if (o) window.__tsu.tsu.freeze = true; return o && window.__shunt.state === 'race'; }, null, 150000, 'no live round with the seabed open'); // hold the sea out once it drains
    run = await page.evaluate(async () => {
      const s = window.__shunt, t = window.__tsu.tsu, S = window.__smash, c = s.cars[1];
      t.freeze = true; // hold the wave clock still (seabed open)
      if (!S.smash.ramp.down) { const rm = S.targets().find(o => o.kind === 'ramp'); if (!rm) return { err: 'no ramp target' }; S.rocket(rm.x, rm.z); }
      const r = S.smash.rampSave, down = S.smash.ramp.down && !t.ramp;
      c.alive = true; c.falling = false; c.pos.x = r.x - r.dx * 8; c.pos.z = r.z - r.dz * 8; c.y = 0; c.vy = 0;
      let bi = 0, bd = 1e18; for (let k = 0; k < 900; k++) { const p = window.__tsuP(k), d = (p.x - c.pos.x) ** 2 + (p.z - c.pos.z) ** 2; if (d < bd) { bd = d; bi = k; } } c.idx = bi;
      c.h = Math.atan2(r.dx, r.dz); c.vel.set(r.dx * 18, r.dz * 18); t.greedy.add(c);
      const t0 = performance.now(); while (performance.now() - t0 < 6000 && c.alive && !c.falling && s.state === 'race') await new Promise(r => setTimeout(r, 30));
      return { down, fell: !c.alive || c.falling, state: s.state };
    });
  }
  if (run.down && run.fell) pass('With the boat ramp blown up, a car on the shortcut falls into the river'); else fail('Ramp/river: ' + JSON.stringify(run));
  await waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'no live round');
  const hut = await page.evaluate(() => {
    const S = window.__smash, t = S.targets().find(o => o.kind === 'hut'), c0 = S.crates();
    const n0 = S.smash.huts.filter(h => h.down).length; S.rocket(t.x, t.z);
    return { down: S.smash.huts.filter(h => h.down).length - n0, hidden: !window.__beach.looseHuts[t.n].g.visible, crates: S.crates() - c0 };
  });
  if (hut.down === 1 && hut.hidden && hut.crates === 1) pass('A mouse rocket smashes a beach hut and a weapon crate drops out'); else fail('Hut smash: ' + JSON.stringify(hut));

  await waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'no live round');
  // lighthouse: one hit cracks it, the second topples it
  const lh1 = await page.evaluate(async () => {
    const S = window.__smash, t = S.targets().find(o => o.kind === 'lh');
    S.rocket(t.x, t.z); const a = S.smash.lh.st;
    await new Promise(r => setTimeout(r, 1200)); S.rocket(t.x, t.z);
    return { a, b: S.smash.lh.st };
  });
  if (lh1.a === 1 && lh1.b >= 2) pass('First hit cracks the lighthouse, the second brings it down'); else fail('Lighthouse hits: ' + JSON.stringify(lh1));
  await waitFor(page, () => window.__smash.smash.lh.st === 3, null, 20000, 'the lighthouse never landed');
  const hump = await page.evaluate(() => {
    const S = window.__smash, L = window.__beach.lighthouse, d = S.smash.dir, P = window.__tsuP(L.k);
    // the middle of the road where the tower crosses it, and the far lane
    let maxH = 0, clear = 0;
    for (let lat = -10; lat <= 10; lat += 0.5) {
      const x = P.x + P.nx * lat, z = P.z + P.nz * lat;
      // walk along the road near the tower to find its highest point in this lane
      let best = 0; for (let a = -12; a <= 12; a += 0.5) best = Math.max(best, S.hump(x + P.tx * a, z + P.tz * a));
      maxH = Math.max(maxH, best); if (best === 0 && Math.abs(lat) <= 8) clear++;
    }
    return { maxH: +maxH.toFixed(2), clearLanes: clear * 0.5 };
  });
  // Quentin 12-18 15:30: the fallen lighthouse covers the whole road as a jump (no clear lane any more)
  if (hump.maxH > 1 && hump.clearLanes <= 1) pass(`The fallen lighthouse is a ${hump.maxH} m jump right across the road`);
  else fail('Fallen lighthouse hump: ' + JSON.stringify(hump));

} catch (e) { fail(e.message); }
if (errors.length) fail('Console errors:\n  ' + errors.join('\n  ')); else pass('No console errors');
await browser.close(); site.close();
done('Beach smash test');
