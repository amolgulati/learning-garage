// One number story as plain data, with things to count and a road to answer on.
//   count  a things           add   a, then b more join     take  a, then b leave
//   ten    a in a garage of ten, how many more fit          teen  a full garage of ten and b more
// `hidden` covers the things with doors until the player asks for help. `thing` is a picture.
// With `model`, the robot counts once before the first try.
const numberNames = ('zero one two three four five six seven eight nine ten eleven twelve thirteen '
  + 'fourteen fifteen sixteen seventeen eighteen nineteen twenty').split(' ');
const things = [], stops = [];
const prompts = { count: 'seeMany', add: 'inAll', teen: 'inAll', take: 'howManyLeft', ten: 'needTen' };
const marked = new Set();
let position = 1, offered = false;

// Build these buttons here. There are too many to write out in the page.
for (const [list, name, count] of [[things, 'thing', 20], [stops, 'stop', 10]]) {
  for (let i = 1; i <= count; i++) {
    const el = document.createElement('button');
    el.id = name + i;
    el.hidden = true;
    document.querySelector('#stomp').before(el);
    list.push(el.id);
  }
}

function numberStory({ type, a, b, total, answer, hidden = false, thing = 'carrier', model = false }) {
  // Ten spaces always show in a garage of ten. Everything else shows only what is there.
  const places = type === 'ten' ? 10 : total;
  const from = answer > 10 ? 11 : 1, to = answer > 10 ? 20 : answer > 5 ? 10 : 7;
  const road = stops.slice(0, to - from + 1);
  return {
    subject: 'math', type, a, b, total, answer, from, to, places, places10: type === 'ten' || places > 5,
    begin() {
      marked.clear();
      offered = false;
      position = from;
      this.misses = 0;
      this.step = -1;
      this.covered = hidden;
      this.prompt = prompts[type];
      this.result = { first: true, help: false, guided: false };
      this.layout();
      if (hidden) this.say(0, 'sayStory');
      else if (type === 'add') enter('arriving', 'moreCome');
      else if (type === 'teen') enter('arriving', 'tenMore');
      else if (type === 'take') enter('leaving', 'rollAway');
      else this.ask();
    },
    // The story is over. Show how first when this is a teaching turn.
    ask() {
      if (model && this.step < 0) enter('watch', 'watchFirst');
      else enter('question', this.prompt);
    },
    // Speak the number sentence one part at a time.
    sentence() {
      const join = type === 'take' ? 'takeAway' : 'plus';
      if (type === 'count') return [numberNames[a], 'gotNumber'];
      return [numberNames[a], join, numberNames[b], 'equals', numberNames[type === 'ten' ? 10 : answer]];
    },
    say(index, next) {
      this.part = index;
      enter(next, this.sentence()[index]);
    },
    // What the robot counts, in order. Larger sets start from a group already known.
    steps() {
      const list = [];
      const up = (first, last, shift = 0) => {
        for (let i = first; i <= last; i++) list.push({ n: i, upto: i + shift });
      };
      if (type === 'ten') up(1, b, a);
      else if (type === 'add' && total > 5) { list.push({ n: a, upto: a }); up(a + 1, total); }
      else if (answer > 10) { list.push({ n: 10, upto: 10 }); up(11, answer); }
      else up(1, answer);
      return list;
    },
    layout() {
      const size = places <= 5 ? Math.min(180, H * 0.235) : places <= 10 ? Math.min(132, H * 0.152) : Math.min(94, H * 0.11);
      this.size = size;
      things.forEach((id, i) => {
        if (places <= 5) {
          const gap = type === 'add' && i >= a ? 55 : 0;
          const wide = (places - 1) * 190 + (type === 'add' ? 55 : 0);
          bounds[id] = [690 - wide / 2 + i * 190 + gap, H * 0.33, 180, H * 0.235];
        } else {
          const frame = places > 10 ? Math.floor(i / 10) : 0;
          const cell = places > 10 ? 100 : 158;
          const middle = places > 10 ? 430 + frame * 540 : 690;
          const k = i % 10;
          bounds[id] = [middle + ((k % 5) - 2) * cell, H * (k < 5 ? 0.262 : 0.428), cell - 6, H * 0.155];
        }
      });
      const gap = to - from === 6 ? 144 : 101;
      this.gap = gap;
      road.forEach((id, i) => {
        bounds[id] = [690 + (i - (road.length - 1) / 2) * gap, H * 0.735, gap - 24, H * 0.11];
      });
      bounds.stomp = [640, H - 73, 352, 106];
      this.park();
    },
    park() {
      // The page can be laid out before this turn has begun.
      position = Math.min(to, Math.max(from, position));
      const [x, y, , h] = bounds[road[position - from]];
      const w = Math.min(H * 0.188, 190);
      bounds.driver = [x, y - h / 2 - w * 0.375 - 6, w, w * 0.75];
    },
    drive(n) {
      const next = Math.min(to, Math.max(from, n));
      if (position === next) return;
      position = next;
      if (state === 'question') start = clock();
      this.park();
      this.controls();
      lastStill = '';
    },
    controls() {
      const choosing = ['question', 'guide'].includes(state);
      controls.clue.setAttribute('aria-label', 'Help me count');
      controls.speaker.hidden = !choosing;
      controls.clue.hidden = state !== 'question';
      // Touching things to keep track is allowed. It is never needed and never scored.
      const touch = state === 'question' && !this.covered;
      things.forEach((id, i) => {
        const el = controls[id];
        el.hidden = !(touch && i < places && this.here(i));
        el.disabled = marked.has(id);
        el.setAttribute('aria-label', 'Number ' + (i + 1) + (el.disabled ? ', counted' : ''));
      });
      road.forEach((id, i) => {
        const el = controls[id];
        el.hidden = !choosing;
        el.setAttribute('aria-label', from + i);
        el.setAttribute('aria-pressed', from + i === position);
      });
      controls.stomp.hidden = !choosing;
      controls.stomp.disabled = state === 'guide' && position !== answer;
      document.querySelector('#status').textContent = choosing
        ? 'Truck on ' + position + (state === 'guide' ? '. Stomp at ' + answer : '. Press Stomp') : '';
    },
    // Is there something to count in this place once the story has played out?
    here(i) {
      if (type === 'take') return i < answer;
      if (type === 'ten') return i >= a;
      return true;
    },
    activate(id) {
      if (id === 'speaker') enter(state, state === 'guide' ? 'brightNumber' : this.prompt);
      else if (id === 'clue') {
        this.result.help = true;
        this.result.first = false;
        this.showCount();
      } else if (things.includes(id)) {
        if (marked.has(id)) return;
        marked.add(id);
        chime([330 * 2 ** (((marked.size - 1) % 12) / 12)]);
        start = clock();
        this.controls();
        lastStill = '';
      } else if (id === 'stomp') {
        if (controls.stomp.disabled) return;
        effect('sine', 150, 42, 0.28, 0.4);
        if (position === answer) {
          this.covered = false;
          this.say(0, 'tell');
          chime([523, 659]);
        } else {
          this.misses++;
          this.result.first = false;
          this.showCount();
        }
      } else if (id.startsWith('stop')) this.drive(from + Number(id.slice(4)) - 1);
    },
    showCount() {
      this.covered = false;
      marked.clear();
      this.step = -1;
      enter('recount', 'countAll');
    },
    keys(key) {
      if (controls.stomp.hidden) return;
      if (key === 'ArrowLeft') return () => this.drive(position - 1);
      if (key === 'ArrowRight') return () => this.drive(position + 1);
      if (key === ' ') return () => this.activate('stomp');
    },
    drag(x, y) {
      if (controls.stomp.hidden || !near(bounds.driver, x, y)) return;
      const initial = position;
      let cancelled = false;
      return {
        move: (dx) => {
          const target = initial + Math.round(dx / this.gap);
          submit(() => {
            if (!cancelled) this.drive(target);
          });
        },
        cancel: () => {
          cancelled = true;
          this.drive(initial);
        },
        end() {}, // Driving never commits an answer.
      };
    },
    advance(t) {
      switch (state) {
        case 'arriving':
        case 'leaving':
          if (t >= Math.max(duration, 1.5)) this.ask();
          break;
        case 'sayStory':
          if (this.part < 2) this.say(this.part + 1, 'sayStory');
          else this.ask();
          break;
        case 'watch':
          this.showCount();
          break;
        case 'question':
          if (!pointer && !offered && t >= Math.max(8, duration + 5)) {
            offered = true;
            enter(state, 'bulb');
          }
          break;
        case 'recount':
        case 'modelCount': {
          const list = this.steps();
          this.step++;
          if (this.step < list.length) enter('modelCount', numberNames[list[this.step].n]);
          else if (this.misses >= 2) {
            this.result.guided = true;
            enter('guide', 'brightNumber');
          } else enter('question', this.prompt);
          break;
        }
        case 'tell':
          if (this.part + 1 < this.sentence().length) this.say(this.part + 1, 'tell');
          else ready();
          break;
      }
    },
    still() {
      return ['question', 'guide', 'recount', 'modelCount', 'tell', 'sayStory', 'watch'].includes(state);
    },
    draw(t) {
      if (state === 'ready') return race(0);
      drawStory(this, t, thing);
    },
  };
}

