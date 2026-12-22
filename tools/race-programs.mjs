// Lists every shader program built while a race is running (each can be a small pause the first time), per track,
// with the code that made its material and what differs from the nearest program already built.
//   node build.mjs && node tools/race-programs.mjs starport,forest [cars] [seconds]   (run from the repo folder)
import { launch, startSite } from '../tests/lib.mjs'; import { readFileSync } from 'node:fs';
const [,, tracks, cars='classic,classic,classic,classic', secs='90'] = process.argv;
const site = await startSite(), b = await launch();
for (const tr of tracks.split(',')) {
 const p = await b.newPage({ viewport: { width: 480, height: 270 } });
 await p.addInitScript(readFileSync(new URL('./soak-page.js', import.meta.url), 'utf8'));
 await p.goto(site.url + '?live&peerhost=127.0.0.1&peerport=1', { waitUntil: 'domcontentloaded' });
 await p.waitForFunction(() => window.__shunt && window.__warm && document.querySelectorAll('#slots > *').length >= 4, null, { timeout: 60000, polling: 200 });
 await p.evaluate(({ tr, cars }) => { const S = window.__shunt, K = window.__soak; Object.assign(S.settings, { track: tr, mode: 'laps', gfx: 'fancy', slots: ['cpu','cpu','cpu','cpu'], carOf: cars, skill: 1, target: 1 });
  K.every = 60; K.fast = true; K.new = []; let seen = null, known = null;
  const mats = new Map(); { let m0; S.scene.traverse(o => { if (!m0 && o.material && !Array.isArray(o.material)) m0 = o.material; }); let pr = m0; while (!Object.prototype.hasOwnProperty.call(pr, 'setValues') || !pr.addEventListener) pr = Object.getPrototypeOf(pr); while (Object.getPrototypeOf(pr).setValues) pr = Object.getPrototypeOf(pr);
   const sv = pr.setValues; const stk = () => { Error.stackTraceLimit = 16; const r = new Error().stack.split('\n').slice(2).map(x => (x.match(/at (?:new )?([\w.$]+)/) || [])[1]).filter(x => x && x.length > 3 && x !== 'http' && x!=='Array.forEach').slice(0, 5).join('<'); Error.stackTraceLimit = 10; return r; };
   pr.setValues = function () { if (!mats.has(this)) mats.set(this, stk()); return sv.apply(this, arguments); }; const cp = pr.copy; pr.copy = function (a) { mats.set(this, 'copy:' + (mats.get(a) || '') + ' by ' + stk()); return cp.apply(this, arguments); }; }
  K.onFrame = () => { const ps = S.renderer.info.programs; if (S.state !== 'race') { seen = new Set(ps); known = ps.map(x => x.cacheKey); return; } if (!seen) return;
   for (const x of ps) if (!seen.has(x)) { seen.add(x); 
     let users = []; S.scene.traverse(o => { for (const m of [].concat(o.material || [])) if (m && S.renderer.properties.get(m).currentProgram === x && users.length < 3) users.push((o.name || o.type) + '<' + (o.parent && o.parent.name || (o.parent && o.parent.type)) + ' ' + m.type + ' ' + (m.name||'') + ' tr' + m.transparent + ' vis' + o.visible); });
     let mk = []; for (const [m, s] of mats) { const q = S.renderer.properties.get(m); if (q.programs && [...q.programs.values()].includes(x) && mk.length < 2) mk.push(m.type + ' ' + s); }
     // nearest known key by token diff
     const A = x.cacheKey.split(','); let best = null, bd = 1e9; for (const k of known) { const B = k.split(','); if (B.length !== A.length) continue; const d = A.map((v, i) => v !== B[i] ? i + ':' + String(B[i]).slice(0, 40) + '->' + String(v).slice(0, 40) : 0).filter(Boolean); if (d.length < bd) { bd = d.length; best = d; } }
     K.new.push({ t: +S.raceT.toFixed(1), name: x.name, mk, users: users.slice(0,1), diff: best && best.slice(0, 6), len: A.length }); known.push(x.cacheKey); } };
  S.startMatch(); }, { tr, cars: cars.split(',') });
 const t0 = Date.now(); for (;;) { await p.waitForTimeout(1000); const r = await p.evaluate(() => ({ t: window.__shunt.raceT, s: window.__shunt.state, l: window.__soak.loading() })); if ((!r.l && (r.t > +process.argv[4] || r.s === 'matchEnd')) || Date.now() - t0 > +(process.env.WALL || 230) * 1000) break; }
 const r = await p.evaluate(() => ({ n: window.__soak.new, t: window.__shunt.raceT }));
 console.log('=== ' + tr, r.t.toFixed(0) + 's', r.n.length, 'new programs'); for (const x of r.n) console.log(JSON.stringify(x).slice(0, 700));
 await p.close(); } await b.close(); site.close(); process.exit(0);
