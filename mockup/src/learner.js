// Decides what comes next from what the player has done. No drawing, sound or storage here.
// The teaching rules and the reasons behind them are in CURRICULUM.md and RESEARCH.md.
const reviewGaps = [1, 3, 7, 14, 30];
// A step that stays hard for three days rests this long before another try, in days.
const rests = [4, 7, 14];
// With nothing else open, a hard step only rests for a day.
const shortRest = 2;
const lastDay = 1e5; // Days since 1970. Anything later is damage, not a date.
const vowels = ['a', 'e', 'i', 'o', 'u'];
const teams = ['ai', 'oo', 'oa', 'ee', 'ea'];
const endings = ['sh', 'ch', 'th', 'ck', 'll', 'ng'];
const commonLetters = 'b c d f g h l m n p r s t'.split(' ');
// Spellings that can stand for the same sound, or nearly. Offering both would be unfair.
const sameSound = [['c', 'k', 'ck'], ['s', 'z', 'c'], ['l', 'll'], ['ee', 'ea', 'e'], ['f', 'th'], ['n', 'ng'],
  ['ch', 'sh'], ['x', 'ck'], ['x', 's'], ['oa', 'o'], ['ai', 'a'], ['g', 'j']];
const lookAlike = ['b', 'd', 'p', 'q'];

