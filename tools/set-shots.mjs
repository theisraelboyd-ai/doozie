// Set-design screenshots of Tsunami Beach in Fancy graphics, before and after the wave.
//   node build.mjs && node tools/set-shots.mjs <outDir> [w] [h] [fancy|simple|low]
// Also prints draw calls and triangles for each view, so scenery changes can be checked for cost.
import { launch, startSite } from '../tests/lib.mjs';
import fs from 'node:fs';

const out = process.argv[2] || 'set-shots', W = +(process.argv[3] || 1280), H = +(process.argv[4] || 720), GFX = process.argv[5] || 'fancy';
fs.mkdirSync(out, { recursive: true });
const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', e => console.log('page error:', e.message));
await page.goto(site.url + '?wave=600');
await page.waitForFunction(() => window.__shunt && window.__tsu && window.__beach, null, { timeout: 60000 });
await page.evaluate(gfx => { const s = window.__shunt; s.settings.gfx = gfx; s.settings.track = 'beach'; s.settings.slots = ['ai', 'ai', 'ai', 'ai']; s.settings.target = 99; s.startMatch(); }, GFX);
await page.waitForFunction(() => window.__shunt.state === 'race', null, { timeout: 60000 });
await page.waitForTimeout(4000);

// views: [name, section, along (0-1), side (+ land, - sea), out (m), height (m), back (m), look ahead (m), fov]
const views = [
  ['promenade', 'Seafront promenade', 0.3, -1, 30, 12, 25, 25, 55],
  ['hut-alley', 'Beach-hut alley', 0.5, -1, 14, 6, 30, 20, 55],
  ['bay', 'Round the bay', 0.5, -1, 120, 45, 0, 0, 50],
  ['to-sea', 'Seafront promenade', 0.6, 1, 25, 9, 0, 0, 60, 1],
  ['cliff-road', 'Cliff road', 0.3, -1, 45, 30, 40, 30, 55],
  ['lighthouse', 'Lighthouse', 0.5, 1, 30, 16, -30, 0, 55],
  ['cliff-top', 'Cliff top', 0.5, -1, 60, 35, 10, 10, 60, 1],
  ['overview', null, 0, 0, 0, 0, 0, 0, 45],
];
async function shoot(tag) {
  for (const v of views) {
    const r = await page.evaluate(v => {
      const s = window.__shunt, B = window.__beach, P = window.__tsuP;
      const [name, sec, along, side, outM, hgt, back, ahead, fov, faceOut] = v;
      if (!sec) { const c = B.cut.mid; const url = B.snap(c.x + 1, 520, c.z + 260, c.x, 0, c.z - 60, fov); return { url, info: s.renderer.info.render }; }
      const def = window.__beachDef;
      const S = def.sections.find(x => x.name === sec), N = 900, k = Math.round((S.from + (S.to - S.from) * along) * N) % N;
      const p = P(k), p2 = P((k + 2) % N), tx = p2.x - p.x, tz = p2.z - p.z, l = Math.hypot(tx, tz), t = { x: tx / l, z: tz / l }, n = { x: -t.z, z: t.x };
      const cx = p.x + n.x * side * outM - t.x * back, cz = p.z + n.z * side * outM - t.z * back, cy = p.y + hgt;
      // faceOut: look away from the road (out to sea or inland); otherwise look at the road
      const lx = faceOut ? p.x - n.x * side * 200 : p.x + t.x * ahead, lz = faceOut ? p.z - n.z * side * 200 : p.z + t.z * ahead, ly = faceOut ? p.y - 5 : p.y;
      const url = B.snap(cx, cy, cz, lx, ly, lz, fov);
      s.renderer.render(s.scene, s.camera); // a plain pass, to count what the scene costs
      return { url, info: { calls: s.renderer.info.render.calls, triangles: s.renderer.info.render.triangles } };
    }, v);
    fs.writeFileSync(`${out}/${tag}-${v[0]}.png`, Buffer.from(r.url.split(',')[1], 'base64'));
    console.log(`${tag}-${v[0]}: ${r.info.calls} draws, ${Math.round(r.info.triangles / 1000)}k tris`);
  }
  await page.screenshot({ path: `${out}/${tag}-game.png` });
}
await shoot('before');
// fast-forward the wave: straight to the wreck, then the settled flood
await page.evaluate(() => { const t = window.__tsu.tsu; t.go = true; t.mt = t.at + 1.5; });
await page.waitForTimeout(1500);
await page.evaluate(() => { const t = window.__tsu.tsu; t.mt = t.at + 25; });
await page.waitForTimeout(2500);
await page.evaluate(() => { window.__tsu.tsu.freeze = true; });
await shoot('after');
await browser.close(); site.close();
