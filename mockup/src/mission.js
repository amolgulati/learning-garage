// The mission, learner and collection travel together in one save and one backup.
const saveKey = 'garage.learning.1';
const fewestTurns = 4;
const rolling = ['carrier', 'wheel', 'bus', 'van', 'bike', 'train'];
const standing = ['carrier', 'wheel', 'duck', 'frog', 'crab', 'fish', 'chick', 'bug', 'cake', 'hen', 'snail', 'rose'];

let learner, progress, missionLast = false, currentPlan = null;
let scenes = [], sceneIndex = 0, afterScenes, levelName = '';
let lastRead, newerSave = null, saveFailed = false, saving = Promise.resolve();
let cancelRestore, lockTimedOut = false;
let timedFrom = null, ending = false;

function today(now = new Date()) {
  return Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
}

const whole = (n, max = 1e6) => Number.isInteger(n) && n >= 0 && n <= max;
const seconds = n => Number.isFinite(n) && n >= 0 && n <= 1e7;
const flag = value => typeof value === 'boolean';
function validPlan(plan) {
  if (!plan || !['math', 'reading'].includes(plan.subject)) return false;
  const { subject, skill, type, key, word, others, blocks, a, b, total, answer } = plan;
  if (typeof key !== 'string' || typeof type !== 'string') return false;
  const step = bank[subject].find(s => s.id === skill);
  if (!step || !flag(plan.model) || ['easy', 'probe', 'review'].some(k => k in plan && !flag(plan[k]))) return false;
  if (subject === 'math') {
    if (type !== step.kind || !flag(plan.hidden) || (plan.hidden && !['add', 'take'].includes(type))
      || !whole(a, 20) || !a || !whole(b, 9) || !whole(total, 20) || total < step.min || total > step.max
      || !whole(answer, 20) || !answer || key !== type + ':' + a + ',' + b) return false;
    if (type === 'count') return b === 0 && total === a && answer === a;
    if (!b) return false;
    if (type === 'take') return total === a && answer === a - b;
    if (total !== a + b) return false;
    if (type === 'ten') return total === 10 && answer === b;
    return answer === total && (type === 'add' || (type === 'teen' && a === 10));
  }
  if (!step.turns.includes(type) || !step.words.includes(word) || key !== type + ':' + word) return false;
  if (type === 'sentence') {
    // Each wrong picture differs from the sentence in exactly one part.
    const mine = partsOf(word), known = bank.reading.filter(s => s.turns[0] === 'sentence').flatMap(s => s.words).map(partsOf);
    return Array.isArray(others) && others.length === 2 && others[0] !== others[1] && others.every(other => {
      if (typeof other !== 'string') return false;
      const parts = partsOf(other), changed = ['who', 'place', 'thing'].filter(k => parts[k] !== mine[k]);
      return sceneOf(parts) === other && changed.length === 1 && mine[changed[0]] && parts[changed[0]]
        && known.some(x => x[changed[0]] && x[changed[0]] === parts[changed[0]])
        && (!parts.place || known.some(x => x.place === parts.place && x.where === parts.where))
        && !alikeInScenes.some(group => group.includes(parts[changed[0]]) && group.includes(mine[changed[0]]));
    });
  }
  if (type === 'picture') {
    if (!Array.isArray(others) || ![1, 2].includes(others.length)) return false;
    const pictures = [word, ...others];
    return new Set(pictures).size === pictures.length && pictures.every(w =>
      bank.reading.some(s => s.words.includes(w)) && Object.hasOwn(images, w))
      && !alike.some(group => pictures.filter(w => group.includes(w)).length > 1);
  }
  if (!Array.isArray(blocks) || blocks.some(row => !Array.isArray(row) || row.length !== 3
    || row.some(v => typeof v !== 'string' || (v.length !== 1 && !pairs.includes(v))))) return false;
  // Reuse the lesson's checks for row size, drawing and exactly one correct choice.
  try { turnFor(plan); return true; } catch { return false; }
}

