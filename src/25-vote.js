// ---------- Jo's tap-vote screen (Guest experience lane) ----------
// After a match ends, if Quentin picked questions for today in the dev menu, a vote screen opens
// on the phones that joined by QR code (Jo's phone), and the TV shows "Jo is voting…".
// Each question is a grid of big pictures; one tap answers it. Every tap is saved on this
// computer with devSaveVote() (date, build, track, question, answer), and the dev menu's
// "Copy today's votes" gives Quentin the text to paste to Claude.
// It opens once per build per day for the same questions; __vote.start() opens it again.

const VOTE_ASKED_KEY = 'doozie-vote-asked';
const VOTE_FACES = [['1 bored', '😴', 'Bored'], ['2 meh', '😐', 'Meh'], ['3 okay', '🙂', 'Okay'], ['4 fun', '😄', 'Fun'], ['5 buzzing', '🤩', 'Buzzing!']];
const VOTE_CONFUSING = [['menu', '📋', 'The menu'], ['camera', '🎥', 'The camera'], ['weapons', '💣', 'Weapons'], ['controls', '🎮', 'The controls'], ['nothing', '✅', 'Nothing!']];
const VOTE_THEME = { harbour: ['#0f3a5a', '#7fd3ff'], forest: ['#18361f', '#a5e07a'], beach: ['#0d7ea6', '#ffe066'] };
let voteRun = null, voteLastState = state, voteCarPicCache = null, voteWaitT = 0;

function voteLocalPhones() { return [...phones.values()].filter(p => p.conn && !p.net && p.role); }
function voteAskedId(qs) { return `${devToday()}|B${BUILD.n}|${qs.map(q => q.id).join(',')}`; }

// ----- pictures -----
function voteCarPics() {
  if (voteCarPicCache) return voteCarPicCache;
  const pics = {};
  let r = null;
  try {
    const W = 240, H = 160;
    r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setSize(W, H, false); r.setClearColor(0x16304a, 1);
    const sc = new T.Scene();
    sc.add(new T.HemisphereLight(0xffffff, 0x445566, 1.1));
    const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(4, 8, 5); sc.add(sun);
    const cam = new T.PerspectiveCamera(32, W / H, 0.1, 100);
    const ground = new T.Mesh(new T.CircleGeometry(4.2, 32), new T.MeshBasicMaterial({ color: 0x0d1b2a })); ground.rotation.x = -Math.PI / 2; sc.add(ground);
    const types = CAR_ORDER.filter(t => t !== 'random');
    types.forEach((t, k) => {
      const m = makeCarMesh(COLORS[k % COLORS.length].hex, t);
      const g = m.group; g.rotation.y = -0.7; sc.add(g);
      const box = new T.Box3().setFromObject(g), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3());
      const d = Math.max(size.x, size.z, size.y * 1.6) * 2.05;
      cam.position.set(mid.x + d * 0.62, mid.y + d * 0.55, mid.z + d * 0.62); cam.lookAt(mid);
      r.render(sc, cam);
      pics[t] = r.domElement.toDataURL('image/jpeg', 0.72);
      sc.remove(g);
    });
  } catch (e) { /* the emoji stand in */ }
  try { if (r) { r.dispose(); r.forceContextLoss(); } } catch (e) {}
  voteCarPicCache = pics;
  return pics;
}
function voteTrackSvg(t) {
  // at most ~40 points a map, whole-pixel numbers: every track map goes to the phone in one message,
  // which drops past ~16 KB (6 tracks at 60 points with decimals was ~20 KB and the track question never came)
  const every = Math.ceil(t.points.length / 40), pts = t.points.filter((p, i) => i % every === 0), xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const W = 120, H = 80, pad = 10, s = Math.min((W - pad * 2) / (maxX - minX || 1), (H - pad * 2) / (maxZ - minZ || 1));
  const ox = (W - (maxX - minX) * s) / 2, oz = (H - (maxZ - minZ) * s) / 2;
  const P = pts.map(p => [ox + (p[0] - minX) * s, oz + (p[1] - minZ) * s]);
  // smooth closed curve through the points (Catmull-Rom as cubic Béziers)
  let d = `M${P[0][0].toFixed(0)},${P[0][1].toFixed(0)}`;
  for (let i = 0; i < P.length; i++) {
    const p0 = P[(i - 1 + P.length) % P.length], p1 = P[i], p2 = P[(i + 1) % P.length], p3 = P[(i + 2) % P.length];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(0)},${c1[1].toFixed(0)} ${c2[0].toFixed(0)},${c2[1].toFixed(0)} ${p2[0].toFixed(0)},${p2[1].toFixed(0)}`;
  }
  const [bg, fg] = VOTE_THEME[t.theme] || ['#20303f', '#ffe082'];
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" rx="8" fill="${bg}"/>` +
    `<path d="${d}Z" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="9" stroke-linejoin="round"/>` +
    `<path d="${d}Z" fill="none" stroke="${fg}" stroke-width="5" stroke-linejoin="round"/>` +
    `<circle cx="${P[0][0].toFixed(0)}" cy="${P[0][1].toFixed(0)}" r="4.5" fill="#fff" stroke="#e53935" stroke-width="2"/></svg>`;
}
function voteOptions(q) {
  if (q.id === 'weaponFav' || q.id === 'weaponLeast') return Object.entries(ITEMS).map(([k, w]) => ({ a: k, label: w.name, emoji: w.icon }));
  if (q.id === 'car') { const pics = voteCarPics(); return CAR_ORDER.filter(t => t !== 'random').map(t => ({ a: t, label: CAR_TYPES[t].name, img: pics[t] || '', emoji: CAR_TYPES[t].icon })); }
  if (q.id === 'track') return TRACKS.map(t => ({ a: t.id, label: t.name, svg: voteTrackSvg(t) }));
  if (q.id === 'feel') return VOTE_FACES.map(([a, e, l]) => ({ a, label: l, emoji: e }));
  if (q.id === 'ab') return [{ a: 'A', label: 'A', big: 'A' }, { a: 'B', label: 'B', big: 'B' }];
  if (q.id === 'confusing') return VOTE_CONFUSING.map(([a, e, l]) => ({ a, label: l, emoji: e }));
  return [];
}

