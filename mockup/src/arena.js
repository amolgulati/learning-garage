// Paint the scenery once per resize. No background motion during the reading turn.
const arena = document.createElement('canvas');
function seed(n) {
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
function puddle(x, y, w, height) {
  c.save();
  c.translate(x, y);
  c.scale(w / 245, height / 50);
  for (const [dx, dy, r] of [
    [0, 3, 88],
    [72, -7, 61],
    [-78, 6, 46],
    [119, 16, 14],
    [-105, -17, 12],
  ]) {
    oval(dx, dy + 4, r, r * 0.24, '#411d93');
    oval(dx, dy, r, r * 0.24, gradient(dy - 0.24 * r, 0.46 * r, '#ed85ff', '#a436fa', '#7022e5'));
    oval(dx - r * 0.31, dy - r * 0.109, r * 0.264, r * 0.04, '#ffffffb0');
  }
  c.restore();
}
function stadium() {
  const live = c;
  arena.width = canvas.width;
  arena.height = canvas.height;
  c = arena.getContext('2d');
  c.scale(scale, scale);
  const random = seed(79),
    ground = H * 0.639;
  rect(0, 0, W, H, gradient(0, ground, '#1587ef', '#43d3ff', '#ecfbff'));
  for (let i = -7; i < 9; i++) {
    let a = i * 0.27;
    poly(
      '#ffffff17',
      785,
      ground - 90,
      785 + Math.sin(a) * 1280,
      ground - 90 - Math.cos(a) * 1280,
      785 + Math.sin(a + 0.106) * 1280,
      ground - 90 - Math.cos(a + 0.106) * 1280,
    );
  }
  for (let i = 0; i < 7; i++) {
    let x = i * 233 - 65,
      y = ground - 251 - random() * 100;
    for (let [dx, r] of [
      [-60, 34],
      [-18, 54],
      [33, 36],
      [76, 17],
    ]) {
      oval(x + dx, y - r * 0.43, r, r * 0.72, gradient(y - r, 1.2 * r, 'white', '#cff8ff'));
    }
  }
  for (let i = 0; i < 32; i++) {
    let x = i * 43,
      y = ground - 130 - random() * 125;
    rect(x, y, 45, 270, '#58bfe1', 7);
    rect(x + 34, y, 10, 260, '#41adcf', 4);
    for (let j = 0; j < 5; j++) rect(x + 6, y + 10 + j * 15, 21, 6, '#9be0f2', 2);
  }
  const curve = (x) => -100 * Math.pow((x - 640) / 640, 2);
  const palette = ['#ff5976', '#ffb52a', '#1ce7de', '#fff', '#749afa', '#ff7832'];
  for (let x = 40; x < 1320; x += 80) {
    const y = ground - 222 + curve(x);
    rect(x - 2, y, 4, 70, '#446aae');
    poly(palette[((x / 80) | 0) % 3], x, y, x + 41, y + 10, x, y + 22);
  }
  for (let x of [78, 859, 1210]) {
    c.save();
    c.translate(x, ground - 278 + curve(x));
    c.rotate((x - 640) / 3800);
    rect(-9, 0, 18, 140, '#384b8d');
    rect(-4, 0, 5, 135, '#94bade');
    rect(-57, -29, 114, 58, '#2a3872', 8, '#7c96cb', 4);
    for (let i = -2; i <= 2; i++)
      for (let j = -1; j <= 1; j++) rect(i * 21 - 8, j * 17 - 6, 16, 12, '#fffdd7', 4);
    c.restore();
  }
  function tier(y, h, color) {
    c.beginPath();
    c.moveTo(0, y - 100);
    c.quadraticCurveTo(640, y + 100, 1280, y - 100);
    c.lineTo(1280, y + h - 100);
    c.quadraticCurveTo(640, y + h + 100, 0, y + h - 100);
    c.fillStyle = color;
    c.fill();
  }
  tier(ground - 178, 285, '#273984');
  tier(ground - 186, 14, '#eafcff');
  tier(ground - 172, 12, '#327aff');
  c.globalAlpha = 0.72;
  for (let i = 0; i < 2350; i++) {
    const x = random() * W,
      y = ground - 150 + curve(x) + random() * 123;
    oval(x, y, 2 + random() * 3, 4 + random() * 3, palette[i % 6]);
  }
  c.globalAlpha = 1;
  tier(ground - 104, 18, '#182969');
  tier(ground - 101, 7, '#5396f8');
  tier(ground - 46, 100, '#212c66');
  tier(ground - 48, 10, '#ffb217');
  tier(ground - 38, 11, '#f45620');
  for (let x = 0; x < 1300; x += 60) {
    let y = ground - 11 + curve(x);
    for (let k of [0, 14])
      poly(
        '#6ce3ff',
        x + k,
        y - 10,
        x + 9 + k,
        y - 10,
        x + 18 + k,
        y,
        x + k + 9,
        y + 10,
        x + k,
        y + 10,
        x + 9 + k,
        y,
      );
  }
  rect(0, ground, 1280, H - ground, gradient(ground, H - ground, '#829cce', '#5a73ac', '#30477e'));
  rect(0, ground, 1280, 12, '#ebf8ff');
  for (let x = -1000; x < 2400; x += 160) {
    poly('#31468265', x, ground + 20, x + 3, ground + 20, 640 + (x - 640) * 2 + 7, H, 640 + (x - 640) * 2, H);
  }
  for (let t of [0.2, 0.57, 0.86]) {
    const y = ground + t * (H - ground);
    rect(0, y, 1280, 2, '#24397055');
    rect(0, y + 2, 1280, 1, '#ffffff35');
  }
  for (let d of [-1, 1]) {
    let x = 640 + d * 231;
    poly('#ffcb34', x, ground + 12, x + d * 18, ground + 12, x + d * 476, H, x + d * 425, H);
    poly('#fff9db', x + d * 25, ground + 12, x + d * 31, ground + 12, x + d * 502, H, x + d * 487, H);
  }
  for (let i = 0; i < 1000; i++)
    rect(random() * 1280, ground + random() * (H - ground), random() * 6, 1, '#ffffff35');
  c = live;
}
function background() {
  c.drawImage(arena, 0, 0, W, H);
}
function drGoo(x, y, w, t, hit = false) {
  oval(x, y + w * 0.425, w * 0.235, w * 0.048, '#72ffff92');
  for (let j of [-1, 0, 1]) {
    const u = (t * 1.5 + j * 0.27 + 5) % 1;
    oval(x + j * w * 0.126, y + w * (0.41 + 0.25 * u), w * 0.052 * (1 - u), w * 0.099 * (1 - u), '#8cfaee');
  }
  sprite(hit ? 'splat' : 'goo', x, y, w, 0.11 * Math.sin(t * 2.4));
}
function opening(t) {
  background();
  puddle(56, H * 0.744, 322, 65);
  puddle(218, H * 0.939, 390, 74);
  puddle(1190, H * 0.91, 421, 101);
  puddle(1063, H * 0.731, 272, 69);
  puddle(654, H * 0.86, 224, 49);
  drGoo(1120, H * 0.185 + 7 * Math.sin(t * 2), 210, t);
  const width = Math.min(804, H * 0.999),
    x = 861,
    y = H * 0.845 - width * 0.326;
  shadow(x, H * 0.786, width * 0.53, 78, 0.92);
  shadow(x + width * 0.052, y + width * 0.346, width * 0.2, 23, 0.88);
  shadow(x - width * 0.317, y + width * 0.244, width * 0.165, 21, 0.78);
  sprite('truck', x, y + Math.sin(t * 3) * 2, width, -0.045);
  shadow(303, H * 0.86, 184, 34);
  sprite('hero', 279, H * 0.86 - Math.min(198, H * 0.254), Math.min(401, H * 0.493));
  sprite('bot', 91, H * 0.49 + 7 * Math.sin(t * 2.7), 154, -0.16);
  logo(353, H * 0.202, Math.min(0.96, H / 910));
  if (state === 'start') {
    action('READ', t);
    action('COUNT', t, 'count');
  } else {
    // A short voice indicator ties the introduction to the robot.
    c.save();
    c.translate(640, H - 85);
    rect(-111, -41, 222, 82, navy, 41, '#84f8ff', 4);
    for (let i = -5; i <= 5; i++) {
      let h = quiet ? 18 : 8 + (1 + Math.sin(t * 10 + i)) * (24 - 3 * Math.abs(i));
      rect(i * 16 - 5, -h / 2, 10, h, '#7ffeff', 5);
    }
    c.restore();
  }
}
function action(label, t, id = 'mainAction') {
  const [x, y, w, h] = bounds[id];
  const down = pressed === id;
  c.save();
  c.translate(x, y + (down ? 8 : 0));
  let a = w / 2,
    b = h / 2 - 7;
  shadow(0, b + 8, a * 1.19, 29, 0.85);
  rect(-a, -b + 9, w, 2 * b, navy, b, navy, 8);
  rect(-a, -b + 3, w, 2 * b + 4, '#dc5010', b);
  rect(-a, -b, w, 2 * b, gradient(-b, b * 2, '#fff76b', '#ffce13', '#ff9611'), b, navy, 7);
  rect(-a + 7, -b + 7, w - 14, b * 2 - 14, '#0000', b - 7, '#fff58c', 4);
  rect(-a + 40, -b + 9, w * 0.39, 5, '#fffde8', 3);
  const sx = -a + 63;
  if (label === 'COUNT') {
    for (const [dx, dy] of [[0, -15], [-16, 13], [16, 13]]) oval(sx + dx, dy, 10, 10, navy);
  } else if (label === 'READ') {
    for (const d of [-1, 1])
      poly(navy, sx + d*3, -16, sx + d*26, -23, sx + d*26, 15, sx + d*3, 22);
  } else if (label === 'REPLAY') {
    c.strokeStyle = navy;
    c.lineWidth = 9;
    c.beginPath();
    c.arc(sx, 0, 21, -1.08, 3.48);
    c.stroke();
    poly(navy, sx - 6, -32, sx + 19, -30, sx + 14, -6);
  } else {
    const dx = quiet ? 0 : Math.sin(t * 5) * 3;
    poly(navy, sx - 15 + dx, -24, sx + 23 + dx, 0, sx - 15 + dx, 24);
  }
  word(label, 28, 1, w - 146, 43, navy);
  star(a - 22, -b + 13, quiet ? 9 : 10 + Math.sin(t * 4) * 4);
  c.restore();
}

function homeButton() {
  const [x, y] = bounds.home;
  c.save();
  c.translate(x, y + (pressed === 'home' ? 5 : 0));
  oval(0, 4, 55, 55, navy);
  oval(0, 0, 49, 49, gradient(-49, 98, '#43e6fb', '#0573d4', '#1d4abd'));
  poly('#fff', -32, -3, 0, -30, 32, -3, 22, -3, 22, 22, 7, 22, 7, 1, -7, 1, -7, 22, -22, 22, -22, -3);
  c.restore();
}
