const choices = {};
let retry, guideAfterModel, aim, pull, shot;
const gates = ['left', 'right'];
const throwTime = 0.34;
// Both reading activities share aim, pointer capture, flight and interruption rules.
const slingPlay = {
  keys(key) {
    if (controls.left.hidden) return;
    const three = this.targets.length === 3;
    if (key === 'ArrowLeft' || key === 'ArrowRight' || (three && key === 'ArrowUp')) return () => {
      let id = key === 'ArrowLeft' ? 'left' : key === 'ArrowRight' ? 'right' : 'middle';
      // The first horizontal arrow picks a side. Step through the middle to change sides.
      if (three && aim && aim !== 'middle' && aim !== id) id = 'middle';
      if (controls[id].disabled) return;
      aim = id;
      controls[id].focus({ preventScroll: true });
      lastStill = '';
    };
    if (key === ' ') return () => {
      const focused = document.activeElement.id;
      fling(aim || (this.targets.includes(focused) && focused));
    };
  },
  drag(x, y) {
    if (controls.left.hidden || !near(bounds.tire, x, y)) return;
    aim = null;
    const three = this.targets.length === 3;
    return {
      move(dx, dy) {
        const distance = Math.hypot(dx, dy);
        const scale = Math.min(1, 55 / (distance || 1));
        // A sideways push can drift down a little without reversing its aim.
        const pullback = dy > Math.abs(dx) / 3;
        const id = (pullback ? -dx : dx) < 0 ? 'left' : 'right';
        // A vertical push or pull aims at the middle block, or neither picture.
        const vertical = three ? Math.abs(dx) <= Math.abs(dy) * 0.45 : Math.abs(dx) < 12;
        const target = vertical ? (three ? 'middle' : null) : id;
        aim = distance >= 35 && target && !controls[target].disabled ? target : null;
        pull = { dx: dx * scale, dy: dy * scale };
      },
      cancel() {
        aim = pull = null;
      },
      end() {
        const target = aim, from = pull;
        this.cancel();
        if (target) submit(() => fling(target, from));
      },
    };
  },
  recover() {
    if (state !== 'throwing') return false;
    // An interrupted flight never landed. Return the tire and repeat the prompt.
    enter(shot.previous, this.prompt);
    return true;
  },
  advance(t) {
    if (pointer && !controls.left.hidden) return;
    if (state !== 'throwing') this.advanceLesson(t);
    else if (t >= throwTime) this.land(shot.id);
  },
};

const reading = {
  ...slingPlay,
  targets: gates,
  land: landTire,
  subject: 'reading',
  begin() {
    retry = guideAfterModel = false;
    aim = pull = shot = null;
    choices.left = Math.random() < 0.5 ? this.word : this.other;
    choices.right = choices.left === this.word ? this.other : this.word;
    enter(this.intro, this.intro);
  },
  layout() {
    const w = Math.min(312, H * 0.36);
    bounds.left = [350, H * 0.605, w, w * 0.775];
    bounds.right = [930, H * 0.605, w, w * 0.775];
    bounds.tire = [640, H * 0.82, 132, 132];
  },
  controls() {
    if (!['ask', 'offer', 'retry', 'guide', 'repeating'].includes(state)) return;
    controls.speaker.hidden = false;
    controls.clue.hidden = state === 'guide';
    controls.clue.setAttribute('aria-label', 'Help me blend');
    for (const id of gates) {
      controls[id].hidden = false;
      controls[id].disabled = state === 'guide' && choices[id] === this.other;
      controls[id].setAttribute('aria-label', choices[id]);
      if (state === 'guide' && !controls[id].disabled) aim = id;
    }
  },
  activate(id) {
    if (id === 'speaker') {
      enter(state === 'guide' ? 'guide' : 'repeating', this.prompt);
    } else if (id === 'clue') {
      guideAfterModel = false;
      aim = null;
      enter('hint', 'hint');
    } else fling(id);
  },
  advanceLesson(t) {
    switch (state) {
      case 'intro':
      case 'bridge':
        enter('ask', turn.prompt);
        break;
      case 'ask':
        // Offer help once on an untouched question, with at least five quiet seconds first. Replay stays neutral.
        if (duration && t >= Math.max(8, duration + 5)) enter('offer', 'bulb');
        break;
      case 'help':
      case 'hint':
        enter('blend', turn.model);
        break;
      case 'blend':
        enter('natural', turn.word);
        break;
      case 'natural':
        if (guideAfterModel) enter('guide', turn.guide);
        else {
          retry = true;
          enter('retry', 'again');
        }
        break;
      case 'repeating':
        enter(retry ? 'retry' : 'ask');
        break;
      case 'open':
        ready();
        break;
    }
  },
  still(t) {
    return ['ask', 'help', 'hint', 'natural', 'retry', 'repeating'].includes(state)
      || (state === 'offer' && t > duration);
  },
  draw(t) {
    if (state === 'intro') opening(quiet ? 0 : performance.now() / 1000);
    else if (state === 'ready') race(0);
    else lesson(t);
  },
};
const sun = {
  ...reading, intro: 'intro', word: 'sun', other: 'sock', prompt: 'ask', model: 'slow', guide: 'guide',
};
const run = {
  ...reading, intro: 'bridge', word: 'run', other: 'rest', prompt: 'yourTurn', model: 'slowRun', guide: 'runGuide',
};

