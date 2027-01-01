const launchTime = Math.sqrt((940 - 250) / 200),
  speed = 400 * launchTime;
const flight = 1.58,
  landing = launchTime + flight;
const crash = launchTime + (1980 - 166 - 940) / speed,
  brake = 1.42;
const rampHeight = 144,
  slope = (2 * rampHeight) / 450,
  vy = speed * slope;
const gravity = (2 * (rampHeight + vy * flight)) / (flight * flight);

const shortRate = 2.4;
let ordinary, raceEnd, startX = 260;

function startRace(short, from = startX) {
  ordinary = short;
  startX = short ? 260 : from;
  crashed = landed = talking = false;
  enter('race');
  rev(short ? shortRate : 1);
}
function advanceRace(t) {
  const elapsed = ordinary ? t * shortRate : t;
  if (!ordinary && t >= crash && !crashed) {
    crashed = true;
    smash();
  }
  if (elapsed >= landing && !landed) {
    landed = true;
    effect('sine', 145, 29, 0.63, 0.38);
  }
  if (ordinary) {
    if (elapsed >= landing + brake) finish();
    return;
  }
  if (t >= landing + 0.32 && !talking) {
    talking = true;
    raceEnd = Math.max(6.57, t + speak('goo') + 0.1);
  }
  if (talking && t >= raceEnd) {
    raceEnd = Infinity;
    missionDone();
  }
}

