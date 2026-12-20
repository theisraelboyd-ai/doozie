// Play-through: the computer plays every track at every difficulty and writes a plain-English report.
// For each track and each skill (Easy, Normal, Hard) it runs a 3-lap Lap Race with four computer cars,
// then a Knockout round, watching everything that happens: laps, speeds, cars stuck or falling off,
// weapons picked up and fired, knock-outs, the track's own events (wave, eruption, day clock, seasons,
// the town's story), console errors. It takes screenshots along the way.
//   node build.mjs && node tools/playtest.mjs [outDir] [--tracks beach,dunes] [--skills 0,1,2] [--jobs 2]
//   npm run playtest  does the lot into playtest-out/.
// Writes <outDir>/report.md, <outDir>/results.json and <outDir>/<track>-<skill>-*.jpg. Takes a while
// (software graphics): about 3-6 minutes a run. Not part of npm test.
import { launch, startSite, watchErrors } from '../tests/lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const outDir = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'playtest-out';
mkdirSync(outDir, { recursive: true });
const SKILLS = ['Easy', 'Normal', 'Hard'];
const skills = opt('skills', '0,1,2').split(',').map(Number);
const jobs = +opt('jobs', 2);
const lapCap = +opt('lapcap', 420); // seconds of race time before a lap race is called off
const koCap = +opt('kocap', 150);

const site = await startSite();
const browser = await launch();

// the in-page watcher: runs every frame, keeps a tally of everything for the report
function installWatch() {
  const s = window.__shunt, W = window.__weapons, M = window.__modes;
  const R = window.__pt = { toasts: [], cars: {}, track: [], items: {}, used: {}, kos: [], falls: 0, stuck: [], maxLap: 0, firstLapT: {}, finishT: null, frames: 0, slowFrames: 0, lastT: performance.now() };
  for (const c of s.cars) if (c.active) R.cars[c.i] = { top: 0, dist: 0, air: 0, items: 0, fired: 0, kos: 0, falls: 0, stuckT: 0, stuckN: 0, lap: 1, px: c.pos.x, pz: c.pos.z, wasAlive: true, wasFalling: false, item: null, ammo: 0, speeds: [] };
  const el = document.getElementById('toast');
  let lastToast = '';
  new MutationObserver(() => { const t = el.textContent.trim(); if (t && t !== lastToast) { lastToast = t; R.toasts.push([+s.raceT.toFixed(1), t]); } }).observe(el, { childList: true, subtree: true, characterData: true });
  const trackState = () => {
    const id = s.settings.track;
    try {
      if (id === 'beach') { const t = window.__tsu.tsu; return { waveOn: t.on, rel: Math.round(t.rel), wrecked: t.wrecked, hit: t.hit.size, smashed: window.__smash ? Object.values(window.__smash.smash || {}).filter(v => v && (v.down || v.broken || v.t > 0)).length : null }; }
      if (id === 'volcano') { const v = window.__volcano; return { phase: v.phase, lap: v.lap, level: v.level, heat: +(v.heat || 0).toFixed(2), blows: v.blows, rockHits: v.rockHits }; }
      if (id === 'dunes') { const q = window.__dunesPlay; const c = q.clock || {}; return { day: +(c.day || 0).toFixed(1), storm: +(c.storm || 0).toFixed(1) }; }
      if (id === 'forest') { const q = window.__forestPlay; return { season: q.season(), tod: q.tod(), magic: !!(q.magic && (q.magic.on || q.magic.t > 0)) }; }
      if (id === 'starport') { const p = window.__sp.sp; return { lost: p.lost.length, kos: p.kos.length, flown: p.flown }; }
      if (id === 'thistle') { const S = window.__thistle.TH.story || {}; return { step: S.step, crowd: +(S.crowd || 0).toFixed(1), army: S.army, dragon: S.dragon, bell: !!window.__thistle.TH.rung }; }
    } catch (e) { return { err: String(e.message || e).slice(0, 80) }; }
    return {};
  };
  let lastTrackT = -9, lastRaceT = 0;
  const tick = () => {
    const now = performance.now(); R.frames++; if (now - R.lastT > 200) R.slowFrames++; R.lastT = now;
    if (s.state === 'race') {
      const dt = Math.max(0, Math.min(0.1, s.raceT - lastRaceT)); lastRaceT = s.raceT;
      for (const c of s.cars) {
        const r = R.cars[c.i]; if (!r) continue;
        const v = c.vel.length();
        if (c.alive && !c.falling) {
          r.top = Math.max(r.top, v); r.dist += Math.hypot(c.pos.x - r.px, c.pos.z - r.pz) < 30 ? Math.hypot(c.pos.x - r.px, c.pos.z - r.pz) : 0;
          if (c.air && c.y > 0.5) r.air += dt;
          if (v < 1.5 && (c.respawnT || 0) <= 0 && s.raceT > 4) { r.stuckT += dt; if (r.stuckT > 5 && r.stuckT - dt <= 5) { r.stuckN++; R.stuck.push({ car: c.i, t: +s.raceT.toFixed(1), at: Math.round(c.idx * s.spacing), x: Math.round(c.pos.x), z: Math.round(c.pos.z) }); } }
          else r.stuckT = 0;
          if ((R.frames & 15) === 0) r.speeds.push(v);
        }
        r.px = c.pos.x; r.pz = c.pos.z;
        if (c.falling && !r.wasFalling) { r.falls++; R.falls++; }
        r.wasFalling = !!c.falling;
        if (!c.alive && r.wasAlive) { r.kos++; R.kos.push({ car: c.i, t: +s.raceT.toFixed(1), falling: !!c.falling, at: Math.round(c.idx * s.spacing) }); }
        r.wasAlive = !!c.alive;
        if (c.item && c.item !== r.item) { r.items++; R.items[c.item] = (R.items[c.item] || 0) + 1; }
        if (r.item && (c.item !== r.item || c.ammo < r.ammo)) { r.fired++; R.used[r.item] = (R.used[r.item] || 0) + 1; }
        r.item = c.item; r.ammo = c.ammo || 0;
        if (M && M.lapOf && s.settings.mode === 'laps') { const l = M.lapOf(c); if (l > r.lap) { r.lap = l; if (!R.firstLapT[l]) R.firstLapT[l] = +s.raceT.toFixed(1); } R.maxLap = Math.max(R.maxLap, l); }
      }
      if (s.raceT - lastTrackT >= 3) { lastTrackT = s.raceT; R.track.push([+s.raceT.toFixed(0), trackState()]); }
    } else lastRaceT = 0;
    requestAnimationFrame(tick);
  };
  tick();
  R.done = () => { const out = JSON.parse(JSON.stringify(R)); for (const r of Object.values(out.cars)) { const sp = r.speeds.sort((a, b) => a - b); r.median = sp.length ? +sp[sp.length >> 1].toFixed(1) : 0; delete r.speeds; r.top = +r.top.toFixed(1); r.dist = Math.round(r.dist); r.air = +r.air.toFixed(1); } return out; };
}

