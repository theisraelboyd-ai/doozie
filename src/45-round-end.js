// ---------- Don't make people watch computer cars (12-21) ----------
// Once every real player is knocked out, two evenly matched computer cars could race on for minutes (over
// 7 minutes on Volcano Run in the overnight checks) while everyone waited for the next round. Now the round
// is settled soon after: botsOnly seconds after the last player goes out, the computer car furthest back is
// knocked out, and so on until there's a winner. Matches with no players at all (demo) are left alone.
TUNING.ko.botsOnly = 6; TUNING_RANGES.ko.botsOnly = [0, 60, 1, 'Seconds of computer cars only before the round is settled (0 = off)'];
let botsT = 0;
const botsBaseTick = modesTick;
modesTick = function (dt, rdt) {
  const r = botsBaseTick.apply(this, arguments);
  if (state !== 'race' || respawnMode() || !(TUNING.ko.botsOnly > 0)) { botsT = 0; return r; }
  const act = activeCars(), on = act.filter(c => c.alive && !c.falling);
  if (!act.some(c => c.human) || on.some(c => c.human) || on.length < 2) { botsT = 0; return r; }
  botsT += dt;
  if (botsT >= TUNING.ko.botsOnly) { botsT = TUNING.ko.botsOnly - 1.5; knockOut(on.reduce((a, b) => (b.prog < a.prog ? b : a)), 'ran out of time'); } // the rest go 1.5 s apart
  return r;
};
