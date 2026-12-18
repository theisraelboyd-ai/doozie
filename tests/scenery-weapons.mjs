// Car weapons and scenery (Quentin, 12-18): with nobody ahead, a weapon locks on to the breakable thing
// ahead (a yellow target), and car weapon blasts smash beach huts.   node tests/scenery-weapons.mjs
import { launch, startSite, waitFor, pass, fail, done } from './lib.mjs';
const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', e => fail('Page error: ' + e.message));
await page.goto(site.url);
await waitFor(page, () => window.__shunt && window.__weapons, null, 30000, 'load');
await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'beach'; s.settings.weapons = true; s.settings.slots = ['ai','ai','ai','ai']; s.startMatch(); });
await waitFor(page, () => window.__shunt.state === 'race', null, 30000, 'race');
await page.waitForTimeout(500);
const r = await page.evaluate(async () => {
  const W = window.__weapons, s = window.__shunt, fr = () => new Promise(r => requestAnimationFrame(r));
  const hut = W.breakTargets().find(t => t.name === 'hut'); const c = s.cars[0]; const n0 = W.breakTargets().filter(t => t.name === 'hut').length;
  // stand 40 m from the hut facing it, others far behind
  let K = -1; for (let k = 0; k < 3000; k++) { const p = W.sample(k), q = W.sample(k + 1); if (!p || !q) break; const dx = hut.x - p.x, dz = hut.z - p.z, d = Math.hypot(dx, dz), tx = q.x - p.x, tz = q.z - p.z, tl = Math.hypot(tx, tz); if (d > 30 && d < 50 && (dx * tx + dz * tz) / (d * tl) > 0.8) { K = k; break; } }
  const P0 = W.sample(K), P1 = W.sample(K + 1), H = Math.atan2(P1.x - P0.x, P1.z - P0.z), B = W.sample(Math.max(0, K - 60));
  const place = () => { c.pos.x = P0.x; c.pos.z = P0.z; c.h = H; c.vel.set(0, 0); c.idx = K;
    s.cars.forEach((o, j) => { if (o !== c) { o.pos.x = B.x + j * 3; o.pos.z = B.z; o.vel.set(0, 0); o.idx = Math.max(0, K - 60); } o.off = Math.min(o.off, -60); }); };
  c.human = true; c.item = null; W.giveItem(c, 'missile'); c.holdT = 99;
  for (let f = 0; f < 5; f++) { place(); await fr(); }
  const ba = W.breakAhead(0), locks = W.btLocks;
  window.__shotNow = true;
  W.useItem(c); c.human = false;
  for (let f = 0; f < 120; f++) { await fr(); if (W.breakTargets().filter(t => t.name === 'hut').length < n0) break; }
  return { ba, locks, n0, n1: W.breakTargets().filter(t => t.name === 'hut').length, toast: (document.body.innerText.match(/smashed[^\n]*/) || [''])[0] };
});
if (r.ba && r.ba.name === 'hut' && r.locks.includes(0)) pass(`With nobody ahead, a missile locks on to the beach hut ${r.ba.d.toFixed(0)} m ahead (yellow target shown)`); else fail('No scenery lock-on: ' + JSON.stringify(r));
if (r.n1 < r.n0 && /smashed a beach hut/.test(r.toast)) pass('The missile flies to the hut and smashes it'); else fail('Hut not smashed by a car weapon: ' + JSON.stringify(r));
await browser.close(); site.close(); done('scenery weapons');
