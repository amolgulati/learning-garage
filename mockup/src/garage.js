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
const chosen = { racer: 'hero', ride: 'truck' };
function selected(id) {
  return collection.find(item => item.id === id);
}
