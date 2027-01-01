// Keep the same buttons throughout a sweep, including when the canvas takes capture.
const blobs = Array.from({ length: 8 }, (_, i) => {
  const button = document.createElement('button');
  button.id = 'blob' + (i + 1);
  button.setAttribute('aria-label', 'Pop slime ' + (i + 1));
  button.style.touchAction = 'none';
  button.hidden = true;
  document.querySelector('#resume').before(button);
  return button.id;
});

function startSmash() {
  freeSmash.popped.clear();
  freeSmash.bursts.clear();
  turn = freeSmash;
  enter('smash', 'smash');
  resize();
}

const freeSmash = {
  popped: new Set(),
  bursts: new Map(),
  layout() {
    bounds.home = [98, 88, 110, 110];
    const row = (H - 176) / 2;
    blobs.forEach((id, i) => {
      const top = i < 4;
      bounds[id] = [178 + (i % 4) * 308 + (top ? -15 : 15),
        160 + row * (top ? 0.5 : 1.5), 232, Math.min(210, row - 48)];
    });
  },
  controls() {
    controls.home.hidden = false;
    for (const id of blobs) controls[id].hidden = this.popped.has(id);
    document.querySelector('#status').textContent = this.popped.size === blobs.length
      ? 'All clean!' : 'Tap or sweep across the slime!';
  },
  keys(key) {
    if (key === ' ') return () => this.activate(blobs.find(id => !this.popped.has(id)));
  },
  activate(id) {
    if (!id || this.popped.has(id)) return;
    this.popped.add(id);
    if (!quiet) this.bursts.set(id, clock());
    const pitch = 410 + (blobs.indexOf(id) * 137) % 430;
    effect('sine', pitch, 86, 0.19, 0.18);
    effect('noise', 2300, 320, 0.14, 0.08);
    effect('triangle', pitch / 2, pitch * 1.4, 0.105, 0.06, 0.06);
    controls[id].hidden = true;
    lastStill = '';
    if (this.popped.size === blobs.length) {
      // Keep Home active, including a tap already waiting on this same audio tick.
      entryClip = 'clean';
      duration = speak(entryClip);
      start = clock();
      this.controls();
    }
  },
  drag(x, y) {
    if (this.popped.size === blobs.length) return;
    let lastX = x, lastY = y, swept = false, cancelled = false;
    const touched = new Set();
    const sweep = (toX, toY) => {
      for (const id of blobs) {
        if (touched.has(id) || this.popped.has(id)) continue;
        if (!crossesSlime(bounds[id], lastX, lastY, toX, toY)) continue;
        touched.add(id);
        submit(() => {
          if (!cancelled) this.activate(id);
        });
      }
      lastX = toX;
      lastY = toY;
    };
    return {
      move(dx, dy) {
        // Wait for a real sweep or a release. A second finger can cancel a resting tap.
        if (!swept && Math.hypot(dx, dy) < 10) return;
        swept = true;
        sweep(x + dx, y + dy);
      },
      end() {
        if (!swept) sweep(x, y);
      },
      cancel() { cancelled = true; },
    };
  },
  recover() {
    this.bursts.clear(); // The new audio clock starts at zero. Keep every pop.
    return false;
  },
  advance(t) {
    if (entryClip === 'clean' && t >= duration + 0.4) this.home();
  },
  home() {
    if (state === 'smash') dayDone();
  },
  still() {
    return quiet || (this.popped.size === blobs.length && !this.bursts.size);
  },
  draw() {
    background();
    rect(0, 0, W, H, gradient(0, H, '#11267770', '#2678c2b0', '#101d50bc'));
    const clean = this.popped.size === blobs.length;
    homeButton();
    racerPortrait(selected(chosen.racer), 1162, 96);
    word(clean ? 'ALL CLEAN' : 'SMASH', 640, 84, clean ? 580 : 418, 78,
      ['#fffec3', '#ffdf30', '#ff9611'], 1);
    const now = clock();
    blobs.forEach((id, i) => {
      const [x, y, w, h] = bounds[id];
      if (!this.popped.has(id)) {
        const bob = quiet ? 0 : Math.sin(now * 3.5 + i * 2);
        drawSlime(x, y, w, h, bob * 0.045, i);
      } else if (this.bursts.has(id)) {
        const age = now - this.bursts.get(id);
        if (age < 0.48) splatSlime(x, y, w, h, age, i);
        else this.bursts.delete(id);
      }
    });
    if (clean && !this.bursts.size) {
      const width = Math.min(660, (H - 230) / 0.75);
      shadow(640, (H + 160) / 2 + width * 0.34, width * 0.53, 36);
      sprite(selected(chosen.ride).picture, 640, (H + 160) / 2, width);
    }
  },
};

