// Look-pass screenshots: chase-style frames round a track with the real Fancy graphics, plus draw counts.
//   node tools/look-shots.mjs <track> <outDir> <tag> '[[name, frac, {opts}], ...]'   (run node build.mjs first)
// opts (src/34-look.js): back, up, ahead, lat, fov, day (Sunfall Dunes: 0 dawn .. 3 night), pos [x,y,z], look [x,y,z]
import { launch, startSite } from '../tests/lib.mjs';
import fs from 'node:fs';
const [track, out, tag, list] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('page error:', e.message));
await page.goto(site.url);
await page.waitForFunction(() => window.__shunt && window.__look, null, { timeout: 120000, polling: 250 });
await page.addStyleTag({ content: 'body > *:not(canvas){display:none!important}' });
await page.evaluate(t => { const s = window.__shunt; s.settings.gfx = 'fancy'; s.settings.track = t; s.settings.mode = 'knockout'; s.settings.weapons = true; s.settings.target = 99; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch();
  const g = () => { for (const o of s.cars) o.off = Math.min(o.off || 0, -60); requestAnimationFrame(g); }; g(); }, track);
await page.waitForFunction(() => window.__shunt.state === 'race', null, { timeout: 300000, polling: 250 });
await page.waitForFunction(() => !window.__dskyInfo || window.__dskyInfo().ready || window.__dskyInfo().failed, null, { timeout: 60000, polling: 250 }).catch(() => {});
<<<<<<< HEAD
await page.waitForFunction(() => !window.__lookSpTiles || window.__shunt.settings.track !== 'starport' || (window.__lookSpTiles().floor && window.__lookSpTiles().wall), null, { timeout: 30000, polling: 250 }).catch(() => console.log('starport tiles not loaded'));
await page.waitForTimeout(500);
=======
await page.waitForFunction(() => !window.__vskyInfo || window.__vskyInfo().on || window.__vskyInfo().failed, null, { timeout: 60000, polling: 250 }).catch(() => {}); await page.waitForTimeout(500);
>>>>>>> origin/claude/project-thread-5h2wwq
for (const [name, frac, opts] of JSON.parse(list)) {
  const url = await page.evaluate(([f, o]) => window.__look.snap(f, o), [frac, opts || {}]);
  const info = await page.evaluate(() => window.__look.info());
  fs.writeFileSync(`${out}/${track}-${tag}-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${name}: ${info.calls} draws, ${Math.round(info.tris / 1000)}k tris`);
}
await browser.close(); site.close();
