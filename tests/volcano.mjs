// Volcano Run: the three-lap cycle and the eruption.
//  - the track builds as one loop of three laps (spiral up inside, spiral to the summit, over the rim
//    and down the outside) and the lap counter reads it right
//  - a four-computer lap race: it builds up lap by lap, the bridge shudders on lap 3, the cars
//    cross it, jump off the rim and get round, it blows on the bottom straight and the race ends after lap 3
//  - berms keep a sliding car on the road; off a plank bridge it falls
//  - under the eruption bridge the chase camera stays below the deck (Quentin 12-21: it hid the road)
//  - the build-up: the bridges are more burnt each lap, the cracks open, lava rocks land on the road
//   node tests/volcano.mjs [shotDir]   (shotDir: also save pictures along the plunge)
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';
import fs from 'node:fs';

const shots = process.argv[2];
const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__volcano, null, 30000, 'game never loaded');
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'volcano'; s.settings.mode = 'laps'; s.settings.weapons = false; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 30000, 'race never started');
  const info = await page.evaluate(() => {
    const t = window.__volcano.track(), secs = window.__volcano.def().sections;
    const names = n => secs.filter(s => s.name === n).length;
    return { N: t.N, starts: t.VOLC.lapStarts, climb: names('The climb'), bridge: names('Eruption bridge'), planks: names('Plank bridge'), trestle: names('Mine trestle'), lap: window.__modes.lapOf(window.__shunt.cars[0]) };
  });
  if (info.N === 1400 && info.climb === 2 && info.bridge === 1 && info.planks === 2 && info.trestle === 1 && info.starts[1] > 0.2 && info.starts[2] > info.starts[1] && info.lap === 1) pass('Volcano Run builds as one three-lap loop with two plank bridges and a mine trestle, lap counter on 1');
  else fail('Track layout: ' + JSON.stringify(info));

  // edges: a car sliding sideways into a berm stays on the road and keeps going; off a plank bridge it falls
  const edges = await page.evaluate(async () => {
    const s = window.__shunt, t = window.__volcano.track(), V = t.VOLC, P = t.P, N = t.N;
    const c = s.cars.filter(x => x.active).sort((a, b) => a.prog - b.prog)[0]; // the back car
    const slide = (k, side) => { // put it on sample k, 1 m from the edge on that side (L = +1), sliding out at 15 m/s
      const nx = -(P[(k + 1) % N].z - P[k].z), nz = P[(k + 1) % N].x - P[k].x, l = Math.hypot(nx, nz), lat = side * (8 + t.SH[k] - 1);
      const d = k - c.idx; c.idx = k; c.prog += d; c.pos.set(P[k].x + nx / l * lat, 0, P[k].z + nz / l * lat);
      c.vel.set(nx / l * side * 15 + nz / l * 15, nz / l * side * 15 - nx / l * 15); c.h = Math.atan2(nz / l, -nx / l);
    };
    let bk = -1, bs = 0; for (let k = 50; k < N && bk < 0; k++) for (const [sd, sg] of [['L', 1], ['R', -1]]) if (bk < 0 && V.side[k][sd] === 'berm' && !V.rickety(k)) { bk = k; bs = sg; }
    slide(bk, bs);
    for (let n = 0; n < 40; n++) { c.off = -60; await new Promise(r => requestAnimationFrame(r)); }
    const berm = { falling: c.falling, alive: c.alive, speed: +Math.hypot(c.vel.x, c.vel.y).toFixed(1) };
    let pk = -1; for (let k = 0; k < N && pk < 0; k++) if (V.rickety(k) && V.rickety((k + 10) % N)) pk = k + 5;
    slide(pk, 1);
    let fell = false; for (let n = 0; n < 60 && !fell; n++) { c.off = -60; await new Promise(r => requestAnimationFrame(r)); fell = c.falling || !c.alive; }
    return { berm, fell };
  });
  if (!edges.berm.falling && edges.berm.alive && edges.berm.speed > 5) pass(`A car sliding into a berm stays on and keeps going (${edges.berm.speed} m/s)`);
  else fail('Berm: ' + JSON.stringify(edges));
  if (edges.fell) pass('A car sliding off a plank bridge falls off'); else fail('Plank bridge: car did not fall ' + JSON.stringify(edges));

  const r = await page.evaluate(async (wantShots) => {
    const s = window.__shunt, v = window.__volcano, t = v.track(), V = t.VOLC, [b0, b1] = V.bridgeK;
    const seen = [], when = [], pics = [], crossDmg = {};
    let cracks = 0, underN = 0, underTop = -1e9; const fallAt = [];
    let flowOn = false, flowDone = false, blowAt = null, blowLap = 0, blowT = 0, maxLevel = 0, falls = 0, onBridge = false, riseAtBridge = null, lapShown = 0, air = 0, bombs = 0, spilled = 0;
    const was = new Map(), g0 = s.raceT;
    let left = false;
    while (s.raceT - g0 < 260) {
      // one round: stop once the race is over (after the blow, give the lava down the face time to finish)
      if (s.state !== 'race') { if (!blowAt || flowDone || s.state === 'countdown' || s.state === 'menu') break; left = true; }
      else if (left) break;
      for (const c of s.cars) {
        c.off = Math.min(c.off, -60);
        if (c.falling && !was.get(c)) { falls++; const sec = (v.def().sections.find(z => c.idx / t.N >= z.from && c.idx / t.N < z.to) || {}).name, h = V.hole && V.hole[c.idx]; fallAt.push(`${sec}${h ? ' burnt' + h.br.dmg : ''}`); } was.set(c, c.falling);
        if (!c.active) continue;
        if (c.idx >= b0 && c.idx < b1) { onBridge = true; if (riseAtBridge === null) riseAtBridge = v.rise; }
        air = Math.max(air, c.y || 0);
        for (const br of V.rickBridges || []) if (c.idx >= br.k0 && c.idx <= br.k1) crossDmg[br.k0] = Math.max(crossDmg[br.k0] || 0, br.dmg);
        for (const sp of V.spills || []) if (sp.grow > 0.5 && Math.abs(c.idx - sp.k) <= sp.len) spilled++;
      }
      { const U = V.under, ld = s.cars.filter(c => c.active).sort((a, b) => b.prog - a.prog)[0]; if (U && U[ld.idx] < Infinity) { underN++; underTop = Math.max(underTop, s.camera.position.y - U[ld.idx]); } }
      cracks = Math.max(cracks, (V.cracks || []).filter(c => c.m.visible).length);
      if (v.flow.on) flowOn = true; if (v.flow.done) flowDone = true; maxLevel = Math.max(maxLevel, v.stage === 'build' ? v.level : 0);
      if (v.phase === 'blowing' && !blowAt) { const live = s.cars.filter(c => c.active && c.alive && !c.falling), L = t.N * t.SPACING; blowAt = live.map(c => { let d = c.idx * t.SPACING; if (d > L / 2) d -= L; return Math.round(d); }); blowLap = window.__modes.lapOf(s.cars.filter(c => c.active).sort((a, b) => b.prog - a.prog)[0]); blowT = Math.round(s.raceT - g0); }
      if (window.__weapons && window.__weapons.lavaBombs) bombs = Math.max(bombs, window.__weapons.lavaBombs.length);
      const lead = s.cars.filter(c => c.active).sort((a, b) => b.prog - a.prog)[0];
      lapShown = Math.max(lapShown, window.__modes.lapOf(lead));
      if (seen[seen.length - 1] !== v.phase) { seen.push(v.phase); when.push(`${v.phase}@${s.state}:${Math.round(s.raceT - g0)}s/lv${v.level.toFixed(1)}/${v.stage}`); }
      const near = k => Math.abs(lead.idx - k) < 3 && !pics.some(p => Math.abs(p.k - lead.idx) < 30);
      if (wantShots && (near(V.bridgeK[0] - 150) || near(V.bridgeK[0] + 60) || near(V.bridgeK[1]) || near(V.bridgeK[1] + 25) || near(((V.spills || [])[0] || {}).k - 12) || near(V.bridgeK[1] + 60) || near(Math.round(V.lapStarts[1] * t.N) - 40))) pics.push({ k: lead.idx, url: s.renderer.domElement.toDataURL('image/jpeg', 0.8) });
      await new Promise(r => requestAnimationFrame(r));
    }
    return { underN, underTop: +underTop.toFixed(1), fallAt, crossDmg: Object.keys(crossDmg).sort((a, b) => a - b).map(k => crossDmg[k]), cracks, rockHits: v.rockHits, when, blowAt, blowLap, blowT, maxLevel: +maxLevel.toFixed(2), flowOn, flowDone, flowFrom: V.flow ? V.flow.from : -1, flowStop: V.flow ? V.flow.stop : -1, phases: seen, bombs, spilled, falls, onBridge, riseAtBridge, air: +air.toFixed(1), lapShown, state: s.state, game: Math.round(s.raceT - g0), pics };
  }, !!shots);
  const brief = JSON.stringify({ ...r, pics: r.pics.length });
  if (/^calm,building,erupting,blowing(,calm)?$/.test(r.phases.join())) pass(`It builds up lap by lap and blows at the end (${r.phases.join(' → ')}, up to level ${r.maxLevel})`);
  else fail('Eruption order wrong: ' + brief);
  if (r.blowAt && r.blowLap === 3 && r.blowT > 30 && Math.max(...r.blowAt) <= 400 && r.blowAt.filter(d => d >= -60).length >= 1) pass(`It blows with the leader on the bottom straight (${r.blowT} s in, cars at ${r.blowAt.join(', ')} m from the line)`);
  else fail('Big blow not on the bottom straight: ' + brief);
  if (r.onBridge && r.riseAtBridge > 0.95) pass('The bridge has risen when the cars reach it, and they cross it');
  else fail('Bridge: ' + brief);
  if (r.air > 1.5) pass(`They jump off the rim (${r.air} m in the air)`); else fail('No jump off the rim: ' + brief);
  if (r.flowOn) pass(`After the blow the lava pours down the face behind them${r.flowDone ? ' and stops at the bottom' : ''}`); else fail('Lava flow: ' + brief);
  if (r.crossDmg.length === 3 && r.crossDmg[0] >= 1 && r.crossDmg[1] >= 2 && r.crossDmg[2] >= 3) pass(`The wooden bridges are more burnt each lap when the cars get to them (damage ${r.crossDmg.join(', ')})`);
  else fail('Burning bridges: ' + brief);
  if (r.cracks === 3) pass('All three sets of glowing cracks open up by lap 3'); else fail('Cracks: ' + brief);
  if (r.rockHits > 0) pass(`Lava rocks land on the road (${r.rockHits})`); else fail('No lava rocks landed: ' + brief);
  if (r.underN > 0 && r.underTop < -1) pass(`Under the eruption bridge the camera stays below the deck (at most ${-r.underTop} m under it)`); else fail('Camera went over the eruption bridge deck while the cars were under it: ' + brief);
  if (r.bombs === 0) pass('No lava bombs during the eruption (Quentin: far too many)'); else fail(`${r.bombs} lava bombs flew`);
  if (r.spilled > 0) pass('The lava spills are out on the run round the foot and the cars drive past them'); else fail('No car went past a lava spill: ' + brief);
  if (r.falls <= 2) pass(`They get round with at most two falls (${r.falls}: the plank bridges and the trestle are the knock-off spots)`);
  else fail(`${r.falls} falls off: ` + brief);
  if (r.state !== 'race' && r.lapShown === 3) pass(`The lap race ends after lap 3 (${r.game} s of game time)`);
  else fail('Lap race did not end after lap 3: ' + brief);
  if (shots) { fs.mkdirSync(shots, { recursive: true }); r.pics.forEach((p, i) => fs.writeFileSync(`${shots}/volcano-${i}.jpg`, Buffer.from(p.url.split(',')[1], 'base64'))); }
  if (errors.length) fail('Page errors: ' + errors.join(' | ')); else pass('No page errors');
} catch (e) { fail(String(e && e.stack || e)); }
await browser.close(); site.close();
done('volcano');
