// The end of the opening (the badge firing up, letter by letter, on the beat) and the place-name titles.
//   node tools/opening/logo.mjs <outDir> <last frame of the wave shot.jpg> [--still] [--fps 60]
// Writes <outDir>/f-logo/0000.jpg... and <outDir>/titles/<shot>.png
import { launch } from '../../tests/lib.mjs';
import fs from 'node:fs';
import { BEAT } from './shots.mjs';
const [out, wave] = process.argv.slice(2), still = process.argv.includes('--still'), i = process.argv.indexOf('--fps'), fps = i < 0 ? 60 : +process.argv[i + 1];
const LEN = 8 * BEAT + 1.6; // two bars, then a tail for the fade into the lobby
const b64 = f => fs.readFileSync(f).toString('base64');
const fonts = `@font-face{font-family:DoozieBungee;src:url(data:font/woff2;base64,${b64('assets/bungee-doozie.woff2')})}@font-face{font-family:BC;font-weight:800;font-style:italic;src:url(data:font/woff2;base64,${b64('assets/ui-fonts/barlowc-800i.woff2')})}`;
const browser = await launch(), page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
// titles
fs.mkdirSync(`${out}/titles`, { recursive: true });
const NAMES = { 'a1-starport': 'Starport Loop', 'a2-forest': 'Magical Forest', 'a3-thistle': 'Thistlebridge', 'a4-dunes': 'Sunfall Dunes', 'a5-volcano': 'Volcano Run', 'a6-beach': 'Tsunami Beach' };
for (const id in NAMES) {
  await page.setContent(`<style>${fonts}body{margin:0;background:transparent}div{display:inline-block;padding:8px 40px 14px 26px;border-left:6px solid #e3a83a;font:italic 800 84px/1 BC;letter-spacing:5px;text-transform:uppercase;color:#f4f3ee;text-shadow:0 3px 18px rgba(0,0,0,.65),0 0 3px rgba(0,0,0,.5)}</style><div>${NAMES[id]}</div>`);
  await page.evaluate(() => document.fonts.ready); await page.locator('div').screenshot({ path: `${out}/titles/${id}.png`, omitBackground: true });
}
// the badge
await page.setContent(`<style>${fonts}
body{margin:0;background:#0b0d10;overflow:hidden;width:1920px;height:1080px}#bg{position:absolute;inset:0;background:url(data:image/jpeg;base64,${b64(wave)}) center/cover;filter:blur(38px) brightness(.62) saturate(1.2);transform-origin:50% 45%}
#vig{position:absolute;inset:0;background:linear-gradient(180deg,rgba(24,150,160,.42),rgba(6,60,84,.5) 60%,rgba(4,26,40,.7)),radial-gradient(ellipse at 50% 48%,rgba(11,13,16,0) 20%,rgba(11,13,16,.7) 88%)}canvas{position:absolute;inset:0}
#b{position:absolute;left:560px;top:140px;width:800px;height:800px;filter:drop-shadow(0 26px 46px rgba(0,0,0,.6))}#b svg{width:100%;height:100%;overflow:visible}
.piston,.pop,.mascot,.bang{transform-box:fill-box}.piston{transform-origin:50% 100%}.pop,.bang{transform-origin:50% 50%}.mascot{transform-origin:30% 100%}#w{position:absolute;inset:0;background:#f3fbfd}</style>
<div id="bg"></div><div id="vig"></div><canvas id="c" width="1920" height="1080"></canvas><div id="b">${fs.readFileSync('assets/badge.svg', 'utf8')}</div><canvas id="s" width="1920" height="1080"></canvas><div id="w"></div>`);
await page.evaluate(() => document.fonts.ready);
await page.evaluate(BEAT => {
  const $ = q => document.querySelector(q), cl = u => Math.max(0, Math.min(1, u)), out3 = u => 1 - (1 - cl(u)) ** 3, back = u => { u = cl(u); return 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2; };
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const bub = Array.from({ length: 90 }, () => ({ x: rnd() * 1920, y: rnd() * 1300, s: 2 + rnd() ** 3 * 16, v: 60 + rnd() * 150, p: rnd() * 6 }));
  const E = BEAT / 2, fires = [0, 1, 2, 3, 4, 5].map(i => ({ i, t: BEAT + i * E })), BANG = BEAT * 4;
  for (const o of [0, 4, 2, 5, 1, 3]) fires.push({ i: o, t: BANG, all: true }); // everyone together on the bar
  [0, 4, 2, 5, 1, 3, 0, 4, 2, 5, 1, 3, 0, 4, 2, 5].forEach((i, n) => fires.push({ i, t: BANG + BEAT + n * E, idle: true })); // then ticking over, 1-5-3-6-2-4
  const sparks = Array.from({ length: 150 }, () => { const a = rnd() * 6.283, v = 500 + rnd() * 1300; return { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 250, s: 1.5 + rnd() * 3.5, l: 0.5 + rnd() * 0.9, a }; });
  const tx = [...document.querySelectorAll('#b svg > text')].pop(); if (tx) tx.classList.add('bang');
  window.at = t => {
    $('#w').style.opacity = t < 0.05 ? 1 : (1 - cl((t - 0.05) / 0.55)) ** 1.8;
    $('#bg').style.transform = `scale(${1.12 + t * 0.018})`;
    // slams in, with a knock on each letter and a big one on the bar
    const u = out3(t / 0.32); let sc = 1.75 - 0.75 * u, dy = 0, rot = -7 * (1 - u);
    for (const f of fires) { const d = t - f.t; if (d >= 0 && d < 0.3 && !f.idle) { const k = Math.exp(-d * 16) * (f.all ? 0.011 : 0.014); sc += k; dy += f.all ? 0 : k * 260 * Math.sin(d * 60); } }
    $('#b').style.transform = `translateY(${dy}px) rotate(${rot}deg) scale(${sc + t * 0.004})`; $('#b').style.opacity = cl(t / 0.08);
    for (let i = 0; i < 6; i++) {
      const mine = fires.filter(f => f.i === i && t >= f.t), first = fires.find(f => f.i === i).t, g = $('.c' + i), pi = g.querySelector('.piston'), po = g.querySelector('.pop');
      if (t < first) { pi.style.transform = 'translateY(96px) scaleY(.2)'; pi.style.opacity = 0; po.style.opacity = 0; continue; }
      pi.style.opacity = 1; const f = mine[mine.length - 1], d = t - f.t;
      let y = 0, s = 1; if (f.t === first) { const b = back(d / 0.26); y = 96 * (1 - b); s = 0.2 + 0.8 * Math.min(1.1, b); } else { const k = f.idle ? 7 : 22, e = Math.exp(-d * 9) * Math.sin(Math.min(d * 14, Math.PI)); y = -k * e; s = 1 + 0.08 * e * (f.idle ? 0.4 : 1); }
      pi.style.transform = `translateY(${y}px) scaleY(${s})`;
      const q = cl(d / 0.42); po.style.opacity = f.idle ? 0 : 0.95 * (1 - q); po.style.transform = `translateY(${-34 * q}px) scale(${0.3 + 1.5 * q})`;
    }
    const rev = t > BANG - E && t < BANG + BEAT; $('.mascot').style.transform = rev ? `translate(${1.6 * Math.sin(t * 160)}px,${1.2 * Math.cos(t * 190)}px)` : `translate(0,${0.5 * Math.sin(t * 40)}px)`;
    if (tx) { const b = t < BANG ? 0 : back((t - BANG) / 0.28); tx.style.transform = `scale(${b})`; tx.style.opacity = b ? 1 : 0; }
    const g = $('#c').getContext('2d'); g.clearRect(0, 0, 1920, 1080);
    for (const o of bub) { const y = ((o.y - o.v * (t + 0.6 * out3(t))) % 1300 + 1300) % 1300 - 100, x = o.x + Math.sin(t * 2 + o.p) * 10, f = g.createRadialGradient(x - o.s * 0.3, y - o.s * 0.3, 0, x, y, o.s); f.addColorStop(0, 'rgba(255,255,255,.5)'); f.addColorStop(0.7, 'rgba(190,235,245,.12)'); f.addColorStop(1, 'rgba(220,245,250,.4)'); g.fillStyle = f; g.beginPath(); g.arc(x, y, o.s, 0, 6.283); g.fill(); }
    const h = $('#s').getContext('2d'), d = t - BANG; h.clearRect(0, 0, 1920, 1080); $('#s').style.zIndex = -1; $('#c').after($('#s'));
    if (d >= 0 && d < 1.5) { $('#s').style.zIndex = 0; h.globalCompositeOperation = 'lighter';
      h.strokeStyle = `rgba(255,202,40,${0.55 * (1 - cl(d / 0.6))})`; h.lineWidth = 26 * (1 - cl(d / 0.6)) + 1; h.beginPath(); h.arc(960, 540, 360 + 700 * out3(d / 0.6), 0, 6.283); h.stroke();
      for (const p of sparks) { const a = 1 - d / p.l; if (a <= 0) continue; const k = (1 - Math.exp(-2.6 * d)) / 2.6, x = 960 + Math.cos(p.a) * 330 + p.vx * k, y = 540 + Math.sin(p.a) * 330 + p.vy * k + 420 * d * d, e = Math.exp(-2.6 * d) * 0.022; h.strokeStyle = `rgba(255,${170 + 60 * a | 0},70,${a})`; h.lineWidth = p.s; h.lineCap = 'round'; h.beginPath(); h.moveTo(x, y); h.lineTo(x - p.vx * e, y - p.vy * e); h.stroke(); } }
  };
}, BEAT);
fs.mkdirSync(`${out}/f-logo`, { recursive: true });
const n = Math.round(LEN * fps), t0 = Date.now(), list = still ? [0.1, 0.25, 0.7, 1.2, 1.8, 2.1, 2.33, 2.5, 4.4] : Array.from({ length: n }, (_, i) => i / fps);
for (const [i, t] of list.entries()) { await page.evaluate(t => window.at(t), t); await page.screenshot({ path: `${out}/f-logo/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 }); }
console.log(`logo: ${list.length} frames in ${Math.round((Date.now() - t0) / 1000)} s`); await browser.close();
