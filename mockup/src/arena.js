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
// The stadium changes with every day played: a clear day, sunset, night, then snow.
const skies = [
  { sky: ['#1587ef', '#43d3ff', '#ecfbff'], cloud: ['white', '#cff8ff'], city: ['#58bfe1', '#41adcf', '#9be0f2'],
    floor: ['#829cce', '#5a73ac', '#30477e'] },
  { sky: ['#5b3fc4', '#ff7a8a', '#ffd98a'], cloud: ['#ffe6d6', '#ffab9c'], city: ['#b0629f', '#964f8f', '#ffd17f'],
    floor: ['#b08ac0', '#7a62a6', '#43397c'] },
  { sky: ['#0d1550', '#2c3c9e', '#6d78d8'], cloud: ['#5a69bd', '#3f4c9f'], city: ['#26347f', '#1d2a6c', '#ffe27a'],
    floor: ['#6273b8', '#435296', '#232f68'], stars: true },
  { sky: ['#4f9fd8', '#a5dcf4', '#f6fdff'], cloud: ['white', '#e0effb'], city: ['#9cc9e2', '#86b7d5', '#e6f7ff'],
    floor: ['#dcebfa', '#a9c2e4', '#6c87b8'], snow: true },
];
function todaysSky() {
  return skies[progress ? progress.log.filter((x) => x.day < progress.mission.day).length % skies.length : 0];
}
function paintStadium() {
  const look = todaysSky();
  const random = seed(79),
    ground = H * 0.639;
  rect(0, 0, W, H, gradient(0, ground, ...look.sky));
  if (look.stars) {
    const twinkle = seed(5);
    for (let i = 0; i < 90; i++) oval(twinkle() * W, twinkle() * ground * 0.55, 1.5 + twinkle() * 2, 1.5 + twinkle() * 2, '#fff8d0');
    oval(800, 92, 52, 52, '#fff3c4');
    oval(778, 80, 44, 44, '#1b2569');
  }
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
      oval(x + dx, y - r * 0.43, r, r * 0.72, gradient(y - r, 1.2 * r, ...look.cloud));
    }
  }
  for (let i = 0; i < 32; i++) {
    let x = i * 43,
      y = ground - 130 - random() * 125;
    rect(x, y, 45, 270, look.city[0], 7);
    rect(x + 34, y, 10, 260, look.city[1], 4);
    for (let j = 0; j < 5; j++) rect(x + 6, y + 10 + j * 15, 21, 6, look.city[2], 2);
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
  rect(0, ground, 1280, H - ground, gradient(ground, H - ground, ...look.floor));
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
  if (look.snow) {
    const flakes = seed(11);
    for (let i = 0; i < 170; i++) {
      const r = 2 + flakes() * 4;
      oval(flakes() * W, flakes() * H, r, r, '#ffffffc8');
    }
  }
}

// Keep curved silhouettes in local stage coordinates, including in the garage previews.
function shape(d, color) {
  c.fillStyle = color;
  c.fill(new Path2D(d));
}
function trace(d, color, width) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke(new Path2D(d));
  c.restore();
}
function glow(x, y, r, color) {
  const light = c.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, color.slice(0, 7) + '00');
  rect(x - r, y - r, 2 * r, 2 * r, light);
}
// Draw inwards from either edge until the matching c.restore().
function fromEdge(side, y) {
  c.save();
  c.translate(side < 0 ? W : 0, y);
  c.scale(side, 1);
}
function stripe(g, start, end, w, color) {
  poly(color, start, g, start + w, g, end + w * 2.6, H, end, H);
}
function grit(random, g, color) {
  for (let i = 0; i < 640; i++) {
    const t = random();
    rect(W * random(), g + t * (H - g), (1 + t) * random() * 6, 0.7 + t, color);
  }
}