function validPending(p, m) {
  if (!p || !validPlan(p.plan) || p.plan.subject !== m.subject || !flag(p.last)
    || (p.last && m.turns < fewestTurns - 1) || !whole(p.space, p.plan.type === 'build' ? p.plan.blocks.length - 1 : 0)
    || (p.plan.type === 'build' && isSilent(p.plan.word, p.space)) || !whole(p.misses, 2)) return false;
  const r = p.result;
  return r && [r.first, r.help, r.guided].every(flag) && !(r.first && (r.help || r.guided || p.misses));
}

function validLine(x) {
  return x && whole(x.day) && whole(x.turns) && whole(x.counted, x.turns) && whole(x.right, x.counted) && seconds(x.seconds);
}
function validBackup(data) {
  const m = data?.mission, crew = data?.crew;
  if (data?.version !== 1 || fromNewer(data) || !whole(data.revision, Number.MAX_SAFE_INTEGER) || !whole(data.ahead)
    || ![3, 5, 8].includes(data.minutes) || !validCrew(crew)) return false;
  if (!m || !whole(m.day) || !m.day || data.ahead > m.day || !whole(m.turns, 100) || !seconds(m.seconds)
    || !whole(m.allowed, 99) || !m.allowed || !whole(m.finished, m.allowed)
    || !['reading', 'math'].includes(m.subject) || !Number.isFinite(m.left) || m.left < 0 || m.left > 1
    || !flag(m.launch) || m.launch !== (m.left === 0) || (m.launch && m.turns < fewestTurns)
    || (m.pending !== null && (m.launch || !validPending(m.pending, m)))
    || (m.finished === m.allowed && (m.pending || m.turns))) return false;
  return Array.isArray(data.log) && data.log.length <= 200 && data.log.every((x, i) =>
    validLine(x) && x.day <= m.day && (!i || x.day > data.log[i - 1].day))
    && createLearner.valid(data.learner) && data.learner.day === m.day;
}

// An older copy can still be open after an update. It may not know every prize or
// reading step in a newer save, so it must never write over one.
const fromNewer = saved => Number.isFinite(saved?.edition) && saved.edition > edition;

function loadProgress() {
  let saved, oldCrew;
  try {
    const raw = localStorage.getItem(saveKey);
    saved = JSON.parse(raw);
    newerSave = fromNewer(saved) ? raw : null;
    if (raw !== null && (saved?.version !== 1 || newerSave)) throw Error('Unknown save format');
    if (!saved?.crew) {
      const old = localStorage.getItem(ridesKey);
      try { oldCrew = JSON.parse(old); } catch { /* Leave a damaged older collection untouched. */ }
    }
    lastRead = raw;
  } catch {
    // An unreadable record may contain good progress. Leave it alone.
    lastRead = undefined;
    saveFailed = true;
  }
  startProgress(saved, oldCrew);
  if (oldCrew && lastRead !== undefined) saveProgress();
}

function startProgress(saved, oldCrew) {
  const m = saved?.mission || {};
  const log = Array.isArray(saved?.log) ? saved.log : [];
  const previous = chosen;
  chosen = crewFrom(saved?.crew ?? oldCrew);
  progress = {
    version: 1, revision: whole(saved?.revision, Number.MAX_SAFE_INTEGER) ? saved.revision : 0,
    learner: saved?.learner ?? null, crew: chosen,
    ahead: whole(saved?.ahead) ? saved.ahead : 0,
    minutes: [3, 5, 8].includes(saved?.minutes) ? saved.minutes : 5,
    mission: {
      day: whole(m.day) ? m.day : 0, turns: whole(m.turns, 100) ? m.turns : 0,
      seconds: seconds(m.seconds) ? m.seconds : 0, finished: whole(m.finished, 99) ? m.finished : 0,
      allowed: whole(m.allowed, 99) && m.allowed ? m.allowed : 1, subject: m.subject === 'math' ? 'math' : 'reading',
      left: Number.isFinite(m.left) && m.left >= 0 && m.left <= 1 ? m.left : 1,
      launch: false, pending: null,
    },
    // Older logs had no way to distinguish practice from independent attempts.
    log: log.map(x => x && x.counted === undefined ? { ...x, counted: 0, right: 0 } : x)
      .filter(validLine).slice(-200),
  };
  const mission = progress.mission;
  mission.finished = Math.min(mission.finished, mission.allowed);
  if (!dayFinished() && mission.day > 0) {
    mission.launch = mission.turns >= fewestTurns && mission.left === 0;
    if (!mission.launch && validPending(m.pending, mission)) mission.pending = m.pending;
  }
  openDay(true);
  if (previous && previous.place !== chosen.place) paintArena();
}

