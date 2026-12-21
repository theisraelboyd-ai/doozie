// Thistlebridge test: the castle-town track's bones. Soft walls keep cars on (hedges, the castle wall, the
// garden in the middle of the courtyard), the courtyard cobbles are drivable, a car that misses the Big
// Bridge falls in the river but one on the deck is held by the parapet, the inn doors smash, hay bales
// burst, the bell rings on the last lap, and computer cars get round a full lap without falling off.
//   node tests/thistle.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
const start = async (mode = 'knockout', weapons = true) => {
  await page.evaluate(([mode, weapons]) => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'thistle'; s.settings.mode = mode; s.settings.weapons = weapons; s.settings.target = 99; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); }, [mode, weapons]);
  await waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'race never started on Thistlebridge');
};
const helpers = () => {
  const s = window.__shunt, TB = window.__thistle.TB;
  if (!window.__hGuard) { window.__hGuard = true; const guard = () => { for (const o of s.cars) o.off = Math.min(o.off || 0, -60); requestAnimationFrame(guard); }; guard(); }
  window.__h = {
    frame: () => new Promise(r => requestAnimationFrame(r)),
    async ready() { const t0 = performance.now(); while (s.state !== 'race' && performance.now() - t0 < 90000) await this.frame(); },
    async wait(sec, each) { const t0 = s.raceT; while (s.raceT - t0 < sec && s.state === 'race') { for (const o of s.cars) o.off = Math.min(o.off || 0, -60); if (each && each() === false) break; await this.frame(); } },
    nearest(x, z) { let bi = 0, bd = 1e18; for (let k = 0; k < 1300; k++) { const p = window.__tsuP(k), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = k; } } return bi; },
    place(c, x, z, h, speed) { c.alive = true; c.falling = false; c.lost = false; c.pos.x = x; c.pos.z = z; c.h = h; c.vel.set(Math.sin(h) * speed, Math.cos(h) * speed); c.y = 0; c.vy = 0; c.air = false; c.idx = this.nearest(x, z); c.gyTick = null; c.thDeck = false; c.mesh.group.visible = true; },
    leader() { return s.cars.filter(c => c.active && c.alive && !c.falling).sort((a, b) => b.prog - a.prog)[0] || s.cars.find(c => c.active) || s.cars[0]; },
    // a point lat metres left of the road near (x, z), with the road's heading there
    at(x, z, lat) { const k = this.nearest(x, z), p = window.__tsuP(k), q = window.__tsuP((k + 3) % 1300), tx = q.x - p.x, tz = q.z - p.z, l = Math.hypot(tx, tz); return { x: p.x - tz / l * lat, z: p.z + tx / l * lat, h: Math.atan2(tx, tz), tx: tx / l, tz: tz / l, nx: -tz / l, nz: tx / l }; },
    TB,
  };
};
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__thistle && window.__tsuP, null, 30000, 'game never loaded');
  await start();
  await page.evaluate(helpers);
  const info = await page.evaluate(() => ({ len: Math.round(window.__thistle.TB.LIM_L.length), gates: window.__thistle.TB.gates.length, smash: window.__thistle.TB.smash.length }));
  pass(`A four-computer race starts on Thistlebridge (${info.gates} gates through the castle walls, ${info.smash} things to smash)`);

  // drive flat out sideways into the hedge on the Country Lanes: held on the fields
  const hedge = await page.evaluate(async () => {
    await window.__h.ready(); const H = window.__h, c = H.leader(), a = H.at(-10, -220, 20);
    H.place(c, a.x, a.z, Math.atan2(a.nx, a.nz), 30);
    let maxLat = 0; await H.wait(2.5, () => { const lat = (c.pos.x - a.x) * a.nx + (c.pos.z - a.z) * a.nz + 20; maxLat = Math.max(maxLat, lat); });
    return { ok: c.alive && !c.falling && maxLat < H.TB.HALF + H.TB.FIELD + 3, maxLat: Math.round(maxLat) };
  });
  if (hedge.ok) pass(`A car driven flat out into the hedge stays on the fields (got ${hedge.maxLat} m from the lane)`); else fail('Hedge: ' + JSON.stringify(hedge));

  // the courtyard: drive across the cobbles towards the garden: drivable, then held by the garden wall
  const court = await page.evaluate(async () => {
    await window.__h.ready(); const H = window.__h, c = H.leader(), TW = H.TB.TOWN;
    const x = TW.x - 140, z = TW.z; H.place(c, x, z, Math.atan2(TW.x - x, TW.z - z), 28);
    let minR = 1e9, maxV = 0; await H.wait(4, () => { c.h = Math.atan2(TW.x - c.pos.x, TW.z - c.pos.z); const r = Math.hypot(c.pos.x - TW.x, c.pos.z - TW.z); minR = Math.min(minR, r); maxV = Math.max(maxV, Math.hypot(c.vel.x, c.vel.y)); });
    return { ok: c.alive && !c.falling && minR > H.TB.ISLE - 3 && minR < H.TB.ISLE + 10, minR: Math.round(minR) };
  });
  if (court.ok) pass(`The courtyard cobbles are drivable right up to the garden wall, which holds you (closest ${court.minR} m from the middle)`); else fail('Courtyard: ' + JSON.stringify(court));

  // the castle wall: drive out of the courtyard away from the gates: held inside
  const wall = await page.evaluate(async () => {
    await window.__h.ready(); const H = window.__h, c = H.leader(), TW = H.TB.TOWN, a = 2.0; // well away from both gates
    const x = TW.x + Math.cos(a) * 160, z = TW.z + Math.sin(a) * 160; H.place(c, x, z, Math.atan2(Math.cos(a), Math.sin(a)), 30);
    let maxR = 0; await H.wait(4, () => { c.h = Math.atan2(c.pos.x - TW.x, c.pos.z - TW.z); maxR = Math.max(maxR, Math.hypot(c.pos.x - TW.x, c.pos.z - TW.z)); });
    return { ok: c.alive && !c.falling && maxR < H.TB.CY + 2, maxR: Math.round(maxR) };
  });
  if (wall.ok) pass(`The crowd fence round the courtyard holds a car (furthest ${wall.maxR} m from the middle, fence at 188 m)`); else fail('Castle wall: ' + JSON.stringify(wall));

  // the Big Bridge: on the deck you're safe (even steering into the parapet); off it you fall in the river
  // the courtyard's middle (Quentin 12-18 19:02): the garden road runs through the garden and under the bell tower,
  // and a car on it moves smoothly along the lap (no knock-outs, no jumps in its place)
  const groad = await page.evaluate(async () => {
    await window.__h.ready(); const H = window.__h, c = H.leader(), G = H.TB.GROAD, at = u => [G.a[0] + G.ux * u, G.a[1] + G.uz * u];
    const [x, z] = at(G.sIn - 25), sw = -6; H.place(c, x + G.px * sw, z + G.pz * sw, G.ry, 24); // (down the side of the road clear of the two weapon stalls)
    const p0 = c.prog; let maxJump = 0, last = c.idx, maxP = 0, s = 0;
    await H.wait(14, () => { c.h = G.ry; const v = Math.hypot(c.vel.x, c.vel.y); if (v < 24) { c.vel.x += Math.sin(G.ry) * 0.6; c.vel.y += Math.cos(G.ry) * 0.6; }
      let d = Math.abs(c.idx - last); d = Math.min(d, 1300 - d); maxJump = Math.max(maxJump, d); last = c.idx;
      const dx = c.pos.x - G.a[0], dz = c.pos.z - G.a[1]; s = dx * G.ux + dz * G.uz; maxP = Math.max(maxP, Math.abs(dx * G.px + dz * G.pz)); if (s > G.sOut + 15) return false; });
    return { ok: c.alive && s > G.sOut && maxJump < 30 && c.prog - p0 > 150, s: Math.round(s), sOut: Math.round(G.sOut), maxJump, gained: Math.round(c.prog - p0) };
  });
  if (groad.ok) pass(`The garden road goes right through the middle and under the bell tower (got ${groad.s} m along, ${groad.gained} lap steps on, no jumps)`); else fail('Garden road: ' + JSON.stringify(groad));
  const stand = await page.evaluate(async () => {
    await window.__h.ready(); const H = window.__h, c = H.leader(), TB = H.TB, a = TB.SPOKE, r = 135, TW = TB.TOWN;
    const x = TW.x + Math.cos(a) * r + Math.sin(a) * 20, z = TW.z + Math.sin(a) * r - Math.cos(a) * 20, h = Math.atan2(-Math.sin(a), Math.cos(a)); // 20 m to one side, driving at it
    H.place(c, x, z, h, 28); let maxP = -99;
    await H.wait(3, () => { c.h = h; const p = -(c.pos.x - TW.x) * Math.sin(a) + (c.pos.z - TW.z) * Math.cos(a); maxP = Math.max(maxP, p); });
    return { ok: c.alive && maxP < -TB.STAND + 1, maxP: +maxP.toFixed(1) };
  });
  if (stand.ok) pass(`The grandstand across the east of the courtyard holds a car (closest ${-stand.maxP} m from its middle)`); else fail('Grandstand: ' + JSON.stringify(stand));
  const stall = await page.evaluate(async () => {
    // (from 14 m away on the open cobbles towards the middle, driven straight at it: nothing else in the way)
    await window.__h.ready(); const H = window.__h, c = H.leader(), TW = H.TB.TOWN, st = H.TB.stalls.find(q => q.alive);
    const dx = TW.x - st.x, dz = TW.z - st.z, d = Math.hypot(dx, dz), x = st.x + dx / d * 14, z = st.z + dz / d * 14, h = Math.atan2(st.x - x, st.z - z);
    H.place(c, x, z, h, 12);
    await H.wait(4, () => { c.h = Math.atan2(st.x - c.pos.x, st.z - c.pos.z); c.vel.set(Math.sin(c.h) * 12, Math.cos(c.h) * 12); if (!st.alive) return false; });
    return { ok: !st.alive && c.alive, n: H.TB.stalls.length };
  });
  if (stall.ok) pass(`${stall.n} market stalls on the cobbles burst when you drive through them`); else fail('Stall: ' + JSON.stringify(stall));
  const pad = await page.evaluate(async () => {
    // (12-19: the pads are road-wide strips now; start just short of one, on its line, and count the boost itself too)
    await window.__h.ready(); const H = window.__h, c = H.leader(), pd = H.TB.pads[1], k = (pd.k0 - 6 + 1300) % 1300, p = window.__tsuP(k);
    H.place(c, p.x + p.nx * pd.lat, p.z + p.nz * pd.lat, Math.atan2(p.tx, p.tz), 30); let top = 0, boosted = false;
    await H.wait(3, () => { top = Math.max(top, Math.hypot(c.vel.x, c.vel.y)); if (c.thBoost > 0) boosted = true; });
    return { ok: boosted && top > window.__shunt.tuning.feel.topSpeed * 1.1, boosted, top: Math.round(top) };
  });
  if (pad.ok) pass(`The boost pads round the outside of the courtyard fire you along (${pad.top} m/s)`); else fail('Boost pad: ' + JSON.stringify(pad));

  const bridge = await page.evaluate(async () => {
    await window.__h.ready(); const H = window.__h, c = H.leader(), B = H.TB.BRIDGE;
    const a = H.at(B.x - 60, B.z, 0); H.place(c, a.x, a.z, a.h, 26);
    await H.wait(1.2); const steer = H.at(B.x, B.z, 0); c.h = steer.h + 0.5; // aim at the parapet mid-bridge
    let fell = false; await H.wait(2, () => { if (c.falling) fell = true; c.h = steer.h + 0.5; });
    const deckOk = !fell && c.alive;
    const b = H.at(B.x - 60, B.z, 26); H.place(c, b.x, b.z, b.h, 26); // up the field beside the bridge
    const toast = document.getElementById('toast'); let said = '';
    await H.wait(4, () => { said = toast.textContent; if (c.falling) return false; c.h = b.h; });
    return { ok: deckOk && c.falling, deckOk, fellOff: c.falling, said };
  });
  if (bridge.ok) pass(`The bridge parapet holds a car on the deck, and a car that misses the bridge falls in the river ("${bridge.said}")`); else fail('Bridge: ' + JSON.stringify(bridge));

  // the inn: smash the carriage doors and drive through the passage
  const inn = await page.evaluate(async () => {
    await window.__h.ready(); const H = window.__h, c = H.leader(), C = H.TB.INNCUT, TH = window.__thistle.TH;
    window.__thistle.stand();
    const x = C[0][0] + (C[1][0] - C[0][0]) * 0.35, z = C[0][1] + (C[1][1] - C[0][1]) * 0.35, h = Math.atan2(C[1][0] - C[0][0], C[1][1] - C[0][1]);
    H.place(c, x, z, h, 24);
    let smashed = false, maxD = 0, v = 0;
    await H.wait(6, () => { v = Math.max(v, Math.hypot(c.vel.x, c.vel.y)); if (!TH.door.up) smashed = true; c.h = Math.atan2(C[1][0] - c.pos.x, C[1][1] - c.pos.z); maxD = Math.max(maxD, window.__thistle.inn(c.pos.x, c.pos.z).d); if (Math.hypot(c.pos.x - C[1][0], c.pos.z - C[1][1]) < 6) return false; });
    return { ok: smashed && c.alive && Math.hypot(c.pos.x - C[1][0], c.pos.z - C[1][1]) < 12, smashed, v: Math.round(v), ghost: !!c.ghost, maxD: +maxD.toFixed(1), left: Math.round(Math.hypot(c.pos.x - C[1][0], c.pos.z - C[1][1])) };
  });
  if (inn.ok) pass('A car smashes the inn doors and drives through the carriage passage'); else fail('Inn: ' + JSON.stringify(inn));

  // hay bales burst
  // the inn itself is solid: drive at the stable block's end from the road and you bounce off its stalls
  const innWall = await page.evaluate(async () => {
    await window.__h.ready(); const H = window.__h, c = H.leader(), fr = H.TB.innFrame, cs = Math.cos(fr.ry), sn = Math.sin(fr.ry);
    const W = fr.wing ? fr.wing[1] : 20, lx = fr.half + W + 14, lz = 0, x = fr.x + lx * cs + lz * sn, z = fr.z - lx * sn + lz * cs, h = fr.ry - Math.PI / 2; // on the road, driving at the stalls
    H.place(c, x, z, h, 25); let minAx = 99;
    await H.wait(3, () => { c.h = h; const dx = c.pos.x - fr.x, dz = c.pos.z - fr.z, lx2 = dx * cs - dz * sn, az = Math.abs(dx * sn + dz * cs); if (az < 8) minAx = Math.min(minAx, lx2); });
    return { ok: c.alive && minAx > fr.half + W - 0.3, minAz: +(minAx - fr.half - W).toFixed(1) };
  });
  if (innWall.ok) pass(`The Coaching Inn's walls are solid (a car driven at the stable end stops ${innWall.minAz} m short of it)`); else fail('Inn wall: ' + JSON.stringify(innWall));
  const hay = await page.evaluate(async () => {
    await window.__h.ready(); const H = window.__h, c = H.leader(), o = H.TB.smash.find(o => o.kind === 'hay' && o.alive);
    const a = H.at(o.x, o.z, 0), back = 25; H.place(c, o.x - a.tx * back, o.z - a.tz * back, a.h, 22);
    await H.wait(3, () => { c.h = Math.atan2(o.x - c.pos.x, o.z - c.pos.z); if (!o.alive) return false; });
    return { ok: !o.alive };
  });
  if (hay.ok) pass('Driving into a hay bale bursts it'); else fail('Hay: ' + JSON.stringify(hay));

  // a hay cart hides a good weapon (the weapons lane's hideouts): smash it and it's yours
  const cart = await page.evaluate(async () => {
    await window.__h.ready(); const H = window.__h, c = H.leader(), W = window.__weapons;
    const o = W.hideouts.find(h => !h.broken && h.propOn && h.gone <= 0);
    if (!o) return { ok: false, why: 'no hideouts showing', n: W.hideouts.length };
    c.item = null; const a = H.at(o.x, o.z, 0); H.place(c, o.x - a.tx * 25, o.z - a.tz * 25, a.h, 20);
    let broke = false; await H.wait(4, () => { c.h = Math.atan2(o.x - c.pos.x, o.z - c.pos.z); const h = W.hideouts.find(q => q.ci === o.ci); if (h && h.broken) broke = true; if (broke && c.item) return false; });
    return { ok: broke && !!c.item, broke, item: c.item, n: W.hideouts.length };
  });
  if (cart.ok) pass(`${cart.n} hay carts and market stalls hide good weapons: smash one and you get it (${cart.item})`); else fail('Hay cart weapon: ' + JSON.stringify(cart));

  // the story: the army marches across the Country Lanes and a car can knock soldiers flying
  const army = await page.evaluate(async () => {
    await window.__h.ready(); const H = window.__h, T2 = window.__thistle; T2.story(2); // fires + the army out
    { const W = H.TB.ARMY_OUT.concat([H.TB.ARMY[0]]); let L = 0; for (let i = 0; i < W.length - 1; i++) L += Math.hypot(W[i + 1][0] - W[i][0], W[i + 1][1] - W[i][1]); T2.TH.story.armyD = L + 30 + 12 * T2.tuning.armyGap; } await H.wait(0.5); // (out of the courtyard, through the North Gate, onto the march loop)
    const men = H.TB.army.men.filter(m => !m.hidden && Math.abs(m.x + 10) < 12); if (!men.length) return { ok: false, why: 'no soldier on the road', xs: H.TB.army.men.slice(0, 5).map(m => [Math.round(m.x), Math.round(m.z)]) };
    const m = men[0], c = H.leader(), a = H.at(m.x, m.z, 0); H.place(c, m.x - a.tx * 30, m.z - a.tz * 30, a.h, 22);
    let down = false; await H.wait(3, () => { c.h = Math.atan2(m.x - c.pos.x, m.z - c.pos.z); if (m.down > 0) { down = true; return false; } });
    return { ok: down && c.alive, down };
  });
  if (army.ok) pass('The army marches out of the square and across the Country Lanes, and a car can knock a soldier flying'); else fail('Army: ' + JSON.stringify(army));
  // the dragon lands in the castle square and breathes fire across the courtyard: it sets cars alight but never knocks them out
  const dragon = await page.evaluate(async () => {
    await window.__h.ready(); const H = window.__h, T2 = window.__thistle, D = H.TB.dragon; T2.story(5);
    const c = H.leader(); let burnt = false, breathed = false;
    const t0 = window.__shunt.raceT;
    while (!burnt && window.__shunt.raceT - t0 < 30) {
      const k = Math.round(D.kA + ((D.kC - D.kA + 1300) % 1300) / 2) % 1300, p = window.__tsuP(k); // wait near the approach
      if (T2.TH.story.cycle !== 'breath') { H.place(c, p.x, p.z, Math.atan2(p.tx, p.tz), 0); c.burn = 0; c.shield = 0; await H.wait(0.2, () => c.vel.set(0, 0)); continue; }
      breathed = true; const g = T2.TH.story.tgt, x = g.mx + (g.x - g.mx) * 0.85, z = g.mz + (g.z - g.mz) * 0.85; // right under the flames
      H.place(c, x, z, 0, 0); c.shield = 0; await H.wait(0.15, () => { c.vel.set(0, 0); if (c.burn > 0) { burnt = true; return false; } });
    }
    return { ok: breathed && burnt && c.alive && !c.falling, breathed, burnt };
  });
  if (dragon.ok) pass('The dragon in the castle square breathes fire across the courtyard and sets a car alight (it keeps racing)'); else fail('Dragon: ' + JSON.stringify(dragon));
  const last = await page.evaluate(async () => { const T2 = window.__thistle; T2.story(8); await window.__h.wait(1); return { burnt: T2.TB.burn.filter(b => b.state === 2).length, wreck: T2.TB.wreck.g.visible, ports: T2.TB.ports.every(p => p.g.visible), crowd: T2.TH.story.crowd }; });
  if (last.burnt > 5 && last.wreck && last.ports && last.crowd === 0) pass(`Lap 3: ${last.burnt} buildings burnt out, the courtyard wrecked and empty, the portcullis coming down`); else fail('Last lap: ' + JSON.stringify(last));
  await page.evaluate(() => window.__thistle.story(0));
  // the story carries on into the next round of the same match (knock-out rounds are often short)
  const carry = await page.evaluate(async () => {
    const T2 = window.__thistle; T2.story(4); const before = T2.TH.story.step;
    window.__shunt.knock(0); window.__shunt.knock(1); window.__shunt.knock(2); // end the round
    const s = window.__shunt, t0 = performance.now(); while (s.state === 'race' && performance.now() - t0 < 20000) await window.__h.frame();
    while (s.state !== 'race' && performance.now() - t0 < 90000) await window.__h.frame();
    return { ok: T2.TH.story.step >= before && T2.TB.dragon.g.visible, before, after: T2.TH.story.step };
  });
  if (carry.ok) pass(`The story carries on into the next round (step ${carry.after}: the dragon is still there)`); else fail('Story carry-over: ' + JSON.stringify(carry));
  await page.evaluate(() => window.__thistle.story(0));

  // a full lap: computer cars get round without falling off (fresh laps race)
  await page.evaluate(() => { window.__shunt.tuning.thistle.gardenAi = 0.7; });
  await start('laps', true);
  // (to keep the test short, lap 1 counts as done: the race runs lap 2 into the final lap, with the story there)
  await page.evaluate(() => { for (const c of window.__shunt.cars) c.startProg -= window.__shunt.N; });
  const lap = await page.evaluate(async () => {
    const s = window.__shunt, H = window.__h, G = H.TB.GROAD; let falls = 0, rung = false, minLap = 99;
    const seen = new Set(), garden = new Set();
    await new Promise(async r => {
      const t0 = s.raceT;
      while (s.state === 'race' && s.raceT - t0 < 260) {
        for (const c of s.cars) if (c.active && c.falling && !seen.has(c)) { seen.add(c); falls++; } else if (!c.falling) seen.delete(c);
        if (window.__thistle.TH.bell.ring) rung = true;
        for (const c of s.cars) if (c.active && c.alive) { const dx = c.pos.x - G.a[0], dz = c.pos.z - G.a[1], u = dx * G.ux + dz * G.uz; if (u > G.sIn + 5 && u < G.sOut && Math.abs(dx * G.px + dz * G.pz) < G.w) garden.add(c); }
        const lead = H.leader(); if (lead.lapShown >= 3 && s.raceT - t0 > 20) { await H.wait(5, () => { if (window.__thistle.TH.bell.ring) rung = true; for (const c of s.cars) if (c.active && c.alive) { const dx = c.pos.x - G.a[0], dz = c.pos.z - G.a[1], u = dx * G.ux + dz * G.uz; if (u > G.sIn + 5 && u < G.sOut && Math.abs(dx * G.px + dz * G.pz) < G.w) garden.add(c); } }); break; }
        await H.frame();
      }
      r();
    });
    const lead = H.leader();
    return { lap: lead.lapShown, falls, rung, t: Math.round(s.raceT), garden: garden.size };
  });
  const st = await page.evaluate(() => window.__thistle.TH.story.step);
  if (st >= 5) pass(`The story moves on with the laps (reached step ${st} of 8 by lap 3)`); else fail('Story stuck at step ' + st);
  if (lap.lap >= 3 && lap.falls <= 1) pass(`Computer cars race a full lap into the final lap (to lap ${lap.lap} in ${lap.t} s) with ${lap.falls} falls`); else fail('Laps: ' + JSON.stringify(lap));
  if (lap.garden > 0) pass(`Computer cars take the garden road through the middle too (${lap.garden} of them)`); else fail('No computer car took the garden road');
  if (lap.rung) pass('The bell tower rings on the last lap'); else fail('The bell never rang on the last lap');

  if (errors.length) fail('Errors: ' + errors.slice(0, 5).join(' | ')); else pass('No errors');
} catch (e) { fail(e.message); }
await browser.close(); site.close();
done('Thistlebridge test');