function paintIce() {
  const random = seed(403), g = H * 0.639;
  rect(0, 0, W, H, gradient(0, g, '#242987', '#5499dc', '#acf7ff'));
  // A folded curtain of northern lights behind the mouth of the cave.
  c.save();
  c.scale(1, g / 520);
  const curtain = 'M106 239 C517 237 420 52 652 129 C791 175 870 0 1080 225';
  for (let i = 0; i < 24; i++) {
    c.save();
    c.translate(i * 1.2, -i * 4);
    trace(curtain, i < 4 ? '#78ffdc38' : '#78ffdc0c', 9 + i * 2);
    c.restore();
  }
  trace(curtain, '#a2ffda99', 3);
  c.translate(31, 34);
  trace(curtain, '#cda1ff38', 20);
  c.restore();
  for (let i = 0; i < 94; i++) {
    const x = 180 + random() * 920, y = random() * g * 0.42;
    oval(x, y, 1.6, 1.6, '#eaffff9a');
  }
  c.save();
  c.scale(1, g / 520);
  poly('#8cc8f1', 0, 350, 264, 151, 490, 298, 553, 252, 665, 304, 867, 189, 936, 226, 1080, 102, W, 320, W, 520, 0, 520);
  poly('#c1ebff', 264, 151, 397, 237, 300, 201, 289, 218, 242, 189, 201, 213);
  poly('#c1ebff', 867, 189, 936, 226, 862, 210, 827, 232, 824, 219, 755, 253);
  poly('#6d9de3', 0, 124, 285, 233, 433, 340, 674, 383, 889, 284, 949, 303, W, 136, W, 520, 0, 520);
  rect(0, 284, W, 236, gradient(284, 236, '#c4fcff00', '#aff4ff', '#578fdf'));
  // The three receding facets of the vault.
  poly('#535acc', 0, 500, 0, 0, W, 0, W, 500, 1071, 375, 957, 106, 808, 40, 527, 51, 344, 105, 243, 272, 206, 426);
  poly('#353799', 0, 520, 0, 0, W, 0, W, 520, 1120, 311, 1016, 88, 779, 25, 503, 44, 286, 107, 197, 317);
  poly('#272567', 0, 432, 0, 0, 467, 0, 231, 76, 155, 183, 99, 356);
  poly('#272567', W, 415, W, 0, 906, 0, 1038, 51, 1146, 111);
  for (let x = 5; x < W; ) {
    const w = 14 + random() * 48, h = (33 + random() * 164) * (0.28 + Math.abs(x - 640) / 610);
    poly(gradient(0, h, '#393591', '#647de1', '#beffff'), x, -2, x + w, -2, x + w * 0.74, h * 0.55, x + w * 0.34, h);
    poly('#d5ffff55', x + w, -2, x + w * 0.74, h * 0.55, x + w * 0.34, h, x + w * 0.54, 0);
    x += w + random() * 20;
  }
  c.restore();
  function crystal(x, h, w, tilt, tint) {
    c.save();
    c.translate(x, -10);
    c.rotate(tilt);
    const y = -h + w;
    poly(gradient(-h, h, '#deffff', tint, '#4645b3'), -w, 0, -w, y, 0, -h, w, y, w, 0);
    poly('#fff9', -w, y, 0, -h, w, y, w * 0.28, y + 19);
    poly('#879be68c', 0, -h, w, y, w * 0.28, y + 19);
    poly('#fff4', -w, y + 0.22 * h, w, y + 0.11 * h, w, y + 0.18 * h, -w, y + 0.29 * h);
    poly('#efffff55', w * 0.28, y + 19, w, y, w, 0, w * 0.28, 0);
    poly('#20248e4d', -w, y, -w * 0.42, y + 9, 0, 0, -w, 0);
    trace(`M${w} ${y} L0 ${-h} L${-w} ${y}`, '#edffff', 3);
    c.restore();
  }
  for (const side of [1, -1]) {
    fromEdge(side, g);
    glow(170, -g * 0.41, 230, '#47faff80');
    crystal(137, g * 0.6, 42, 0.43, '#9e87ff');
    crystal(11, g * (side > 0 ? 0.81 : 0.7), 65, 0.29, '#33defd');
    crystal(61, g * 0.49, 44, -0.12, '#a18aff');
    crystal(142, g * 0.36, 37, 0.66, '#46e2fb');
    crystal(155, g * 0.43, 26, 0.08, '#82f7ef');
    crystal(235, g * 0.32, 23, 0.72, '#a787ff');
    star(107, -g * 0.45, 13);
    c.restore();
  }
  // Snow shelves, with the colony gathered at the ends.
  c.save();
  c.translate(0, g);
  shape('M0 -120 Q295 -20 620 -55 Q910 -35 1280 -136 L1280 1 L0 1Z', gradient(-124, 124, '#5262c8', '#3873bf'));
  for (const side of [1, -1]) {
    fromEdge(side, 0);
    for (let i = 0; i < 11; i++) {
      const x = i * 36 + 8, y = -116 + 0.18 * x + random() * 6;
      oval(x, y + 9, 40, 10, '#efffff');
      c.save();
      c.translate(x, y);
      c.scale(1 - i * 0.04, 1 - i * 0.04);
      c.rotate((random() - 0.5) * 0.45);
      const coat = i % 3 ? '#1b306e' : '#3956a1';
      for (const d of [-1, 1]) {
        oval(d * 10, -3, 9, 4, '#ffac37');
        oval(d * 17, i % 3 === 1 ? -33 : -19, 5, 13, coat);
      }
      oval(0, -25, 17, 26, coat);
      oval(1, -18, 12, 15, '#e0f7ff');
      for (const dx of [-4, 8]) {
        oval(dx, -35, 7, 8, '#fff');
        oval(dx + 1, -35, 2, 3, navy);
      }
      poly('#ffb032', -3, -31, 10, -31, 3, -24);
      rect(-14, -27, 30, 5, i % 2 ? '#ff6673' : '#39daca', 3);
      c.restore();
    }
    c.restore();
  }
  shape('M0 -40 Q347 -13 658 -28 Q1016 -38 1280 -24 L1280 2 L0 2Z', '#cefbff');
  c.restore();
  rect(0, g, W, H - g, gradient(g, H - g, '#81bbec', '#a3e4f3', '#639cda'));
  for (const side of [1, -1]) {
    fromEdge(side, 0);
    stripe(g, 0, -200, 116, '#6361d451');
    stripe(g, 122, -147, 65, '#b2ffff85');
    stripe(g, 267, -103, 16, '#486bbc99');
    stripe(g, 285, -58, 5, '#f0ffff');
    c.restore();
  }
  for (let i = 0; i < 135; i++) {
    const t = random();
    rect(random() * W, g + t * t * (H - g), 12 + 102 * random(), 1 + t * 2, '#efffff4b');
  }
  rect(0, g, W, 6, '#f0ffff');
}

