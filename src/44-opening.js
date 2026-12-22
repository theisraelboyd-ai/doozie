// ---------- The opening sequence (Quentin 12-21: "a lovely opening sequence for the game to introduce us") ----------
// A 35 second film shot in the real game (docs/video/opening.mp4, made by tools/opening/), cut to the lobby tune:
// the six worlds, the grid, a new world every two beats, the silly weapons, the tsunami, then the badge firing up.
//   - Plays once when the game is opened (not again on a refresh in the same tab). Settings > Watch the opening
//     plays it again; ?intro forces it, ?nointro never plays it. Links that go straight somewhere (joining a game,
//     ?track=, the showroom) and the automatic tests skip it.
//   - Any button, key or tap skips it. The film's sound is the lobby tune itself, so the lobby's own music picks
//     up at the same moment of the tune, whether it ran to the end or was skipped.
//   - Browsers keep a page silent until someone presses something. If this one does, "Press any button" shows first.
//   - The film downloads whole first (so it never stutters, and works offline afterwards). If that is slow or
//     fails, the game goes to the lobby as if there were no opening.
TUNING.opening = {
  on: 1,        // play it when the game opens (0 = never)
  loadMax: 20,  // seconds to wait for the film to download before giving up
  gateMax: 25,  // seconds "Press any button" waits before the film plays without sound
  fade: 0.9,    // seconds to fade into the lobby at the end
  skipFade: 0.35, // ... and when skipped
};
TUNING_RANGES.opening = {
  on: [0, 1, 1, 'Opening: play when the game opens'], loadMax: [3, 60, 1, 'Opening: give up loading after (s)'], gateMax: [5, 120, 5, 'Opening: play silent if nobody presses (s)'],
  fade: [0, 3, 0.1, 'Opening: fade into the lobby (s)'], skipFade: [0, 2, 0.05, 'Opening: fade when skipped (s)'],
};
const OPENING = { on: false, stage: 'off', el: null, v: null, t0: 0, draws: 0, pads: {}, url: null, end: 35.04 }; // end: where the lobby takes over (the film's sound runs on a little to fade under it)
const OPENING_SEEN = 'doozie-opening-seen';

