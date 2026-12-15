// Driving test track (Feel lane): scripted drives on a straight track, measured and compared with
// the last build Quentin approved (FEEL_BASELINE in src/30-feel-test.js). Prints the build report
// in plain English and writes it to tests/out/feel-report.txt.
//   node tests/feel.mjs            (run node build.mjs first)
//   node tests/feel.mjs --approve  (Quentin approved this build: its numbers become the baseline)
// A broken check (not deterministic, physics too slow, a number that can't be measured) fails.
// A number that moved past its tolerance is flagged for Quentin to judge, and fails only with --strict.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { launch, startPeerServer, startSite, watchErrors, waitFor, pass, fail, done } from './lib.mjs';

const approve = process.argv.includes('--approve'), strict = process.argv.includes('--strict');
const site = await startSite(), peers = await startPeerServer();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = watchErrors(page, 'game', [/Failed to load resource/]);
  await page.goto(`${site.url}?peerhost=127.0.0.1&peerport=${peers.port}`);
  await waitFor(page, () => window.__feel && window.__shunt, null, 30000, 'game did not load');
  const out = await page.evaluate(() => { window.__shunt.settings.gfx = 'low'; return window.__feel.measure(); });
  console.log(out.text + '\n');
  mkdirSync('tests/out', { recursive: true });
  writeFileSync('tests/out/feel-report.txt', out.text + '\n');
  for (const l of out.cmp.lines) {
    if (!l.ok) fail(l.text);
    else if (l.flag && strict) fail(l.text);
  }
  if (!out.cmp.failed) pass(`Driving checks hold (${out.cmp.flagged} change(s) from the approved build flagged)`);
  if (errors.length) fail('Console errors:\n      ' + errors.join('\n      ')); else pass('No console errors');
  if (approve) {
    if (out.cmp.failed) fail('Not approving a build that fails its checks');
    else {
      const f = 'src/30-feel-test.js', src = readFileSync(f, 'utf8');
      const values = {}; for (const [k, v] of Object.entries(out.r)) if (isFinite(v)) values[k] = +v.toFixed(5);
      const line = `const FEEL_BASELINE = ${JSON.stringify({ build: out.build.n, date: new Date().toISOString().slice(0, 10), values })};`;
      writeFileSync(f, src.replace(/^const FEEL_BASELINE = .*;$/m, () => line));
      pass(`Approved: build B${out.build.n} is the new driving baseline (rebuild to use it)`);
    }
  }
} catch (e) { fail(e.message); }
await browser.close(); site.close(); peers.close();
done('Driving test track');