function paintCity() {
  const random = seed(178), g = H * 0.639;
  rect(0, 0, W, H, gradient(0, g, '#472673', '#c45cab', '#ff9c88', '#ffce79'));
  glow(954, g * 0.33, 241, '#ffcf728c');
  for (let i = 0; i < 25; i++) {
    const x = random() * W, y = g * random() * 0.5;
    oval(x, y, 30 + random() * 152, 2 + random() * 6, '#ffcec423');
  }
  for (let x = -20; x < W; x += 44) {
    const y = g * (0.39 + random() * 0.32);
    rect(x, y, 57, g, '#a85088', 19);
    rect(x + 8, y + 22, 8, 144, '#ffaf9c55', 4);
  }
  rect(0, g * 0.37, W, g * 0.63, gradient(g * 0.37, g * 0.63, '#ffac9900', '#fa8c95a6'));
  function tower(x, y, w, tint) {
    rect(x - 4, y - 58, 8, 68, '#382867');
    oval(x, y - 59, 7, 7, '#fff68f');
    glow(x, y - 59, 31, '#ff7659db');
    rect(x - w * 0.32, y - 12, w * 0.64, 58, '#452868', 22);
    rect(x - w / 2, y, w, g, gradient(y, g - y, '#68458d', '#303069', '#171b4f'), w * 0.37);
    rect(x - w / 2, y + 43, 11, g - y, '#23195080', 6);
    rect(x + w / 2 - 10, y + 33, 7, g - y, tint, 4);
    rect(x - w * 0.36, y + 16, w * 0.72, 8, tint, 4);
    for (let j = 0; j < 3; j++) {
      const left = x + (j - 1) * w * 0.22;
      for (let top = y + 46; top < g - 65; top += 26) {
        rect(left - w * 0.085, top, w * 0.17, 13, random() < 0.44 ? '#241c54' : random() < 0.35 ? '#ffdd91' : tint, 5);
      }
    }
  }
  tower(341, g * 0.37, 99, '#ff9188');
  tower(959, g * 0.42, 132, '#de85b5');
  tower(210, g * 0.16, 132, '#59edff');
  tower(1113, g * 0.25, 166, '#ff9866');
  // Suspended glass transit tubes, dipping behind the buildings.
  for (const side of [1, -1]) {
    fromEdge(side, g * (side > 0 ? 0.48 : 0.36));
    const tube = 'M-40 0 C232 -85 275 134 477 121';
    trace(tube, '#342862', 37);
    trace(tube, '#489aca', 26);
    trace(tube, '#6dffff', 9);
    c.translate(0, -11);
    trace(tube, '#e4ffff', 3);
    rect(437, 89, 98, g, gradient(89, 185, '#985389', '#562c68'), 43);
    rect(448, 106, 76, 19, '#754077', 10);
    rect(459, 112, 54, 6, '#febaa0', 3);
    for (let j = 0; j < 4; j++) rect(454 + j * 18, 142, 8, g, '#fda59866', 4);
    c.restore();
  }
  tower(32, g * 0.29, 132, '#ff5981');
  tower(1257, g * 0.14, 127, '#61faff');
  for (const [x, t, size] of [[387, 0.17, 0.87], [873, 0.22, -0.7], [980, 0.16, -0.42]]) {
    c.save();
    c.translate(x, g * t);
    c.scale(size, Math.abs(size));
    c.rotate(-0.14);
    rect(-126, 0, 102, 5, '#ffb3678c', 3);
    oval(3, -7, 30, 21, '#302868');
    oval(5, -9, 26, 16, gradient(-25, 32, '#98ffff', '#407cc2'));
    rect(-51, -6, 102, 28, '#34285d', 15);
    rect(-51, -8, 102, 19, '#ffb138', 11);
    rect(27, -4, 20, 8, '#fffbc1', 4);
    oval(-48, 3, 7, 10, '#ff6786');
    c.restore();
  }
  c.save();
  c.translate(0, g);
  shape('M0 -197 Q640 46 1280 -197 L1280 2 L0 2Z', gradient(-190, 190, '#493083', '#1a204c'));
  for (let row = 0; row < 2; row++) {
    for (const side of [1, -1]) {
      fromEdge(side, 0);
      for (let x = 12 + row * 17; x < 430; x += 42) {
        const y = -171 + 0.34 * x - 0.000266 * x * x;
        const shell = ['#ff8b72', '#6a9ef3', '#ffe293', '#96ebf0'][Math.floor(random() * 4)];
        c.save();
        c.translate(x, y + 8 * random());
        c.rotate((random() - 0.5) * 0.32);
        rect(-12, -15, 24, 23, shell, 5);
        rect(-1, -43, 3, 12, '#bfbbf0');
        oval(0, -44, 4, 4, '#ffb957');
        rect(-18, -37, 36, 27, shell, 9);
        rect(-14, -32, 30, 17, '#211e54', 7);
        for (const dx of [-4, 7]) rect(dx, -28, 4, 9, '#74fff1', 2);
        c.restore();
      }
      c.restore();
    }
    const deck = 'M0 -164 Q640 54 1280 -164';
    trace(deck, '#211b51', 21);
    trace(deck, row ? '#ff7987' : '#788ddb', 6);
    c.translate(0, 51);
  }
  c.restore();
  rect(0, g, W, H - g, gradient(g, H - g, '#ae97be', '#8e9dbc', '#495377'));
  for (const t of [0.12, 0.38, 0.88]) {
    rect(0, g + t * (H - g), W, 3, '#2d306526');
    rect(0, g + t * (H - g) + 3, W, 2, '#fff2');
  }
  for (const side of [1, -1]) {
    fromEdge(side, 0);
    stripe(g, 0, -238, 181, '#44285742');
    stripe(g, 314, -77, 21, '#42335e');
    stripe(g, 321, -59, 7, '#65fbff');
    stripe(g, 347, 20, 3, '#ffafac');
    for (let i = 0; i < 3; i++) {
      const y = g + (H - g) * (0.15 + i * 0.11);
      const x = 180 - 43 * i;
      poly('#ffcaab82', x + 51, g, x + 56, g, x + 9, y, 0, y + 39, 0, y + 33, x, y - 5);
    }
    c.restore();
  }
  rect(0, g, W, 12, '#2c2054');
  rect(0, g + 2, W, 5, '#ff91ab');
}

