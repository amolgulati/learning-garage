function showdown() {
  powerUp.lesson = turn;
  turn = powerUp;
  powerUp.pumps = powerUp.spoken = 0;
  powerUp.back = powerUp.spring = 0;
  enter('pump', 'pump');
  resize();
}

function missionDone() {
  if (state === 'mystery' || state === 'reveal') return;
  // Count the mission before the prize, so closing the game here can't win it twice.
  countMission();
  // Keep the finishing racer in the corner, even when the prize is a new racer.
  const racer = selected(chosen.racer), lesson = turn;
  const item = earnItem();
  if (!item) return missionFinished();

  // Recovery re-enters only the interrupted audio step, never the award above.
  turn = {
    controls() {
      controls.home.hidden = false;
      document.querySelector('#status').textContent = state === 'reveal' ? item.name
        : item.side ? 'What ride is in the garage?' : 'Who is joining the crew?';
    },
    advance(t) {
      if (state === 'mystery') enter('reveal', item.id);
      else if (t >= Math.max(2.4, duration + 0.4)) {
        turn = lesson;
        missionFinished();
      }
    },
    draw(t) {
      drawPrize(item, racer, t);
    },
  };
  enter('mystery', item.side ? 'whatRide' : 'whoJoins');
}

function drawPrize(item, racer, t) {
  const revealed = state === 'reveal', y = H * 0.413;
  const glow = c.createRadialGradient(640, y, 0, 640, y, H * 0.88);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.37, revealed ? '#ffdd56' : '#72eeff');
  glow.addColorStop(1, revealed ? '#f15627' : '#3341b8');
  rect(0, 0, W, H, glow);
  c.save();
  c.translate(640, y);
  for (let i = 0; i < 18; i++) {
    c.rotate(TAU / 18);
    poly('#ffffff40', 0, 0, -94, -1050, 94, -1050);
  }
  c.restore();

  const image = art[item.picture], ratio = image.width / image.height;
  const width = Math.min(680, H * 0.58 * ratio);
  if (revealed) {
    const pop = quiet ? 0 : Math.sin(Math.PI * clamp(t / 0.42));
    if (!quiet && t < 0.8) {
      const p = t / 0.8;
      for (let i = 0; i < 20; i++) {
        const angle = i * TAU / 20;
        const radius = H * (0.18 + 0.38 * (1 - (1 - p) ** 2));
        star(640 + Math.cos(angle) * radius, y + Math.sin(angle) * radius * 0.75,
          36 * (1 - p), i % 2 ? '#fff' : '#ff6c21');
      }
    }
    sprite(item.picture, 640, y, width * (1 + 0.12 * pop));
  } else {
    c.save();
    c.translate(640, y);
    if (!quiet) c.rotate(0.085 * Math.sin(t * 14));
    c.drawImage(silhouette(item.picture), -width / 2, -width / ratio / 2, width, width / ratio);
    c.restore();
  }

  const labelY = H * 0.85;
  rect(248, labelY - 54, 784, 112, navy, 52, '#ffffff', 6);
  for (const x of [308, 972]) star(x, labelY, 26, '#ffe44c');
  c.save();
  c.fillStyle = '#ffffff';
  c.font = '900 68px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(revealed ? item.name : '?', 640, labelY, 580);
  c.restore();
  sprite('bot', 115, 116, 175, -0.12);
  racerPortrait(racer, 1174, 102);
  homeButton();
}

