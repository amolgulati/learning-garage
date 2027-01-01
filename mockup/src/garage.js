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