function pose(t, ride, short) {
  if (t < launchTime) {
    const x = 250 + 200 * t * t,
      p = clamp((x - 490) / 450);
    // The tread rests on the tangent. Lift the chassis for the finite axle spacing.
    const axle = wheel => wheel ? clamp((x + wheel[1] - 490) / 450) : p;
    const front = axle(ride.wheels[1]), rear = axle(ride.wheels[0]);
    const lift = rampHeight * ((front ** 2 + rear ** 2) / 2 - p * p);
    return { x, z: rampHeight * p * p + Math.max(0, lift), angle: -Math.atan(slope * p) };
  }
  const u = t - launchTime,
    jump = clamp(u / flight);
  const b = Math.min(brake, Math.max(0, t - landing));
  const x = 940 + speed * (Math.min(u, flight) + b - (b * b) / (2 * brake));
  const z = Math.max(0, rampHeight + vy * u - gravity * u * u * 0.5);
  let angle = -Math.atan(slope) * (1 - jump) + 0.19 * Math.sin(Math.PI * jump);
  if (!short) angle -= TAU * smooth(jump);
  return { x, z, angle };
}
function rig(ride, x, y, angle, distance, travel, scale) {
  c.save();
  c.translate(x, y - 110 * scale);
  c.scale(scale, scale);
  c.rotate(angle);
  c.save();
  c.translate(0, travel);
  sprite(...ride.side);
  c.restore();
  for (const [name, wx, wy, size] of ride.wheels) sprite(name, wx, wy, size, distance * 2 / size, ride);
  c.restore();
}
function ramp() {
  c.beginPath();
  c.moveTo(490, 0);
  c.quadraticCurveTo(715, 0, 940, -144);
  c.lineTo(940, 0);
  c.closePath();
  c.fillStyle = gradient(-145, 145, ...hereNow().ramp);
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < 4; i++) {
    const x = 690 + i * 67;
    poly('#fff57c', x, -126, x + 27, -126, x + 60, 4, x + 32, 4);
  }
  c.restore();
  for (const [offset, width, color] of [
    [0, 16, navy],
    [-6, 10, '#1ecbee'],
    [-9, 4, '#c9ffff'],
  ]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(490, offset);
    c.quadraticCurveTo(715, offset, 940, offset - 144);
    c.stroke();
  }
  rect(923, -141, 21, 143, navy, 5);
  rect(927, -136, 12, 121, '#95bff6', 5);
}
function wall(t) {
  const rng = seed(512),
    u = Math.max(0, t - crash);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++) {
      let vx = 60 + rng() * 650,
        vz = 60 + rng() * 370,
        spin = rng() * 12 - 6;
      // Draw every random value before skipping a block, or the others change course.
      const dripping = i === 5 || rng() < 0.38;
      const h = 62;
      const x = 1980 + j * 77 + vx * u,
        y = -h * (i + 0.5) - vz * u + 523 * u * u;
      if (y > 70 || u > 1.38) continue;
      c.save();
      c.translate(x, y);
      c.rotate(spin * u);
      if (u > 1) c.globalAlpha = clamp((1.38 - u) / 0.38);
      rect(-37, -30, 74, 60, gradient(-30, 60, '#dccaff', '#9650f7', '#5927c9'), 10, '#4b169f', 3);
      rect(-31, -23, 61, 38, '#9e31e6', 8);
      rect(-27, -16, 46, 5, '#f7bfff', 3);
      if (dripping) {
        rect(-39, -35, 81, 18, '#ca51ff', 7);
        rect(-35, -33, 24, 45, '#ca51ff', 12);
        rect(9, -34, 15, 31, '#ca51ff', 8);
        oval(-27, -18, 3, 10, '#f4bcff');
      }
      c.restore();
    }
}
function burst(time, x, y, count, kind) {
  if (time < 0 || time > 2) return;
  const rng = seed(46),
    slime = kind === 'slime';
  for (let i = 0; i < count; i++) {
    let t = time - rng() * 0.18,
      a = rng() * TAU,
      v = 176 + rng() * 478;
    const dx = x + (Math.cos(a) * v + (slime ? 239 : -180)) * t;
    let dy = y + (Math.sin(a) * v - 145) * t + 436 * t * t;
    const r = (6 + rng() * 25) * clamp(1.46 - t);
    if (t < 0 || !r) continue;
    if (!slime) dy = Math.min(y, dy);
    if (i % 5 === 1) star(dx, dy, r * 1.4, '#fff661');
    else if (slime) {
      oval(dx, dy, r, r, gradient(dy - r, 2 * r, '#ed8aff', '#b535ff', '#6b18d3'));
      oval(dx - 0.3 * r, dy - 0.4 * r, 0.32 * r, 0.18 * r, '#fff8ffb5');
    } else oval(dx, dy, r, r, '#def8ff88');
  }
}
function confetti(t) {
  const rng = seed(12);
  for (let i = 0; i < 124; i++) {
    let x = rng() * W,
      y = t * (184 + rng() * 231) + rng() * H - H * 1.1;
    if (y > H || y < 0) continue;
    c.save();
    c.translate(x + 32 * Math.sin(t * 3 + i), y);
    c.rotate(t * 5 + i);
    rect(-6, -11, Math.cos(t * 9 + i) * 5 + 6, 22, ['#ff5077', '#ffdc2f', '#15edd8', '#ffffff'][i % 4], 3);
    c.restore();
  }
}
function track(camera) {
  const { rail, lane } = hereNow();
  // Guardrail, lane markers and track slime move at different depths.
  for (let i = -2; i < 15; i++) {
    const dx = i * 240 + camera * 0.49;
    rect(dx, -72, 240, 25, navy);
    rect(dx, -72, 232, 16, rail[i & 1 ? 0 : 1], 4);
    rect(240 * i, 45, 159, 14, lane, 5);
    if (i % 3 === 1) puddle(i * 240, 7, 224, 48);
  }
}
function racerPortrait(racer, x, y) {
  oval(x, y + 3, 81, 81, navy);
  oval(x, y, 75, 75, gradient(y - 75, 150, '#fff', '#69deff'));
  sprite(racer.picture, x, y, 133);
}
function race(t, { ordinary = true } = {}) {
  const ride = selected(chosen.ride);
  if (state === 'end' || (quiet && state === 'race')) t = 7;
  else if (ordinary) t *= shortRate;
  const { x, z, angle } = pose(t, ride, ordinary),
    after = t - landing;
  const origin = ordinary ? 260 : startX;
  const camera = x - (origin + (464 - origin) * smooth(t / 2) + 215 * smooth(after / brake));
  const tracking = quiet ? 0 : Math.min(104, Math.max(0, 870 - H) * 0.63) * smooth(z / 241);
  const floor = H * 0.807 + tracking - Math.max(0, 170 - H * 0.193) * smooth(after / brake),
    air = t >= launchTime && after < 0;
  const hit = ordinary ? 0 : Math.max(0, t - crash);
  const shake = quiet ? 0 : Math.sin(hit * 65) * 12 * Math.exp(-7 * hit);
  // Follow tall jumps without cropping the tires on a wide display.
  c.drawImage(arena, 0, 0, W, H + tracking * 0.72);
  if (air && !quiet) {
    const rng = seed(44);
    for (let i = 0; i < 26; i++) {
      const y = rng() * H,
        left = 1500 - ((rng() * 2000 + t * 1580) % 2000);
      poly('#ffffff70', left, y, left + 125, y - 1, left + 212, y, left + 135, y + 3);
    }
  }
  c.save();
  c.translate(-camera, floor + shake);
  track(camera);
  ramp();
  shadow(x, air ? 0 : -z, 225, 26, air ? 0.24 : 0.83);
  if (!ordinary) {
    puddle(2061, 4, 410, 81);
    if (!quiet) wall(t);
    const bob = quiet ? 0 : Math.sin(hit * 17) * 54 * Math.exp(-1.7 * hit);
    drGoo(2350, H * 0.22 - floor - bob, 210, quiet ? 0 : t, hit > 0.25);
  }
  if (!quiet) {
    if (t < launchTime) burst(t, 163, 0, 35, 'dust');
    if (air) {
      for (let j = 0; j < 12; j++) {
        let q = pose(t - 0.041 * j, ride, ordinary);
        star(q.x - 142, -q.z - 108 + 28 * Math.sin(j * 7.8), 19 - j * 1.5, j % 2 ? '#76ffff' : '#ffce35');
      }
    }
    if (after >= 0) burst(after, x - 105, 0, 42, 'dust');
  }
  const recoil = !quiet && after > 0 ? Math.sin(after * 19) * 32 * Math.exp(-5 * after) : 0;
  const travel = quiet ? 0 : ride.hover ? 8 * Math.sin(clock() * 4) : recoil + Math.sin(t * 21) * 2;
  if (hit > 0 && hit < 0.42 && !quiet) {
    const r = 310 * Math.sin(Math.PI * (hit / 0.42) ** 0.6);
    c.save();
    c.translate(1980, -218);
    for (let i = 0; i < 16; i++) {
      c.rotate(TAU / 16);
      poly(i % 2 ? '#fff185' : 'white', -42, 55, 0, r * (i % 2 ? 1 : 0.78), 42, 55);
    }
    c.restore();
  }
  rig(ride, x, -z, angle + recoil * 0.004, x - 250, travel, 1);
  if (!ordinary && !quiet) burst(t - crash, 1990, -229, 95, 'slime');
  c.restore();
  if (after > 0 && !quiet) confetti(after);
  racerPortrait(selected(chosen.racer), 96, 96);
  if (state === 'ready') {
    sprite('bot', 1150, H * 0.214, 180, -0.15);
    action('LAUNCH', clock());
  }
  if (state === 'end') {
    sprite('bot', 1070, H * 0.24, 194, -0.14);
    homeButton();
    action('NEXT', clock());
  }
}
