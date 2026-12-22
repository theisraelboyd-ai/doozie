// ---------- Phone controller page ----------
// A phone that scanned the QR code runs only this page: it sends the driving pad
// (00-b-touchpad.js) to the big screen over WebRTC.
const URLQ = new URLSearchParams(location.search);
const JOIN_CODE = (URLQ.get('join') || '').toUpperCase().replace(/[^A-Z]/g, '');

// How devices find each other: several free STUN servers, PeerJS's own relay, and (once set up)
// a proper relay server for networks that block direct links. TURN_API is a credentials URL,
// e.g. Metered's https://<app>.metered.live/api/v1/turn/credentials?apiKey=<key>
const TURN_API = '';
// Metered relay (free plan, 20 GB a month): used only when two devices can't link up directly.
// These are relay-only credentials, meant to sit in a web page; they can be replaced in the
// Metered dashboard (TURN Server page) if they ever leak or the quota gets used up.
const RELAY_USER = 'f7d795910cc5cde9fc45b4fe', RELAY_PASS = 'zWy5IUt/DcZsGoOn';
let EXTRA_ICE = [
  { urls: 'stun:stun.relay.metered.ca:80' },
  { urls: 'turn:standard.relay.metered.ca:80', username: RELAY_USER, credential: RELAY_PASS },
  { urls: 'turn:standard.relay.metered.ca:80?transport=tcp', username: RELAY_USER, credential: RELAY_PASS },
  { urls: 'turn:standard.relay.metered.ca:443', username: RELAY_USER, credential: RELAY_PASS },
  { urls: 'turns:standard.relay.metered.ca:443?transport=tcp', username: RELAY_USER, credential: RELAY_PASS },
];
const iceReady = !TURN_API ? Promise.resolve() : Promise.race([
  fetch(TURN_API).then(r => r.json()).then(list => { if (Array.isArray(list)) EXTRA_ICE = list.concat(EXTRA_ICE); }).catch(() => {}),
  new Promise(r => setTimeout(r, 4000)),
]);
function peerOptions() {
  const host = URLQ.get('peerhost');
  const config = { iceServers: [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] },
    { urls: 'stun:stun.cloudflare.com:3478' },
    ...EXTRA_ICE,
    { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
  ] };
  return host ? { host, port: Number(URLQ.get('peerport') || 9000), path: '/', secure: false, debug: 0, config } : { debug: 0, config };
}

