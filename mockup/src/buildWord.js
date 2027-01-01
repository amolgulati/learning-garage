const blocks = ['left', 'middle', 'right'];
const dropTime = 0.58;

function shuffledBlocks(letters) {
  const row = [...letters];
  for (let i = row.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [row[i], row[j]] = [row[j], row[i]];
  }
  return Object.fromEntries(blocks.map((id, i) => [id, row[i]]));
}

// One word as plain data. `sounds` has 3 to 5 entries and an entry can be several letters, such as sh.
// `blocks` offers three choices for each sound. `slow` names the stretched clip and `times` says when
// each sound starts in it, or the sounds are spread evenly. With `model`, the robot stretches the word
// once before the first try. `result` records the support used: `first` means no miss and no hint,
// `help` that the player asked for a hint, `guided` that a block was shown, `modeled` that the robot went first.
// `firstOnly` asks for just the first sound of a spoken word. Nothing is blended.
function buildWord({ word, blocks: sets, model = false, firstOnly = false }) {
  const slow = 's_' + word, spoken = 'w_' + word, times = marks[word];
  const parts = spelling(word), sounds = firstOnly ? parts.slice(0, 1) : parts;
  if (times !== undefined && (!Array.isArray(times) || times.length !== parts.length || times[0] !== 0
    || parts.some((_, i) => !Number.isFinite(times[i]) || (i > 0 && times[i] <= times[i - 1])))) {
    throw Error('Check the sound times for ' + word);
  }
  const unknown = [...sets.flat().join('')].filter((letter) => !strokes[letter]);
  if (unknown.length || sets.length !== sounds.length || sounds.some((sound, i) => {
    const row = sets[i];
    return !Array.isArray(row) || row.length !== 3 || new Set(row).size !== 3
      || !row.includes(sound) || [...row].some(block => typeof block !== 'string' || !block);
  })) {
    throw Error('Check the blocks for ' + word + (unknown.length ? '. Undrawn letters: ' + unknown : ''));
  }
  return {
    ...slingPlay,
    subject: 'reading', word, targets: blocks,
    layout() {
      blocks.forEach((id, i) => {
        bounds[id] = [320 + i * 320, H * 0.45, 156, 156];
      });
      bounds.tire = [640, H * 0.82, 132, 132];
    },
    begin() {
      this.result = { first: true, help: false, guided: false, modeled: model };
      this.startSpace(0);
    },
    startSpace(index) {
      this.space = index;
      const lastSound = sounds.length - (isSilent(word, sounds.length - 1) ? 2 : 1);
      this.prompt = index === 0 ? 'first' : index < lastSound ? 'next' : 'last';
      this.row = shuffledBlocks(sets[index]);
      this.misses = 0;
      aim = pull = shot = this.hit = null;
      if (index === 0) enter('build', firstOnly ? 'hearFirst' : 'build');
      else enter('block', this.prompt);
    },
    controls() {
      if (!['block', 'offer', 'retry', 'guide'].includes(state)) return;
      controls.speaker.hidden = controls.clue.hidden = false;
      controls.clue.setAttribute('aria-label', 'Stretch the word');
      document.querySelector('#status').textContent =
        'Build ' + word + '. ' + this.space + ' of ' + (sounds.length - isSilent(word, sounds.length - 1)) + ' sounds placed. ' + this.prompt + ' sound?';
      for (const id of blocks) {
        const button = controls[id];
        button.hidden = false;
        button.disabled = state === 'guide' && this.row[id] !== sounds[this.space];
        button.setAttribute('aria-label', this.row[id]);
        if (state === 'guide' && !button.disabled) aim = id;
      }
    },
    activate(id) {
      if (id === 'speaker') enter('repeatQuestion', this.prompt);
      else if (id === 'clue') {
        aim = null;
        this.result.help = true;
        this.result.first = false;
        enter('stretch', slow);
      } else fling(id);
    },
    recover() {
      if (slingPlay.recover.call(this)) return true;
      // A retry can be quiet after a hint. Repeat the question without changing the row.
      if (entryClip || !['retry', 'guide'].includes(state)) return false;
      enter(state, this.prompt);
      return true;
    },
    land(id) {
      this.hit = id;
      if (this.row[id] === sounds[this.space]) {
        enter('placing');
        effect('noise', 3400, 240, 0.22, 0.23);
        effect('sine', 330, 120, 0.21, 0.12);
      } else {
        this.misses++;
        this.result.first = false;
        enter('miss', slow);
      }
    },
    advanceLesson(t) {
      switch (state) {
        case 'build':
          enter('nameWord', spoken);
          break;
        case 'nameWord':
          if (model) enter('showWord', slow);
          else enter('block', this.prompt);
          break;
        case 'showWord':
          enter('block', this.prompt);
          break;
        case 'block':
          if (t >= Math.max(8, duration + 5)) enter('offer', 'bulb');
          break;
        case 'repeatQuestion':
          enter('repeatWord', spoken);
          break;
        case 'repeatWord':
        case 'stretch':
        case 'miss':
          if (this.misses === 2) {
            this.result.guided = true;
            enter('guide', state === 'miss' ? (firstOnly ? 'hitLetter' : 'bright') : undefined);
          } else enter('retry');
          break;
        case 'placing':
          if (t < dropTime) break;
          // A silent e has no sound to ask for. It drops in by itself.
          if (!firstOnly && this.space + 2 === sounds.length && isSilent(word, this.space + 1)) {
            this.space = sounds.length;
            enter('quietLetter', 'quietE');
          } else if (this.space + 1 < sounds.length) this.startSpace(this.space + 1);
          else {
            this.space++;
            if (firstOnly) enter('built', 'gotSound');
            else enter('blend', slow);
          }
          break;
        case 'quietLetter':
          enter('blend', slow);
          break;
        case 'blend':
          enter('natural', spoken);
          break;
        case 'natural':
          enter('built', 'built');
          break;
        case 'built':
          ready();
          break;
      }
    },
    still(t) {
      if (state === 'offer' || state === 'miss') return t > duration;
      return !['throwing', 'placing', 'blend', 'ready'].includes(state);
    },
    draw(t) {
      if (state === 'ready') return race(0);
      background();
      rect(0, 0, W, H, gradient(0, H, '#6fc7ffef', '#c4efffeb', '#16296036'));
      sprite('bot', 108, H * 0.15, 155, -0.12);
      const top = H * 0.155;
      rect(263, top - 78, 156, 156, '#effcff', 34, navy, 7);
      sprite(word, 341, top, 133);
      const full = this.space === sounds.length;
      const starts = times ? lightTimes(word) : sounds.map((_, i) => (i * duration) / sounds.length);
      const placing = state === 'placing';
      // Five spaces still fit beside the picture.
      const slotX = i => 504 + i * 136;
      for (let i = 0; i < sounds.length; i++) {
        const lit = full && (state === 'quietLetter' ? i === sounds.length - 1
          : state !== 'blend' || blendIndex(t, starts) === i);
        letterSpace(slotX(i), top, i < this.space ? sounds[i] : '', i === this.space, lit);
      }
      if (full) return;
      if (placing) {
        const [x, y] = bounds[this.hit];
        dropLetter(sounds[this.space], x, y, slotX(this.space), top, quiet ? 1 : clamp(t / dropTime));
        return;
      }
      if (!controls.speaker.hidden) speaker();
      if (!controls.clue.hidden) bulb(t);
      for (const id of blocks) {
        const guided = this.misses === 2 && state !== 'miss';
        const correct = this.row[id] === sounds[this.space];
        const lit = (guided && correct) || aim === id || (state === 'throwing' && shot.id === id);
        const wobble = state === 'miss' && this.hit === id && !quiet && t < 0.4
          ? 13 * Math.sin(t * 10 * Math.PI) : 0;
        c.globalAlpha = guided && !correct ? 0.38 : 1;
        letterBlock(id, this.row[id], lit, wobble);
        c.globalAlpha = 1;
      }
      sling(t);
    },
  };
}

