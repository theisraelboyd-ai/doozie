// Feedback inbox (Guest experience lane): receives flags from the game and writes them to
// feedback/inbox/, and passes the live agent's replies back to the TV.
//
//   node tools/feedback-inbox.mjs            -> listens on http://localhost:8090 (run it next to `npm run dev`)
//   node tools/feedback-inbox.mjs --port 9091
//
// The dev server can also host it on its own port: import { handleInbox } and call it from serveDocs's
// `extra` hook; the game tries its own address first, then port 8090.
//
// Routes (all under /__inbox/):
//   GET  ping    -> "ok"
//   POST flag    -> one flag as JSON; saved as feedback/inbox/<id>.json (+ <id>.jpg screenshot)
//   GET  events  -> server-sent events: each line the agent writes to feedback/ack.txt shows on the TV
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync, readFileSync, watch, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const FEEDBACK_DIR = process.env.DOOZIE_FEEDBACK_DIR ? resolve(process.env.DOOZIE_FEEDBACK_DIR) : join(ROOT, 'feedback'); // tests use their own folder
export const INBOX_DIR = join(FEEDBACK_DIR, 'inbox');
export const ACK_FILE = join(FEEDBACK_DIR, 'ack.txt');
const listeners = new Set();
let watching = false, lastLine = '', lastAt = 0; // a screen that connects a moment late still gets the latest reply

function cors(res) {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type');
  res.setHeader('access-control-allow-private-network', 'true'); // the dev web address reaching this computer
}
function safeId(s) { return String(s || '').replace(/[^\w.-]/g, '_').slice(0, 80) || `flag_${Date.now()}`; }

export function saveFlag(flag) {
  mkdirSync(INBOX_DIR, { recursive: true });
  let id = safeId(flag.id);
  while (existsSync(join(INBOX_DIR, id + '.json'))) id += '_2';
  const out = Object.assign({}, flag, { id });
  const shot = typeof out.screenshot === 'string' ? out.screenshot.match(/^data:image\/(jpeg|png);base64,(.+)$/) : null;
  delete out.screenshot;
  if (shot) { const ext = shot[1] === 'png' ? 'png' : 'jpg'; writeFileSync(join(INBOX_DIR, `${id}.${ext}`), Buffer.from(shot[2], 'base64')); out.screenshotFile = `${id}.${ext}`; }
  writeFileSync(join(INBOX_DIR, id + '.json'), JSON.stringify(out, null, 1));
  return out;
}

function startAckWatch() {
  if (watching) return; watching = true;
  mkdirSync(FEEDBACK_DIR, { recursive: true });
  let last = '', timer = null;
  try { last = readFileSync(ACK_FILE, 'utf8'); } catch (e) {}
  const check = () => {
    let now = ''; try { now = readFileSync(ACK_FILE, 'utf8'); } catch (e) { return; }
    if (now === last) return; last = now;
    const line = now.trim().split('\n').pop().trim().slice(0, 200);
    if (!line) return;
    console.log(`→ TV: ${line}`);
    lastLine = line.replace(/\r/g, ''); lastAt = Date.now();
    for (const res of listeners) res.write(`data: ${line.replace(/\r/g, '')}\n\n`);
  };
  // watch the folder (the file may not exist yet, and editors replace files when saving)
  watch(FEEDBACK_DIR, (e, f) => { if (!f || f === 'ack.txt') { clearTimeout(timer); timer = setTimeout(check, 60); } });
  setInterval(check, 2000); // belt and braces for file systems that miss events
}

// returns true when it handled the request
export function handleInbox(req, res, url) {
  if (!url.pathname.startsWith('/__inbox/')) return false;
  cors(res);
  const route = url.pathname.slice('/__inbox/'.length);
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return true; }
  if (route === 'ping') { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok'); return true; }
  if (route === 'events') {
    startAckWatch();
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    res.write(': hi\n\n'); listeners.add(res);
    if (lastLine && Date.now() - lastAt < 15000) res.write(`data: ${lastLine}\n\n`);
    const ka = setInterval(() => res.write(': .\n\n'), 20000);
    req.on('close', () => { clearInterval(ka); listeners.delete(res); });
    return true;
  }
  if (route === 'flag' && req.method === 'POST') {
    startAckWatch();
    let body = '', size = 0;
    req.on('data', c => { size += c.length; if (size < 12e6) body += c; });
    req.on('end', () => {
      try {
        const saved = saveFlag(JSON.parse(body));
        const car = saved.car ? `${saved.car.colour} ${saved.car.type}, speed ${saved.car.speed}` : '';
        console.log(`🚩 ${saved.localTime || saved.time} · ${saved.tag || 'no tag'}${saved.note ? ' · "' + saved.note + '"' : ''} · ${saved.track ? saved.track.id : ''} ${car} -> feedback/inbox/${saved.id}.json`);
        res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, id: saved.id }));
      } catch (e) { res.writeHead(400); res.end('bad flag'); }
    });
    return true;
  }
  res.writeHead(404); res.end('not found');
  return true;
}

// standalone
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--port'), port = i > 0 ? Number(process.argv[i + 1]) : 8090;
  startAckWatch();
  createServer((req, res) => { const url = new URL(req.url, 'http://x'); if (!handleInbox(req, res, url)) { res.writeHead(404); res.end(); } })
    .listen(port, '0.0.0.0', () => console.log(`Doozie! feedback inbox on http://localhost:${port} · flags land in feedback/inbox/ · write a line to feedback/ack.txt to show it on the TV`));
}
