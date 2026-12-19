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
  if (lay.routes.length === 3 && lay.mans === 8) pass(`Three roof routes over ${lay.mans} beach mansions`); else fail('Routes: ' + JSON.stringify(lay));
  if (!lay.secs.includes('Cliff hairpins') && lay.secs.includes('Mansion row') && lay.secs.includes('Cliff bends')) pass('The hairpins are gone: the road runs in S-bends round the mansions'); else fail('Sections: ' + JSON.stringify(lay.secs));
  if (lay.closed && lay.signOn) pass('The first route is shut while the BEACH THIS WAY sign stands'); else fail('Route 1 with the sign up: ' + JSON.stringify(lay));

  // no steps on the road itself where the routes overlap it (a step of even half a metre throws a car up)
  const steps = await page.evaluate(() => {
    const R = window.__roofs, P = window.__tsuP; let worst = 0, n = 0;
    for (let k = 0; k < 900; k++) for (const lat of [-7, -4, 0, 4, 7]) {
      const p = P(k), x = p.x + p.nx * lat, z = p.z + p.nz * lat, g = R.ground(x, z, k);
      if (g === null) continue; n++; if (Math.abs(g - p.y) > worst) { worst = Math.abs(g - p.y); window.__worstAt = [k, lat]; }
    }
    return { worst: +worst.toFixed(2), n, at: window.__worstAt };
  });
  if (steps.worst < 0.25) pass(`The road surface is untouched where the routes cross it (${steps.n} spots checked, off by ${steps.worst} m at most)`); else fail('Road steps: ' + JSON.stringify(steps));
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
      const p0 = c.prog; const hits = []; let dropped = 0; let onRoof = 0, maxS = -1e9, top = 0, vmax = 0; const t1 = performance.now();
      while (performance.now() - t1 < 15000 && c.alive && !c.falling) {
        await new Promise(r => setTimeout(r, 40));
        const [ss, ll] = R.roofLocal(rt, c.pos.x, c.pos.z); maxS = Math.max(maxS, ss);
        const gy = (c.gy || 0) + (c.y || 0); top = Math.max(top, gy);
        rt.mans.forEach((m, i) => { if (ss > m.a && ss < m.b && Math.abs(ll) < 7 && gy > R.line(n, ss) - 0.8) { onRoof++; hits[i] = (hits[i] || 0) + 1; vmax = Math.max(vmax, Math.hypot(c.vel.x, c.vel.y)); } }); if (ss > rt.mans[0].a + 3 && ss < rt.mans[rt.mans.length - 1].b - 3 && Math.abs(ll) < 7 && gy < R.line(n, ss) - 2) dropped++;
        if (ss > rt.len + 25) break;
      }
      return { dropped, roofTop: Math.max(...rt.mans.map(m => m.Y)), hits, top: +top.toFixed(1), name: rt.name, alive: c.alive && !c.falling, onRoof, maxS: Math.round(maxS), len: Math.round(rt.len), gained: c.prog - p0, vmax: +vmax.toFixed(1), topSpeed: s.tuning.feel.topSpeed };
    }, n);
    res.push(r);
    if (r.alive && r.dropped === 0 && r.hits.length === r.hits.filter(Boolean).length && r.hits.filter(Boolean).length >= 1 && r.top < r.roofTop + 8 && r.maxS > r.len) pass(`${r.name}: a car takes the ramp, drives along the one long roof over the mansions (never dropping into a gap) and flies back onto the road, still racing (on every mansion, never higher than ${(r.top - r.roofTop).toFixed(1)} m over them)`);
    else fail('Roof route: ' + JSON.stringify(r));
    if (r.vmax > r.topSpeed * 1.1) pass(`${r.name}: the boost strips on the roofs push you past top speed (${r.vmax} m/s, top speed ${r.topSpeed})`); else fail('Roof boost: ' + JSON.stringify(r));
  }
  // (Quentin 12-19 15:35: "they throw players super high into the air when we go over the mansions") flat out
  // at full boost speed a car stays on the roofs instead of flying over the first ones
  const fast = await page.evaluate(async () => {
    const s = window.__shunt, R = window.__roofs, P = window.__tsuP, out = [];
    for (const n of [0, 1]) {
      const rt = R.roofs.routes[n], c = s.cars[1], V = 46, s0 = rt.mans[0].a - 30, h = Math.atan2(rt.ux, rt.uz);
      const x = rt.A.x + rt.ux * s0, z = rt.A.z + rt.uz * s0;
      c.alive = true; c.falling = false; c.y = 0; c.vy = 0; c.gyTick = null; c.spin = 0; c.off = 0; c.pos.x = x; c.pos.z = z; c.h = h; c.vel.set(Math.sin(h) * V, Math.cos(h) * V);
      let bi = 0, bd = 1e18; for (let j = 0; j < 900; j++) { const q = P(j), d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; bi = j; } } c.prog += ((bi - c.idx + 1350) % 900) - 450; c.idx = bi;
      let worst = 0; const t1 = performance.now(), m0 = rt.mans[0], mL = rt.mans[rt.mans.length - 1];
      while (performance.now() - t1 < 5000 && c.alive && !c.falling) {
        await new Promise(r => setTimeout(r, 20));
        const [ss] = R.roofLocal(rt, c.pos.x, c.pos.z); c.h = h; if (Math.hypot(c.vel.x, c.vel.y) < V) c.vel.set(Math.sin(h) * V, Math.cos(h) * V);
        if (ss > m0.a + 2 && ss < mL.b - 6) worst = Math.max(worst, c.y || 0);
        if (ss > mL.b) break;
      }
      out.push({ name: rt.name, worst: +worst.toFixed(1), alive: c.alive && !c.falling });
    }
    return out;
  });
  if (fast.every(f => f.alive && f.worst < 2)) pass(`Flat out at boost speed, cars stay on the roofs (highest hop ${Math.max(...fast.map(f => f.worst))} m)`); else fail('Thrown off the roofs: ' + JSON.stringify(fast));
  // (Quentin 18:50) landing short between two mansions, or beside them, is safe
  const short = await page.evaluate(async () => {
    const s = window.__shunt, R = window.__roofs, rt = R.roofs.routes[1], c = s.cars[1], m = rt.mans[1]; window.__tsu.ko.maxGap = 0; window.__tsu.ko.offGrace = 99;
    const out = [];
    for (const [ss, ll] of [[m.a - 5, 0], [(m.a + m.b) / 2, 12]]) {
      const x = rt.A.x + rt.ux * ss - rt.uz * ll, z = rt.A.z + rt.uz * ss + rt.ux * ll, h = Math.atan2(rt.ux, rt.uz);
      c.alive = true; c.falling = false; c.y = 3; c.vy = -5; c.gyTick = null; c.off = 0; c.pos.x = x; c.pos.z = z; c.h = h; c.vel.set(Math.sin(h) * 8, Math.cos(h) * 8);
      await new Promise(r => setTimeout(r, 1200));
      out.push(c.alive && !c.falling);
    }
    return out;
  });
  if (short.every(Boolean)) pass('Landing short in the garden between mansions, or beside them, is safe'); else fail('Landing short: ' + JSON.stringify(short));
  // the sign is what your weapon locks on to on the cliff top, and there are missiles on the straight
  const lock = await page.evaluate(async () => {
    const s = window.__shunt, P = window.__tsuP, b = window.__bsign.bsign;
    window.__bsign.newMatch(); await new Promise(r => setTimeout(r, 300));
    const c = s.cars[0], k = b.kF - Math.round(90 / window.__bsign.spacing), p = P(k);
    c.pos.x = p.x; c.pos.z = p.z; c.h = Math.atan2(p.tx, p.tz); c.idx = k;
    const r2 = s.cars[1]; r2.pos.x = p.x + p.tx * 20; r2.pos.z = p.z + p.tz * 20; // a rival just ahead
    return { sign: b.st, lock: window.__bsign.lockOn(0), missiles: window.__bsign.signRow() };
  });
  if (lock.sign === 0 && lock.lock === 'sign') pass('On the cliff top your weapon locks on to the standing sign, even with a rival just ahead'); else fail('Sign lock-on: ' + JSON.stringify(lock));
  if (lock.missiles >= 3) pass(`${lock.missiles} missiles wait on the cliff-top straight, for shooting the sign`); else fail('Missile row: ' + JSON.stringify(lock));
  // (Quentin 12-19) driving through the row always hands you a sign rocket, whatever you held, and it flies at the sign
  const rocket = await page.evaluate(async () => {
    const s = window.__shunt, B = window.__bsign, b = B.bsign, c = s.cars[0], row = B.row(), e = row[1];
    for (const o of s.cars.slice(1)) { o.pos.x += 400; } // rivals out of the way
    c.item = 'gun'; c.ammo = 9; c.signRocket = false; c.vel.set(0, 0); c.pos.x = e.x; c.pos.z = e.z;
    const t0 = performance.now(); while (performance.now() - t0 < 2000 && !c.signRocket) await new Promise(r => setTimeout(r, 40));
    const got = { item: c.item, flag: !!c.signRocket, beams: row.filter(r => r.beam).length };
    // now turn the car well away from the sign before firing: the rocket must still find it
    c.h += 1.2; B.fire(0);
    const t1 = performance.now(); while (performance.now() - t1 < 8000 && b.st === 0) await new Promise(r => setTimeout(r, 50));
    return { ...got, down: b.st !== 0, left: c.item };
  });
  if (rocket.item === 'missile' && rocket.flag && rocket.beams >= 3) pass('Driving through the glowing missile row swaps whatever you hold for a sign rocket'); else fail('Sign rocket pickup: ' + JSON.stringify(rocket));
  if (rocket.down) pass('The sign rocket flies straight at the sign and knocks it down, even fired facing away'); else fail('Sign rocket: ' + JSON.stringify(rocket));
  // (Quentin 12-19) off the side of the road down on the beach you slide along a soft wall, you don't drop into the sand
  const wall = await page.evaluate(async () => {
    const s = window.__shunt, B = window.__bsign, P = window.__tsuP, c = s.cars[0], out = [];
    for (const [k, side] of [[20, 1], [20, -1], [100, -1], [860, 1]]) {
      const p = P(k), lat = side * (B.edge(k) - 1), h = Math.atan2(p.tx, p.tz) + side * 0.9;
      c.alive = true; c.falling = false; c.y = 0; c.vy = 0; c.gyTick = null; c.off = 0; c.spin = 0;
      c.pos.x = p.x + p.nx * lat; c.pos.z = p.z + p.nz * lat; c.h = h; c.vel.set(Math.sin(h) * 25, Math.cos(h) * 25); c.prog += ((k - c.idx + 1350) % 900) - 450; c.idx = k;
      await new Promise(r => setTimeout(r, 1500));
      const q = P(k), l2 = Math.abs((c.pos.x - q.x) * q.nx + (c.pos.z - q.z) * q.nz);
      out.push({ k, side, alive: c.alive && !c.falling, sec: B.sec(k), lat: +l2.toFixed(1), ko: c.koText || c.koMsg || null });
    }
    return out;
  });
  if (wall.every(w => w.alive)) pass(`Off the edge down on the beach you bump along a soft wall and keep racing (${wall.map(w => w.sec).join(', ')})`); else fail('Beach wall: ' + JSON.stringify(wall));
} catch (e) { fail(e.message); }
if (errors.length) fail('Console errors:\n  ' + errors.join('\n  ')); else pass('No console errors');
await browser.close(); site.close();
done('Beach roofs test');
