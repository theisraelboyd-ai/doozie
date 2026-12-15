// The live agent's flag tool (Guest experience lane). See feedback/LIVE-AGENT.md.
//
//   node tools/flag.mjs next [--timeout 1800]  waits for the next flag nobody has handled, prints it, exits
//   node tools/flag.mjs list                    flags not handled yet
//   node tools/flag.mjs show <id>               one flag in plain English
//   node tools/flag.mjs ack <id> "Got it: trying grip 1.2"
//                                               shows the line on the TV and marks the flag handled
//   node tools/flag.mjs say "Rebuilding…"       shows a line on the TV without marking anything
import { readdirSync, readFileSync, appendFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { FEEDBACK_DIR, INBOX_DIR, ACK_FILE } from './feedback-inbox.mjs';

const HANDLED = join(FEEDBACK_DIR, 'handled.txt');
mkdirSync(INBOX_DIR, { recursive: true });
const handled = () => new Set((existsSync(HANDLED) ? readFileSync(HANDLED, 'utf8') : '').split('\n').map(l => l.split(' ')[0]).filter(Boolean));
const allIds = () => readdirSync(INBOX_DIR).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();
const open = () => { const h = handled(); return allIds().filter(id => !h.has(id)); };
const load = id => JSON.parse(readFileSync(join(INBOX_DIR, id + '.json'), 'utf8'));

function describe(f) {
  const L = [];
  L.push(`FLAG ${f.id}`);
  L.push(`  ${f.localTime || f.time} · build B${f.build}${f.buildName ? ' (' + f.buildName + ')' : ''} · from ${f.from || '?'}`);
  L.push(`  Tag: ${f.tag || '(none)'}${f.note ? `   Note: "${f.note}"` : ''}`);
  if (f.noteOnly) { L.push('  (a note sent from the phone, no game capture)'); return L.join('\n'); }
  if (f.track) L.push(`  Track: ${f.track.name || f.track.id} · mode ${f.mode} · camera ${f.camera} · graphics ${f.gfx}${f.autoGas ? ' · auto-gas on' : ''}`);
  if (f.car) L.push(`  Car: ${f.car.colour} ${f.car.type} (${f.car.driver}) at x ${f.car.x}, z ${f.car.z}, heading ${f.car.heading}, speed ${f.car.speed} · round ${f.round}, ${f.raceTime}s into it (${f.state})`);
  const inp = (f.replay && f.replay.inputs) || [];
  if (inp.length) {
    const last = inp.filter(e => e.t > -2), avg = (a, k) => (a.reduce((s, e) => s + e[k], 0) / (a.length || 1)).toFixed(2);
    const maxSpeed = Math.max(...inp.map(e => e.speed)).toFixed(1), flips = inp.reduce((n, e, i) => n + (i && Math.sign(e.st) && Math.sign(e.st) !== Math.sign(inp[i - 1].st) ? 1 : 0), 0);
    L.push(`  Last ${(-inp[0].t).toFixed(1)}s: ${inp.length} frames · top speed ${maxSpeed} · steering flips ${flips}`);
    L.push(`  Last 2s: throttle avg ${avg(last, 'thr')} · steer avg ${avg(last, 'st')} · |steer| avg ${(last.reduce((s, e) => s + Math.abs(e.st), 0) / (last.length || 1)).toFixed(2)} · boost ${last.some(e => e.boost) ? 'yes' : 'no'}`);
  } else L.push('  No input replay (no human car was driving)');
  L.push(`  TUNING: ${f.tuning ? Object.keys(f.tuning).length + ' values saved in the file' : 'not in this build yet (car stats are in car.stats)'}`);
  if (f.car && f.car.stats) L.push(`  Car stats: ${JSON.stringify(f.car.stats)}`);
  if (f.screenshotFile) L.push(`  Screenshot: feedback/inbox/${f.screenshotFile}`);
  L.push(`  Full data: feedback/inbox/${f.id}.json`);
  return L.join('\n');
}
function say(text) { writeFileSync(ACK_FILE, String(text).replace(/\s+/g, ' ').trim().slice(0, 200) + '\n'); }

const [cmd, a1, ...rest] = process.argv.slice(2);
if (cmd === 'next') {
  const ti = process.argv.indexOf('--timeout'), limit = (ti > 0 ? Number(process.argv[ti + 1]) : 1800) * 1000, t0 = Date.now();
  const tick = () => {
    const ids = open();
    if (ids.length) { console.log(describe(load(ids[0]))); if (ids.length > 1) console.log(`\n(${ids.length - 1} more flag${ids.length > 2 ? 's' : ''} waiting)`); process.exit(0); }
    if (Date.now() - t0 > limit) { console.log('No new flags (timed out). Run it again to keep watching.'); process.exit(0); }
    setTimeout(tick, 1000);
  };
  tick();
} else if (cmd === 'list') {
  const ids = open();
  console.log(ids.length ? ids.map(id => { const f = load(id); return `${id} · ${f.tag || 'no tag'}${f.note ? ' · "' + f.note + '"' : ''}`; }).join('\n') : 'No flags waiting.');
} else if (cmd === 'show' && a1) console.log(describe(load(a1)));
else if (cmd === 'ack' && a1) {
  if (!existsSync(join(INBOX_DIR, a1 + '.json'))) { console.log(`No flag called ${a1}`); process.exit(1); }
  const msg = rest.join(' ') || 'Got it';
  say(msg); appendFileSync(HANDLED, `${a1} ${new Date().toISOString()} ${msg}\n`);
  console.log(`Shown on the TV: ${msg}`);
} else if (cmd === 'say' && a1) { say([a1, ...rest].join(' ')); console.log('Shown on the TV'); }
else { console.log('Usage: node tools/flag.mjs next | list | show <id> | ack <id> "message" | say "message"'); process.exit(1); }
