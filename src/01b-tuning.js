// ---------- Shared tuning table ----------
// One place for the numbers that set how the game feels, so the Feel Lab / dev menu can
// change them live. Each lane adds its own section (TUNING.camera, TUNING.car, ...),
// usually from its own file. Declare TUNING and TUNING_RANGES here only: the game is one scope.
//   TUNING.<section>.<key>        = number, read live by the game every frame
//   TUNING_RANGES.<section>.<key> = [min, max, step, 'plain-English label'] for sliders
const TUNING = {};
const TUNING_RANGES = {};
