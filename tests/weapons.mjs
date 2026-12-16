// Weapons lane checks (Quentin, 12-16: weapons overhaul):
//  - explosions show a flash, a shockwave ring and a scorch mark, and thump the camera
//  - on hills, explosions, missiles, oil and mines sit on the road, not at sea level
//   node tests/weapons.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
const frames = n => page.evaluate(n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__shunt && window.__weapons, null, 30000, 'game never loaded');
  await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = 'test'; s.settings.mode = 'knockout'; s.settings.weapons = true; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 20000, 'race never started');
  pass('A four-computer race starts on Test Hill');

  // 1) a blast on the highest bit of road: flash + ring + scorch, all at road height, and a camera thump
  const b = await page.evaluate(() => {
    const W = window.__weapons, s = window.__shunt;
    const c = s.cars.find(q => q.active && q.alive);
    const x = c.pos.x, z = c.pos.z, gy = W.groundAt(x, z, c.idx);
    W.blast(x, z, 9, 0);
    return { gy, fx: W.fx, shake: W.camShake };
  });
  const kinds = new Set(b.fx.map(f => f.kind));
  if (kinds.has('flash') && kinds.has('ring') && kinds.has('scorch')) pass('A blast shows a flash, a shockwave ring and a scorch mark');
  else fail('Blast effects missing: ' + [...kinds].join(','));
  const sc = b.fx.find(f => f.kind === 'scorch');
  if (sc && Math.abs(sc.y - b.gy) < 0.5) pass(`The scorch mark sits on the road (road ${b.gy.toFixed(1)} m, scorch ${sc.y.toFixed(1)} m)`);
  else fail(`Scorch not on the road: road ${b.gy}, scorch ${sc && sc.y}`);
  if (b.shake > 0.1) pass(`The blast thumps the camera (${b.shake.toFixed(2)} m)`); else fail('No camera thump from a blast: ' + b.shake);

  // 2) find a car up a hill, then drop a mine and fire a missile from it
  await waitFor(page, () => window.__shunt.cars.some(c => c.active && c.alive && !c.falling && (c.gy || 0) > 3), null, 60000, 'no car ever reached a hill');
  const h = await page.evaluate(() => {
    const W = window.__weapons, s = window.__shunt;
    const c = s.cars.filter(q => q.active && q.alive && !q.falling).sort((a, b) => (b.gy || 0) - (a.gy || 0))[0];
    c.item = null; W.giveItem(c, 'mine'); W.useItem(c);
    const m = W.hazardList[W.hazardList.length - 1];
    c.item = null; W.giveItem(c, 'missile'); W.useItem(c);
    return { carY: c.gy, mine: m, mineGround: W.groundAt(m.x, m.z) };
  });
  if (Math.abs(h.mine.y - h.mineGround) < 0.5) pass(`A mine dropped up a hill sits on the road (${h.mineGround.toFixed(1)} m up)`);
  else fail(`Mine not on the road up a hill: road ${h.mineGround}, mine ${h.mine.y}`);
  await frames(8);
  const m = await page.evaluate(() => { const W = window.__weapons; const q = W.shotList.find(s => s.kind === 'missile'); return q && { ...q, g: W.groundAt(q.x, q.z) }; });
  if (m && m.y - m.g > 0.3 && m.y - m.g < 3) pass(`A missile flies just above the road on a hill (${(m.y - m.g).toFixed(1)} m above it)`);
  else fail('Missile not riding the road: ' + JSON.stringify(m));
  if (errors.length) fail('Page errors: ' + errors.join(' | ')); else pass('No page errors');
} catch (e) { fail(e.message); }
await browser.close(); site.close && site.close();
done('weapons');
