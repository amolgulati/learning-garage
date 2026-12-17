const main = document.querySelector('main');
const controls = Object.fromEntries([...document.querySelectorAll('button')].map((b) => [b.id, b]));
const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
const bounds = {},
  choices = {};
let lastStill = '';
let state = 'loading',
  pressed = '',
  start = 0,
  duration = 0,
  retry = false;
let crashed = false,
  landed = false,
  talking = false;
function clock() {
  return audio ? audio.currentTime : performance.now() / 1000;
}
function resize() {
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
  const s = Math.min(H / 744, 1.12);
  bounds.mainAction = [640, H - 85, 376, 118];
  bounds.speaker = [114, H * 0.37, 117, 117];
  bounds.left = [399, H * 0.728, 400 * s, 310 * s];
  bounds.right = [881, H * 0.728, 400 * s, 310 * s];
  for (const id in controls) place(controls[id], bounds[id]);
  stadium();
}
const buttons = { start: 'Start', ready: 'Launch', end: 'Replay' };
function enter(next, clip) {
  state = next;
  duration = clip ? speak(clip) : 0;
  start = clock();
  const picking = ['ask', 'retry', 'guide', 'repeating'].includes(next);
  const label = buttons[next];
  controls.mainAction.hidden = !label;
  if (label) controls.mainAction.setAttribute('aria-label', label);
  controls.speaker.hidden = !picking;
  for (const id of ['left', 'right']) {
    controls[id].hidden = !picking;
    controls[id].disabled = next === 'guide' && choices[id] === 'sock';
    controls[id].setAttribute('aria-label', choices[id] || '');
  }
}
async function begin() {
  retry = false;
  choices.left = Math.random() < 0.5 ? 'sun' : 'sock';
  choices.right = choices.left === 'sun' ? 'sock' : 'sun';
  enter('warming');
  if (!audio) await unlock();
  enter('intro', 'intro');
}
function activate(id) {
  if (audio && audio.state !== 'running') audio.resume();
  if (id === 'mainAction') {
    if (state === 'start' || state === 'end') begin();
    else if (state === 'ready') {
      crashed = landed = talking = false;
      enter('race');
      rev();
    }
  } else if (id === 'speaker') {
    if (state === 'guide') enter('guide', 'guide');
    else enter('repeating', 'ask');
  } else if (choices[id] === 'sun') {
    enter('open', 'success');
    effect('sine', 430, 1100, 0.25, 0.085);
  } else {
    enter(retry ? 'hint' : 'help', retry ? 'hint' : 'help');
  }
}
for (const [id, el] of Object.entries(controls)) {
  el.addEventListener('click', () => {
    if (!el.hidden && !el.disabled) activate(id);
  });
  el.addEventListener('pointerdown', () => {
    pressed = id;
  });
}
for (const event of ['pointerup', 'pointercancel', 'blur'])
  window.addEventListener(event, () => {
    pressed = '';
  });
document.addEventListener('visibilitychange', () => {
  if (!audio) return;
  if (document.hidden) audio.suspend();
  else audio.resume();
});
document.addEventListener('pointerdown', () => {
  if (audio && audio.state !== 'running') audio.resume();
});
function advance(t) {
  if (state === 'race') {
    if (t >= crash && !crashed) {
      crashed = true;
      smash();
    }
    if (t >= landing && !landed) {
      landed = true;
      effect('sine', 145, 29, 0.63, 0.38);
    }
    if (t >= landing + 0.32 && !talking) {
      talking = true;
      speak('goo');
    }
    if (t > 6.57) {
      enter('end');
      chime([523, 659, 784, 1047]);
    }
    return;
  }
  if (t < duration) return;
  switch (state) {
    case 'intro':
      enter('ask', 'ask');
      break;
    case 'help':
    case 'hint':
      enter('blend', 'slow');
      break;
    case 'blend':
      enter('natural', 'sun');
      break;
    case 'natural':
      if (retry) enter('guide', 'guide');
      else {
        retry = true;
        enter('retry', 'again');
      }
      break;
    case 'repeating':
      enter(retry ? 'retry' : 'ask');
      break;
    case 'open':
      enter('ready');
      chime([523, 784]);
      break;
  }
}
function frame() {
  advance(clock() - start);
  const t = Math.max(0, clock() - start);
  // Avoid repainting a still lesson on every display refresh.
  const still =
    ['ask', 'help', 'hint', 'natural', 'retry', 'repeating'].includes(state) && !(t > 13 && t < 15);
  const key = still ? state + pressed : '';
  if (key && lastStill === key) {
    requestAnimationFrame(frame);
    return;
  }
  lastStill = key;
  if (['start', 'intro', 'warming'].includes(state)) opening(quiet ? 0 : performance.now() / 1000);
  else if (['ready', 'race', 'end'].includes(state)) race(state === 'ready' ? 0 : state === 'end' ? 7 : t);
  else lesson(t);
  requestAnimationFrame(frame);
}
Promise.all(
  Object.keys(images).map(async (id) => {
    const img = (art[id] = new Image());
    img.src = 'data:image/webp;base64,' + images[id];
    await img.decode();
  }),
).then(() => {
  new ResizeObserver(resize).observe(main);
  resize();
  enter('start');
  frame();
});