function createLearner({ bank, spelling, pictures, alike = [], saved = null, day = 0, random = Math.random }) {
  const subjects = ['reading', 'math'];
  const pick = (list) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  const whole = (low, high) => low + Math.min(high - low, Math.floor(random() * (high - low + 1)));
  const shuffled = (list) => list.map((x) => [random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const drawn = new Set(pictures);
  const isScenes = (step) => step.turns[0] === 'sentence';
  const wordsIn = (step) => step.words.filter((w) => (isScenes(step) ? w.split(' ').filter((_, i) => i % 2 === 0) : [w])
    .every((name) => drawn.has(name)));
  const allWords = [...new Set(bank.reading.filter((step) => !isScenes(step)).flatMap(wordsIn))];

  function newSkill() {
    return {
      tries: [],     // counted tries on this step since it last opened, newest last
      shown: 0,      // teaching turns, never counted
      passed: false, // the next step has opened
      kept: false,   // and it was still there on a later day
      skipped: false, // passed over while finding the level, without a full record of its own
      rest: 0, rested: 0, // resting until this day, and how many times it has rested
      gap: 0, due: 0, slipped: 0,
      total: 0, right: 0, days: 0, last: 0, helped: [],
    };
  }
  function newState() {
    const state = { version: 1, day, count: 0 };
    for (const subject of subjects) {
      state[subject] = {
        level: 1, finding: true, direction: 0, turned: 0, turns: 0, found: {}, started: false,
        streak: 0, sinceReview: 0, hard: 0, today: { day, n: 0, ok: 0 }, last: '',
        done: { day, keys: [] }, // everything met today, teaching turns too
        seen: {}, missed: {}, skills: Object.fromEntries(bank[subject].map((s) => [s.id, newSkill()])),
      };
    }
    return state;
  }
  // Copy only values of the right kind into a fresh state, so damage can't spread.
  function graft(fresh, old) {
    for (const key of Object.keys(fresh)) {
      const a = fresh[key], b = old?.[key];
      if (b === undefined || b === null || typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) continue;
      if (typeof a === 'number') { if (Number.isFinite(b)) fresh[key] = b; }
      else if (Array.isArray(a)) fresh[key] = key === 'tries'
        ? b.filter((x) => x && Number.isFinite(x.day) && typeof x.key === 'string' && typeof x.ok === 'boolean').slice(-30)
        : b.filter((x) => typeof x === 'string').slice(key === 'keys' ? -80 : -6);
      else if (typeof a === 'object' && ['seen', 'missed', 'found'].includes(key))
        fresh[key] = Object.fromEntries(Object.entries(b).filter(([, v]) => Number.isFinite(v)));
      else if (typeof a === 'object') graft(a, b);
      else fresh[key] = b;
    }
    return fresh;
  }
  const state = newState();
  try {
    if (saved?.version === 1) graft(state, JSON.parse(JSON.stringify(saved)));
  } catch { /* Unreadable progress starts fresh. */ }
  // A clock that moved back stays on the latest day already played.
  if (!(state.day >= 0 && state.day <= lastDay)) state.day = day;
  state.day = day = Math.max(day, Math.round(state.day));
  const hasBuilds = (step) => !!step.turns?.includes('build');
  const builds = (tries) => tries.filter((x) => x.ok && x.key.startsWith('build')).length;
  // A record of its own: five tries on two days, nearly all right, with two built words where there are any.
  function proven(skill, step) {
    const recent = skill.tries.slice(-10);
    return recent.length >= 5 && new Set(skill.tries.map((x) => x.day)).size >= 2
      && recent.filter((x) => x.ok).length >= 0.8 * recent.length && (!hasBuilds(step) || builds(skill.tries) >= 2);
  }
  for (const subject of subjects) {
    const top = bank[subject].length - 1, me = state[subject];
    // A save from before some steps were added counts its level without them.
    const older = bank[subject].filter((s) => !s.added || saved?.[subject]?.skills?.[s.id]);
    if (saved && older.length <= top) me.level = bank[subject].indexOf(older[Math.max(0, Math.min(older.length - 1, Math.round(me.level)))]);
    me.level = Math.max(0, Math.min(top, Math.round(me.level)));
    for (const step of bank[subject]) {
      const skill = me.skills[step.id];
      // Counts are whole and never negative, and no review or rest is further off than it could be.
      for (const key of Object.keys(skill))
        if (typeof skill[key] === 'number') skill[key] = Math.max(0, Math.round(skill[key]));
      skill.gap = Math.min(reviewGaps.length - 1, skill.gap);
      skill.due = Math.min(skill.due, day + reviewGaps.at(-1));
      skill.rest = Math.min(skill.rest, day + rests.at(-1));
      skill.right = Math.min(skill.right, skill.total);
      skill.tries = skill.tries.filter((x) => x.day <= day);
      // Saves from before steps could be marked as skipped.
      if (skill.passed && typeof saved?.[subject]?.skills?.[step.id]?.skipped !== 'boolean') skill.skipped = !proven(skill, step);
    }
  }

  const skillOf = (subject, index) => state[subject].skills[bank[subject][index].id];
  const successes = (skill) => skill.tries.filter((x) => x.ok).length;
  // The steps this one builds on. In reading, each step builds on the one before.
  const needs = (subject, index) => {
    const { after } = bank[subject][index];
    if (subject === 'reading' && !after) return index ? [index - 1] : [];
    return (after || []).map((id) => bank[subject].findIndex((s) => s.id === id));
  };
  // The first step that is open and not resting. With none, stay on the latest learned step and review.
  function place(subject) {
    const steps = bank[subject].map((_, i) => i), passed = (i) => skillOf(subject, i).passed;
    const open = steps.find((i) => !passed(i) && skillOf(subject, i).rest <= day
      && needs(subject, i).every((j) => solid(subject, j)));
    return open ?? Math.max(0, ...steps.filter((i) => solid(subject, i)));
  }
  // Learned or skipped, and so is everything underneath. Nothing harder comes back while a gap is open.
  const solid = (subject, index) => skillOf(subject, index).passed && needs(subject, index).every((i) => solid(subject, i));
  const solids = (subject) => bank[subject].map((_, i) => i).filter((i) => solid(subject, i));
  // A step the player can do, below this one.
  const easier = (subject, index) => Math.max(0, ...solids(subject).filter((i) => i < index));
  for (const subject of subjects) if (!state[subject].finding) state[subject].level = place(subject);

  // ----- choosing an item

  // Words missed on an earlier day first, then whatever was seen longest ago.
  function oldest(me, keys) {
    const fresh = keys.filter((k) => k !== me.last);
    const list = shuffled(fresh.length ? fresh : keys);
    const waiting = list.filter((k) => me.missed[k] !== undefined && me.missed[k] < day);
    return (waiting.length ? waiting : list).reduce((a, b) => ((me.seen[b] || 0) < (me.seen[a] || 0) ? b : a));
  }

  function otherPictures(word, count, close) {
    const mine = spelling(word);
    const clash = (a, b) => alike.some((group) => group.includes(a) && group.includes(b));
    const near = (w) => {
      const parts = spelling(w);
      return (parts[0] === mine[0] ? 2 : 0) + (parts.some((p) => mine.includes(p) && !commonLetters.includes(p)) ? 1 : 0)
        + (parts.at(-1) === mine.at(-1) ? 0.5 : 0);
    };
    // At first the pictures start with different sounds. Later the first letter alone isn't enough.
    const list = shuffled(allWords.filter((w) => w !== word && !clash(w, word)))
      .filter((w) => close || spelling(w)[0][0] !== word[0]);
    list.sort((a, b) => near(b) - near(a));
    const picked = [];
    while (picked.length < count && list.length) {
      const next = close ? pick(list.slice(0, picked.length ? 6 : 3)) : pick(list);
      list.splice(list.indexOf(next), 1);
      if (!picked.some((w) => clash(w, next))) picked.push(next);
    }
    return picked;
  }

  // Change one part of a scene each time, so every word has to be read.
  function otherScenes(index, scene) {
    const mine = partsOf(scene), clash = (a, b) => a === b || alikeInScenes.some((group) => group.includes(a) && group.includes(b));
    const known = bank.reading.slice(0, index + 1).filter(isScenes).flatMap(wordsIn).map(partsOf);
    const changes = { who: [], place: [], thing: [] };
    for (const part of Object.keys(changes)) {
      if (!mine[part]) continue;
      const swaps = known.filter((x) => x[part] && !clash(x[part], mine[part]))
        .map((x) => sceneOf({ ...mine, [part]: x[part], ...(part === 'place' && { where: x.where }) }));
      changes[part] = shuffled([...new Set(swaps)]);
    }
    // With two sentences, one picture tests each of them.
    const order = mine.place && mine.thing ? ['thing', ...shuffled(['who', 'place'])] : shuffled(Object.keys(changes));
    return shuffled(order.filter((part) => changes[part].length).slice(0, 2)).map((part) => changes[part][0]);
  }

  function blockRow(word, parts, i, careful) {
    const right = parts[i];
    const silent = right === 'e' && i === parts.length - 1 && i > 2;
    let pool = silent ? commonLetters
      : vowels.includes(right) ? vowels
      : teams.includes(right) ? [...teams, 'i', 'u']
      : endings.includes(right) ? [...endings, 'm', 'p', 't', 'd']
      : commonLetters;
    const unfair = (a, b) => a === b || sameSound.some((set) => set.includes(a) && set.includes(b));
    pool = pool.filter((p) => !unfair(p, right) && !(careful && lookAlike.includes(p) && lookAlike.includes(right))
      && !(silent && p === parts[i - 1]));
    const row = [right];
    for (const p of shuffled(pool)) if (row.length < 3 && !row.slice(1).some((q) => unfair(p, q))) row.push(p);
    return shuffled(row);
  }

  function readingTurn(index, { model = false, gentle = false, probe = false } = {}) {
    const step = bank.reading[index], me = state.reading, skill = skillOf('reading', index);
    const words = wordsIn(step), good = successes(skill) + (skill.passed ? 4 : 0);
    const base = { subject: 'reading', skill: step.id, model };
    if (step.turns[0] === 'first') {
      const word = oldest(me, words.map((w) => 'first:' + w)).slice(6);
      const first = spelling(word)[0];
      return { ...base, type: 'first', word, blocks: [blockRow(word, [first, ''], 0, good < 4)], key: 'first:' + word };
    }
    if (isScenes(step)) {
      const word = oldest(me, words.map((w) => 'sentence:' + w)).slice(9);
      return { ...base, type: 'sentence', word, others: otherScenes(index, word), key: 'sentence:' + word };
    }
    // Build a word after reading it, about half the time. When finding a level, building is hard to guess.
    const read = words.filter((w) => me.seen['picture:' + w] && me.last !== 'picture:' + w);
    const counts = (type) => skill.tries.filter((x) => x.key.startsWith(type)).length;
    const build = !model && !gentle && (probe || (read.length && counts('build') < counts('picture') + (skill.passed ? 1 : 0)));
    const type = build ? 'build' : 'picture';
    const choices = build && !probe ? read : words;
    const word = oldest(me, choices.map((w) => type + ':' + w)).slice(type.length + 1);
    const key = type + ':' + word;
    if (build) {
      const parts = spelling(word);
      return { ...base, type, word, blocks: parts.map((_, i) => blockRow(word, parts, i, good < 4)), key };
    }
    return { ...base, type, word, others: otherPictures(word, good >= 4 && !gentle ? 2 : 1, good >= 2 && !gentle), key };
  }

  // Could numbers() have made this? Saved keys may be damaged.
  function fits({ kind, min, max }, a, b) {
    if (![a, b].every(Number.isInteger) || a < 1) return false;
    const total = kind === 'take' ? a : a + b;
    if (total < min || total > max) return false;
    if (kind === 'count') return b === 0;
    if (kind === 'ten') return b >= 1;
    if (kind === 'teen') return a === 10;
    return b >= 1 && b <= 9 && a <= (kind === 'take' ? 20 : 19) && (kind !== 'take' || b < a);
  }
  function numbers({ kind, min, max }) {
    const total = whole(min, max);
    if (kind === 'count') return { a: total, b: 0, total, answer: total };
    if (kind === 'ten') { const a = whole(1, 9); return { a, b: 10 - a, total: 10, answer: 10 - a }; }
    if (kind === 'teen') return { a: 10, b: total - 10, total, answer: total };
    // Keep the second number to one digit, so the strategy stays the point.
    const b = whole(Math.max(1, kind === 'add' ? total - 19 : 1), Math.min(9, total - 1));
    return kind === 'add' ? { a: total - b, b, total, answer: total } : { a: total, b, total, answer: total - b };
  }
  function mathTurn(index, { model = false, gentle = false } = {}) {
    const step = bank.math[index], me = state.math, skill = skillOf('math', index);
    const name = (n) => step.kind + ':' + n.a + ',' + n.b;
    let options = [];
    for (let i = 0; i < 12; i++) options.push(numbers(step));
    // Bring back numbers missed on an earlier day.
    for (const [key, at] of Object.entries(me.missed)) {
      const [kind, pair] = key.split(':'), [a, b] = (pair || '').split(',').map(Number);
      if (kind !== step.kind || at >= day || !fits(step, a, b)) continue;
      const total = kind === 'take' ? a : a + b;
      options.push({ a, b, total, answer: kind === 'take' ? a - b : kind === 'ten' ? b : total });
    }
    if (gentle) options = options.filter((n) => n.total <= (step.min + step.max) / 2 || n.b <= 2);
    if (!options.length) options = [numbers(step)];
    const key = oldest(me, [...new Set(options.map(name))]);
    const hidden = ['add', 'take'].includes(step.kind) && !model && !gentle && (skill.passed || successes(skill) >= 4);
    return { subject: 'math', skill: step.id, type: step.kind, ...options.find((n) => name(n) === key), hidden, model, key };
  }
  const makeTurn = (subject, index, options) => (subject === 'reading' ? readingTurn : mathTurn)(index, options);

  // ----- what comes next

  function next(subject, { easy = false } = {}) {
    const me = state[subject];
    if (!me.started) {
      // The very first turn teaches the controls.
      return makeTurn(subject, subject === 'reading' ? 1 : 0, { model: true, gentle: true });
    }
    if (easy) {
      const sure = me.finding ? 0 : easier(subject, me.level);
      return { ...makeTurn(subject, sure, { gentle: true }), easy: true };
    }
    if (me.finding) return { ...makeTurn(subject, me.level, { probe: true }), probe: true };
    if (me.streak >= 2) {
      me.streak = 0;
      return { ...makeTurn(subject, easier(subject, me.level), { gentle: true }), easy: true };
    }
    const current = skillOf(subject, me.level);
    const due = solids(subject)
      .filter((i) => i !== me.level && skillOf(subject, i).due <= day)
      .sort((a, b) => skillOf(subject, a).due - skillOf(subject, b).due);
    if (due.length && (me.sinceReview >= 3 || (current.passed && me.sinceReview >= 1)))
      return { ...makeTurn(subject, due[0]), review: true };
    // With nothing new open, wander back through learned steps between reviews.
    if (current.passed && random() < 0.6)
      return { ...makeTurn(subject, pick(solids(subject))), review: true };
    return makeTurn(subject, me.level, { model: !current.shown && !current.tries.length });
  }

  // ----- what a turn showed

  // `counted` is false for a teaching turn or the same thing twice in a day. `right` needs a counted
  // first try without help. Anything that shows progress should use these two.
  function report(turn, { first = false, help = false, guided = false } = {}) {
    const me = state[turn.subject];
    const index = bank[turn.subject].findIndex((s) => s.id === turn.skill);
    if (!me || index < 0) return { levelUp: null, counted: false, right: false };
    const skill = skillOf(turn.subject, index);
    const ok = first && !help && !guided;
    me.started = true;
    me.seen[turn.key] = ++state.count;
    me.last = turn.key;
    trim(me.seen, 160);
    if (skill.last !== day) { skill.days++; skill.last = day; }
    me.sinceReview = turn.review ? 0 : me.sinceReview + 1;
    // The same thing twice in a day is practice, not new evidence, even on another step or after a model.
    if (me.done.day !== day) me.done = { day, keys: [] };
    const again = me.done.keys.includes(turn.key);
    if (!again) me.done.keys.push(turn.key);
    if (turn.model) {
      skill.shown++;
      return { levelUp: null, counted: false, right: false };
    }
    me.streak = ok ? 0 : me.streak + 1;
    if (ok) { if (me.missed[turn.key] !== day) delete me.missed[turn.key]; }
    else {
      me.missed[turn.key] = day;
      trim(me.missed, 30);
      const name = turn.word || turn.key.split(':')[1];
      skill.helped = [...skill.helped.filter((x) => x !== name), name].slice(-6);
    }
    if (again) return { levelUp: null, counted: false, right: false };
    skill.total++;
    if (ok) skill.right++;
    skill.tries = [...skill.tries, { day, key: turn.key, ok }].slice(-30);

    const result = { levelUp: null, counted: true, right: ok };
    if (me.finding) {
      if (turn.probe) find(me, turn.subject, index, ok);
      return result;
    }
    if (skill.passed) {
      review(me, turn.subject, index, ok);
      return result;
    }
    if (index !== me.level) return result;
    if (ready(skill, bank[turn.subject][index])) {
      pass(skill);
      me.hard = 0;
      me.level = place(turn.subject);
      return { ...result, levelUp: turn.skill };
    }
    struggle(me, turn.subject, ok);
    return result;
  }

  // Drop the oldest notes, so a year of play stays small.
  function trim(notes, most) {
    const keys = Object.keys(notes);
    if (keys.length > most) delete notes[keys.reduce((a, b) => (notes[b] < notes[a] ? b : a))];
  }

  function pass(skill, skipped = false) {
    skill.passed = true;
    skill.gap = 0;
    skill.due = day + reviewGaps[0];
    skill.slipped = 0;
    skill.skipped = skipped;
    skill.rest = skill.rested = 0;
  }

  // Step up after a right answer and down after a miss. One slip gets a second look: this ends
  // when the answers turn around a third time. The latest answer on each step is the one that counts.
  function find(me, subject, index, ok) {
    const top = bank[subject].length - 1, id = bank[subject][index].id;
    me.found[id] = ok ? 1 : 0;
    const way = ok ? 1 : -1;
    const turned = me.direction && way !== me.direction;
    me.direction = way;
    me.turns++;
    if (turned) me.turned++;
    const next = index + way;
    if (next >= 0 && next <= top && me.turns < bank[subject].length && me.turned < 3) {
      me.level = next;
      return;
    }
    let best = -1;
    bank[subject].forEach((s, i) => { if (me.found[s.id] === 1) best = i; });
    me.level = Math.max(0, best);
    me.finding = false;
    me.streak = 0;
    // Easier steps were skipped, not learned. Check one or two of them each day.
    // A step beside the main path that wasn't tried, or was missed, stays open.
    for (let i = 0; i < me.level; i++) {
      if (bank[subject][i].added && !me.found[bank[subject][i].id]) continue;
      pass(skillOf(subject, i), true);
      skillOf(subject, i).due = day + me.level - i;
    }
    me.level = place(subject);
  }

  // Ready for the next step: nearly always right without help, on different items. Either five in
  // a row from the start, or a longer record over two days. Later reviews check that it lasted.
  function ready(skill, step) {
    const last = skill.tries.slice(-10), good = last.filter((x) => x.ok);
    const variety = new Set(good.map((x) => x.key.split(':')[1])).size >= Math.min(4, step.max ? step.max - step.min + 1 : 4);
    const built = !hasBuilds(step) || builds(good) >= 2;
    if (!variety || !built) return false;
    if (skill.tries.length >= 5 && skill.tries.length <= 7 && good.length === skill.tries.length) return true;
    const days = [...new Set(last.map((x) => x.day))].slice(-2);
    return last.length >= 8 && good.length >= (last.length === 10 ? 9 : last.length)
      && days.length === 2 && days.every((d) => good.some((x) => x.day === d));
  }

  function review(me, subject, index, ok) {
    const skill = skillOf(subject, index);
    if (ok) {
      // A skipped step becomes learned once it has a record of its own.
      if (skill.skipped && proven(skill, bank[subject][index])) skill.skipped = false;
      if (skill.due > day) return;
      skill.kept = true;
      skill.slipped = 0;
      skill.gap = Math.min(reviewGaps.length - 1, skill.gap + 1);
      skill.due = day + reviewGaps[skill.gap];
      return;
    }
    if (skill.slipped === day) return;
    const twice = skill.slipped > 0;
    skill.slipped = day;
    skill.gap = 0;
    skill.due = day + 1;
    if (!twice) return;
    // Forgotten on two days running: work on it again. Later steps keep their place.
    reopen(skill);
    me.level = place(subject);
    me.hard = 0;
  }

  // Three hard days in a row mean the step came too soon. So does a long stretch without getting
  // better. That stretch is shorter for a step that has already rested once.
  function struggle(me, subject, ok) {
    if (me.today.day !== day) {
      const { n, ok: right } = me.today;
      if (n >= 2) me.hard = right / n < 0.5 ? me.hard + 1 : 0;
      me.today = { day, n: 0, ok: 0 };
    }
    me.today.n++;
    if (ok) me.today.ok++;
    const hardToday = me.today.n >= 2 && me.today.ok / me.today.n < 0.5;
    const skill = skillOf(subject, me.level);
    const stuck = skill.tries.length >= (skill.rested ? 9 : 14) && successes({ tries: skill.tries.slice(-9) }) <= 5
      // Steadily nearly there is stuck too, once it has gone on this long without a good run.
      || (skill.tries.length >= (skill.rested ? 18 : 24) && !skill.tries.slice(-5).every((x) => x.ok));
    if (((me.hard >= 2 && hardToday) || stuck) && me.level > 0) {
      // A step that was only skipped may be the real gap, so work on that first. Learned steps stay
      // learned: the hard one rests while the player goes on with something else or looks back.
      const gaps = needs(subject, me.level).filter((i) => skillOf(subject, i).skipped);
      Object.assign(skill, { tries: [], shown: 0 });
      if (gaps.length) reopen(skillOf(subject, Math.max(...gaps)));
      else skill.rest = day + rests[Math.min(rests.length - 1, skill.rested++)];
      me.level = place(subject);
      // Nothing else is open, so there is nothing to gain from a long rest.
      if (skill.rest > day && skillOf(subject, me.level).passed) skill.rest = Math.min(skill.rest, day + shortRest);
      me.hard = 0;
      me.today = { day, n: 0, ok: 0 };
    }
  }
  function reopen(skill) {
    Object.assign(skill, { passed: false, kept: false, skipped: false, tries: [], slipped: 0, shown: 0, rest: 0 });
  }

  // Every field must be there, of the right kind and possible.
  function valid(old) {
    const whole = (x, most = lastDay) => Number.isInteger(x) && x >= 0 && x <= most;
    const plain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
    const same = (fresh, x) => plain(x) && Object.keys(fresh).every((key) => {
      const a = fresh[key], b = x[key];
      if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) return false;
      if (typeof a === 'number') return key === 'direction' ? [-1, 0, 1].includes(b) : whole(b, 1e9);
      if (!plain(a)) return true;
      return ['seen', 'missed', 'found'].includes(key) ? plain(b) : same(a, b);
    });
    const known = (subject, key) => {
      if (typeof key !== 'string') return false;
      const [kind, item = ''] = key.split(':');
      if (subject === 'reading')
        return bank.reading.some((s) => s.turns.includes(kind) && s.words.includes(item));
      const [a, b] = item.split(',').map(Number);
      return bank.math.some((s) => s.kind === kind && fits(s, a, b));
    };
    // A backup from before a step was added is still whole.
    if (plain(old?.reading?.skills)) {
      const skills = { ...old.reading.skills };
      for (const step of bank.reading) if (step.added && !(step.id in skills)) {
        // Work on a step without its record is damage, not age.
        if (step.words.some((w) => old.reading.seen?.['sentence:' + w])) return false;
        skills[step.id] = newSkill();
      }
      old = { ...old, reading: { ...old.reading, skills } };
    }
    if (old?.version !== 1 || !same(newState(), old) || !whole(old.day)) return false;
    return subjects.every((subject) => {
      const me = old[subject], days = (x) => whole(x, old.day);
      const notes = (x, most) => Object.entries(x).every(([key, n]) => known(subject, key) && whole(n, most));
      return me.level < bank[subject].length && days(me.today.day) && days(me.done.day) && me.today.ok <= me.today.n
        && notes(me.seen, old.count) && notes(me.missed, old.day) && me.done.keys.every((key) => known(subject, key))
        && Object.entries(me.found).every(([id, n]) => id in me.skills && whole(n, 1))
        && bank[subject].every(({ id }) => {
          const skill = me.skills[id];
          return skill.right <= skill.total && skill.tries.length <= Math.min(30, skill.total) && skill.gap < reviewGaps.length
            && days(skill.last) && days(skill.slipped)
            && whole(skill.due, old.day + reviewGaps.at(-1)) && whole(skill.rest, old.day + rests.at(-1))
            && skill.helped.every((x) => typeof x === 'string')
            && skill.tries.every((x) => plain(x) && days(x.day) && known(subject, x.key) && typeof x.ok === 'boolean');
        });
    });
  }

  return {
    next, report, valid,
    save: () => JSON.parse(JSON.stringify(state)),
    override(subject, id) {
      const index = bank[subject].findIndex((s) => s.id === id);
      if (index < 0) return;
      const me = state[subject];
      Object.assign(me, { level: index, finding: false, started: true, hard: 0, streak: 0 });
      reopen(skillOf(subject, index));
      for (let i = 0; i < index; i++) if (!skillOf(subject, i).passed) pass(skillOf(subject, i), true);
    },
    summary() {
      return Object.fromEntries(subjects.map((subject) => [subject, bank[subject].map((step, i) => {
        const skill = skillOf(subject, i), me = state[subject];
        return {
          id: step.id, label: step.label, current: i === me.level && !me.finding, finding: me.finding,
          state: skill.skipped ? 'skipped' : skill.total < 1 ? 'not tried' : skill.passed && skill.kept ? 'learned'
            : skill.right / skill.total >= 0.5 ? 'learning' : 'not yet',
          tries: skill.total, right: skill.right, days: skill.days, last: skill.last, helped: [...skill.helped],
        };
      })]));
    },
  };
}

// Is this a whole, undamaged record? For checking a backup before it replaces anything.
createLearner.valid = (saved, steps = bank) =>
  createLearner({ bank: steps, spelling: (word) => [...word], pictures: [] }).valid(saved);
