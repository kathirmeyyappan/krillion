import { clamp, lerp, type Point } from './world/pixels';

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
function noise() {
  if (!crackle) {
    crackle = context!.createBuffer(1, context!.sampleRate, context!.sampleRate);
    const samples = crackle.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  return crackle;
}

/** Noise through a filter that slides from one pitch to another. */
function hiss(from: number, to: number, { at = 0, long = 0.3, loud = 0.3 }: Note = {}) {
  const start = context!.currentTime + at;
  const source = context!.createBufferSource();
  [source.buffer, source.loop] = [noise(), true];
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
  laugh: () => {
    for (let i = 0; i < 5; i++) note(640 - i * 40, { at: i * 0.1, long: 0.08, loud: 0.24, to: 420 - i * 30, shape: 'triangle' });
  },
  grump: () => tune([150, 120, 165, 110], 0.07, { long: 0.09, loud: 0.16, shape: 'sawtooth' }),
  bang: () => {
    hiss(2200, 160, { long: 0.2, loud: 0.5 });
    note(130, { long: 0.26, loud: 0.8, to: 38, shape: 'sine' });
    note(95, { long: 0.12, loud: 0.3, to: 45, shape: 'square' });
  },
  boom: () => {
    hiss(3200, 60, { long: 1.8, loud: 1 });
    note(150, { long: 1.5, loud: 1.2, to: 26, shape: 'sine' });
    note(75, { long: 0.6, loud: 0.35, to: 30, shape: 'sawtooth' });
    for (let i = 0; i < 6; i++) note(700 + Math.random() * 1500, { at: 0.35 + i * 0.13 + Math.random() * 0.08, long: 0.09, loud: 0.07 });
  },
  honk: () => {
    for (const at of [0, 0.19]) for (const pitch of [415, 523]) note(pitch, { at, long: 0.13, loud: 0.13, shape: 'sawtooth' });
  },
  charge: () => {
    hiss(200, 5000, { long: 0.9, loud: 0.25 });
    note(60, { long: 0.9, loud: 0.3, to: 480, shape: 'sawtooth' });
    note(120, { long: 0.9, loud: 0.2, to: 1900, shape: 'sine' });
  },
  blast: () => {
    hiss(9000, 140, { long: 2, loud: 1 });
    note(190, { long: 1.6, loud: 1.2, to: 27, shape: 'sine' });
    note(95, { long: 0.8, loud: 0.4, to: 32, shape: 'sawtooth' });
    note(1400, { long: 0.5, loud: 0.12, to: 90, shape: 'square' });
  },
  beam: () => {
    for (let i = 0; i < 12; i++) note(500 * 1.122 ** i, { at: i * 0.075, long: 0.16, loud: 0.12, to: 560 * 1.122 ** i, shape: 'sine' });
  },
} satisfies Record<string, () => void>;

export type Sound = keyof typeof SOUNDS;

export function play(sound: Sound) {
  if (context?.state === 'running' && !muted) SOUNDS[sound]();
}

/** An engine. Pairs are what it does at a standstill, and flat out. */
interface Engine {
  /** Each one's shape, its pitch as a multiple of the engine's, how loud it is, and how far out of tune. */
  voices: [shape: OscillatorType, times: number, loud: number, cents?: number][];
  pitch: Point;
  /** Kilometres a second at which it is flat out. */
  top: number;
  /** Lower is more muffled. */
  bright: Point;
  /** Exhaust, wind or fire: its pitch, and how loud. */
  air: number;
  rush: Point;
  /** Strokes a second, how strong they are, and whether each one hits or swells. */
  stroke: Point;
  depth: number;
  swells?: boolean;
  /** Distortion. It is also what lets small speakers play the low notes. */
  grit: number;
  loud: number;
  gears?: number;
}

const ENGINES: Record<string, Engine> = {
  // One huge cylinder that you can count
  tractor: { voices: [['sine', 1, 0.5], ['sawtooth', 1, 0.7], ['square', 2, 0.35]], pitch: [38, 58], top: 0.6, bright: [700, 1800], air: 330, rush: [0.7, 1.3], stroke: [4.5, 13], depth: 1, grit: 5, loud: 0.4 },
  // A soft, even purr
  taxi: { voices: [['sine', 0.5, 0.35], ['triangle', 1, 0.7], ['sawtooth', 2, 0.35, 8], ['triangle', 3, 0.3, -7]], pitch: [92, 168], top: 0.9, bright: [700, 1500], air: 900, rush: [0.02, 0.2], stroke: [22, 46], depth: 0.25, grit: 1.2, loud: 0.3 },
  // Screams up through the gears
  racer: { voices: [['sine', 0.25, 0.9], ['sawtooth', 1, 0.5], ['sawtooth', 2, 0.4, 16], ['square', 0.5, 0.35], ['sawtooth', 5, 0.2]], pitch: [84, 330], top: 1.5, bright: [1300, 6500], air: 2400, rush: [0.02, 0.5], stroke: [42, 120], depth: 0.4, grit: 4, loud: 0.22, gears: 4 },
  // A deep throb with a shimmer on top
  saucer: { voices: [['sine', 1, 0.8], ['triangle', 3, 0.5, 6], ['sine', 6.02, 0.4], ['sine', 9.05, 0.25]], pitch: [55, 96], top: 1.3, bright: [2400, 6000], air: 700, rush: [0.06, 1.6], stroke: [3, 11], depth: 0.65, swells: true, grit: 1.4, loud: 0.4 },
};

let running: { ride: string; steer: (power: number) => void; stop: () => void } | undefined;

function ignite(ride: string) {
  const { voices, pitch, bright, air, rush, stroke, depth, swells, grit, loud, gears = 1 } = ENGINES[ride];
  const now = context!.currentTime;
  const volume = (level: number) => new GainNode(context!, { gain: level });
  const [mix, beat, out] = [volume(1), volume(1 - depth / 2), volume(0)];
  const filter = new BiquadFilterNode(context!, { frequency: bright[0], Q: 1.5 });
  const bass = new BiquadFilterNode(context!, { type: 'lowshelf', frequency: 130, gain: 3 });
  const curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * grit) / Math.tanh(grit));
  mix.connect(new WaveShaperNode(context!, { curve, oversample: '2x' })).connect(beat).connect(filter).connect(bass).connect(out).connect(master);
  out.gain.setTargetAtTime(loud, now, 0.15);

  const notes = voices.map(([type, times, level, cents = 0]) => {
    const voice = new OscillatorNode(context!, { type, frequency: pitch[0] * times, detune: cents });
    voice.connect(volume(level / 2)).connect(mix);
    return { voice, times };
  });
  // A falling sawtooth starts each stroke with a thump
  const strokes = new OscillatorNode(context!, { type: swells ? 'sine' : 'sawtooth', frequency: stroke[0] });
  strokes.connect(volume(-depth / 2)).connect(beat.gain);
  const wind = new AudioBufferSourceNode(context!, { buffer: noise(), loop: true });
  const howl = volume(rush[0]);
  wind.connect(new BiquadFilterNode(context!, { type: 'bandpass', frequency: air, Q: 0.7 })).connect(howl).connect(beat);
  const parts = [...notes.map(({ voice }) => voice), strokes, wind];
  for (const part of parts) part.start();

  const steer = (power: number) => {
    const to = (param: AudioParam, value: number) => param.setTargetAtTime(value, context!.currentTime, 0.05);
    const gear = Math.min(gears - 1, Math.floor(power * gears));
    // Each gear starts lower than the last one ended
    const revs = gears > 1 ? (gear * 0.55 + (power * gears - gear)) / (gears * 0.55 + 0.45) : power;
    for (const { voice, times } of notes) to(voice.frequency, lerp(...pitch, revs) * times);
    to(filter.frequency, lerp(...bright, revs));
    to(howl.gain, lerp(...rush, power));
    to(strokes.frequency, lerp(...stroke, revs));
  };
  const stop = () => {
    out.gain.cancelScheduledValues(context!.currentTime);
    out.gain.setTargetAtTime(0, context!.currentTime, 0.06);
    for (const part of parts) part.stop(context!.currentTime + 0.5);
  };
  return { ride, steer, stop };
}

/** The engine of a ride, or silence. Call every frame. */
export function hum(ride: string | undefined, speed: number) {
  if (context?.state !== 'running') return;
  if (running?.ride !== ride) {
    running?.stop();
    running = ride ? ignite(ride) : undefined;
  }
  if (ride) running!.steer(clamp(speed / ENGINES[ride].top));
}
