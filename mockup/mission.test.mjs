// Run with node --test mission.test.mjs. Exercise the actual lesson transitions with
// a simulated audio clock. No browser, real storage or player records are needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const lengths = JSON.parse(read('audio/lengths.json'));
const marks = JSON.parse(read('audio/marks.json'));
const images = Object.fromEntries(readdirSync(new URL('art/', import.meta.url)).map(file => [file.split('.')[0], true]));
const files = ['bank', 'learner', 'lesson', 'buildWord', 'sentence', 'count', 'garage', 'race', 'showdown', 'mission', 'report', 'smash'];
const source = files.map(file => read('src/' + file + '.js')).join('\n');
const game = read('src/game.js');
const load = new Function('globalThis', 'document', 'window', 'localStorage', 'edition', 'lengths', 'marks', 'images', 'Math', `
  const audio = {currentTime: 0}, clips = {}, speech = {}, H = 800;
  const matchMedia = () => ({matches:false});
  let voice, day = 100;
  const speak = id => lengths[id], effect = () => {}, chime = effect, rev = effect, smash = effect;
  const paints = [], paintArena = () => paints.push(chosen.place ?? 'stadium');
  const openAudio = () => {};
  ${source}
  ${game.slice(0, game.indexOf('window.addEventListener'))}
  ${game.slice(game.indexOf('function advance('), game.indexOf('function frame('))}
  today = () => day;
  resize = () => turn?.layout?.();
  loadProgress();
  enter('start');
  return code => eval(code);
`);

function storage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    record: () => JSON.parse(data.get('garage.learning.1')),
  };
}
function open(store, seed = 7, { edition = 11, reload } = {}) {
  const button = id => ({ id, hidden: true, style: {}, setAttribute() {}, before() {}, replaceChildren() {} });
  const buttons = [...read('src/shell.html').matchAll(/<button id="(.*?)"/g)].map(m => button(m[1]));
  const document = {
    querySelector: button, querySelectorAll: () => buttons,
    createElement() { const el = button(); buttons.push(el); return el; },
  };
  const math = Object.create(Math);
  math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  const window = { location: { reload }, addEventListener(name, action) { this[name] = action; } };
  return load({navigator: {locks: store.locks}}, document, window, store, edition, lengths, marks, images, math);
}

// Delay each answer from the time its buttons appear. Let every scene play.
// Wait for the pump and pull directions and play with the slime for eight seconds.
async function session(minutes, delay, launchDelay, misses, won = 0) {
  const store = storage(), run = open(store);
  run('chosen.won = ' + won);
  run('progress.minutes = ' + minutes + '; startMission()');
  let question = null, due = 0, wrong = 0;
  for (let tick = 1; tick < 40000; tick++) {
    const now = tick / 20;
    run('audio.currentTime += 0.05; advance(clock() - start)');
    await run('saving');
    const state = run('state');
    if (state === 'start') {
      const line = store.record().log[0];
      assert.ok(run('validBackup(JSON.parse(localStorage.getItem(saveKey)))'));
      assert.equal(store.record().crew.won, won + 1);
      assert.ok(line.turns >= 4);
      assert.ok(Math.abs(line.seconds - now) < 1);
      return [line.turns, Math.round(now)];
    }
    if (['ask', 'block', 'offer', 'guide', 'retry', 'question'].includes(state)) {
      if (!question) { due = now + delay; question = true; }
      if (now < due) continue;
      const miss = wrong < misses && state !== 'guide';
      if (miss) wrong++;
      if (run('turn.subject') === 'math') {
        run(miss ? 'turn.drive(turn.answer === turn.from ? turn.to : turn.from)' : 'turn.drive(turn.answer)');
        run("turn.activate('stomp')");
      } else {
        const id = run("turn.targets.find(id => (turn.row ? turn.row[id] === spelling(turn.word)[turn.space] : choices[id] === turn.word) === " + !miss + ")");
        run("turn.activate('" + id + "')");
      }
      question = null;
    } else if (state === 'ready' && run('clock() - start') >= launchDelay) {
      wrong = 0;
      run('launch()');
    } else if (state === 'pump' && run("turn.pumps < 5 && (turn.pumps || clock() - start >= duration)")) {
      run("turn.activate('ride')");
    } else if (state === 'pull' && run('clock() - start >= duration')) run('turn.release(0)');
    else if (state === 'smash' && run("entryClip === 'smash' && clock() - start >= turn.popped.size + 1"))
      run("turn.keys(' ')()");
  }
  assert.fail('Mission did not finish');
}

