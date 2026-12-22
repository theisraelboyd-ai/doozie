// Shared bits for the automatic tests: serve docs/, a local PeerServer (no internet needed),
// and headless Chromium. Each test prints PASS/FAIL lines in plain English and exits 1 on failure.
import { createRequire } from 'node:module';
import { serveDocs } from '../tools/serve.mjs';

const require = createRequire(import.meta.url);

export async function launch(extra = []) {
  const { chromium } = require('playwright');
  const args = ['--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', ...extra];
  try { return await chromium.launch({ args }); }
  catch (e) {
    // a machine whose Playwright browser lives elsewhere (set PW_CHROMIUM to its path)
    return chromium.launch({ args, executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' });
  }
}

export async function startPeerServer() {
  const { PeerServer } = require('peer');
  return new Promise(r => { const s = PeerServer({ port: 0, path: '/', host: '127.0.0.1' }, srv => r({ port: srv.address().port, close: () => srv.close() })); });
}

export async function startSite() {
  const server = await serveDocs({ port: 0 });
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

// collect console errors and page crashes for one page
export function watchErrors(page, label, ignore = []) {
  const errors = [];
  const keep = t => !ignore.some(r => r.test(t));
  page.on('console', m => { if (m.type() === 'error' && keep(m.text())) errors.push(`${label}: ${m.text()}`); });
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith('http://127.0.0.1') && keep(r.url())) errors.push(`${label}: missing file ${r.status()} ${new URL(r.url()).pathname}`); });
  page.on('pageerror', e => { if (keep(String(e))) errors.push(`${label}: ${e.message}`); });
  return errors;
}

export async function waitFor(page, fn, arg, timeoutMs, what) {
  try { await page.waitForFunction(fn, arg, { timeout: timeoutMs, polling: 250 }); }
  catch (e) { throw new Error(`${what} (waited ${Math.round(timeoutMs / 1000)} s)`); }
}

let failed = false;
export function pass(t) { console.log('PASS  ' + t); }
export function fail(t) { failed = true; console.log('FAIL  ' + t); }
export function done(name) { console.log(failed ? `\n${name}: FAILED` : `\n${name}: all passed`); process.exit(failed ? 1 : 0); }
