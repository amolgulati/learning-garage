// Run from mockup with: node --test learner.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = ['bank', 'learner'].map((f) => readFileSync(new URL(`src/${f}.js`, import.meta.url), 'utf8')).join('\n');
const { bank, spelling, alike, createLearner, partsOf, sentencesOf, alikeInScenes } = new Function(source + '; return { bank, spelling, alike, createLearner, partsOf, sentencesOf, alikeInScenes };')();
const pictures = [...new Set(bank.reading.flatMap((s) => s.words.flatMap((w) => w.split(' ').filter((_, i) => i % 2 === 0))))];
const seeded = (n) => () => ((n = (Math.imul(n, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
const level = (learner, subject) => learner.save()[subject].level;

// Play whole days, closing and reopening the game every day.
function play(answer, { days = 60, perDay = 8, seed = 7, each } = {}) {
  const random = seeded(seed);
  let saved = null, learner;
  const log = [];
  for (let day = 100; day < 100 + days; day++) {
    learner = createLearner({ bank, spelling, pictures, alike, saved, day, random });
    for (let i = 0; i < perDay; i++) {
      const turn = learner.next(i % 2 ? 'math' : 'reading', { easy: i === perDay - 1 });
      const first = answer(turn, random, day);
      const result = learner.report(turn, { first, help: !first, guided: false });
      log.push({ day, turn, first, levelUp: result.levelUp });
      each?.(turn, learner);
    }
    saved = JSON.parse(JSON.stringify(learner.save()));
  }
  return { learner, log, saved };
}
const stepOf = (turn) => bank[turn.subject].findIndex((s) => s.id === turn.skill);

test('a player who knows everything up to a step is placed near it in two days', () => {
  const misplaced = [], offs = {};
  for (const subject of ['reading', 'math']) {
    for (let known = 0; known < bank[subject].length - 1; known++) {
      for (let seed = 1; seed <= 20; seed++) {
        // A real player sometimes slips, and sometimes guesses right.
        const { learner } = play((t, r) => r() < (stepOf(t) <= known ? 0.95 : 0.1), { days: 2, seed: seed * 97 });
        const off = level(learner, subject) - Math.min(known + 1, bank[subject].length - 1);
        offs[off] = (offs[off] || 0) + 1;
        if (off < -3 || off > 1) misplaced.push([subject, known, seed, off]);
      }
    }
  }
  console.log('steps from the true level', JSON.stringify(offs));
  assert.ok(misplaced.length <= 34, JSON.stringify(misplaced)); // at most one in ten
});

test('a perfect player reaches the end and keeps getting varied turns', () => {
  const { learner, log } = play(() => true);
  assert.equal(level(learner, 'reading'), bank.reading.length - 1);
  assert.equal(level(learner, 'math'), bank.math.length - 1);
  assert.ok(new Set(log.slice(-80).map((x) => x.turn.skill)).size >= 8);
});

test('a guesser does not climb', () => {
  const chance = (t) => t.type === 'picture' ? 1 / (t.others.length + 1) : t.type === 'build' ? (1 / 3) ** t.blocks.length
    : ['first', 'sentence'].includes(t.type) ? 1 / 3 : 1 / 8;
  for (let seed = 1; seed <= 20; seed++) {
    const { learner } = play((t, r) => r() < chance(t), { seed: seed * 31 });
    assert.ok(level(learner, 'reading') <= 2 && level(learner, 'math') <= 1, 'seed ' + seed);
  }
});

test('a player who always misses gets easy turns and never gets stuck', () => {
  const { learner, log } = play(() => false);
  assert.equal(level(learner, 'reading'), 0);
  assert.equal(level(learner, 'math'), 0);
  for (let i = 2; i < log.length; i++) assert.notEqual(log[i].turn.key, log[i - 2].turn.key);
});

test('a learner who improves with practice moves up at a comfortable rate', () => {
  const rates = [], ends = [];
  for (let seed = 1; seed <= 10; seed++) {
    const practice = {};
    const { learner, log } = play((t, r) => {
      const n = (practice[t.skill] = (practice[t.skill] || 0) + 1);
      return r() < Math.min(0.96, 0.45 + n * 0.06);
    }, { seed: seed * 13 });
    rates.push(log.filter((x) => x.first).length / log.length);
    ends.push(level(learner, 'reading') + level(learner, 'math'));
  }
  const mean = (list) => list.reduce((a, b) => a + b) / list.length;
  console.log('right first time', mean(rates).toFixed(2), 'steps climbed', mean(ends).toFixed(1));
  assert.ok(mean(rates) > 0.72 && mean(rates) < 0.95);
  assert.ok(mean(ends) >= 8);
});

test('every turn is valid', () => {
  for (const [seed, p] of [[3, 0.95], [5, 0.7], [9, 0.4]]) {
    play((t, r) => r() < p, {
      seed, days: 80, each(turn) {
        if (turn.subject === 'math') {
          const { type, a, b, total, answer } = turn, step = bank.math[stepOf(turn)];
          assert.ok([a, total, answer].every((n) => Number.isInteger(n) && n >= 1 && n <= 20));
          assert.ok(total >= step.min && total <= step.max);
          assert.equal(answer, { count: a, add: a + b, teen: a + b, take: a - b, ten: 10 - a }[type]);
          return;
        }
        if (turn.type === 'picture') {
          assert.ok([1, 2].includes(turn.others.length));
          const all = [turn.word, ...turn.others];
          assert.equal(new Set(all).size, all.length);
          for (const group of alike) assert.ok(all.filter((w) => group.includes(w)).length < 2, all.join());
          return;
        }
        if (turn.type === 'sentence') {
          const mine = partsOf(turn.word), changed = turn.others.map((other) => {
            const theirs = partsOf(other), parts = ['who', 'place', 'thing'].filter((k) => mine[k] !== theirs[k]);
            assert.equal(parts.length, 1, turn.word + ' / ' + other);
            for (const group of alikeInScenes) assert.ok(!(group.includes(mine[parts[0]]) && group.includes(theirs[parts[0]])), other);
            return parts[0];
          });
          assert.equal(new Set(changed).size, 2, 'two different words matter');
          if (mine.place && mine.thing) assert.ok(changed.includes('thing'), 'both sentences matter');
          return;
        }
        const parts = spelling(turn.word);
        assert.equal(turn.blocks.length, turn.type === 'first' ? 1 : parts.length);
        turn.blocks.forEach((row, i) => {
          assert.equal(new Set(row).size, 3, turn.word + row);
          assert.ok(row.includes(parts[i]));
          assert.ok(row.filter((x) => ['c', 'k', 'ck'].includes(x)).length < 2, turn.word + row);
        });
      },
    });
  }
});

// Start past the level finding, on one chosen step.
function on(subject, id, saved = null, day = 10) {
  const learner = createLearner({ bank, spelling, pictures, alike, saved, day, random: seeded(4) });
  if (!saved) learner.override(subject, id);
  return learner;
}
const right = { first: true, help: false, guided: false }, wrong = { first: false, help: true, guided: true };

test('teaching turns, hints and repeats on the same day are not counted as success', () => {
  const learner = on('math', 'add-5');
  const shown = learner.next('math');
  assert.equal(shown.model, true);
  learner.report(shown, right);
  const turn = { ...learner.next('math'), model: false };
  learner.report(turn, { first: true, help: true, guided: false });
  learner.report(turn, right);
  const row = learner.summary().math.find((s) => s.id === 'add-5');
  assert.deepEqual([row.tries, row.right], [1, 0]);
});

test('two misses in a row bring an easier turn, and a step back takes three hard days', () => {
  let saved = null;
  for (let day = 10; day < 13; day++) {
    const learner = on('math', 'add-10', saved, day);
    let missed = saved?.math.streak || 0;
    for (let i = 0; i < 8; i++) {
      const turn = learner.next('math');
      if (missed === 2) { assert.ok(turn.easy); missed = 0; }
      else if (turn.review) missed = 0;
      else if (!turn.model) missed++;
      learner.report(turn, turn.easy || turn.review ? right : wrong);
      if (day < 12 || i < 2) assert.equal(level(learner, 'math'), 4, `day ${day} turn ${i}`);
    }
    saved = learner.save();
  }
  // The step that add-10 builds on was only skipped, so that is where the gap may be.
  assert.equal(bank.math[saved.math.level].id, 'add-5');
});

test('a player who adds well but finds taking away hard keeps moving, and nothing learned is lost', () => {
  let slips = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const promoted = {};
    const { learner, log } = play((t, r) => r() < (t.type === 'take' ? 0.3 : 0.96), { seed: seed * 17 });
    for (const { levelUp } of log) if (levelUp) promoted[levelUp] = (promoted[levelUp] || 0) + 1;
    const math = Object.fromEntries(learner.summary().math.map((s) => [s.id, s]));
    for (const id of ['add-5', 'add-10', 'make-10', 'teens', 'add-20'])
      assert.ok(['learned', 'skipped', 'learning'].includes(math[id].state), seed + id);
    // A player who misses 4 in 100 can slip on two reviews running, and then works on that step again.
    if (['add-5', 'add-10', 'make-10', 'teens', 'add-20'].some((id) => !learner.save().math.skills[id].passed)) slips++;
    for (const [id, n] of Object.entries(promoted)) assert.ok(n <= 2, `seed ${seed}: ${id} promoted ${n} times`);
    const take = log.filter((x) => x.turn.type === 'take' && x.day > 110).length, all = log.filter((x) => x.turn.subject === 'math' && x.day > 110).length;
    assert.ok(take / all > 0.05 && take / all < 0.6, `seed ${seed}: taking away in ${take} of ${all}`);
  }
  assert.ok(slips <= 1, 'steps lost for ' + slips);
});

test('a skipped step is not called learned until it has its own record', () => {
  let saved = on('math', 'take-5').save();
  let learnedOn;
  for (let day = 11; day < 90; day++) {
    const learner = on('math', '', saved, day);
    for (let i = 0; i < 6; i++) learner.report(learner.next('math'), right);
    saved = learner.save();
    const row = learner.summary().math.find((s) => s.id === 'add-5');
    const tries = saved.math.skills['add-5'].tries;
    if (row.state === 'learned') {
      learnedOn ??= day;
      assert.ok(tries.length >= 5 && new Set(tries.map((x) => x.day)).size >= 2);
    } else assert.equal(row.state, 'skipped');
  }
  assert.ok(learnedOn);
});

test('a turn says whether it counted', () => {
  const learner = on('math', 'add-5');
  assert.deepEqual(learner.report(learner.next('math'), right), { levelUp: null, counted: false, right: false });
  const turn = { ...learner.next('math'), model: false };
  assert.deepEqual(learner.report(turn, wrong), { levelUp: null, counted: true, right: false });
  assert.deepEqual(learner.report(turn, right), { levelUp: null, counted: false, right: false });
});

test('the same numbers count once a day, after a model or on another step', () => {
  const learner = on('math', 'add-5');
  const shown = learner.next('math');
  learner.report(shown, right);
  assert.equal(learner.report({ ...shown, model: false }, right).counted, false);
  const five = { subject: 'math', skill: 'count-5', type: 'count', a: 5, b: 0, total: 5, answer: 5, key: 'count:5,0' };
  assert.equal(learner.report(five, right).counted, true);
  assert.equal(learner.report({ ...five, skill: 'count-10' }, right).counted, false);
  const later = on('math', '', learner.save(), 10);
  assert.equal(later.report(five, right).counted, false);
  assert.equal(on('math', '', learner.save(), 11).report(five, right).counted, true);
});

test('a date far in the future in a save does not freeze progress', () => {
  const learner = createLearner({ bank, spelling, pictures, alike, saved: { ...on('math', 'add-5').save(), day: 1e50 }, day: 50, random: seeded(1) });
  assert.equal(learner.save().day, 50);
});

test('an older save without skipped marks does not call a passed step learned after one answer', () => {
  const saved = on('math', 'take-5').save();
  for (const skill of Object.values(saved.math.skills)) delete skill.skipped;
  const learner = on('math', '', saved, 12);
  learner.report({ ...on('math', 'add-5').next('math'), model: false, review: true }, right);
  assert.equal(learner.summary().math.find((s) => s.id === 'add-5').state, 'skipped');
});

test('a skipped reading step needs two built words of its own', () => {
  let saved = on('reading', 'blends').save();
  for (let day = 11; day < 100; day++) {
    const learner = on('reading', '', saved, day);
    for (let i = 0; i < 5; i++) learner.report(learner.next('reading'), right);
    saved = learner.save();
    for (const row of learner.summary().reading) {
      if (row.state !== 'learned' || !bank.reading.find((s) => s.id === row.id).turns.includes('build')) continue;
      const built = saved.reading.skills[row.id].tries.filter((x) => x.ok && x.key.startsWith('build'));
      assert.ok(built.length >= 2, row.id);
    }
  }
  assert.ok(on('reading', '', saved, 100).summary().reading.filter((s) => s.state === 'learned').length >= 5);
});

test('with an early gap open, nothing that builds on it comes back', () => {
  const saved = on('reading', 'teams').save();
  Object.assign(saved.reading.skills.first, { passed: false, skipped: false });
  for (const skill of Object.values(saved.reading.skills)) skill.due = 0;
  const learner = on('reading', '', saved, 40);
  for (let i = 0; i < 30; i++) {
    const turn = learner.next('reading');
    assert.equal(turn.skill, 'first');
    learner.report(turn, i % 3 ? wrong : right);
    if (learner.save().reading.skills.first.passed) break;
  }
});

test('a player stuck on a step still works on it about half the time', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { log } = play((t, r) => r() < (t.skill === 'first' ? 0.95 : 0.3), { seed: seed * 23 });
    const reading = log.filter((x) => x.turn.subject === 'reading' && x.day > 105 && !x.turn.easy);
    const share = reading.filter((x) => x.turn.skill === 'short-a').length / reading.length;
    assert.ok(share > 0.35, `seed ${seed}: ${share}`);
  }
});

test('a damaged save never asks an impossible sum', () => {
  const { saved } = play(() => true, { days: 3 });
  for (const step of bank.math) {
    saved.math.missed = { 'take:3,9': 1, 'take:5,5': 1, 'take:12,-2': 1, 'add:0,4': 1, 'add:2.5,2.5': 1, 'add:1,12': 1,
      'ten:10,0': 1, 'teen:9,5': 1, 'count:4,1': 1, 'count:0,0': 1, 'add:-3,8': 1, 'take:20,15': 1 };
    saved.math.skills[step.id].gap = 77;
    const learner = createLearner({ bank, spelling, pictures, alike, saved, day: 300, random: seeded(2) });
    learner.override('math', step.id);
    for (let i = 0; i < 60; i++) {
      const t = learner.next('math');
      assert.ok(t.a >= 1 && t.answer >= 1 && t.answer <= 20 && Number.isInteger(t.answer) && t.b >= 0 && t.b <= 9, JSON.stringify(t));
      learner.report(t, i % 3 ? right : wrong);
    }
  }
});

test('a backup is checked before it is used', () => {
  const { saved } = play((t, r) => r() < 0.8, { days: 9 });
  assert.ok(createLearner.valid(saved));
  assert.ok(createLearner.valid(on('reading', 'blends').save()));
  const skill = (change) => ({ ...saved, math: { ...saved.math,
    skills: { ...saved.math.skills, 'count-5': { ...saved.math.skills['count-5'], ...change } } } });
  for (const bad of [null, {}, { version: 1 }, { version: 1, learner: {} }, { ...saved, version: 2 }, { ...saved, reading: undefined },
    { ...saved, math: { ...saved.math, level: 99 } }, { ...saved, math: { ...saved.math, skills: {} } },
    { ...saved, math: { ...saved.math, missed: { 'add:1,2': 'x' } } }, { ...saved, day: 1e50 }, { ...saved, day: 1e6 },
    { ...saved, math: { ...saved.math, missed: { 'take:3,9': 1 } } }, { ...saved, math: { ...saved.math, started: undefined } },
    { ...saved, math: { ...saved.math, today: undefined } }, skill({ rested: -1 }), skill({ skipped: 'no' }), skill({ right: 1e4 }),
    skill({ tries: [{ day: saved.day + 1, key: 'count:3,0', ok: true }] }), skill({ due: saved.day + 400 })]) assert.equal(createLearner.valid(bad), false);
});

test('a learned step comes back for review, and two bad days reopen it', () => {
  let saved = on('math', 'add-10').save(), reopened;
  for (let day = 11; day < 20 && !reopened; day++) {
    const learner = on('math', '', saved, day);
    for (let i = 0; i < 10; i++) {
      const turn = learner.next('math');
      learner.report(turn, turn.skill === 'count-10' ? wrong : right);
    }
    saved = learner.save();
    reopened = saved.math.level <= 1 && !saved.math.skills['count-10'].passed;
  }
  assert.ok(reopened);
});

test('an earlier gap keeps every harder reading step closed while it rests', () => {
  const ahead = [];
  for (let seed = 1; seed <= 20; seed++) {
    play((t, r, day) => day < 102 || !['short-a', 'teams'].includes(t.skill), { days: 60, seed, each: (turn, learner) => {
      const { finding, level, skills } = learner.save().reading;
      if (turn.subject === 'reading' && !finding && bank.reading.slice(0, level).some((step) => !skills[step.id].passed))
        ahead.push([seed, turn.skill, level]);
    } });
  }
  assert.deepEqual(ahead, []);
});

test('damaged, old or strange saves start without an error', () => {
  const good = play(() => true, { days: 5 }).saved;
  for (const saved of [null, undefined, 4, 'x', [], {}, { version: 9 }, { version: 1 }, { version: 1, reading: null, math: [] },
    { ...good, reading: { ...good.reading, level: 999, skills: 7, seen: { a: 'b' } } },
    { ...good, math: { level: -4, skills: { 'add-5': { tries: [null, 3, { day: 'x' }] } } } },
    { ...good, math: { ...good.math, missed: { 'add:x': 1, zzz: 2, 'take:900,1': 3 } } }]) {
    const learner = createLearner({ bank, spelling, pictures, alike, saved, day: 200, random: seeded(1) });
    for (const s of ['reading', 'math', 'reading', 'math']) learner.report(learner.next(s), right);
    learner.summary();
  }
});

test('a clock that moves back counts as the same day', () => {
  const { saved } = play(() => true, { days: 4 });
  const learner = createLearner({ bank, spelling, pictures, alike, saved, day: 20, random: seeded(1) });
  assert.equal(learner.save().day, 103);
});

test('a year of progress stays small', () => {
  const { saved } = play((t, r) => r() < 0.85, { days: 365, perDay: 12 });
  const size = JSON.stringify(saved).length;
  console.log('bytes after a year', size);
  assert.ok(size < 40000);
});

test('scenes become plain sentences', () => {
  const text = (scene) => sentencesOf(scene).map((line) => line.join(' ')).join(' ');
  assert.equal(text('cat on bed'), 'The cat is on the bed.');
  assert.equal(text('pig has fan'), 'The pig has a fan.');
  assert.equal(text('fox in box has cup'), 'The fox is in the box. It has a cup.');
});

test('a save from before the sentence steps keeps its progress and reads sentences next', () => {
  const learner = on('reading', 'silent-e');
  const old = learner.save(), added = bank.reading.filter((s) => s.added).map((s) => s.id);
  for (const id of added) delete old.reading.skills[id];
  old.reading.level = 6; // silent-e, before a step was added below it
  assert.ok(createLearner.valid(old), 'an older backup can still be restored');
  const broken = structuredClone(old);
  delete broken.reading.skills.pairs;
  assert.ok(!createLearner.valid(broken));
  const later = on('reading', null, old, 11);
  assert.equal(later.next('reading').skill, 'sentences');
  assert.ok(later.summary().reading.filter((s) => s.state === 'skipped').some((s) => s.id === 'blends'));
  for (let i = 0; i < 12 && level(later, 'reading') === 4; i++) later.report(later.next('reading'), right);
  assert.equal(later.summary().reading.find((s) => s.current).id, 'silent-e');
});

test('hard sentences never hold up new letter patterns', () => {
  let n = 0;
  for (const answer of [() => false, () => ++n % 3 > 0]) {
    const { learner } = play((t) => t.type !== 'sentence' || answer(), { days: 60 });
    const row = learner.summary().reading.find((s) => s.id === 'teams');
    assert.ok(['learned', 'learning'].includes(row.state), row.state);
  }
});

test('placement saved before the sentence steps carries on from the same step', () => {
  const old = createLearner({ bank, spelling, pictures, alike, day: 10, random: seeded(4) }).save();
  for (const s of bank.reading) if (s.added) delete old.reading.skills[s.id];
  Object.assign(old.reading, { started: true, level: 7, turns: 6, direction: 1, found: { 'short-a': 1, 'silent-e': 1 } });
  assert.ok(createLearner.valid(old));
  const learner = on('reading', null, old, 11);
  const turn = learner.next('reading');
  assert.equal(turn.skill, 'teams');
  for (let i = 0; i < 4; i++) learner.report(learner.next('reading'), right);
  const row = learner.summary().reading.find((s) => s.id === 'sentences');
  assert.equal(row.state, 'not tried');
  assert.equal(learner.summary().reading.find((s) => s.current)?.id, 'sentences');
});

test('a backup with sentence work but no record of the step is refused', () => {
  const old = on('reading', 'stories').save();
  delete old.reading.skills.stories;
  assert.ok(createLearner.valid(old));
  old.reading.seen['sentence:pig on bus has hat'] = old.count = 1;
  assert.ok(!createLearner.valid(old));
});

test('a long record never rests a step during a good run', () => {
  for (const rested of [0, 1]) for (const [subject, id] of [['reading', 'pairs'], ['math', 'add-10']]) {
    const old = on(subject, id).save(), skill = old[subject].skills[id];
    const keys = subject === 'reading' ? bank.reading.find((s) => s.id === id).words.map((w) => 'picture:' + w)
      : ['add:3,3', 'add:4,3', 'add:5,3', 'add:6,3', 'add:5,5'];
    skill.tries = Array.from({ length: 26 }, (_, i) => ({ day: 9, key: keys[i % keys.length], ok: i > 20 || i % 3 === 0 }));
    Object.assign(skill, { shown: 1, total: 26, right: 12, rested });
    const learner = on(subject, '', old, 10);
    for (let i = 0; i < 12; i++) learner.report(learner.next(subject), right);
    assert.equal(learner.save()[subject].skills[id].rest, 0, id);
    assert.ok(learner.save()[subject].skills[id].passed || learner.summary()[subject].find((s) => s.id === id).current, id);
  }
});
