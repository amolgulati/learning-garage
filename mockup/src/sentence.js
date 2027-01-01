// Read a short sentence and choose the picture that shows it. A scene such as
// 'cat on bed has map' gives the words, the recording and the picture.
const wordButtons = Array.from({ length: 12 }, (_, i) => {
  const button = document.createElement('button');
  button.id = 'word' + i;
  button.hidden = true;
  document.querySelector('#resume').before(button);
  return button.id;
});
// Two words a beginner can't sound out yet. Hearing them isn't counted as help.
const givenWords = ['the', 'a'];
const plain = (word) => word.toLowerCase().replace('.', '');
const sentenceClip = (scene) => 'r_' + scene.replaceAll(' ', '-');

function readSentence({ word: scene, others, model = false }) {
  const lines = sentencesOf(scene), words = lines.flat();
  return {
    ...slingPlay,
    subject: 'reading', word: scene, targets: blocks, lines, words, land: landTire,
    begin() {
      retry = guideAfterModel = false;
      aim = pull = shot = null;
      this.said = -1;
      this.result = { first: true, help: false, guided: false };
      this.prompt = askedToRead ? 'yourTurn' : 'readAsk';
      askedToRead = true;
      const row = shuffledBlocks([scene, ...others]);
      blocks.forEach((id, i) => (choices[id] = Object.values(row)[i]));
      if (model) enter('watch', 'readModel');
      else enter('ask', this.prompt);
    },
    layout() {
      const w = Math.min(326, H * 0.37);
      blocks.forEach((id, i) => (bounds[id] = [337 + i * 345, H * 0.58, w, w * 0.775]));
      bounds.tire = [682, H * 0.83, 126, 126];
      // One size for every line, as large as the longest allows.
      const widest = Math.max(...lines.map(lineWidth));
      this.scale = Math.min(0.95, H / 900, 1020 / widest);
      const gap = Math.max(92 * this.scale + 14, H * 0.13);
      let i = 0;
      lines.forEach((line, row) => {
        let x = 715 - lineWidth(line) * this.scale / 2;
        const y = H * 0.19 + (row - (lines.length - 1) / 2) * gap;
        for (const word of line) {
          const w = wordWidth(word) * this.scale, space = wordSpace * this.scale;
          bounds['word' + i++] = [x + w / 2, y, w + space * 0.9, Math.min(gap - 4, 118 * this.scale)];
          x += w + space;
        }
      });
    },
    controls() {
      if (!['ask', 'offer', 'retry', 'guide', 'repeating', 'word'].includes(state)) return;
      const guiding = state === 'guide';
      controls.speaker.hidden = false;
      controls.clue.hidden = guiding;
      controls.clue.setAttribute('aria-label', 'Read it with me');
      words.forEach((word, i) => {
        controls['word' + i].hidden = guiding;
        controls['word' + i].setAttribute('aria-label', 'Say the word ' + plain(word));
      });
      for (const id of blocks) {
        controls[id].hidden = false;
        controls[id].disabled = guiding && choices[id] !== scene;
        controls[id].setAttribute('aria-label', sentencesOf(choices[id]).flat().join(' '));
        if (guiding && !controls[id].disabled) aim = id;
      }
    },
    keys(key) {
      // Space on a chosen word says that word.
      if (key === ' ' && wordButtons.includes(document.activeElement.id)) return;
      return slingPlay.keys.call(this, key);
    },
    activate(id) {
      if (id === 'speaker') return enter(state === 'guide' ? 'guide' : 'repeating', this.prompt);
      if (id === 'clue') {
        guideAfterModel = false;
        aim = null;
        Object.assign(this.result, { help: true, first: false });
        return enter('hint', 'readTogether');
      }
      if (!wordButtons.includes(id)) return fling(id);
      this.said = wordButtons.indexOf(id);
      const word = plain(words[this.said]);
      if (!givenWords.includes(word)) Object.assign(this.result, { help: true, first: false });
      enter('word', 'w_' + word);
    },
    advanceLesson(t) {
      switch (state) {
        case 'ask':
          // Say once that words can be tapped, after a long quiet look.
          if (duration && t >= Math.max(12, duration + 8)) enter('offer', 'tapWord');
          break;
        case 'watch':
        case 'help':
        case 'hint':
          enter('blend', sentenceClip(scene));
          break;
        case 'blend':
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
        case 'word':
          enter(retry ? 'retry' : 'ask');
          break;
        case 'open':
          enter('readBack', sentenceClip(scene));
          break;
        case 'readBack':
          ready();
          break;
      }
    },
    still(t) {
      return ['ask', 'help', 'hint', 'retry', 'repeating', 'watch', 'word'].includes(state)
        || (state === 'offer' && t > duration);
    },
    draw(t) {
      if (state === 'ready') return race(0);
      background();
      rect(0, 0, W, H, gradient(0, H, '#6fc7ffef', '#c4efffeb', '#16296036'));
      const top = bounds.word0[1] - bounds.word0[3] / 2 - 12, last = bounds['word' + (words.length - 1)];
      rect(184, top, 1066, last[1] + last[3] / 2 + 12 - top, '#fdfeff', 30, navy, 6);
      const reading = ['blend', 'readBack'].includes(state);
      const lit = reading ? blendIndex(t, marks[sentenceClip(scene)]) : state === 'word' ? this.said : -1;
      words.forEach((word, i) => {
        const [x, y, w, h] = bounds['word' + i];
        if (i === lit) rect(x - w / 2, y - h / 2 + 3, w, h - 6, '#ffe45c', 16, '#ffaf17', 4);
        else if (!controls['word' + i].hidden) rect(x - w / 2 + 12, y + h / 2 - 9, w - 24, 4, '#9fc4ea', 2);
        drawWord(word, x, y - 4 * this.scale, this.scale);
      });
      sprite('bot', 94, H * 0.162, Math.min(170, H * 0.21), -0.12);
      if (!controls.speaker.hidden) speaker();
      if (!controls.clue.hidden) bulb(t);
      for (const id of blocks) {
        if (['blend', 'watch'].includes(state)) c.globalAlpha = 0.67;
        if (state === 'guide' && choices[id] !== scene) c.globalAlpha = 0.38;
        gate(id, t);
        c.globalAlpha = 1;
      }
      if (!controls.left.hidden || state === 'throwing') sling(t);
    },
  };
}
let askedToRead = false;

