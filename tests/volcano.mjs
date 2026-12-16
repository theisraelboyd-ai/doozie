// Volcano Run: the three-lap cycle and the eruption.
//  - the track builds as one loop of three laps (spiral up inside, spiral to the summit, over the rim
//    and down the outside) and the lap counter reads it right
//  - a four-computer lap race: it builds on lap 2 and erupts at the summit, the bridge rises, the cars
//    cross it, jump off the rim and get round without falling off, and the race ends after lap 3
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
    return { N: t.N, starts: t.VOLC.lapStarts, climb: names('The climb'), bridge: names('Eruption bridge'), lap: window.__modes.lapOf(window.__shunt.cars[0]) };
  });
  if (info.N === 1400 && info.climb === 1 && info.bridge === 1 && info.starts[1] > 0.2 && info.starts[2] > info.starts[1] && info.lap === 1) pass('Volcano Run builds as one three-lap loop, lap counter on 1');
  else fail('Track layout: ' + JSON.stringify(info));

  const r = await page.evaluate(async (wantShots) => {
    const s = window.__shunt, v = window.__volcano, t = v.track(), V = t.VOLC, [b0, b1] = V.bridgeK;
    const seen = [], pics = [];
    let falls = 0, onBridge = false, riseAtBridge = null, lapShown = 0, air = 0, bombs = 0, spilled = 0;
    const was = new Map(), g0 = s.raceT;
    while (s.state === 'race' && s.raceT - g0 < 240) {
      for (const c of s.cars) {
        c.off = Math.min(c.off, -60);
        if (c.falling && !was.get(c)) falls++; was.set(c, c.falling);
        if (!c.active) continue;
        if (c.idx >= b0 && c.idx < b1) { onBridge = true; if (riseAtBridge === null) riseAtBridge = v.rise; }
        air = Math.max(air, c.y || 0);
        for (const sp of V.spills || []) if (v.rise > 0.5 && Math.abs(c.idx - sp.k) <= sp.len) spilled++;
      }
      if (window.__weapons && window.__weapons.lavaBombs) bombs = Math.max(bombs, window.__weapons.lavaBombs.length);
      const lead = s.cars.filter(c => c.active).sort((a, b) => b.prog - a.prog)[0];
      lapShown = Math.max(lapShown, window.__modes.lapOf(lead));
      if (seen[seen.length - 1] !== v.phase) seen.push(v.phase);
      const near = k => Math.abs(lead.idx - k) < 3 && !pics.some(p => Math.abs(p.k - lead.idx) < 30);
      if (wantShots && (near(V.bridgeK[0] - 150) || near(V.bridgeK[0] + 60) || near(V.bridgeK[1]) || near(V.bridgeK[1] + 25) || near(((V.spills || [])[0] || {}).k - 12) || near(Math.round(V.lapStarts[1] * t.N) - 40))) pics.push({ k: lead.idx, url: s.renderer.domElement.toDataURL('image/jpeg', 0.8) });
      await new Promise(r => requestAnimationFrame(r));
    }
    return { phases: seen, bombs, spilled, falls, onBridge, riseAtBridge, air: +air.toFixed(1), lapShown, state: s.state, game: Math.round(s.raceT - g0), pics };
  }, !!shots);
  const brief = JSON.stringify({ ...r, pics: r.pics.length });
  if (r.phases.join() === 'calm,building,erupting,calm' || r.phases.join() === 'calm,building,erupting') pass(`It builds on lap 2 and erupts at the summit (${r.phases.join(' → ')})`);
  else fail('Eruption order wrong: ' + brief);
  if (r.onBridge && r.riseAtBridge > 0.95) pass('The bridge has risen when the cars reach it, and they cross it');
  else fail('Bridge: ' + brief);
  if (r.air > 1.5) pass(`They jump off the rim (${r.air} m in the air)`); else fail('No jump off the rim: ' + brief);
  if (r.bombs === 0) pass('No lava bombs during the eruption (Quentin: far too many)'); else fail(`${r.bombs} lava bombs flew`);
  if (r.spilled > 0) pass('The lava spills are out on the run round the foot and the cars drive past them'); else fail('No car went past a lava spill: ' + brief);
  if (r.falls <= 1) pass(`They get round without falling off (${r.falls} falls)`);
  else fail(`${r.falls} falls off: ` + brief);
  if (r.state !== 'race' && r.lapShown === 3) pass(`The lap race ends after lap 3 (${r.game} s of game time)`);
  else fail('Lap race did not end after lap 3: ' + brief);
  if (shots) { fs.mkdirSync(shots, { recursive: true }); r.pics.forEach((p, i) => fs.writeFileSync(`${shots}/volcano-${i}.jpg`, Buffer.from(p.url.split(',')[1], 'base64'))); }
  if (errors.length) fail('Page errors: ' + errors.join(' | ')); else pass('No page errors');
} catch (e) { fail(String(e && e.stack || e)); }
await browser.close(); site.close();
done('volcano');
