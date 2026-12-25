/** Everything is made on the spot, so there is nothing to download. */
let context: AudioContext | undefined;
let master: GainNode;

let muted = localStorage.getItem('muted') === 'yes';
const LOUD = 0.5;

/** Browsers only allow sound after a press. */
function wake() {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : LOUD;
    // Keeps an explosion from distorting
    master.connect(context.createDynamicsCompressor()).connect(context.destination);
    // Play audio even when ringer is silenced
    if ('audioSession' in navigator) (navigator.audioSession as { type: string }).type = 'playback';
  }
  context.resume();
}
for (const press of ['pointerdown', 'pointerup', 'keydown']) addEventListener(press, wake, { capture: true });

export const isMuted = () => muted;
export function mute() {
  muted = !muted;
  localStorage.setItem('muted', muted ? 'yes' : 'no');
  if (context) master.gain.setTargetAtTime(muted ? 0 : LOUD, context.currentTime, 0.02);
}

interface Note {
  at?: number;
  long?: number;
  loud?: number;
  /** Where the pitch slides to. */
  to?: number;
  shape?: OscillatorType;
}

function fade(at: number, long: number, loud: number) {
  const volume = context!.createGain();
  volume.gain.setValueAtTime(0, at);
  volume.gain.linearRampToValueAtTime(loud, at + 0.005);
  volume.gain.exponentialRampToValueAtTime(0.0005, at + long);
  volume.connect(master);
  return volume;
}

function note(pitch: number, { at = 0, long = 0.12, loud = 0.2, to = pitch, shape = 'square' }: Note = {}) {
  const start = context!.currentTime + at;
  const voice = context!.createOscillator();
  voice.type = shape;
  voice.frequency.setValueAtTime(pitch, start);
  voice.frequency.exponentialRampToValueAtTime(to, start + long);
  voice.connect(fade(start, long, loud));
  voice.start(start);
  voice.stop(start + long);
}

let crackle: AudioBuffer | undefined;
/** Noise through a filter that slides from one pitch to another. */
function hiss(from: number, to: number, { at = 0, long = 0.3, loud = 0.3 }: Note = {}) {
  if (!crackle) {
    crackle = context!.createBuffer(1, context!.sampleRate, context!.sampleRate);
    const samples = crackle.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const start = context!.currentTime + at;
  const source = context!.createBufferSource();
  [source.buffer, source.loop] = [crackle, true];
  const filter = context!.createBiquadFilter();
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + long);
  source.connect(filter).connect(fade(start, long, loud));
  source.start(start);
  source.stop(start + long);
}

const tune = (pitches: number[], gap: number, options: Note = {}) => pitches.forEach((pitch, i) => note(pitch, { ...options, at: (options.at ?? 0) + i * gap }));

const [C, D, E, G, A, C2, E2, G2] = [523, 587, 659, 784, 880, 1047, 1319, 1568];