// How much room each letter needs, in the units of `strokes`.
const letterWidths = { i: 27, l: 27, t: 50, f: 52, r: 50, k: 54, m: 82, w: 82, T: 62, I: 46, '.': 24 };
const wordSpace = 46;
const letterWidth = (letter) => letterWidths[letter] || 62;
const wordWidth = (word) => [...word].reduce((sum, letter) => sum + letterWidth(letter), 0);
function lineWidth(line) {
  return line.reduce((sum, word) => sum + wordWidth(word), 0) + wordSpace * (line.length - 1);
}
function drawWord(word, x, y, scale) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.lineWidth = 12;
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = navy;
  c.translate(-wordWidth(word) / 2, 0);
  for (const letter of word) {
    const w = letterWidth(letter);
    c.translate(w / 2, 0);
    c.stroke(new Path2D(strokes[letter]));
    c.translate(w / 2, 0);
  }
  c.restore();
}

// Where an animal sits on each place and where the place ends, as shares of its picture, then its width.
const seats = {
  bed: [0.52, 0.5, 0.79, 222], rug: [0.5, 0.64, 0.84, 240], log: [0.6, 0.42, 0.8, 216], bus: [0.44, 0.32, 0.77, 226],
  van: [0.42, 0.3, 0.78, 222], box: [0.46, 0.66, 0.95, 205], sled: [0.44, 0.42, 0.74, 226], drum: [0.5, 0.36, 0.97, 184],
  train: [0.44, 0.44, 0.88, 214], bike: [0.43, 0.47, 0.8, 214],
};
// The top of each head, so a hat sits on it.
const heads = {
  cat: [0.36, 0.17], dog: [0.42, 0.1], pig: [0.36, 0.2], fox: [0.4, 0.2], hen: [0.66, 0.12], bug: [0.36, 0.42],
  frog: [0.48, 0.14], chick: [0.48, 0.14], crab: [0.5, 0.42], seal: [0.75, 0.3], snail: [0.84, 0.3],
};
function drawMoment(scene) {
  const { who, where, place, thing } = partsOf(scene);
  const beside = thing && thing !== 'hat', size = place ? 128 : 176;
  let x = beside ? -44 : 0, foot = 124, box;
  if (place) {
    const [seatX, seatY, end, w] = seats[place];
    box = [0, 132 - end * w + w / 2, w];
    sprite(place, ...box);
    x = (seatX - 0.5) * w - (beside ? 22 : 0);
    foot = box[1] + (seatY - 0.5) * w;
  } else shadow(0, 122, 110, 10, 0.21);
  const y = foot - size * 0.45;
  sprite(who, x, y, size);
  if (where === 'in') {
    // Draw the front of the open box again, over the animal's feet.
    const [cx, cy, w] = box;
    c.save();
    c.beginPath();
    for (const [px, py] of [[0, 0.46], [0.14, 0.46], [0.61, 0.56], [0.84, 0.42], [1, 0.42], [1, 1], [0, 1]])
      c.lineTo(cx + (px - 0.5) * w, cy + (py - 0.5) * w);
    c.clip();
    sprite(place, cx, cy, w);
    c.restore();
  }
  if (beside) sprite(thing, x + size * (place ? 0.74 : 0.68), foot - size * (place ? 0.34 : 0.3), size * (place ? 0.68 : 0.62));
  else if (thing) {
    const [hx, hy] = heads[who];
    sprite(thing, x + (hx - 0.5) * size, y + (hy - 0.63) * size, size * 0.5, -0.08);
  }
}
