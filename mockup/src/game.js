const main = document.querySelector('main');
const controls = Object.fromEntries([...document.querySelectorAll('button')].map((b) => [b.id, b]));
const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
const bounds = {};
let turn, pointer;
const fingers = new Set();
const pending = [];
let lastStill = '', pressed = '', released = '';
let state = 'loading', start = 0, duration = 0;
let crashed = false,
  landed = false,
  talking = false;
// Set while the game waits for a tap to carry on after sound or loading trouble.
let onResume = null,
  entryClip,
  heard = 0,
  stalled = 0,
  lastFrame = 0;
function clock() {
  return audio ? audio.currentTime : performance.now() / 1000;
}
function resize() {
  cancelPointer();
  lastStill = '';
  const { width, height } = main.getBoundingClientRect();
  H = Math.max(688, Math.min(990, (W * height) / width));
  const ratio = Math.min(width / W, height / H);
  scale = Math.min(2, ratio * devicePixelRatio);
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  c.setTransform(scale, 0, 0, scale, 0, 0);
  const left = (width - W * ratio) / 2,
    top = (height - H * ratio) / 2;
  function place(el, [x, y, w, h]) {
    Object.assign(el.style, {
      left: left + ratio * (x - w / 2) + 'px',
      top: top + ratio * (y - h / 2) + 'px',
      width: w * ratio + 'px',
      height: h * ratio + 'px',
    });
  }
  place(canvas, [640, H / 2, W, H]);
  bounds.mainAction = [640, H - 85, 376, 118];
  bounds.garage = [930, H - 85, 118, 118];
  bounds.grownups = [1216, 64, 84, 84];
  bounds.skip = [640, H / 2, W, H];
  bounds.resume = [640, H / 2, W, H];
  bounds.home = [100, H - 85, 110, 110];
  bounds.speaker = [94, H * 0.38, 117, 117];
  bounds.clue = [94, H * 0.58, 117, 117];
  turn?.layout?.();
  for (const id in controls) if (bounds[id]) place(controls[id], bounds[id]);
  paintArena();
}
const buttons = { start: 'Play', ready: 'Launch', end: 'Next' };
function enter(next, clip) {
  // An automatic hint offer belongs to the same wait for an answer.
  if (next !== 'offer' && clip !== 'bulb') countTime();
  if (['hint', 'help', 'miss', 'stretch', 'recount', 'guide', 'block', 'word'].includes(next)) rememberTurn();
  cancelPointer();
  pending.length = 0;
  state = next;
  entryClip = clip;
  onResume = null;
  stalled = 0;
  for (const el of Object.values(controls)) el.hidden = true;
  if (next === 'start' || next === 'warming') resize();
  lastStill = '';
  duration = clip ? speak(clip) : 0;
  start = clock();
  const home = next === 'start';
  const label = home && dayFinished() ? 'Garage' : buttons[next];
  controls.garage.hidden = !home || dayFinished();
  controls.grownups.hidden = !home;
  controls.skip.hidden = next !== 'scene';
  holding = 0;
  controls.home.hidden = next !== 'end';
  controls.mainAction.hidden = !label;
  if (label) controls.mainAction.setAttribute('aria-label', label);
  document.querySelector('#status').textContent = '';
  if (inLesson()) turn.controls();
}
function inLesson() {
  return turn && !['start', 'warming', 'scene', 'race', 'end'].includes(state);
}
// The lesson is spoken, so nothing starts without its voices.
async function whenReady(action) {
  const owner = progress;
  enter('warming');
  if ((!audio || Object.keys(clips).length < Object.keys(speech).length) && !(await unlock())) {
    if (owner === progress) pause(() => whenReady(action));
    return;
  }
  if (owner === progress) action();
}
function begin(activity) {
  turn = activity;
  whenReady(() => activity.begin());
}
async function ready() {
  // A frame can revisit the end of the answer while the save is waiting for another tab.
  if (!currentPlan) return;
  const owner = progress;
  turnSolved();
  await saving;
  if (progress !== owner) return;
  enter('ready');
  chime([523, 784]);
}
function launch() {
  if (missionLast) showdown();
  else {
    startRace(true);
    // A little cheering from the robot, but not every time.
    if (progress.mission.turns % 3 === 2) speak('keepGoing');
  }
}
// An ordinary stunt is over. The mission carries on by itself.
function finish() {
  nextTurn();
}
// One large button for any trouble. It never counts as a try or a hint.
function pause(action) {
  countTime();
  cancelPointer();
  pending.length = 0;
  onResume = action;
  if (voice) voice.stop();
  voice = null;
  lastStill = '';
  for (const el of Object.values(controls)) el.hidden = el !== controls.resume;
  document.querySelector('#status').textContent = 'Paused';
}
function recover() {
  // A stalled context may never restart, so make a new one inside this tap and repeat the step.
  try {
    openAudio();
  } catch (error) {
    console.warn('Sound unavailable', error.message);
    pause(recover);
    return;
  }
  if (state === 'race') startRace(ordinary);
  else if (state === 'scene' || !turn?.recover?.()) enter(state, entryClip);
}
// Safari can report a running context whose clock has stopped. Every timed step waits on that clock.
function watchAudio() {
  const now = performance.now() / 1000,
    gap = Math.min(0.1, now - lastFrame);
  lastFrame = now;
  if (!audio || onResume || document.hidden || ['start', 'warming'].includes(state)) return;
  if (audio.currentTime !== heard) stalled = 0;
  else stalled += gap;
  heard = audio.currentTime;
  if (stalled > 0.1 || audio.state !== 'running') {
    pending.length = 0;
    if (pointer) cancelPointer();
  }
  if (stalled > 1.5) pause(recover);
}
function drawPaused() {
  if (state === 'mystery') rect(0, 0, W, H, '#3341b8');
  else background();
  rect(0, 0, W, H, '#101d50b0');
  const x = 640, y = H / 2 + (pressed === 'resume' ? 8 : 0);
  oval(x, y + 10, 150, 150, navy);
  oval(x, y, 150, 150, navy);
  oval(x, y, 138, 138, gradient(y - 138, 276, '#fff76b', '#ffce13', '#ff9611'));
  poly(navy, x - 42, y - 70, x + 78, y, x - 42, y + 70);
}
// A running context can have a frozen clock. Only commit lesson input after a
// fresh audio tick. Changing steps or pausing discards any outstanding actions.
function submit(action) {
  if (onResume || document.hidden || audio.state !== 'running' || stalled > 0.1) return;
  pending.push({ at: clock(), action });
}
function activate(id) {
  if (id === 'resume') {
    const action = onResume;
    onResume = null;
    controls.resume.hidden = true;
    action();
  } else if (id === 'garage') openGarage();
  else if (id === 'grownups') return;
  else if (id === 'skip') submit(nextScene);
  else if (id === 'home') submit(() => {
    if (turn?.home) return turn.home();
    if (voice) voice.stop();
    goHome();
  });
  else if (id === 'mainAction') {
    if (state === 'start') {
      openDay();
      dayFinished() ? openGarage() : startMission();
    } else if (state === 'end') submit(nextTurn);
    else if (state === 'ready') submit(launch);
  } else submit(() => {
    if (!controls[id].hidden && !controls[id].disabled) turn.activate(id);
  });
}

