// One picture story. The player can visit the parked trucks in any order.
const counting = {
  subject: 'math',
  trucks: ['truck1', 'truck2', 'truck3', 'truck4', 'truck5'],
  totals: [3, 5, 2],
  begin() {
    resetCount();
    enter('arriving', 'join');
  },
};
const numberClips = ['one', 'two', 'three', 'four', 'five'];
const marked = new Set();
let pointNext, offered, mistakes, modelIndex;

function placeCountRound() {
  counting.trucks.forEach((id, i) => {
    bounds[id] = [267 + i * 197 + (i >= 3 ? 55 : 0), H * 0.36, 194, 178];
  });
  counting.totals.forEach((n, i) => {
    bounds['total' + n] = [417 + i * 272, H * 0.756, 224, Math.min(194, H * 0.251)];
  });
}

function resetCount() {
  marked.clear();
  pointNext = offered = false;
  mistakes = 0;
  modelIndex = -1;
  // Move the answer between rounds so its position is no clue.
  shuffleTotals();
  resize();
}

function shuffleTotals() {
  counting.totals = Math.random() < 0.5 ? [3, 2] : [2, 3];
  counting.totals.splice(Math.floor(Math.random() * 3), 0, 5);
}

function updateCountControls() {
  const math = turn === counting;
  const tapping = state === 'counting';
  const choosing = ['total', 'tryAgain', 'showFive'].includes(state);
  controls.clue.setAttribute('aria-label', math ? 'Help me count' : 'Help me blend');
  if (math) {
    controls.speaker.hidden = !(tapping || choosing);
    controls.clue.hidden = controls.speaker.hidden || state === 'showFive';
  }
  counting.trucks.forEach((id, i) => {
    const el = controls[id];
    el.hidden = !tapping;
    el.disabled = marked.has(id);
    el.setAttribute('aria-label', 'Truck ' + (i + 1) + (el.disabled ? ', counted' : ''));
  });
  for (const n of counting.totals) {
    const el = controls['total' + n];
    el.hidden = !choosing;
    el.disabled = state === 'showFive' && n !== 5;
  }
  document.querySelector('#status').textContent = tapping ? marked.size + (marked.size === 1 ? ' truck' : ' trucks') + ' counted'
    : state === 'ready' && math ? '3 + 2 = 5' : '';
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
  } else if (id === 'total5') {
    enter('firstGroup', 'firstGroup');
  } else {
    // Neither a requested demonstration nor a replay spends the retry.
    if (id !== 'clue') mistakes++;
    enter('recount', 'recount');
  }
}

function advanceCount(t) {
  switch (state) {
    case 'arriving':
      enter('counting', 'touch');
      break;
    case 'counting':
    case 'total':
      if (!offered && !pointNext && t >= 8) {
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

function totalButton(n) {
  const id = 'total' + n;
  const [x, y, w, h] = bounds[id];
  const guide = state === 'showFive';
  c.save();
  c.translate(x, y + (pressed === id ? 6 : 0));
  if (guide && n !== 5) c.globalAlpha = 0.42;
  // Fade the choices while the robot counts, when they can't be tapped.
  else if (['recount', 'modelCount'].includes(state)) c.globalAlpha = 0.67;
  const a = w / 2, b = h / 2;
  shadow(0, b + 5, a * 1.3, 21);
  if (guide && n === 5) rect(-a - 12, -b - 12, w + 24, h + 30, '#fff591', 40);
  rect(-a, -b + 8, w, h, navy, 34, navy, 5);
  rect(-a, -b, w, h, gradient(-b, h, '#6ff4ff', '#2082e9', '#1d4abd'), 34, navy, 7);
  rect(-a + 12, -b + 12, w - 24, h - 24,
    guide && n === 5 ? '#ffeb71' : gradient(-b, h, 'white', '#d6f3ff'), 24, navy, 4);
  countText(n, 0, 0, h * 0.76);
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
  rect(0, road - 24, W, 84, gradient(road - 24, 84, '#5676aa', '#122856'));
  rect(0, road - 27, W, 5, '#e6fdff');
  const solved = ['firstGroup', 'secondGroup', 'allTrucks', 'ready'].includes(state);
  const tapping = state === 'counting';
  const joining = state === 'arriving';
  const message = joining ? 'Here come more trucks!' : tapping ? 'Tap each truck once'
    : solved ? 'Five trucks in all!' : ['modelCount', 'recount'].includes(state)
      ? 'Count both groups' : 'How many in all?';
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
  } else if (!joining) counting.totals.forEach(totalButton);
}
