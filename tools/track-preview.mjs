// Track preview: renders a track from above and from a few low angles into PNGs, for checking a
// layout without playing it.   node tools/track-preview.mjs [trackId] [outDir]   (run node build.mjs first)
import { launch, startSite } from '../tests/lib.mjs';
import fs from 'node:fs';

const id = process.argv[2] || 'test', out = process.argv[3] || 'track-preview';
fs.mkdirSync(out, { recursive: true });
const site = await startSite(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('page error:', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('console:', m.text()); });
await page.goto(site.url);
await page.waitForFunction(() => window.__shunt, null, { timeout: 30000 });
await page.evaluate(id => { const s = window.__shunt; s.settings.gfx = 'simple'; s.buildTrack(id); }, id);
async function shot(name, setup) {
  const url = await page.evaluate(setup);
  fs.writeFileSync(`${out}/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', `${out}/${name}.png`);
}
const render = (cx, cy, cz, lx, ly, lz, fov) => `(() => { const s = window.__shunt, c = s.camera;
  c.far = 4000; c.fov = ${fov}; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix();
  c.position.set(${cx}, ${cy}, ${cz}); c.up.set(0, 1, 0); if (Math.abs(${cx} - ${lx}) + Math.abs(${cz} - ${lz}) < 1) c.up.set(0, 0, -1); c.lookAt(${lx}, ${ly}, ${lz});
  s.scene.fog.near = 5000; s.scene.fog.far = 6000;
  s.renderer.render(s.scene, c); return s.renderer.domElement.toDataURL('image/png'); })()`;
const extra = JSON.parse(process.argv[4] || '[]');
const list = extra.length ? extra : [['overview', 113, 900, -239, 113, 0, -240, 45]];
for (const v of list) await shot(v[0], render(...v.slice(1)));
await browser.close(); site.close();