function paintReef() {
  const random = seed(836), g = H * 0.639;
  rect(0, 0, W, H, gradient(0, g, '#67f5e9', '#0bc3cd', '#147cb1', '#15477c'));
  glow(320, -70, 326, '#fffacdbf');
  for (let i = 0; i < 16; i++) {
    const x = random() * W, dx = (x - 360) * 0.37;
    poly(gradient(0, g, '#effffb45', '#a9fdff00'), x, 0, x + random() * 68, 0, x + dx + 136, g, x + dx, g);
  }
  for (let i = 0; i < 118; i++) {
    const y = random() ** 2 * 66;
    oval(random() * W, y, 8 + 74 * random(), 1 + random() * 4, '#dcffff4a');
  }
  // Distant shelves of table coral.
  for (let i = 0; i < 37; i++) {
    const x = random() * W, y = g * (0.72 + random() * 0.21 - 0.44 * Math.abs(x - 640) / 640);
    const tint = i < 16 ? '#13749b' : '#155389';
    poly(tint, x - 71, g, x - 9, y, x + 10, y, x + 85, g);
    oval(x, y, 29 + random() * 61, 12, tint);
    oval(x + 19, y + 27, 51, 9, tint);
  }
  rect(0, g * 0.42, W, g * 0.58, gradient(g * 0.42, g * 0.58, '#338fc000', '#2384ac'));
  function fan(x, y, s, tint) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    const branches = 'M0 0 Q-4 -48 7 -105 Q12 -142 0 -173 M4 -84 Q-43 -104 -40 -149 M-30 -111 Q-69 -104 -75 -132 ' +
      'M8 -119 Q45 -135 40 -164 M3 -47 Q73 -60 71 -126 M59 -81 Q104 -86 110 -111 M-1 -28 Q-75 -29 -78 -84 M-60 -46 Q-112 -44 -110 -81';
    trace(branches, '#952b68', 24);
    trace(branches, tint, 21);
    c.translate(-3, -4);
    trace(branches, '#fff0b24a', 7);
    c.restore();
  }
  for (const side of [1, -1]) {
    fromEdge(side, g);
    for (let i = 0; i < 13; i++) {
      c.save();
      c.translate(random() * 265, 0);
      c.rotate(random() * 0.48 - 0.3);
      c.scale(0.5 + random(), g / 500 * (0.5 + random() * 0.74));
      shape('M0 0 C58 -127 -59 -194 16 -350 C-7 -180 112 -137 31 0Z',
        gradient(-350, 350, i % 2 ? '#79e89b' : '#18bbb2', '#035275'));
      c.restore();
    }
    fan(158, -52, side > 0 ? 1.13 : 1.35, '#ff7270');
    fan(275, -32, 0.56, '#ff905e');
    fan(33, -24, 0.95, '#ffae47');
    for (let x = 0; x < 500; x += 37) {
      const y = -103 + x * 0.19 + 18 * random();
      oval(x, y + 77, 86, 76, gradient(y, 115, '#346797', '#1c3769'));
      for (let j = 0; j < 5; j++) oval(x + 8 * j, y + random() * 11, 12, 15, '#49c8ae');
    }
    for (let i = 0; i < 6; i++) {
      c.save();
      c.translate(9 + i * 29, 0);
      c.rotate((i - 2) * 0.15);
      const y = -51 - random() * 63;
      rect(-17, y, 34, 142, gradient(y, -y, '#ff96cd', '#983ab0'), 10);
      oval(0, y, 18, 10, '#ffb5cd');
      oval(0, y, 12, 6, '#a33987');
      c.restore();
    }
    // Schools turn into the current. Bigger, striped fish are closest to the glass.
    for (let i = 0; i < 24; i++) {
      c.save();
      const row = Math.floor(i / 8), x = 64 + (i % 8) * 51 + 17 * random() + row * 9;
      const y = -g * 0.44 - 77 + (x - 64) * 0.4 + (row - 1) * 46;
      c.translate(x, y + 16 * Math.sin(x / 64 + side) - random() * 12 - (side < 0 ? 24 : 0));
      c.scale(0.48 + 0.011 * i, 0.48 + 0.011 * i);
      c.rotate(-0.24 + 0.45 * random());
      const fin = i % 3 ? '#ff9a26' : '#ff5f86';
      poly(fin, -17, 0, -47, -19, -42, 0, -47, 19);
      oval(-3, -11, 12, 12, fin);
      oval(0, 0, 30, 18, gradient(-18, 36, '#fff69b', fin));
      trace('M-13 -16 Q13 -24 26 -7', '#fff7bd', 3);
      trace('M-9 -14 Q-16 0 -9 14', '#fff6dc', 7);
      oval(16, -4, 7, 8, '#fff');
      oval(18, -4, 4, 5, navy);
      c.restore();
    }
    for (let i = 0; i < 28; i++) {
      const y = -g * random(), x = 113 + 71 * Math.sin(y * 0.022) + random() * 82, r = 2 + random() * 9;
      oval(x, y, r, r, '#adffff24');
      c.lineWidth = 1.5;
      c.strokeStyle = '#adffff88';
      c.stroke();
      oval(x - r * 0.37, y - r * 0.42, r * 0.24, r * 0.2, '#efffff');
    }
    c.restore();
  }
  rect(0, g, W, H - g, gradient(g, H - g, '#e6c285', '#ffdf9f', '#da9769'));
  for (const side of [1, -1]) {
    fromEdge(side, g);
    c.scale(1, (H - g) / 300);
    shape('M0 0 L368 0 Q145 83 40 300 L0 300Z', '#b8674938');
    trace('M357 2 Q135 88 26 301', '#bd7151', 13);
    trace('M374 2 Q152 92 51 301', '#fff0b6', 6);
    for (let i = 0; i < 9; i++) {
      c.save();
      c.translate(-72 - 30 * i, 10 + i * i * 4);
      trace('M0 31 C121 0 162 46 334 4 Q392 -9 468 0', '#ab63442e', 5);
      c.translate(0, -5);
      trace('M0 31 C121 0 162 46 334 4 Q392 -9 468 0', '#fff6c455', 5);
      c.restore();
    }
    c.restore();
  }
  grit(random, g, '#9f54442e');
}

