// Knock-outs, weapon crates and spun computer cars (Quentin, 12-16):
//  - a car that leaves the TV picture is out straight away, no slow-motion pause
//  - a computer car that picks up an item doesn't fire it the instant it touches the crate
//  - a computer car spun round to face backwards turns round and races on, instead of reversing down the track
//   node tests/ai-ko.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
const start = async (opt = { weapons: true, slots: ['ai', 'ai', 'ai', 'ai'] }) => {
  await page.evaluate(o => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'test'; s.settings.mode = 'knockout'; s.settings.weapons = o.weapons; s.settings.slots = o.slots; s.startMatch(); }, opt);
  await waitFor(page, () => window.__shunt.state === 'race', null, 20000, 'race never started');
  await page.waitForTimeout(4000);
};
// Everything below is timed in game time (raceT), not wall-clock time: on slow software graphics
// the game runs a fraction of real time, so wall-clock checks failed at random.
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__weapons, null, 30000, 'game never loaded');
  await start();
  pass('A four-computer race starts on Test Hill');

  // 1) spun car: face it backwards while it is still rolling forwards, at full speed.
  //    A fresh race for each try; a try that the round ends under (a car fell off) is run again.
  //    Only two cars and no weapons, and the other car is held still once the spun car is clear of it:
  //    with a full pack, oil, mines and rams shoved the spun car about and the check failed at random.
  let spun;
  for (let tryNo = 0; tryNo < 3; tryNo++) {
    await start({ weapons: false, slots: ['ai', 'ai', 'off', 'off'] });
    await page.evaluate(() => { window.__shunt.tuning.ko.maxGap = 0; }); // two cars: don't let the other one drop out and end the round
    spun = await page.evaluate(async () => {
    const s = window.__shunt, cars = s.cars.filter(c => c.active && c.alive);
    const c = cars.sort((a, b) => b.prog - a.prog)[0]; // the leader, so the camera stays on it
    // wait (up to 10 s of game time) for a gap, so the other car doesn't shove the spun car backwards
    const gap = () => Math.min(...s.cars.filter(o => o !== c && o.active && o.alive).map(o => Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z)));
    const w0 = s.raceT;
    while (gap() < 15 && s.raceT - w0 < 10 && s.state === 'race') { for (const o of s.cars) o.off = Math.min(o.off, -60); await new Promise(r => requestAnimationFrame(r)); }
    const others = s.cars.filter(o => o !== c), park = others.map(o => ({ o, x: o.pos.x, z: o.pos.z, h: o.h }));
    c.h += Math.PI; const p0 = c.prog, g0 = s.raceT;
    let worst = 0, okFor = 0, last = s.raceT;
    while (s.raceT - g0 < 8 && s.state === 'race') { // 8 s of game time
      for (const o of s.cars) o.off = Math.min(o.off, -60); // nobody gets knocked out during this check
      for (const p of park) { p.o.pos.x = p.x; p.o.pos.z = p.z; p.o.h = p.h; p.o.vel.set(0, 0); } // the other car waits
      await new Promise(r => requestAnimationFrame(r));
      const gdt = s.raceT - last; last = s.raceT;
      const vf = c.vel.x * Math.sin(c.h) + c.vel.y * Math.cos(c.h);
      if (vf < -6) worst += gdt; // driving backwards at speed
      okFor = vf > 8 ? okFor + gdt : 0;
    }
    return { reversing: +worst.toFixed(1), forwardFor: +okFor.toFixed(1), gained: Math.round(c.prog - p0), game: +(s.raceT - g0).toFixed(1), whole: s.raceT - g0 >= 8 };
    });
    if (spun.whole) break;
  }
  if (spun.reversing <= 2 && spun.forwardFor >= 2) pass(`A spun computer car turns round (${spun.reversing} s going backwards) and drives on forwards`);
  else fail('Spun computer car: ' + JSON.stringify(spun));

  await page.evaluate(() => { window.__shunt.tuning.ko.maxGap = 75; });
  await start(); // fresh race for each check
  // 2) item hold: a computer car given an oil slick with a rival 10 m behind doesn't drop it at once
  const held = await page.evaluate(async () => {
    const s = window.__shunt, w = window.__weapons, act = s.cars.filter(x => x.active && x.alive).sort((a, b) => b.prog - a.prog);
    const c = act[0], r = act[1], fx = Math.sin(c.h), fz = Math.cos(c.h);
    const h0 = w.hazards; w.giveItem(c, 'oil');
    let dropped = false; const t0 = performance.now();
    while (performance.now() - t0 < 1000) {
      r.pos.x = c.pos.x - fx * 10; r.pos.z = c.pos.z - fz * 10; r.h = c.h; r.vel.copy(c.vel); r.idx = c.idx; r.off = -60;
      if (w.hazards > h0 || c.item !== 'oil') dropped = true;
      await new Promise(q => requestAnimationFrame(q));
    }
    return { dropped, hold: +(c.holdT || 0).toFixed(1) };
  });
  if (!held.dropped) pass('A computer car holds a new item for a moment instead of firing it on the crate');
  else fail('Item hold: ' + JSON.stringify(held));

  await start();
  // 3) knock-out: put the last car back on the road far behind the leader (off the picture)
  //    and time, in game time, from leaving the picture to being out
  const ko = await page.evaluate(async () => {
    const s = window.__shunt, act = () => s.cars.filter(c => c.active && c.alive).sort((a, b) => b.prog - a.prog);
    for (const o of s.cars) o.off = 0;
    const lead = act()[0], p = { x: lead.pos.x, z: lead.pos.z, h: lead.h, idx: lead.idx };
    // wait until the leader is 120 m on from this spot (however long that takes on slow graphics)
    const t0 = performance.now();
    while (Math.hypot(lead.pos.x - p.x, lead.pos.z - p.z) < 120 && performance.now() - t0 < 60000 && s.state === 'race') {
      for (const o of s.cars) o.off = Math.min(o.off, -60);
      await new Promise(r => setTimeout(r, 100));
    }
    const c = act()[act().length - 1];
    if (c === lead) return { out: false, why: 'only the leader left' };
    c.off = 0;
    let gOff = -1, gOut = -1;
    const g0 = s.raceT;
    while (s.state === 'race' && s.raceT - g0 < 5) {
      c.pos.x = p.x; c.pos.z = p.z; c.h = p.h; c.idx = p.idx; c.vel.set(0, 0); // parked on the road behind
      await new Promise(r => requestAnimationFrame(r));
      if (gOff < 0 && c.off > 0) gOff = s.raceT;
      if (!c.alive) { gOut = s.raceT; break; }
    }
    return { out: !c.alive, falling: !!c.falling, shown: c.mesh.group.visible, ms: gOff >= 0 && gOut >= 0 ? Math.round((gOut - gOff) * 1000) : -1, gOff, gOut };
  });
  if (ko.out && !ko.falling && !ko.shown && ko.ms >= 0 && ko.ms < 1000) pass(`A car left behind is out ${ko.ms} ms (game time) after leaving the picture, and vanishes`);
  else fail('Knock-out: ' + JSON.stringify(ko));

  // 4) too far back (Quentin, 12-17): a car more than TUNING.ko.maxGap metres of road behind the leader is out,
  //    even while the camera could still fit it. Off-screen knock-outs are switched off for this check.
  await start({ weapons: false, slots: ['ai', 'ai', 'ai', 'off'] });
  const far = await page.evaluate(async () => {
    const s = window.__shunt, ko = s.tuning.ko;
    const keep = ko.offGrace; ko.offGrace = 1e9;
    try {
      const act = s.cars.filter(c => c.active && c.alive).sort((a, b) => b.prog - a.prog);
      const lead = act[0], near = act[1], back = act[2], N = s.N;
      const put = (c, metres) => { const k = ((lead.idx - Math.round(metres / s.spacing)) % N + N) % N; const p = s.trackPoint(k, 0);
        c.pos.x = p.x; c.pos.z = p.z; c.idx = k; c.prog = lead.prog - Math.round(metres / s.spacing); c.vel.copy(lead.vel); c.h = lead.h; c.off = 0; };
      const g0 = s.raceT; let tOut = -1;
      while (s.raceT - g0 < ko.gapGrace + 1.5 && s.state === 'race') {
        put(near, ko.maxGap * 0.5); if (tOut < 0) put(back, ko.maxGap + 15);
        await new Promise(r => requestAnimationFrame(r));
        if (tOut < 0 && !back.alive) tOut = s.raceT - g0;
      }
      return { backOut: !back.alive, nearIn: near.alive, tOut: +tOut.toFixed(2), maxGap: ko.maxGap, grace: ko.gapGrace };
    } finally { ko.offGrace = keep; }
  });
  if (far.backOut && far.nearIn && far.tOut >= far.grace - 0.1 && far.tOut < far.grace + 0.4) pass(`A car more than ${far.maxGap} m behind the leader is out after ${far.tOut} s of warning; one half that far back races on`);
  else fail('Too far back: ' + JSON.stringify(far));
} catch (e) { fail(e.message); }
if (errors.length) fail('Errors: ' + errors.slice(0, 5).join(' | ')); else pass('No errors in the browser console');
await browser.close(); site.close();
done('AI and knock-out test');