const blueDot = '#0073d6', goldDot = '#ff9c0b';
function countText(text, x, y, size, color = navy) {
  c.save();
  c.fillStyle = color;
  c.font = '900 ' + size + 'px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y);
  c.restore();
}
function dot(x, y, r, color) {
  oval(x, y, r, r, navy);
  oval(x, y, r - 3, r - 3, color);
  oval(x - r * 0.28, y - r * 0.35, r * 0.26, r * 0.18, '#ffffff9a');
}

// The number sentence across the top. The unknown stays a question mark until it is solved.
function sentenceBar(story) {
  const { type, a, b, answer } = story;
  const told = state === 'tell' ? story.part : -1;
  const solved = state === 'tell';
  const parts = type === 'count' ? [solved ? a : '?']
    : type === 'ten' ? [a, '+', solved ? b : '?', '=', 10]
    : [a, type === 'take' ? '−' : '+', b, '=', solved ? answer : '?'];
  const unknown = type === 'count' ? 0 : type === 'ten' ? 2 : 4;
  const w = 84, left = 690 - ((parts.length - 1) * w) / 2, y = H * 0.095;
  const wide = (parts.length - 1) * w + 150;
  rect(690 - wide / 2, y - 47, wide, 94, '#f6fdff', 44, navy, 6);
  parts.forEach((part, i) => {
    const x = left + i * w;
    if (i === unknown || told === i) rect(x - 39, y - 39, 78, 78, told === i ? '#ffe442' : '#fff3a8', 20, '#ffaf17', 4);
    const color = type === 'count' ? navy : i === 0 ? blueDot : i === 2 ? '#c86800' : navy;
    countText(part, x, y + 3, String(part).length > 1 ? 54 : 66, color);
  });
}

