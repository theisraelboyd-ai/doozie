// Tsunami Beach: the beach huts stand out on the sea-side verge where cars meet them, a car smashes
// straight through one, and the beach-goers round them run out of the way (Quentin, 12-19).
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
try {
  await page.goto(site.url + '?wave=9999');
  await waitFor(page, () => window.__shunt && window.__shanties, null, 30000, 'game never loaded');
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'beach'; s.settings.slots = ['keys', 'ai']; s.settings.target = 99; s.settings.mode = 'laps'; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'race on the beach never started');
  const huts = await page.evaluate(() => window.__shanties.huts());
  const onVerge = huts.filter(h => h.lat < 0 && -h.lat < h.edge);
  if (huts.length >= 6 && onVerge.length === huts.length) pass(`${huts.length} beach huts, all on the sea-side verge where cars meet them`); else fail('Huts: ' + JSON.stringify(huts.slice(0, 4)) + ' n=' + huts.length);
  const crowd = await page.evaluate(() => window.__shanties.shan.list.length);
  if (crowd >= huts.length * 2) pass(`${crowd} beach-goers stand round the huts`); else fail('Crowd: ' + crowd);
  // drive a car along the verge, through a hut
  const run = await page.evaluate(async () => {
    const s = window.__shunt, S = window.__shanties, P = window.__tsuP, c = s.cars[1], h = S.huts()[Math.floor(S.huts().length / 2)];
    window.__tsu.ko.maxGap = 0; window.__tsu.ko.offGrace = 99; s.cars[0].pos.x += 500;
    const k = (h.k - Math.round(40 / s.spacing) + 900) % 900, p = P(k), lat = h.lat, hd = Math.atan2(p.tx, p.tz);
    c.alive = true; c.falling = false; c.y = 0; c.vy = 0; c.gyTick = null; c.off = 0; c.spin = 0;
    c.pos.x = p.x + p.nx * lat; c.pos.z = p.z + p.nz * lat; c.h = hd; c.vel.set(Math.sin(hd) * 22, Math.cos(hd) * 22); c.prog += ((k - c.idx + 1350) % 900) - 450; c.idx = k;
    const near = S.shan.list.filter(q => Math.hypot(q.hx - h.x, q.hz - h.z) < 14);
    let closest = 1e9, moved = 0; const t0 = performance.now(), n0 = S.shan.hits;
    // hold the car on the line for 3 s (the AI would steer back to the road)
    while (performance.now() - t0 < 3000) {
      await new Promise(r => setTimeout(r, 30));
      const kk = c.idx, q = P(kk), l = (c.pos.x - q.x) * q.nx + (c.pos.z - q.z) * q.nz, hh = Math.atan2(q.tx, q.tz);
      c.pos.x += q.nx * (lat - l); c.pos.z += q.nz * (lat - l); c.h = hh; c.vel.set(Math.sin(hh) * 22, Math.cos(hh) * 22);
      for (const pp of near) { closest = Math.min(closest, Math.hypot(pp.x - c.pos.x, pp.z - c.pos.z)); moved = Math.max(moved, Math.hypot(pp.x - pp.hx, pp.z - pp.hz)); }
    }
    return { smashed: S.shan.hits > n0, down: S.huts().filter(x => x.down).length, alive: c.alive && !c.falling, near: near.length, closest: +closest.toFixed(1), moved: +moved.toFixed(1) };
  });
  if (run.smashed && run.down >= 1 && run.alive) pass('A car driving wide smashes straight through a hut and keeps racing'); else fail('Hut smash: ' + JSON.stringify(run));
  if (run.near > 0 && run.moved > 3) pass(`The beach-goers scatter as the car comes (ran up to ${run.moved} m, closest the car got: ${run.closest} m)`); else fail('Scatter: ' + JSON.stringify(run));
  // (Quentin 12-21) when the tsunami comes everyone on the beach screams and runs across the road into the hills
  const flee = await page.evaluate(async () => {
    const S = window.__shanties, t = window.__tsu.tsu, P = window.__tsuP, B = window.__bsign, lead = window.__shunt.tuning.shanties.panicLead;
    S.shan.screamed = false; t.go = true; t.mt = t.at - lead - 0.5;
    const A = window.__tsuAlarm; let banner = false, warp = 0, bannerEarly = 1e9;
    const t0 = performance.now(); while (performance.now() - t0 < 90000 && !(t.rel > 2)) { await new Promise(r => setTimeout(r, 100)); if (A.shown()) { banner = true; bannerEarly = Math.min(bannerEarly, t.rel); } warp = Math.max(warp, A.warp()); }
    const later = performance.now(); while (performance.now() - later < 30000 && !(t.rel > 3)) await new Promise(r => setTimeout(r, 100));
    window.__alarm = { banner, early: +bannerEarly.toFixed(1), warp: +warp.toFixed(2), after: A.shown(), cap: window.__shunt.tuning.tsuAlarm.music };
    const inland = S.shan.list.filter(p => { const q = P(p.k); return (p.x - q.x) * q.nx + (p.z - q.z) * q.nz > B.edge(p.k) + 5; }).length;
    return { n: S.shan.list.length, inland, swept: S.shan.list.filter(p => p.swept).length, screamed: !!S.shan.screamed, rel: +t.rel.toFixed(1) };
  });
  const al = await page.evaluate(() => window.__alarm);
  if (al.banner && al.early < -3 && !al.after) pass(`A flashing TSUNAMI WARNING comes up ${-al.early} s before the wave hits, and goes once it has`); else fail('Tsunami warning banner: ' + JSON.stringify(al));
  if (al.warp <= al.cap + 0.01) pass(`The music stays under the sirens (it sags at most ${al.warp}, no dip to near silence)`); else fail('Music under the sirens: ' + JSON.stringify(al));
  if (flee.screamed && flee.inland >= flee.n * 0.5 && flee.inland + flee.swept === flee.n) pass(`The wave comes: the beach-goers scream and run over the road into the hills (${flee.inland} of ${flee.n} made it; the wave caught ${flee.swept})`); else fail('Run from the wave: ' + JSON.stringify(flee));
} catch (e) { fail(e.message); }
if (errors.length) fail('Console errors:\n  ' + errors.join('\n  ')); else pass('No console errors');
await browser.close(); site.close();
done('Beach shanties test');
