// Starport Loop test: a four-computer race round the halo, checking the bones of the track work:
// crates fall from the mothership, a fast car flies a gap and lands, a slow car falls off the halo,
// the cargo hauler's deck carries a car, the shuttle swarm shoves one, and computer cars get round.
//   node tests/starport.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
const start = async (weapons = true, mode = 'knockout') => {
  await page.evaluate(([weapons, mode]) => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'starport'; s.settings.mode = mode; s.settings.weapons = weapons; s.settings.target = 99; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); }, [weapons, mode]);
};
// page helpers: game-time waits, keep everyone safe from off-screen knock-outs, put a car on a gap
const helpers = () => {
  const s = window.__shunt;
  // keep every car safe from the off-screen knock-out the whole time (not just inside waits): the checks move
  // cars around the lap, and a round that ends under a check makes it fail at random
  if (!window.__hGuard) { window.__hGuard = true; const guard = () => { if (window.__hSafe !== false) for (const o of s.cars) o.off = Math.min(o.off || 0, -60); requestAnimationFrame(guard); }; guard(); }
  window.__h = {
    frame: () => new Promise(r => requestAnimationFrame(r)),
    async ready() { const t0 = performance.now(); while (s.state !== 'race' && performance.now() - t0 < 90000) await this.frame(); }, // a check that knocks a car out can end the round: wait for the next one
    async wait(sec, each) { const t0 = s.raceT; while (s.raceT - t0 < sec && s.state === 'race') { for (const o of s.cars) o.off = Math.min(o.off || 0, -60); if (each && each() === false) break; await this.frame(); } },
    nearest(x, z) { let bi = 0, bd = 1e18; for (let k = 0; k < 900; k += 1) { const p = window.__tsuP(k), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = k; } } return bi; },
    place(c, x, z, h, speed) { c.alive = true; c.falling = false; c.pos.x = x; c.pos.z = z; c.h = h; c.vel.set(Math.sin(h) * speed, Math.cos(h) * speed); c.y = 0; c.vy = 0; c.air = false; c.idx = this.nearest(x, z); c.gyTick = null; c.mesh.group.visible = true; },
    leader() { return s.cars.filter(c => c.active && c.alive && !c.falling).sort((a, b) => b.prog - a.prog)[0] || s.cars.find(c => c.active) || s.cars[0]; }, // (if every car is out between checks, any car will do: place() brings it back)
  };
};
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__starport && window.__sp, null, 30000, 'game never loaded');
  await start();
  await waitFor(page, () => window.__shunt.state === 'countdown', null, 20000, 'no countdown on Starport Loop');
  const falling = await page.evaluate(() => window.__starport.mother && window.__sp.sp.drops.size);
  if (falling > 0) pass(`The mothership drops the crates at the start of the round (${falling} crates on their way down)`); else fail('No crates falling from the mothership');
  await waitFor(page, () => window.__shunt.state === 'race', null, 20000, 'race never started');
  await page.evaluate(helpers);
  pass(`A four-computer race starts on Starport Loop (${await page.evaluate(() => window.__starport.gaps.length)} gaps)`);

  // a fast car flies the first gap and lands on the far side
  const jump = await page.evaluate(async () => {
    await window.__h.ready(); // an earlier check's knock-out may have ended the round
    const H = window.__h, g = window.__starport.gaps[0], c = H.leader();
    H.place(c, g.x - g.tx * 30, g.z - g.tz * 30, Math.atan2(g.tx, g.tz), 30);
    let top = 0, air = false; // top: real height above the road
    await H.wait(3, () => { top = Math.max(top, (c.gy || 0) + (c.y || 0)); if (c.air) air = true; });
    const s = (c.pos.x - g.x) * g.tx + (c.pos.z - g.z) * g.tz;
    return { ok: air && c.alive && !c.falling && s > g.len, top: +top.toFixed(1), s: Math.round(s), alive: c.alive, falling: c.falling };
  });
  if (jump.ok) pass(`A fast car flies the first gap and lands ${jump.s} m past the lip`); else fail('Fast jump: ' + JSON.stringify(jump));

  // a crawling car drops into the gap and falls off the halo
  const slow = await page.evaluate(async () => {
    await window.__h.ready(); // an earlier check's knock-out may have ended the round
    const H = window.__h, g = window.__starport.gaps[0], c = H.leader();
    H.place(c, g.x + g.tx * 0.5, g.z + g.tz * 0.5, Math.atan2(g.tx, g.tz), 6); // just past the lip (the ramp itself is a launch pad)
    const toast = document.getElementById('toast'); let said = '';
    await H.wait(3, () => { if (!c.falling) c.vel.set(g.tx * 6, g.tz * 6); said = toast.textContent; if (c.falling) return false; });
    return { ok: c.falling && !c.alive, said };
  });
  if (slow.ok) pass(`A car too slow for the gap falls off the halo ("${slow.said}")`); else fail('Slow jump: ' + JSON.stringify(slow));
  await page.evaluate(() => window.__shunt.state === 'race' || null);

  // the cargo hauler: when its deck is in the gap, a car on it rides along without falling
  await waitFor(page, () => { const h = window.__starport.hauler; return Math.abs(h.u) < 8 && h.v !== 0 && window.__shunt.state === 'race'; }, null, 120000, 'the hauler never crossed the road');
  const deck = await page.evaluate(async () => {
    await window.__h.ready(); // an earlier check's knock-out may have ended the round
    const H = window.__h, h = window.__starport.hauler, g = h.gap;
    { const t0 = performance.now(); while (!(window.__shunt.state === 'race' && h.v !== 0 && Math.abs(h.u) < 8 && (h.v < 0 || h.u < 0)) && performance.now() - t0 < 120000) await H.frame(); } // on the road, with time left before it stops
    const c = H.leader();
    const x = g.x + g.tx * g.len / 2 + g.nx * h.u, z = g.z + g.tz * g.len / 2 + g.nz * h.u;
    H.place(c, x, z, Math.atan2(g.nx * Math.sign(h.v), g.nz * Math.sign(h.v)), 0);
    let rode = false; const lat0 = (c.pos.x - g.x) * g.nx + (c.pos.z - g.z) * g.nz;
    await H.wait(0.6, () => { c.vel.set(0, 0); if (c.spDeck) rode = true; });
    const lat1 = (c.pos.x - g.x) * g.nx + (c.pos.z - g.z) * g.nz;
    return { ok: rode && c.alive && !c.falling && Math.abs(lat1 - lat0) > 3, moved: +(lat1 - lat0).toFixed(1), rode, alive: c.alive };
  });
  if (deck.ok) pass(`A car on the cargo hauler's deck rides it ${Math.abs(deck.moved)} m sideways without falling`); else fail('Hauler deck: ' + JSON.stringify(deck));

  // the shuttle swarm shoves a car parked in the Shuttle lane
  const swarm = await page.evaluate(async () => {
    await window.__h.ready(); // an earlier check's knock-out may have ended the round
    const H = window.__h, S = window.__starport, at = S.shuttleAt, c = H.leader();
    window.__sp.sp.swarmT = 0.01;
    let hit = false;
    const t0 = performance.now(); // wall clock here: the check must not stop when a round ends
    while (!hit && performance.now() - t0 < 40000) {
      for (const o of window.__shunt.cars) o.off = Math.min(o.off || 0, -60);
      if (window.__shunt.state === 'race') H.place(c, at.x - at.tx * 3, at.z - at.tz * 3, Math.atan2(at.tx, at.tz), 0); // in line with the second shuttle
      await H.frame();
      if (S.shuttles.some(s => s.hit.has(c))) hit = true;
    }
    await H.frame();
    const sideways = Math.abs(c.vel.x * at.nx + c.vel.y * at.nz);
    return { ok: hit && sideways > 4, sideways: +sideways.toFixed(1), state: window.__shunt.state, live: S.shuttles.map(s => s.live), swarmT: window.__sp.sp.swarmT, d: Math.min(...S.shuttles.map(s => Math.hypot(s.x - c.pos.x, s.z - c.pos.z))) };
  });
  if (swarm.ok) pass(`The shuttle swarm shoves a car sideways at ${swarm.sideways} m/s`); else fail('Shuttle swarm: ' + JSON.stringify(swarm));


  // a car knocked out on the road pops and is gone (B71: they hung in the air, frozen)
  const popped = await page.evaluate(async () => {
    await window.__h.ready(); // an earlier check's knock-out may have ended the round
    const H = window.__h, s = window.__shunt, c = (await H.ready(), H.leader()), i = s.cars.indexOf(c);
    c.y = 5; s.knock(i); await H.frame();
    return { ok: !c.alive && !c.mesh.group.visible, alive: c.alive, visible: c.mesh.group.visible };
  });
  if (popped.ok) pass('A knocked-out car pops and disappears instead of hanging in the air'); else fail('Knock-out pop: ' + JSON.stringify(popped));

  // a new round that would start on the last dive (where B71's cars launched 100 m up at the green light) starts on flat road, nobody leaves the ground
  const grid = await page.evaluate(async () => {
    const s = window.__shunt, H = window.__h; let top = 0;
    for (const c of s.cars) { c.gyTick = -40; } // where they were before (lower down): the old glitch read this as the road shooting up
    window.__sp.newRound(823);
    const k0 = s.cars[0].idx, t0 = performance.now();
    while (s.state !== 'race' && performance.now() - t0 < 30000) { for (const c of s.cars) if (c.alive) top = Math.max(top, c.y || 0); await H.frame(); }
    const r0 = s.raceT; while (s.raceT - r0 < 1.5 && s.state === 'race') { for (const c of s.cars) if (c.alive) top = Math.max(top, c.y || 0); for (const o of s.cars) o.off = Math.min(o.off || 0, -60); await H.frame(); }
    const all = s.cars.every(c => c.alive && c.mesh.group.visible);
    return { ok: top < 1.5 && all, top: +top.toFixed(1), all, k0, safe: window.__sp.safeStart(823) };
  });
  if (grid.ok) pass(`A new round asked to start on the last dive starts on flat road (sample ${grid.k0}); every car is there and none leaves the ground (highest ${grid.top} m)`); else fail('Round start: ' + JSON.stringify(grid));

  // (its own fresh race, so knock-outs from the checks above can't end the round under it)
  await start(false);
  await waitFor(page, () => window.__shunt.state === 'race', null, 30000, 'halo-jump race never started');
  await page.evaluate(helpers);
  // (the berm check went with the home warp: both turns are halo jumps since 12-17)

  // a wing crossing: down the middle you make it across, off to the side you fall
  const wing = await page.evaluate(async () => {
    await window.__h.ready();
    const H = window.__h, s = window.__shunt, W = window.__starport.wings[0], c = H.leader();
    const run = async lat => { H.place(c, W.x - W.tx * 10 + W.nx * lat, W.z - W.tz * 10 + W.nz * lat, Math.atan2(W.tx, W.tz), 25); window.__sp.noSteer = c; let fell = false;
      await H.wait(4, () => { if (c.falling || !c.alive) { fell = true; return false; } const sAlong = (c.pos.x - W.x) * W.tx + (c.pos.z - W.z) * W.tz; if (sAlong > W.len + 5) return false; }); window.__sp.noSteer = null; return fell; };
    const mid = await run(0); const side = await run(-W.off * 3); // (the wing swings towards +off: -3 x off is well off its edge)
    return { ok: !mid && side, mid, side };
  });
  if (wing.ok) pass('A car down the middle of a starship wing makes it across; one off to the side falls off the halo'); else fail('Wing: ' + JSON.stringify(wing));

  // the corkscrew: a car drives through it, drawn rolled right over at the top, and comes out on its wheels
  const tube = await page.evaluate(async () => {
    await window.__h.ready();
    const H = window.__h, s = window.__shunt, T = window.__starport.tube, c = s.cars[2], p = window.__tsuP((T.k0 - 8 + 900) % 900);
    H.place(c, p.x, p.z, Math.atan2(p.tx, p.tz), 40); window.__sp.noSteer = c; let maxRoll = 0, top = 0;
    await H.wait(6, () => { maxRoll = Math.max(maxRoll, Math.abs(c.mesh.group.rotation.z)); top = Math.max(top, c.mesh.group.position.y - (c.gy || 0)); let d = c.idx - T.k0; if (d < -450) d += 900; if (d > T.len + 10) return false; });
    window.__sp.noSteer = null;
    return { ok: c.alive && !c.falling && maxRoll > 2.8 && top > 14 && Math.abs(c.mesh.group.rotation.z) < 0.3, roll: +maxRoll.toFixed(2), top: +top.toFixed(1), alive: c.alive, after: +c.mesh.group.rotation.z.toFixed(2) }; // (after: small body tilt from 09b-body.js is fine; a car stuck upside down is not)
  });
  if (tube.ok) pass(`A car goes round the anti-gravity corkscrew (rolled ${tube.roll} rad, ${tube.top} m up at the top) and comes out on its wheels`); else fail('Corkscrew: ' + JSON.stringify(tube));

  // a docked ship: up its nose ramp, along its deck over open space, off its tail; drive off its side and you fall
  const ship = await page.evaluate(async () => {
    await window.__h.ready();
    const H = window.__h, s = window.__shunt, S = window.__starport.ships[0], c = s.cars[3];
    H.place(c, S.x - S.tx * 20, S.z - S.tz * 20, Math.atan2(S.tx, S.tz), 38); window.__sp.noSteer = c; let onDeck = 0, past = false;
    await H.wait(5, () => { const a = (c.pos.x - S.x) * S.tx + (c.pos.z - S.z) * S.tz, up = (c.gy || 0) + (c.y || 0) - window.__tsuP(c.idx).y; if (a > S.ramp + 5 && a < S.ramp + S.len && up > S.H - 1) onDeck++; if (a > S.ramp + S.len + 40) { past = true; return false; } if (!c.alive) return false; });
    const across = past && c.alive && !c.falling && onDeck > 0;
    const mid = S.ramp + S.len / 2, lat = S.half + 4;
    H.place(c, S.x + S.tx * mid + S.nx * lat, S.z + S.tz * mid + S.nz * lat, Math.atan2(S.tx, S.tz), 10); c.y = 0;
    let fell = false; await H.wait(3, () => { if (c.falling || !c.alive) { fell = true; return false; } });
    window.__sp.noSteer = null;
    return { ok: across && fell, onDeck, past, fell };
  });
  if (ship.ok) pass('A car drives up a docked ship, along its deck over open space and off its tail; off its side it falls off the halo'); else fail('Ship: ' + JSON.stringify(ship));

  // the halo jump: a car at the launch is carried across space and lands on the other halo; one far behind
  // the leader is lost in space
  const sling = await page.evaluate(async () => {
    await window.__h.ready(); // an earlier check's knock-out may have ended the round
    const H = window.__h, s = window.__shunt, J = window.__starport.jump, c = s.cars[0];
    const k = (J.k0 - 25 + 900) % 900, p = window.__tsuP(k);
    for (const o of s.cars) if (o !== c) { const q = window.__tsuP((J.k0 + J.len + 60) % 900); H.place(o, q.x + q.nx * 4, q.z + q.nz * 4, Math.atan2(q.tx, q.tz), 20); } // the others wait past the landing
    H.place(c, p.x, p.z, Math.atan2(p.tx, p.tz), 40);
    window.__sp.sp.cut.length = 0; c.prog = Math.max(...s.cars.map(o => o.prog)) + 1; // it leads
    let top = 0, inJump = false, landed = false;
    await H.wait(16, () => { const u = window.__sp.jumpU(c.idx); if (u >= 0) inJump = true; if (inJump && u < 0) landed = true; top = Math.max(top, Math.hypot(c.vel.x, c.vel.y)); if (landed || !c.alive) return false; });
    const ok1 = landed && c.alive && !c.falling;
    // now a straggler: the leader is far ahead (12-18: nobody is knocked out round the U-bend any more)
    const b = s.cars[1], lead = c, gap = s.tuning.ko.maxGap;
    s.tuning.ko.maxGap = 0; // this checks the halo's own cut: the general too-far-back knock-out would get there first
    H.place(b, p.x, p.z, Math.atan2(p.tx, p.tz), 40); b.prog = lead.prog - 400;
    try { await H.wait(4, () => { if (window.__sp.sp.cut.includes(b)) return false; }); } finally { s.tuning.ko.maxGap = gap; }
    const cut = window.__sp.sp.cut.includes(b); // judged by the jump's own cut (a car knocked out in an earlier check stays on the out list, so its alive flag may not flip)
    return { ok: ok1 && !cut && b.alive, landed, alive: c.alive, top: Math.round(top), cut, bAlive: b.alive };
  });
  if (sling.ok) pass(`The halo jump carries a car across space at ${sling.top} m/s and lands it on the other halo; a straggler far behind is not knocked out round the U-bend (Quentin, 12-18: it's on autopilot)`); else fail('Halo jump: ' + JSON.stringify(sling));

  await page.evaluate(() => { window.__hSafe = false; }); // the computer cars race for real: off-screen knock-outs on
  // computer cars get round: a fresh race, 100 s of game time, count laps and who fell in the gaps.
  // Weapons off for this one: a missile mid-jump knocks cars off the halo (that's the game), and a round
  // that ends early leaves the leader short of a lap (B35: flaky on software graphics)
  await start(false);
  await waitFor(page, () => window.__shunt.state === 'race', null, 20000, 'second race never started');
  await page.evaluate(helpers);
  const laps = await page.evaluate(async () => {
    window.__sp.sp.lost.length = 0; const H = window.__h, s = window.__shunt, toast = document.getElementById('toast'), said = new Set();
    const ob = new MutationObserver(() => said.add(toast.textContent)); ob.observe(toast, { childList: true, subtree: true, characterData: true });
    let best = 0, flew = 0;
    await H.wait(100, () => { for (const c of s.cars) { if (c.active && c.alive) best = Math.max(best, c.prog / 900); if (c.air && (c.y || 0) > 1) flew++; } });
    ob.disconnect();
    return { lost: window.__sp.sp.lost, best: +best.toFixed(2), flew, said: [...said].filter(t => /halo/.test(t)).length, state: s.state };
  });
  if (laps.best >= 0.85) pass(`Computer cars race round on their own: the leader did ${laps.best} laps in 100 s of game time, ${laps.said} fell off the halo ${JSON.stringify(laps.lost)}`);
  else fail('Computer cars: ' + JSON.stringify(laps));
  // Quentin, 12-18: in a lap race a knocked-out car must not reappear on the far side while the pack is in the
  // halo jump; round the bend the camera takes its wide shot; and a car thrown up over the edge doesn't die mid-air
  await start(false, 'laps');
  await waitFor(page, () => window.__shunt.state === 'race', null, 20000, 'lap race never started');
  const sw = await page.evaluate(async () => {
    const s = window.__shunt, frame = () => new Promise(r => requestAnimationFrame(r)), J = window.__starport.jumps[0], N = s.N;
    s.cars.forEach((c, i) => { if (!c.active) return; const k = (J.k0 - Math.round((60 + i * 12) / s.spacing) + N) % N, p = s.trackPoint(k, (i - 1.5) * 3), t = window.__tsuP(k), q = window.__tsuP((k + 1) % N); c.prog += k - c.idx; c.idx = k; c.pos.set(p.x, 0, p.z); c.h = Math.atan2(q.x - t.x, q.z - t.z); c.vel.set(Math.sin(c.h) * 50, Math.cos(c.h) * 50); c.gyTick = null; c.y = 0; c.vy = 0; });
    const t00 = s.raceT; while (!s.cars.some(c => c.active && window.__sp.jumpU(c.idx) >= 0) && s.raceT - t00 < 10) await frame();
    s.knock(3); let back = null, lastIn = null, wMax = 0; const t0 = s.raceT;
    while (s.raceT - t0 < 25 && s.state === 'race') { await frame(); wMax = Math.max(wMax, window.__sp.sweep.w);
      if (s.cars.some(c => c.active && c.alive && window.__sp.jumpU(c.idx) >= 0)) lastIn = s.raceT - t0;
      if (back == null && s.cars[3].alive) { back = s.raceT - t0; break; } }
    // air rail: throw car 0 up and sideways past the edge on a straight
    const c = s.cars[0], k = Math.round(N * 0.03), p = s.trackPoint(k, 8);
    c.idx = k; c.pos.set(p.x, 0, p.z); c.gyTick = null; c.vy = 9; c.y = 0.5; c.air = true; c.vel.set(window.__tsuP(k).x * 0, 0);
    const nx = s.trackPoint(k, 1).x - s.trackPoint(k, 0).x, nz = s.trackPoint(k, 1).z - s.trackPoint(k, 0).z; c.vel.set(nx * 14, nz * 14);
    const t1 = s.raceT; while (s.raceT - t1 < 2) await frame();
    return { back: back && +back.toFixed(1), lastIn: lastIn && +lastIn.toFixed(1), wMax: +wMax.toFixed(2), railOk: c.alive && !c.falling };
  });
  if (sw.back != null && sw.lastIn != null && sw.back > sw.lastIn && sw.wMax > 0.9 && sw.railOk) pass(`Lap race: the halo jump gets its wide shot, a car knocked out as the pack went in comes back only after everyone has landed (${sw.back} s, last landing ${sw.lastIn} s), and a car thrown sideways over the edge comes down on the road`);
  else fail('Sweep/respawn hold/air rail: ' + JSON.stringify(sw));
} catch (e) { fail(e.message); }
if (errors.length) fail('Console errors:\n  ' + errors.join('\n  ')); else pass('No console errors');
await browser.close(); site.close();
done('Starport Loop test');
