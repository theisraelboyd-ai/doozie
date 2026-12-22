// Sunfall Dunes test: a four-computer race on the desert track, then the features one at a time:
// the pyramid's middle launch and its side roads, the statue leap, the oasis jump (boosted it clears the
// pool, unboosted it splashes down), the dune banks bounce you back (no falling off), the camel herd
// scatters, the day moves on, and the computer cars get all the way round.
//   node tests/dunes.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__dunesPlay, null, 30000, 'game never loaded');
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'dunes'; s.settings.mode = 'knockout'; s.settings.weapons = true; s.settings.target = 99; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 30000, 'race never started on Sunfall Dunes');
  const lap = await page.evaluate(() => Math.round(window.__dunes.L));
  if (lap > 2000) pass(`A four-computer race starts on Sunfall Dunes (lap ${lap} m)`); else fail(`Lap too short: ${lap} m`);
  await page.evaluate(() => {
    const s = window.__shunt, D = window.__dunes, Q = window.__dunesPlay;
    if (!window.__hGuard) { window.__hGuard = true; const g = () => { for (const o of s.cars) o.off = Math.min(o.off || 0, -60); requestAnimationFrame(g); }; g(); }
    window.__h = {
      frame: () => new Promise(r => requestAnimationFrame(r)),
      async ready() { const t0 = performance.now(); while (s.state !== 'race' && performance.now() - t0 < 90000) await this.frame(); },
      async wait(sec, each) { const t0 = s.raceT; while (s.raceT - t0 < sec && s.state === 'race') { if (each && each() === false) break; await this.frame(); } },
      k(sec, x) { return ((Math.round((D.S[sec].from + x) / s.spacing) % s.N) + s.N) % s.N; },
      // put car c at metres x into a section, lat metres left, facing along the road at speed
      place(c, sec, x, lat, speed) {
        const k = this.k(sec, x), p = s.trackPoint(k, lat), q = s.trackPoint(k + 2, lat), h = Math.atan2(q.x - p.x, q.z - p.z);
        c.alive = true; c.falling = false; c.pos.x = p.x; c.pos.z = p.z; c.h = h; c.vel.set(Math.sin(h) * speed, Math.cos(h) * speed);
        c.y = 0; c.vy = 0; c.air = false; c.idx = k; c.prog = Math.floor(c.prog / s.N) * s.N + k; c.gyTick = null; c.dBoost = 0; c.mesh.group.visible = true;
        for (const o of s.cars) if (o !== c && o.active) { const r = s.trackPoint(this.k('Caravan camp', 20 + o.i * 8), 0); o.pos.x = r.x; o.pos.z = r.z; o.vel.set(0, 0); o.idx = this.k('Caravan camp', 20 + o.i * 8); o.gyTick = null; }
      },
      // drive c with the foot down along the road (no steering wobble), recording its flight
      async run(c, sec, x, lat, speed, sec2, keepLat) {
        this.place(c, sec, x, lat, speed);
        let top = -1e9, air = 0, wet = false, landX = null; const L0 = c.idx;
        c.dRoute = keepLat == null ? 0 : keepLat; c.dRouteLap = c.prog - (c.prog % s.N);
        let tPrev = s.raceT;
        await this.wait(sec2, () => {
          const dt = s.raceT - tPrev; tPrev = s.raceT;
          const realY = (c.gy || 0) + (c.y || 0); top = Math.max(top, realY);
          if (c.air && c.y > 0.6) air += dt; if (c.dWet) wet = true;
        });
        return { top: +top.toFixed(1), air: +air.toFixed(2), wet, alive: c.alive && !c.falling, sp: +c.vel.length().toFixed(1), lat: +Q.lat(c.pos.x, c.pos.z, c.idx).toFixed(1), at: Math.round(c.idx * s.spacing - D.S[sec].from) };
      },
    };
  });
  // hold the computer drivers' steering on our test car: aiInput steers to modeAiTarget, so park the others and
  // drive the test car ourselves through a stub "human" input
  await page.evaluate(() => { const s = window.__shunt; for (const c of s.cars) c.__ai = c.ai; });

  // 1 the pyramid: the middle road climbs the steep ramp up and over the summit and flies off the far face
  const mid = await page.evaluate(async () => { await window.__h.ready(); const c = window.__shunt.cars[0]; return window.__h.run(c, 'The pyramid', 60, 0, 30, 18); });
  if (mid.alive && mid.top > 14 + 15 && mid.air > 0.6 && mid.at > 400) pass(`Pyramid middle road: up to ${mid.top} m, ${mid.air} s in the air over the summit, still racing ${mid.at} m in`);
  else fail('Pyramid middle: ' + JSON.stringify(mid));
  // 1a the summit's homing missile hangs over the jump: a car flying off the middle road catches it in the air,
  //    even holding another weapon (Quentin 12-22: the side roads are quicker, this is the middle's reward)
  const top = await page.evaluate(async () => { await window.__h.ready(); const s = window.__shunt, c = s.cars[0], D = window.__dunes, py = D.S['The pyramid'];
    window.__h.place(c, 'The pyramid', 60, 0, 30); c.dRoute = 0; c.dRouteLap = c.prog - (c.prog % s.N); c.item = 'mine'; c.ammo = 1;
    let got = null; await window.__h.wait(14, () => { const x = c.idx * s.spacing - py.from; if (c.item === 'homing' && !got) got = { at: Math.round(x), air: !!c.air, y: +((c.gy || 0) + (c.y || 0)).toFixed(1) }; if (x > 0.7 * (py.to - py.from)) return false; });
    return got || { item: c.item }; });
  if (top.at && top.air) pass(`Pyramid summit: a homing missile caught in the air off the jump (${top.at} m in, ${top.y} m up), swapped for a mine`); else fail('Summit homing: ' + JSON.stringify(top));

  const side = await page.evaluate(async () => { await window.__h.ready(); const c = window.__shunt.cars[1], Q = window.__dunesPlay, s = window.__shunt; window.__h.place(c, 'The pyramid', -30, 0, 28);
    c.dRoute = -1; c.dRouteLap = c.prog - (c.prog % s.N); // the right-hand road
    let worst = 0, top = 0;
    await window.__h.wait(22, () => { top = Math.max(top, c.gy || 0); worst = Math.min(worst, Q.lat(c.pos.x, c.pos.z, c.idx)); if (c.idx * s.spacing > window.__dunes.S['The pyramid'].to + 20) return false; });
    return { alive: c.alive && !c.falling, worst: +worst.toFixed(1), top: +top.toFixed(1), at: Math.round(c.idx * s.spacing - window.__dunes.S['The pyramid'].from) };
  });
  if (side.alive && side.worst < -45 && side.top < 15 && side.at > 480) pass(`Pyramid right-hand road: out ${-side.worst} m from the middle at plateau height, back together ${side.at} m in`);
  else fail('Pyramid side road: ' + JSON.stringify(side));

  // 2 the statue leap: up the arm, off the hand, a long way down to the sand
  const st = await page.evaluate(async () => { await window.__h.ready(); return window.__h.run(window.__shunt.cars[0], 'Statue leap', 0, 0, 32, 7); });
  if (st.alive && st.top > 23 && st.air > 0.7) pass(`Statue leap: off the hand at ${st.top} m, ${st.air} s in the air, lands and keeps going`);
  else fail('Statue leap: ' + JSON.stringify(st));

  // 3 the oasis: through the booster it clears the pool; skirting the booster slowly, it splashes down
  const oa = await page.evaluate(async () => { await window.__h.ready(); return window.__h.run(window.__shunt.cars[0], 'Oasis jump', 10, 0, 32, 5); });
  if (oa.alive && !oa.wet && oa.air > 0.8) pass(`Oasis jump: the booster sends the car clean over the pool (${oa.air} s in the air, dry)`);
  else fail('Oasis boosted: ' + JSON.stringify(oa));
  const splash = await page.evaluate(async () => { await window.__h.ready(); return window.__h.run(window.__shunt.cars[0], 'Oasis jump', 56, 0, 20, 4); });
  if (splash.alive && splash.wet) pass(`Oasis jump without the booster: splashes down in the pool and drives out (${splash.sp} m/s)`);
  else fail('Oasis splash: ' + JSON.stringify(splash));

  // 4 the dune banks: aimed straight off the road, the car is bounced back, not knocked out
  const bank = await page.evaluate(async () => { await window.__h.ready(); const s = window.__shunt, c = s.cars[0], Q = window.__dunesPlay; window.__h.place(c, 'Dune climb', 60, 0, 25);
    c.h += 1.2; c.vel.set(Math.sin(c.h) * 25, Math.cos(c.h) * 25); let far = 0;
    await window.__h.wait(2, () => { far = Math.max(far, Math.abs(Q.lat(c.pos.x, c.pos.z, c.idx))); });
    return { alive: c.alive && !c.falling, far: +far.toFixed(1) }; });
  if (bank.alive && bank.far < 17.5) pass(`Dune banks: a car driven off the road bounces back (never more than ${bank.far} m out)`);
  else fail('Dune bank: ' + JSON.stringify(bank));

  // 4b computer cars never get stuck on the border after the camel short cut (Quentin 12-21): their aim stays on
  //    the road, and one pinned nose-first on the bank backs off and drives on round
  const pin = await page.evaluate(async () => { await window.__h.ready(); const s = window.__shunt, c = s.cars[0], Q = window.__dunesPlay, C = s.tuning.dunes;
    c.human = false; let out = 0;
    for (const [sec, x, lat, cut] of [['Camel corner', 150, 30, true], ['Camel corner', 205, 14, true], ['Camel corner', 120, -12, false], ['Dune climb', 6, 14, true], ['Dune climb', 30, -14, false]]) {
      window.__h.place(c, sec, x, lat, 20); c.dCut = cut; c.dCutLap = c.prog - (c.prog % s.N); c.dSt = null;
      const t = Q.aim(c); if (!t) continue;
      let bk = c.idx, bd = 1e18; for (let o = -10; o <= 50; o++) { const k = (c.idx + o + s.N) % s.N, p = s.trackPoint(k, 0), d = (t.x - p.x) ** 2 + (t.z - p.z) ** 2; if (d < bd) { bd = d; bk = k; } }
      const tl = Q.lat(t.x, t.z, bk), lanes = Q.lanes(bk); if (!lanes.some(([lo, hi]) => tl >= lo && tl <= hi)) out++;
    }
    // pinned: nose into the bank 8 m into Dune climb, held there bouncing (too fast for the old "stopped" check)
    window.__h.place(c, 'Dune climb', 8, 14, 0);
    const k = c.idx, p0 = s.trackPoint(k, 0), p1 = s.trackPoint(k, 1), nh = Math.atan2(p1.x - p0.x, p1.z - p0.z), px = c.pos.x, pz = c.pos.z;
    c.h = nh; c.dSt = null;
    await window.__h.wait(C.aiStuck + 1, () => { c.pos.x = px; c.pos.z = pz; c.h = nh; c.vel.set(Math.sin(nh) * 5, Math.cos(nh) * 5); });
    const n = c.dSt ? c.dSt.n : 0, pr = c.prog;
    await window.__h.wait(12);
    return { out, n, moved: Math.round((c.prog - pr) * s.spacing), alive: c.alive }; });
  if (pin.out === 0) pass('Short cut: computer cars aim along a road round the rug and after it, never across a dune bank'); else fail('Short cut aim: ' + JSON.stringify(pin));
  if (pin.n > 0 && pin.alive && pin.moved > 120) pass(`Short cut: a computer car pinned on the bank after it gets itself out and drives on (${pin.moved} m in 12 s)`); else fail('Stuck on the bank: ' + JSON.stringify(pin));

  // 4c on the pyramid, a computer car takes the road it is on, even when it had picked another one (a respawn or a
  //    shove puts it there): it once pressed on the wall between the roads for the rest of the race
  const wall = await page.evaluate(async () => { await window.__h.ready(); const s = window.__shunt, c = s.cars[0], Q = window.__dunesPlay, D = window.__dunes;
    const x = 0.35 * (D.S['The pyramid'].to - D.S['The pyramid'].from), k = window.__h.k('The pyramid', x), o = Q.sideOff(Q.pyrU(k));
    window.__h.place(c, 'The pyramid', x, o, 15); c.dRoute = -1; c.dRouteLap = c.prog - (c.prog % s.N); c.dSt = null; const p0 = c.prog;
    await window.__h.wait(8); return { moved: Math.round((c.prog - p0) * s.spacing), alive: c.alive, n: c.dSt ? c.dSt.n : 0 }; });
  if (wall.alive && wall.moved > 150) pass(`Pyramid: a computer car on the wrong side road drives on along it (${wall.moved} m in 8 s)`); else fail('Pyramid wall: ' + JSON.stringify(wall));

  // 5 the camel herd scatters when a car drives at it
  const herd = await page.evaluate(async () => { await window.__h.ready(); const s = window.__shunt, c = s.cars[0], H = window.__dunes.herd; window.__h.place(c, 'Camel corner', 40, 14, 25);
    await window.__h.wait(3); return { k: +H.kk.toFixed(2) }; });
  if (herd.k > 0.5) pass('Camel herd: scatters out of the short cut when a car drives at it'); else fail('Herd: ' + JSON.stringify(herd));

  // 5b a car driven into a camel never gets stuck on it: the camel is shoved aside
  const camel = await page.evaluate(async () => { await window.__h.ready(); const s = window.__shunt, c = s.cars[0], H = window.__dunes.herd;
    window.__h.place(c, 'Camel corner', 40, 14, 25); await window.__h.wait(2);
    const a = H.list[0], p = a.g.position, h = c.h; c.pos.x = p.x - Math.sin(h) * 3; c.pos.z = p.z - Math.cos(h) * 3; c.vel.set(Math.sin(h) * 6, Math.cos(h) * 6); c.gyTick = null;
    const x0 = c.pos.x, z0 = c.pos.z; await window.__h.wait(4);
    return { moved: Math.round(Math.hypot(c.pos.x - x0, c.pos.z - z0)), alive: c.alive, gap: +Math.hypot(c.pos.x - a.g.position.x, c.pos.z - a.g.position.z).toFixed(1) }; });
  if (camel.alive && camel.moved > 25) pass(`Camels never trap a car: drove into one and carried on ${camel.moved} m`); else fail('Camel: ' + JSON.stringify(camel));

  // 5c the camera swings up high over the pyramid so all three roads are in view
  const high = await page.evaluate(async () => { await window.__h.ready(); const s = window.__shunt, Q = window.__dunesPlay, Y = window.__dunes.pyr;
    for (const c of s.cars) if (c.active) { c.human = false; }
    s.cars.filter(c => c.active).forEach((c, i) => { const k = window.__h.k('The pyramid', 20 - i * 6), p = s.trackPoint(k, i % 2 ? 3 : -3), q = s.trackPoint(k + 2, 0), h = Math.atan2(q.x - p.x, q.z - p.z);
      c.alive = true; c.falling = false; c.pos.x = p.x; c.pos.z = p.z; c.h = h; c.vel.set(Math.sin(h) * 28, Math.cos(h) * 28); c.y = 0; c.vy = 0; c.air = false; c.idx = k; c.prog = Math.floor(c.prog / s.N) * s.N + k; c.gyTick = null; });
    let w = 0, up = 0; await window.__h.wait(8, () => { w = Math.max(w, Q.high.w); up = Math.max(up, Q.high.want.y - Y.y); });
    return { w: +w.toFixed(2), up: Math.round(up) }; });
  if (high.w > 0.95 && high.up > 60) pass(`Pyramid high shot: the camera rises ${high.up} m over the plateau`); else fail('Pyramid shot: ' + JSON.stringify(high));

  // 6 the day goes on, and the computer cars race on
  await page.evaluate(() => { const s = window.__shunt; for (const c of s.cars) { c.human = false; } });
  const before = await page.evaluate(() => window.__dunesPlay.clock.day);
  const race = await page.evaluate(async () => { await window.__h.ready(); const s = window.__shunt, D = window.__dunes; const p0 = s.cars.map(c => c.prog);
    // (each car's spot every 2 s, shown if one falls behind: section+metres, lat, speed, alive/falling/air, unsticks)
    const tr = s.cars.map(() => []), Q = window.__dunesPlay; let nx = s.raceT;
    await window.__h.wait(30, () => { if (s.raceT < nx) return; nx = s.raceT + 2; s.cars.forEach((c, i) => { const d = c.idx * s.spacing; let sec = '';
      for (const [nm, v] of Object.entries(D.S)) if (d >= v.from && d < v.to) sec = nm + '+' + Math.round(d - v.from);
      tr[i].push([sec, +Q.lat(c.pos.x, c.pos.z, c.idx).toFixed(1), +c.vel.length().toFixed(1), (c.alive ? 'A' : '') + (c.falling ? 'F' : '') + (c.air ? 'J' : ''), c.dSt ? c.dSt.n : -1].join(' ')); }); });
    const moved = s.cars.filter(c => c.active).map((c, i) => Math.round((c.prog - p0[i]) * s.spacing));
    return { moved, slow: moved.map((m, i) => m > 400 ? null : { car: i, type: s.cars[i].type, at: tr[i] }).filter(Boolean), day: window.__dunesPlay.clock.day }; });
  if (race.moved.every(m => m > 400)) pass(`Computer cars race on (${race.moved.join(', ')} m in 30 s)`); else fail('AI race: ' + JSON.stringify(race));
  if (race.day > before) pass(`The day moves on as the leader drives (${before.toFixed(2)} -> ${race.day.toFixed(2)}: 0 dawn, 1 midday, 2 sunset, 3 night)`); else fail(`Day stuck at ${race.day}`);
  if (errors.length) fail('Errors: ' + errors.slice(0, 5).join(' | ')); else pass('No errors in the page');
} catch (e) { fail(String(e && e.message || e)); }
await browser.close(); site.close();
done('Sunfall Dunes');
