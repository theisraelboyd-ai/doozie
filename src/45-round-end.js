// ---------- Don't make people watch computer cars (12-21) ----------
// Once every real player is knocked out, two evenly matched computer cars could race on for minutes (over
// 7 minutes on Volcano Run in the overnight checks) while everyone waited for the next round. Now the round
// is settled soon after: botsOnly seconds after the last player goes out, the computer car furthest back is
// knocked out, and so on until there's a winner. Matches with no players at all (demo) are left alone.
TUNING.ko.botsOnly = 10; TUNING_RANGES.ko.botsOnly = [0, 60, 1, 'Seconds of computer cars only before the round is settled (0 = off)'];
// A car on Autopilot (46-easy-driving.js) never drops off the picture, so two cars could ride round together for
// good: a Sunfall Dunes round was still going after 15 minutes (12-22) while the players already out just watched.
// While an autopilot car is still in, the round is called for the leader after autoMax seconds, with a warning first.
TUNING.ko.autoMax = 120; TUNING_RANGES.ko.autoMax = [0, 600, 10, 'Longest round with an Autopilot car still in (s, 0 = no limit)'];
TUNING.ko.autoWarn = 15; TUNING_RANGES.ko.autoWarn = [0, 60, 5, 'Autopilot rounds: warning before the end (s)'];
let botsT = 0, autoWarned = false;
// the leader wins the round (in Teams, their side does)
function callRound(on, msg) {
  const lead = on.reduce((a, b) => (b.prog > a.prog ? b : a)), mate = c => settings.mode === 'teams' && teamOf(c) === teamOf(lead);
  if (typeof toast === 'function') toast(msg);
  for (const c of on) if (c !== lead && !mate(c) && state === 'race') { c.saves = 0; knockOut(c, 'ran out of time'); } // (saves: no rescue this time)
}
function autoRoundTick(on) {
  const left = TUNING.ko.autoMax - raceT;
  if (!(TUNING.ko.autoMax > 0) || on.length < 2 || !on.some(c => c.human && settings.helpOf && settings.helpOf[c.i] === 'auto')) { autoWarned = false; return; }
  if (left > TUNING.ko.autoWarn) { autoWarned = false; return; }
  if (!autoWarned) { autoWarned = true; const s = Math.max(1, Math.ceil(left)); if (left > 1 && typeof toast === 'function') toast(`⏱ ${s} seconds left: the leader wins the round`); }
  if (left <= 0) callRound(on, '⏱ Time! Round to the leader');
}
const botsBaseTick = modesTick;
modesTick = function (dt, rdt) {
  const r = botsBaseTick.apply(this, arguments);
  if (state !== 'race' || respawnMode()) { botsT = 0; autoWarned = false; return r; }
  const act = activeCars(), on = act.filter(c => c.alive && !c.falling);
  autoRoundTick(on); if (state !== 'race') { botsT = 0; return r; }
  if (!(TUNING.ko.botsOnly > 0) || !act.some(c => c.human) || on.some(c => c.human) || on.length < 2) { botsT = 0; return r; }
  botsT += dt;
  // (Quentin 12-22 12:04: picking them off one by one, 1.5 s apart, looked like a bug: "one player gets knocked out
  // from behind, and then the third... quicker, and then the second... even quicker still... within 10 meters of
  // first place") now the round is called in one go, with a message: the leader wins it
  if (botsT >= TUNING.ko.botsOnly) {
    botsT = 0; callRound(on, '⏱ Computer cars only: round to the leader');
  }
  return r;
};
