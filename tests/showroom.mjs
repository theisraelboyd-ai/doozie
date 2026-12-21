// Showroom (?showroom): opens straight into the car and weapon tour, every car type shows, every weapon fires
//   node tests/showroom.mjs
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = watchErrors(page, 'TV', [/peerjs|WebSocket|relay\.metered/]);
try {
  await page.goto(site.url);
  await waitFor(page, () => window.__showroom && window.__shunt, null, 30000, 'game never loaded');
  await page.evaluate(() => { window.__shunt.settings.gfx = 'low'; window.__showroom.open('thistle'); });
  await waitFor(page, () => window.__showroom.ready, null, 40000, 'showroom never opened');
  pass('The showroom opens on Thistlebridge with its panel');
  await page.evaluate(() => { window.__showroom.S.auto = false; });
  const types = [];
  for (let i = 0; i < 5; i++) types.push(await page.evaluate(i => { const R = window.__showroom; R.S.i = i; R.stage(); return window.__shunt.cars[0].type; }, i));
  if (new Set(types).size === 5) pass(`All five cars show in turn (${types.join(', ')})`); else fail('Cars missing: ' + types.join(','));
  await page.evaluate(() => window.__showroom.page());
  const ids = await page.evaluate(() => window.__showroom.WEAPONS.map(w => w.id)), bad = [];
  for (let i = 0; i < ids.length; i++) {
    await page.evaluate(i => { const R = window.__showroom; R.S.i = i; R.stage(); }, i);
    const first = await page.evaluate(() => window.__showroom.WEAPONS[window.__showroom.S.i].fire[0]);
    await waitFor(page, t => window.__showroom.S.t > t + 0.3, first, 30000, ids[i] + ' never got to its shot');
    const used = await page.evaluate(() => { const c = window.__shunt.cars[0]; return window.__showroom.S.shot > 0 && (!c.item || c.ammo < 3); });
    if (!used) bad.push(ids[i]);
  }
  if (!bad.length) pass(`Every weapon fires in the tour (${ids.length})`); else fail('Never fired: ' + bad.join(', '));
  const st = await page.evaluate(() => window.__shunt.state);
  if (st === 'race') pass('Nobody is knocked out and the round never ends'); else fail('State left the race: ' + st);
} catch (e) { fail(e.message); }
if (errors.length) fail(errors.slice(0, 5).join(' | ')); else pass('No errors');
await browser.close(); site.close(); done('Showroom');
