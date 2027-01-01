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
    // Space on the speaker, the bulb or a word presses that button.
    if (key === ' ' && /^(speaker|clue|word)/.test(document.activeElement.id)) return;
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

// One word to read, as plain data. `others` holds one or two pictures that don't match.
// With `model`, the robot reads the word once before the first try. `tip` adds a short
// lesson to that, such as two letters making one sound.
function readWord({ word, others, model = false, tip }) {
  const sounds = spelling(word);
  const targets = others.length === 1 ? gates : blocks;
  return {
    ...slingPlay,
    subject: 'reading', word, sounds, targets, land: landTire,
    begin() {
      retry = guideAfterModel = false;
      aim = pull = shot = null;
      this.result = { first: true, help: false, guided: false };
      this.prompt = askedToFling ? 'yourTurn' : 'ask';
      askedToFling = true;
      const row = shuffledBlocks([word, ...others]);
      const pictures = Object.values(row).filter(Boolean);
      targets.forEach((id, i) => (choices[id] = pictures[i]));
      if (model) enter('watch', 'watchFirst');
      else enter('ask', this.prompt);
    },
    layout() {
      const three = targets.length === 3;
      const w = three ? Math.min(280, H * 0.33) : Math.min(312, H * 0.36);
      targets.forEach((id, i) => {
        bounds[id] = [three ? 340 + i * 300 : 350 + i * 580, H * (three ? 0.583 : 0.605), w, w * 0.775];
      });
      bounds.tire = [640, H * 0.82, 132, 132];
    },
    controls() {
      if (!['ask', 'offer', 'retry', 'guide', 'repeating'].includes(state)) return;
      controls.speaker.hidden = false;
      controls.clue.hidden = state === 'guide';
      controls.clue.setAttribute('aria-label', 'Help me blend');
      for (const id of targets) {
        controls[id].hidden = false;
        controls[id].disabled = state === 'guide' && choices[id] !== word;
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
        this.result.help = true;
        this.result.first = false;
        enter('hint', 'hint');
      } else fling(id);
    },
    advanceLesson(t) {
      switch (state) {
        case 'watch':
          if (tip) enter('tip', tip);
          else enter('blend', 's_' + word);
          break;
        case 'tip':
          enter('blend', 's_' + word);
          break;
        case 'ask':
          // Offer help once on an untouched question, with at least five quiet seconds first. Replay stays neutral.
          if (duration && t >= Math.max(8, duration + 5)) enter('offer', 'bulb');
          break;
        case 'help':
        case 'hint':
          enter('blend', 's_' + word);
          break;
        case 'blend':
          enter('natural', 'w_' + word);
          break;
        case 'natural':
          if (guideAfterModel) {
            this.result.guided = true;
            enter('guide', 'hitBright');
          } else if (this.result.first) enter('ask', this.prompt);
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
      return ['ask', 'help', 'hint', 'natural', 'retry', 'repeating', 'watch', 'tip'].includes(state)
        || (state === 'offer' && t > duration);
    },
    draw(t) {
      if (state === 'ready') race(0);
      else lesson(t);
    },
  };
}
let askedToFling = false;

function fling(id, from = { dx: 0, dy: 0 }) {
  if (!id || controls[id].disabled || controls[id].hidden) return;
  aim = null;
  if (quiet) return turn.land(id);
  shot = { id, from, previous: state };
  enter('throwing');
}
function landTire(id) {
  if (choices[id] === turn.word) {
    enter('open', turn.result.guided ? 'youDidIt' : 'readIt');
    effect('sine', 430, 1100, 0.25, 0.085);
  } else {
    turn.result.first = false;
    turn.misses = (turn.misses || 0) + 1;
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
    won = ['open', 'readBack'].includes(state) && correct;
  // A sentence keeps its picture, so it can be read again beside it.
  const scene = pic.includes(' ');
  const lift = won && !scene ? smooth((t - 0.19) / 1.23) : 0;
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
  if (scene) drawMoment(pic);
  else {
    shadow(0, 106, 93, 10, 0.21);
    sprite(pic, 0, 9, 205, pic === 'sock' ? 0.23 : 0);
  }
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
// Letters as a child learns to write them, on a baseline at 24.
const bowl = 'M21 2A21 22 0 1 1 -21 2A21 22 0 1 1 21 2';
const strokes = {
  a: bowl + 'M21 -20V24',
  b: bowl + 'M-21 -46V24',
  c: 'M18 -10A21 22 0 1 0 18 14',
  d: bowl + 'M21 -46V24',
  e: 'M-21 1H21A21 22 0 1 0 15 17',
  f: 'M17 -41C2 -50 -6 -42 -6 -28V24M-20 -18H12',
  g: bowl + 'M21 -20V28C21 50 -10 50 -19 39',
  h: 'M-20 -46V24M-20 -2C-18 -24 20 -28 20 0V24',
  i: 'M0 -18V24M0 -39V-38.9',
  j: 'M6 -18V30C6 46 -8 47 -16 41M6 -39V-38.9',
  k: 'M-18 -46V24M18 -20L-17 6M-5 -3L19 24',
  l: 'M0 -46V24',
  m: 'M-30 -20V24M-30 -3C-28 -24 0 -26 0 -1V24M0 -3C2 -24 30 -26 30 -1V24',
  n: 'M-20 -20V24M-20 -2C-18 -24 20 -28 20 0V24',
  o: bowl,
  p: bowl + 'M-21 -20V46',
  q: bowl + 'M21 -20V46',
  r: 'M-14 -20V24M-14 0C-12 -17 2 -22 16 -18',
  s: 'M17 -12C10 -24 -17 -23 -17 -9C-17 4 18 -1 18 13C18 28 -11 28 -18 15',
  t: 'M-2 -40V10C-2 24 8 26 17 21M-17 -18H14',
  u: 'M-20 -20V5C-20 30 18 28 20 5M20 -20V24',
  v: 'M-20 -20L0 24L20 -20',
  w: 'M-30 -20L-15 24L0 -14L15 24L30 -20',
  x: 'M-18 -20L18 24M18 -20L-18 24',
  y: 'M-20 -20L1 22M20 -20L-6 44',
  z: 'M-18 -20H18L-18 24H19',
  T: 'M-22 -44H22M0 -44V24',
  I: 'M-13 -44H13M0 -44V24M-13 24H13',
  '.': 'M0 23V23.1',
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
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = navy;
  c.translate(-29 * (letters.length - 1), 0);
  for (const letter of letters) {
    c.stroke(new Path2D(strokes[letter]));
    c.translate(58, 0);
  }
  c.restore();
}
// Which sound is being spoken. Each time is when that sound starts in the stretched clip.
// When each letter lights. Short sounds such as b and p still stay lit long enough to see.
function lightTimes(word) {
  let last = -0.2;
  return marks[word].map((at) => (last = Math.max(at, last + 0.2)));
}
function blendIndex(t, times) {
  return times.filter((at) => t >= at).length - 1;
}
function lesson(t) {
  background();
  rect(0, 0, W, H, gradient(0, H, '#6fc7ffef', '#c4efffeb', '#16296036'));
  const { sounds, word, targets } = turn;
  const n = sounds.length, times = lightTimes(word);
  const y = H * 0.221,
    s = Math.min(1.145, H / 751),
    size = (n === 3 ? 257 : 206) * s;
  const road = y + size * 0.362;
  rect(0, road - 28, W, 88, gradient(road - 28, 88, '#5a78af', '#283f7f', '#122856'));
  rect(0, road - 31, W, 5, '#ddf9ff');
  rect(0, road + 49, W, 5, '#4278dd');
  puddle(52, road + 12, 232, 40);
  puddle(1220, road + 7, 241, 51);
  const moving = state === 'blend',
    grouped = ['guide', 'open', 'natural'].includes(state) || (!moving && retry);
  const progress = grouped ? 1 : moving ? smooth(t / times[n - 1]) : 0;
  const spread = size + (1 - progress) * (n === 3 ? 65 : 28);
  const lit = moving ? blendIndex(t, times) : -1;
  const center = 691, half = ((n - 1) / 2) * spread;
  const lineY = road + 26;
  rect(center - half - 40, lineY - 6, 2 * half + 76, 12, '#91d5ff', 6);
  poly('#91d5ff', center + half + 28, lineY - 15, center + half + 61, lineY, center + half + 28, lineY + 15);
  for (let i = 0; i < n; i++) {
    const x = center - half + i * spread;
    const silent = isSilent(word, i);
    const hot = state === 'natural' || lit === i
      || (state === 'tip' && (sounds[i].length > 1 || silent));
    if (silent && state !== 'tip') c.globalAlpha = 0.62;
    carrier(sounds[i], x, y, size, hot && !(silent && state === 'natural'));
    c.globalAlpha = 1;
    if (hot) oval(x, lineY, 18, 18, '#ffcf1b');
    oval(x, lineY, hot ? 10 : 9, hot ? 10 : 9, 'white');
  }
  if (moving) {
    const end = times[lit + 1] ?? duration;
    const f = lit + clamp((t - times[lit]) / Math.max(0.1, end - times[lit]));
    const x = Math.min(center + half + 28, center - half - 40 + f * spread);
    rect(center - half - 40, lineY - 5, Math.max(1, x - center + half + 40), 10, '#ffe23d', 5);
    star(x, lineY, 18);
  }
  sprite('bot', 113, H * 0.162, Math.min(190, H * 0.234), -0.12);
  if (!controls.speaker.hidden) speaker();
  if (!controls.clue.hidden) bulb(t);
  for (const id of targets) {
    if (moving || ['natural', 'watch', 'tip'].includes(state)) c.globalAlpha = 0.67;
    if (state === 'guide' && choices[id] !== word) c.globalAlpha = 0.38;
    gate(id, t);
    c.globalAlpha = 1;
  }
  if (!controls.left.hidden || state === 'throwing') sling(t);
}
// The e in cake makes no sound of its own.
function isSilent(word, i) {
  const sounds = spelling(word);
  return i === sounds.length - 1 && i > 2 && sounds[i] === 'e';
}
