// The opening's sounds that the game makes in code (engines, the count, the horse...), saved as WAVs for edit.py.
//   node tools/opening/sounds.mjs <outDir>
import { launch, startSite } from '../../tests/lib.mjs';
import fs from 'node:fs';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const site = await startSite(), browser = await launch(), page = await browser.newPage({ viewport: { width: 160, height: 90 } });
await page.goto(site.url + '?nointro&noMusicFiles', { timeout: 180000 });
await page.waitForFunction(() => window.__sound && window.__shunt, null, { timeout: 180000 });
await page.evaluate(() => { window.requestAnimationFrame = () => 0; }); // no need to draw
const want = [['count.tick', 1, 1], ['count.go', 1, 2], ['veh.neigh', 1, 2], ['veh.kick', 1, 1], ['veh.beam', 1, 2.5], ['jump.land', 1, 1.5], ['jump.launch', 1, 2]];
const save = async (name, fn, arg) => {
  const r = await page.evaluate(async ([src, a]) => { let b = await (0, eval)(src)(a); if (b.getChannelData === undefined) b = b.buffer || b; const ch = [0, 1].map(c => b.getChannelData(Math.min(c, b.numberOfChannels - 1))), n = b.length, o = new Int16Array(n * 2); for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) o[i * 2 + c] = Math.max(-1, Math.min(1, ch[c][i])) * 32767; let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { rate: b.sampleRate, d: btoa(s) }; }, [fn.toString(), arg]).catch(e => { console.log(name, 'failed:', e.message.split('\n')[0]); });
  if (!r) return; const d = Buffer.from(r.d, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(r.rate, 24); h.writeUInt32LE(r.rate * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
  fs.writeFileSync(`${out}/${name}.wav`, Buffer.concat([h, d])); console.log(name, (d.length / r.rate / 4).toFixed(1) + ' s');
};
for (const w of want) await save(w[0], a => window.__sound.sfxRender(...a), w);
await save('engines-idle', () => window.__sound.engineRender(['classic', 'racer', 'monster', 'buggy'], 3, 1), 0);
await save('engines-hard', () => window.__sound.engineRender(['racer', 'monster', 'classic', 'buggy'], 12, 0), 0);
await browser.close(); site.close();