function cancelPointer() {
  pointer?.drag?.cancel();
  pointer = null;
  pressed = released = lastStill = '';
}
function point(event) {
  const box = canvas.getBoundingClientRect();
  return [(event.clientX - box.left) * W / box.width, (event.clientY - box.top) * H / box.height];
}
function inside([cx, cy, w, h], x, y) {
  return Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2;
}
// Let a small finger land a little outside a picture it wants to drag.
function near([cx, cy, w, h], x, y) {
  return inside([cx, cy, w * 1.4, h * 1.4], x, y);
}
function playing() {
  return inLesson() && !onResume && !document.hidden && audio.state === 'running' && stalled <= 0.1;
}
// A tap or key that finds the sound stopped only restarts it. Nothing else may come
// of that gesture, even if the sound is back before the finger or key lifts.
function onlyWakes() {
  const stopped = audio && !onResume && !['start', 'warming', 'loading'].includes(state)
    && (audio.state !== 'running' || stalled > 0.1);
  wakeAudio();
  return stopped;
}
window.addEventListener('pointerdown', (event) => {
  if (!report.hidden) return;
  const waking = onlyWakes();
  fingers.add(event.pointerId);
  cancelPointer();
  // With nothing pressed, the click that follows has no match and is ignored.
  if (waking || fingers.size !== 1 || !event.isPrimary || event.button !== 0) return;
  const [x, y] = point(event);
  const id = event.target.id;
  if (controls[id] && !controls[id].disabled) pressed = id;
  if (pressed === 'grownups') holdGrownups();
  const drag = (event.target === canvas || id === 'ride' || blobs.includes(id)) && playing()
    ? turn.drag?.(x, y) : null;
  if (drag) pressed = ''; // The drag handles a tap too. Ignore the following click.
  if (drag && event.isTrusted) canvas.setPointerCapture(event.pointerId);
  pointer = { id: event.pointerId, x, y, drag };
});
function movePointer(event) {
  if (pointer?.id !== event.pointerId) return;
  const [x, y] = point(event);
  const dx = x - pointer.x, dy = y - pointer.y;
  if (pointer.drag) {
    if (!playing()) return cancelPointer();
    pointer.drag.move(dx, dy);
    lastStill = '';
  } else if (Math.hypot(dx, dy) > 24) pressed = '';
}
window.addEventListener('pointermove', movePointer);
window.addEventListener('pointerup', (event) => {
  fingers.delete(event.pointerId);
  movePointer(event);
  if (pointer?.id !== event.pointerId) return;
  const { drag } = pointer;
  pointer = null;
  released = pressed;
  pressed = '';
  if (drag) drag.end();
});
window.addEventListener('pointercancel', (event) => {
  fingers.delete(event.pointerId);
  cancelPointer();
});
canvas.addEventListener('lostpointercapture', (event) => {
  if (pointer?.id === event.pointerId) cancelPointer();
});
function blurGame() {
  fingers.clear();
  wakingKeys.clear();
  cancelPointer();
  pending.length = 0;
}
window.addEventListener('blur', blurGame);
window.addEventListener('resize', cancelPointer);
for (const [id, el] of Object.entries(controls)) {
  el.addEventListener('click', (event) => {
    // Native keyboard and accessibility clicks have no pointer tap to match.
    if (el.hidden || el.disabled || fingers.size || (event.detail && released !== id)) return;
    released = '';
    // Holding needs a pointer. Keyboards and screen readers open the question directly.
    if (id === 'grownups' && !event.detail) return askGrownUp();
    activate(id);
  });
}
// A long press opens the grown-up page. Lifting or sliding off early cancels it.
function holdGrownups() {
  const at = holding = performance.now();
  setTimeout(() => {
    if (holding !== at || pressed !== 'grownups' || state !== 'start') return;
    cancelPointer();
    fingers.clear();
    holding = 0;
    askGrownUp();
  }, holdTime);
}
window.addEventListener('pointerup', () => (holding = 0));
window.addEventListener('pointercancel', () => (holding = 0));
const wakingKeys = new Set();
window.addEventListener('keydown', (event) => {
  if (!report.hidden) return;
  const presses = event.key === 'Enter' || event.key === ' ';
  if (onlyWakes() && (presses || inLesson() && turn.keys?.(event.key))) wakingKeys.add(event.key);
  // Holding a key never presses a button again, whatever happened since it went down.
  if (wakingKeys.has(event.key) || (presses && event.repeat)) return event.preventDefault();
  if (event.altKey || event.ctrlKey || event.metaKey || !inLesson() || onResume) return;
  const action = turn.keys?.(event.key);
  if (!action) return;
  // Suppress the synthetic Space click even when a different button has focus.
  event.preventDefault();
  if (!event.repeat && !fingers.size) submit(action);
});
window.addEventListener('keyup', (event) => {
  // Buttons act on Space when it lifts.
  if (wakingKeys.delete(event.key)) event.preventDefault();
});
window.addEventListener('focus', checkStorage);
document.addEventListener('visibilitychange', () => {
  blurGame();
  // Another tab may have saved meanwhile. Not every browser sends the storage event.
  if (!document.hidden) checkStorage();
  if (!document.hidden && state === 'start' && openDay()) enter('start');
  if (!audio) return;
  if (document.hidden) audio.suspend();
  else wakeAudio();
});
function advance(t) {
  if (state === 'race') advanceRace(t);
  else if (state === 'scene') {
    if (sceneDone(t)) nextScene();
  } else if (inLesson() && state !== 'ready' && t >= duration) turn.advance(t);
}
function frame() {
  watchAudio();
  // A failed start stays in 'loading' until the reload replaces the page.
  if (onResume || state === 'loading') {
    const key = 'paused' + pressed;
    if (lastStill !== key) drawPaused();
    lastStill = key;
    requestAnimationFrame(frame);
    return;
  }
  while (pending.length && clock() > pending[0].at) {
    countTime();
    pending.shift().action();
  }
  advance(clock() - start);
  const t = Math.max(0, clock() - start);
  // Avoid repainting a still lesson on every display refresh.
  const still = inLesson() && turn.still?.(t);
  const key = still ? state + pressed : '';
  // Hold the last race frame while the new prize is being saved.
  if ((state === 'race' && dayFinished()) || (key && lastStill === key)) {
    requestAnimationFrame(frame);
    return;
  }
  lastStill = key;
  if (state === 'scene') drawScene(t);
  else if (state === 'start') drawHome(quiet ? 0 : performance.now() / 1000);
  else if (state === 'warming') opening(quiet ? 0 : performance.now() / 1000);
  else if (state === 'race' || state === 'end') {
    race(t, { ordinary });
    machineBar(640, 52, 420);
  }
  else turn.draw(t);
  requestAnimationFrame(frame);
}
within(20, Promise.all(
  Object.keys(images).map(async (id) => {
    const img = (art[id] = new Image());
    img.src = 'data:image/webp;base64,' + images[id];
    await img.decode();
  }),
)).then(
  () => {
    loadProgress();
    enter('start');
  },
  (error) => {
    console.warn('Pictures unavailable', error.message);
    pause(() => location.reload());
  },
).then(() => {
  new ResizeObserver(resize).observe(main);
  resize();
  frame();
});