function paintJungle() {
  const random = seed(529), g = H * 0.639;
  rect(0, 0, W, H, gradient(0, g, '#88d88f', '#dafa97', '#55b894'));
  glow(399, 30, 315, '#fff9ac');
  for (let i = 0; i < 45; i++) {
    const x = random() * W, y = g * (0.42 + random() * 0.46);
    oval(x, y + 220, 70 + 92 * random(), 220, i < 20 ? '#62b587' : '#349b78');
  }
  rect(0, g * 0.39, W, g * 0.61, gradient(g * 0.39, g * 0.61, '#c5f19900', '#8ad49e'));
  // A double fall with a pool in the shade.
  c.save();
  c.translate(0, g);
  const lip = -0.69 * g;
  shape(`M0 ${lip} L324 ${lip} Q369 ${lip} 352 -185 L420 -103 L485 0 L0 0Z`, '#216859');
  for (let x = 62; x < 340; x += 28) oval(x, lip, 39, 20 + 31 * random(), '#57aa46');
  for (const [x, w, y] of [[175, 106, lip], [300, 47, lip + 31]]) {
    rect(x, y, w, -y, gradient(y, -y, '#dcfff0', '#43e4dd', '#159cb4'), 15);
    for (let i = 0; i < 18; i++) {
      const t = random();
      rect(x + 5 + random() * (w - 13), y * (1 - t), 1 + random() * 7, 80 + 86 * random(), '#eefffa59', 4);
    }
  }
  oval(329, -31, 360, 48, '#42bdae');
  for (let i = 0; i < 16; i++) {
    const x = 140 + i * 25;
    rect(x, -67 + (i * 31) % 46, 69, 3, '#cffffb85', 2);
  }
  for (let i = 0; i < 41; i++) {
    const x = 98 + random() * 303;
    oval(x, -76 - random() * 48, 26, 25, '#d2fff48c');
  }
  // Sunlit stepped stonework with moss hanging over the lintel.
  for (let i = 0; i < 6; i++) {
    const x = 808 + i * 33, y = -g * 0.068 * (i + 1);
    rect(x, y, 430 - 61 * i, g * 0.073, gradient(y, g * 0.07, '#466858', '#789052'), 6);
    rect(x - 7, y, 444 - 61 * i, 9, '#adc466', 4);
    for (let j = x + 39 + (i % 2) * 16; j < 1190 - i * 26; j += 73) rect(j, y + 10, 4, 20, '#446555');
  }
  rect(955, -g * 0.56, 147, g * 0.16, '#668453', 9);
  for (const x of [950, 1066]) {
    rect(x, -g * 0.56, 36, g * 0.16, '#849451', 4);
    rect(x + 2, -g * 0.56, 9, g * 0.16, '#b1b75b', 3);
  }
  rect(995, -g * 0.53, 58, g * 0.12, '#234c42', 13);
  rect(927, -g * 0.59, 198, 27, '#91a853', 7);
  for (let x = 925; x < 1120; x += 12) {
    oval(x, -g * 0.59, 17, 12 + random() * 24, '#559737');
    oval(x, -g * 0.61, 14, 10 + random() * 17, '#86b930');
  }
  trace(`M938 ${-g * 0.58} Q972 ${-g * 0.31} 1013 ${-g * 0.59}`, '#326a36', 6);
  c.restore();
  for (const x of [272, 355, 439, 881]) {
    poly(gradient(0, g, '#ffffbe7d', '#ffffbe00'), x, 0, x + 47, 0, x - 22, g, x - 264, g);
  }
  function leaf(x, y, angle, size, tint) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(size, size);
    shape('M0 0 Q-71 -70 0 -155 Q24 -118 26 -92 L12 -86 L28 -82 Q37 -30 0 0Z', tint);
    shape('M0 0 Q-71 -70 0 -155 Q-14 -90 0 0Z', '#062f3b45');
    trace('M0 0 Q-13 -89 -3 -132', '#dfff9966', 3);
    c.restore();
  }
  for (const side of [1, -1]) {
    fromEdge(side, g);
    c.save();
    c.scale(1, g / 520);
    shape('M0 0 L0 -520 L438 -520 Q-10 -469 146 -107 L203 0Z', '#503b35');
    trace('M113 -47 Q-64 -467 278 -513', '#855137', 22);
    trace('M8 -225 C155 -260 7 -361 275 -423 Q468 -460 487 -546', '#21522e', 10);
    trace('M83 -514 Q321 -115 393 -533 M215 -520 Q410 -282 579 -562', '#387732', 7);
    c.restore();
    for (let i = 0; i < 17; i++) {
      const x = i * 39;
      oval(x, -g - 0.22 * x + 90, 82, 55 + random() * 46, i % 3 ? '#12553f' : '#207340');
    }
    for (let i = 0; i < 13; i++) leaf(31 * i, -g + 9, 1.9 + random(), 0.65 + random() * 0.52, i % 2 ? '#328b36' : '#64ad37');
    for (let x = 0; x < 660; x += 39) {
      const y = -124 + x * 0.16 + 20 * random();
      oval(x, y + 77, 84, 73, gradient(y, 113, '#448f39', '#125336'));
    }
    trace('M48 -122 Q225 -61 471 -29', '#58462e', 17);
    for (let i = 0; i < 5; i++) {
      c.save();
      const x = 211 + i * 59;
      c.translate(x, -160 + x * 0.27 + random() * 7);
      c.rotate(0.46 * random() - 0.23);
      if (i % 3 === (side > 0 ? 1 : 2)) {
        oval(0, 0, 17, 27, '#143659');
        oval(8, 1, 10, 18, '#fff69d');
        oval(3, -19, 17, 17, '#143659');
        shape('M11 -25 Q46 -33 50 -8 Q37 -16 11 -8Z', '#ffab27');
        oval(4, -21, 6, 6, 'white');
        oval(5, -21, 3, 4, navy);
      } else {
        const fur = i % 2 ? '#8f4634' : '#633334';
        oval(0, 12, 19, 25, fur);
        oval(0, 14, 11, 16, '#d98a54');
        for (const dx of [-21, 21]) {
          oval(dx * 0.66, 17, 6, 12, fur);
          oval(dx, -10, 10, 11, fur);
          oval(dx, -10, 6, 7, '#ffae71');
        }
        oval(0, -12, 23, 22, fur);
        for (const dx of [-7, 7]) {
          oval(dx, -12, 10, 12, '#ffd68a');
          oval(dx + 1, -13, 3, 5, navy);
        }
        oval(1, -3, 15, 9, '#ffd68a');
        trace('M-5 -3 Q1 4 8 -4', '#7d3434', 2);
      }
      c.restore();
    }
    for (let i = 0; i < 33; i++) {
      const x = i * 19;
      leaf(x, 26, random() * 2 - 0.7, (1 - x / 800) * (0.56 + random() * 0.33), i % 2 ? '#6eba38' : '#2e933e');
    }
    for (let i = 0; i < 5; i++) leaf(-26, -60, i * 0.31, 1.45, i % 2 ? '#16805a' : '#0d593d');
    for (let i = 0; i < 8; i++) {
      const x = 14 + 38 * i, y = -46 + 0.12 * x - random() * 25;
      for (let j = 0; j < 5; j++) {
        const a = j * TAU / 5;
        oval(x + 9 * Math.cos(a), y + 8 * Math.sin(a), 7, 7, i % 2 ? '#ff7942' : '#ffbf32');
      }
      oval(x, y, 6, 6, '#fff797');
    }
    c.restore();
  }
  rect(0, g, W, H - g, gradient(g, H - g, '#b97a48', '#dfab64', '#ad633d'));
  grit(random, g, '#743b2738');
  for (const side of [1, -1]) {
    fromEdge(side, g);
    c.scale(1, (H - g) / 300);
    shape('M0 0 L349 0 Q127 111 0 293Z', '#91533370');
    trace('M365 0 Q158 102 0 300', '#ffda886b', 12);
    trace('M-20 73 Q138 84 290 -5 M-17 146 Q61 147 122 58', '#784133', 22);
    trace('M-20 69 Q138 80 290 -9 M-17 142 Q61 143 122 54', '#c08847', 10);
    c.restore();
  }
  rect(0, g, W, 8, '#84b039');
}

