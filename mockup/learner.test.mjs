// Run from mockup with: node --test learner.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = ['bank', 'learner'].map((f) => readFileSync(new URL(`src/${f}.js`, import.meta.url), 'utf8')).join('\n');
const { bank, spelling, alike, createLearner } = new Function(source + '; return { bank, spelling, alike, createLearner };')();
const pictures = [...new Set(bank.reading.flatMap((s) => s.words))];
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
    : t.type === 'first' ? 1 / 3 : 1 / 8;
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
  assert.equal(saved.math.level, 3);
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
  assert.ok(size < 30000);
});
