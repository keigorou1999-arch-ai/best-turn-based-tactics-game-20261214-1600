// Sounds made on the spot with Web Audio (no sound files): a rifle crack and a dull thump for
// hits, a swish for a miss, a splash, and a bell when the tide turns. Silent until the first key
// or click, as browsers require.

let context = null;

export function unlockAudio() {
  if (context) return;
  try {
    context = new AudioContext();
  } catch {
    context = null;
  }
}

function noise(seconds, filterFrequency, gain, type = 'lowpass') {
  if (!context) return;
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length) ** 2;
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFrequency;
  const level = context.createGain();
  level.gain.value = gain;
  source.connect(filter).connect(level).connect(context.destination);
  source.start();
}

function tone(frequency, seconds, gain, type = 'sine') {
  if (!context) return;
  const osc = context.createOscillator();
  const level = context.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  level.gain.setValueAtTime(gain, context.currentTime);
  level.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds);
  osc.connect(level).connect(context.destination);
  osc.start();
  osc.stop(context.currentTime + seconds);
}

/** Play the sound an event makes, if it makes one. */
export function soundFor(event) {
  switch (event.type) {
    case 'attack': if (event.ranged) noise(0.18, 2400, 0.5, 'highpass'); else noise(0.12, 500, 0.6); break;
    case 'miss': noise(0.25, 900, 0.15, 'bandpass'); break;
    case 'damage': tone(110, 0.15, 0.25, 'triangle'); break;
    case 'down': tone(82, 0.5, 0.3, 'triangle'); break;
    case 'swept':
    case 'shove': noise(0.5, 700, 0.35); break;
    case 'tide': tone(523, 1.6, 0.18); tone(784, 1.2, 0.08); break;
    case 'lantern': tone(988, 0.3, 0.1); break;
    case 'turn': if (event.unit.side === 'watch') tone(660, 0.08, 0.05); break;
    default: break;
  }
}
