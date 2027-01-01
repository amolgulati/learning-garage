// The first pair is always available. Each following entry is one mission prize.
// Side views use the rig's local coordinates, with the track at y = 110.
// Each wheel has its own center and diameter. Height covers the visible ride for taps.
const truckWheels = [['wheel', -109, 42, 139], ['wheel', 109, 42, 139]];
const collection = [
  { id: 'hero', name: 'Captain', picture: 'hero' },
  { id: 'truck', name: 'Big Blue', picture: 'truck',
    side: ['body', 0, -24, 420], wheels: truckWheels, height: 270 },
  { id: 'rex', name: 'Rex Rocket', picture: 'racerRex' },
  { id: 'dino', name: 'Chomper', picture: 'rideDino',
    side: ['rideDinoSide', 0, -46, 504], wheels: truckWheels, height: 315 },
  { id: 'nova', name: 'Nova Star', picture: 'racerNova' },
  { id: 'star', name: 'Star Jet', picture: 'rideStar',
    side: ['rideStarSide', 0, -46, 504], wheels: [], hover: true, height: 235 },
  { id: 'cinder', name: 'Cinder', picture: 'racerCinder' },
  { id: 'lavat', name: 'Lava Crusher', picture: 'rideLavat',
    side: ['rideLavatSide', 0, -46, 504], wheels: truckWheels, height: 310 },
  { id: 'volt', name: 'Night Volt', picture: 'racerVolt' },
  { id: 'thunder', name: 'Thunder', picture: 'rideThunder',
    side: ['rideThunderSide', 0, -46, 504], height: 190,
    wheels: [['rideThunderWheel', -120, 60, 103], ['rideThunderWheel', 123, 66, 91]] },
];
function selected(id) {
  return collection.find(item => item.id === id);
}
function itemKind(item) {
  return item.side ? 'ride' : 'racer';
}
function isOpen(item, won = chosen.won) {
  const index = collection.indexOf(item);
  return index >= 0 && index < 2 + won;
}

const ridesKey = 'garage.rides.1';
let canSaveRides = true;
const chosen = loadRides();

function loadRides() {
  const result = { won: 0, racer: 'hero', ride: 'truck' };
  let raw, saved;
  try {
    raw = localStorage.getItem(ridesKey);
  } catch {
    // If we cannot read an existing collection, don't overwrite it.
    canSaveRides = false;
    return result;
  }
  try {
    saved = JSON.parse(raw);
  } catch {
    return result;
  }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return result;
  if (typeof saved.won === 'number') {
    result.won = Math.max(0, Math.min(collection.length - 2, Math.round(saved.won)));
  }
  for (const kind of ['racer', 'ride']) {
    const item = selected(saved[kind]);
    if (isOpen(item, result.won) && itemKind(item) === kind) result[kind] = item.id;
  }
  return result;
}
function saveRides() {
  if (!canSaveRides) return;
  try {
    localStorage.setItem(ridesKey, JSON.stringify(chosen));
  } catch {
    canSaveRides = false;
  }
}
function chooseItem(id) {
  const item = selected(id);
  if (!isOpen(item) || chosen[itemKind(item)] === id) return false;
  chosen[itemKind(item)] = id;
  saveRides();
  return true;
}
function earnItem() {
  const item = collection[2 + chosen.won];
  if (!item) return;
  chosen.won++;
  chosen[itemKind(item)] = item.id;
  saveRides();
  return item;
}

// Build the mask on a separate canvas. Only the flat silhouette reaches the screen.
const silhouettes = new Map();
function silhouette(picture) {
  if (!silhouettes.has(picture)) {
    const image = art[picture], mask = document.createElement('canvas');
    mask.width = image.width;
    mask.height = image.height;
    const ctx = mask.getContext('2d');
    ctx.fillStyle = navy;
    ctx.fillRect(0, 0, mask.width, mask.height);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(image, 0, 0);
    silhouettes.set(picture, mask);
  }
  return silhouettes.get(picture);
}

function garageButton() {
  const [x, y, w] = bounds.garage;
  c.save();
  c.translate(x, y + (pressed === 'garage' ? 6 : 0));
  rect(-w / 2, -48, w, 112, navy, 34);
  rect(-w / 2, -54, w, 108, gradient(-54, 108, '#83ffff', '#22cafa', '#4491fd'), 34, navy, 7);
  // A little car under a peaked roof.
  poly(navy, -48, -22, 0, -46, 48, -22, 48, -15, 38, -15, 38, 12, -38, 12, -38, -15, -48, -15);
  poly('#ffdc34', -26, 5, -17, -22, 17, -22, 26, 5);
  poly('#a9f7ff', -15, -10, -12, -18, 12, -18, 15, -10);
  rect(-28, -7, 56, 15, '#ffb520', 6);
  for (const dx of [-19, 19]) oval(dx, 0, 5, 5, '#fff');
  word('GARAGE', 0, 31, 112, 19, navy);
  c.restore();
}