test('mission lengths with the recorded lines', async () => {
  for (const player of [[0.5, 0.5, 0], [3, 1, 0], [6, 2, 0], [15, 5, 2], [3, 22, 0], [25, 5, 2]]) {
    const row = [];
    for (const minutes of [3, 5, 8]) {
      const [turns, elapsed] = await session(minutes, ...player);
      row.push(turns + ' turns, ' + Math.floor(elapsed / 60) + ':' + String(elapsed % 60).padStart(2, '0'));
    }
    console.log(player, row);
  }
});

test('card bounds ignore faint shadows and include the last visible row and column', () => {
  const run = open(storage());
  const box = run('visibleBox');
  const data = new Uint8ClampedArray(5 * 4 * 4);
  data[3] = 8;
  data[(1 * 5 + 2) * 4 + 3] = 255;
  data[(3 * 5 + 4) * 4 + 3] = 128;
  assert.deepEqual(box({ width: 5, height: 4, data }), [2, 1, 3, 3]);
});

test('typical sessions still fit with a place, gold or a trophy', async () => {
  for (const won of [10, 28, 52]) {
    for (const minutes of [3, 5, 8]) {
      const [, elapsed] = await session(minutes, 3, 1, 0, won);
      assert.ok(Math.abs(elapsed - minutes * 60) < 30, String(elapsed));
    }
  }
});

const order = ('rex dino nova star cinder lavat volt thunder icebox plow ice gizmo robo city ' +
  'finn shark reef tiger claw jungle zigzag saucer moon sirzoom castle canyon drake wagon').split(' ');
const places = ['ice', 'city', 'reef', 'jungle', 'moon', 'canyon'];
const goldIds = ['hero', 'truck', ...order.filter(id => !places.includes(id))];

async function checkBackup(store, crew) {
  const backup = store.record();
  assert.deepEqual(backup.crew, crew);
  const run = open(store);
  assert.deepEqual(run('chosen'), crew);
  assert.ok(run('validBackup(JSON.parse(localStorage.getItem(saveKey)))'));
  assert.ok(Number.isFinite(run('turnsLeft()')));
  const copy = storage(), restore = open(copy);
  assert.ok(await restore('saveProgress(' + JSON.stringify(backup) + ')'));
  assert.deepEqual(copy.record(), { ...backup, revision: 1 });
  assert.deepEqual(restore('chosen'), crew);
  return run;
}

test('edition 9 saves and backups keep every crew and unlock, with Icebox after Thunder', async () => {
  for (let won = 0; won <= 8; won++) {
    const crew = { won, racer: goldIds[won + won % 2], ride: goldIds[won + 1 - won % 2] };
    const store = storage();
    await open(store)('saveProgress()');
    store.setItem('garage.learning.1', JSON.stringify({ ...store.record(), crew }));
    const run = await checkBackup(store, crew);
    assert.deepEqual(run('collection.filter(item => isOpen(item)).map(item => item.id)'), goldIds.slice(0, 2 + won));
    assert.equal(run('nextPrize().clip'), order[won]);
    await run('saveProgress()');
    assert.deepEqual(store.record().crew, crew);
  }
});

