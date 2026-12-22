// Tsunami Beach wave test: a race on the beach with the wave forced early (?wave=24), checking every
// beat of it happens: gulls take off, the sea drains, a car can sit on the open seabed, the TV
// the wave hits in the normal view, and the track stays wrecked (flood, boat/washout, huts).   node tests/tsunami.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
try {
  await page.goto(site.url + '?wave=24');
  await waitFor(page, () => window.__shunt && window.__tsu, null, 30000, 'game never loaded');
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'beach'; s.settings.slots = ['keys', 'ai', 'ai', 'ai']; s.settings.target = 99; s.tuning.ko.botsOnly = 0; s.startMatch(); }); // a long match, so it can't end before the wave on slow graphics
  await waitFor(page, () => window.__tsu.tsu.on && window.__shunt.state === 'race', null, 20000, 'race on the beach never started');
  pass('A race starts on Tsunami Beach with the wave armed');

  await waitFor(page, () => window.__beach.gulls.length && window.__beach.gulls.every(g => g.flee), null, 100000, 'the gulls never took off');
  pass(`All ${await page.evaluate(() => window.__beach.gulls.length)} seagulls take off at once (the first clue)`);

  await waitFor(page, () => window.__beach.water.position.y < window.__beach.bayFloor - 0.5, null, 90000, 'the sea never drained');
  pass('The sea drains out of the bay');

  // put the keyboard car (no one pressing anything) out on the open seabed
  const sat = await page.evaluate(async () => {
    const s = window.__shunt, t = window.__tsu.tsu, c = s.cars[0];
    c.pos.x = t.origin.x; c.pos.z = t.origin.z; c.vel.set(0, 0); c.alive = true; c.falling = false; c.mesh.group.visible = true; // a knocked-out car is hidden now: show it again
    c.idx = t.bk;
    await new Promise(r => setTimeout(r, 600));
    return { alive: c.alive, falling: c.falling, gy: c.gy };
  });
  if (sat.alive && !sat.falling && sat.gy < -1) pass(`A car can sit on the open seabed (ground ${sat.gy.toFixed(1)} m, below the road)`);
  else fail('A car on the open seabed: ' + JSON.stringify(sat));

  // a computer car takes the shortcut: across the seabed, off the boat ramp over the river (never landing in it), back onto the road, still racing
  // rounds end fast now (instant knock-outs): try the run in a live round, up to three times
  let run = null;
  for (let attempt = 0; attempt < 3 && !(run && run.ok); attempt++) {
  await waitFor(page, () => window.__shunt.state === 'race' && window.__tsu.open(), null, 60000, 'no live round with the seabed open');
  run = await page.evaluate(async () => {
    const s = window.__shunt, t = window.__tsu.tsu, c = s.cars[1], r = t.ramp;
    t.freeze = true; // hold the wave clock still (seabed open) while the car makes its run
    const toasts = [], ob = new MutationObserver(() => toasts.push(document.getElementById('toast').textContent)); ob.observe(document.getElementById('toast'), { childList: true, subtree: true, characterData: true });
    // 30 m before the boat ramp, on the shortcut line, at speed
    c.alive = true; c.falling = false; c.mesh.group.visible = true; c.pos.x = r.x - r.dx * 30; c.pos.z = r.z - r.dz * 30; c.y = 0; c.vy = 0;
    let bi = 0, bd = 1e18; for (let k = 0; k < 900; k++) { const p = window.__tsuP(k), d = (p.x - c.pos.x) ** 2 + (p.z - c.pos.z) ** 2; if (d < bd) { bd = d; bi = k; } } c.idx = bi;
    c.h = Math.atan2(r.dx, r.dz); c.vel.set(r.dx * 28, r.dz * 28); t.greedy.add(c);
    let air = 0, sea = false, back = false, wet = false, t0 = performance.now();
    while (performance.now() - t0 < 14000 && c.alive && !back) {
      await new Promise(r => setTimeout(r, 50));
      if (s.state !== 'race') break; if (c.tsuSea) sea = true; air = Math.max(air, c.y || 0); if (!c.air && (c.gy || 0) < window.__beach.bayFloor - 1.5) wet = true;
      if (sea && !c.tsuSea && (c.gy || 0) < 4 && !c.air) back = true;
    }
    ob.disconnect(); t.freeze = false;
    return { ok: sea && air > 0.8 && back && c.alive && !wet, wet, sea, air: +air.toFixed(1), back, alive: c.alive, gy: c.gy, f: +(c.idx / 900).toFixed(3), state: s.state, toasts: toasts.slice(-3) };
  });
  }
  if (run.ok) pass(`A car takes the seabed shortcut, flies ${run.air} m high off the boat ramp over the river and rejoins the road`);
  else fail('Seabed shortcut run: ' + JSON.stringify(run));

  await waitFor(page, () => !window.__tsu.tsu.cut && window.__tsu.tsu.rel > 0.5, null, 90000, 'the wave never reached the beach');
  const cam = await page.evaluate(() => window.__shunt.camera.position.distanceTo(window.__tsu.tsu.camPos));
  if (cam > 3) pass('The wave hits in the normal race view (no hard cut)'); else fail('The camera cut to the beach shot');

  await waitFor(page, () => { const t = window.__tsu.tsu; return t.wrecked && t.wreck && Math.abs(window.__beach.water.position.y - 0.35) < 0.05; }, null, 40000, 'the track never settled into its wrecked state');
  const wr = await page.evaluate(() => { const t = window.__tsu.tsu; return { layout: t.layout, features: t.features.map(f => f.kind), huts: t.debris.length }; });
  if (wr.features.length && wr.huts) pass(`The track stays wrecked: flooded beach road, ${wr.features.join(' + ')}, ${wr.huts} loose huts (layout ${wr.layout})`);
  else fail('Wrecked track is missing pieces: ' + JSON.stringify(wr));

  // (Quentin, B53: after the wave every car kept dying at the washout and respawning in front of it)
  // with the washed-out road in place, slow cars go round it on the inside strip and a fast car jumps it
  // in a fresh round, so no car is still counted as knocked out from earlier (one brought back while
  // out stays falling); the wave is held off and the washout put in by hand
  await page.evaluate(() => { window.__tsu.C.devRepeat = 0; window.__shunt.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'no fresh round for the washout check');
  const gap = await page.evaluate(async () => {
    const s = window.__shunt, T = window.__tsu, t = T.tsu;
    t.at = 1e9; T.C.devRepeat = 0; // no wave during this check, and keep the wreck in place
    // the cars are placed away from where the camera is looking: don't knock them out as left behind
    // before the camera catches up (this, not the washout, killed them at the first sample)
    const grace = T.ko.offGrace; T.ko.offGrace = 99;
    T.wreck(1); // 'Washed-out road' at Harbour corner
    const f = t.features.find(x => x.kind === 'gap'), k = f.k0, P = window.__tsuP;
    const toasts = [], ob = new MutationObserver(() => toasts.push(document.getElementById('toast').textContent)); ob.observe(document.getElementById('toast'), { childList: true, subtree: true, characterData: true });
    const p = P(k), place = (c, back, lat, v) => {
      c.alive = true; c.falling = false; c.mesh.group.visible = true; c.respawnT = 0; c.ghostT = 0; c.y = 0; c.vy = 0; c.gyTick = null; c.spin = 0; c.off = 0;
      c.pos.x = p.x - p.tx * back + p.nx * lat; c.pos.z = p.z - p.tz * back + p.nz * lat; c.h = Math.atan2(p.tx, p.tz); c.vel.set(p.tx * v, p.tz * v);
      let bi = 0, bd = 1e18; for (let j = 0; j < 900; j++) { const q = P(j), d = (q.x - c.pos.x) ** 2 + (q.z - c.pos.z) ** 2; if (d < bd) { bd = d; bi = j; } } c.prog += ((bi - c.idx + 1350) % 900) - 450; c.idx = bi;
    };
    const cs = s.cars;
    place(cs[0], -22, -9, 0);           // the keyboard car (nobody driving), parked past the gap
    place(cs[1], 25, 0, 10); place(cs[2], 20, -4, 9); // slow, in the middle of the road: steer round the inside or jump
    place(cs[3], 28, -3, 24);           // fast: over the kicker
    // each car counts as through once it is alive and racing 12 m past the far side of the gap
    const through = [false, false, false], best = [-99, -99, -99], trail = [[], [], []], t0 = performance.now();
    while (performance.now() - t0 < 9000 && !through.every(Boolean)) {
      await new Promise(r => setTimeout(r, 50));
      [1, 2, 3].forEach((i, n) => { const c = cs[i], dx = c.pos.x - p.x, dz = c.pos.z - p.z, sa = dx * p.tx + dz * p.tz;
        if (c.alive && !c.falling) { best[n] = Math.max(best[n], Math.round(sa)); if (sa > T.gapLen + 12) through[n] = true; }
        trail[n].push(`${Math.round(sa)},${(dx * p.nx + dz * p.nz).toFixed(0)},${c.vel.length().toFixed(0)}${c.falling ? 'F' : c.alive ? '' : 'X'}`); });
    }
    ob.disconnect(); T.ko.offGrace = grace;
    return { through, best, trail: trail.map((t, n) => through[n] ? '' : t.filter((_, j) => j % 3 === 0).slice(-25).join(' ')), washout: toasts.filter(x => /washout/.test(x)).length, state: s.state, toasts: toasts.slice(-6) };
  });
  if (gap.through.every(Boolean) && !gap.washout) pass('After the wave, slow cars squeeze round the washout on the inside and a fast car jumps it');
  else fail('Washout after the wave: ' + JSON.stringify(gap));
} catch (e) { fail(e.message + ' ' + JSON.stringify(await page.evaluate(() => ({ state: window.__shunt.state, rel: window.__tsu.tsu.rel, sea: window.__beach.water.position.y, wrecked: window.__tsu.tsu.wrecked })))); }
if (errors.length) fail('Console errors:\n  ' + errors.join('\n  ')); else pass('No console errors');
await browser.close(); site.close();
done('Tsunami wave test');
