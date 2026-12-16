// Knock-outs, weapon crates and spun computer cars (Quentin, 12-16):
//  - a car that leaves the TV picture is out straight away, no slow-motion pause
//  - a computer car that picks up an item doesn't fire it the instant it touches the crate
//  - a computer car spun round to face backwards turns round and races on, instead of reversing down the track
//   node tests/ai-ko.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
const start = async () => {
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'test'; s.settings.mode = 'knockout'; s.settings.weapons = true; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 20000, 'race never started');
  await page.waitForTimeout(4000);
};
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__weapons, null, 30000, 'game never loaded');
  await start();
  pass('A four-computer race starts on Test Hill');

  // 1) spun car: face it backwards while it is still rolling forwards, at full speed
  const spun = await page.evaluate(async () => {
    const s = window.__shunt, cars = s.cars.filter(c => c.active && c.alive);
    const c = cars.sort((a, b) => b.prog - a.prog)[0]; // the leader, so the camera stays on it
    for (const o of s.cars) if (o !== c) o.off = -60; // nobody gets knocked out during this check
    c.h += Math.PI; const p0 = c.prog;
    let worst = 0, okFor = 0;
    for (let i = 0; i < 80; i++) { // 8 s
      await new Promise(r => setTimeout(r, 100));
      for (const o of s.cars) o.off = Math.min(o.off, -60);
      const vf = c.vel.x * Math.sin(c.h) + c.vel.y * Math.cos(c.h), sp = Math.hypot(c.vel.x, c.vel.y);
      if (vf < -6) worst += 0.1; // driving backwards at speed
      okFor = vf > 8 ? okFor + 0.1 : 0;
    }
    return { reversing: +worst.toFixed(1), forwardFor: +okFor.toFixed(1), gained: Math.round(c.prog - p0) };
  });
  if (spun.reversing <= 1.5 && spun.forwardFor >= 2) pass(`A spun computer car turns round (${spun.reversing} s going backwards) and drives on forwards`);
  else fail('Spun computer car: ' + JSON.stringify(spun));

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

  // 3) knock-out: put the last car back where the leader was 4 s ago (on the road, off the picture)
  //    and time from leaving the picture to being out
  const ko = await page.evaluate(async () => {
    const s = window.__shunt, act = () => s.cars.filter(c => c.active && c.alive).sort((a, b) => b.prog - a.prog);
    for (const o of s.cars) o.off = 0;
    const lead = act()[0], trail = [];
    for (let i = 0; i < 40; i++) { trail.push({ x: lead.pos.x, z: lead.pos.z, h: lead.h, idx: lead.idx, prog: lead.prog }); await new Promise(r => setTimeout(r, 100)); }
    const c = act()[act().length - 1], p = trail[0];
    c.pos.x = p.x; c.pos.z = p.z; c.h = p.h; c.idx = p.idx; c.vel.set(0, 0); c.off = 0;
    let tOff = 0; const t0 = performance.now();
    while (c.alive && performance.now() - t0 < 5000) {
      c.vel.set(0, 0);
      if (!tOff && c.off > 0) tOff = performance.now();
      await new Promise(r => requestAnimationFrame(r));
    }
    return { out: !c.alive, falling: !!c.falling, ms: tOff ? Math.round(performance.now() - tOff) : -1 };
  });
  if (ko.out && !ko.falling && ko.ms >= 0 && ko.ms < 600) pass(`A car left behind is out ${ko.ms} ms after leaving the picture, no wait`);
  else fail('Knock-out: ' + JSON.stringify(ko));
} catch (e) { fail(e.message); }
if (errors.length) fail('Errors: ' + errors.slice(0, 5).join(' | ')); else pass('No errors in the browser console');
await browser.close(); site.close();
done('AI and knock-out test');
