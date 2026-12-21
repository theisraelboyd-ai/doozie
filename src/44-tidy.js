// ---------- Tidy up between matches (12-21) ----------
// Weapon pick-ups, hiding-place props, mines and roof weapons are built fresh each round and simply taken out of
// the scene when they're done with, so their shapes stayed on the graphics card: about 60-100 more after every
// match, all day long. When a new match starts, every shape that has been drawn but isn't in the scene any more
// is let go. Nothing breaks if one is needed again: three.js just sends it over again.
const TIDY = { live: new Set(), freed: 0 };
{
  const G = T.BufferGeometry.prototype, add = G.addEventListener, off = G.dispose; // three.js listens for 'dispose' on each shape it sends to the card
  G.addEventListener = function (type) { if (type === 'dispose') TIDY.live.add(this); return add.apply(this, arguments); };
  G.dispose = function () { TIDY.live.delete(this); return off.apply(this, arguments); };
}
function tidyShapes() {
  const used = new Set(); scene.traverse(o => { if (o.geometry) used.add(o.geometry); });
  let n = 0; for (const g of [...TIDY.live]) if (!used.has(g)) { g.dispose(); n++; }
  TIDY.freed += n; return n;
}
const tidyBaseRound = newRound;
newRound = function () { if (roundNo === 0 && !netClient) { try { tidyShapes(); } catch (e) { console.warn('tidy:', e); } } return tidyBaseRound.apply(this, arguments); };
window.__tidy = { TIDY, tidyShapes };