// ----- running a vote (on the computer) -----
function voteStart() {
  if (netClient || voteRun) return false;
  const qs = devQuestionsToday(), ph = voteLocalPhones();
  if (!qs.length) { toast('No questions picked for today (dev menu: LB + RB + Y)'); return false; }
  if (!ph.length) { toast('No phone is connected for the vote'); return false; }
  const list = qs.map(q => ({ id: q.id, text: q.text, opts: voteOptions(q) }));
  voteRun = { id: Math.random().toString(36).slice(2, 8), qs: list, track: curTrack ? curTrack.id : '', t0: performance.now(), phones: new Map(), taps: 0 };
  for (const p of ph) {
    voteRun.phones.set(p.cid, { done: false, n: 0 });
    // the phone link drops big messages, so each question goes on its own and each picture follows on its own
    list.forEach((q, k) => {
      phoneSend(p, { t: 'vote', vid: voteRun.id, k, n: list.length, q: Object.assign({}, q, { opts: q.opts.map(o => Object.assign({}, o, { img: o.img ? 'wait' : '' })) }) });
      q.opts.forEach((o, j) => { if (o.img) phoneSend(p, { t: 'voteImg', vid: voteRun.id, k, j, img: o.img }); });
    });
  }
  const asked = devLoad(VOTE_ASKED_KEY, []); asked.push(voteAskedId(qs)); devStore(VOTE_ASKED_KEY, asked.slice(-50));
  voteShowTv();
  return true;
}
function voteFromPhone(p, m) {
  if (!voteRun || m.vid !== voteRun.id) return;
  const who = voteRun.phones.get(p.cid); if (!who) return;
  if (m.t === 'voteDone') { who.done = true; voteShowTv(); if ([...voteRun.phones.values()].every(x => x.done)) voteEnd(true); return; }
  const q = voteRun.qs.find(x => x.id === m.q); if (!q) return;
  const opt = q.opts.find(o => o.a === m.a); if (!opt) return;
  devSaveVote(q.id, opt.a, { track: voteRun.track, who: p.slot >= 0 ? PAINTS[COLORS[p.slot].paint].id : 'viewer ' + (p.viewerNo || '') });
  who.n++; voteRun.taps++;
  tone(700 + who.n * 90, 0.06, 'triangle', 0.06);
  voteShowTv();
}
function voteEnd(finished) {
  if (!voteRun) return;
  const taps = voteRun.taps;
  for (const p of voteLocalPhones()) if (voteRun.phones.has(p.cid)) phoneSend(p, { t: 'voteEnd', vid: voteRun.id });
  voteRun = null; voteTvEl.style.display = 'none';
  if (finished) toast(`🗳️ Thanks for voting! (${taps} tap${taps === 1 ? '' : 's'} saved)`);
}
// called every frame from phonesTick(): opens the vote after a match ends
function voteTick() {
  if (netClient) return;
  if (state !== voteLastState) {
    if (state === 'matchEnd' && !voteRun) {
      const qs = devQuestionsToday();
      if (qs.length && voteLocalPhones().length && !devLoad(VOTE_ASKED_KEY, []).includes(voteAskedId(qs))) voteWaitT = performance.now() + 2500; // let the champion have a moment
    }
    if (state !== 'matchEnd') voteWaitT = 0;
    voteLastState = state;
  }
  if (voteWaitT && performance.now() > voteWaitT) { voteWaitT = 0; if (state === 'matchEnd') voteStart(); }
  // a vote nobody finishes closes itself after two minutes
  if (voteRun && performance.now() - voteRun.t0 > 120000) voteEnd(false);
}
const voteTvEl = document.createElement('div');
voteTvEl.id = 'voteTv';
voteTvEl.style.cssText = 'position:fixed;left:50%;top:14vh;transform:translateX(-50%);z-index:45;display:none;pointer-events:none;' +
  'font:800 30px/1.2 system-ui,sans-serif;color:#fff;background:rgba(13,27,42,.9);border:3px solid #ffca28;border-radius:16px;padding:14px 26px;text-align:center;text-shadow:0 2px 4px #000';