const SOUNDS = {
  type: () => note(900 + Math.random() * 300, { long: 0.03, loud: 0.05 }),
  press: () => note(420, { long: 0.07, loud: 0.12, to: 620 }),
  wrong: () => tune([196, 147], 0.11, { long: 0.16, loud: 0.2, shape: 'sawtooth' }),
  suggest: () => tune([E, A], 0.08, { shape: 'triangle', loud: 0.3 }),
  lock: () => tune([C, E, G, C2], 0.06, { long: 0.18, loud: 0.17 }),
  pop: () => note(320, { long: 0.1, loud: 0.3, to: 760, shape: 'sine' }),
  tick: () => note(1200, { long: 0.04, loud: 0.12, shape: 'triangle' }),
  count: () => note(E, { long: 0.16, loud: 0.22 }),
  go: () => note(E2, { long: 0.4, loud: 0.22 }),
  start: () => tune([G, C2, E2], 0.09, { long: 0.22, loud: 0.17 }),
  end: () => tune([G, E, C], 0.1, { long: 0.2, loud: 0.17 }),
  row: () => note(D, { long: 0.12, loud: 0.3, to: A, shape: 'triangle' }),
  cheer: () => tune([C, E, G, C2, G, C2, E2, G2], 0.09, { long: 0.26, loud: 0.16 }),
  aww: () => tune([392, 370, 349, 330], 0.17, { long: 0.24, loud: 0.3, shape: 'triangle' }),
  love: () => tune([A, E2], 0.09, { long: 0.16, loud: 0.3, shape: 'sine' }),
  grump: () => tune([150, 120, 165, 110], 0.07, { long: 0.09, loud: 0.16, shape: 'sawtooth' }),
  bang: () => {
    hiss(2600, 200, { long: 0.18, loud: 0.5 });
    note(120, { long: 0.14, loud: 0.35, to: 45, shape: 'triangle' });
  },
  boom: () => {
    hiss(3200, 60, { long: 1.6, loud: 1.1 });
    note(140, { long: 0.9, loud: 0.9, to: 28, shape: 'sine' });
    for (let i = 0; i < 6; i++) note(700 + Math.random() * 1500, { at: 0.35 + i * 0.13 + Math.random() * 0.08, long: 0.09, loud: 0.07 });
  },
  honk: () => {
    for (const at of [0, 0.19]) for (const pitch of [415, 523]) note(pitch, { at, long: 0.13, loud: 0.13, shape: 'sawtooth' });
  },
  whoosh: () => {
    hiss(300, 7000, { long: 0.9, loud: 0.55 });
    note(90, { long: 0.9, loud: 0.25, to: 420, shape: 'sawtooth' });
  },
  beam: () => {
    for (let i = 0; i < 12; i++) note(500 * 1.122 ** i, { at: i * 0.075, long: 0.16, loud: 0.12, to: 560 * 1.122 ** i, shape: 'sine' });
  },
} satisfies Record<string, () => void>;

export type Sound = keyof typeof SOUNDS;

export function play(sound: Sound) {
  if (context?.state === 'running' && !muted) SOUNDS[sound]();
}

interface Engine {
  shape: OscillatorType;
  pitch: number;
  /** How much speed raises the pitch. */
  rise: number;
  /** Lower is more muffled. */
  bright: number;
  loud: number;
  /** Times a second that the volume (`shake`) or pitch (`bend`) goes up and down. */
  wobble: number;
  shake?: number;
  bend?: number;
}

const ENGINES: Record<string, Engine> = {
  tractor: { shape: 'sawtooth', pitch: 36, rise: 34, bright: 420, loud: 0.3, wobble: 11, shake: 0.22 },
  taxi: { shape: 'sawtooth', pitch: 58, rise: 46, bright: 380, loud: 0.17, wobble: 23, shake: 0.03 },
  racer: { shape: 'sawtooth', pitch: 72, rise: 130, bright: 1300, loud: 0.1, wobble: 31, shake: 0.03 },
  saucer: { shape: 'sine', pitch: 330, rise: 210, bright: 4000, loud: 0.09, wobble: 6.5, bend: 26 },
};

let running: { ride: string; voice: OscillatorNode; stop: () => void } | undefined;

function ignite(ride: string) {
  const { shape, pitch, bright, loud, wobble, shake = 0, bend } = ENGINES[ride];
  const [voice, shaker] = [context!.createOscillator(), context!.createOscillator()];
  const [volume, depth, filter] = [context!.createGain(), context!.createGain(), context!.createBiquadFilter()];
  [voice.type, voice.frequency.value, shaker.frequency.value] = [shape, pitch, wobble];
  [volume.gain.value, depth.gain.value, filter.frequency.value] = [0, bend ?? shake, bright];
  const out = context!.createGain();
  voice.connect(filter).connect(volume).connect(out).connect(master);
  shaker.connect(depth).connect(bend ? voice.frequency : volume.gain);
  volume.gain.setTargetAtTime(loud, context!.currentTime, 0.2);
  for (const part of [voice, shaker]) part.start();
  const stop = () => {
    out.gain.setTargetAtTime(0, context!.currentTime, 0.06);
    for (const part of [voice, shaker]) part.stop(context!.currentTime + 0.5);
  };
  return { ride, voice, stop };
}

/** The engine of a ride, or silence. Call every frame. */
export function hum(ride: string | undefined, speed: number) {
  if (context?.state !== 'running') return;
  if (running?.ride !== ride) {
    running?.stop();
    running = ride ? ignite(ride) : undefined;
  }
  if (ride) running!.voice.frequency.setTargetAtTime(ENGINES[ride].pitch + ENGINES[ride].rise * speed, context.currentTime, 0.06);
}