function paintMoon() {
  const random = seed(621), g = H * 0.639;
  rect(0, 0, W, H, gradient(0, g, '#080f2c', '#202466', '#5550a1'));
  glow(163, 84, 460, '#6632ac63');
  for (let i = 0; i < 360; i++) {
    const x = random() * W, y = random() * g, r = random() ** 3 * 2 + 0.6;
    if (i % 17 === 0 && Math.abs(x - 640) > 274) star(x, y, 6, '#c8e5ff');
    else oval(x, y, r, r, '#d4eaffae');
  }
  // Split the rings at the equator so the near arc crosses the clouds.
  c.save();
  c.translate(318, g * 0.271);
  c.rotate(-0.32);
  c.scale(g / 490, g / 490);
  glow(0, 0, 207, '#ff90776b');
  function rings(angle) {
    c.save();
    c.scale(1, 0.21);
    for (const [r, width, color] of [[164, 48, '#ff9e78b0'], [184, 8, '#ffda97'], [201, 5, '#ffeabf']]) {
      c.beginPath();
      c.arc(0, 0, r, angle, angle + Math.PI);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    }
    c.restore();
  }
  rings(Math.PI);
  oval(0, 0, 102, 102, gradient(-102, 204, '#fff6b7', '#ffa45e', '#c3407a', '#642575'));
  c.save();
  c.clip();
  trace('M-107 -56 Q0 -34 107 -56 M-117 30 Q0 70 117 30', '#ffe49778', 21);
  trace('M-107 -31 Q0 -7 107 -31 M-94 55 Q0 94 94 55', '#ffd6a8aa', 5);
  shape('M19 -110 C110 -41 58 91 -73 81 L-9 124 L144 125 L152 -119Z', '#48145664');
  c.restore();
  rings(0);
  c.restore();
  glow(934, g * 0.21, 83, '#4e8aff96');
  oval(934, g * 0.21, 37, 37, gradient(g * 0.21 - 37, 74, '#aaffff', '#3093fc', '#1d358e'));
  c.save();
  c.translate(934, g * 0.21);
  trace('M-31 -10 Q-11 -4 7 -18 M2 13 Q15 7 31 10', '#beffffbd', 5);
  c.restore();

  c.save();
  c.scale(1, g / 520);
  poly('#5857a1', 0, 215, 202, 308, 410, 253, 578, 358, 763, 316, 886, 351, 1173, 182, W, 222, W, 520, 0, 520);
  poly('#8884c1', 410, 253, 486, 301, 407, 273, 284, 287);
  poly('#8884c1', 1173, 182, 1110, 267, 1060, 274, 973, 300);
  shape('M0 262 Q211 305 378 363 Q762 429 1280 265 L1280 520 L0 520Z', gradient(291, 229, '#393e79', '#8d90b7'));
  c.restore();
  // An observation dome and the smaller outlying labs.
  for (const [x, r] of [[357, 72], [969, 65], [1194, 90], [116, 147]]) {
    c.save();
    c.translate(x, -0.00016 * (x - 640) ** 2 + g - 91);
    oval(0, 0, r, r * 0.83, gradient(-r * 0.83, r, '#cafcff', '#40addf', '#3b4b99'));
    c.save();
    c.clip();
    for (let dx = -2; dx <= 2; dx++) {
      c.beginPath();
      c.moveTo(0, -r * 0.88);
      c.quadraticCurveTo(dx * r * 0.46, -r * 0.67, dx * r * 0.42, 0);
      c.strokeStyle = '#e1ffff99';
      c.lineWidth = 5;
      c.stroke();
    }
    oval(-r * 0.36, -r * 0.55, r * 0.22, r * 0.09, '#fff9');
    c.restore();
    rect(-r - 5, -5, r * 2 + 10, 80, '#293567', 9);
    rect(-r - 5, -9, r * 2 + 10, 16, '#dee6fa', 7);
    for (let dx = -r + 7; dx < r - 18; dx += 27) rect(dx, 19, 15, 9, '#ffd875', 3);
    c.restore();
  }
  c.save();
  c.translate(1107, g * 0.748);
  c.scale(g / 530, g / 530);
  rect(-86, -4, 172, 94, '#31345e', 7);
  rect(-95, -7, 190, 14, '#808ab5', 5);
  rect(-93, -6, 186, 4, '#e2edff', 2);
  for (let x = -74; x < 80; x += 28) rect(x, 13, 10, 5, '#ffbb4b', 2);
  glow(0, -170, 154, '#646aff66');
  for (const side of [1, -1]) {
    c.save();
    c.scale(side, 1);
    shape('M24 -109 Q92 -85 79 -2 L43 -35 L28 -34Z', gradient(-105, 100, '#ff9b40', '#ff5347', '#a63263'));
    c.restore();
  }
  rect(-30, -43, 60, 46, '#30365f', 10);
  shape('M-37 -22 Q-67 -209 0 -277 Q67 -209 37 -22Z', gradient(-277, 255, '#fffbde', '#e8f7ff', '#899dd6'));
  shape('M0 -277 Q29 -248 40 -182 Q4 -142 0 -22 L37 -22 Q67 -209 0 -277Z', '#5763a559');
  shape('M-34 -214 Q-24 -252 0 -277 Q24 -252 34 -214Z', '#ff6654');
  rect(-40, -63, 80, 23, '#fa6a4c', 4);
  oval(-5, -150, 32, 32, '#56629c');
  oval(-5, -150, 24, 24, gradient(-174, 48, '#75faff', '#2362ab'));
  oval(-13, -159, 10, 6, 'white');
  c.restore();
  c.save();
  c.translate(0, g);
  shape('M0 -106 Q651 16 1280 -116 L1280 1 L0 1Z', gradient(-106, 106, '#bbc3e1', '#737ba4'));
  for (const side of [1, -1]) {
    fromEdge(side, 0);
    for (let i = 0; i < 10; i++) {
      c.save();
      const x = 11 + 42 * i;
      c.translate(x, -80 + x * 0.15 + random() * 26);
      c.scale(1 - i * 0.036, 1 - i * 0.036);
      shadow(0, 1, 34, 7);
      trace('M-17 -15 Q-15 -40 0 -31 Q15 -40 17 -15', '#b1c0df', 9);
      rect(-13, -35, 26, 33, '#dae5ff', 8);
      rect(-16, -22, 32, 6, i % 2 ? '#ff8256' : '#429cca', 3);
      for (const dx of [-9, 9]) rect(dx - 7, -12, 14, 13, '#44528d', 5);
      if (i % 3 === 1) trace('M-9 -29 Q-27 -28 -25 -52', '#fff', 9);
      oval(0, -44, 21, 20, '#fff');
      oval(2, -44, 17, 14, gradient(-58, 28, '#ffe685', '#d27431', '#60314d'));
      oval(-4, -50, 6, 3, '#fff');
      c.restore();
    }
    c.restore();
  }
  c.restore();
  rect(0, g, W, H - g, gradient(g, H - g, '#d2d3dd', '#a3acbd', '#737892'));
  grit(random, g, '#3f486535');
  for (const side of [1, -1]) {
    fromEdge(side, 0);
    for (const [x, t, r] of [[108, 0.18, 63], [4, 0.41, 70], [157, 0.08, 28]]) {
      const y = g + t * (H - g);
      oval(x, y + 5, r + 9, r * 0.29, '#ffffff5c');
      oval(x, y, r, r * 0.27, gradient(y - r * 0.27, r * 0.54, '#64667f', '#afb3c1'));
    }
    stripe(g, 278, -83, 29, '#484f72');
    stripe(g, 287, -59, 10, '#ffb437');
    stripe(g, 327, 37, 5, '#f5fbff');
    c.restore();
  }
  rect(0, g, W, 7, '#f9fbff');
}