function fling(id, from = { dx: 0, dy: 0 }) {
  if (!id || controls[id].disabled || controls[id].hidden) return;
  aim = null;
  if (quiet) return turn.land(id);
  shot = { id, from, previous: state };
  enter('throwing');
}
function landTire(id) {
  if (choices[id] === turn.word) {
    enter('open', 'success');
    effect('sine', 430, 1100, 0.25, 0.085);
  } else {
    guideAfterModel = retry;
    enter(retry ? 'hint' : 'help', retry ? 'hint' : 'help');
  }
}

function sling(t) {
  const [x, y, size] = bounds.tire;
  const flying = state === 'throwing';
  const p = flying ? clamp(t / throwTime) : 0;
  const target = flying ? shot.id : aim;
  const [tx, ty] = target ? bounds[target] : [x, y];
  const from = flying ? shot.from : pull;
  const dx = from?.dx || 0, dy = from?.dy || 0;
  // A shallower arc clears the middle block on the way to either side.
  const arc = turn.targets.length === 3 ? 48 : 176;
  const path = (u) => [x + dx + (tx - x - dx) * u, y + dy + (ty - y - dy) * u - arc * u * (1 - u)];
  const fork = y - 46;
  shadow(x, y + 89, 145, 22);
  for (const side of [-1, 1]) {
    const post = x + side * 91;
    rect(post - 13, fork, 26, 137, gradient(fork, 137, '#ffce42', '#ff7819', '#c54315'), 12, navy, 7);
    oval(post, fork, 19, 19, navy);
    oval(post, fork, 13, 13, '#ffdf43');
  }
  c.save();
  c.lineJoin = c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x - 91, fork);
  c.lineTo(flying ? x : x + dx, flying ? fork : y + dy);
  c.lineTo(x + 91, fork);
  for (const [width, color] of [[18, navy], [8, '#ff5782']]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  c.restore();
  if (!flying && target) {
    const [, , w, h] = bounds[target];
    // Stop at the gate so the dots never cover its picture.
    let end = 1;
    while (end > 0.1 && inside([tx, ty, w + 20, h + 20], ...path(end))) end -= 0.01;
    for (let i = 1; i <= 6; i++) {
      const [px, py] = path((i / 6) * end);
      oval(px, py, 10, 10, navy);
      oval(px, py, 7, 7, '#fff896');
    }
  }
  sprite('wheel', ...path(p), size * (1 - 0.35 * p), Math.sign(tx - x) * TAU * p);
}

