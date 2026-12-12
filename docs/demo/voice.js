// Synthesized illustrations of the three Typefeel profiles. The website plays
// audio only. No recordings, microphone, samples, or network connections.
export const models = [
  { id: 'ibm', name: 'IBM Model M', description: 'A spring snaps, then rings softly as you lift your finger.' },
  { id: 'cherry', name: 'Cherry MX Silent Red', description: 'A soft landing and a muted return on every stroke.' },
  { id: 'smith', name: 'Smith Corona Silent', description: 'Type a few letters, then press Return or tap the silver lever.' }
];

// The timing, pitch and relative strength of each impulse follow
// Instruments.json and Mechanics.swift. Each column is one impact
// [delay in ms, fundamental Hz, strength, resonant Hz, decay in ms].
const patterns = {
  ibm: {
    down: [[0, 315, 1, 1430, 11], [21, 174, .96, 710, 16], [42, 710, .34, 1520, 8]],
    up: [[0, 369, .65, 1020, 10], [21, 595, .25, 673, 7]],
    space: [[0, 161, 1, 733, 19], [23, 121, .93, 377, 18], [51, 418, .45, 673, 9]],
    enter: [[0, 248, 1, 1438, 12], [22, 139, 1, 490, 18], [53, 605, .49, 1207, 11]]
  },
  cherry: {
    down: [[0, 178, .46, 555, 11], [23, 116, .18, 490, 8]],
    up: [[0, 139, .22, 675, 9]],
    space: [[0, 135, .53, 426, 15], [16, 120, .15, 360, 9]],
    enter: [[0, 159, .58, 478, 12]]
  },
  smith: {
    down: [[0, 131, .84, 267, 17], [30, 221, .36, 580, 9], [52, 292, .21, 915, 6]],
    up: [[0, 156, .26, 588, 11]],
    space: [[0, 124, .72, 302, 15], [33, 189, .36, 685, 9]],
    enter: [[0, 192, .96, 615, 14], [29, 261, .8, 703, 13], [59, 272, .46, 696, 7],
      [91, 259, .43, 666, 8], [116, 243, .4, 624, 8], [138, 229, .38, 592, 8],
      [164, 212, .36, 555, 8], [196, 202, .33, 531, 9], [238, 152, .92, 420, 19],
      [274, 218, .42, 762, 8]]
  }
};

// Keep the initial pull and final stops, varying the ratchet travel in between.
const roll = patterns.smith.enter;
patterns.smith.short = [roll[0],roll[1],roll[2],[108,...roll[8].slice(1)],[147,...roll[9].slice(1)]];
patterns.smith.long = [
  ...roll.slice(0,8),
  ...roll.slice(3,8).map(([time,...hit]) => [time+142,...hit]),
  [382,...roll[8].slice(1)], [420,...roll[9].slice(1)]
];

let context, output, muted = false;
const buffers = new Map();
const voices = new Set();

function render(id, stroke) {
  const key = id + stroke;
  if (buffers.has(key)) return buffers.get(key);
  const sampleRate = context.sampleRate;
  const steps = patterns[id][stroke];
  const ms = sampleRate / 1000;
  const buffer = context.createBuffer(1, Math.ceil((steps.at(-1)[0] + 135) * ms), sampleRate);
  const samples = buffer.getChannelData(0);
  const soft = id === 'cherry';
  const metal = id === 'ibm';
  for (const [delay, hz, strength, resonance, decay] of steps) {
    // A short, noisy contact excites the key cap and the more resonant case.
    // Damped switches cut the high frequencies and stop the case sooner.
    const offset = Math.round(delay * ms);
    const lowPass = 1 - Math.exp(-2 * Math.PI * (soft ? 1600 : metal ? 7700 : 4500) / sampleRate);
    let a = 0, b = 0;
    for (let i = 0; i < 125 * ms; i++) {
      const t = i / ms;
      const phase = 2 * Math.PI * t / 1000;
      a += (Math.random() * 2 - 1 - a) * lowPass;
      b += (a - b) * lowPass * .32;
      const grit = (a - b) * Math.exp(-t / (soft ? 3 : 4.8));
      const thump = Math.sin(phase * hz * (1 + .32 * Math.exp(-t / 4.4))) * Math.exp(-t / decay);
      const clack = (Math.sin(phase * resonance) + .56 * Math.sin(phase * resonance * 1.73))
        * Math.exp(-t / (decay * .52));
      const ring = metal ? Math.sin(phase * 673) * .055 * Math.exp(-t / 37) : 0;
      const envelope = Math.min(1, t / .28, (125 - t) / 10);
      samples[offset + i] += envelope * strength *
        (.37 * thump + (soft ? .11 : .18) * clack + .98 * grit + ring);
    }
  }
  buffers.set(key, buffer);
  return buffer;
}

export function soundEnabled() { return !muted; }

export function halt() {
  for (const note of voices) note.stop();
  voices.clear();
}

export function setSound(enabled) {
  muted = !enabled;
  if (muted) halt();
}

export function strike(id, stroke, position = .5, delay = 0) {
  if (muted) return true;
  try {
    const Engine = window.AudioContext || window.webkitAudioContext;
    if (!Engine) return false;
    if (!context || context.state === 'closed') {
      context = new Engine({ latencyHint: 'interactive' });
      output = context.createGain();
      output.gain.value = .43;
      output.connect(context.destination);
      buffers.clear();
    }
    if (context.state !== 'running') context.resume().catch(() => {});
    // Buffered voices keep typing responsive. Cap simultaneous sounds when
    // multiple fingers strike keys in very quick succession.
    while (voices.size >= 12) {
      const oldest = voices.values().next().value;
      oldest.stop();
      voices.delete(oldest);
    }
    const source = context.createBufferSource();
    source.buffer = render(id, stroke);
    source.playbackRate.value = .978 + .044 * position + (Math.random() - .5) * .054;
    if (context.createStereoPanner) {
      const pan = context.createStereoPanner();
      pan.pan.value = (position - .5) * .42;
      source.connect(pan).connect(output);
    } else source.connect(output);
    source.onended = () => voices.delete(source);
    voices.add(source);
    source.start(context.currentTime + delay);
    return true;
  } catch {
    return false;
  }
}

// Call from a user-initiated interaction only. Honors the demo's mute button.
export function playHero(preset = models[0].name) {
  const { id } = models.find(item => item.name === preset) || models[0];
  const ok = strike(id, 'down');
  if (ok) strike(id, 'up', .5, .082);
  return ok;
}
