// Weapons break the scenery on every track (Quentin 12-21: "weapons blow them up, once they're gone they're
// gone, basically anything and everything").   node tests/wreck.mjs
import { launch, startSite, waitFor, pass, fail, done } from './lib.mjs';
const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', e => fail('Page error: ' + e.message));
await page.goto(site.url);
await waitFor(page, () => window.__shunt && window.__wreck, null, 30000, 'load');

for (const track of ['beach', 'volcano', 'starport', 'dunes', 'thistle', 'forest']) {
  await page.evaluate(t => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = t; s.settings.weapons = true; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); }, track);
  await waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'race on ' + track);
  const r = await page.evaluate(async () => {
    const W = window.__wreck, s = window.__shunt, fr = () => new Promise(r => requestAnimationFrame(r));
    s.cars.forEach(c => { c.active = false; });
    const st = W.all(), N = s.N;
    // blasts beside the road break things
    let side = 0; for (let q = 0; q < 16; q++) { const p = s.trackPoint(Math.floor(q * N / 16), (q % 2 ? 1 : -1) * 13); side += W.blast(p.x, p.z, 9).length; }
    // nothing on the road itself (road, ramps, boost pads, bridges) ever breaks
    const prot = W.units().filter(u => u.prot && u.prot !== 'flat' && u.prot !== 'big');
    let roadBroke = 0; for (let q = 0; q < 24; q++) { const p = s.trackPoint(Math.floor((q + 0.5) * N / 24), 0); roadBroke += W.blast(p.x, p.z, 14).filter(u => u.r > 3).length; }
    const protGone = W.units().filter(u => u.prot && u.gone).length;
    // chunks fly, then settle and go
    const chunks = W.chunks();
    // a new match brings it all back
    const goneIds = W.units().filter(u => u.gone).map(u => u.id), gone = goneIds.length;
    W.reset(); const back = W.units().filter(u => u.gone).length;
    // a joined laptop told which pieces went breaks the same ones (fresh split of the scenery, as on another screen)
    W.init(); W.sync(goneIds); const synced = W.units().filter(u => u.gone).length; W.reset();
    return { st, side, roadProt: prot.length, roadBroke, protGone, chunks, gone, back, synced };
  });
  if (r.st.units > 200 && r.side > 0) pass(`${track}: ${r.st.units - r.st.prot} breakable pieces; 16 blasts beside the road broke ${r.side}`); else fail(`${track}: nothing broke beside the road ${JSON.stringify(r)}`);
  if (r.protGone === 0 && r.roadProt > 0) pass(`${track}: ${r.roadProt} road pieces (ramps, bridges, roof routes, pads) never break, even with nukes on the road`); else fail(`${track}: road pieces broke ${JSON.stringify(r)}`);
  if (r.chunks > 0) pass(`${track}: broken pieces burst into ${r.chunks} chunks`); else fail(`${track}: no chunks`);
  if (r.gone > 0 && r.back === 0) pass(`${track}: a new match puts all ${r.gone} broken pieces back`); else fail(`${track}: reset ${JSON.stringify(r)}`);
  if (r.synced === r.gone) pass(`${track}: a joined laptop breaks the same ${r.synced} pieces`); else fail(`${track}: joined laptop broke ${r.synced} of ${r.gone}`);
}

// a missile flies into a prop and blows it up (on the beach: a lamp, a palm, a bench beside the road)
await page.evaluate(() => { const s = window.__shunt; s.settings.track = 'dunes'; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); });
await waitFor(page, () => window.__shunt.state === 'race', null, 60000, 'race on dunes');
const m = await page.evaluate(async () => {
  const W = window.__wreck, s = window.__shunt, Wp = window.__weapons, fr = () => new Promise(r => requestAnimationFrame(r));
  W.all(); const c = s.cars[0];
  s.cars.forEach(o => { if (o !== c) { o.active = false; } });
  // a free piece 1.5 m+ tall, 12-25 m from the road, that a missile can reach on its level
  const us = W.units().filter(u => !u.prot && !u.gone && u.max.y - u.min.y > 1.5 && u.r > 0.8 && u.r < 6);
  let pick = null, K = 0;
  for (let k = 0; k < s.N && !pick; k += 3) { const p = s.trackPoint(k, 0); for (const u of us) { const d = Math.hypot(u.c.x - p.x, u.c.z - p.z); if (d > 14 && d < 24 && Math.abs(u.min.y - p.y) < 1.2) { pick = u; K = k; break; } } }
  if (!pick) return { none: true };
  const p = s.trackPoint(K, 0), H = Math.atan2(pick.c.x - p.x, pick.c.z - p.z);
  const hold = () => { c.pos.x = p.x; c.pos.z = p.z; c.h = H; c.vel.set(0, 0); c.idx = K; };
  for (let f = 0; f < 4; f++) { hold(); await fr(); }
  c.item = null; Wp.giveItem(c, 'missile'); c.holdT = 0; hold(); Wp.useItem(c);
  let gone = false; for (let f = 0; f < 150; f++) { hold(); await fr(); if (W.units().find(u => u.id === pick.id).gone) { gone = true; break; } }
  return { gone, r: pick.r, id: pick.id };
});
if (m.none) fail('No prop found to fire a missile at');
else if (m.gone) pass(`A missile fired at a prop (${m.r.toFixed(1)} m) beside the road blows it up`); else fail('Missile flew through the prop: ' + JSON.stringify(m));

// a car drives straight through a small thing
const ram = await page.evaluate(async () => {
  const W = window.__wreck, s = window.__shunt, fr = () => new Promise(r => requestAnimationFrame(r));
  const c = s.cars[0]; const small = W.units().filter(u => !u.prot && !u.gone && u.r < 1.8 && u.max.y - u.min.y > 0.6);
  for (const u of small) {
    const k = (() => { let b = 0, bd = 1e9; for (let k = 0; k < s.N; k += 2) { const p = s.trackPoint(k, 0); const d = Math.hypot(p.x - u.c.x, p.z - u.c.z); if (d < bd) { bd = d; b = k; } } return b; })();
    const p = s.trackPoint(k, 0); if (Math.abs(u.min.y - p.y) > 0.8) continue;
    for (let f = 0; f < 6; f++) { c.pos.x = u.c.x; c.pos.z = u.c.z; c.idx = k; c.vel.set(5, 0); await fr(); if (W.units().find(v => v.id === u.id).gone) return { gone: true, r: u.r }; }
    return { gone: false, id: u.id };
  }
  return { none: true };
});
if (ram.gone) pass(`A car drives straight through a small prop (${ram.r.toFixed(1)} m) and smashes it`); else if (ram.none) pass('(no small prop at road level to drive through on this track)'); else fail('Car did not smash a small prop: ' + JSON.stringify(ram));

await browser.close(); site.close();
done('Wreck test');