function speaker() {
  const [x, y] = bounds.speaker;
  c.save();
  c.translate(x, y + (pressed === 'speaker' ? 5 : 0));
  oval(0, 6, 56, 56, navy);
  oval(0, 0, 56, 56, navy);
  oval(0, 0, 51, 51, gradient(-50, 100, '#43e6fb', '#0573d4', '#1d4abd'));
  oval(0, 0, 45, 45, '#0000');
  c.lineWidth = 3;
  c.strokeStyle = '#9eefff';
  c.stroke();
  poly('white', -30, -11, -18, -11, -2, -25, -2, 25, -18, 11, -30, 11);
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.strokeStyle = 'white';
  for (let radius of [16, 29]) {
    c.beginPath();
    c.arc(-1, 0, radius, -0.82, 0.82);
    c.stroke();
  }
  c.restore();
}
function bulb(t) {
  const [x, y] = bounds.clue;
  c.save();
  c.translate(x, y + (pressed === 'clue' ? 5 : 0));
  if (state === 'offer' && t < duration && !quiet) oval(0, 0, 66, 66, '#fff6a2');
  oval(0, 6, 56, 56, navy);
  oval(0, 0, 56, 56, navy);
  oval(0, 0, 51, 51, gradient(-50, 100, '#fff994', '#ffce19', '#fa8513'));
  oval(0, 0, 45, 45, '#0000');
  c.strokeStyle = '#fff69c';
  c.lineWidth = 3;
  c.stroke();
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.strokeStyle = navy;
  const glass = new Path2D('M-10 17 C-10 7 -20 7 -20 -7 A20 20 0 0 1 20 -7 C20 7 10 7 10 17 Z');
  c.fillStyle = '#fffdf0';
  c.fill(glass);
  c.stroke(glass);
  c.stroke(
    new Path2D(
      'M-8 24H8 M-4 31H4 M0 16V1 L-6 -5 M0 1L6 -5 M-34 -7H-29 M34 -7H29 M-26 -29L-22 -25 M26 -29L22 -25 M0 -38V-35',
    ),
  );
  c.restore();
}
function gate(id, t) {
  const [x, y, w, h] = bounds[id],
    pic = choices[id],
    correct = pic === turn.word;
  const guided = state === 'guide',
    won = state === 'open' && correct;
  const lift = won ? smooth((t - 0.19) / 1.23) : 0;
  const lit = (guided && correct) || won || aim === id || (state === 'throwing' && shot.id === id);
  c.save();
  c.translate(x, y + (pressed === id ? 4 : 0));
  c.scale(w / 400, h / 310);
  shadow(0, 155, 254, 25);
  if (lit) {
    c.shadowColor = '#fff59a';
    c.shadowBlur = 27;
    rect(-210, -167, 420, 332, '#fff68a', 47);
    c.shadowBlur = 0;
  }
  rect(-199, -151, 398, 303, navy, 34);
  rect(-193, -146, 386, 290, gradient(-150, 300, '#75dafa', '#2580ea', '#1b42a0'), 29);
  rect(-170, -120, 340, 258, '#16264a', 22);
  c.save();
  c.beginPath();
  c.roundRect(-154, -104, 308, 238, 16);
  c.clip();
  if (won) {
    rect(-154, -104, 308, 241, gradient(-104, 240, '#0187e5', '#affaff', '#fff'));
    poly('#516198', -150, 138, -36, 15, 36, 15, 150, 138);
    for (let k = 0; k < 3; k++) {
      let a = 24 + k * 38;
      poly('#ffd43c', -26, a + 14, 0, a, 26, a + 14, 26, a + 26, 0, a + 12, -26, a + 26);
    }
  }
  c.translate(0, -lift * 255);
  rect(-154, -104, 308, 243, gradient(-104, 242, '#beeefa', '#ffffff', '#e3f5ff'));
  for (let j = -76; j < 136; j += 41) rect(-154, j, 308, 2, '#548dba17');
  shadow(0, 106, 93, 10, 0.21);
  if (pic === 'run') {
    for (const [x, y, len] of [
      [-129, -23, 49],
      [-114, -7, 42],
      [-138, 10, 59],
    ])
      rect(x, y, len, 6, '#55b5e8', 3);
  }
  sprite(pic, 0, 9, pic === 'rest' ? 219 : 193, pic === 'sock' ? 0.23 : 0);
  c.restore();
  for (let d of [-1, 1]) {
    rect(179 * d - 7, -75, 14, 171, navy, 7);
    rect(179 * d - 5, -73, 10, 162, lit ? '#baff4b' : '#42eff9', 6);
    rect(160 * d - 33, 117, 66, 39, '#112351', 9);
    rect(160 * d - 30, 117, 60, 26, '#5879bb', 7);
    rect(160 * d - 25, 121, 50, 6, '#93cdeb', 3);
    const a = d === 1 ? 65 : -157;
    rect(a, -136, 91, 26, '#eff8ff', 4);
    checks(a, -136, 7, 2, 13);
  }
  rect(-58, -149, 116, 44, navy, 19);
  for (let k = -1; k <= 1; k++) {
    oval(k * 33, -127, 11, 11, lit ? '#b1fd33' : '#ffe147');
    oval(k * 33 - 2, -131, 6, 3, '#ffffffbc');
  }
  if (guided && correct) {
    c.translate(96, 14 + (quiet ? 0 : 6 * Math.sin(t * 5)));
    poly(navy, -40, -35, 40, -35, 0, 13);
    poly('#ffcb0a', -25, -30, 25, -30, 0, -1);
  }
  c.restore();
}
const strokes = {
  s: 'M22 -26 C11 -37 -23 -35 -23 -15 C-23 4 24 -6 24 16 C24 36 -10 39 -24 26',
  u: 'M-25 -32 V9 C-25 44 24 39 24 7 M24 -32 V32',
  n: 'M-24 32 V-32 M-24 -7 C-24 -39 25 -44 25 -9 V32',
  r: 'M-19 32 V-32 M-19 -7 Q-11 -35 19 -31',
};
function carrier(letter, x, y, size, hot) {
  const road = y + size * 0.362;
  const by = y - (hot && !quiet ? 10 : 0);
  shadow(x + size * 0.12, road - 1, size * 0.55, 16, 0.79);
  sprite('carrier', x + size * 0.135, by, size);
  if (hot) {
    rect(
      x - size * 0.256,
      by - size * 0.308,
      size * 0.511,
      size * 0.435,
      '#fff389',
      0.026 * size,
      '#ffaf17',
      6,
    );
  }
  drawLetter(letter, x, by - size * 0.086, size / 256);
}
// Two or three letters that make one sound, such as sh, share the space of one.
function drawLetter(letters, x, y, scale) {
  const fit = [1, 1, 0.72, 0.5][letters.length];
  c.save();
  c.translate(x, y);
  c.scale(scale * fit, scale * fit);
  c.lineWidth = 13;
  c.lineCap = 'round';
  c.strokeStyle = navy;
  c.translate(-33 * (letters.length - 1), 0);
  for (const letter of letters) {
    c.stroke(new Path2D(strokes[letter]));
    c.translate(66, 0);
  }
  c.restore();
}
// Which sound is being spoken. Each time is when that sound starts in the stretched clip.
function blendIndex(t, times = [0, 0.64, 1.36]) {
  return times.filter((at) => t >= at).length - 1;
}
function lesson(t) {
  background();
  rect(0, 0, W, H, gradient(0, H, '#6fc7ffef', '#c4efffeb', '#16296036'));
  const bridge = state === 'bridge';
  const y = H * (bridge ? 0.47 : 0.221),
    s = Math.min(1.145, H / 751),
    size = (bridge ? 420 : 257) * s;
  const road = y + size * 0.362;
  rect(0, road - 28, W, 88, gradient(road - 28, 88, '#5a78af', '#283f7f', '#122856'));
  rect(0, road - 31, W, 5, '#ddf9ff');
  rect(0, road + 49, W, 5, '#4278dd');
  puddle(52, road + 12, 232, 40);
  puddle(1220, road + 7, 241, 51);
  if (bridge) {
    sprite('bot', 345, y - 20, 260 * s, -0.1);
    carrier(turn.word[0], 719, y, size, t >= 1.83 && t < 2.36);
    return;
  }
  const moving = state === 'blend',
    grouped = ['guide', 'open', 'natural'].includes(state) || (!moving && retry);
  const progress = grouped ? 1 : moving ? smooth(t / 1.56) : 0;
  const spread = size + (1 - progress) * 65;
  const lit = moving ? blendIndex(t) : state === 'natural' ? 3 : -1;
  const center = 691;
  const lineY = road + 26;
  rect(center - spread - 40, lineY - 6, 2 * spread + 76, 12, '#91d5ff', 6);
  poly(
    '#91d5ff',
    center + spread + 28,
    lineY - 15,
    center + spread + 61,
    lineY,
    center + spread + 28,
    lineY + 15,
  );
  for (let i = 0; i < 3; i++) {
    let x = center + (i - 1) * spread;
    const hot = lit === i || lit === 3;
    carrier(turn.word[i], x, y, size, hot);
    if (hot) oval(x, lineY, 18, 18, '#ffcf1b');
    oval(x, lineY, hot ? 10 : 9, hot ? 10 : 9, 'white');
  }
  if (moving) {
    let f = t < 0.64 ? t / 0.64 : t < 1.36 ? 1 + (t - 0.64) / 0.72 : 2 + (t - 1.36) / 0.84;
    let x = center + Math.max(-1.23, Math.min(1.23, f - 1.5)) * spread;
    rect(center - spread - 40, lineY - 5, Math.max(1, x - center + spread + 40), 10, '#ffe23d', 5);
    star(x, lineY, 18);
  }
  sprite('bot', 113, H * 0.162, Math.min(190, H * 0.234), -0.12);
  if (!controls.speaker.hidden) speaker();
  if (!controls.clue.hidden) bulb(t);
  for (const id of gates) {
    if (moving || state === 'natural') c.globalAlpha = 0.67;
    if (state === 'guide' && choices[id] === turn.other) c.globalAlpha = 0.38;
    gate(id, t);
    c.globalAlpha = 1;
  }
  if (!controls.left.hidden || state === 'throwing') sling(t);
}