function openingWanted() {
  if (URLQ.has('nointro')) return false;
  if (URLQ.has('intro')) return true;
  if (!TUNING.opening.on || navigator.webdriver || netClient || state !== 'menu') return false;
  if (['join', 'room', 'track', 'showroom', 'lab', 'autotest', 'chopper'].some(k => URLQ.has(k))) return false;
  try { if (sessionStorage.getItem(OPENING_SEEN)) return false; } catch (e) { }
  return true;
}
function openingBuild() {
  const st = document.createElement('style');
  st.textContent = `#opening{position:fixed;inset:0;z-index:9000;background:#000;color:var(--text);cursor:pointer;opacity:1;touch-action:manipulation}
#opening video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0}#opening.play video{opacity:1}
#opening .op-card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4vh;background:radial-gradient(ellipse at 50% 42%,#1c2027,#0b0d10 62%)}#opening.play .op-card{display:none}
#opening .op-card svg{width:min(42vh,60vw);height:auto;overflow:visible;filter:drop-shadow(0 14px 30px rgba(0,0,0,.55))}
#opening .op-line{font:700 clamp(18px,3.2vh,40px)/1 var(--disp);letter-spacing:.18em;text-transform:uppercase;min-height:1em}
#opening .op-bar{width:min(26vw,320px);height:3px;background:rgba(255,255,255,.12)}#opening .op-bar i{display:block;height:100%;width:0;background:var(--acc)}#opening.gate .op-bar{visibility:hidden}
#opening .op-skip{position:absolute;right:2.4vw;bottom:2.6vh;font:600 clamp(12px,1.9vh,22px)/1 var(--disp);letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.62);opacity:0;transition:opacity .6s}#opening .op-skip.show{opacity:1}`;
  document.head.appendChild(st);
  const el = OPENING.el = document.createElement('div'); el.id = 'opening';
  el.innerHTML = '<video playsinline preload="auto" disablepictureinpicture></video><div class="op-card"><div class="op-bar"><i></i></div><div class="op-line"></div></div><div class="op-skip">Any button to skip</div>';
  if (badgeEl) { const b = badgeEl.cloneNode(true); b.classList.remove('revving'); el.querySelector('.op-card').prepend(b); }
  document.body.appendChild(el); OPENING.v = el.querySelector('video');
  OPENING.v.addEventListener('error', () => { if (OPENING.on && OPENING.url) openingEnd(true); });
}
async function openingFetch() { // the whole film, with a progress bar
  const r = await fetch('video/opening.mp4'); if (!r.ok || !r.body) throw new Error('no film');
  const total = +r.headers.get('content-length') || 0, rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (total) OPENING.el.querySelector('.op-bar i').style.width = Math.min(100, got / total * 100) + '%'; }
  return URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }));
}
function openingStart() {
  const O = OPENING; if (O.on) return;
  if (!O.el) openingBuild();
  Object.assign(O, { on: true, stage: 'load', t0: performance.now(), draws: 0, pads: {}, lastT: -1, stallT: 0 });
  O.el.className = ''; O.el.style.transition = 'none'; O.el.style.opacity = 1; O.el.style.display = 'block'; O.el.querySelector('.op-line').textContent = '';
  O.el.querySelector('.op-skip').classList.remove('show');
  if (actx && stems.playing) stemsStop(0.4);
  try { sessionStorage.setItem(OPENING_SEEN, '1'); } catch (e) { }
  (O.url ? Promise.resolve(O.url) : openingFetch()).then(u => {
    if (!O.on || O.stage !== 'load') return;
    O.url = u; if (O.v.src !== u) O.v.src = u; O.v.currentTime = 0; O.stage = 'ready';
  }).catch(() => openingEnd(true));
}
// with sound if the browser lets us, otherwise ask for a press
function openingPlay(silent) {
  const O = OPENING, v = O.v; O.stage = 'starting';
  v.muted = !!silent || settings.sound !== 'all'; v.volume = 1;
  v.play().then(() => { if (!O.on) return; O.stage = 'play'; O.t0 = performance.now(); O.el.classList.add('play'); if (!v.muted) audio(); /* (sound is allowed: get the lobby's tune ready meanwhile) */ setTimeout(() => { if (O.stage === 'play') O.el.querySelector('.op-skip').classList.add('show'); }, 1500); setTimeout(() => O.el.querySelector('.op-skip').classList.remove('show'), 7000); })
    .catch(() => { if (!O.on) return; if (v.muted || O.asked) { if (v.muted) openingEnd(true); else openingPlay(true); return; } O.stage = 'gate'; O.t0 = performance.now(); O.el.classList.add('gate'); O.el.querySelector('.op-line').textContent = 'Press any button'; });
}
function openingPress() {
  const O = OPENING; if (!O.on) return;
  audio(); // (a press is what lets the browser make sound)
  if (O.stage === 'gate') { O.asked = true; openingPlay(false); }
  else if (O.stage === 'play') openingEnd(true);
  else if (O.stage === 'load' || O.stage === 'ready') openingEnd(true);
}
// into the lobby: the picture fades, and the tune carries on from where the film had got to
function openingEnd(skipped) {
  const O = OPENING, v = O.v; if (!O.on || O.stage === 'fade') return;
  const s = skipped ? TUNING.opening.skipFade : TUNING.opening.fade, heard = O.stage === 'play' && !v.muted, at = v.currentTime, when = performance.now();
  O.stage = 'fade';
  if (heard) stems.resume = { name: 'lobby', until: when + 8000, at: () => at + (performance.now() - when) / 1000 };
  if (heard) audio();
  startBadgeEngine();
  O.el.style.transition = `opacity ${s}s ease`; O.el.style.opacity = 0;
  const vol = v.volume, step = () => { const u = Math.min(1, (performance.now() - when) / 1000 / Math.max(0.01, s)); v.volume = vol * (1 - u); if (u < 1 && O.stage === 'fade') setTimeout(step, 30); else { v.pause(); O.on = false; O.stage = 'off'; O.el.style.display = 'none'; } };
  step();
}
function openingTick() {
  const O = OPENING, now = performance.now(), el = (now - O.t0) / 1000, C = TUNING.opening;
  if (O.stage === 'fade') return;
  if (state !== 'menu') return openingEnd(true); // somebody started a race from a phone
  if (O.stage === 'load' && el > C.loadMax) return openingEnd(true);
  if (O.stage === 'ready' && O.draws >= 3) openingPlay(false); // (the lobby behind has been drawn once: nothing left to load while the film runs)
  if (O.stage === 'gate' && el > C.gateMax) openingPlay(true);
  if (O.stage === 'play') {
    const t = O.v.currentTime;
    if (t >= O.end || O.v.ended) return openingEnd(false);
    if (t !== O.lastT) { O.lastT = t; O.stallT = now; } else if (now - O.stallT > 5000) openingEnd(true); // stuck
  }
}
// ----- hooks -----
const opBaseDraw = draw;
draw = function () { // the lobby isn't drawn under the film, except to get ready and for the fade
  if (OPENING.on) { openingTick(); if (OPENING.on && (OPENING.stage === 'play' || OPENING.stage === 'gate' || OPENING.stage === 'starting') && !(OPENING.v.currentTime > OPENING.end - 0.6)) return; if (!MENUW.busy) OPENING.draws++; } // (MENUW: the lobby's level is still being prepared, 39z-warmup.js)
  return opBaseDraw.apply(this, arguments);
};
const opBasePads = pollPads;
pollPads = function () {
  if (!OPENING.on) return opBasePads.apply(this, arguments);
  const ps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < (ps ? ps.length : 0); i++) {
    const p = ps[i]; if (!p || !p.connected) continue;
    const now = p.buttons.map((b, k) => pressed(p, k)), was = OPENING.pads[i];
    OPENING.pads[i] = now; padPrev[i] = now; // (the press that skips the film doesn't also press something in the lobby)
    if (was && now.some((on, k) => on && !was[k])) openingPress();
  }
};
const opBaseMusic = musicTick;
musicTick = function () { if (OPENING.on && OPENING.stage !== 'fade') { if (stems.manifest) stemsFor('lobby'); return; } return opBaseMusic.apply(this, arguments); }; // the film brings the tune; get the lobby's copy ready
for (const type of ['keydown', 'pointerdown', 'click']) window.addEventListener(type, e => {
  if (!OPENING.on) return;
  e.stopImmediatePropagation(); if (type === 'keydown' && /^(F\d+|Alt|Control|Shift|Meta)/.test(e.key)) return;
  e.preventDefault(); if (type !== 'click' && !e.repeat) openingPress();
}, true);
// Settings: watch it again
{
  const near = document.getElementById('btnLiveQr');
  if (near) {
    const b = document.createElement('button'); b.className = 'opt'; b.id = 'btnOpening'; b.innerHTML = 'Opening film<b>Watch</b>';
    b.onclick = () => { audio(); document.getElementById('drawer').classList.remove('open'); openingStart(); };
    near.after(b);
  }
}
if (openingWanted()) openingStart();
window.__opening = { get on() { return OPENING.on; }, get stage() { return OPENING.stage; }, get time() { return OPENING.v ? OPENING.v.currentTime : 0; }, start: openingStart, press: openingPress };
