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
  { id: 'icebox', name: 'Icebox', picture: 'racerIcebox' },
  { id: 'plow', name: 'Snow Crusher', picture: 'ridePlow',
    side: ['ridePlowSide', 0, -46, 504], wheels: truckWheels, height: 298 },
  { id: 'ice', name: 'Ice Cave', place: true },
  { id: 'gizmo', name: 'Gizmo', picture: 'racerGizmo' },
  { id: 'robo', name: 'Robo Rover', picture: 'rideRobo',
    side: ['rideRoboSide', 0, -46, 504], wheels: truckWheels, height: 312 },
  { id: 'city', name: 'Robot City', place: true },
  { id: 'finn', name: 'Finn Flash', picture: 'racerFinn' },
  { id: 'shark', name: 'Shark Shredder', picture: 'rideShark',
    side: ['rideSharkSide', 0, -46, 504], wheels: truckWheels, height: 320 },
  { id: 'reef', name: 'Coral Reef', place: true },
  { id: 'tiger', name: 'Turbo Tiger', picture: 'racerTiger' },
  { id: 'claw', name: 'Tiger Claw', picture: 'rideClaw',
    side: ['rideClawSide', 0, -46, 504], wheels: truckWheels, height: 281 },
  { id: 'jungle', name: 'Jungle', place: true },
  { id: 'zigzag', name: 'Zig Zag', picture: 'racerZigzag' },
  { id: 'saucer', name: 'Star Saucer', picture: 'rideSaucer',
    side: ['rideSaucerSide', 0, -46, 504], wheels: [], hover: true, height: 276 },
  { id: 'moon', name: 'Moon Base', place: true },
  { id: 'sirzoom', name: 'Sir Zoom', picture: 'racerSirzoom' },
  { id: 'castle', name: 'Castle Cruiser', picture: 'rideCastle',
    side: ['rideCastleSide', 0, -46, 504], wheels: truckWheels, height: 319 },
  { id: 'canyon', name: 'Dragon Canyon', place: true },
  { id: 'drake', name: 'King Drake', picture: 'racerDrake' },
  { id: 'wagon', name: 'Dragon Wagon', picture: 'rideWagon',
    side: ['rideWagonSide', 0, -46, 504], wheels: truckWheels, height: 315 },
];
const stadium = { id: 'stadium', name: 'Stadium', place: true };
const prizes = collection.slice(2);
const goldOrder = collection.filter(item => !item.place);
const ridesKey = 'garage.rides.1';
let chosen;

function selected(id) {
  return id === stadium.id ? stadium : collection.find(item => item.id === id);
}
function itemKind(item) {
  return item.place ? 'place' : item.side ? 'ride' : 'racer';
}
function isOpen(item, won = chosen.won) {
  const index = collection.indexOf(item);
  return item === stadium || (index >= 0 && index < 2 + won);
}
function hasGold(item, won = chosen.won) {
  const index = goldOrder.indexOf(item);
  return index >= 0 && index < won - prizes.length;
}
function showsGold(item) {
  return hasGold(item) && !chosen.plain?.includes(item.id);
}
function trophies(won) {
  return Math.max(0, won - prizes.length - goldOrder.length);
}
function nextPrize(won = chosen.won) {
  const item = prizes[won];
  if (item) {
    const prompt = item.place ? 'whatPlace' : item.side ? 'whatRide' : 'whoJoins';
    return { item, prompt, clip: item.id, name: item.name };
  }
  const gold = goldOrder[won - prizes.length];
  if (gold) return { item: gold, prompt: 'glowing', clip: 'gold', name: 'Gold ' + gold.name };
  return { prompt: 'glowing', clip: 'trophy', name: 'Trophy ' + trophies(won + 1) };
}