test('every prize, audio recovery, reload and backup through three trophies', async () => {
  const store = storage(), crew = { won: 0, racer: 'hero', ride: 'truck' };
  let run = open(store);
  await run('saveProgress()');
  assert.deepEqual(run('collection.map(item => item.id)'), ['hero', 'truck', ...order]);
  assert.ok(run('isOpen(stadium) && !collection.includes(stadium)'));
  for (const id of [...order, ...goldIds, null, null, null]) {
    const gold = crew.won >= 28 && id !== null;
    const kind = places.includes(id) ? 'place' : goldIds.indexOf(id) % 2 ? 'ride' : 'racer';
    const prompt = !id || gold ? 'glowing' : { place: 'whatPlace', ride: 'whatRide', racer: 'whoJoins' }[kind];
    const clip = !id ? 'trophy' : gold ? 'gold' : id;
    if (id) crew[kind] = id;
    crew.won++;
    await run("progress.mission.allowed = progress.mission.finished + 1; enter('race'); missionDone()");
    assert.deepEqual(run('[state, entryClip, duration]'), ['mystery', prompt, lengths[prompt]]);
    run('recover(); advance(duration)');
    assert.deepEqual(run('[state, entryClip, duration]'), ['reveal', clip, lengths[clip]]);
    run('recover(); advance(revealTime(duration))');
    assert.equal(run('entryClip'), 'gooBye');
    assert.equal(run('progress.mission.finished'), crew.won);
    assert.equal(run('trophies(chosen.won)'), Math.max(0, crew.won - 52));
    assert.deepEqual(run('collection.filter(item => showsGold(item)).map(item => item.id)'),
      goldIds.slice(0, Math.max(0, crew.won - 28)).filter(id => !crew.plain?.includes(id)));
    if (crew.won === 30) {
      assert.ok(run("chooseItem('truck') && !showsGold(selected('truck'))"));
      crew.plain = ['truck'];
      await run('saving');
    }
    run = await checkBackup(store, crew);
    if (crew.plain) assert.ok(!run("showsGold(selected('truck'))"));
  }
  assert.ok(run("chooseItem('truck') && !showsGold(selected('truck')) && chooseItem('truck')"));
  assert.ok(run("showsGold(selected('truck')) && chooseItem('stadium')"));
  await run('saving');
  assert.deepEqual(store.record().crew, { won: 55, racer: 'drake', ride: 'truck' });
});

test('reject damaged crew in backups, repair it on load and omit default options', async () => {
  const store = storage();
  await open(store)('saveProgress()');
  const base = { won: 30, racer: 'hero', ride: 'truck' };
  for (const [damage, repair] of [
    [{ won: 1e6 + 1 }, { won: 1e6 }], [{ won: -5 }, { won: 0 }], [{ won: 2.7 }, { won: 3 }],
    [{ won: '8' }, { won: 0 }], [{ won: null }, { won: 0 }],
    [{ place: 'unknown' }], [{ place: 'truck' }], [{ place: null }], [{ place: ['ice'] }],
    [{ won: 10, place: 'ice' }, { won: 10 }], [{ plain: 'hero' }], [{ plain: null }],
    [{ plain: [1] }], [{ plain: ['ice'] }], [{ plain: ['unknown'] }], [{ plain: ['rex'] }],
    [{ plain: ['hero', 'hero'] }, { plain: ['hero'] }],
    [{ plain: ['truck', 'city', 'hero', 'rex', 'truck'] }, { plain: ['truck', 'hero'] }],
  ]) {
    const crew = { ...base, ...damage };
    store.setItem('garage.learning.1', JSON.stringify({ ...store.record(), crew }));
    const run = open(store);
    assert.ok(!run('validBackup(JSON.parse(localStorage.getItem(saveKey)))'), JSON.stringify(damage));
    assert.deepEqual(run('chosen'), { ...base, ...repair });
    await run('saveProgress()');
    assert.ok(run('validBackup(progress)'));
  }
  const run = open(store);
  assert.deepEqual(run("crewFrom({...chosen, place:'stadium', plain:[]})"), base);
  assert.ok(run('validBackup({...progress, crew:{...chosen, won:1e6}})'));
});