const dayFinished = () => progress.mission.finished >= progress.mission.allowed;
function openDay(loading = false) {
  const m = progress.mission;
  // A clock correction should not lock out the next day. An unfinished mission
  // keeps its starting day, even when it is resumed after midnight.
  const now = today();
  const jump = m.day - (now + progress.ahead);
  if (jump > 1) progress.ahead += jump + 1;
  const date = now + progress.ahead;
  const continuing = m.day > 0 && (m.turns || m.pending) && !dayFinished() && jump <= 1;
  const day = continuing ? m.day : Math.max(date, m.day);
  if (!loading && day === m.day) return false;
  if (day !== m.day) {
    progress.mission = { day, turns: 0, seconds: 0, finished: 0, allowed: 1,
      subject: day % 2 ? 'math' : 'reading', left: 1, launch: false, pending: null };
  }
  learner = createLearner({ bank, spelling, alike, pictures: Object.keys(images), saved: progress.learner, day });
  return true;
}

// Recheck inside the write as well. A storage event can still be waiting in another tab's queue.
function syncProgress() {
  if (!progress || lastRead === undefined) return;
  const raw = localStorage.getItem(saveKey);
  if (raw === lastRead) return;
  const saved = JSON.parse(raw);
  if (fromNewer(saved)) {
    window.location?.reload(); // The installed game is newer than this tab.
    throw Error('Newer save');
  }
  if (raw !== null && (saved?.version !== 1 || (saved.revision ?? 0) < progress.revision)) throw Error('Unrecognized save');
  lastRead = raw;
  timedFrom = null;
  if (voice) voice.stop();
  startProgress(saved);
  closeReport();
}
function checkStorage() {
  try { syncProgress(); } catch { saveFailed = true; }
}
window.addEventListener('storage', event => {
  if (event.key === saveKey || event.key === null) checkStorage();
});

function saveProgress(replacement = null) {
  cancelRestore?.();
  const owner = progress, { revision } = progress;
  if (!replacement) progress.learner = learner.save();
  const write = () => {
    if (owner !== progress || lastRead === undefined) return false;
    // A restore that had to wait must not replace anything saved since.
    if (replacement && revision !== progress.revision) return false;
    // Never replace the turn partway through its input handler on browsers without locks.
    if (localStorage.getItem(saveKey) !== lastRead) {
      queueMicrotask(checkStorage);
      return false;
    }
    const record = { ...(replacement || progress), edition, revision: progress.revision + 1 };
    const raw = JSON.stringify(record);
    localStorage.setItem(saveKey, raw);
    lastRead = raw;
    saveFailed = false;
    if (replacement) startProgress(record);
    else progress.revision = record.revision;
    return true;
  };
  // The write is synchronous. Let play continue as soon as it finishes, even
  // if the browser never settles the lock request.
  saving = new Promise(resolve => {
    let done = false, timer;
    const finish = (cancelled = false) => {
      if (done) return false;
      done = true;
      clearTimeout(timer);
      if (replacement) cancelRestore = null;
      let saved = false;
      try { saved = !cancelled && write(); } catch { saveFailed = true; }
      resolve(saved);
      return saved;
    };
    const once = () => finish();
    try {
      const locks = globalThis.navigator?.locks;
      if (!locks || lockTimedOut) return once();
      const controller = new AbortController();
      if (replacement) cancelRestore = () => {
        finish(true);
        controller.abort();
      };
      // Give other tabs a short turn. Don't pay the same delay on every hint.
      timer = setTimeout(() => {
        lockTimedOut = true;
        controller.abort();
        once();
      }, 250);
      locks.request(saveKey, { signal: controller.signal }, once).catch(once);
    } catch {
      once(); // The browser may refuse locks, particularly in a local file.
    }
  });
  return saving;
}