function paintCanyon() {
  const random = seed(902), g = H * 0.639;
  rect(0, 0, W, H, gradient(0, g, '#c44064', '#ff8852', '#ffd17a', '#ee7455'));
  glow(234, g * 0.43, 307, '#ffed82');
  oval(234, g * 0.43, g * 0.11, g * 0.11, '#fff2ac');
  for (let i = 0; i < 28; i++) {
    oval(random() * W, random() * g * 0.49, 16 + random() * 129, 2 + random() * 6, '#ffd8913b');
  }
  c.save();
  c.scale(1, g / 520);
  shape('M0 344 L180 257 L298 293 L393 238 L426 141 L506 136 L539 256 L648 316 L738 281 ' +
    'L788 207 L836 212 L858 285 L1167 184 L1280 310 L1280 520 L0 520Z', '#db6953');
  shape('M0 291 Q181 240 334 322 Q458 371 622 339 Q979 261 1280 365 L1280 520 L0 520Z', '#bc4e43');
  shape('M0 321 Q317 390 543 373 Q878 334 1280 366 L1280 520 L0 520Z', '#983c43');
  // Lava follows the valley down to a break between the nearer cliffs.
  shape('M376 352 Q918 336 699 373 Q521 399 970 419 L928 463 Q379 397 637 369 Q825 344 376 352Z',
    gradient(344, 123, '#ffa132', '#ffd566', '#f7621c'));
  trace('M545 350 Q815 343 680 369 Q489 403 899 426', '#fff59483', 4);
  const arch = 'M-20 415 L-20 62 L50 49 L118 76 L172 57 L291 69 L330 109 L397 121 L416 212 L473 322 L506 412 ' +
    'L322 412 L342 279 Q359 153 251 137 Q116 118 136 298 L152 415Z';
  shape(arch, gradient(40, 380, '#e47035', '#aa3c26', '#682538'));
  c.save();
  c.clip(new Path2D(arch));
  for (let i = 0; i < 13; i++) {
    const y = 67 + i * 25;
    poly(i % 3 ? '#69273b47' : '#ffad544f', 0, y, 500, y + 41, 500, y + 48 + 14 * random(), 0, y + 10);
  }
  poly('#7c2835aa', 0, 14, 118, 76, 82, 137, 56, 360, 0, 453);
  poly('#ff9d42aa', 326, 103, 358, 168, 421, 193, 492, 356, 401, 303);
  c.restore();
  trace('M342 279 Q359 153 251 137 Q116 118 136 298', '#ffb645', 9);
  trace('M54 50 L118 76 L172 57 L291 69 L330 109 L392 120', '#ffad54', 6);
  poly('#862c30', 0, 262, 61, 235, 141, 324, 213, 361, 346, 365, 401, 392, 461, 408, 492, 485, 0, 520);
  poly('#c05231', 0, 262, 61, 235, 141, 324, 213, 361, 346, 365, 401, 392, 197, 374, 102, 331);
  // A high shelf for the dragon's nap.
  shape('M748 470 L847 316 L875 236 L983 226 L1094 236 L1280 191 L1280 520Z',
    gradient(197, 300, '#ed7437', '#96302e', '#542037'));
  poly('#7730397d', 916, 255, 1011, 253, 966, 312, 898, 400, 847, 398);
  poly('#ff924845', 1056, 251, 1280, 209, 1280, 242, 1073, 280, 972, 351);
  trace('M877 236 L983 226 L1094 236 L1280 191', '#ffb542', 11);
  c.restore();
  c.save();
  c.translate(1081, g * 0.438);
  const size = Math.min(1.1, g / 485);
  c.scale(size, size);
  // The curled tail hangs over the edge. The cap of the folded wing catches the sunset.
  trace('M40 -51 C207 -134 163 61 99 39 Q72 28 99 8', '#195051', 35);
  trace('M66 -65 C194 -129 165 40 108 41', '#48b596', 14);
  for (let i = 0; i < 6; i++) {
    const x = -99 + i * 32, y = -112 + 0.004 * x * x;
    poly('#ffca53', x - 21, y + 15, x + 7, y - 27, x + 22, y + 19);
  }
  oval(0, -53, 113, 65, gradient(-118, 130, '#82db98', '#248778', '#164456'));
  shape('M-66 -56 Q-21 -161 57 -154 Q36 -125 83 -69 Q50 -86 31 -61 Q7 -82 -14 -56 Q-27 -71 -66 -56Z',
    gradient(-154, 100, '#326c67', '#184053'));
  trace('M-62 -60 Q-21 -161 57 -154 Q38 -128 80 -71', '#98d97d', 6);
  trace('M-52 -63 Q-22 -114 22 -132 Q0 -105 32 -66', '#40917c', 6);
  for (const dx of [-151, -90]) {
    c.save();
    c.translate(dx, -75);
    shape('M-11 0 Q10 -13 12 -49 Q36 -20 17 11Z', '#ffe594');
    c.restore();
  }
  oval(-82, -12, 45, 22, '#539d76');
  oval(-125, -45, 59, 50, gradient(-95, 108, '#9ae18e', '#3ea783', '#217167'));
  shape('M-93 -62 Q-64 -103 -37 -90 Q-47 -53 -93 -48Z', '#318875');
  trace('M-89 -60 Q-67 -90 -40 -90', '#90cf78', 5);
  oval(-167, -22, 45, 24, '#a0d87b');
  oval(-195, -30, 5, 4, '#426455');
  trace('M-156 -52 Q-143 -37 -129 -52 M-190 -12 Q-157 -2 -137 -18', '#233e49', 5);
  oval(-114, -32, 13, 6, '#ffa57f');
  oval(-26, -12, 36, 20, '#459d75');
  for (const dx of [-48, -32, -16]) oval(dx, 0, 6, 5, '#ffda89');
  c.restore();
  for (const side of [1, -1]) {
    fromEdge(side, g);
    shape('M0 -204 L121 -163 L179 -96 L343 -87 L427 -47 L680 -21 L680 0 L0 0Z', '#69253a');
    const y = -g * (side > 0 ? 0.56 : 0.48);
    rect(405, -184, 10, 160, '#662438', 4);
    rect(404, -184, 3, 149, '#e07e43', 2);
    trace(`M0 ${y} Q173 -105 410 -175`, '#662438', 4);
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.4) / 6, x = 346 * t + 64 * t * t;
      const top = y * (1 - t) ** 2 - 210 * t * (1 - t) - 175 * t * t;
      glow(x, top + 22, 47, '#ff9336be');
      rect(x - 8, top, 16, 45, '#77273b', 4);
      rect(x - 14, top + 6, 28, 33, gradient(top + 5, 34, '#ff692d', '#ffef83', '#ff7526'), 10);
      rect(x - 4, top + 10, 8, 23, '#fff39b', 4);
    }
    for (let i = 0; i < 9; i++) {
      c.save();
      const x = 18 + 46 * i;
      c.translate(x, -98 + x * 0.18 + random() * 9);
      c.scale(1 - i * 0.035, 1 - i * 0.035);
      const tint = ['#66c988', '#ff8062', '#78b8cf'][(i + side + 1) % 3];
      for (const d of [1, -1]) {
        poly('#ffa946', d * 12, -37, d * 32, -50, d * 24, -17);
        poly('#ffe09a', d * 8, -46, d * 22, -70, d * 20, -40);
      }
      oval(0, -9, 19, 24, tint);
      oval(0, -7, 12, 15, '#ffc471');
      oval(0, -36, 24, 21, tint);
      for (const dx of [-9, 10]) {
        oval(dx, -38, 7, 9, '#ffffdf');
        oval(dx + 1, -37, 4, 6, navy);
      }
      oval(2, -24, 18, 10, '#ffe4a3');
      for (const dx of [-3, 8]) oval(dx, -26, 2, 3, '#632831');
      c.restore();
    }
    c.restore();
  }
  c.save();
  c.translate(0, g);
  shape('M0 -78 Q640 46 1280 -78 L1280 1 L0 1Z', '#a8452a');
  trace('M0 -78 Q640 46 1280 -78', '#ec7743', 8);
  c.restore();
  rect(0, g, W, H - g, gradient(g, H - g, '#ec9960', '#e89a75', '#ad503b'));
  for (const side of [1, -1]) {
    fromEdge(side, 0);
    stripe(g, 0, -205, 169, '#8731354f');
    stripe(g, 282, -115, 33, '#903336');
    stripe(g, 293, -88, 12, '#ffb445');
    stripe(g, 327, 15, 4, '#ffe59d');
    c.restore();
  }
  grit(random, g, '#ffd77f45');
  rect(0, g, W, 7, '#ffc067');
}

