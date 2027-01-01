// One mission a day: a few reading and math turns, then a showdown with Dr. Goo's slime machine.
// learner.js picks each turn. This file keeps the story, the time and the saved progress.
const saveKey = 'garage.learning.1';
const secondsPerTurn = 32; // A first guess. Real turns replace it.
const fewestTurns = 6, mostTurns = 18;
const rolling = ['carrier', 'wheel', 'bus', 'van', 'bike', 'train'];
const standing = ['carrier', 'wheel', 'duck', 'frog', 'crab', 'fish', 'chick', 'bug', 'cake', 'hen', 'snail', 'rose'];

let learner, progress, missionLast = false;
let scenes = [], sceneIndex = 0, afterScenes, levelName = '';
let turnStarted = 0, currentPlan = null;

// Whole local days, so a late evening and the next morning are two days everywhere.
function today(now = new Date()) {
  return Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
}
function loadProgress() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(saveKey));
  } catch (error) {
    console.info('Progress starts fresh', error.message);
  }
  startProgress(saved);
}
function startProgress(saved) {
  const number = (x, low, high, otherwise) => (Number.isFinite(x) && x >= low && x <= high ? x : otherwise);
  const log = Array.isArray(saved?.log) ? saved.log : [];
  const mission = saved?.mission;
  progress = {
    version: 1,
    learner: saved?.learner ?? null,
    // Days added after the device's date was once set too far ahead.
    ahead: Math.round(number(saved?.ahead, 0, 1e6, 0)),
    minutes: [3, 5, 8].includes(saved?.minutes) ? saved.minutes : 5,
    mission: {
      day: number(mission?.day, 0, 1e6, 0), turns: number(mission?.turns, 0, 99, 0),
      seconds: number(mission?.seconds, 0, 7200, 0), finished: number(mission?.finished, 0, 99, 0),
      allowed: number(mission?.allowed, 1, 99, 1), subject: mission?.subject === 'math' ? 'math' : 'reading',
      left: number(mission?.left, 0, 1, 1),
    },
    log: log.filter((x) => x && [x.day, x.seconds, x.turns, x.right].every(Number.isFinite))
      .map(({ day, seconds, turns, right }) => ({ day, seconds, turns, right })).slice(-200),
  };
  openDay();
}
// Start today's page, unless it is open already. Learning carries over. The mission doesn't.
function openDay() {
  // A date far in the future must not use up every mission until then. Carry on counting from it.
  const jump = progress.mission.day - (today() + progress.ahead);
  if (jump > 1) progress.ahead += jump + 1;
  const day = Math.max(today() + progress.ahead, progress.mission.day);
  learner = createLearner({
    bank, spelling, alike, pictures: Object.keys(images), saved: progress.learner, day,
  });
  if (progress.mission.day !== day) {
    const subject = day % 2 ? 'math' : 'reading';
    progress.mission = { day, turns: 0, seconds: 0, finished: 0, allowed: 1, subject, left: 1 };
  }
}
function saveProgress() {
  progress.learner = learner.save();
  try {
    localStorage.setItem(saveKey, JSON.stringify(progress));
  } catch (error) {
    // Private browsing or full storage. Play goes on, and the grown-up page says so.
    console.info('Progress not saved', error.message);
    return false;
  }
  return true;
}
const dayFinished = () => progress.mission.finished >= progress.mission.allowed;

// ----- turns

function planTurn() {
  const { subject } = progress.mission;
  const plan = learner.next(subject, { easy: missionLast });
  currentPlan = plan;
  return turnFor(plan);
}
function turnFor(plan) {
  const { type, word, others, blocks: rows, model } = plan;
  if (type === 'picture') {
    const tip = plan.skill === 'pairs' ? 'pairSound' : plan.skill === 'silent-e' ? 'quietE' : undefined;
    return readWord({ word, others, model, tip });
  }
  if (type === 'build') return buildWord({ word, blocks: rows, model });
  if (type === 'first') return buildWord({ word, blocks: rows, model, firstOnly: true });
  const list = type === 'take' ? rolling : standing;
  return numberStory({ ...plan, thing: list[Math.floor(Math.random() * list.length)] });
}

// How many turns are likely left, from the time used and the pace so far.
function turnsLeft() {
  const { turns, seconds } = progress.mission;
  const pace = turns ? (seconds + secondsPerTurn) / (turns + 1) : secondsPerTurn;
  // Keep about a minute for the showdown, the unlock and free play.
  const byTime = Math.round((progress.minutes * 60 - 60 - seconds) / pace);
  return Math.max(0, Math.max(fewestTurns - turns, Math.min(mostTurns - turns, byTime)));
}

function startMission() {
  openDay();
  askedToFling = false;
  const { turns } = progress.mission;
  const fresh = turns === 0;
  const known = progress.log.length > 0;
  whenReady(() => playScenes(fresh
    ? [{ clip: known ? 'welcomeBack' : 'hello', who: 'bot' }, { clip: 'gooStart', who: 'goo' }]
    : [{ clip: 'welcomeBack', who: 'bot' }], beginTurn));
}
function beginTurn() {
  missionLast = turnsLeft() <= 1;
  turnStarted = clock();
  begin(planTurn());
}
// Called once, when the answer has been found and Launch is about to appear.
function turnSolved() {
  if (!currentPlan) return;
  const { mission } = progress;
  const spent = Math.max(0, Math.min(120, clock() - turnStarted));
  const { levelUp } = learner.report(currentPlan, turn.result);
  levelName = levelUp || '';
  mission.turns++;
  mission.seconds += spent;
  mission.subject = currentPlan.subject === 'reading' ? 'math' : 'reading';
  const line = progress.log.at(-1)?.day === mission.day ? progress.log.at(-1)
    : progress.log[progress.log.push({ day: mission.day, seconds: 0, turns: 0, right: 0 }) - 1];
  line.turns++;
  line.seconds = Math.round(line.seconds + spent);
  if (turn.result.first && !currentPlan.model) line.right++;
  progress.log = progress.log.slice(-200);
  currentPlan = null;
  // The machine only ever gets weaker, whatever the pace.
  const left = missionLast ? 0 : turnsLeft();
  mission.left = Math.min(mission.left, left / (mission.turns + left));
  saveProgress();
}
// The stunt is over. Say what changed, then carry on.
function nextTurn() {
  const { mission } = progress;
  // Count the stunt and the launch in the mission's time too.
  mission.seconds += Math.max(0, Math.min(30, clock() - start));
  const list = [];
  if (levelName) list.push({ clip: 'levelUp', who: 'bot', level: true });
  const left = turnsLeft(), before = mission.turns - 1;
  if (left <= 1) list.push({ clip: 'showdown', who: 'bot' }, { clip: 'gooLast', who: 'goo' });
  else if (before < (before + 1 + left) / 2 && mission.turns >= (mission.turns + left) / 2)
    list.push({ clip: 'halfway', who: 'bot' }, { clip: 'gooHalf', who: 'goo' });
  levelName = '';
  playScenes(list, beginTurn);
}
// The machine is smashed. Count it at once, before the prize is shown.
function countMission() {
  const { mission } = progress;
  mission.finished++;
  mission.turns = mission.seconds = 0;
  mission.left = 1;
  missionLast = false;
  saveProgress();
}
function missionFinished() {
  playScenes([{ clip: 'gooBye', who: 'goo', beaten: true }, { clip: 'saved', who: 'bot', beaten: true }],
    () => startSmash());
}
function dayDone() {
  playScenes([{ clip: 'allDone', who: 'bot', beaten: true }], goHome);
}
function goHome() {
  turn = null;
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
