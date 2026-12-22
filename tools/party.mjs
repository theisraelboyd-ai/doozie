// Pretend party: the TV plus phones and a laptop joining the way guests do, for several matches in a row.
// Two phones drive with real (emulated) thumbs, one watches and uses its powers, one rides a chopper, a laptop
// joins with the room code. Along the way one phone loses its page and comes back, one leaves for good, and a
// latecomer joins mid-race. Checks nobody gets stuck out, every match ends and starts again from a phone.
//   node build.mjs && node tools/party.mjs [--tracks beach,forest] [--modes knockout,laps]     (local PeerServer, no internet)
import { launch, startSite, startPeerServer, watchErrors, waitFor, pass, fail, done } from '../tests/lib.mjs';
import { readFileSync } from 'node:fs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const tracks = opt('tracks', 'beach,forest').split(','), modes = opt('modes', 'knockout,laps').split(',');
const site = await startSite(), peers = await startPeerServer(), browser = await launch(), errors = [];
const q = `peerhost=127.0.0.1&peerport=${peers.port}`, soak = readFileSync(new URL('./soak-page.js', import.meta.url), 'utf8') + '\nwindow.__soak.thin = true; window.__soak.every = 40;';
const nap = ms => new Promise(r => setTimeout(r, ms));
const check = (ok, good, bad) => (ok ? pass(good) : fail(bad || good));
async function open(label, url, o) { const ctx = await browser.newContext(o); const page = await ctx.newPage(); errors.push(watchErrors(page, label, [/net::|WebSocket|warm-up/])); await page.addInitScript(soak); await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 }); return page; }
const phoneOpts = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
const tv = await open('TV', `${site.url}?live&${q}`, { viewport: { width: 480, height: 270 } });
await waitFor(tv, () => window.__shunt && window.__net && /^[A-Z]{4}$/.test(window.__net.room || '') && document.querySelector('.pj-code'), null, 60000, 'TV room never opened');
const code = await tv.evaluate(() => { const S = window.__shunt.settings; S.gfx = 'simple'; S.slots = ['cpu', 'cpu', 'cpu', 'cpu']; return window.__net.room; });
const seat = n => tv.evaluate(n => { const p = [...window.__phones.values()].find(p => p.name === n && p.conn); return p ? { slot: p.slot, role: p.role, quiet: Math.round(performance.now() - p.lastIn) } : null; }, n);
async function phone(name, role) {
  const page = await open(name, `${site.url}?live&join=${code}&${q}`, phoneOpts);
  await waitFor(page, () => /choose|Connected/i.test((document.getElementById('pc-status') || {}).textContent || ''), null, 60000, name + ' never connected');
  await page.fill('#pc-name', name); await page.click(role === 'viewer' ? '#pc-justwatch' : `.pc-choice[data-role="${role}"]`);
  return page;
}
async function drive(page) { // hold GO, steer about, slide to FIRE now and then
  const cdp = await page.context().newCDPSession(page); if (await page.isVisible('#pc-how')) await page.click('.ph-opt[data-m="thumb"]');
  const mid = s => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, s);
  const go = await mid('.tp-gas'), fire = await mid('.tp-right .tp-fire'), bar = await mid('.tp-bar'); let on = true, n = 0;
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }).catch(() => { on = false; });
  await send('touchStart', [{ id: 1, ...go }]); await send('touchStart', [{ id: 1, ...go }, { id: 2, ...bar }]);
  (async () => { while (on) { n++; await send('touchMove', [{ id: 1, ...(n % 6 === 0 ? fire : go) }, { id: 2, x: bar.x + (Math.random() - 0.5) * 160, y: bar.y }]); await nap(350); } })();
  return () => { on = false; };
}
try {
  const ann = await phone('Ann', 'player'), ben = await phone('Ben', 'player'), viv = await phone('Viv', 'viewer');
  const lap = await open('laptop', `${site.url}?live&${q}`, { viewport: { width: 480, height: 270 } });
  await waitFor(lap, () => window.__net && window.__net.room && document.querySelector('.pj-code'), null, 60000, 'laptop never got online');
  await lap.evaluate(c => { localStorage.setItem('doozie-name', 'Lou'); window.__net.joinGame(c); }, code);
  await waitFor(tv, () => [...window.__phones.values()].filter(p => p.role === 'player' && p.slot >= 0).length === 3, null, 60000, 'the TV never seated two phones and a laptop');
  pass('Two phones and a laptop have cars, a third phone watches');
  let stopAnn = await drive(ann), stopBen = await drive(ben);
  let n = 0;
  for (const track of tracks) for (const mode of modes) {
    n++; await tv.evaluate(({ track, mode }) => Object.assign(window.__shunt.settings, { track, mode, target: 1, skill: 0 }), { track, mode });
    await ann.evaluate(() => document.getElementById('pc-start').click()); // a phone starts the match
    await waitFor(tv, () => window.__shunt.state === 'race', null, 150000, `${track}/${mode}: the phone's START never got a race going`).catch(async e => { // say where it stuck
      throw new Error(e.message + ' ' + JSON.stringify(await tv.evaluate(() => { const S = window.__shunt, W = window.__warm; return { errs: window.__soak.errs, music: (document.getElementById('musicLoading') || {}).textContent, s: S.state, tr: S.trackId, slots: S.settings.slots, stateT: S.stateT, warm: W && { ready: W.WARM.ready, compiled: W.WARM.compiled, left: W.WARM.left, menuBusy: W.MENUW.busy }, last: W && W.last, phones: [...window.__phones.values()].map(p => [p.name, p.slot, !!p.conn]) }; }))); });
    await waitFor(lap, () => window.__net.client && window.__net.client.live && window.__net.client.snap && window.__net.client.snap.s === 'race', null, 60000, `${track}/${mode}: the laptop never saw the race`);
    pass(`Match ${n} (${track}, ${mode}) starts from a phone, laptop sees it`);
    await viv.evaluate(() => document.querySelectorAll('.pc-power,.pc-cheer').forEach(b => b.click()));
    await nap(3000);
    if (n === 1) { // Ben's phone page is reloaded mid-race and he taps Player again: he gets his own car back
      const was = (await seat('Ben')).slot; stopBen(); await ben.reload({ waitUntil: 'domcontentloaded' });
      await waitFor(ben, () => /choose|Connected/i.test((document.getElementById('pc-status') || {}).textContent || ''), null, 60000, 'Ben never reconnected');
      await ben.fill('#pc-name', 'Ben'); await ben.click('.pc-choice[data-role="player"]');
      await waitFor(tv, s => [...window.__phones.values()].some(p => p.name === 'Ben' && p.conn && p.slot === s), was, 20000, 'Ben did not get his car back'); pass('A phone that reloads mid-race gets its own car back'); stopBen = await drive(ben);
    }
    if (n === 2) { // a latecomer mid-race waits, then drives in the next match
      const cat = await phone('Cat', 'player'); await nap(2500); check(/next one/i.test(await cat.evaluate(() => document.getElementById('pc-status').textContent)) , 'A latecomer is told they drive in the next match'); globalThis.cat = cat;
    }
    if (n === 3) { check(((await seat('Cat')) || {}).slot >= 0, 'The latecomer has a car in the next match'); stopBen(); await ben.context().close(); } // Ben goes home mid-race
    const a = await seat('Ann'); check(a && a.quiet < 1500, `Ann's thumbs reach the TV (${a && a.quiet} ms ago)`);
    // let it run; if it's dragging on, finish it
    const over = () => window.__shunt.state === 'matchEnd';
    try { await waitFor(tv, over, null, 25000, 'x'); } catch (e) {
      await tv.evaluate(() => { const S = window.__shunt; if (S.settings.mode === 'flag') S.cars.forEach(c => { c.flagT = 19.5; }); else if (S.settings.mode === 'laps') { const c = S.cars.find(c => c.active); c.prog = (c.startProg || 0) + S.N * 4; } else S.cars.filter(c => c.active && c.alive).slice(1).forEach(c => S.knock(c.i)); });
      await waitFor(tv, over, null, 60000, `${track}/${mode}: the match never ended`);
    }
    await waitFor(lap, () => window.__net.client && window.__net.client.snap && window.__net.client.snap.s === 'matchEnd', null, 20000, 'laptop never saw the result'); pass(`Match ${n} ends on the TV and the laptop`);
  }
  await tv.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM' }))); await nap(1500);
  const left = await tv.evaluate(() => ({ s: window.__shunt.state, slots: window.__shunt.settings.slots, waiting: [...window.__phones.values()].map(p => [p.name, p.slot, !!p.conn]) })); check(left.s === 'menu', 'Back at the menu: ' + JSON.stringify(left));
  const all = [...errors.flat()]; for (const [l, p] of [['TV', tv], ['Ann', ann], ['Viv', viv], ['laptop', lap]]) for (const [e, k] of Object.entries(await p.evaluate(() => window.__soak.errs))) all.push(`${l} ×${k}: ${e}`);
  check(!all.length, 'No errors on any screen', 'Errors:\n      ' + [...new Set(all)].slice(0, 12).join('\n      '));
} catch (e) { fail('stopped: ' + e.message.split('\n')[0]); }
await browser.close(); site.close(); peers.close(); done('Pretend party');