function crewFrom(saved) {
  const result = { won: 0, racer: 'hero', ride: 'truck' };
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return result;
  if (Number.isFinite(saved.won)) result.won = Math.max(0, Math.min(1e6, Math.round(saved.won)));
  for (const kind of ['racer', 'ride', 'place']) {
    const item = selected(saved[kind]);
    if (item !== stadium && isOpen(item, result.won) && itemKind(item) === kind) result[kind] = item.id;
  }
  if (Array.isArray(saved.plain)) {
    const plain = [...new Set(saved.plain)].filter(id => hasGold(selected(id), result.won));
    if (plain.length) result.plain = plain;
  }
  return result;
}
function validCrew(crew) {
  if (!crew || !whole(crew.won)) return false;
  const clean = crewFrom(crew);
  if (clean.racer !== crew.racer || clean.ride !== crew.ride) return false;
  if ('place' in crew && crew.place !== (clean.place ?? stadium.id)) return false;
  return !('plain' in crew) || (Array.isArray(crew.plain) && crew.plain.length === (clean.plain?.length ?? 0));
}
function isPicked(item) {
  return (chosen[itemKind(item)] ?? stadium.id) === item.id;
}
function equip(item) {
  if (item === stadium) delete chosen.place;
  else chosen[itemKind(item)] = item.id;
  if (item.place) paintArena();
}
function chooseItem(id) {
  const item = selected(id);
  if (!isOpen(item)) return false;
  if (!isPicked(item)) equip(item);
  else if (!hasGold(item)) return false;
  else if (showsGold(item)) (chosen.plain ??= []).push(id);
  else {
    chosen.plain = chosen.plain.filter(other => other !== id);
    if (!chosen.plain.length) delete chosen.plain;
  }
  saveProgress();
  return true;
}
function earnItem() {
  const prize = nextPrize();
  chosen.won++;
  if (prize.item) equip(prize.item);
  return prize;
}

const pictures = new Map(), gilded = new Map();
for (const item of goldOrder) {
  pictures.set(item.picture, item);
  if (item.side) pictures.set(item.side[0], item);
}
function pictureFor(name, item = pictures.get(name)) {
  if (!item || !showsGold(item)) return art[name];
  if (!gilded.has(name)) gilded.set(name, goldPicture(name));
  return gilded.get(name);
}

const cardBoxes = new Map(), cardCanvas = document.createElement('canvas');
function visibleBox({ width, height, data }) {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0, i = 3; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      if (data[i] < 24) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  return right < 0 ? [0, 0, width, height] : [left, top, right - left + 1, bottom - top + 1];
}

function picturePixels(name, target = cardCanvas) {
  const image = art[name];
  target.width = image.width;
  target.height = image.height;
  const ctx = target.getContext('2d', { willReadFrequently: target === cardCanvas });
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, image.width, image.height);
  if (pictures.get(name)?.picture === name && !cardBoxes.has(name)) cardBoxes.set(name, visibleBox(pixels));
  return pixels;
}

// Bronze shadows, gold midtones and nearly white highlights.
const goldMap = Array.from({ length: 256 }, (_, light) => {
  const tones = [[10, 7, 17], [114, 52, 6], [231, 139, 9], [255, 215, 54], [255, 255, 247]];
  const step = Math.floor(light / 64), mix = light / 64 - step;
  return tones[step].map((channel, i) => channel * (1 - mix) + tones[step + 1][i] * mix);
});

function goldPicture(name) {
  const target = document.createElement('canvas');
  const pixels = picturePixels(name, target), data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const light = 0.213 * data[i] + 0.715 * data[i + 1] + 0.072 * data[i + 2];
    if (light < 24 || !data[i + 3]) continue;
    const color = goldMap[Math.round(light)];
    data[i] = color[0];
    data[i + 1] = color[1];
    data[i + 2] = color[2];
  }
  target.getContext('2d').putImageData(pixels, 0, 0);
  return target;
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

const garageTabs = [
  { id: 'tabRacer', kind: 'racer', title: 'RACERS' },
  { id: 'tabRide', kind: 'ride', title: 'RIDES' },
  { id: 'tabPlace', kind: 'place', title: 'PLACES' },
];
for (const tab of garageTabs) {
  tab.items = [stadium, ...collection].filter(item => itemKind(item) === tab.kind);
  tab.columns = tab.kind === 'place' ? 4 : 6;
}

