// ---------- Don't make people watch computer cars (12-21) ----------
// Once every real player is knocked out, two evenly matched computer cars could race on for minutes (over
// 7 minutes on Volcano Run in the overnight checks) while everyone waited for the next round. Now the round
// is settled soon after: botsOnly seconds after the last player goes out, the computer car furthest back is
// knocked out, and so on until there's a winner. Matches with no players at all (demo) are left alone.
TUNING.ko.botsOnly = 10; TUNING_RANGES.ko.botsOnly = [0, 60, 1, 'Seconds of computer cars only before the round is settled (0 = off)'];
let botsT = 0;
const botsBaseTick = modesTick;
modesTick = function (dt, rdt) {
  const r = botsBaseTick.apply(this, arguments);
  if (state !== 'race' || respawnMode() || !(TUNING.ko.botsOnly > 0)) { botsT = 0; return r; }
  const act = activeCars(), on = act.filter(c => c.alive && !c.falling);
  if (!act.some(c => c.human) || on.some(c => c.human) || on.length < 2) { botsT = 0; return r; }
  botsT += dt;
  // (Quentin 12-22 12:04: picking them off one by one, 1.5 s apart, looked like a bug: "one player gets knocked out
  // from behind, and then the third... quicker, and then the second... even quicker still... within 10 meters of
  // first place") now the round is called in one go, with a message: the leader wins it
  if (botsT >= TUNING.ko.botsOnly) {
    botsT = 0; const lead = on.reduce((a, b) => (b.prog > a.prog ? b : a));
    if (typeof toast === 'function') toast('⏱ Computer cars only: round to the leader');
    for (const c of on) { if (c !== lead && state === 'race') knockOut(c, 'ran out of time'); }
  }
  return r;
};
