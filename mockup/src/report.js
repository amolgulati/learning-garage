// The grown-up page. Plain page elements, so it can scroll, be read aloud and be copied from.
const report = document.querySelector('#report');
const stateNames = { learned: 'Got it', learning: 'Almost', 'not yet': 'Not yet', 'not tried': 'Not tried' };

function make(tag, text, ...children) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  el.append(...children);
  return el;
}
function button(text, action) {
  const el = make('button', text);
  el.type = 'button';
  el.addEventListener('click', action);
  return el;
}
// A question only an adult is likely to answer. It keeps young players out. It isn't security.
function askGrownUp() {
  const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4);
  const answer = make('input');
  answer.inputMode = 'numeric';
  answer.autocomplete = 'off';
  answer.setAttribute('aria-label', `${a} times ${b}`);
  const form = make('form', '', make('h1', 'For grown-ups'), make('p', `What is ${a} × ${b}?`), answer,
    make('button', 'Open'), button('Back to the game', closeReport));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (Number(answer.value) === a * b) showReport();
    else closeReport();
  });
  report.replaceChildren(form);
  report.hidden = false;
  answer.focus();
}
function closeReport() {
  report.hidden = true;
  report.replaceChildren();
  goHome();
}
const dayName = (day) => new Date((day - progress.ahead) * 864e5).toLocaleDateString(undefined,
  { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

function nextIdea(summary) {
  const all = [...summary.reading, ...summary.math];
  const stuck = all.find((s) => s.current && s.helped.length && s.right / s.tries < 0.7);
  const now = stuck || all.find((s) => s.current && s.tries);
  if (!now) return 'Play a first mission together. The game finds a starting level as it goes.';
  const some = now.helped.slice(-3).map((x) => x.replace(',', ' and ')).join(', ');
  return summary.reading.includes(now)
    ? `Away from the screen, ${some ? `write ${some} on paper` : 'write a word like the ones below on paper'} and ask how each one sounds.`
    : `Away from the screen, ${some ? `act out these numbers with toys: ${some}` : 'make up a story with toys to count'}. Ask “How did you work it out?”`;
}

function showReport(note = '') {
  const summary = learner.summary();
  const day = progress.mission.day;
  const week = progress.log.filter((x) => x.day > day - 7);
  const sum = (key) => week.reduce((n, x) => n + x[key], 0);
  const page = make('article', '', make('h1', 'For grown-ups'));
  const message = make('p', note);
  message.setAttribute('role', 'status');
  page.append(message);

  page.append(make('h2', 'Last 7 days'));
  page.append(make('p', week.length
    ? `${week.length} ${week.length === 1 ? 'day' : 'days'} played, ${Math.max(1, Math.round(sum('seconds') / 60))} minutes of learning. `
      + `${sum('right')} of ${sum('turns')} turns were right first time with no help.`
    : 'No missions yet this week.'));
  page.append(make('h2', 'Try this next'), make('p', nextIdea(summary)));

  for (const [subject, title] of [['reading', 'Reading'], ['math', 'Math']]) {
    page.append(make('h2', title));
    const body = make('tbody');
    const finding = summary[subject].some((s) => s.finding);
    for (const s of summary[subject]) {
      const here = s.current ? 'Working on now' : '';
      const row = make('tr', '', make('td', s.label), make('td', s.state === 'not tried' && here ? 'Just started' : stateNames[s.state]),
        make('td', s.tries ? `${s.right} of ${s.tries}` : ''), make('td', s.helped.slice(-3).map((x) => x.replace(',', ' and ')).join(', ')),
        make('td', here));
      if (s.current) row.className = 'now';
      body.append(row);
    }
    page.append(make('div', '', make('table', '', make('thead', '', make('tr', '',
      ...['Skill', 'So far', 'Right first time', 'Needed help', ''].map((x) => make('th', x)))), body)));
    if (finding) page.append(make('p', 'The game is still finding the right level.'));
    const choice = make('select');
    choice.setAttribute('aria-label', title + ' level');
    for (const s of summary[subject]) {
      const option = make('option', s.label);
      option.value = s.id;
      option.selected = s.current;
      choice.append(option);
    }
    page.append(make('p', 'Change the level: ', choice, button('Set', () => {
      learner.override(subject, choice.value);
      showReport(saved() || `${title} level changed.`);
    })));
  }

  page.append(make('h2', 'Mission'));
  const length = make('select');
  length.setAttribute('aria-label', 'Mission length');
  for (const n of [3, 5, 8]) {
    const option = make('option', `About ${n + 1} to ${n + 2} minutes`);
    option.value = n;
    option.selected = progress.minutes === n;
    length.append(option);
  }
  length.addEventListener('change', () => {
    progress.minutes = Number(length.value);
    showReport(saved() || 'Mission length changed.');
  });
  page.append(make('p', 'Length, with free play: ', length));
  page.append(make('p', dayFinished() ? 'Today’s mission is finished.' : 'Today’s mission is ready to play.',
    dayFinished() ? button('Allow one more mission', () => {
      progress.mission.allowed = progress.mission.finished + 1;
      showReport(saved() || 'One more mission is ready.');
    }) : ''));

  page.append(make('h2', 'Backup'), make('p', 'Progress stays on this device. Copy this text somewhere safe, or paste a copy here to restore it.'));
  const text = make('textarea');
  text.setAttribute('aria-label', 'Progress backup');
  text.value = JSON.stringify({ ...progress, learner: learner.save() });
  page.append(text, make('p', '', button('Select the text', () => text.select()), button('Restore from this text', () => {
    let data;
    try {
      data = JSON.parse(text.value);
    } catch {
      data = null;
    }
    const backup = createLearner({ bank, spelling, alike, pictures: Object.keys(images), saved: data?.learner });
    if (data?.version !== 1 || data.learner?.version !== 1) return showReport('That text isn’t a backup. Nothing changed.');
    const tried = Object.values(backup.summary()).flat().filter((s) => s.tries).length;
    const lastDay = Array.isArray(data.log) && data.log.at(-1)?.day;
    if (!confirmOnce(`This backup has ${tried} skills${lastDay ? `, last played ${dayName(lastDay)}` : ''}. It replaces the progress here.`, () => {
      startProgress(data);
      showReport(saved() || 'Backup restored.');
    })) return;
  })));
  page.append(make('p', 'A right answer shows the word or number was matched in the game. It doesn’t show that the word was read aloud, and it isn’t a school grade.'));
  page.append(make('p', '', button('Back to the game', closeReport)));
  report.replaceChildren(page);
  report.hidden = false;
  report.scrollTop = 0;

  function saved() {
    return saveProgress() ? '' : 'This device isn’t letting the game save. Progress will be lost when it closes.';
  }
  function confirmOnce(question, action) {
    page.querySelector('#confirm')?.remove();
    const row = make('p', question + ' ', button('Replace it', action), button('Keep what’s here', () => showReport('Nothing changed.')));
    row.id = 'confirm';
    text.after(row);
    row.querySelector('button').focus();
    return false;
  }
}