async function oneRun(track, skill, mode) {
  const label = `${track}-${SKILLS[skill].toLowerCase()}-${mode}`;
  const page = await browser.newPage({ viewport: { width: +opt('w', 640), height: +opt('h', 360) } });
  const errors = watchErrors(page, label, [/peerjs|WebSocket|relay\.metered|ERR_INTERNET|net::/]);
  const res = { track, skill: SKILLS[skill], mode, shots: [], errors };
  const t0 = Date.now();
  try {
    await page.goto(site.url + '?live');
    await page.waitForFunction(() => window.__shunt && window.__weapons && document.getElementById('menu'), null, { timeout: 60000 });
    res.trackName = await page.evaluate(({ track, skill, mode }) => {
      const s = window.__shunt; s.settings.gfx = 'low'; s.settings.track = track; s.settings.mode = mode; s.settings.weapons = true;
      s.settings.skill = skill; s.settings.target = mode === 'laps' ? 1 : 5; s.settings.cam = 'chase'; s.settings.sound = 'off';
      s.settings.slots = ['cpu', 'cpu', 'cpu', 'cpu']; s.startMatch();
      return (window.TRACKS || []).length ? track : track;
    }, { track, skill, mode });
    await page.waitForFunction(() => window.__shunt.state === 'race', null, { timeout: 60000 });
    await page.evaluate(installWatch);
    const cap = mode === 'laps' ? lapCap : koCap;
    const shotAt = mode === 'laps' ? [6, 45, 110, 200, 300] : [5, 25];
    let shot = 0, lastRT = 0, frozen = 0, stalled = false;
    for (;;) {
      await page.waitForTimeout(1000);
      const st = await page.evaluate(() => ({ s: window.__shunt.state, t: window.__shunt.raceT, lap: window.__pt.maxLap }));
      if (st.s === 'race' && st.t < lastRT + 0.01) { if (++frozen > 60) { stalled = true; break; } } else frozen = 0;
      lastRT = st.t;
      if (st.s === 'race' && shot < shotAt.length && st.t >= shotAt[shot]) {
        const f = `${label}-${shotAt[shot]}s.jpg`; await page.screenshot({ path: join(outDir, f), type: 'jpeg', quality: 70 }); res.shots.push(f); shot++;
      }
      if (st.s !== 'race' && st.s !== 'countdown' && st.s !== 'paused') break; // roundEnd / matchEnd
      if (st.t > cap) { res.capped = true; break; }
      if (Date.now() - t0 > 20 * 60000) { res.capped = true; res.wallCap = true; break; }
    }
    res.stalled = stalled;
    res.endState = await page.evaluate(() => window.__shunt.state);
    res.raceT = +(await page.evaluate(() => window.__shunt.raceT)).toFixed(1);
    res.watch = await page.evaluate(() => window.__pt.done());
    res.points = await page.evaluate(() => window.__shunt.cars.filter(c => c.active).map(c => c.points));
    if (res.endState !== 'race') { const f = `${label}-end.jpg`; await page.screenshot({ path: join(outDir, f), type: 'jpeg', quality: 70 }); res.shots.push(f); }
  } catch (e) { res.crash = String(e.message || e).split('\n')[0]; }
  res.wall = Math.round((Date.now() - t0) / 1000);
  await page.close();
  console.log(`${label}: ${res.crash ? 'CRASH ' + res.crash : res.endState} at ${res.raceT}s race time, lap ${res.watch && res.watch.maxLap}, ${errors.length} errors, ${res.wall}s`);
  return res;
}

const tracks = opt('tracks', 'beach,starport,dunes,thistle,forest,volcano').split(',');

const queue = [];
for (const t of tracks) for (const k of skills) { queue.push([t, k, 'laps']); queue.push([t, k, 'knockout']); }
const results = [];
await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) { const [t, k, m] = queue.shift(); results.push(await oneRun(t, k, m)); writeFileSync(join(outDir, 'results.json'), JSON.stringify(results, null, 1)); } }));
writeFileSync(join(outDir, 'results.json'), JSON.stringify(results, null, 1));
await browser.close(); site.close();
console.log('wrote ' + join(outDir, 'results.json'));
process.argv[2] = outDir; await import('./playtest-report.mjs');
