// Sunfall Dunes detail audit: Fancy frames all round the lap (or at named spots), for checking small details.
//   node tools/dunes-audit.mjs <outDir> all [step=50]            chase + raised view every <step> metres, named by section
//   node tools/dunes-audit.mjs <outDir> '[[name, section, metres, {opts}], ...]'   (opts as tools/look-shots.mjs)
// Run from the repo root after node build.mjs.
import { launch, startSite } from '../tests/lib.mjs';
import fs from 'node:fs';
const [out, what, stepArg] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('page error:', e.message));
await page.goto(site.url);
await page.waitForFunction(() => window.__shunt && window.__look, null, { timeout: 120000, polling: 250 });
await page.addStyleTag({ content: 'body > *:not(canvas){display:none!important}' });
await page.evaluate(() => { const s = window.__shunt; s.settings.gfx = 'fancy'; s.settings.track = 'dunes'; s.settings.mode = 'knockout'; s.settings.weapons = true; s.settings.target = 99; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.startMatch();
  const g = () => { for (const o of s.cars) o.off = Math.min(o.off || 0, -60); requestAnimationFrame(g); }; g(); });
await page.waitForFunction(() => window.__shunt.state === 'race', null, { timeout: 300000, polling: 250 });
await page.waitForFunction(() => !window.__dskyInfo || window.__dskyInfo().ready || window.__dskyInfo().failed, null, { timeout: 60000, polling: 250 }).catch(() => {}); await page.waitForTimeout(500);
const secs = await page.evaluate(() => ({ L: window.__dunesMore.L, S: window.__dunesMore.S }));
let list;
if (what === 'all') {
  const step = +(stepArg || 50); list = [];
  const order = Object.entries(secs.S).sort((a, b) => a[1][0] - b[1][0]);
  order.forEach(([name, [a, b]], i) => { const tag = `${String(i).padStart(2, '0')}_${name.trim().replace(/ /g, '_')}`; for (let m = 0; m < b - a; m += step) { list.push([`${tag}-${m}-chase`, name, m, {}]); list.push([`${tag}-${m}-high`, name, m, { up: 26, back: 40, ahead: 40 }]); } });
} else list = JSON.parse(what);
for (const [name, sec, m, opts] of list) {
  const s = secs.S[sec]; const frac = ((s ? s[0] : 0) + m) / secs.L;
  const url = await page.evaluate(([f, o]) => window.__look.snap(f, o), [frac, { jpg: true, ...(opts || {}) }]);
  fs.writeFileSync(`${out}/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
}
console.log(JSON.stringify(secs));
await browser.close(); site.close();
