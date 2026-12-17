function speaker() {
  const [x, y] = bounds.speaker;
  c.save();
  c.translate(x, y + (pressed === 'speaker' ? 5 : 0));
  oval(0, 6, 56, 56, navy);
  oval(0, 0, 56, 56, navy);
  oval(0, 0, 51, 51, gradient(-50, 100, '#43e6fb', '#0573d4', '#1d4abd'));
  oval(0, 0, 45, 45, '#0000');
  c.lineWidth = 3;
  c.strokeStyle = '#9eefff';
  c.stroke();
  poly('white', -30, -11, -18, -11, -2, -25, -2, 25, -18, 11, -30, 11);
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.strokeStyle = 'white';
  for (let radius of [16, 29]) {
    c.beginPath();
    c.arc(-1, 0, radius, -0.82, 0.82);
    c.stroke();
  }
  c.restore();
}
function gate(id, t) {
  const [x, y, w, h] = bounds[id],
    pic = choices[id],
    correct = pic === 'sun';
  const guided = state === 'guide',
    won = state === 'open' && correct;
  const lift = won ? smooth((t - 0.19) / 1.23) : 0;
  const lit = (guided && correct) || won;
  c.save();
  c.translate(x, y + (pressed === id ? 4 : 0));
  c.scale(w / 400, h / 310);
  shadow(0, 155, 254, 25);
  if (lit) {
    c.shadowColor = '#fff59a';
    c.shadowBlur = 27;
    rect(-210, -167, 420, 332, '#fff68a', 47);
    c.shadowBlur = 0;
  }
  rect(-199, -151, 398, 303, navy, 34);
  rect(-193, -146, 386, 290, gradient(-150, 300, '#75dafa', '#2580ea', '#1b42a0'), 29);
  rect(-170, -120, 340, 258, '#16264a', 22);
  c.save();
  c.beginPath();
  c.roundRect(-154, -104, 308, 238, 16);
  c.clip();
  if (won) {
    rect(-154, -104, 308, 241, gradient(-104, 240, '#0187e5', '#affaff', '#fff'));
    poly('#516198', -150, 138, -36, 15, 36, 15, 150, 138);
    for (let k = 0; k < 3; k++) {
      let a = 24 + k * 38;
      poly('#ffd43c', -26, a + 14, 0, a, 26, a + 14, 26, a + 26, 0, a + 12, -26, a + 26);
    }
  }
  c.translate(0, -lift * 255);
  rect(-154, -104, 308, 243, gradient(-104, 242, '#beeefa', '#ffffff', '#e3f5ff'));
  for (let j = -76; j < 136; j += 41) rect(-154, j, 308, 2, '#548dba17');
  shadow(0, 106, 93, 10, 0.21);
  sprite(pic, 0, 9, 193, correct ? 0 : 0.23);
  c.restore();
  for (let d of [-1, 1]) {
    rect(179 * d - 7, -75, 14, 171, navy, 7);
    rect(179 * d - 5, -73, 10, 162, lit ? '#baff4b' : '#42eff9', 6);
    rect(160 * d - 33, 117, 66, 39, '#112351', 9);
    rect(160 * d - 30, 117, 60, 26, '#5879bb', 7);
    rect(160 * d - 25, 121, 50, 6, '#93cdeb', 3);
    const a = d === 1 ? 65 : -157;
    rect(a, -136, 91, 26, '#eff8ff', 4);
    checks(a, -136, 7, 2, 13);
  }
  rect(-58, -149, 116, 44, navy, 19);
  for (let k = -1; k <= 1; k++) {
    oval(k * 33, -127, 11, 11, lit ? '#b1fd33' : '#ffe147');
    oval(k * 33 - 2, -131, 6, 3, '#ffffffbc');
  }
  if (guided && correct) {
    c.translate(96, 14 + (quiet ? 0 : 6 * Math.sin(t * 5)));
    poly(navy, -40, -35, 40, -35, 0, 13);
    poly('#ffcb0a', -25, -30, 25, -30, 0, -1);
  }
  c.restore();
}
function lesson(t) {
  background();
  rect(0, 0, W, H, gradient(0, H, '#6fc7ffef', '#c4efffeb', '#16296036'));
  const y = H * 0.221,
    s = Math.min(1.145, H / 751),
    size = 257 * s;
  const road = y + size * 0.362;
  rect(0, road - 28, W, 88, gradient(road - 28, 88, '#5a78af', '#283f7f', '#122856'));
  rect(0, road - 31, W, 5, '#ddf9ff');
  rect(0, road + 49, W, 5, '#4278dd');
  puddle(52, road + 12, 232, 40);
  puddle(1220, road + 7, 241, 51);
  const moving = state === 'blend',
    grouped =
      ['retry', 'hint', 'guide', 'open', 'natural'].includes(state) || (state === 'repeating' && retry);
  const progress = grouped ? 1 : moving ? smooth(t / 1.56) : 0;
  const spread = size + (1 - progress) * 65;
  const lit = moving ? (t < 0.64 ? 0 : t < 1.36 ? 1 : 2) : state === 'natural' ? 3 : -1;
  const center = 691;
  const lineY = road + 26;
  rect(center - spread - 40, lineY - 6, 2 * spread + 76, 12, '#91d5ff', 6);
  poly(
    '#91d5ff',
    center + spread + 28,
    lineY - 15,
    center + spread + 61,
    lineY,
    center + spread + 28,
    lineY + 15,
  );
  for (let i = 0; i < 3; i++) {
    let x = center + (i - 1) * spread;
    const hot = lit === i || lit === 3;
    const by = y - (hot && !quiet ? 10 : 0);
    shadow(x + size * 0.12, road - 1, size * 0.55, 16, 0.79);
    sprite('carrier', x + size * 0.135, by, size);
    if (hot) {
      rect(
        x - size * 0.256,
        by - size * 0.308,
        size * 0.511,
        size * 0.435,
        '#fff389',
        0.026 * size,
        '#ffaf17',
        6,
      );
      oval(x, lineY, 18, 18, '#ffcf1b');
      oval(x, lineY, 10, 10, 'white');
    } else oval(x, lineY, 9, 9, 'white');
    // Lowercase strokes in a simple primer hand, with equal x heights.
    c.save();
    c.translate(x, by - size * 0.086);
    c.scale(size / 256, size / 256);
    c.lineWidth = 13;
    c.lineCap = 'round';
    c.strokeStyle = navy;
    c.stroke(
      new Path2D(
        [
          'M22 -26 C11 -37 -23 -35 -23 -15 C-23 4 24 -6 24 16 C24 36 -10 39 -24 26',
          'M-25 -32 V9 C-25 44 24 39 24 7 M24 -32 V32',
          'M-24 32 V-32 M-24 -7 C-24 -39 25 -44 25 -9 V32',
        ][i],
      ),
    );
    c.restore();
  }
  if (moving) {
    let f = t < 0.64 ? t / 0.64 : t < 1.36 ? 1 + (t - 0.64) / 0.72 : 2 + (t - 1.36) / 0.84;
    let x = center + Math.max(-1.23, Math.min(1.23, f - 1.5)) * spread;
    rect(center - spread - 40, lineY - 5, Math.max(1, x - center + spread + 40), 10, '#ffe23d', 5);
    star(x, lineY, 18);
  }
  sprite('bot', 113, H * 0.162, Math.min(190, H * 0.234), -0.12);
  if (!controls.speaker.hidden) {
    // One quiet invitation to replay, without giving away any sounds.
    if ((state === 'ask' || state === 'retry') && t > 13 && t < 15 && !quiet) {
      const r = 59 + 10 * Math.sin((t - 13) * Math.PI) ** 2;
      oval(bounds.speaker[0], bounds.speaker[1], r, r, '#fff575');
    }
    speaker();
  }
  for (const id of ['left', 'right']) {
    if (moving || state === 'natural') c.globalAlpha = 0.67;
    if (state === 'guide' && choices[id] === 'sock') c.globalAlpha = 0.38;
    gate(id, t);
    c.globalAlpha = 1;
  }
}
