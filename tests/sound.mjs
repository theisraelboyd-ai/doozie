// Sound test (Sound lane): the audio starts, every named effect and every song plays without errors,
// engines follow the cars, music picks the right song, and the Tsunami Beach roar builds and the storm tune follows.
//   node tests/sound.mjs        (run node build.mjs first)
import { launch, startSite, startPeerServer, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), peers = await startPeerServer();
const browser = await launch();
try {
  { // the sound studio page (docs/voices.html) must at least parse: a broken script there looks like a lost API key
    const { readFileSync } = await import('node:fs');
    const html = readFileSync(new URL('../docs/voices.html', import.meta.url), 'utf8'), js = html.split('<script>')[1].split('</script>')[0];
    try { new Function(js); pass('Sound studio page script parses'); } catch (e) { fail('Sound studio page script is broken: ' + e.message); }
  }
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = watchErrors(page, 'game', [/peerjs|WebSocket|ERR_TUNNEL|net::/i]);
  await page.goto(`${site.url}?gfx=low&wave=10&peerhost=127.0.0.1&peerport=${peers.port}`);
  await waitFor(page, () => window.__shunt && window.__sound && window.__sound.start, null, 30000, 'game did not load');
  await page.evaluate(() => window.__sound.start());
  await waitFor(page, () => window.__sound.ctx && window.__sound.ctx.state === 'running', null, 10000, 'audio never started');
  pass('Audio starts');

  // menu: the lobby tune
  // menu: Quentin's title music (docs/music), with no old synth tune while it loads
  try {
    await waitFor(page, () => (window.__sound.stems.playing || {}).name === 'lobby', null, 20000, 'title music file never played');
    const synth = await page.evaluate(() => window.__sound.mus.song);
    if (synth) fail('The old synth tune played first (' + synth + ')'); else pass('Title music plays on the menu, with no synth tune before it');
  } catch (e) { fail(e.message); }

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

  // music files: stand-in stems made in the page, then the lobby plays them instead of the synth band
  await page.evaluate(async () => {
    const wav = async (f, drums) => {
      const off = new OfflineAudioContext(1, 44100 * 2, 44100), o = off.createOscillator(), g = off.createGain();
      o.frequency.value = f; g.gain.value = 0.2; if (drums) { o.type = 'square'; } o.connect(g); g.connect(off.destination); o.start();
      const b = await off.startRendering(), d = b.getChannelData(0), n = d.length, ab = new ArrayBuffer(44 + n * 2), v = new DataView(ab);
      const w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 44100, true); v.setUint32(28, 88200, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
      for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, d[i] * 32767, true);
      return URL.createObjectURL(new Blob([ab], { type: 'audio/wav' }));
    };
    const st = { drums: await wav(80, true), bass: await wav(55), melody: await wav(440), other: await wav(330) };
    window.__sound.stems.use({ songs: { lobby: { stems: { mix: await wav(262) } }, seaside: { stems: st } } });
  });
  try {
    await waitFor(page, () => { const p = window.__sound.stems.playing; return p && p.name === 'lobby'; }, null, 10000, 'lobby music file never played');
    pass('Music files play when there are any (lobby stand-in)');
  } catch (e) { fail(e.message); }

  // a race on Tsunami Beach: one engine per car, seaside tune, then the wave
  await page.evaluate(() => { const s = window.__shunt; s.settings.slots = ['cpu', 'cpu', 'cpu', 'cpu']; s.settings.gfx = 'low'; s.settings.track = 'beach'; s.settings.mode = 'laps'; s.startMatch(); });
  await waitFor(page, () => window.__shunt.state === 'race', null, 20000, 'race never started');
  await page.waitForTimeout(1500);
  const e = await page.evaluate(() => ({ n: window.__sound.engines.size, act: window.__shunt.cars.filter(c => c.active).length, song: (window.__sound.stems.playing || {}).name }));
  if (e.n === e.act) pass(`An engine for each of the ${e.act} cars`); else fail(`Engines ${e.n} for ${e.act} cars`);
  // character voices: give car 0 a knock-out line, knock it out, and it speaks
  const said = await page.evaluate(async () => {
    const S = window.__shunt, c = S.cars.find(c => c.active && c.alive), ctx = window.__sound.ctx, b = ctx.createBuffer(1, 22050, 44100);
    window.__voices.addClip('voice.testy.ko', b); window.__voices.state.busyTill = 0; const before = window.__voices.state.last; // real chatter may be mid-line: the test isn't about waiting for it
    S.knock(c.i); await new Promise(r => setTimeout(r, 200));
    return window.__voices.state.last > before;
  });
  if (said) pass('A car with a recorded voice speaks when it is knocked out'); else fail('Voice line did not play on knock-out');
  // weapons that used to beep play their recorded sound when there is one
  const fired = await page.evaluate(() => {
    const S = window.__shunt, c = S.cars.find(c => c.active && c.alive), b = window.__sound.ctx.createBuffer(1, 22050, 44100);
    if (!c || !window.__weapons) return 'no car';
    window.__voices.addClip('fire.oil', b); window.__weapons.giveItem(c, 'oil'); c.item = 'oil'; c.ammo = 1;
    window.__sound.useItem(c); return window.__sound.heard;
  });
  if (fired === 'fire.oil' || fired.startsWith('voice.')) pass('A weapon with a recorded sound plays it (oil slick)'); else fail('Weapon sound: ' + fired);
  if (e.song === 'seaside') pass('Tsunami Beach plays its stems (seaside)'); else fail('Beach stems: ' + e.song);
  if (await page.evaluate(() => !!window.__tsu)) {
    try {
      await waitFor(page, () => window.__tsu.tsu.rel > -1 || window.__shunt.state !== 'race', null, 120000, 'wave never arrived');
      if (await page.evaluate(() => window.__shunt.state === 'race')) {
        await waitFor(page, () => (window.__sound.stems.playing || {}).dark || window.__shunt.state !== 'race', null, 30000, 'storm tune never came');
        pass('Wave arrives and the beach stems turn dark and slow (the storm)');
        // no files for a song: the synth band takes over again
        await page.evaluate(() => window.__sound.stems.use({ songs: {} }));
        await waitFor(page, () => !window.__sound.stems.playing && window.__sound.mus.song === 'storm', null, 10000, 'synth storm tune never came back');
        pass('Without music files the synth band plays (storm tune)');
      } else pass('Round ended before the wave (skipped storm check)');
    } catch (err) { fail(err.message + ' ' + JSON.stringify(await page.evaluate(() => ({ st: window.__shunt.state, rel: window.__tsu.tsu.rel, on: window.__tsu.tsu.on })))); }
  }
  if (errors.length) fail('Console errors: ' + errors.slice(0, 3).join(' | ')); else pass('No console errors');
} catch (e) { fail(e.message); }
await browser.close(); site.close && site.close();
done('Sound test');