function letterSpace(x, y, letter, current, lit) {
  c.save();
  c.translate(x, y);
  rect(-59, -59, 118, 118, navy, 22);
  if (letter) {
    rect(-52, -52, 104, 104, lit ? '#ffe442' : '#effcff', 16);
    drawLetter(letter, 0, 0, 1);
  } else {
    c.setLineDash([12, 9]);
    rect(-51, -51, 102, 102, '#304889', 16, current ? '#ffe442' : '#adceff', 5);
    if (current) poly('#ffe442', -18, 24, 18, 24, 0, 4);
  }
  c.restore();
}

function letterBlock(id, letter, lit, wobble) {
  const [x, y] = bounds[id];
  c.save();
  c.translate(x + wobble, y + (pressed === id ? 4 : 0));
  if (lit) {
    c.shadowColor = '#fff683';
    c.shadowBlur = 24;
    rect(-90, -90, 180, 180, '#fff79b', 34);
    c.shadowBlur = 0;
  }
  rect(-78, -78, 156, 156, navy, 28);
  rect(-71, -71, 142, 142, lit ? '#ffa20b' : '#a42c64', 21);
  rect(-71, -71, 142, 132, lit ? '#ffe442' : gradient(-71, 132, '#ffb2bd', '#ff6188'), 21);
  rect(-63, -63, 126, 116, '#0000', 15, '#fff8', 4);
  drawLetter(letter, 0, -5, 1.08);
  c.restore();
}

function dropLetter(letter, x, y, tx, ty, p) {
  // The casing breaks away. Bring the letter across below the row, then drop it into place.
  for (let i = 0; i < 10 && p < 0.7; i++) {
    const a = i * TAU / 10, r = 47 + p * 92, size = 32 * (1 - p / 0.7);
    c.save();
    c.translate(x + r * Math.cos(a), y + r * Math.sin(a) + 65 * p * p);
    c.rotate(a + 4 * p);
    rect(-size / 2, -size / 2, size, size, i % 2 ? '#ff6188' : '#ffe442', 4);
    c.restore();
  }
  const u = smooth(p / 0.48);
  const v = clamp((p - 0.32) / 0.68);
  const cx = x + (tx - x) * u, cy = y + (ty - y) * v * (1 + 2.2 * (1 - v));
  rect(cx - 52, cy - 52, 104, 104, '#ffe442', 16);
  drawLetter(letter, cx, cy, 1.08 - p * 0.08);
}
