// Menu loading test: a new level behind the menu is got ready in the background (39z-warmup.js), the menu never
// waits on the graphics card meanwhile, and the race then has next to nothing left to prepare.
//   node tests/menu-load.mjs [track ...]        (run node build.mjs first; default volcano)
import { launch, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const tracks = process.argv.slice(2).length ? process.argv.slice(2) : ['volcano'];
const site = await startSite(), browser = await launch(['--enable-angle-features=enableParallelCompileAndLink,parallel_compile']);
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = watchErrors(page, 'game', [/WebSocket|peerjs|ERR_CONNECTION/i]);
  await page.addInitScript(() => { // how long the page stands still waiting for the graphics driver's answers
    const P = WebGL2RenderingContext.prototype, D = window.__drv = { links: 0, waited: 0 };
    const link = P.linkProgram; P.linkProgram = function (p) { D.links++; return link.call(this, p); };
    for (const f of ['getProgramParameter', 'getProgramInfoLog', 'getActiveUniform', 'getUniformLocation']) { const o = P[f]; P[f] = function () { const t = performance.now(), r = o.apply(this, arguments); D.waited += performance.now() - t; return r; }; }
  });
  await page.goto(`${site.url}?nointro&noMusicFiles&peerhost=127.0.0.1&peerport=1`, { waitUntil: 'domcontentloaded' });
  await waitFor(page, () => window.__shunt && window.__warm && document.querySelectorAll('#slots > *').length >= 4, null, 60000, 'menu did not appear');
  const par = await page.evaluate(() => { window.__shunt.settings.gfx = 'fancy'; return !!window.__shunt.renderer.extensions.get('KHR_parallel_shader_compile'); });
  const settled = what => waitFor(page, () => { const M = window.__warm.MENUW; return !M.busy && M.runs > (window.__menuRuns || 0); }, null, 90000, what);
  const show = t => page.evaluate(t => { const s = window.__shunt; window.__menuRuns = window.__warm.MENUW.runs; s.settings.track = t; s.buildTrack(t); Object.assign(window.__drv, { links: 0, waited: 0 }); }, t);
  const race = () => page.evaluate(() => { const s = window.__shunt; Object.assign(window.__drv, { links: 0, waited: 0 }); window.__warm.last = null; s.settings.slots = ['cpu', 'cpu', 'cpu', 'cpu']; s.settings.mode = 'knockout'; s.startMatch(); });
  const racing = () => waitFor(page, () => window.__warm.last && window.__shunt.state === 'race', null, 90000, 'the race never started');
  const menu = async () => { await page.keyboard.press('Escape'); await page.keyboard.press('KeyM'); await waitFor(page, () => window.__shunt.state === 'menu', null, 10000, 'could not get back to the menu'); };

  // changing the level again before the first is ready
  await show('beach'); await page.waitForTimeout(700);
  for (const t of tracks) {
    await show(t); await settled(`${t} never got ready behind the menu`);
    const m = await page.evaluate(() => ({ ...window.__drv }));
    // (before this was done in the background: 9 s on Volcano Run, 2 s on the Magical Forest)
    if (!par) pass(`${t}: ready behind the menu (${m.links} surfaces; this browser can't prepare them in the background, so no timing)`);
    else if (m.waited < 1000) pass(`${t}: ${m.links} surfaces got ready behind the menu, page waited ${Math.round(m.waited)} ms in all`);
    else fail(`${t}: the menu stood still for ${Math.round(m.waited)} ms in all while the level got ready`);
    await page.waitForTimeout(800);
    const n = await page.evaluate(() => ({ note: (window.__warm.MENUW.el || { style: {} }).style.opacity, calls: window.__shunt.renderer.info.render.frame }));
    await page.waitForTimeout(1500);
    const later = await page.evaluate(() => window.__shunt.renderer.info.render.frame);
    if (later > n.calls && !(+n.note)) pass(`${t}: shows behind the menu and the note is gone`); else fail(`${t}: not drawn behind the menu (${n.calls} -> ${later}, note ${n.note})`);
    await race(); await racing();
    const r = await page.evaluate(() => window.__drv.links);
    if (r <= 6) pass(`${t}: the race had ${r} surfaces left to prepare`); else fail(`${t}: the race still had to prepare ${r} surfaces`);
    const k = await page.evaluate(() => window.__warm.MENUW.runs); await menu(); await page.waitForTimeout(1500);
    if (await page.evaluate(k => !window.__warm.MENUW.busy && window.__warm.MENUW.runs === k, k)) pass(`${t}: back in the menu straight away`); else fail(`${t}: the menu loaded the level again after the race`);
  }
  // START while the level is still being got ready
  await show('beach'); await page.waitForTimeout(400);
  const early = await page.evaluate(() => window.__warm.MENUW.busy);
  await race(); await racing();
  const st = await page.evaluate(() => { const W = window.__warm, s = window.__shunt; let hid = 0; s.scene.traverse(o => { if ((o.isMesh || o.isSprite) && o.layers.mask === 0) hid++; }); return { busy: W.MENUW.busy, queue: !!W.MENUW.queue, samples: !!W.WARM.samples, hid }; });
  if (early && !st.busy && !st.queue && !st.samples && !st.hid) pass('START before the level is ready goes straight into the race'); else fail('START before the level is ready: ' + JSON.stringify({ early, ...st }));
  if (errors.length) fail('Errors: ' + errors.slice(0, 4).join(' | ')); else pass('No errors');
} catch (e) { fail(e.message); }
await browser.close(); site.close(); done('Menu loading');