function turnFor(plan) {
  const { type, word, others, blocks: rows, model } = plan;
  if (type === 'sentence') return readSentence({ word, others, model });
  if (type === 'picture') {
    const tip = plan.skill === 'pairs' ? 'pairSound' : plan.skill === 'silent-e' ? 'quietE' : undefined;
    return readWord({ word, others, model, tip });
  }
  if (type === 'build') return buildWord({ word, blocks: rows, model });
  if (type === 'first') return buildWord({ word, blocks: rows, model, firstOnly: true });
  const list = type === 'take' ? rolling : standing;
  return numberStory({ ...plan, thing: list[Math.floor(Math.random() * list.length)] });
}

// Count time between steps, including Launch and the closing scenes. An unattended
// button can add at most 30 seconds. The sound clock stops in the background.
function dayLog() {
  const day = progress.mission.day;
  if (progress.log.at(-1)?.day !== day) {
    progress.log.push({ day, seconds: 0, turns: 0, counted: 0, right: 0 });
    if (progress.log.length > 200) progress.log.shift();
  }
  return progress.log.at(-1);
}
function countTime() {
  if (timedFrom === null) return;
  const now = clock(), spent = Math.max(0, Math.min(30, now - timedFrom));
  timedFrom = now;
  if (!ending) progress.mission.seconds += spent;
  if (spent) dayLog().seconds += spent;
}

function turnsLeft() {
  const { turns, seconds } = progress.mission;
  // Reserve the showdown introduction, counts, flight, prize and closing scenes.
  // Allow eight seconds to play with the slime, with no limit on actual play.
  const prize = nextPrize();
  const reveal = lengths[prize.prompt] + revealTime(lengths[prize.clip]);
  const scenes = ['showdown', 'gooLast', 'gooBye', 'saved', 'allDone'];
  const closing = scenes.reduce((sum, clip) => sum + lengths[clip] + 0.25, 0);
  const launch = ['pump', ...powerUp.counts, 'pull'].reduce((sum, clip) => sum + lengths[clip], 6.57);
  const endingTime = closing + launch + reveal + 8 + lengths.clean + 0.4;
  const pace = turns ? seconds / turns : 25;
  const estimate = Math.round((progress.minutes * 60 - endingTime - seconds) / Math.max(7, pace));
  return Math.max(0, fewestTurns - turns, Math.min(6 * progress.minutes - turns, estimate));
}

function startMission() {
  askedToFling = askedToRead = false;
  const mission = progress.mission;
  const fresh = !mission.turns && !mission.pending;
  const known = progress.log.length > 0;
  whenReady(() => {
    timedFrom = clock();
    ending = false;
    if (mission.launch) {
      missionLast = true;
      turn = { controls() {}, draw() { race(0); } };
      enter('ready');
    } else playScenes(fresh
      ? [{ clip: known ? 'welcomeBack' : 'hello', who: 'bot' }, { clip: 'gooStart', who: 'goo' }]
      : [{ clip: 'welcomeBack', who: 'bot' }], beginTurn);
  });
}
function beginTurn() {
  countTime();
  const saved = progress.mission.pending;
  const left = turnsLeft();
  missionLast = saved?.last ?? (left <= 1);
  // After a guided answer, give the player a familiar pair to finish with.
  const easy = missionLast || (left === 2 && turn?.result?.guided);
  const plan = saved?.plan ?? learner.next(progress.mission.subject, { easy });
  begin(turnFor(plan));
  if (saved) {
    if (saved.space) turn.startSpace(saved.space);
    Object.assign(turn.result, saved.result);
    turn.misses = saved.misses;
    if (plan.type === 'picture') retry = !turn.result.first;
    // Hearing one word still leaves a second try.
    if (plan.type === 'sentence') retry = turn.misses > 0;
    if (turn.misses >= 2 || (!turn.row && turn.result.guided)) {
      turn.result.guided = true;
      if (turn.subject === 'math') turn.showCount();
      else enter('guide', turn.row ? (plan.type === 'first' ? 'hitLetter' : 'bright') : 'hitBright');
    }
  }
  currentPlan = plan;
  rememberTurn();
}

