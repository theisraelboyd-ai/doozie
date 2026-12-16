// Volcano Run: the three-lap loop and the eruption.
//  - the track builds as one loop of three laps (tube, tube, plunge) and the lap counter reads it right
//  - computer cars put on the start of lap 3 see it build and erupt, drive the plunge (not the tube)
//    without falling off, and the lap race ends when they finish that lap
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
    const t = window.__volcano.track(), d = t.VOLC, secs = window.__volcano.def().sections;
    const names = n => secs.filter(s => s.name === n).length;
    return { N: t.N, starts: d.lapStarts, tube: names('Lava tube'), plunge: names('The plunge'), climb: names('The climb'), lap: window.__modes.lapOf(window.__shunt.cars[0]) };
  });
  if (info.N === 2700 && info.tube === 2 && info.plunge === 1 && info.climb === 3 && info.lap === 1) pass(`Volcano Run builds as three laps in one loop (tube, tube, plunge), lap counter on 1`);
  else fail('Track layout: ' + JSON.stringify(info));

  // put the pack 30 m before the line that starts lap 3
  const r = await page.evaluate(async (wantShots) => {
    const s = window.__shunt, v = window.__volcano, t = v.track(), P = t.P, N = t.N, V = t.VOLC;
    const k3 = Math.round(V.lapStarts[2] * N), back = Math.round(30 / t.SPACING);
    s.cars.filter(c => c.active).forEach((c, n) => {
      const k = k3 - back - Math.floor(n / 2) * 4, lat = (n % 2 ? 1 : -1) * 3.6, d = k - c.idx;
      c.idx = k; c.prog += d; c.pos.set(P[k].x, 0, P[k].z);
      const tx = P[(k + 1) % N].x - P[k].x, tz = P[(k + 1) % N].z - P[k].z, l = Math.hypot(tx, tz);
      c.pos.x += -tz / l * lat; c.pos.z += tx / l * lat; c.h = Math.atan2(tx, tz); c.vel.set(tx / l * 20, tz / l * 20);
    });
    const seen = new Set(), pics = [], [b0, b1] = V.legB, tubeK = V.forkK[2] + 1;
    let falls = 0, onPlunge = false, inTube = false, lapShown = 0;
    const was = new Map(), g0 = s.raceT;
    while (s.state === 'race' && s.raceT - g0 < 150) {
      for (const c of s.cars) {
        c.off = Math.min(c.off, -60);
        if (c.falling && !was.get(c)) falls++; was.set(c, c.falling);
        if (!c.active) continue;
        if (c.idx > b0 + 20 && c.idx < b1) onPlunge = true;
      }
      const lead = s.cars.filter(c => c.active).sort((a, b) => b.prog - a.prog)[0];
      lapShown = Math.max(lapShown, window.__modes.lapOf(lead));
      seen.add(v.phase);
      if (wantShots && pics.length < 6 && lead.idx > b0 && (lead.idx - b0) % 40 < 2 && !pics.some(p => Math.abs(p.k - lead.idx) < 20)) pics.push({ k: lead.idx, url: s.renderer.domElement.toDataURL('image/jpeg', 0.8) });
      await new Promise(r => requestAnimationFrame(r));
    }
    return { phases: [...seen], falls, onPlunge, lapShown, state: s.state, game: Math.round(s.raceT - g0), erupted: V.erupted, pics };
  }, !!shots);
  if (r.phases.includes('building') && r.phases.includes('erupting')) pass(`Lap 3: the volcano builds up and erupts (${r.phases.join(' → ')})`);
  else fail('Eruption never happened: ' + JSON.stringify({ ...r, pics: r.pics.length }));
  if (r.onPlunge) pass('Lap 3: the computer cars drive the plunge down the outside');
  else fail('Nobody took the plunge: ' + JSON.stringify({ ...r, pics: r.pics.length }));
  if (r.falls <= 1) pass(`Lap 3: they get round without falling off (${r.falls} falls)`);
  else fail(`Lap 3: ${r.falls} falls off the plunge`);
  if (r.state !== 'race' && r.lapShown === 3) pass(`The lap race ends when they finish lap 3 (${r.game} s of game time)`);
  else fail('Lap race did not end on lap 3: ' + JSON.stringify({ ...r, pics: r.pics.length }));
  if (shots) { fs.mkdirSync(shots, { recursive: true }); r.pics.forEach((p, i) => fs.writeFileSync(`${shots}/plunge-${i}.jpg`, Buffer.from(p.url.split(',')[1], 'base64'))); }
  if (errors.length) fail('Page errors: ' + errors.join(' | ')); else pass('No page errors');
} catch (e) { fail(String(e && e.stack || e)); }
await browser.close(); site.close();
done('volcano');
