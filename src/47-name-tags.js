// ---------- Names over the cars (Quentin 12-22: "so the kids know who they are") ----------
// One small label per person driving (never the computer), pinned over their car on every screen: the TV, joined
// laptops and helicopter riders. Plain page elements, so they add nothing to what the graphics card draws.
TUNING.tags = { lift: 1.6, size: 34, min: 0.6, max: 1.15 };
TUNING_RANGES.tags = { lift: [0, 5, 0.1, 'Names: height over the car (m)'], size: [15, 80, 1, 'Names: size'], min: [0.3, 1, 0.05, 'Names: smallest'], max: [0.8, 2, 0.05, 'Names: biggest'] };
const nameTags = cars.map(() => document.getElementById('nameTags').appendChild(document.createElement('div')));
const ntV = new T.Vector3(), ntBox = new T.Box3();
function nameTagsTick() {
  const live = settings.tags && (state === 'countdown' || state === 'race' || state === 'roundEnd');
  if (live) camera.updateMatrixWorld();
  cars.forEach((c, i) => {
    const el = nameTags[i], g = c.mesh.group;
    let on = live && c.active && c.human && g.visible && !c.falling;
    if (on) {
      // how tall this body is, measured once per body
      if (c.mesh.tall == null) { ntBox.setFromObject(g.userData.body || g); c.mesh.tall = Math.max(1.5, Math.min(6, ntBox.max.y - g.position.y)); }
      ntV.set(g.position.x, g.position.y + c.mesh.tall + TUNING.tags.lift, g.position.z);
      const d = ntV.distanceTo(camera.position); ntV.project(camera);
      on = ntV.z < 1 && Math.abs(ntV.x) < 1.05 && Math.abs(ntV.y) < 1.1;
      if (on) {
        const k = Math.max(TUNING.tags.min, Math.min(TUNING.tags.max, TUNING.tags.size / d)) * Math.max(0.6, innerHeight / 1080);
        el.style.transform = `translate(${((ntV.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - ntV.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%) scale(${k.toFixed(3)})`;
      }
    }
    if (on && el.dataset.n !== c.color.name + c.color.css) { el.dataset.n = c.color.name + c.color.css; el.textContent = c.color.name; el.style.setProperty('--c', c.color.css); }
    if (el.style.display !== (on ? 'block' : 'none')) el.style.display = on ? 'block' : 'none';
  });
}
const ntBaseDraw = draw;
draw = function () { try { nameTagsTick(); } catch (e) { if (!nameTags.err) { nameTags.err = e; console.error('name tags:', e); } } return ntBaseDraw.apply(this, arguments); };