// The buttons follow reading order, with the five racers above the five rides.
const bays = ['racer', 'ride'].flatMap(kind => collection.filter(item => itemKind(item) === kind));

function openGarage() {
  return warmUp(garageScreen);
}

const garageScreen = {
  begin() {
    enter('garage', 'pick');
  },
  layout() {
    bounds.home = [96, 76, 110, 110];
    bounds.speaker = [1184, 76, 117, 117];
    const h = (H - 220) / 2;
    bays.forEach((item, i) => {
      const row = item.side ? 1 : 0;
      bounds['bay' + i] = [144 + i % 5 * 248, 160 + row * (h + 28) + h / 2, 220, h];
    });
  },
  controls() {
    controls.home.hidden = controls.speaker.hidden = false;
    bays.forEach((item, i) => {
      const button = controls['bay' + i], kind = itemKind(item);
      button.hidden = false;
      button.disabled = !isOpen(item);
      button.setAttribute('aria-label', button.disabled ? 'Locked ' + kind : item.name);
      button.setAttribute('aria-pressed', chosen[kind] === item.id);
    });
  },
  keys(key) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) return;
    return () => {
      const open = bays.map((_, i) => controls['bay' + i]).filter(button => !button.disabled);
      const index = open.indexOf(document.activeElement);
      const racers = bays.filter(item => !item.side && isOpen(item)).length;
      let next;
      if (index < 0) next = key === 'ArrowDown' ? racers : 0;
      else if (key === 'ArrowLeft') next = (index + open.length - 1) % open.length;
      else if (key === 'ArrowRight') next = (index + 1) % open.length;
      // An odd number of prizes leaves the last racer without a ride below it.
      else next = index < racers ? Math.min(index + racers, open.length - 1) : index - racers;
      open[next].focus({ preventScroll: true });
    };
  },
  activate(id) {
    if (id === 'speaker') return this.begin();
    const item = bays[Number(id.slice(3))];
    if (chooseItem(item.id)) {
      effect('triangle', 300, 900, 0.3, 0.12);
      this.controls();
      lastStill = '';
    }
  },
  advance() {},
  still() { return true; },
  draw() {
    background();
    rect(0, 0, W, H, gradient(0, H, '#101d50ee', '#1556afbb', '#101d50ee'));
    homeButton();
    speaker();
    sprite('bot', 302, 77, 128, -0.08);
    word('GARAGE', 640, 55, 344, 55, ['#fff88c', '#ffcb13', '#ff9712'], 1);
    for (const x of [386, 834]) checks(x, 35, 4, 3, 15, '#fff');
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff';
    c.font = '800 32px system-ui, sans-serif';
    c.fillText('Pick a racer and a ride!', 640, 120);
    bays.forEach((item, i) => drawBay(item, 'bay' + i));
    c.restore();
  },
};

function drawBay(item, id) {
  const [x, y, w, h] = bounds[id];
  const picked = chosen[itemKind(item)] === item.id, open = isOpen(item);
  const rim = picked ? '#ffda28' : open ? '#70ecff' : '#6589cb';
  c.save();
  c.translate(x, y - h / 2 + (pressed === id ? 5 : 0));
  rect(-w / 2, 6, w, h, navy, 32, navy, 4);
  rect(-w / 2, 0, w, h, rim, 32, navy, 5);
  rect(-w / 2 + 8, 8, w - 16, h - 62,
    open ? gradient(8, h - 62, '#fff', picked ? '#fff49b' : '#b3f6ff') : '#a1beec', 24);
  const picture = open ? art[item.picture] : silhouette(item.picture);
  const size = Math.min((w - 24) / picture.width, (h - 70) / picture.height);
  const width = picture.width * size, height = picture.height * size;
  c.drawImage(picture, -width / 2, (h - 46 - height) / 2, width, height);

  c.translate(0, h - 28);
  if (picked) {
    oval(-84, 0, 17, 17, navy);
    poly('#fff', -96, 0, -91, -5, -86, 1, -77, -9, -72, -4, -86, 10);
  }
  c.fillStyle = navy;
  c.font = open ? '900 27px system-ui, sans-serif' : '900 42px system-ui, sans-serif';
  c.fillText(open ? item.name : '?', picked ? 16 : 0, 0, picked ? 154 : 184);
  c.restore();
}
