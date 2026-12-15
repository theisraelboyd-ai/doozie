// Local dev server with live reload, for the K16 (or any computer).
//   node tools/dev-server.mjs            -> http://localhost:8080
//   node tools/dev-server.mjs --port 9090
// It rebuilds docs/index.html whenever a file in src/, assets/, index.template.html or
// CHANGELOG.md is saved, then reloads the game. Mid-race, the cars go back where they were.
// Phones on the same Wi-Fi can open http://<this computer's address>:8080 too.
import { watch } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { serveDocs } from './serve.mjs';
import { handleInbox } from './feedback-inbox.mjs'; // flags from the game land in feedback/inbox/

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const port = Number(arg('--port', 8080));
const clients = new Set();

// the page asks the game to remember the race, then reloads
const CLIENT = `<script>(()=>{let es,ok=false;function go(){es=new EventSource('/__reload');es.onopen=()=>{ok=true};
es.onmessage=e=>{if(e.data==='reload'){try{window.__dev&&window.__dev.saveForReload()}catch(x){}location.reload()}};
es.onerror=()=>{es.close();setTimeout(go,1000)}}go()})();</script>`;

function build() {
  const r = spawnSync(process.execPath, ['build.mjs'], { encoding: 'utf8' });
  process.stdout.write(r.stdout); process.stderr.write(r.stderr);
  return r.status === 0;
}
let timer = null;
function changed(what) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    console.log(`\n${new Date().toTimeString().slice(0, 8)} ${what} changed: rebuilding`);
    if (!build()) { console.log('Build failed: the game was not reloaded'); return; }
    for (const res of clients) res.write('data: reload\n\n');
    console.log(`Reloaded ${clients.size} screen${clients.size === 1 ? '' : 's'}`);
  }, 150);
}
for (const dir of ['src', 'assets']) watch(dir, { recursive: true }, (e, f) => changed(`${dir}/${f || ''}`));
for (const f of ['index.template.html', 'CHANGELOG.md']) watch(f, () => changed(f));

build();
await serveDocs({
  port, host: '0.0.0.0',
  transformHtml: html => html.replace('</body>', CLIENT + '</body>'),
  extra: (req, res, url) => {
    if (handleInbox(req, res, url)) return true;
    if (url.pathname === '/sw.js') { res.writeHead(404); res.end(); return true; } // no offline cache while developing
    if (url.pathname !== '/__reload') return false;
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    res.write(': hi\n\n'); clients.add(res);
    req.on('close', () => clients.delete(res));
    return true;
  },
});
const lan = Object.values(networkInterfaces()).flat().filter(a => a && a.family === 'IPv4' && !a.internal).map(a => a.address);
console.log(`\nDoozie! dev server: http://localhost:${port}` + lan.map(a => `  ·  http://${a}:${port}`).join(''));
console.log('Save a file and the game reloads. Flags from the pad land in feedback/inbox/. Ctrl+C to stop.');