// All three activities enter a feedback step immediately after a hint or miss.
function rememberTurn() {
  if (!currentPlan || !turn?.result) return;
  const { first, help, guided } = turn.result;
  progress.mission.pending = { plan: currentPlan, result: { first, help, guided },
    misses: turn.misses || 0, space: turn.space || 0, last: missionLast };
  saveProgress();
}
function turnSolved() {
  if (!currentPlan) return;
  countTime();
  const { mission } = progress;
  const { levelUp, counted, right } = learner.report(currentPlan, turn.result);
  levelName = levelUp || '';
  mission.turns++;
  mission.subject = currentPlan.subject === 'reading' ? 'math' : 'reading';
  const line = dayLog();
  line.turns++;
  if (counted) {
    line.counted++;
    if (right) line.right++;
  }
  currentPlan = mission.pending = null;
  mission.launch = missionLast;
  const left = missionLast ? 0 : Math.max(1, turnsLeft());
  mission.left = Math.min(mission.left, left / (mission.turns + left));
  saveProgress();
}

// The stunt is over. Say what changed, then carry on.
function nextTurn() {
  const { mission } = progress;
  countTime();
  const list = [];
  if (levelName) list.push({ clip: 'levelUp', who: 'bot', level: true });
  const left = turnsLeft(), before = mission.turns - 1;
  if (left <= 1) list.push({ clip: 'showdown', who: 'bot' }, { clip: 'gooLast', who: 'goo' });
  else if (before < (before + 1 + left) / 2 && mission.turns >= (mission.turns + left) / 2)
    list.push({ clip: 'halfway', who: 'bot' }, { clip: 'gooHalf', who: 'goo' });
  levelName = '';
  playScenes(list, beginTurn);
}

function countMission() {
  countTime();
  ending = true;
  const { mission } = progress;
  mission.finished++;
  mission.turns = mission.seconds = 0;
  mission.left = 1;
  missionLast = mission.launch = false;
  currentPlan = mission.pending = null;
  const prize = earnItem();
  saveProgress();
  return prize;
}
function missionFinished() {
  playScenes([{ clip: 'gooBye', who: 'goo', beaten: true }, { clip: 'saved', who: 'bot', beaten: true }],
    () => startSmash());
}
function dayDone() {
  playScenes([{ clip: 'allDone', who: 'bot', beaten: true }], goHome);
}
function goHome() {
  const played = timedFrom !== null;
  countTime();
  timedFrom = null;
  currentPlan = turn = null;
  levelName = '';
  openDay();
  if (played) saveProgress();
  enter('start');
}

// ----- short scenes between turns

function playScenes(list, then) {
  scenes = list;
  sceneIndex = 0;
  afterScenes = then;
  if (!list.length) return then();
  enter('scene', list[0].clip);
  if (list[0].level) chime([523, 659, 784, 1047]);
}
function nextScene() {
  sceneIndex++;
  if (sceneIndex >= scenes.length) {
    // Leave this scene before the next part, so it can't end twice.
    const then = afterScenes;
    afterScenes = null;
    then?.();
    return;
  }
  enter('scene', scenes[sceneIndex].clip);
  if (scenes[sceneIndex].level) chime([523, 659, 784, 1047]);
}
const sceneDone = (t) => t >= duration + 0.25;

