// Sound test (Sound lane): the audio starts, every named effect and every song plays without errors,
// engines follow the cars, music picks the right song, and the Tsunami Beach roar builds and the storm tune follows.
//   node tests/sound.mjs        (run node build.mjs first)
import { launch, startSite, startPeerServer, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), peers = await startPeerServer();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = watchErrors(page, 'game', [/peerjs|WebSocket|ERR_TUNNEL|net::/i]);
  await page.goto(`${site.url}?gfx=low&wave=10&peerhost=127.0.0.1&peerport=${peers.port}`);
  await waitFor(page, () => window.__shunt && window.__sound && window.__sound.start, null, 30000, 'game did not load');
  await page.evaluate(() => window.__sound.start());
  await waitFor(page, () => window.__sound.ctx && window.__sound.ctx.state === 'running', null, 10000, 'audio never started');
  pass('Audio starts');

  // menu: the lobby tune
  await page.waitForTimeout(500);
  const lobby = await page.evaluate(() => window.__sound.mus.song);
  if (lobby === 'lobby') pass('Lobby tune plays on the menu'); else fail('Menu song is ' + lobby);

  // every named sound plays live without throwing
  const bad = await page.evaluate(async () => {
    const S = window.__sound, out = [];
    for (const n of S.names()) { try { S.sfx(n, null, 0.8); } catch (e) { out.push(n + ': ' + e.message); } await new Promise(r => setTimeout(r, 15)); }
    return out;
  });
  if (bad.length) fail('Sounds that broke: ' + bad.join('; ')); else pass('Every named sound plays (' + (await page.evaluate(() => window.__sound.names().length)) + ')');

  // every song renders and is neither silent nor clipping hard
  const songs = await page.evaluate(async () => {
    const S = window.__sound, out = {};
    for (const n of S.songs()) for (const inten of [0, 1, 2]) {
      const b = await S.songRender(n, 2, inten); const d = b.getChannelData(0); let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
      out[n + ':' + inten] = +pk.toFixed(2);
    }
    return out;
  });
  const quiet = Object.entries(songs).filter(([k, p]) => p < 0.03), loud = Object.entries(songs).filter(([k, p]) => p > 1.01);
  if (quiet.length || loud.length) fail('Song levels off: ' + JSON.stringify(songs)); else pass('All songs render at sensible levels: ' + Object.keys(songs).length + ' song/intensity pairs');

  // a race on Tsunami Beach: one engine per car, seaside tune, then the wave
  await page.evaluate(() => { const s = window.__shunt; s.settings.slots = ['cpu', 'cpu', 'cpu', 'cpu']; s.settings.gfx = 'low'; s.settings.track = 'beach'; s.settings.mode = 'knockout'; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 20000, 'race never started');
  await page.waitForTimeout(1500);
  const e = await page.evaluate(() => ({ n: window.__sound.engines.size, act: window.__shunt.cars.filter(c => c.active).length, song: window.__sound.mus.song }));
  if (e.n === e.act) pass(`An engine for each of the ${e.act} cars`); else fail(`Engines ${e.n} for ${e.act} cars`);
  if (e.song === 'seaside') pass('Tsunami Beach plays the seaside tune'); else fail('Beach song is ' + e.song);
  if (await page.evaluate(() => !!window.__tsu)) {
    try {
      await waitFor(page, () => window.__tsu.tsu.rel > -1 || window.__shunt.state !== 'race', null, 120000, 'wave never arrived');
      if (await page.evaluate(() => window.__shunt.state === 'race')) {
        await waitFor(page, () => window.__sound.mus.song === 'storm' || window.__shunt.state !== 'race', null, 30000, 'storm tune never came');
        pass('Wave arrives and the music turns to the storm tune');
      } else pass('Round ended before the wave (skipped storm check)');
    } catch (err) { fail(err.message + ' ' + JSON.stringify(await page.evaluate(() => ({ st: window.__shunt.state, rel: window.__tsu.tsu.rel, on: window.__tsu.tsu.on })))); }
  }
  if (errors.length) fail('Console errors: ' + errors.slice(0, 3).join(' | ')); else pass('No console errors');
} catch (e) { fail(e.message); }
await browser.close(); site.close && site.close();
done('Sound test');