function garageFrame(story, first, count) {
  const [x0, y0, w, h] = bounds[things[first]];
  const [x1, y1] = bounds[things[first + 9]];
  rect(x0 - w / 2 - 15, y0 - h / 2 - 13, x1 - x0 + w + 30, y1 - y0 + h + 26, '#effbff', 26, navy, 6);
  for (let i = first; i < first + 10; i++) {
    const [x, y, cw, ch] = bounds[things[i]];
    rect(x - cw / 2 + 3, y - ch / 2 + 3, cw - 6, ch - 6, i < first + count ? '#d9efff' : '#c6dcec', 12);
  }
}

function drawStory(story, t, thing) {
  const { type, a, b, places, total, answer } = story;
  background();
  rect(0, 0, W, H, gradient(0, H, '#73d4fff5', '#d6f8ffed', '#17419765'));
  sprite('bot', 95, H * 0.15, 149, -0.12);
  if (places <= 5) {
    const ground = H * 0.33 + H * 0.105;
    rect(0, ground - 14, W, 62, gradient(ground - 14, 62, '#5676aa', '#122856'));
    rect(0, ground - 17, W, 5, '#e6fdff');
  } else if (!story.covered) {
    garageFrame(story, 0, Math.min(10, places));
    if (places > 10) garageFrame(story, 10, places - 10);
  }
  const list = story.steps();
  const now = state === 'modelCount' ? list[story.step] : null;
  const told = state === 'tell' ? story.part : -1;
  if (story.covered) doors(story);
  else for (let i = 0; i < places; i++) {
    let [x, y] = bounds[things[i]];
    let shown = type !== 'ten' || i < a || state === 'tell' && told >= 2 || now && i < now.upto;
    let ghost = false;
    if (type === 'take' && i >= answer) {
      const gone = state === 'leaving' ? (quiet ? +(t > 0.8) : smooth((t - 0.45 - (i - answer) * 0.05) / 1)) : 1;
      x += gone * 1300;
      ghost = gone >= 1;
    } else if ((type === 'add' || type === 'teen') && i >= a && state === 'arriving') {
      x += 1200 * (1 - (quiet ? +(t > 0.5) : smooth((t - 0.15 - (i - a) * 0.05) / 1)));
    }
    const second = type === 'add' || type === 'teen' || type === 'ten' ? i >= a : false;
    const counted = now && (type === 'ten' ? i >= a && i < now.upto : i < now.upto) && !ghost;
    const lit = counted && (i === now.upto - 1 || story.step === 0)
      || told === 0 && i < (type === 'take' ? total : a) && type !== 'take'
      || told === 2 && second || told === 4;
    const size = story.size;
    if (ghost || !shown) {
      const [gx, gy] = bounds[things[i]];
      c.save();
      c.setLineDash([10, 9]);
      c.lineWidth = 4;
      c.strokeStyle = type === 'ten' ? goldDot : '#7192b5';
      c.beginPath();
      c.arc(gx, gy, size * 0.3, 0, TAU);
      c.stroke();
      c.restore();
      if (ghost) continue;
    } else {
      if (lit) oval(x, y, size * 0.56, size * 0.5, '#fff28c');
      shadow(x, y + size * 0.4, size * 0.5, size * 0.08, 0.4);
      const img = art[thing];
      const w = size * Math.min(1, img.width / img.height) * (img.width > img.height ? 1.04 : 0.95);
      sprite(thing, x, y, w);
    }
    if (counted) {
      const first = story.step === 0 && list[0].upto > 1;
      if (!first || i === now.upto - 1) {
        const n = type === 'ten' ? i - a + 1 : i + 1;
        const r = Math.max(25, size * 0.22);
        oval(x, y, r + 4, r + 4, navy);
        oval(x, y, r, r, '#fff');
        countText(n, x, y + 2, r * (n > 9 ? 1.1 : 1.45));
      }
    } else if (marked.has(things[i])) dot(x, y, Math.max(16, size * 0.15), second ? goldDot : blueDot);
    // A colored bar under each thing shows which group it came from.
    if (!ghost && shown && type !== 'count' && type !== 'take')
      rect(x - size * 0.3, y + size * 0.43, size * 0.6, 8, second ? goldDot : blueDot, 4, '#fff', 2);
  }
  sentenceBar(story);
  if (!controls.speaker.hidden) speaker();
  if (!controls.clue.hidden) {
    if (offered) oval(bounds.clue[0], bounds.clue[1], 66, 66, '#fff6a2');
    bulb(t);
  }
  numberRoad(story);
}