function openGarage() {
  const latest = dayFinished() && chosen.won ? nextPrize(chosen.won - 1).item : null;
  garageScreen.tab = latest ? garageTabs.find(tab => tab.kind === itemKind(latest)) : garageTabs[0];
  begin(garageScreen);
}

const garageScreen = {
  begin() {
    enter('garage', 'pickAll');
    controls[this.tab.id].focus({ preventScroll: true });
  },
  recover() {
    this.begin();
    return true;
  },
  layout() {
    bounds.home = [96, 96, 110, 110];
    bounds.speaker = [1184, 96, 117, 117];
    garageTabs.forEach(({ id }, i) => {
      bounds[id] = [326 + i * 314, 132, 298, 100];
    });
    const { items, columns } = this.tab;
    const step = 1248 / columns, h = (H - 252) / 2;
    items.forEach((item, i) => {
      const row = Math.floor(i / columns);
      const count = Math.min(columns, items.length - row * columns);
      const x = 640 + (i % columns + 0.5 - count / 2) * step;
      bounds['bay' + i] = [x, 204 + row * (h + 24) + h / 2, step - 16, h];
    });
  },
  controls() {
    controls.home.hidden = controls.speaker.hidden = false;
    for (const tab of garageTabs) {
      const button = controls[tab.id];
      button.hidden = false;
      button.tabIndex = tab === this.tab ? 0 : -1;
      button.setAttribute('aria-selected', tab === this.tab);
    }
    document.querySelector('#bays').setAttribute('aria-labelledby', this.tab.id);
    const count = trophies(chosen.won);
    document.querySelector('#status').textContent = count ? 'Trophies: ' + count : '';
    for (let i = 0; i < 12; i++) {
      const button = controls['bay' + i], item = this.tab.items[i];
      button.hidden = !item;
      if (!item) continue;
      button.disabled = !isOpen(item);
      const name = item.name + (showsGold(item) ? ' gold' : '');
      button.setAttribute('aria-label', button.disabled ? 'Locked ' + this.tab.kind : name);
      button.setAttribute('aria-pressed', isPicked(item));
    }
  },
  switchTab(tab) {
    if (this.tab !== tab) {
      this.tab = tab;
      resize();
      this.controls();
    }
    controls[tab.id].focus({ preventScroll: true });
  },
  keys(key) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) return;
    return () => {
      const { id, items, columns } = this.tab;
      const open = items.filter(item => isOpen(item)).map((_, i) => controls['bay' + i]);
      const index = open.indexOf(document.activeElement);
      const step = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
      if (index < 0) {
        if (key === 'ArrowDown') return open[0].focus({ preventScroll: true });
        const next = (garageTabs.indexOf(this.tab) + step + garageTabs.length) % garageTabs.length;
        return this.switchTab(garageTabs[next]);
      }
      if (key === 'ArrowUp' && index < columns) return controls[id].focus({ preventScroll: true });
      let next = (index + step + open.length) % open.length;
      if (key === 'ArrowUp') next = index - columns;
      if (key === 'ArrowDown' && index < columns && open.length > columns)
        next = Math.min(index + columns, open.length - 1);
      open[next].focus({ preventScroll: true });
    };
  },
  activate(id) {
    if (id === 'speaker') return this.begin();
    const tab = garageTabs.find(tab => tab.id === id);
    if (tab) return this.switchTab(tab);
    const item = this.tab.items[Number(id.slice(3))];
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
    word('GARAGE', 640, 38, 256, 40, ['#fff88c', '#ffcb13', '#ff9712'], 1);
    for (const x of [434, 802]) checks(x, 21, 4, 3, 11, '#fff');
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const count = trophies(chosen.won);
    if (count) {
      drawTrophy(918, 38, 62);
      c.fillStyle = '#fff';
      c.font = '900 38px system-ui, sans-serif';
      c.fillText(count, 1020, 39, 128);
    }
    for (const tab of garageTabs) drawTab(tab, tab === this.tab);
    this.tab.items.forEach((item, i) => drawBay(item, 'bay' + i));
    c.restore();
  },
};

