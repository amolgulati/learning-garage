// Remove this file when daily missions own the turn order.
let missionLast = false, turnNumber = 0;
const beginLesson = begin;
begin = function (activity) {
  // Reopening sound during warm-up retries the same turn.
  if (state !== 'warming') missionLast = ++turnNumber % 4 === 0;
  return beginLesson(activity);
};
function missionFinished() {
  dayDone();
}
function dayDone() {
  nextTurn();
}
function goHome() {
  turnNumber = 0;
  missionLast = false;
  enter('start');
}
