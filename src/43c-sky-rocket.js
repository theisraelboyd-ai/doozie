// ---------- The mouse / spectator sky rocket gets a proper missile (Quentin 12-21: "mouse rocket is still an old
// triangle type... add a full missile, detailed missile to the mouse rocket, which will make it more fun") ----------
// The rocket the mouse player and spectators call down from the sky was a glowing cone. It is now a modelled
// missile in the same stylised look as the cars' missiles (white body, fins, a nose and band in the rocket's own
// colour: purple for the mouse, violet for phones), with a hot exhaust, a white smoke trail along its dive and a
// soft glow. Joined laptops build the same model. TUNING.fx.on = 0 (old effects) brings back the cone.
const SKY_ROCKET = { geo: {}, mat: new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.32 }), live: new Set() };
function skyRocketGeo(color) {
  if (SKY_ROCKET.geo[color]) return SKY_ROCKET.geo[color];
  const s = 2.1, X = Math.PI / 2, parts = [
    [new T.CylinderGeometry(0.1 * s, 0.1 * s, 1.1 * s, 16), 0xf4f4f0, [0, 0, 0], [1, 1, 1], [X, 0, 0]],
    [new T.ConeGeometry(0.1 * s, 0.34 * s, 16), color, [0, 0, 0.72 * s], [1, 1, 1], [X, 0, 0]],
    [new T.CylinderGeometry(0.103 * s, 0.103 * s, 0.1 * s, 16), color, [0, 0, 0.3 * s], [1, 1, 1], [X, 0, 0]],
    [new T.CylinderGeometry(0.103 * s, 0.103 * s, 0.04 * s, 16), 0x2a2d31, [0, 0, -0.1 * s], [1, 1, 1], [X, 0, 0]],
    [new T.CylinderGeometry(0.075 * s, 0.09 * s, 0.12 * s, 14), 0x3a3e44, [0, 0, -0.6 * s], [1, 1, 1], [X, 0, 0]], // nozzle
  ];
  for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + Math.PI / 4; parts.push([new T.BoxGeometry(0.022 * s, 0.36 * s, 0.28 * s), 0x2a2d31, [Math.sin(a) * 0.15 * s, Math.cos(a) * 0.15 * s, -0.42 * s], [1, 1, 1], [0, 0, -a]]); }
  for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2; parts.push([new T.BoxGeometry(0.016 * s, 0.12 * s, 0.16 * s), color, [Math.sin(a) * 0.11 * s, Math.cos(a) * 0.11 * s, 0.2 * s], [1, 1, 1], [0, 0, -a]]); } // small canards
  return (SKY_ROCKET.geo[color] = lookGeo(parts));
}
function skyRocketDress(m, color, glow) { // turn a cone rocket mesh into the missile (keeps the mesh, so the net id stays)
  if (!fxStyled() || !m || m.userData.skyRocket) return m;
  m.geometry = skyRocketGeo(color); m.material = SKY_ROCKET.mat; m.userData.skyRocket = { glow };
  const hot = new T.Mesh(new T.SphereGeometry(0.22, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.1, 1.3) })); hot.position.z = -1.38; m.add(hot);
  SKY_ROCKET.live.add(m); return m;
}
const _srkSpawn = spawnRocket;
spawnRocket = function (target, point, byGun, color = 0xab47bc, glow = 0xd500f9) {
  const r = _srkSpawn.apply(this, arguments), q = rockets[rockets.length - 1];
  if (q) skyRocketDress(q.m, color, glow);
  return r;
};
const _srkNet = makeNetObj;
makeNetObj = function (rec) {
  const o = _srkNet.apply(this, arguments), [kind, a, b] = String(rec).split(':');
  if (kind === 'rocket') skyRocketDress(o, Number(a), Number(b));
  return o;
};
// exhaust, smoke and a coloured glow along the dive (the host's rockets and a laptop's copies alike)
const _srkF = new T.Vector3(), _srkB = new T.Vector3();
function skyRocketFx(dt) {
  if (dt <= 0 || !fxStyled()) return;
  for (const m of SKY_ROCKET.live) {
    if (!m.parent) { SKY_ROCKET.live.delete(m); continue; }
    m.getWorldDirection(_srkF); // lookAt points +z at the target
    const prev = m.userData.srkPrev || m.position.clone(); m.userData.srkPrev = m.position.clone();
    const back = _srkB.copy(m.position).addScaledVector(_srkF, -1.45), glow = m.userData.skyRocket.glow;
    fxEmit({ add: true, kind: 'glow', x: back.x, y: back.y, z: back.z, life: dt * 1.6, s0: fxR(1.6, 2.4), s1: 1.4, c0: 0xffe8b0, c1: 0xff7a20 });
    fxEmit({ add: true, kind: 'glow', x: back.x, y: back.y, z: back.z, life: dt * 2, s0: 3.2, s1: 2.2, c0: glow, c1: glow, a0: 0.35 });
    const d = prev.distanceTo(m.position), n = Math.min(30, Math.ceil(d / 0.5 / Math.max(0.3, TUNING.fx.amount)));
    if (TUNING.fx.smoke > 0) for (let i = 1; i <= n; i++) {
      const u = i / n;
      fxEmit({ kind: 'puff', x: prev.x + (m.position.x - prev.x) * u - _srkF.x * 1.5, y: prev.y + (m.position.y - prev.y) * u - _srkF.y * 1.5, z: prev.z + (m.position.z - prev.z) * u - _srkF.z * 1.5,
        vx: fxR(-0.4, 0.4), vy: fxR(-0.1, 0.6), vz: fxR(-0.4, 0.4), drag: 0.3, life: fxR(0.5, 0.8) * TUNING.fx.smoke, s0: 0.7, s1: 1.8, c0: 0xffffff, c1: 0xeef2f8, a0: 0.42 });
    }
  }
}
let _srkLast = performance.now();
const _srkDraw = draw;
draw = function () { const now = performance.now(), dt = Math.min(0.1, (now - _srkLast) / 1000); _srkLast = now; try { skyRocketFx(dt); } catch (e) {} return _srkDraw.apply(this, arguments); };
window.__skyRocket = Object.assign(SKY_ROCKET, { make: (c = 0xab47bc, g = 0xd500f9) => skyRocketDress(new T.Mesh(), c, g) });