// Intersect the entire pointer segment with the button, even between sparse move events.
function crossesSlime([cx, cy, w, h], x, y, toX, toY) {
  let from = 0, to = 1;
  for (const [offset, delta, radius] of [[cx - x, toX - x, w / 2], [cy - y, toY - y, h / 2]]) {
    if (!delta) {
      if (Math.abs(offset) > radius) return false;
    } else {
      const a = (offset - radius) / delta, b = (offset + radius) / delta;
      from = Math.max(from, Math.min(a, b));
      to = Math.min(to, Math.max(a, b));
    }
  }
  return from <= to;
}

function drawSlime(x, y, w, h, squash, i) {
  c.save();
  c.translate(x, y + h * 0.37);
  shadow(0, 6, w * 0.48, 23);
  c.scale(w / 232 * (1 + squash * 0.5), h / 210 * (1 - squash));
  c.scale(i % 2 ? -1 : 1, 1);
  c.beginPath();
  c.moveTo(-97, -41);
  c.bezierCurveTo(-87, -94, -83, -161, -12, -167);
  c.bezierCurveTo(72, -176, 65, -95, 98, -49);
  c.bezierCurveTo(128, -2, 73, 14, 24, 5);
  c.bezierCurveTo(-27, -4, -111, 29, -97, -41);
  c.fillStyle = gradient(-165, 180, '#ffa6ff', '#c350ff', '#8420e2', '#5c12bb');
  c.fill();
  c.strokeStyle = '#421079';
  c.lineWidth = 7;
  c.stroke();
  oval(-39, -128, 21, 13, '#fff3ff');
  oval(-63, -106, 7, 7, '#ffe5ff');
  for (const dx of [-31, 31]) {
    oval(dx, -77, 12, 17, navy);
    oval(dx - 3, -83, 4, 5, '#fff');
    oval(dx * 1.65, -54, 13, 7, '#ff85ec');
  }
  c.beginPath();
  c.arc(0, -58, 17, 0.18, Math.PI - 0.18);
  c.lineCap = 'round';
  c.strokeStyle = navy;
  c.stroke();
  c.restore();
}

function splatSlime(x, y, w, h, age, i) {
  if (age < 0.09) return drawSlime(x, y, w, h, 0.64 * age / 0.09, i);
  const p = (age - 0.09) / 0.39;
  c.save();
  c.globalAlpha = 1 - p * p;
  puddle(x, y + h * 0.34, w * (1 - p) * 0.9, 48 * (1 - p));
  for (let j = 0; j < 10; j++) {
    const a = TAU * j / 10 + i;
    const dx = Math.cos(a) * (32 + 102 * p);
    const dy = Math.sin(a) * (20 + 55 * p) + h * (0.26 - 1.96 * p + 1.8 * p * p);
    const r = (j % 2 ? 16 : 10) * (1 - p);
    oval(x + dx, y + dy, r, r * 1.3, j % 2 ? '#ab39ff' : '#ff98ff');
    oval(x + dx - r * 0.3, y + dy - r * 0.5, r * 0.32, r * 0.32, '#fff');
  }
  c.restore();
}