document.body.appendChild(voteTvEl);
function voteShowTv() {
  if (!voteRun) return;
  const n = voteRun.qs.length;
  const rows = [...voteRun.phones.values()].map(x => x.done ? '✅' : Array.from({ length: n }, (_, k) => k < x.n ? '●' : '○').join(' ')).join('&nbsp;&nbsp;&nbsp;');
  voteTvEl.innerHTML = `🗳️ Jo is voting…<div style="font-size:20px;margin-top:6px;color:#ffca28;letter-spacing:2px">${rows}</div>`;
  voteTvEl.style.display = 'block';
}

// ----- the vote screen on the phone -----
// Runs on the phone controller page (00-controller.js passes each vote message here). That page
// stops before the later files run, so this function keeps all its state on itself.
function phoneVote(m, send) {
  const S = phoneVote.s || (phoneVote.s = { vid: '', qs: [], n: 0, at: 0, el: null, busy: false });
  if (!S.el) {
    const st = document.createElement('style');
    st.textContent = `#pv{position:fixed;inset:0;z-index:50;display:none;flex-direction:column;background:#0d1b2a;color:#fff;font-family:system-ui,sans-serif;padding:10px 12px;box-sizing:border-box}
      #pv .pv-top{display:flex;justify-content:space-between;align-items:center;font-size:14px;opacity:.75;min-height:22px}
      #pv .pv-q{font:900 clamp(22px,6vw,38px)/1.15 system-ui,sans-serif;text-align:center;margin:6px 0 10px;color:#ffca28}
      #pv .pv-grid{flex:1;display:grid;gap:10px;grid-template-columns:repeat(var(--cols),1fr);grid-auto-rows:1fr;min-height:0}
      #pv .pv-opt{border:0;border-radius:16px;background:#1d3550;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:6px;min-height:0;overflow:hidden;font:800 clamp(13px,3.6vw,18px) system-ui,sans-serif;touch-action:manipulation}
      #pv .pv-opt:active,#pv .pv-opt.pop{background:#ffca28;color:#111;transform:scale(.96)}
      #pv .pv-opt .e{font-size:clamp(40px,12vmin,84px);line-height:1}
      #pv .pv-opt .big{font:900 clamp(70px,24vmin,160px)/1 system-ui,sans-serif}
      #pv .pv-opt img,#pv .pv-opt svg{width:100%;flex:1;min-height:0;object-fit:contain;border-radius:10px}
      #pv .pv-skip{background:none;border:1px solid #456;color:#9ab;border-radius:8px;padding:3px 10px;font-size:13px}
      #pv .pv-thanks{flex:1;display:flex;align-items:center;justify-content:center;font:900 44px system-ui,sans-serif;text-align:center}`;
    document.head.appendChild(st);
    S.el = document.createElement('div'); S.el.id = 'pv'; document.body.appendChild(S.el);
  }
  const hide = () => { S.el.style.display = 'none'; S.vid = ''; };
  const draw = () => {
    const q = S.qs[S.at];
    if (!q) { S.el.innerHTML = '<div class="pv-top"></div><div class="pv-q">…</div>'; return; }
    const n = q.opts.length, port = innerHeight > innerWidth;
    const cols = n <= 2 ? (port ? 1 : 2) : n <= 4 ? 2 : n <= 6 ? (port ? 2 : 3) : (port ? 3 : 4);
    S.el.innerHTML = `<div class="pv-top"><span>Question ${S.at + 1} of ${S.n}</span><button class="pv-skip">skip</button></div>
      <div class="pv-q">${q.text}</div>
      <div class="pv-grid" style="--cols:${cols}">${q.opts.map((o, k) => `<button class="pv-opt" data-k="${k}">${
        o.big ? `<span class="big">${o.big}</span>` : o.img && o.img !== 'wait' ? `<img src="${o.img}" alt="">` : o.img ? `<span class="e" data-img="${k}">${o.emoji || ''}</span>` : o.svg ? o.svg : `<span class="e">${(/^weapon/.test(q.id) && weaponPic(String(o.a))) || o.emoji || ''}</span>`
      }${o.big ? '' : `<span>${o.label}</span>`}</button>`).join('')}</div>`;
    S.el.querySelector('.pv-skip').onclick = () => next();
    S.el.querySelectorAll('.pv-opt').forEach(b => b.onclick = () => {
      if (S.busy) return; S.busy = true;
      b.classList.add('pop'); try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}
      send({ t: 'voteA', vid: S.vid, q: q.id, a: q.opts[Number(b.dataset.k)].a });
      setTimeout(next, 260);
    });
  };
  const next = () => {
    S.busy = false; S.at++;
    if (S.at < S.n) { draw(); return; }
    send({ t: 'voteDone', vid: S.vid });
    S.el.innerHTML = '<div class="pv-thanks">Thank you! 🎉</div>';
    const vid = S.vid; setTimeout(() => { if (S.vid === vid) hide(); }, 1800);
  };
  if (m.t === 'vote') {
    if (m.vid !== S.vid) { S.vid = m.vid; S.qs = []; S.n = m.n; S.at = 0; S.busy = false; }
    S.qs[m.k] = m.q;
    S.el.style.display = 'flex';
    if (m.k === S.at) draw();
  } else if (m.t === 'voteImg' && m.vid === S.vid) {
    const q = S.qs[m.k], o = q && q.opts[m.j]; if (!o) return;
    o.img = m.img;
    // swap the stand-in emoji for the picture, without redrawing (a tap may be on its way)
    const ph = m.k === S.at && S.el.querySelector(`[data-img="${m.j}"]`);
    if (ph) { const im = document.createElement('img'); im.src = m.img; im.alt = ''; ph.replaceWith(im); }
  } else if (m.t === 'voteEnd' && m.vid === S.vid) hide();
}

window.__vote = { start: voteStart, end: voteEnd, get run() { return voteRun; }, options: voteOptions, trackSvg: voteTrackSvg };
