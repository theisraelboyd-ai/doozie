// Tsunami Beach: the new cliff top (Quentin, 12-18 16:33). The road follows his red line in S-bends; along
// the old straight line stand beach mansions, and three routes jump roof to roof and back onto the road.
// The first one opens when the BEACH THIS WAY sign is shot down onto the first roof.
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
try {
  await page.goto(site.url + '?wave=9999');
  await waitFor(page, () => window.__shunt && window.__roofs && window.__bsign, null, 30000, 'game never loaded');
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'beach'; s.settings.slots = ['keys', 'ai', 'ai', 'ai']; s.settings.target = 99; s.settings.mode = 'laps'; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'race on the beach never started');
  const lay = await page.evaluate(() => {
    const R = window.__roofs, r1 = R.roofs.routes[0];
    const mid = { x: r1.A.x + r1.ux * 90, z: r1.A.z + r1.uz * 90 };
    return { routes: R.roofs.routes.map(r => r.name), mans: R.roofs.routes.reduce((a, r) => a + r.mans.length, 0), closed: !R.roofAt(mid.x, mid.z), signOn: window.__bsign.bsign.on,
      secs: R.sections() };
  });
  if (lay.routes.length === 3 && lay.mans === 6) pass(`Three roof routes over ${lay.mans} beach mansions`); else fail('Routes: ' + JSON.stringify(lay));
  if (!lay.secs.includes('Cliff hairpins') && lay.secs.includes('Mansion row') && lay.secs.includes('Cliff bends')) pass('The hairpins are gone: the road runs in S-bends round the mansions'); else fail('Sections: ' + JSON.stringify(lay.secs));
  if (lay.closed && lay.signOn) pass('The first route is shut while the BEACH THIS WAY sign stands'); else fail('Route 1 with the sign up: ' + JSON.stringify(lay));

  // drive a computer car down each route (the sign shot down first)
  const res = [];
  for (let n = 0; n < 3; n++) {
    const r = await page.evaluate(async n => {
      const s = window.__shunt, R = window.__roofs, B = window.__bsign, T = window.__tsu, P = window.__tsuP;
      T.tsu.at = 1e9; T.ko.offGrace = 99; window.__shunt.TUNING && 0;
      if (n === 0) { B.hit(1); const t0 = performance.now(); while (performance.now() - t0 < 4000 && B.bsign.st !== 2) await new Promise(r => setTimeout(r, 50)); }
      const rt = R.roofs.routes[n], c = s.cars[1 + n];
      R.roofs.greedy.clear(); window.__roofsShare && 0;
      const share = s.TUNING ? s.TUNING.roofs : null;
      const x = rt.A.x + rt.ux * 5, z = rt.A.z + rt.uz * 5, h = Math.atan2(rt.ux, rt.uz), v = 30;
      c.alive = true; c.falling = false; c.respawnT = 0; c.y = 0; c.vy = 0; c.gyTick = null; c.spin = 0; c.off = 0; c.mesh.group.visible = true;
      c.pos.x = x; c.pos.z = z; c.h = h; c.vel.set(Math.sin(h) * v, Math.cos(h) * v);
      let bi = 0, bd = 1e18; for (let j = 0; j < 900; j++) { const q = P(j), d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; bi = j; } } c.prog += ((bi - c.idx + 1350) % 900) - 450; c.idx = bi;
      for (const k of [...Array(8).keys()]) R.roofs.greedy.set((1 + n) + ':' + rt.name + ':' + (Math.floor(c.prog / 900) + k - 2), true);
      const p0 = c.prog; const hits = []; let onRoof = 0, maxS = -1e9, top = 0; const t1 = performance.now();
      while (performance.now() - t1 < 9000 && c.alive && !c.falling) {
        await new Promise(r => setTimeout(r, 40));
        const [ss, ll] = R.roofLocal(rt, c.pos.x, c.pos.z); maxS = Math.max(maxS, ss);
        const gy = (c.gy || 0) + (c.y || 0); top = Math.max(top, gy);
        rt.mans.forEach((m, i) => { if (ss > m.a && ss < m.b && Math.abs(ll) < 7 && gy > m.Y - 0.8) { onRoof++; hits[i] = (hits[i] || 0) + 1; } });
        if (ss > rt.len + 25) break;
      }
      return { roofTop: Math.max(...rt.mans.map(m => m.Y)), hits, top: +top.toFixed(1), name: rt.name, alive: c.alive && !c.falling, onRoof, maxS: Math.round(maxS), len: Math.round(rt.len), gained: c.prog - p0 };
    }, n);
    res.push(r);
    if (r.alive && r.hits.length === r.hits.filter(Boolean).length && r.hits.filter(Boolean).length >= 1 && r.top < r.roofTop + 8 && r.maxS > r.len) pass(`${r.name}: a car takes the ramp, jumps the mansion roofs and lands back on the road, still racing (on every roof, never higher than ${(r.top - r.roofTop).toFixed(1)} m over them)`);
    else fail('Roof route: ' + JSON.stringify(r));
  }
} catch (e) { fail(e.message); }
if (errors.length) fail('Console errors:\n  ' + errors.join('\n  ')); else pass('No console errors');
await browser.close(); site.close();
done('Beach roofs test');
