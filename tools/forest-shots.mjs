// Magical Forest look-pass screenshots: chase-style frames with the real Fancy graphics, at a time of day and season.
//   node tools/forest-shots.mjs <outDir> <tag> '[[name, frac, {opts, day: 0 morning..3 night, season: 0 summer|1 autumn|2 winter}], ...]'
import { launch, startSite } from '../tests/lib.mjs';
import fs from 'node:fs';
const [out, tag, list] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('page error:', e.message));
await page.goto(site.url);
await page.waitForFunction(() => window.__shunt && window.__look, null, { timeout: 120000, polling: 250 });
await page.addStyleTag({ content: 'body > *:not(canvas){display:none!important}' });
await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'fancy'; s.settings.track = 'forest'; s.settings.mode = 'knockout'; s.settings.weapons = true; s.settings.target = 99; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch();
  const g = () => { for (const o of s.cars) o.off = Math.min(o.off || 0, -60); requestAnimationFrame(g); }; g(); });
await page.waitForFunction(() => window.__shunt.state === 'race', null, { timeout: 300000, polling: 250 });
await page.waitForTimeout(1500);
for (const [name, frac, opts] of JSON.parse(list)) {
  const o = opts || {};
  await page.evaluate(o => { const Q = window.__forestPlay; if (o.season != null) { Q.clock.from = Q.clock.to = o.season; Q.clock.f = 1; Q.clock.shown = -1; Q.applySeason(); }
    Q.day.day = o.day || 0; Q.day.lead = null; }, o);
  await page.evaluate(() => new Promise(r => setTimeout(r, 300)));
  await page.evaluate(o => { const Q = window.__forestPlay; Q.day.day = o.day || 0; Q.day.lead = null; }, o);
  // opts.hero 'lion' | 'oak' | a detail-pass spot (mill, windmill, castle, stones, jetty, treehouse, well): a close look at a set piece (opts.dist, opts.h, opts.ang)
  if (o.hero) Object.assign(o, await page.evaluate(o => { const F = window.__forest, c = o.hero === 'lion' ? F.lion : o.hero === 'oak' ? { x: F.oakXZ[0], z: F.oakXZ[1] } : window.__forestDetail.spots[o.hero], gy = F.gH(c.x, c.z), a = o.ang != null ? o.ang : (c.a || 0), d = o.dist || 40;
    return { pos: [c.x + Math.cos(a) * d, gy + (o.h || 12), c.z + Math.sin(a) * d], look: [c.x, gy + (o.lookH || 8), c.z] }; }, o));
  const url = await page.evaluate(([f, o]) => window.__look.snap(f, o), [frac, o]);
  const info = await page.evaluate(() => window.__look.info());
  fs.writeFileSync(`${out}/forest-${tag}-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${name}: ${info.calls} draws, ${Math.round(info.tris / 1000)}k tris`);
}
await browser.close(); site.close();