test('earning, choosing, another tab and a restore all repaint the chosen place', async () => {
  const store = storage(), first = open(store);
  await first('chosen.won = 10; saveProgress()');
  const other = open(store);
  await first('missionDone()');
  const backup = store.record();
  other('checkStorage()');
  assert.deepEqual(other('paints'), ['ice']);
  await first("chooseItem('stadium'); saving");
  other('checkStorage()');
  assert.deepEqual(other('paints'), ['ice', 'stadium']);
  assert.ok(await first('saveProgress(' + JSON.stringify(backup) + ')'));
  assert.deepEqual(first('paints'), ['ice', 'stadium', 'ice']);
});

test('one commit for mission and prize, even when a write fails', async () => {
  const store = storage(), old = JSON.stringify({won: 1, racer: 'rex', ride: 'truck'});
  store.setItem('garage.rides.1', old);
  const run = open(store);
  const write = store.setItem;
  const attempts = [];
  store.setItem = (key, raw) => {
    attempts.push(JSON.parse(raw));
    throw Error('Full');
  };
  await run('missionDone()');
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].mission.finished, 1);
  assert.equal(attempts[0].crew.won, 2);
  assert.equal(store.record().mission.finished, 0);
  assert.equal(store.record().crew.won, 1);
  assert.ok(run('saveFailed && chosen.won === 2 && dayFinished()'));
  store.setItem = write;
  await run('saveProgress()');
  assert.ok(!run('saveFailed'));
  const later = open(store);
  await later('missionDone()');
  assert.ok(later('chosen.won === 2 && dayFinished()'));
  assert.equal(store.getItem('garage.rides.1'), old);
});

test('an unreadable record is never overwritten, and a stale tab yields before writing', async () => {
  const store = storage(), older = open(store);
  older('beginTurn()');
  const newer = open(store);
  await newer('missionDone()');
  older("turn.activate('clue')");
  assert.equal(await older('saving'), false);
  assert.ok(older("state === 'start' && !currentPlan && !turn && chosen.won === 1 && dayFinished()"));
  assert.equal(store.record().minutes, 5);
  const read = store.getItem;
  store.getItem = () => { throw Error('Unavailable'); };
  const blocked = open(store);
  store.getItem = read;
  await blocked('missionDone()');
  assert.equal(store.record().revision, 2);
  assert.ok(blocked('saveFailed && dayFinished()'));
  for (const raw of ['{', '{"version":99}']) {
    store.setItem('garage.learning.1', raw);
    const tab = open(store);
    await tab('missionDone()');
    assert.equal(store.getItem('garage.learning.1'), raw);
  }
});

test('an older copy left open reloads and never writes over a newer save', async () => {
  const store = storage();
  let reloads = 0;
  const old = open(store, 7, { edition: 11, reload() { reloads++; } });
  await old('saveProgress()');
  const newer = open(store, 8, { edition: 12 });
  newer('progress.crew.won = 9');
  assert.equal(await newer('saveProgress()'), true);
  const kept = store.getItem('garage.learning.1');
  assert.equal(store.record().edition, 12);
  assert.equal(await old("progress.minutes = 8, saveProgress()"), false);
  old('checkStorage()');
  assert.ok(reloads > 0);
  assert.equal(await old('missionDone(), saving'), false);
  assert.equal(store.getItem('garage.learning.1'), kept);
  // An older file opened afterwards can play, but leaves the record alone.
  const late = open(store, 9, { edition: 11, reload() { assert.fail('Reload loop'); } });
  late('checkStorage()');
  await late('missionDone()');
  assert.ok(late('saveFailed'));
  assert.equal(store.getItem('garage.learning.1'), kept);
  // Saves from before editions were recorded still open.
  assert.equal(late('newerSave'), kept);
  assert.ok(newer('validBackup(JSON.parse(localStorage.getItem(saveKey)))'));
  assert.ok(!late('validBackup(JSON.parse(localStorage.getItem(saveKey)))'), 'A newer backup is refused');
  const { edition, ...before } = store.record();
  store.setItem('garage.learning.1', JSON.stringify(before));
  const next = open(store);
  assert.equal(next('chosen.won'), 9);
  assert.ok(next('validBackup(JSON.parse(localStorage.getItem(saveKey)))'));
  assert.equal(await next('saveProgress()'), true);
  assert.equal(store.record().edition, 11);
});