function slimeMachine(x, y, w, t, left) {
  const shake = quiet ? 0 : Math.sin(t * 31) * (1 - left) * 5;
  shadow(x, y + w * 0.43, w * 0.56, w * 0.07, 0.8);
  sprite('machine', x + shake, y, w, quiet ? 0 : Math.sin(t * 2.3) * 0.012);
  // Smoke shows how worn out it is, along with the bar.
  const puffs = Math.round((1 - left) * 6);
  for (let i = 0; i < puffs; i++) {
    const u = quiet ? 0.4 : (t * 0.55 + i / puffs) % 1;
    c.globalAlpha = 0.75 * (1 - u);
    oval(x - w * 0.22 + (i % 3) * w * 0.17 + 18 * Math.sin(u * 6 + i), y - w * 0.28 - u * w * 0.34,
      w * (0.03 + 0.06 * u), w * (0.03 + 0.06 * u), '#4a4464');
    c.globalAlpha = 1;
  }
}
// The slime machine's strength. It sinks a little with every finished turn.
function machineBar(x, y, w) {
  const left = progress.mission.left;
  rect(x - w / 2 - 7, y - 24, w + 14, 48, navy, 24, '#fff', 4);
  rect(x - w / 2, y - 17, w, 34, '#3b2c6d', 17);
  if (left > 0.02)
    rect(x - w / 2, y - 17, Math.max(34, w * left), 34, gradient(y - 17, 34, '#f09bff', '#b434ff', '#7420d8'), 17);
  sprite('goo', x - w / 2 - 20, y - 4, 78);
}
function drawScene(t) {
  const scene = scenes[sceneIndex], left = scene.beaten ? 0 : progress.mission.left;
  background();
  puddle(218, H * 0.939, 390, 74);
  puddle(1190, H * 0.91, 421, 101);
  puddle(654, H * 0.88, 224, 49);
  const talk = quiet ? 0 : Math.abs(Math.sin(t * 9)) * (t < duration ? 9 : 0);
  const goo = scene.who === 'goo';
  const size = Math.min(470, H * 0.52);
  if (!scene.beaten) slimeMachine(930, H * 0.62, size, t, left);
  drGoo(scene.beaten ? 900 : 930, (scene.beaten ? H * 0.5 : H * 0.62 - size * 0.61) - (goo ? talk : 0),
    scene.beaten ? 330 : goo ? 190 : 160, t, scene.beaten);
  shadow(330, H * 0.9, 184, 34);
  sprite(selected(chosen.racer).picture, 330, H * 0.9 - Math.min(230, H * 0.27), Math.min(420, H * 0.49));
  sprite('bot', 560, H * 0.34 - (goo ? 0 : talk), goo ? 130 : 190, -0.1);
  if (!scene.beaten) machineBar(640, H * 0.075, 520);
  if (scene.level) {
    for (let i = 0; i < 9; i++) {
      const a = (i * TAU) / 9 + (quiet ? 0 : t * 0.6);
      star(640 + Math.cos(a) * 250, H * 0.5 + Math.sin(a) * 170, 34, '#ffe142');
    }
    word('LEVEL UP', 640, H * 0.5, 560, 110, ['#fff8a6', '#ffe42d', '#ff9a06'], 0.9);
  }
  if (scene.beaten && !quiet) confetti(t + 1.2);
}

// ----- home

function drawHome(t) {
  opening(t);
  const done = dayFinished();
  if (done) {
    rect(640 - 250, H - 190, 500, 62, '#f6fdff', 31, navy, 5);
    word('SEE YOU SOON', 640, H - 159, 400, 30, navy);
  }
  action(done ? 'GARAGE' : 'PLAY', t);
  if (!done && !controls.garage.hidden) {
    const [x, y, w] = bounds.garage;
    oval(x, y + 6, w / 2, w / 2, navy);
    oval(x, y, w / 2 - 5, w / 2 - 5, gradient(y - w / 2, w, '#43e6fb', '#0573d4', '#1d4abd'));
    sprite('wheel', x, y, w * 0.62);
  }
  gear();
}
// Grown-ups hold this. A tap does nothing.
function gear() {
  const [x, y, w] = bounds.grownups;
  const held = holding ? clamp((performance.now() - holding) / holdTime) : 0;
  c.save();
  c.translate(x, y);
  c.globalAlpha = held ? 1 : 0.72;
  oval(0, 0, w / 2, w / 2, navy);
  if (held) {
    c.beginPath();
    c.arc(0, 0, w / 2 - 4, -TAU / 4, -TAU / 4 + TAU * held);
    c.lineWidth = 7;
    c.strokeStyle = '#ffe142';
    c.stroke();
  }
  for (let i = 0; i < 8; i++) {
    c.rotate(TAU / 8);
    rect(-5, -w * 0.33, 10, 14, '#cfe6ff', 3);
  }
  oval(0, 0, w * 0.24, w * 0.24, '#cfe6ff');
  oval(0, 0, w * 0.1, w * 0.1, navy);
  c.restore();
}
const holdTime = 2000;
let holding = 0;