function runController() {
  document.title = 'DOOZIE! controller';
  document.body.className = 'controller';
  document.body.innerHTML = `
    <div id="pc-top"><span id="pc-dot"></span><span id="pc-who">DOOZIE!</span><span id="pc-status">Connecting to room ${JOIN_CODE}…</span><span id="pc-lag"></span>
      <button id="pc-steer" class="pc-small"></button>
      <button id="pc-flag" class="pc-small pc-devonly" title="Flag this moment">🚩</button><button id="pc-note" class="pc-small pc-devonly" title="Add a note">📝</button>
      <button id="pc-start" class="pc-small">START</button><button id="pc-pause" class="pc-small">II</button></div>
    <div id="pc-notebox" style="display:none;position:fixed;inset:0;z-index:40;background:rgba(5,10,20,.92);flex-direction:column;gap:10px;padding:70px 16px 16px;box-sizing:border-box">
      <textarea id="pc-notetext" maxlength="500" placeholder="What did you feel? (the mic on your keyboard works too)" style="flex:1;max-height:40vh;font:18px system-ui;padding:10px;border-radius:12px;border:0"></textarea>
      <div style="display:flex;gap:10px"><button id="pc-notesend" class="pc-small" style="flex:1">Send note</button><button id="pc-noteno" class="pc-small" style="background:#556;color:#fff">Cancel</button></div>
    </div>
    <div id="pc-choose" class="pc-panel">
      <div class="pc-q">Room <b>${JOIN_CODE}</b> – what's your name?</div>
      <input id="pc-name" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="done" placeholder="Type your name">
      <div class="pc-choices">
        <button class="pc-choice" data-role="player"><span>🏎️</span>Drive a car<small>race on the TV</small></button>
        <button class="pc-choice" data-role="chopper"><span>🚁</span>Fly &amp; bomb<small>tap the cars to drop bombs</small></button>
      </div>
      <div class="pc-free" id="pc-free"></div>
      <button class="pc-link" id="pc-justwatch" data-role="viewer">👀 Just watch &amp; cheer</button>
    </div>
    <div id="pc-pad"></div>
    <div id="pc-how">
      <div class="ph-q">How do you want to steer?</div>
      <div class="ph-row">
        <button class="ph-opt" data-m="thumb"><b>Left thumb</b><small>Press or slide left and right</small></button>
        <button class="ph-opt" data-m="tilt"><b>Tilt the phone</b><small>Turn it like a steering wheel. Tap the left side to fire</small></button>
      </div>
      <div class="ph-tip">Right thumb: hold <b>GO</b>, slide up to <b>FIRE</b> without letting go. In a bend, slide to <b>DRIFT</b>, then back to GO for a boost. Look at the TV, not the phone.</div>
    </div>
    <div id="pc-view" class="pc-panel">
      <div class="pc-cheers">${['👏', '😂', '😱', '🔥', '👻', '🦶'].map(e => `<button class="pc-cheer" data-e="${e}">${e}</button>`).join('')}</div>
      <div class="pc-powers">
        <button class="pc-power" data-k="rocket">🚀<b>Rocket the leader</b><i></i></button>
        <button class="pc-power" data-k="boost">⚡<b>Boost the back car</b><i></i></button>
        <button class="pc-power" data-k="bigfoot">🦶<b>Bigfoot</b><i></i></button>
        <button class="pc-power" data-k="ghost">👻<b>Ghost car</b><i></i></button>
      </div>
      <div class="pc-soon">More creatures coming: the Kraken, a UFO, Nessie…</div>
      <button id="pc-tochopper" class="pc-link">🚁 Ride a chopper</button>
      <button id="pc-toplayer" class="pc-link">Switch to player</button>
    </div>`;
  const $ = id => document.getElementById(id);
  const status = t => { $('pc-status').textContent = t; };
  let cid = '';
  try { cid = sessionStorage.getItem('doozie-cid') || ''; } catch (e) {}
  if (!cid) { cid = Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('doozie-cid', cid); } catch (e) {} }
  let peer = null, conn = null, role = null, lastHeard = 0, lastTry = 0, hello = false, seated = false, firstTap = true, sayUntil = 0;
  const cool = { rocket: 0, boost: 0, bigfoot: 0, ghost: 0 };

  function show(which) {
    $('pc-choose').style.display = which === 'choose' ? 'flex' : 'none';
    $('pc-pad').style.display = which === 'player' ? 'flex' : 'none';
    $('pc-view').style.display = which === 'viewer' ? 'flex' : 'none';
    document.body.classList.toggle('pc-is-player', which === 'player');
    if (which !== 'player') $('pc-how').style.display = 'none';
    layout();
  }
  // Driving is always landscape. If the phone's rotation is locked upright, draw the pad sideways
  // instead of nagging: turn = 90 (top of the pad on the phone's right edge) or -90.
  let turn = 0, side = 90;
  function layout() {
    const w = window.innerWidth, h = window.innerHeight, was = turn;
    turn = role === 'player' && h > w ? side : 0;
    const b = document.body;
    b.classList.toggle('pc-turn', turn !== 0);
    b.style.setProperty('--pw', (turn ? h : w) + 'px'); b.style.setProperty('--ph', (turn ? w : h) + 'px');
    b.style.setProperty('--pt', turn === 90 ? `translate(${w}px,0) rotate(90deg)` : turn === -90 ? `translate(0,${h}px) rotate(-90deg)` : 'none');
    if (was !== turn) window.scrollTo(0, 0);
  }
  window.addEventListener('resize', layout);
  // the tilt sensor says which long edge is up, so the sideways pad is never upside down
  function onLean(upX) { if (Math.abs(upX) > 0.45 && Math.sign(upX) * 90 !== side) { side = Math.sign(upX) * 90; if (turn) layout(); } }
  show('choose');
  function grabScreen() {
    if (!firstTap) return; firstTap = false;
    try { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) {}
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {}
  }
  // Android turns itself to landscape; iPhones can't be told to, so layout() covers those
  function goLandscape() {
    grabScreen();
    setTimeout(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }, 400);
  }
  const pad = makeTouchPad($('pc-pad'), () => padMoved(), { tap: grabScreen, modeBtn: $('pc-steer'), turn: () => turn, lean: onLean, say: t => { status(t); sayUntil = Date.now() + 5000; } });
  pad.setItem('', 0, '');
  // Buttons go to the TV the instant they change; steering at most 40 times a second, so a stream of
  // tilt readings can't queue up and add delay
  let sentAt = 0, sentKeys = '', sendLater = 0;
  function padMoved() {
    const keysNow = pad ? [pad.thr, pad.boost, pad.fire, pad.drift].join() : '', wait = 25 - (performance.now() - sentAt);
    if (keysNow !== sentKeys || wait <= 0) { sentKeys = keysNow; sendInput(); }
    else if (!sendLater) sendLater = setTimeout(sendInput, wait);
  }
  // first time: ask how to steer. After that, remember (iPhones need the tap that got us here to allow tilt)
  function askSteer() {
    if (pad.saved) { pad.setMode(pad.saved, true); return; }
    $('pc-how').style.display = 'flex';
  }
  document.querySelectorAll('.ph-opt').forEach(b => b.onclick = () => { $('pc-how').style.display = 'none'; pad.saved = b.dataset.m; pad.setMode(b.dataset.m); });
  function send(m) { try { if (conn && conn.open) { conn.send(m); return true; } } catch (e) {} return false; }
  function sendInput() { clearTimeout(sendLater); sendLater = 0; sentAt = performance.now(); if (role === 'player') send({ t: 'in', st: pad.st, thr: pad.thr, boost: pad.boost, fire: pad.fire, drift: pad.drift }); }
  function sendJoin() { if (role) send({ t: 'join', role, cid, name: myName() }); }
  // the name everyone sees on the TV (kept on this phone for next time)
  const nameBox = $('pc-name');
  try { nameBox.value = localStorage.getItem('doozie-name') || ''; } catch (e) {}
  function myName() { const n = nameBox.value.replace(/[^\w '\-]/g, '').trim().slice(0, 12); try { localStorage.setItem('doozie-name', n); } catch (e) {} return n; }
  nameBox.addEventListener('keydown', e => { if (e.key === 'Enter') nameBox.blur(); });
  const pcCss = document.createElement('style');
  pcCss.textContent = `#pc-name { font: 900 24px system-ui; text-align: center; width: min(70vw, 360px); padding: 10px 14px; border-radius: 14px; border: 3px solid #ffca28; background: #fff; color: #13233a; }
    #pc-name.want { animation: pcwant .5s 2; } @keyframes pcwant { 50% { transform: scale(1.08); box-shadow: 0 0 24px #ffca28; } }
    #pc-justwatch { font-size: 14px; opacity: .8; }`;
  document.head.appendChild(pcCss);
  let askedName = false;
  // the first tap with no name asks for one (a second tap goes ahead as "Guest")
  function needName() {
    if (myName() || askedName) return false;
    askedName = true; nameBox.classList.remove('want'); void nameBox.offsetWidth; nameBox.classList.add('want'); nameBox.focus();
    status('Type your name so everyone knows it\'s you!'); return true;
  }
  setInterval(sendInput, 100); // heartbeat so a lost packet never leaves a button stuck
  setInterval(() => { if (role === 'player' && hello) send({ t: 'lag', at: performance.now() }); }, 1000); // there-and-back time, shown by the dot

  // Chopper: open the full game page as a rider (src/26-chopper.js), in this same tab
  function toChopper() {
    const q = new URLSearchParams({ room: JOIN_CODE, chopper: '1', name: myName() || 'Guest' });
    if (URLQ.get('peerhost')) { q.set('peerhost', URLQ.get('peerhost')); q.set('peerport', URLQ.get('peerport') || '9000'); }
    try { if (conn) conn.close(); } catch (e) {}
    location.href = location.pathname + '?' + q.toString();
  }
  $('pc-tochopper').onclick = toChopper;
  document.querySelectorAll('.pc-choice, #pc-justwatch').forEach(b => b.onclick = () => { if (b.dataset.role !== 'viewer' && needName()) return; if (b.dataset.role === 'chopper') { grabScreen(); toChopper(); return; } grabScreen(); role = b.dataset.role; hello = false; show(role); if (role === 'player') { goLandscape(); askSteer(); } status('Joining…'); sendJoin(); });
  $('pc-toplayer').onclick = () => { role = 'player'; hello = false; show('player'); goLandscape(); askSteer(); status('Joining as a player…'); send({ t: 'role', role, cid, name: myName() }); };
  document.querySelectorAll('.pc-cheer').forEach(b => b.onclick = () => { send({ t: 'cheer', e: b.dataset.e }); b.classList.add('pop'); setTimeout(() => b.classList.remove('pop'), 200); });
  document.querySelectorAll('.pc-power').forEach(b => b.onclick = () => { if (cool[b.dataset.k] > Date.now()) return; send({ t: 'power', k: b.dataset.k }); });
  // START is asked again until the big screen leaves the menu: a tap while this phone was reconnecting (the TV can
  // freeze for seconds while it builds a track) used to vanish. Repeats only answer a live 'state' message.
  let startUntil = 0, startSent = 0, startFrom = '', tvState = '';
  const sendStart = () => { startSent = Date.now(); send({ t: 'start' }); };
  $('pc-start').onclick = () => { grabScreen(); startUntil = Date.now() + 30000; startFrom = tvState; sendStart(); };
  $('pc-pause').onclick = () => send({ t: 'pause' });
  // live feedback (dev builds only): flag the moment on the TV, or send a note to the inbox
  const devPage = !URLQ.has('live') && (URLQ.has('dev') || location.hostname !== 'theisraelboyd-ai.github.io');
  document.querySelectorAll('.pc-devonly').forEach(b => { b.style.display = devPage ? '' : 'none'; b.style.padding = '10px 10px'; });
  $('pc-flag').onclick = () => send({ t: 'flag' });
  $('pc-note').onclick = () => { $('pc-notebox').style.display = 'flex'; $('pc-notetext').focus(); };
  $('pc-noteno').onclick = () => { $('pc-notebox').style.display = 'none'; };
  $('pc-notesend').onclick = () => { const t = $('pc-notetext').value.trim(); if (t) send({ t: 'note', text: t }); $('pc-notetext').value = ''; $('pc-notebox').style.display = 'none'; };

  function onData(m) {
    lastHeard = Date.now();
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') {
      hello = true; role = m.role; seated = role === 'player'; show(m.role);
      $('pc-who').textContent = m.name;
      document.body.style.setProperty('--car', m.css || '#7e57c2');
      status(m.note || (m.role === 'viewer' ? 'Watching – cheer or cause chaos!' : 'You\'re in!'));
    } else if (m.t === 'wait') { hello = true; seated = false; status('Match in progress – you\'ll drive in the next one'); }
    else if (m.t === 'full') { hello = true; role = 'viewer'; status('All four cars are taken – joining as a viewer'); sendJoin(); }
    else if (m.t === 'state') {
      tvState = m.s;
      if (m.s !== startFrom || Date.now() > startUntil) startUntil = 0; // it worked, or it's too late to surprise anyone
      else if (Date.now() - startSent > 1500) sendStart();
      if (role === 'player' && hello) {
        const labels = { menu: 'Start screen – press START when everyone\'s in', countdown: 'Get ready…', race: 'GO GO GO!', roundEnd: 'Round over', matchEnd: 'Match over – START to play again', paused: 'Paused' };
        if (Date.now() > sayUntil) status(!seated && m.s !== 'menu' && m.s !== 'matchEnd' ? 'Match in progress – you\'ll drive in the next one' : labels[m.s] || m.s); // no car yet: don't say GO
        if (seated && (m.s === 'race' || m.s === 'countdown')) $('pc-how').style.display = 'none'; // no time to choose: thumb steering
      }
      $('pc-start').style.display = (m.s === 'menu' || m.s === 'matchEnd') ? '' : 'none';
      if ($('pc-free')) $('pc-free').textContent = `${m.free} car${m.free === 1 ? '' : 's'} free · ${m.viewers} watching`;
    } else if (m.t === 'buzz') { try { navigator.vibrate && navigator.vibrate(m.ms); } catch (e) {} }
    else if (m.t === 'cool') {
      cool[m.k] = Date.now() + m.s * 1000;
    } else if (m.t === 'msg') status(m.text);
    else if (m.t === 'item') pad.setItem(m.icon, m.ammo, m.name, m.id);
    else if (m.t === 'lag') { const ms = Math.round(performance.now() - m.at); if (ms >= 0) $('pc-lag').textContent = ms + ' ms'; }
    else if (m.t === 'vote' || m.t === 'voteImg' || m.t === 'voteEnd') phoneVote(m, send); // Jo's tap-vote screen (src/25-vote.js)
    else if (m.t === 'kicked') { role = null; hello = seated = false; show('choose'); status('You were taken out of the car – choose again'); }
  }
  // power buttons count down while cooling
  setInterval(() => {
    document.querySelectorAll('.pc-power').forEach(b => {
      const left = Math.ceil((cool[b.dataset.k] - Date.now()) / 1000);
      b.classList.toggle('cooling', left > 0); b.querySelector('i').textContent = left > 0 ? left + 's' : 'ready';
    });
  }, 250);

  function connect() {
    lastTry = Date.now();
    try { if (conn) conn.close(); } catch (e) {}
    conn = peer.connect('doozie-' + JOIN_CODE, { serialization: 'json', reliable: true });
    conn.on('open', () => { lastHeard = Date.now(); send({ t: 'ping', cid }); if (!role) status('Connected – choose how to play'); sendJoin(); });
    conn.on('data', onData);
    conn.on('close', () => { if (Date.now() - lastTry > 1500) connect(); });
    conn.on('error', () => {});
  }
  // watchdog: the big screen talks every half second; if it goes quiet, reconnect
  setInterval(() => {
    const dot = $('pc-dot'), quiet = Date.now() - lastHeard;
    dot.className = conn && conn.open && quiet < 2000 ? 'ok' : quiet < 6000 ? 'warn' : 'bad';
    if (!peer || peer.destroyed) return;
    if (peer.disconnected) { try { peer.reconnect(); } catch (e) {} return; }
    // give a new link plenty of time to open (mobile data via a relay can take several seconds)
    if (peer.open && (!conn || !conn.open) && Date.now() - lastTry > 12000) { status('Still trying to reach the big screen…'); connect(); }
    else if (conn && conn.open && quiet > 6000 && Date.now() - lastTry > 6000) { status('Reconnecting…'); connect(); }
    else if (conn && conn.open && role && !hello && Date.now() - lastTry > 2500) { sendJoin(); lastTry = Date.now(); }
  }, 1000);

  if (!JOIN_CODE) { status('No room code – scan the QR code on the big screen'); return; }
  iceReady.then(() => {
  peer = new Peer(undefined, peerOptions());
  peer.on('open', () => connect());
  peer.on('error', e => {
    if (e.type === 'peer-unavailable') status(`Room ${JOIN_CODE} isn't open – keep the game showing on the big screen`);
    else status('Connection hiccup (' + e.type + ') – retrying…');
  });
  });
}

if (JOIN_CODE) { runController(); return; }
