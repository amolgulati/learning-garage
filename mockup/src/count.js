// One picture story. The player can visit the parked trucks in any order.
const counting = {
  subject: 'math',
  trucks: ['truck1', 'truck2', 'truck3', 'truck4', 'truck5'],
  layout: placeCountRound,
  controls: updateCountControls,
  activate: activateCount,
  draw: drawCountRound,
  still: isCountStill,
  advance: advanceCount,
  keys(key) {
    if (controls.stomp.hidden) return;
    if (key === 'ArrowLeft') return () => drive(position - 1);
    if (key === 'ArrowRight') return () => drive(position + 1);
    if (key === ' ') return () => this.activate('stomp');
  },
  drag(x, y) {
    if (controls.stomp.hidden || !near(bounds.driver, x, y)) return;
    const initial = position;
    let cancelled = false;
    return {
      move(dx) {
        const target = initial + Math.round(dx / spacing);
        submit(() => {
          if (!cancelled) drive(target);
        });
      },
      cancel() {
        cancelled = true;
        drive(initial);
      },
      end() {}, // Driving never commits a total.
    };
  },
  begin() {
    resetCount();
    enter('arriving', 'join');
  },
};
const numberClips = ['one', 'two', 'three', 'four', 'five'];
const marked = new Set();
const stops = [1, 2, 3, 4, 5, 6, 7], spacing = 144;
let pointNext, offered, mistakes, modelIndex, position = 1;

function placeCountRound() {
  counting.trucks.forEach((id, i) => {
    bounds[id] = [267 + i * 197 + (i >= 3 ? 55 : 0), H * 0.36, 194, 178];
  });
  for (const n of stops) bounds['stop' + n] = [258 + (n - 1) * spacing, H * 0.735, 116, H * 0.11];
  bounds.stomp = [640, H - 73, 352, 106];
  placeDriver();
}

function placeDriver() {
  const [x, y, , h] = bounds['stop' + position];
  const w = H * 0.188;
  bounds.driver = [x, y - h / 2 - w * 0.375 - 6, w, w * 0.75];
}

function drive(n) {
  const next = Math.min(7, Math.max(1, n));
  if (position === next) return;
  position = next;
  if (state === 'total') start = clock();
  placeDriver();
  updateCountControls();
  lastStill = '';
}

function resetCount() {
  marked.clear();
  pointNext = offered = false;
  mistakes = 0;
  modelIndex = -1;
  position = 1;
  placeDriver();
}

function updateCountControls() {
  const tapping = state === 'counting';
  const choosing = ['total', 'tryAgain', 'showFive'].includes(state);
  controls.clue.setAttribute('aria-label', 'Help me count');
  controls.speaker.hidden = !(tapping || choosing);
  controls.clue.hidden = controls.speaker.hidden || state === 'showFive';
  counting.trucks.forEach((id, i) => {
    const el = controls[id];
    el.hidden = !tapping;
    el.disabled = marked.has(id);
    el.setAttribute('aria-label', 'Truck ' + (i + 1) + (el.disabled ? ', counted' : ''));
  });
  for (const n of stops) {
    const el = controls['stop' + n];
    el.hidden = !choosing;
    el.setAttribute('aria-pressed', n === position);
  }
  controls.stomp.hidden = !choosing;
  controls.stomp.disabled = state === 'showFive' && position !== 5;
  document.querySelector('#status').textContent = tapping ? marked.size + (marked.size === 1 ? ' truck' : ' trucks') + ' counted'
    : choosing ? 'Truck on ' + position + (state === 'showFive' ? '. Stomp at 5' : '. Press Stomp')
    : state === 'ready' ? '3 + 2 = 5' : '';
}

function activateCount(id) {
  if (id === 'speaker') {
    enter(state, state === 'counting' ? 'touch' : 'howMany');
  } else if (state === 'counting') {
    if (id === 'clue') {
      pointNext = true;
      enter(state, 'light');
    } else if (counting.trucks.includes(id) && !marked.has(id)) {
      marked.add(id);
      const note = [392, 440, 494, 523, 587][marked.size - 1];
      chime([note]);
      lastStill = '';
      if (marked.size === counting.trucks.length) {
        pointNext = offered = false;
        enter('total', 'howMany');
      } else {
        updateCountControls();
        start = clock();
      }
    }
  } else if (id === 'clue') {
    enter('recount', 'recount');
  } else if (id === 'stomp' && !controls.stomp.disabled) {
    if (position === 5) enter('firstGroup', 'firstGroup');
    else {
      mistakes++;
      enter('recount', 'recount');
    }
  } else if (id.startsWith('stop')) drive(Number(id.slice(4)));
}

function advanceCount(t) {
  switch (state) {
    case 'arriving':
      enter('counting', 'touch');
      break;
    case 'counting':
    case 'total':
      if (!pointer && !offered && !pointNext && t >= Math.max(8, duration + 5)) {
        offered = true;
        enter(state, 'bulb');
      }
      break;
    case 'recount':
      modelIndex = 0;
      enter('modelCount', numberClips[modelIndex]);
      break;
    case 'modelCount':
      if (++modelIndex < numberClips.length) enter('modelCount', numberClips[modelIndex]);
      else if (mistakes >= 2) enter('showFive', 'pickFive');
      else enter('tryAgain', 'howMany');
      break;
    case 'firstGroup':
      enter('secondGroup', 'secondGroup');
      break;
    case 'secondGroup':
      enter('allTrucks', 'allTrucks');
      break;
    case 'allTrucks':
      ready();
      break;
  }
}

