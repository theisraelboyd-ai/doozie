// Films the shots of the opening sequence in the real game, one frame at a time, on a clock it controls, so the
// result is smooth however slow this computer draws. Run `node build.mjs` first.
//   node tools/opening/film.mjs <outDir> [shot,shot...] [--still] [--fps 60] [--size 1920x1080] [--serve track,track]
// --still draws three frames of each shot (start, middle, end). Shots are listed in shots.mjs.
// --serve keeps the named tracks open and films whenever <outDir>/<track>.req appears (JSON: {ids, still, fps, size}),
//   reading shots.mjs afresh each time: much quicker while a shot is being worked out, as a track takes 1-2 min to open.
import { launch, startSite } from '../../tests/lib.mjs';
import fs from 'node:fs';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const out = args[0], only = args[1] && !args[1].startsWith('--') ? args[1].split(',') : null;
fs.mkdirSync(out, { recursive: true });
const shotsUrl = new URL('./shots.mjs', import.meta.url), loadShots = async () => (await import(shotsUrl.href + '?' + Date.now())).SHOTS;
const hook = () => fs.readFileSync(new URL('./film-hook.js', import.meta.url), 'utf8');
const site = await startSite(), browser = await launch();

async function openTrack(track, [W, H]) {
  const page = await browser.newPage({ viewport: { width: W, height: H } }), t0 = Date.now();
  page.on('pageerror', e => console.log('page error:', e.message));
  await page.addInitScript(() => { // the clock: real until V.on, then it only moves when stepped
    const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window);
    const V = window.__V = { on: false, t: 0, q: [], tm: [], id: 1e6 };
    performance.now = () => (V.on ? V.t : now());
    window.requestAnimationFrame = f => { if (!V.on) return raf(t => (V.on ? V.q.push(f) : f(t))); V.q.push(f); return 0; };
    window.setTimeout = (f, ms, ...a) => { if (!V.on || typeof f !== 'function') return st(f, ms, ...a); V.tm.push({ id: ++V.id, at: V.t + (ms || 0), f, a }); return V.id; };
    window.clearTimeout = id => { V.tm = V.tm.filter(x => x.id !== id); ct(id); };
    V.start = () => { V.t = now(); V.on = true; };
    V.step = ms => { V.t += ms; const due = V.tm.filter(x => x.at <= V.t); V.tm = V.tm.filter(x => x.at > V.t); for (const x of due) x.f(...x.a); const q = V.q; V.q = []; for (const f of q) f(V.t); };
  });
  await page.route(u => u.pathname === '/' || u.pathname.endsWith('/index.html'), async r => {
    const body = fs.readFileSync('docs/index.html', 'utf8'), at = body.lastIndexOf('})();');
    await r.fulfill({ contentType: 'text/html', body: body.slice(0, at) + hook() + body.slice(at) });
  });
  await page.goto(site.url + '?nointro&noMusicFiles&noauto', { timeout: 180000 });
  await page.waitForFunction(() => window.__film && window.__shunt, null, { timeout: 180000, polling: 250 });
  await page.addStyleTag({ content: 'body > *:not(canvas){display:none!important}' });
  await page.evaluate(t => {
    const S = window.__shunt, c = S.renderer, r = c.render;
    Object.assign(S.settings, { gfx: 'fancy', track: t, mode: 'knockout', weapons: true, target: 99, gunner: false, slots: ['cpu', 'cpu', 'cpu', 'cpu'], creatures: 'off', cam: 'chase' });
    S.tuning.warm.on = 0; c.render = () => {}; window.__unmute = () => { c.render = r; }; // nothing drawn until the track's pictures are in
    window.__film.build(t); S.startMatch();
  }, track);
  await page.waitForFunction(() => window.__shunt.state === 'race', null, { timeout: 600000, polling: 250 });
  const ready = { dunes: () => window.__dskyInfo().ready || window.__dskyInfo().failed, volcano: () => window.__vskyInfo().ready || window.__vskyInfo().failed,
    starport: () => window.__lookSpTiles().floor && window.__lookSpTiles().wall && window.__skyp.state().ready }[track];
  if (ready) await page.waitForFunction(ready, null, { timeout: 60000, polling: 250 }).catch(() => console.log(track, 'still loading something'));
  await page.waitForTimeout(6000);
  await page.evaluate(() => { window.__unmute(); window.__V.start(); }); await page.waitForTimeout(500);
  console.log(`${track} open in ${Math.round((Date.now() - t0) / 1000)} s`);
  return page;
}
async function film(page, s, { still, fps, size: [W, H], dir = out }) {
  await page.setViewportSize({ width: W, height: H });
  const n = Math.round(s.len * fps) + (still ? 0 : 2), pre = Math.round((s.pre || 0) * fps), t1 = Date.now(), ms = 1000 / fps;
  await page.evaluate(([src, k, ms, pre]) => {
    let r = 12345; Math.random = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; }; // the same take every time
    window.__film.take(src, pre);
    const R = window.__shunt.renderer, draw = R.render; R.render = () => {}; for (let i = 0; i < k; i++) { window.__V.step(ms); window.__film.note(); } R.render = draw;
  }, [s.src, pre, ms, s.pre || 0]);
  if (!still) { fs.rmSync(`${dir}/${s.id}`, { recursive: true, force: true }); fs.mkdirSync(`${dir}/${s.id}`, { recursive: true }); }
  const want = still ? [0, n >> 1, n - 1] : null;
  for (let i = 0; i < n; i++) {
    const url = await page.evaluate(([ms, keep]) => { const R = window.__shunt.renderer, r = R.render; if (!keep) R.render = () => {}; window.__V.step(ms); R.render = r; window.__film.note(); return keep ? R.domElement.toDataURL('image/jpeg', 0.95) : null; }, [ms, !want || want.includes(i)]);
    if (url) fs.writeFileSync(still ? `${dir}/${s.id}-${'abc'[want.indexOf(i)]}.jpg` : `${dir}/${s.id}/${String(i).padStart(4, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  }
  if (still) console.log(s.id, 'cars 1-4 in the air (shot time: height):', await page.evaluate(p => window.__film.air(p), s.pre || 0));
  console.log(`${s.id}: ${still ? 3 : n} frames in ${Math.round((Date.now() - t1) / 1000)} s`);
}
const size = opt('size', '1920x1080').split('x').map(Number), base = { still: args.includes('--still'), fps: +opt('fps', 60), size };
if (opt('serve')) {
  const pages = {}; for (const t of opt('serve').split(',')) pages[t] = await openTrack(t, [640, 360]);
  for (;;) {
    for (const t in pages) { const f = `${out}/${t}.req`; if (!fs.existsSync(f)) continue;
      try { const q = JSON.parse(fs.readFileSync(f, 'utf8')); fs.unlinkSync(f); const L = await loadShots(); for (const id of q.ids) await film(pages[t], L.find(s => s.id === id), { ...base, ...q }); } catch (e) { console.log(t, String(e.message).split('\n').slice(0, 3).join(' ')); }
      fs.writeFileSync(`${out}/${t}.done`, ''); }
    await new Promise(r => setTimeout(r, 200));
  }
}
const list = (await loadShots()).filter(s => !only || only.includes(s.id));
for (const t of new Set(list.map(s => s.track))) { const page = await openTrack(t, [640, 360]); for (const s of list.filter(s => s.track === t)) await film(page, s, base); await page.close(); }
await browser.close(); site.close();