test('a hint and each miss survive reopening, including later blocks', () => {
  const store = storage(), first = open(store);
  first(`currentPlan = {subject:'reading', type:'build', word:'sun', model:false,
    skill:'short-ue', key:'build:sun', blocks:[['s','m','t'],['u','a','i'],['n','t','s']]};
    begin(turnFor(currentPlan)); turn.startSpace(1); turn.activate('clue');
    turn.land(turn.targets.find(id => turn.row[id] !== 'u'))`);
  assert.ok(first('validBackup(progress)'));
  const second = open(store);
  second('beginTurn()');
  assert.ok(second("turn.space === 1 && turn.result.help && !turn.result.first && turn.misses === 1"));
  second("turn.land(turn.targets.find(id => turn.row[id] !== 'u'))");
  const last = open(store);
  last('beginTurn()');
  assert.ok(last("turn.space === 1 && turn.misses === 2 && turn.result.guided && state === 'guide'"));
});

test('the final Launch survives reopening and the clock changes day only at home', async () => {
  const store = storage(), run = open(store);
  await run("Object.assign(progress.mission, {turns:3, seconds:300, subject:'math'}); beginTurn(); turn.activate('clue'); ready()");
  assert.ok(run('progress.mission.launch && validBackup(progress)'));
  const next = open(store);
  next('startMission()');
  assert.ok(next("state === 'ready' && missionLast && progress.mission.turns === 4 && !currentPlan"));
  next('audio.currentTime += 1200; countTime()');
  assert.equal(next('progress.mission.seconds'), 330);
  next('day++');
  await next('missionDone()');
  assert.equal(store.record().mission.day, 100);
  next('goHome()');
  assert.ok(next('!dayFinished() && progress.mission.day === 101 && chosen.won === 1'));
});

test('refuse incomplete backups and bad plans, including impossible operands', async () => {
  const store = storage(), run = open(store);
  run("progress.mission.subject = 'math'; beginTurn()");
  const valid = store.record();
  assert.ok(run('validBackup(progress)'));
  for (const patch of [
    'data.learner = {version:1}', 'data.minutes = 6', 'data.crew.ride = "star"', 'delete data.mission',
    'data.log = [{day:100,turns:1,counted:0,right:1,seconds:5}]', 'data.mission.pending.result.help = 1',
    'data.mission.pending.plan.answer = -6', 'data.mission.pending.plan.key = "count:7,8"',
    'Object.assign(data.mission.pending.plan,{type:"take",skill:"take-5",a:3,b:9,answer:-6,key:"take:3,9"})',
  ]) assert.ok(!run('const data = JSON.parse(JSON.stringify(progress)); ' + patch + '; validBackup(data)'), patch);
  const invalid = structuredClone(valid);
  invalid.mission.pending.plan.answer = -6;
  store.setItem('garage.learning.1', JSON.stringify(invalid));
  assert.equal(open(store)('progress.mission.pending'), null);
  store.setItem = () => { throw Error('Full'); };
  const other = open(store);
  assert.equal(await other('saveProgress({...progress, minutes:8})'), false);
  assert.ok(other('progress.minutes === 5 && saveFailed'));
});

test('generated plans pass the same checks as plans loaded from disk', () => {
  const run = open(storage());
  for (const subject of ['reading', 'math']) {
    const steps = run('bank.' + subject);
    for (const step of steps) {
      run("learner.override('" + subject + "', '" + step.id + "')");
      for (let i = 0; i < 60; i++) {
        const plan = run("learner.next('" + subject + "')");
        assert.ok(run('validPlan(' + JSON.stringify(plan) + ')'), JSON.stringify(plan));
        run('learner.report(' + JSON.stringify(plan) + ', {first:' + (i % 3 !== 1) + '})');
      }
    }
  }
});

test('the log follows the learner decision on every opportunity', () => {
  const run = open(storage());
  run(`learner.report = plan => plan;
    for (const [counted, right] of [[false,false],[true,false],[true,true],[false,false]]) {
      currentPlan = {subject:'reading', counted, right};
      turn = {result:{first:true}};
      turnSolved();
    }`);
  const {turns, counted, right} = run('progress.log[0]');
  assert.deepEqual([turns, counted, right], [4, 2, 1]);
  assert.ok(!run('nextIdea(learner.summary()).includes("first mission")'));
});