function isCountStill() {
  return ['counting', 'total', 'tryAgain', 'showFive', 'recount', 'modelCount',
    'firstGroup', 'secondGroup', 'allTrucks'].includes(state);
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
function parkedTruck(id, i, t, lit) {
  const [x, y] = bounds[id];
  const arriving = i >= 3 && state === 'arriving';
  const offset = arriving ? 510 * (1 - (quiet ? +(t >= 1.4) : smooth((t - 0.96) / 1.24))) : 0;
  c.save();
  c.translate(x + offset, y);
  if (lit) {
    rect(-95, -92, 190, 184, '#fff796', 34, '#ffaf17', 6);
    poly(navy, -25, -119, 25, -119, 0, -91);
    poly('#ffe01b', -15, -115, 15, -115, 0, -98);
  }
  shadow(0, 71, 105, 15);
  c.scale(-1, 1);
  sprite('carrier', 0, 0, 190);
  c.restore();
  const model = state === 'modelCount';
  if (model && i <= modelIndex) countText(i + 1, x + 25, y - 14, 64);
  else if (marked.has(id) && !model) dot(x + 25, y - 16, 27, i < 3 ? blueDot : goldDot);
}

function numberRoad() {
  const [, y, , h] = bounds.stop1;
  const top = y - h / 2;
  const guide = state === 'showFive';
  c.save();
  if (controls.stomp.hidden) c.globalAlpha = 0.55;
  rect(185, top - 5, 1010, h + 19, navy, 23);
  rect(189, top, 1002, h + 8, gradient(top, h, '#547cba', '#22397a'), 20);
  for (const n of stops) {
    const [x, , w] = bounds['stop' + n];
    const parked = n === position;
    if (guide && n === 5) {
      rect(x - w / 2 - 9, top - 7, w + 18, h + 16, '#ffdf31', 24, navy, 4);
    }
    const color = guide && n === 5 ? '#fff17a' : parked ? '#80ffe1' : '#f1fbff';
    rect(x - w / 2, top + 3, w, h - 4, color, 17, parked ? '#009681' : navy, 5);
    if (guide && n === 5) star(x - 38, y, 12, navy);
    countText(n, x, y, h * 0.78);
    if (n < 7) rect(x + w / 2 + 8, y - 4, 14, 8, '#ffe462', 4);
  }
  const [x, cy, w] = bounds.driver;
  shadow(x, top - 6, w * 0.56, 12);
  sprite('truck', x, cy, w);
  if (controls.stomp.disabled) c.globalAlpha = 0.48;
  action('STOMP', 0, 'stomp');
  c.restore();
}

function equation() {
  const y = H * 0.644;
  rect(254, y - 84, 870, 169, '#f3fcff', 40, navy, 8);
  const phase = state === 'firstGroup' ? 0 : state === 'secondGroup' ? 1 : 2;
  for (let i = 0; i <= phase; i++) {
    const x = 395 + 285 * i;
    if (i) countText(i === 1 ? '+' : '=', x - 143, y - 20, 88);
    if (i === phase && state !== 'ready') rect(x - 106, y - 70, 212, 140, '#fff195', 30);
    const n = [3, 2, 5][i];
    countText(n, x, y - 20, 92);
    for (let j = 0; j < n; j++)
      dot(x + (j - (n - 1) / 2) * 34, y + 44, 15, i === 1 || j >= 3 ? goldDot : blueDot);
  }
}

function drawCountRound(t) {
  background();
  rect(0, 0, W, H, gradient(0, H, '#73d4fff5', '#d6f8ffed', '#17419765'));
  const road = H * 0.36 + 70;
  rect(0, road - 24, W, 68, gradient(road - 24, 68, '#5676aa', '#122856'));
  rect(0, road - 27, W, 5, '#e6fdff');
  const solved = ['firstGroup', 'secondGroup', 'allTrucks', 'ready'].includes(state);
  const tapping = state === 'counting';
  const joining = state === 'arriving';
  const message = joining ? 'Here come more trucks!' : tapping ? 'Tap each truck once'
    : solved ? 'Five trucks in all!' : ['modelCount', 'recount'].includes(state)
      ? 'Count both groups' : state === 'showFive' ? 'Drive to 5. Then Stomp!' : 'How many? Drive and Stomp!';
  sprite('bot', 95, H * 0.15, 149, -0.12);
  rect(298, H * 0.099 - 44, 780, 88, '#f6fdff', 44, navy, 6);
  countText(message, 688, H * 0.099, 48);
  const next = tapping && pointNext && counting.trucks.find(id => !marked.has(id));
  counting.trucks.forEach((id, i) => {
    const lit = id === next || (state === 'modelCount' && i === modelIndex)
      || (state === 'firstGroup' && i < 3) || (state === 'secondGroup' && i >= 3);
    parkedTruck(id, i, t, lit);
  });
  for (const [x, w, color] of [[177, 574, blueDot], [823, 377, goldDot]]) {
    rect(x, road + 26, w, 13, color, 7, '#fff', 3);
  }
  if (!controls.speaker.hidden) speaker();
  if (!controls.clue.hidden) {
    if (offered && !pointNext && (tapping || state === 'total'))
      oval(bounds.clue[0], bounds.clue[1], 66, 66, '#fff6a2');
    bulb(t);
  }
  if (solved) {
    equation();
    if (state === 'ready') action('LAUNCH', performance.now() / 1000);
  } else if (tapping) {
    // A second view of the same two groups, one dot per marked truck.
    const y = H * 0.745;
    rect(302, y - 66, 774, 132, '#effbff', 64, navy, 7);
    counting.trucks.forEach((id, i) => {
      const x = 410 + i * 123 + (i >= 3 ? 65 : 0);
      if (marked.has(id)) dot(x, y, 40, i < 3 ? blueDot : goldDot);
      else oval(x, y, 40, 40, '#c0d9ea');
    });
  } else if (!joining) numberRoad();
}