function drawTab(tab, active) {
  const [x, y, w, h] = bounds[tab.id];
  c.save();
  c.translate(x, y + (pressed === tab.id ? 4 : 0));
  const color = active ? gradient(-50, 100, '#fff68f', '#ffb515') : gradient(-50, 100, '#2a98da', '#203b9d');
  rect(-w / 2, -h / 2 + 5, w, h, navy, 32, navy, 5);
  rect(-w / 2, -h / 2, w, h, color, 32, active ? '#fff' : '#77deff', 4);
  if (active) poly('#fff', -16, 50, 16, 50, 0, 62);
  oval(-94, 0, 42, 42, '#e5fcff');
  if (tab.kind === 'place') {
    oval(-80, -15, 11, 11, '#ffae17');
    poly('#2585c9', -129, 16, -104, -22, -80, 16);
    poly('#33b785', -112, 16, -80, -7, -60, 16);
    poly('#fff', -113, -8, -104, -22, -95, -8);
  } else sprite(selected(chosen[tab.kind]).picture, -94, 0, tab.kind === 'ride' ? 88 : 78);
  word(tab.title, 40, 0, tab.kind === 'ride' ? 145 : 166, 32, active ? navy : '#fff');
  c.restore();
}

const previews = new Map();
function placePicture(item, large) {
  const key = large ? 'reveal' : item.id;
  const sky = item === stadium ? todaysSky() : null;
  const cached = previews.get(key);
  if (cached?.item === item && cached.height === H && cached.sky === sky) return cached.image;
  const image = cached?.image ?? document.createElement('canvas');
  paintPlace(scenery[item.id], image, large ? 1 : 0.45);
  previews.set(key, { item, image, height: H, sky });
  return image;
}

function drawBay(item, id) {
  const [x, y, w, h] = bounds[id];
  const picked = isPicked(item), open = isOpen(item);
  const rim = picked ? '#ffda28' : open ? '#70ecff' : '#6589cb';
  c.save();
  c.translate(x, y - h / 2 + (pressed === id ? 5 : 0));
  rect(-w / 2, 6, w, h, navy, 28, navy, 4);
  rect(-w / 2, 0, w, h, rim, 28, navy, 5);
  rect(-w / 2 + 8, 8, w - 16, h - 62,
    open ? gradient(8, h - 62, '#fff', picked ? '#fff49b' : '#b3f6ff') : '#a1beec', 21);
  if (item.place && !open) sprite('lock', 0, (h - 46) / 2, 106);
  else {
    const picture = item.place ? placePicture(item, false) : open ? pictureFor(item.picture) : silhouette(item.picture);
    if (!item.place && !cardBoxes.has(item.picture)) picturePixels(item.picture);
    const box = cardBoxes.get(item.picture) ?? [0, 0, picture.width, picture.height];
    const size = Math.min((w - 24) / box[2], (h - 70) / box[3]);
    const width = box[2] * size, height = box[3] * size;
    c.drawImage(picture, ...box, -width / 2, (h - 46 - height) / 2, width, height);
  }
  c.translate(0, h - 28);
  if (picked) {
    c.save();
    c.translate(30 - w / 2, 0);
    oval(0, 0, 16, 16, navy);
    poly('#fff', -12, 0, -7, -5, -2, 1, 7, -9, 12, -4, -2, 10);
    c.restore();
  }
  c.fillStyle = navy;
  c.font = open ? '900 25px system-ui, sans-serif' : '900 42px system-ui, sans-serif';
  c.fillText(open ? item.name : '?', picked ? 18 : 0, 0, w - (picked ? 64 : 24));
  c.restore();
}