test('two tabs finishing together can commit only one award', async () => {
  const store = storage();
  let queue = Promise.resolve(), writes = 0;
  const write = store.setItem;
  store.setItem = (key, value) => { writes++; write(key, value); };
  store.locks = { request(key, options, action) {
    assert.equal(key, 'garage.learning.1');
    queue = queue.then(action);
    return queue;
  } };
  const a = open(store), b = open(store);
  await Promise.all([a('missionDone()'), b('missionDone()')]);
  assert.equal(writes, 1);
  assert.equal(store.record().mission.finished, 1);
  assert.equal(store.record().crew.won, 1);
  assert.equal(b('state'), 'start');
  assert.ok(b('dayFinished() && chosen.won === 1'));
});

test('a browser that refuses the lock still saves, and a full disk is still reported', async () => {
  for (const request of [() => Promise.reject(Error('Denied')), () => { throw Error('Denied'); }]) {
    const store = storage();
    store.locks = { request };
    const run = open(store);
    await run('missionDone()');
    assert.equal(store.record().crew.won, 1);
    assert.ok(!run('saveFailed'));
  }
  const store = storage();
  let tries = 0;
  store.locks = { request: async (key, options, action) => action() };
  store.setItem = () => { tries++; throw Error('Full'); };
  const run = open(store);
  assert.equal(await run('missionDone(); saving'), false);
  assert.equal(tries, 1);
  assert.ok(run('saveFailed'));
});

test('a restore that waited cannot replace a mission finished since, and a late lock cannot write twice', async () => {
  const store = storage();
  let refuse, late;
  store.locks = { request: async (key, options, action) => action() };
  const run = open(store);
  await run('saveProgress()');
  store.locks.request = () => new Promise((_, reject) => { refuse = reject; });
  const waiting = run('saveProgress(JSON.parse(localStorage.getItem(saveKey)))');
  store.locks.request = async (key, options, action) => action();
  await run('missionDone()');
  refuse(Error('Denied'));
  assert.equal(await waiting, false);
  assert.equal(store.record().mission.finished, 1);
  assert.equal(store.record().crew.won, 1);
  store.locks.request = (key, options, action) => { late = action; return Promise.reject(Error('Denied')); };
  assert.equal(await run('saveProgress()'), true);
  const { revision } = store.record();
  assert.equal(late(), false);
  assert.equal(store.record().revision, revision);
});

// Hold the lock callbacks so the test can grant them in either order.
function delayedSaves() {
  const store = storage(), grants = [], signals = [];
  store.locks = { request(key, ...args) {
    signals.push(args[0].signal);
    return new Promise(resolve => {
      grants.push(() => resolve(args.at(-1)()));
    });
  } };
  return { store, grants, signals, run: open(store) };
}

test('requesting a mission save cancels the restore even before the new write runs', async () => {
  const { store, grants, run } = delayedSaves();
  const restore = run('saveProgress({...progress, minutes: 8})');
  const finish = run("enter('race'); missionDone()");
  grants[0]();
  grants[1]();
  await finish;
  assert.equal(await restore, false);
  assert.equal(store.record().mission.finished, 1);
  assert.equal(store.record().crew.won, 1);
  assert.ok(run("state === 'mystery' && chosen.won === 1 && progress.minutes === 5"));
});

test('closing the report cancels a waiting restore even if the report opens again', async () => {
  for (const close of ['closeReport()', 'window.pagehide()', 'checkStorage()']) {
    const { store, grants, signals, run } = delayedSaves();
    const restore = run('report.hidden = false; saveProgress({...progress, minutes: 8})');
    if (close === 'checkStorage()') {
      store.setItem('garage.learning.1', run('JSON.stringify({...progress, revision: 1})'));
    }
    const before = store.getItem('garage.learning.1');
    run(close + '; report.hidden = false');
    grants[0]();
    assert.equal(await restore, false);
    assert.ok(signals[0].aborted);
    assert.equal(store.getItem('garage.learning.1'), before);
    assert.equal(run('progress.minutes'), 5);
  }
});