const powerUp = {
  counts: ['one', 'two', 'three', 'four', 'five'],
  layout() {
    const ride = selected(chosen.ride);
    const height = Math.max(240, ride.height + 12);
    bounds.ride = [620, H * 0.807 - height / 2, ride.side[3] + 24, height];
  },
  controls() {
    const full = state === 'pull';
    controls.ride.hidden = false;
    controls.ride.style.transform = 'scale(' + this.size() + ')';
    controls.ride.setAttribute('aria-label', (full ? 'Launch ' : 'Pump ') + selected(chosen.ride).name);
    controls.speaker.hidden = !full && (this.pumps > this.spoken || entryClip !== 'pump');
    document.querySelector('#status').textContent = full ? 'Pull back or tap to launch'
      : this.pumps + ' of 5 pumps';
  },
  size() {
    return 0.5 + this.pumps * 0.1;
  },
  keys(key) {
    if (key === ' ') return () => this.activate('ride');
  },
  activate(id) {
    if (id === 'speaker') return enter(state, state);
    if (state === 'pull') return this.release(0);
    if (this.pumps === this.counts.length) return;
    this.pumps++;
    effect('triangle', 150 + this.pumps * 60, 300 + this.pumps * 90, 0.16, 0.08);
    this.controls();
  },
  advance() {
    if (state !== 'pump') return;
    // Let fast taps grow the ride immediately. Finish each recorded count in order.
    // Only the transition to pull clears pending taps and any finger still held down.
    if (this.spoken < this.pumps) {
      entryClip = this.counts[this.spoken++];
      duration = speak(entryClip);
      start = clock();
    } else if (this.spoken === this.counts.length) enter('pull', 'pull');
    else if (controls.speaker.hidden) controls.speaker.hidden = false;
  },
  recover() {
    this.spring = 0;
    return false; // Repeat the current line with the same pumps and count.
  },
  release(distance) {
    if (voice) voice.stop();
    turn = this.lesson;
    startRace(false, bounds.ride[0] - distance);
  },
  drag(x, y) {
    if (state !== 'pull' || !inside(bounds.ride, x, y)) return;
    this.spring = 0;
    let tap = true;
    return {
      move(dx, dy) {
        if (Math.hypot(dx, dy) > 8) tap = false;
        powerUp.back = Math.max(0, Math.min(120, -dx));
        this.armed = dx <= -48 && -dx >= Math.abs(dy);
      },
      cancel() {
        powerUp.back = 0;
      },
      end() {
        const back = powerUp.back;
        this.cancel();
        if (tap || this.armed) submit(() => powerUp.release(back));
        else {
          powerUp.spring = back;
          powerUp.releasedAt = clock();
        }
      },
    };
  },
  draw() {
    background();
    const now = quiet ? 0 : clock(), floor = H * 0.807;
    const ride = selected(chosen.ride), size = this.size();
    const spring = this.spring ? this.spring * (1 - smooth((now - this.releasedAt) / 0.22)) : 0;
    const x = bounds.ride[0] - (quiet ? 0 : this.back + spring);
    c.save();
    c.translate(0, floor);
    track(0);
    shadow(129, 0, 112, 19);
    sprite(selected(chosen.racer).picture, 129, -102, 200);
    shadow(x, 0, 260 * size, 27 * size);
    rig(ride, x, 0, 0, x - bounds.ride[0], ride.hover ? 7 * Math.sin(now * 4) : 0, size);
    drGoo(1080, -172, 268, now);
    c.restore();

    const full = state === 'pull';
    sprite('bot', 94, 93, 146, -0.12);
    rect(190, 25, 900, 92, '#f6fdff', 46, navy, 6);
    c.save();
    c.fillStyle = navy;
    c.font = '900 43px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(full ? 'Full power! Pull it back, and let go!' : 'Pump it up! Tap your ride 5 times!', 640, 71, 850);
    c.restore();
    if (!controls.speaker.hidden) speaker();

    // Five lamps fill on contact. The star follows the spoken number.
    const y = H * 0.25;
    rect(418, y - 36, 404, 72, navy, 36, '#76edff', 4);
    for (let i = 0; i < 5; i++) {
      const cx = 464 + 78 * i;
      oval(cx, y, 26, 26, i < this.pumps ? '#ffdc35' : '#415b98');
      if (i < this.pumps) star(cx, y, !full && i === this.spoken - 1 ? 24 : 16, navy);
    }
    c.save();
    c.translate(x, floor + (H - floor) / 2);
    if (!quiet) c.translate(full ? 7 * Math.sin(now * 5) : 0, full ? 0 : 5 * Math.sin(now * 5));
    if (full) c.rotate(-Math.PI / 2);
    const color = pointer?.drag?.armed ? '#79ffbd' : '#ffde35';
    poly(navy, 0, -49, 54, 1, 28, 1, 28, 43, -28, 43, -28, 1, -54, 1);
    poly(color, 0, -38, 34, -7, 20, -7, 20, 35, -20, 35, -20, -7, -34, -7);
    c.restore();
  },
};
