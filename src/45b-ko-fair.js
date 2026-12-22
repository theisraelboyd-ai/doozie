// ---------- Knock-outs: never right behind the leader (12-22) ----------
// (Quentin 12-22: "the players are dying much quicker, within maybe 10-20 meters from the leader"; then "it's a
// global problem") The 'dropped too far back' rule counts road behind the leader (c.prog). Shortcuts and split
// roads (the beach roof routes and berm, the Dunes pyramid lanes and camel cut, the Forest oak) cut across bends,
// so a leader on one counts as far ahead of cars really only a short way behind. On every track now:
//   - a car within TUNING.ko.near metres of the leader can't be knocked out at all;
//   - where the road count runs well past the real distance, the 'too far back' rule goes by the real distance.
// The knock-out check in the main loop runs straight after updateCamera each frame, so this sits on its end.
TUNING.ko.near = 30; TUNING_RANGES.ko.near = [0, 80, 1, 'Never out this close to the leader (m)'];
function koFair() {
  if (state !== 'race' || netClient || respawnMode()) return;
  const racing = activeCars().filter(c => c.alive && !c.falling); if (racing.length < 2) return;
  const lead = racing.reduce((a, b) => (b.prog > a.prog ? b : a)), KO = TUNING.ko;
  for (const c of racing) {
    if (c === lead) continue;
    const dist = Math.hypot(lead.pos.x - c.pos.x, lead.pos.z - c.pos.z), road = (lead.prog - c.prog) * SPACING;
    if (dist < KO.near) c.off = Math.min(c.off || 0, -0.05); // right behind the leader: always in the race
    else if (road > dist + 15 && dist < KO.maxGap) c.gapT = 0; // the road count is unfair (a shortcut): go by the real distance
  }
}
{ const kfBaseUpdateCamera = updateCamera; updateCamera = function (dt) { kfBaseUpdateCamera(dt); koFair(); }; }
window.__koFair = { koFair };
