// Opening film test (src/44-opening.js): it plays when the game opens, one press skips it without that press doing
// anything in the lobby, the lobby tune carries on from the same moment, a silent browser asks for a press first,
// a missing film goes straight to the lobby, and links that go straight somewhere never show it.
// The test browser can't play mp4, so a small stand-in film of the same length is served in its place.
//   node tests/opening.mjs        (run node build.mjs first)
import { readFileSync } from 'node:fs';
import { launch, startSite, startPeerServer, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const site = await startSite(), peers = await startPeerServer();
const film = readFileSync(new URL('./opening-standin.webm', import.meta.url));
const browser = await launch(), errors = [];
async function open(query, { missing = false, refuse = false, person = false } = {}) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  errors.push(watchErrors(page, 'game ' + query, [/peerjs|WebSocket|ERR_TUNNEL|net::|opening\.mp4/i, ...(missing ? [/404/] : [])]));
  await page.route('**/video/opening.mp4', r => missing ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ status: 200, contentType: 'video/mp4', body: film }));
  await page.addInitScript(({ refuse, person }) => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Test pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    navigator.getGamepads = () => [pad, null, null, null];
    window.__padSet = (i, v) => { buttons[i] = { pressed: v > 0.5, touched: v > 0, value: v }; };
    if (person) Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    if (refuse) { // a browser that keeps pages silent until somebody presses something
      const play = HTMLMediaElement.prototype.play; window.__pressed = false;
      HTMLMediaElement.prototype.play = function () { return this.muted || window.__pressed ? play.call(this) : Promise.reject(new DOMException('no gesture', 'NotAllowedError')); };
    }
  }, { refuse, person });
  await page.goto(`${site.url}?gfx=low&peerhost=127.0.0.1&peerport=${peers.port}${query}`);
  await waitFor(page, () => window.__shunt && window.__opening, null, 60000, 'game did not load');
  return page;
}
const stage = (page, s, ms = 40000) => waitFor(page, s => window.__opening.stage === s, s, ms, `the opening never got to "${s}"`);
const tap = async (page, i) => { await page.waitForTimeout(400); await page.evaluate(i => window.__padSet(i, 1), i); await page.waitForTimeout(400); await page.evaluate(i => window.__padSet(i, 0), i); };
try {
  { // opened by a person: plays by itself, and A skips it
    const page = await open('', { person: true });
    await stage(page, 'play'); pass('The film plays when the game is opened');
    await waitFor(page, () => window.__opening.time > 1.5, null, 20000, 'the film stands still');
    const before = await page.evaluate(() => JSON.stringify(window.__shunt.settings.slots));
    await tap(page, 0);
    await stage(page, 'off', 15000);
    const after = await page.evaluate(() => JSON.stringify(window.__shunt.settings.slots));
    after === before ? pass('A skips to the lobby, and that press does nothing else') : fail('The press that skipped the film also changed the cars: ' + before + ' -> ' + after);
    await page.reload(); await waitFor(page, () => window.__opening, null, 60000, 'game did not reload');
    (await page.evaluate(() => window.__opening.on)) ? fail('The film plays again on a refresh') : pass('A refresh goes straight to the lobby');
    await page.close();
  }
  { // to the end: the lobby, with the tune carried on
    const page = await open('&intro');
    await stage(page, 'play');
    await page.waitForTimeout(6000); // (the lobby's copy of the tune loads meanwhile)
    const from = await page.evaluate(() => {
      window.__from = null; const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (t, from) { if (this.loop && this.buffer && this.buffer.duration > 60) window.__from = from; return start.apply(this, arguments); };
      document.querySelector('#opening video').currentTime = 33.5;
    });
    await stage(page, 'off', 40000); pass('The film ends in the lobby by itself');
    await waitFor(page, () => (window.__sound.stems.playing || {}).name === 'lobby', null, 30000, 'the lobby tune never started');
    const at = await page.evaluate(() => window.__from);
    at > 34.5 && at < 45 ? pass(`The lobby tune carries on from the film (${at.toFixed(1)} s in)`) : fail('The lobby tune started from ' + at);
    // Settings plays it again
    await page.evaluate(() => document.getElementById('btnOpening').click());
    await stage(page, 'play'); pass('Settings > Opening film plays it again');
    await page.keyboard.press('Space'); await stage(page, 'off', 15000); pass('A key skips it');
    await page.close();
  }
  { // a silent browser
    const page = await open('&intro', { refuse: true });
    await stage(page, 'gate');
    const text = await page.evaluate(() => document.querySelector('#opening .op-line').textContent);
    /press any button/i.test(text) ? pass('A silent browser shows "Press any button"') : fail('The waiting screen says "' + text + '"');
    await page.evaluate(() => { window.__pressed = true; }); await tap(page, 0);
    await stage(page, 'play');
    (await page.evaluate(() => document.querySelector('#opening video').muted)) ? fail('The film is silent after the press') : pass('The press starts it with sound');
    await page.close();
  }
  { // no film, and links that go straight somewhere
    let page = await open('&intro', { missing: true });
    await stage(page, 'off', 20000); pass('A missing film goes straight to the lobby'); await page.close();
    for (const q of ['&track=test', '&room=ABCD', '&showroom', '&nointro']) {
      page = await open(q, { person: true });
      (await page.evaluate(() => window.__opening.on)) ? fail(q.slice(1) + ' shows the opening') : pass(q.slice(1) + ' skips the opening'); await page.close();
    }
  }
  const all = errors.flat(); all.length ? fail('Errors: ' + all.slice(0, 5).join(' | ')) : pass('No errors');
} catch (e) { fail(e.message); }
await browser.close(); site.close(); peers.close(); done('Opening film');
