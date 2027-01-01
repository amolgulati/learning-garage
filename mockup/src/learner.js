// Decides what comes next from what the player has done. No drawing, sound or storage here.
// The teaching rules and the reasons behind them are in CURRICULUM.md and RESEARCH.md.
const reviewGaps = [1, 3, 7, 14, 30];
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
  const wordsIn = (step) => step.words.filter((w) => drawn.has(w));
  const allWords = [...new Set(bank.reading.flatMap(wordsIn))];

  function newSkill() {
    return {
      tries: [],     // counted tries on this step since it last opened, newest last
      shown: 0,      // teaching turns, never counted
      passed: false, // the next step has opened
      kept: false,   // and it was still there on a later day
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
        : b.filter((x) => typeof x === 'string').slice(-6);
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
  for (const subject of subjects) {
    const top = bank[subject].length - 1, me = state[subject];
    me.level = Math.max(0, Math.min(top, Math.round(me.level)));
  }
  // A clock that moved back stays on the latest day already played.
  state.day = day = Math.max(day, state.day);

  const skillOf = (subject, index) => state[subject].skills[bank[subject][index].id];
  const successes = (skill) => skill.tries.filter((x) => x.ok).length;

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
      if (kind !== step.kind || at >= day || !Number.isFinite(a + b)) continue;
      const total = kind === 'take' ? a : a + b;
      if (total >= step.min && total <= step.max)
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
      const sure = me.finding ? 0 : Math.max(0, me.level - 1);
      return { ...makeTurn(subject, sure, { gentle: true }), easy: true };
    }
    if (me.finding) return { ...makeTurn(subject, me.level, { probe: true }), probe: true };
    if (me.streak >= 2) {
      me.streak = 0;
      return { ...makeTurn(subject, Math.max(0, me.level - 1), { gentle: true }), easy: true };
    }
    const current = skillOf(subject, me.level);
    const due = bank[subject].map((_, i) => i)
      .filter((i) => i !== me.level && skillOf(subject, i).passed && skillOf(subject, i).due <= day)
      .sort((a, b) => skillOf(subject, a).due - skillOf(subject, b).due);
    if (due.length && (me.sinceReview >= 3 || (current.passed && me.sinceReview >= 1)))
      return { ...makeTurn(subject, due[0]), review: true };
    // With everything learned, wander back through earlier steps between reviews.
    if (current.passed && random() < 0.6)
      return { ...makeTurn(subject, whole(0, bank[subject].length - 1)), review: true };
    return makeTurn(subject, me.level, { model: !current.shown && !current.tries.length });
  }

  // ----- what a turn showed

  function report(turn, { first = false, help = false, guided = false } = {}) {
    const me = state[turn.subject];
    const index = bank[turn.subject].findIndex((s) => s.id === turn.skill);
    if (!me || index < 0) return { levelUp: null };
    const skill = skillOf(turn.subject, index);
    const ok = first && !help && !guided;
    me.started = true;
    me.seen[turn.key] = ++state.count;
    me.last = turn.key;
    trim(me.seen, 120);
    if (skill.last !== day) { skill.days++; skill.last = day; }
    me.sinceReview = turn.review ? 0 : me.sinceReview + 1;
    if (turn.model) {
      skill.shown++;
      return { levelUp: null };
    }
    me.streak = ok ? 0 : me.streak + 1;
    const again = skill.tries.some((x) => x.day === day && x.key === turn.key);
    if (ok) { if (me.missed[turn.key] !== day) delete me.missed[turn.key]; }
    else {
      me.missed[turn.key] = day;
      trim(me.missed, 30);
      const name = turn.word || turn.key.split(':')[1];
      skill.helped = [...skill.helped.filter((x) => x !== name), name].slice(-6);
    }
    // The same thing twice in a day is practice, not new evidence.
    if (again) return { levelUp: null };
    skill.total++;
    if (ok) skill.right++;
    skill.tries = [...skill.tries, { day, key: turn.key, ok }].slice(-30);

    if (me.finding) {
      if (turn.probe) find(me, turn.subject, index, ok);
      return { levelUp: null };
    }
    if (skill.passed) {
      review(me, skill, index, ok);
      return { levelUp: null };
    }
    if (index !== me.level) return { levelUp: null };
    if (ready(skill, bank[turn.subject][index])) {
      pass(skill);
      me.hard = 0;
      me.level = Math.min(bank[turn.subject].length - 1, me.level + 1);
      while (skillOf(turn.subject, me.level).passed && me.level < bank[turn.subject].length - 1) me.level++;
      return { levelUp: turn.skill };
    }
    struggle(me, turn.subject, ok);
    return { levelUp: null };
  }

  // Drop the oldest notes, so a year of play stays small.
  function trim(notes, most) {
    const keys = Object.keys(notes);
    if (keys.length > most) delete notes[keys.reduce((a, b) => (notes[b] < notes[a] ? b : a))];
  }

  function pass(skill) {
    skill.passed = true;
    skill.gap = 0;
    skill.due = day + reviewGaps[0];
    skill.slipped = 0;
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
    if (next >= 0 && next <= top && me.turns < 10 && me.turned < 3) {
      me.level = next;
      return;
    }
    let best = -1;
    bank[subject].forEach((s, i) => { if (me.found[s.id] === 1) best = i; });
    me.level = Math.max(0, best);
    me.finding = false;
    me.streak = 0;
    // Easier steps were skipped, not learned. Check one or two of them each day.
    for (let i = 0; i < me.level; i++) {
      pass(skillOf(subject, i));
      skillOf(subject, i).due = day + me.level - i;
    }
  }

  // Ready for the next step: nearly always right without help, on different items. Either five in
  // a row from the start, or a longer record over two days. Later reviews check that it lasted.
  function ready(skill, step) {
    const last = skill.tries.slice(-10), good = last.filter((x) => x.ok);
    const variety = new Set(good.map((x) => x.key.split(':')[1])).size >= Math.min(4, step.max ? step.max - step.min + 1 : 4);
    const built = !step.turns?.includes('build') || good.filter((x) => x.key.startsWith('build')).length >= 2;
    if (!variety || !built) return false;
    if (skill.tries.length >= 5 && skill.tries.length <= 7 && good.length === skill.tries.length) return true;
    const days = [...new Set(last.map((x) => x.day))].slice(-2);
    return last.length >= 8 && good.length >= (last.length === 10 ? 9 : last.length)
      && days.length === 2 && days.every((d) => good.some((x) => x.day === d));
  }

  function review(me, skill, index, ok) {
    if (ok) {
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
    Object.assign(skill, { passed: false, kept: false, tries: [], slipped: 0, shown: 0 });
    me.level = Math.min(me.level, index);
    me.hard = 0;
  }

  // Three hard days in a row mean the step came too soon.
  function struggle(me, subject, ok) {
    if (me.today.day !== day) {
      const { n, ok: right } = me.today;
      if (n >= 2) me.hard = right / n < 0.5 ? me.hard + 1 : 0;
      me.today = { day, n: 0, ok: 0 };
    }
    me.today.n++;
    if (ok) me.today.ok++;
    const hardToday = me.today.n >= 2 && me.today.ok / me.today.n < 0.5;
    if (me.hard >= 2 && hardToday && me.level > 0) {
      skillOf(subject, me.level).tries = [];
      skillOf(subject, me.level).shown = 0;
      me.level--;
      Object.assign(skillOf(subject, me.level), { passed: false, kept: false, tries: [], shown: 0 });
      me.hard = 0;
      me.today = { day, n: 0, ok: 0 };
    }
  }

  return {
    next, report,
    save: () => JSON.parse(JSON.stringify(state)),
    override(subject, id) {
      const index = bank[subject].findIndex((s) => s.id === id);
      if (index < 0) return;
      const me = state[subject];
      Object.assign(me, { level: index, finding: false, started: true, hard: 0, streak: 0 });
      Object.assign(skillOf(subject, index), { passed: false, kept: false, tries: [], shown: 0 });
      for (let i = 0; i < index; i++) if (!skillOf(subject, i).passed) pass(skillOf(subject, i));
    },
    summary() {
      return Object.fromEntries(subjects.map((subject) => [subject, bank[subject].map((step, i) => {
        const skill = skillOf(subject, i), me = state[subject];
        return {
          id: step.id, label: step.label, current: i === me.level && !me.finding, finding: me.finding,
          state: skill.total < 1 ? 'not tried' : skill.passed && skill.kept ? 'learned'
            : skill.right / skill.total >= 0.5 ? 'learning' : 'not yet',
          tries: skill.total, right: skill.right, days: skill.days, last: skill.last, helped: [...skill.helped],
        };
      })]));
    },
  };
}
