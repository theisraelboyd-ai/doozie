// Tsunami Beach: the "BEACH THIS WAY >>>" sign just round the first cliff hairpin (Quentin, 12-18 16:05).
// A car's missile fired down the cliff-top straight knocks the sign down; it lies as a ramp; a car that
// drives up it flies over both hairpins and lands, still racing, on the road down to the beach, a long way
// further round the lap. Car weapons crack and topple the lighthouse too. The island has its houses.
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
try {
  await page.goto(site.url + '?wave=9999');
  await waitFor(page, () => window.__shunt && window.__bsign, null, 30000, 'game never loaded');
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'beach'; s.settings.slots = ['keys', 'ai', 'ai', 'ai']; s.settings.target = 99; s.settings.mode = 'laps'; s.startMatch(); }); // laps: nobody is knocked out of the round while cars are moved about
  await waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'race on the beach never started');
  const B_SP = 2; const ROAD = 11; // its middle at least on the outer verge (the road is 8 m either side of its middle)
  const st = await page.evaluate(() => { const b = window.__bsign.bsign, P = window.__tsuP; let bd = 1e9; for (let k = 0; k < 900; k++) { const p = P(k); bd = Math.min(bd, Math.hypot(p.x - b.L.x, p.z - b.L.z)); }
    return { on: b.on, st: b.st, houses: window.__beach.houses || 0, off: +bd.toFixed(1), br: window.__bsign.breakables().map(o => o.id) }; });
  if (st.br.includes('beachSign') && st.br.includes('lighthouse')) pass('breakables() lists the sign and the lighthouse for weapons to aim at'); else fail('breakables(): ' + JSON.stringify(st.br));
  if (st.on && st.st === 0 && st.off > ROAD) pass(`The BEACH THIS WAY sign stands on the cliff edge just round the first hairpin (${st.off} m from the road's middle)`); else fail('Sign: ' + JSON.stringify(st));
  if (st.houses >= 60) pass(`${st.houses} more houses on the beach front and inland`); else fail(`Only ${st.houses} houses placed`);

  const r = await page.evaluate(async () => {
    const s = window.__shunt, B = window.__bsign, b = B.bsign, T = window.__tsu, P = window.__tsuP;
    T.tsu.at = 1e9; T.ko.offGrace = 99; // no wave, and no knock-outs for cars placed away from the camera
    const place = (c, x, z, h, v) => {
      c.alive = true; c.falling = false; c.respawnT = 0; c.y = 0; c.vy = 0; c.gyTick = null; c.spin = 0; c.off = 0; c.mesh.group.visible = true;
      c.pos.x = x; c.pos.z = z; c.h = h; c.vel.set(Math.sin(h) * v, Math.cos(h) * v);
      let bi = 0, bd = 1e18; for (let j = 0; j < 900; j++) { const q = P(j), d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; bi = j; } } c.prog += ((bi - c.idx + 1350) % 900) - 450; c.idx = bi;
    };
    // a missile fired down the straight at the sign
    // from the middle of the road, 100 m back: it curls onto the sign, which stands on the grass beside the corner
    const k = b.kF - Math.round(22 / B.spacing), p = P(k), c0 = s.cars[0];
    place(c0, p.x, p.z, Math.atan2(p.tx, p.tz), 0);
    B.missile(0);
    const t0 = performance.now(); while (performance.now() - t0 < 5000 && b.st !== 2) await new Promise(r => setTimeout(r, 50));
    const down = b.st;
    // up the ramp at speed
    const c = s.cars[1]; place(c, b.F.x - b.u.x * 25, b.F.z - b.u.z * 25, Math.atan2(b.u.x, b.u.z), 30); b.greedy.add(c); // a computer car that fancies it
    const p0 = c.prog; let flew = false, top = 0; const t1 = performance.now();
    while (performance.now() - t1 < 7000) {
      await new Promise(r => setTimeout(r, 50));
      if (c.bsFly) flew = true; top = Math.max(top, (c.gy || 0) + (c.y || 0));
      if (flew && !c.bsFly && !c.air) break;
    }
    await new Promise(r => setTimeout(r, 600));
    const landK = c.idx, ok = c.alive && !c.falling;
    // the lighthouse: two missile blasts beside it; it falls across the road as a jump
    const L = window.__beach.lighthouse, sm = window.__smash.smash;
    B.blast(L.x, L.z); await new Promise(r => setTimeout(r, 1300)); B.blast(L.x, L.z);
    const t2 = performance.now(); while (performance.now() - t2 < 4000 && sm.lh.st !== 3) await new Promise(r => setTimeout(r, 50));
    // a car at speed down the road at it: it goes up the rubble and takes off
    const kk = (L.k - Math.round(30 / B.spacing) + 900) % 900, q = P(kk), c2 = s.cars[2];
    place(c2, q.x, q.z, Math.atan2(q.tx, q.tz), 30);
    let lhAir = 0; const t3 = performance.now();
    while (performance.now() - t3 < 2500) { await new Promise(r => setTimeout(r, 30)); if (c2.air) lhAir = Math.max(lhAir, c2.y || 0); }
    // the next wave (dev builds repeat it) leaves them both down
    window.__tsu.reset(); await new Promise(r => setTimeout(r, 200));
    return { down, flew, top: +top.toFixed(1), landK, kL: b.kL, ok, gained: c.bsSkip || 0, lh: sm.lh.st, cover: +sm.len.toFixed(1), lhAir: +lhAir.toFixed(1), after: [b.st, sm.lh.st], state: s.state };
  });
  if (r.down === 2) pass('A missile fired at it coming out of the first hairpin knocks the sign down into a ramp'); else fail('Sign after a missile: ' + JSON.stringify(r));
  if (r.flew && r.ok && Math.abs(r.landK - r.kL) < 30 && r.gained > 25 && r.gained < 80) pass(`A car up the ramp flies over the second hairpin (up to ${r.top} m) and lands racing on the road down to the beach, ${(r.gained * B_SP).toFixed(0)} m of road skipped (not so much that the hairpin drivers are out of it)`);
  else fail('Ramp flight: ' + JSON.stringify(r));
  if (r.lh >= 2) pass(`Two car-weapon blasts topple the lighthouse, right across the road (${r.cover} m long)`); else fail('Lighthouse after two blasts: ' + JSON.stringify(r));
  if (r.lhAir > 0.5) pass(`The fallen lighthouse is a jump: a car at speed flies ${r.lhAir} m off it`); else fail('Lighthouse jump: ' + JSON.stringify(r));
  if (r.after[0] === 2 && r.after[1] === 3) pass('The next wave leaves the sign and the lighthouse down (only a new match stands them up)'); else fail('After the next wave: ' + JSON.stringify(r));
} catch (e) { fail(e.message); }
if (errors.length) fail('Console errors:\n  ' + errors.join('\n  ')); else pass('No console errors');
await browser.close(); site.close();
done('Beach sign test');
