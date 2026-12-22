// START on a phone must work even while the phone is reconnecting: the TV can freeze for several seconds while it
// builds a track, the phone then drops its link and opens a new one, and a tap in between used to be lost for good.
import { launch, startSite, startPeerServer, waitFor, pass, fail, done } from './lib.mjs';
const site = await startSite(), peers = await startPeerServer(), browser = await launch();
const q = `peerhost=127.0.0.1&peerport=${peers.port}`;
const open = async (url, o) => { const p = await (await browser.newContext(o)).newPage(); await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 }); return p; };
try {
  const tv = await open(`${site.url}?live&noMusicFiles&${q}`, { viewport: { width: 320, height: 180 } });
  await waitFor(tv, () => window.__shunt && window.__net && /^[A-Z]{4}$/.test(window.__net.room || '') && document.querySelector('.pj-code'), null, 90000, 'TV room never opened');
  const code = await tv.evaluate(() => { Object.assign(window.__shunt.settings, { gfx: 'simple', mode: 'laps' }); return window.__net.room; });
  const ph = await open(`${site.url}?live&join=${code}&${q}`, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  await waitFor(ph, () => /choose|Connected/i.test(document.getElementById('pc-status').textContent), null, 60000, 'the phone never connected');
  await ph.fill('#pc-name', 'Ann'); await ph.click('.pc-choice[data-role="player"]');
  await waitFor(tv, () => [...window.__phones.values()].some(p => p.name === 'Ann' && p.slot >= 0), null, 60000, 'the phone never got a car');
  pass('A phone has a car');
  // freeze the TV, and tap START the moment the phone has given up on the old link
  const frozen = tv.evaluate(() => { const t = performance.now(); while (performance.now() - t < 11000); });
  await waitFor(ph, () => /Reconnecting/.test(document.getElementById('pc-status').textContent), null, 30000, 'the phone never tried to reconnect');
  await ph.evaluate(() => document.getElementById('pc-start').click());
  await frozen;
  await waitFor(tv, () => window.__shunt.state !== 'menu', null, 60000, 'START tapped while reconnecting was lost');
  pass('START tapped while the phone is reconnecting still starts the race');
  // the repeats must stop there: one tap is one match
  const starts = await tv.evaluate(async () => { const S = window.__shunt; let n = 0, was = S.state; const t = performance.now(); while (performance.now() - t < 12000) { await new Promise(r => setTimeout(r, 50)); if (S.state === 'countdown' && was !== 'countdown') n++; was = S.state; } return n; });
  if (starts) fail(`one tap started the match ${starts + 1} times`); else pass('One tap starts one match');
} catch (e) { fail('stopped: ' + e.message.split('\n')[0]); }
await browser.close(); site.close(); peers.close(); done('Phone START');
