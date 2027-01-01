// Unlock once inside the first click. Web Audio's clock drives the teaching sweep.
let audio,
  voice,
  clips = {},
  noise;
const lengths = {
  intro: 5.37,
  ask: 4.16,
  help: 1.62,
  again: 1.17,
  hint: 1.03,
  guide: 1.86,
  success: 4.27,
  goo: 2.59,
  pump: 2.68,
  pull: 2.86,
  pick: 1.72,
  whoJoins: 1.21,
  whatRide: 1.12,
  rex: 1.74,
  nova: 1.56,
  cinder: 1.34,
  volt: 1.51,
  dino: 0.95,
  star: 1.25,
  lavat: 1.21,
  thunder: 0.89,
  sun: 0.55,
  slow: 2.2,
  slowRun: 2.2,
  run: 0.55,
  runGuide: 2.13,
  bridge: 2.8,
  yourTurn: 3.29,
  bulb: 1.25,
  build: 0.71,
  first: 1.33,
  next: 0.86,
  last: 0.92,
  bright: 0.92,
  built: 0.77,
  join: 2.48,
  touch: 1.98,
  howMany: 3.75,
  light: 1.58,
  recount: 1.57,
  one: 0.77,
  two: 0.77,
  three: 0.77,
  four: 0.77,
  five: 0.77,
  pickFive: 1.88,
  firstGroup: 1,
  secondGroup: 1.05,
  allTrucks: 2.53,
};
function openAudio() {
  if (audio) audio.close().catch(() => {});
  audio = new (window.AudioContext || window.webkitAudioContext)();
  wakeAudio();
}
function wakeAudio() {
  // Safari can refuse or never answer. watchAudio checks whether time really moves.
  if (audio && audio.state !== 'running') audio.resume().catch(() => {});
}
function within(seconds, promise) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(Error('Took too long')), seconds * 1000)),
  ]);
}
// True once every line of speech is ready. A later call only decodes what is missing.
async function unlock() {
  try {
    openAudio();
    if (!noise) {
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const missing = Object.keys(speech).filter((key) => !clips[key]);
    await within(10, Promise.all(
      missing.map(async (key) => {
        const bytes = Uint8Array.from(atob(speech[key]), (s) => s.charCodeAt(0));
        clips[key] = await audio.decodeAudioData(bytes.buffer);
      }),
    ));
    return true;
  } catch (error) {
    console.warn('Speech unavailable', error.message);
    return false;
  }
}
function speak(name) {
  if (voice) {
    voice.stop();
    voice = null;
  }
  if (!clips[name]) return lengths[name];
  voice = audio.createBufferSource();
  voice.buffer = clips[name];
  voice.connect(audio.destination);
  voice.start();
  return voice.buffer.duration;
}
function effect(type, start, end, duration, volume, delay = 0) {
  if (!audio || !noise) return;
  const time = audio.currentTime + delay,
    env = audio.createGain();
  let source, pitch, out;
  if (type === 'noise') {
    source = audio.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    out = audio.createBiquadFilter();
    pitch = out.frequency;
    source.connect(out);
  } else {
    source = out = audio.createOscillator();
    source.type = type;
    pitch = source.frequency;
  }
  pitch.setValueAtTime(start, time);
  pitch.exponentialRampToValueAtTime(end, time + duration);
  env.gain.setValueAtTime(0.0001, time);
  env.gain.exponentialRampToValueAtTime(volume, time + 0.021);
  env.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  out.connect(env);
  env.connect(audio.destination);
  source.start(time);
  source.stop(time + duration + 0.02);
}
function chime(tones) {
  tones.forEach((hz, i) => effect('triangle', hz, hz, 0.65, 0.17, 0.115 * i));
}
function rev(rate = 1) {
  for (let i = 0; i < 8; i++) {
    effect('sawtooth', 41 + i * 9, 104 + i * 13, 0.48 / rate, 0.051, i * 0.193 / rate);
    effect('noise', 300 + i * 125, 95, 0.59 / rate, 0.24, i * 0.193 / rate);
  }
  effect('noise', 340, 5400, 1.65 / rate, 0.22, 1.67 / rate);
  effect('sine', 346, 1520, 1.05 / rate, 0.049, 1.72 / rate);
}
function smash() {
  effect('noise', 6800, 220, 0.84, 0.49);
  effect('sine', 174, 39, 0.66, 0.41);
  for (let i = 0; i < 13; i++) effect('sine', 200 + i * 34, 480 + i * 64, 0.151, 0.073, i * 0.042);
}
