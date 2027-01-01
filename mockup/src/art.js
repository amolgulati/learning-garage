// All drawing uses a 1280-unit stage. Paths also work in the cached background.
const canvas = document.querySelector('canvas');
let c = canvas.getContext('2d'),
  H,
  scale;
const W = 1280,
  TAU = 2 * Math.PI,
  navy = '#101d50';
const art = {};
const clamp = (t) => Math.max(0, Math.min(1, t));
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
function gradient(y, h, ...colors) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}
function rect(x, y, w, h, color, r = 0, stroke = '', width = 1) {
  c.beginPath();
  r ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h);
  c.fillStyle = color;
  c.fill();
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function oval(x, y, w, h, color) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, TAU);
  c.fillStyle = color;
  c.fill();
}
function poly(color, ...points) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function sprite(name, x, y, w, angle = 0, item) {
  const img = pictureFor(name, item),
    h = (w * img.height) / img.width;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.drawImage(img, -w / 2, -h / 2, w, h);
  c.restore();
}
function shadow(x, y, w, h, opacity = 0.64) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const g = c.createRadialGradient(0, 0, 0.12, 0, 0, 1);
  g.addColorStop(0, 'rgba(7,11,42,' + opacity + ')');
  g.addColorStop(1, 'rgba(7,11,42,0)');
  oval(0, 0, 1, 1, g);
  c.restore();
}
function star(x, y, r, color = '#fff') {
  poly(
    color,
    x,
    y - r,
    x + r * 0.23,
    y - r * 0.23,
    x + r * 0.82,
    y,
    x + r * 0.23,
    y + r * 0.23,
    x,
    y + r,
    x - r * 0.23,
    y + r * 0.23,
    x - r * 0.82,
    y,
    x - r * 0.23,
    y - r * 0.23,
  );
}
function checks(x, y, n, m, s, color = navy) {
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) if ((i + j) % 2 === 0) rect(x + i * s, y + j * s, s + 0.3, s + 0.3, color);
}

// Hand-lettered racing type. Coordinates run from the cap line to a 100 unit baseline.
const letters = {
  A: [90, 'M0 100L27 0H64L91 100H61L57 82H32L28 100Z M37 60H52L45 25Z'],
  D: [79, 'M0 0H34Q78 0 78 48Q78 100 35 100H0Z M29 25V75H34Q49 75 49 50Q49 25 34 25Z'],
  E: [67, 'M0 0H67V24H29V38H61V60H29V76H67V100H0Z'],
  G: [
    79,
    'M77 8L68 33Q56 25 45 25Q29 25 29 50Q29 76 44 76H51V63H40V43H78V93Q64 101 41 101Q0 101 0 50Q0 -2 44 -2Q66 -2 77 8Z',
  ],
  H: [80, 'M0 0H30V36H50V0H80V100H50V62H30V100H0Z'],
  I: [31, 'M0 0H31V100H0Z'],
  L: [64, 'M0 0H30V74H64V100H0Z'],
  M: [106, 'M0 100L4 0H37L53 47L69 0H102L106 100H78L76 45L61 87H45L30 45L28 100Z'],
  N: [84, 'M0 100V0H29L57 50L56 0H84V100H55L27 50L28 100Z'],
  O: [
    86,
    'M43 -2Q86 -2 86 50Q86 102 43 102Q0 102 0 50Q0 -2 43 -2Z M43 24Q30 24 30 50Q30 76 43 76Q56 76 56 50Q56 24 43 24Z',
  ],
  P: [77, 'M0 0H39Q77 0 77 35Q77 70 39 70H30V100H0Z M30 23V47H36Q48 47 48 35Q48 23 36 23Z'],
  R: [82, 'M0 0H40Q77 0 77 32Q77 53 61 61L83 100H49L33 67H30V100H0Z M30 23V45H36Q48 45 48 34Q48 23 36 23Z'],
  S: [
    74,
    'M72 8L63 31Q50 22 36 22Q28 22 28 28Q28 33 46 38Q74 45 74 68Q74 102 35 102Q16 102 -1 92L8 67Q23 78 37 78Q46 78 46 72Q46 67 28 62Q0 54 0 31Q0 -2 37 -2Q58 -2 72 8Z',
  ],
  T: [77, 'M0 0H77V26H54V100H23V26H0Z'],
  U: [82, 'M0 0H30V63Q30 76 41 76Q52 76 52 63V0H82V62Q82 102 41 102Q0 102 0 62Z'],
  W: [120, 'M0 0H30L39 58L48 7H72L81 58L90 0H120L99 100H69L60 54L51 100H21Z'],
  X: [84, 'M0 0H31L42 24L54 0H84L59 49L85 100H54L42 74L30 100H0L26 49Z'],
  Y: [85, 'M0 0H32L43 34L55 0H86L58 61V100H28V61Z'],
  C: [
    71,
    'M71 6L62 32Q55 26 45 26Q30 26 30 50Q30 74 45 74Q55 74 62 68L71 94Q61 102 40 102Q0 102 0 50Q0 -2 40 -2Q61 -2 71 6Z',
  ],
  ' ': [26, ''],
};
const words = {};
function word(text, x, y, w, h, colors, outline = 0) {
  if (!words[text]) {
    let width = 0,
      path = new Path2D();
    for (const ch of text) {
      const [size, d] = letters[ch];
      if (d) path.addPath(new Path2D(d), new DOMMatrix().translate(width, 0));
      width += size + 10;
    }
    words[text] = { path, width: width - 10 };
  }
  const { path, width } = words[text];
  c.save();
  c.translate(x, y);
  c.scale(w / width, h / 100);
  c.transform(1, 0, -0.116, 1, 0, 0);
  c.translate(-width / 2, -50);
  c.lineJoin = 'round';
  if (outline) {
    function layer(d, col, size) {
      c.save();
      c.translate(0, d);
      c.strokeStyle = col;
      c.lineWidth = size * outline;
      c.stroke(path);
      c.restore();
    }
    layer(10, navy, 33);
    layer(0, navy, 31);
    layer(7, '#304bad', 19);
    layer(0, navy, 17);
    layer(1, '#fff', 3);
  }
  c.fillStyle = typeof colors === 'string' ? colors : gradient(0, 100, ...colors);
  c.fill(path, 'evenodd');
  c.restore();
}
function logo(x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.rotate(-0.062);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.translate(128, -134);
    c.rotate(0.21);
    rect(0, 0, 108, 54, '#fff', 5, navy, 7);
    checks(0, 0, 6, 3, 18);
    c.restore();
  }
  word('THE GREAT', 5, -114, 201, 31, '#fff', 1.17);
  word('SLIME', 2, -26, 456, 115, ['#fff8a6', '#ffe42d', '#ff9a06'], 0.93);
  word('SHOWDOWN', 0, 89, 615, 86, ['#fff', '#f7ffff', '#69dcff'], 1);
  star(-247, -54, 17);
  star(263, -18, 12);
  star(244, 49, 11);
  star(-192, 123, 10);
  c.restore();
}