// Two closed garages with only their numbers showing.
function doors(story) {
  const groups = story.type === 'take' ? [story.a] : [story.a, story.b];
  groups.forEach((n, i) => {
    const x = groups.length === 1 ? 690 : 465 + i * 450, y = H * 0.345, w = 350, h = H * 0.28;
    shadow(x, y + h / 2, w * 0.6, 20);
    rect(x - w / 2, y - h / 2, w, h, navy, 26);
    rect(x - w / 2 + 9, y - h / 2 + 9, w - 18, h - 18, i ? '#ffb23d' : '#49b5ff', 20);
    for (let k = 1; k < 6; k++) rect(x - w / 2 + 9, y - h / 2 + (k * h) / 6, w - 18, 5, '#10205044');
    oval(x, y, h * 0.34, h * 0.34, '#fff');
    countText(n, x, y + 4, h * (n > 9 ? 0.4 : 0.5));
    if (story.type === 'take') {
      // A sign for the ones that left.
      rect(x + w / 2 + 36, y - 52, 176, 104, '#ffb23d', 22, navy, 6);
      countText('−' + story.b, x + w / 2 + 112, y + 3, 62);
      poly(navy, x + w / 2 + 160, y - 20, x + w / 2 + 196, y, x + w / 2 + 160, y + 20);
    }
  });
}

function numberRoad(story) {
  const { from, to, answer } = story;
  const first = bounds.stop1, last = bounds['stop' + (to - from + 1)];
  const [, y, w, h] = first;
  const top = y - h / 2;
  const guide = state === 'guide';
  c.save();
  if (controls.stomp.hidden) c.globalAlpha = 0.45;
  const left = first[0] - w / 2 - 15, right = last[0] + w / 2 + 15;
  rect(left - 4, top - 5, right - left + 8, h + 19, navy, 23);
  rect(left, top, right - left, h + 8, gradient(top, h, '#547cba', '#22397a'), 20);
  for (let n = from; n <= to; n++) {
    const [x] = bounds['stop' + (n - from + 1)];
    const parked = n === position, hit = guide && n === answer;
    if (hit) rect(x - w / 2 - 9, top - 7, w + 18, h + 16, '#ffdf31', 24, navy, 4);
    rect(x - w / 2, top + 3, w, h - 4, hit ? '#fff17a' : parked ? '#80ffe1' : '#f1fbff', 17, parked ? '#009681' : navy, 5);
    countText(n, x, y + 3, Math.min(h * 0.78, n > 9 ? w * 0.68 : w * 0.95));
  }
  const [x, cy, size] = bounds.driver;
  shadow(x, top - 6, size * 0.56, 12);
  sprite(selected(chosen.ride).picture, x, cy, size);
  if (controls.stomp.disabled) c.globalAlpha = 0.48;
  action('STOMP', 0, 'stomp');
  c.restore();
}
