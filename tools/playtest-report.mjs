// Turns tools/playtest.mjs results into a plain-English table: node tools/playtest-report.mjs <outDir>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] || 'playtest-out';
const R = JSON.parse(readFileSync(join(dir, 'results.json'), 'utf8'));
const NAMES = { beach: 'Tsunami Beach', starport: 'Starport Loop', dunes: 'Sunfall Dunes', thistle: 'Thistlebridge', forest: 'Magical Forest', volcano: 'Volcano Run' };
const order = ['Easy', 'Normal', 'Hard'];
R.sort((a, b) => Object.keys(NAMES).indexOf(a.track) - Object.keys(NAMES).indexOf(b.track) || order.indexOf(a.skill) - order.indexOf(b.skill) || a.mode.localeCompare(b.mode));
const out = ['# Play-through report', '', '| Track | Skill | Mode | Result | Race time | Median / top speed | Weapons picked / fired | Knock-outs | Falls | Stuck | Errors |', '|---|---|---|---|---|---|---|---|---|---|---|'];
const notes = [];
for (const r of R) {
  const w = r.watch || { cars: {}, kos: [], stuck: [], items: {}, used: {} };
  const cars = Object.values(w.cars);
  const sum = k => cars.reduce((a, c) => a + (c[k] || 0), 0);
  const med = cars.length ? Math.max(...cars.map(c => c.median)) : 0, top = cars.length ? Math.max(...cars.map(c => c.top)) : 0;
  const result = r.crash ? 'CRASHED' : r.stalled ? 'FROZE' : r.capped ? (r.mode === 'laps' ? `not finished (lap ${w.maxLap})` : 'no winner') : r.mode === 'laps' ? 'finished 3 laps' : 'round won';
  out.push(`| ${NAMES[r.track] || r.track} | ${r.skill} | ${r.mode === 'laps' ? 'Lap race' : 'Knockout'} | ${result} | ${r.raceT ?? '-'} s | ${med} / ${top} m/s | ${sum('items')} / ${sum('fired')} | ${w.kos.length} | ${sum('falls')} | ${w.stuck.length} | ${r.errors.length} |`);
  if (r.crash) notes.push(`- ${NAMES[r.track]} ${r.skill} ${r.mode}: ${r.crash}`);
  for (const e of new Set(r.errors)) notes.push(`- ${NAMES[r.track]} ${r.skill} ${r.mode}: ${e}`);
  for (const s of w.stuck) notes.push(`- ${NAMES[r.track]} ${r.skill} ${r.mode}: car ${s.car} stuck at ${s.at} m round the lap (x ${s.x}, z ${s.z}) at ${s.t} s`);
}
out.push('', '## Problems seen', '', ...(notes.length ? notes : ['- none']));
out.push('', '## Track events seen', '');
for (const r of R) {
  const w = r.watch; if (!w) continue;
  const seen = new Map(); for (const [, st] of w.track) for (const [k, v] of Object.entries(st)) { if (!seen.has(k)) seen.set(k, new Set()); seen.get(k).add(JSON.stringify(typeof v === 'number' ? +v.toFixed(1) : v)); }
  out.push(`- ${NAMES[r.track]} ${r.skill} ${r.mode}: ` + [...seen].map(([k, v]) => `${k} ${[...v].slice(0, 6).join('→')}${v.size > 6 ? '…' : ''}`).join('; '));
}
out.push('', '## Messages on screen (first run of each track)', '');
for (const t of Object.keys(NAMES)) { const r = R.find(x => x.track === t && x.mode === 'laps' && x.watch); if (r) out.push(`- ${NAMES[t]}: ` + [...new Set(r.watch.toasts.map(x => x[1].replace(/^(RED|BLUE|GREEN|GOLD) /, '')))].slice(0, 14).join(' · ')); }
writeFileSync(join(dir, 'report.md'), out.join('\n') + '\n');
console.log(out.join('\n'));
