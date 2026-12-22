// Long-session check: hours of back-to-back matches in one browser tab, run faster than real time, looking for
// crashes, races that never end, stuck loading screens, cars that sit still, cars with broken numbers, and
// memory that keeps growing (computer memory, graphics card pictures and shapes, page elements, scene objects).
//   node build.mjs && node tools/soak.mjs [--mins 10] [--kids off|race|all] [--gfx fancy] [--help mix|easy|auto|normal] [--tracks a,b] [--modes knockout,laps] [--matches 6] [--skill 0] [--seed 1] [--out file.json]
// --kids race: four pretend children on pads; all: they also press everything, menus included.
// Prints one line per match. Not part of npm test.
import { launch, startSite, startPeerServer } from '../tests/lib.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const mins = +opt('mins', 10), kids = opt('kids', 'off'), maxN = +opt('matches', 1e9), skillOf = opt('skill', ''), gfx = opt('gfx', 'fancy'), help = opt('help', ''), out = opt('out', '');
const tracks = opt('tracks', 'beach,starport,dunes,thistle,forest,volcano').split(','), modes = opt('modes', 'knockout,laps,flag,teams').split(',');
const cap = +opt('cap', 300), target = +opt('target', 2);
let seed = +opt('seed', 1); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
const site = await startSite(), peers = await startPeerServer(), browser = await launch();
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
let crashed = false; page.on('crash', () => { crashed = true; console.log('!! THE TAB CRASHED'); });
const cons = {}; page.on('console', m => { const t = m.text(); if ((m.type() === 'error' || /warm-up|clean-up|WebGL|THREE/.test(t)) && !/net::|WebSocket|GPU stall|GL Driver/.test(t)) cons[t.slice(0, 200)] = (cons[t.slice(0, 200)] || 0) + 1; });
page.on('dialog', d => { cons['dialog: ' + d.message()] = 1; d.dismiss(); });
await page.addInitScript(readFileSync(new URL('./soak-page.js', import.meta.url), 'utf8'));
await page.goto(`${site.url}?live&peerhost=127.0.0.1&peerport=${peers.port}`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__shunt && window.__weapons && window.__warm && document.querySelectorAll('#slots > *').length >= 4, null, { timeout: 60000, polling: 200 });
const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
async function mem() {
  await cdp.send('HeapProfiler.collectGarbage');
  const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
  const g = await page.evaluate(() => { let n = 0; window.__shunt.scene.traverse(() => n++); const K = window.__soak, i = window.__shunt.renderer.info; return { objs: n, texMB: Math.round(K.tex / 1e6), texN: K.texN, bufMB: Math.round(K.buf / 1e6), bufN: K.bufN, geo: i.memory.geometries, progs: i.programs.length, linked: K.progN, inRace: K.inRace }; });
  return { heapMB: Math.round(m.JSHeapUsedSize / 1e6), nodes: m.Nodes, listeners: m.JSEventListeners, ...g };
}
// the watcher: runs after every game frame
await page.evaluate(({ kids }) => {
  const K = window.__soak, S = window.__shunt; K.log = { nan: [], still: [], states: {}, ends: 0 }; let was = '';
  const still = [0, 0, 0, 0]; let lastT = 0;
  K.onFrame = () => {
    if (K.kidTick) K.kidTick();
    K.log.states[S.state] = (K.log.states[S.state] || 0) + 1; if (S.state === 'matchEnd' && was !== 'matchEnd') K.log.ends++; was = S.state; // (counted here: children mashing A start the next match at once)
    if (S.state !== 'race') { still.fill(0); lastT = 0; return; }
    const dt = Math.max(0, S.raceT - lastT); lastT = S.raceT;
    S.cars.forEach((c, i) => {
      if (!c.active || !c.alive) { still[i] = 0; return; }
      if (![c.pos.x, c.pos.z, c.h, c.vel.x, c.vel.y, c.y, c.prog].every(Number.isFinite)) { if (K.log.nan.length < 20) K.log.nan.push([i, c.type, S.trackId, +S.raceT.toFixed(1)]); return; }
      const ko = (c.respawnT || 0) > 0 || c.falling || c.human;
      if (c.vel.length() < 1.5 && !ko) { still[i] += dt; if (still[i] > 6 && still[i] - dt <= 6 && K.log.still.length < 60) K.log.still.push({ car: i, type: c.type, track: S.trackId, mode: S.settings.mode, t: +S.raceT.toFixed(1), at: Math.round(c.idx * S.spacing), x: Math.round(c.pos.x), z: Math.round(c.pos.z), gx: Math.round(c.pos.x - S.trackPoint(c.idx, 0).x), gz: Math.round(c.pos.z - S.trackPoint(c.idx, 0).z) }); } else still[i] = 0;
    });
    const cam = S.camera.position; if (![cam.x, cam.y, cam.z].every(Number.isFinite) && K.log.nan.length < 20) K.log.nan.push(['camera', S.trackId, +S.raceT.toFixed(1)]);
  };
  if (kids !== 'off') { K.pads.forEach(p => { p.connected = true; }); K.kids(kids); }
  // frames that aren't drawn skip the renderer altogether (the camera still moves: knock-outs depend on it)
  const R = S.renderer, base = R.render.bind(R); R.render = (sc, cam) => { if (K.loading() || K.frames % K.every === 0) return base(sc, cam); if (cam === S.camera) { cam.updateMatrixWorld(); } };
  S.settings.gunner = false; K.fast = true;
}, { kids });
const cars = await page.evaluate(() => ['classic', 'racer', 'buggy', 'monster', 'van', ...Object.keys((window.__vehicles || { VEH: {} }).VEH)]);
const T0 = Date.now(), rows = [], problems = []; let n = 0, game = 0, order = [];
const bad = t => { problems.push(t); console.log('   !! ' + t); };
console.log('start', JSON.stringify(await mem()));
while (Date.now() - T0 < mins * 60000 && n < maxN && !crashed) {
  if (kids === 'all') { // the children run the whole thing: just look in on them
    await page.waitForTimeout(20000);
    const r = await page.evaluate(() => ({ s: window.__shunt.state, tr: window.__shunt.trackId, mode: window.__shunt.settings.mode, gfx: window.__shunt.settings.gfx, vt: Math.round(performance.now() / 1000), load: window.__soak.loading(), states: window.__soak.log.states, frames: window.__soak.frames }));
    if (rows.length && r.frames === rows[rows.length - 1].frames) bad('no frames for 20 s');
    rows.push({ ...r, ...(rows.length % 3 === 0 ? await mem() : {}) }); console.log(JSON.stringify(rows[rows.length - 1])); game = r.vt; continue;
  }
  if (!order.length) order = [...tracks].sort(() => rnd() - 0.5);
  const cfg = { track: order.pop(), mode: modes[n % modes.length], skill: skillOf !== '' ? +skillOf : Math.floor(n / modes.length) % 3, carOf: [0, 1, 2, 3].map(() => pick(cars)), gfx, target, ...(help ? { helpOf: [0, 1, 2, 3].map(() => help === 'mix' ? pick(['normal', 'easy', 'auto']) : help), pace: rnd() < 0.5 ? 'relaxed' : 'normal' } : {}), slots: kids === 'race' ? ['pad', 'pad', rnd() < 0.5 ? 'pad' : 'cpu', 'cpu'] : ['cpu', 'cpu', 'cpu', rnd() < 0.2 ? 'off' : 'cpu'] };
  n++; const w0 = Date.now(), t0 = await page.evaluate(() => { window.__soak.log.ends = 0; return performance.now(); });
  await page.evaluate(c => { const S = window.__shunt; if (S.state !== 'menu') { if (S.state !== 'matchEnd') dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM' })); } Object.assign(S.settings, c, { padOf: c.slots.map((s, i) => (s === 'pad' ? i : null)) }); S.startMatch(); }, cfg);
  let end = '', rounds = 0, loadS = 0, lastS = '', rt = 0;
  for (;;) {
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => ({ s: window.__shunt.state, rt: window.__shunt.raceT, load: window.__soak.loading(), ends: window.__soak.log.ends, pts: Math.max(...window.__shunt.cars.map(c => c.points)) }));
    if (r.ends) { end = 'finished'; break; }
    if (r.load) { loadS = (Date.now() - w0) / 1000; if (loadS > 150) { end = 'loading screen never ended'; break; } continue; }
    if (r.s === 'menu' && Date.now() - w0 > 8000 && !lastS) { end = 'match never started'; break; }
    if (r.s === 'paused') await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })));
    if (r.s === 'race') { if (r.rt < rt) rounds++; rt = r.rt; }
    lastS = r.s;
    if (r.s === 'matchEnd' || r.ends) { end = 'finished'; break; }
    if (r.s === 'race' && r.rt > cap) { end = `round still going at ${cap}s`; break; }
    if (Date.now() - w0 > 400000) { end = 'took too long'; break; }
  }
  const m = await mem(), L = await page.evaluate(() => { const l = window.__soak.log, o = { nan: l.nan.splice(0), still: l.still.splice(0), t: performance.now(), errs: window.__soak.errs }; return o; });
  const row = { n, ...cfg, end, rounds: rounds + 1, loadS: Math.round(loadS), gameS: Math.round((L.t - t0) / 1000), wallS: Math.round((Date.now() - w0) / 1000), ...m, nan: L.nan, still: L.still }; rows.push(row); game += row.gameS;
  console.log(`${n} ${cfg.track}/${cfg.mode}/${cfg.skill} [${cfg.carOf}] ${end}, ${row.rounds} rounds, game ${row.gameS}s in ${row.wallS}s (load ${row.loadS}) | heap ${m.heapMB} tex ${m.texMB}MB/${m.texN} buf ${m.bufMB}MB/${m.bufN} geo ${m.geo} objs ${m.objs} nodes ${m.nodes} lsn ${m.listeners} progs ${m.progs} inRace ${m.inRace}`);
  if (end !== 'finished') bad(end); if (L.nan.length) bad('broken numbers ' + JSON.stringify(L.nan)); for (const s of L.still) bad('CPU car sitting still ' + JSON.stringify(s));
}
if (kids === 'all') console.log(JSON.stringify(await page.evaluate(() => window.__soak.log.still)), 'nan', JSON.stringify(await page.evaluate(() => window.__soak.log.nan)));
const errs = crashed ? {} : await page.evaluate(() => window.__soak.errs);
console.log(`\n${n} matches, ${Math.round(game / 60)} min of game in ${Math.round((Date.now() - T0) / 60000)} min. Problems: ${problems.length}\nerrors ${JSON.stringify(errs, null, 1)}\nconsole ${JSON.stringify(cons, null, 1)}`);
if (out) writeFileSync(out, JSON.stringify({ rows, problems, errs, cons }, null, 1));
await browser.close(); site.close(); peers.close(); process.exit(problems.length || Object.keys(errs).length || crashed ? 1 : 0);