// Each place paints one whole W by H scene on the current canvas, with the ground from
// H * 0.639 down. The launch draws its moving rail, lane marks and ramp in the same colors.
const scenery = {
  stadium: { paint: paintStadium, rail: ['#ff7636', '#e9faff'], lane: '#ffe269', ramp: ['#ea4c12', '#ffad1b', '#eb450a'] },
  ice: { paint: paintIce, rail: ['#f94543', '#ffbe32'], lane: '#244887', ramp: ['#ff5846', '#ff9620', '#bf2c3a'] },
  city: { paint: paintCity, rail: ['#52fff2', '#ff5188'], lane: '#fff49c', ramp: ['#ef3166', '#ff7653', '#b91b55'] },
  reef: { paint: paintReef, rail: ['#ff7340', '#32f1d9'], lane: '#07537a', ramp: ['#168dae', '#14bba3', '#00567d'] },
  jungle: { paint: paintJungle, rail: ['#c1fa38', '#fffbe2'], lane: '#364c27', ramp: ['#19974f', '#7bbd1c', '#116341'] },
  moon: { paint: paintMoon, rail: ['#ff9533', '#d7ffff'], lane: '#323c65', ramp: ['#fb6421', '#ff9031', '#be2f17'] },
  canyon: { paint: paintCanyon, rail: ['#59ffe4', '#fff1aa'], lane: '#224456', ramp: ['#037f80', '#15b29b', '#174165'] },
};

function hereNow() {
  return scenery[chosen?.place] ?? scenery.stadium;
}
function paintPlace(place, target, size) {
  const live = c;
  target.width = Math.round(W * size);
  target.height = Math.round(H * size);
  c = target.getContext('2d');
  c.scale(size, size);
  place.paint();
  c = live;
}
function paintArena() {
  paintPlace(hereNow(), arena, scale);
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
  drGoo(1040, H * 0.175 + 7 * Math.sin(t * 2), 210, t);
  const width = Math.min(804, H * 0.999),
    x = 861,
    y = H * 0.845 - width * 0.326;
  shadow(x, H * 0.786, width * 0.53, 78, 0.92);
  shadow(x + width * 0.052, y + width * 0.346, width * 0.2, 23, 0.88);
  shadow(x - width * 0.317, y + width * 0.244, width * 0.165, 21, 0.78);
  sprite(selected(chosen.ride).picture, x, y + Math.sin(t * 3) * 2, width, -0.045);
  shadow(303, H * 0.86, 184, 34);
  sprite(selected(chosen.racer).picture, 279, H * 0.86 - Math.min(198, H * 0.254), Math.min(401, H * 0.493));
  sprite('bot', 91, H * 0.49 + 7 * Math.sin(t * 2.7), 154, -0.16);
  logo(353, H * 0.202, Math.min(0.96, H / 910));
  if (state === 'warming') {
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
  {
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