test('the restore confirmation explains a newer save whichever request came first', async () => {
  for (const restoreFirst of [false, true]) {
    const { store, grants, run } = delayedSaves();
    // Use the real confirmation actions with a minimal page and capture its next status.
    const confirm = run(`const actions = {};
      make = () => ({ append() {}, setAttribute() {}, addEventListener() {}, after() {},
        querySelector(id) { if (id === 'button') return { focus() {} }; } });
      button = (label, click) => { actions[label] = click; };
      showReport();
      actions['Restore from this text']();
      showReport = note => { report.note = note; };
      actions['Replace it']`);
    const save = () => run('progress.minutes = 3; saveProgress()');
    const [first, second] = restoreFirst ? [confirm(), save()] : [save(), confirm()];
    grants[0]();
    await Promise.resolve();
    grants[1]();
    await Promise.all([first, second]);
    assert.equal(store.record().revision, 1);
    assert.equal(store.record().minutes, 3);
    assert.match(run('report.note'), /newer progress.*try again/i);
  }
});

test('a silent lock cannot stall Launch or delay every later save', { timeout: 1500 }, async () => {
  const { store, grants, signals, run } = delayedSaves();
  await run('beginTurn(); turn.activate("clue"); ready()');
  assert.equal(run('state'), 'ready');
  const requests = grants.length;
  await run('progress.minutes = 8; saveProgress()');
  await run('progress.minutes = 3; saveProgress()');
  await run("enter('race'); missionDone()");
  assert.equal(grants.length, requests);
  assert.ok(requests > 0 && signals.every(signal => signal.aborted));
  assert.equal(run('state'), 'mystery');
  const saved = store.record();
  assert.equal(saved.minutes, 3);
  assert.equal(saved.mission.finished, 1);
  assert.equal(saved.crew.won, 1);
  for (const grant of grants) grant();
  assert.deepEqual(store.record(), saved);
});

test('a lock that runs the write but never settles reports the disk result once', { timeout: 1500 }, async () => {
  const store = storage();
  store.locks = { request(key, ...args) {
    args.at(-1)();
    return new Promise(() => {});
  } };
  const run = open(store);
  await run("enter('race'); missionDone()");
  assert.equal(await run('saving'), true);
  assert.equal(run('state'), 'mystery');
  assert.equal(store.record().revision, 1);
  assert.equal(store.record().crew.won, 1);
});

test('only one picture can match a sentence, and a heard word still leaves a second try', () => {
  const plan = { subject: 'reading', skill: 'sentences', type: 'sentence', word: 'cat on bed', model: false,
    key: 'sentence:cat on bed', others: ['pig on bed', 'cat on rug'] };
  const store = storage(), run = open(store);
  const check = others => run('validPlan(' + JSON.stringify({ ...plan, others }) + ')');
  assert.ok(check(plan.others));
  for (const others of [['cat on bed has map', 'pig on bed'], ['cat on bed', 'pig on bed'], ['pig on rug', 'cat on rug'],
    ['fox on bed', 'pig on bed'], ['cat in bed', 'pig on bed'], ['pig on bed', 'pig on bed'], ['cat on moon', 'pig on bed']])
    assert.ok(!check(others), others.join());
  run("progress.mission.subject = 'reading'; currentPlan = " + JSON.stringify(plan) + "; begin(turnFor(currentPlan)); turn.activate('word0')");
  assert.ok(run('turn.result.first'));
  run("turn.activate('word1')");
  assert.ok(run('!turn.result.first && turn.result.help'));
  const later = open(store);
  later('beginTurn()');
  assert.ok(later('!turn.result.first && !retry'));
  later('turn.land(turn.targets.find(id => choices[id] !== turn.word))');
  assert.ok(later('turn.misses === 1 && !guideAfterModel && !turn.result.guided'));
});
