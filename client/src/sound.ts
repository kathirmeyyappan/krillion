import { clamp, lerp, type Point } from './world/pixels';

/** Everything is made on the spot, so there is nothing to download. */
let context: AudioContext | undefined;
let master: GainNode;
/** Engines go through here, to make way for anything big. */
let under: GainNode;

let muted = localStorage.getItem('muted') === 'yes';
const LOUD = 0.42;

/** Browsers only allow sound after a press. */
function wake() {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : LOUD;
    under = context.createGain();
    under.connect(master);
    // Keeps an explosion from distorting
    master.connect(new DynamicsCompressorNode(context, { threshold: -9, knee: 6, ratio: 20, attack: 0.002, release: 0.15 })).connect(context.destination);
    // Play audio even when ringer is silenced
    if ('audioSession' in navigator) (navigator.audioSession as { type: string }).type = 'playback';
  }
  context.resume();
}
for (const press of ['pointerdown', 'pointerup', 'keydown']) addEventListener(press, wake, { capture: true });
wake();

export const isAwake = () => context!.state === 'running';
/** Once there can be sound. Some browsers allow it straight away. */
export const awake = new Promise<void>((done) => context!.addEventListener('statechange', () => isAwake() && done()));

addEventListener('click', ({ target }) => (target as Element).closest('button') && play('press'));
addEventListener('input', () => play('type'));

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

/** A throat. Its pitch and how open its mouth is each go through a list, evenly spread over the time it takes. Lower `bright` is more muffled. */
function sing(pitches: number[], mouth: number[], { at = 0, long = 0.4, loud = 0.4, shape = 'sawtooth' }: Note = {}, wobble = 0, bright = 15) {
  const start = context!.currentTime + at;
  const voice = new OscillatorNode(context!, { type: shape });
  const shiver = new OscillatorNode(context!, { frequency: 5.5 });
  const volume = new GainNode(context!, { gain: 0 });
  voice.frequency.setValueCurveAtTime(pitches, start, long);
  volume.gain.setValueCurveAtTime([0, loud, loud, loud * 0.7, 0], start, long);
  shiver.connect(new GainNode(context!, { gain: wobble })).connect(voice.detune);
  for (const [times, Q] of [[1, 3], [2.7, 6]]) {
    const vowel = new BiquadFilterNode(context!, { type: 'bandpass', Q });
    vowel.frequency.setValueCurveAtTime(mouth.map((open) => open * times), start, long);
    voice.connect(vowel).connect(volume);
  }
  const lips = new BiquadFilterNode(context!, { type: 'lowpass' });
  lips.frequency.setValueCurveAtTime(mouth.map((open) => open * bright), start, long);
  volume.connect(lips).connect(master);
  for (const part of [voice, shiver]) {
    part.start(start);
    part.stop(start + long);
  }
}

/** A note bent out of shape by another one, up to `bend` cents either way. The other one speeds up or slows down. */
function zap(from: number, to: number, [slow, fast]: Point, bend: number, { at = 0, long = 0.5, loud = 0.2, shape = 'sawtooth' }: Note = {}) {
  const start = context!.currentTime + at;
  const voice = new OscillatorNode(context!, { type: shape });
  const bender = new OscillatorNode(context!);
  for (const [{ frequency }, first, last] of [[voice, from, to], [bender, slow, fast]] as const) {
    frequency.setValueAtTime(first, start);
    frequency.exponentialRampToValueAtTime(last, start + long);
  }
  bender.connect(new GainNode(context!, { gain: bend })).connect(voice.detune);
  voice.connect(fade(start, long, loud));
  for (const part of [voice, bender]) {
    part.start(start);
    part.stop(start + long);
  }
}

function duck(seconds: number) {
  under.gain.setTargetAtTime(0.15, context!.currentTime, 0.02);
  under.gain.setTargetAtTime(1, context!.currentTime + seconds, 0.25);
}

const tune = (pitches: number[], gap: number, options: Note = {}) => pitches.forEach((pitch, i) => note(pitch, { ...options, at: (options.at ?? 0) + i * gap }));

const [C, D, E, G, A, C2, E2, G2] = [523, 587, 659, 784, 880, 1047, 1319, 1568];

const SOUNDS = {
  type: () => note(900 + Math.random() * 300, { long: 0.03, loud: 0.05 }),
  press: () => note(420, { long: 0.07, loud: 0.12, to: 620 }),
  swish: () => hiss(500, 2600, { long: 0.3, loud: 0.7 }),
  leave: () => note(520, { long: 0.18, loud: 0.25, to: 200, shape: 'sine' }),
  thud: () => note(140, { long: 0.18, loud: 0.45, to: 45, shape: 'sine' }),
  copy: () => tune([A, E2], 0.07, { long: 0.1, loud: 0.12 }),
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
    duck(1);
    hiss(3200, 60, { long: 1.8, loud: 0.7 });
    note(150, { long: 1.5, loud: 0.9, to: 26, shape: 'sine' });
    note(75, { long: 0.6, loud: 0.35, to: 30, shape: 'sawtooth' });
    for (let i = 0; i < 6; i++) note(700 + Math.random() * 1500, { at: 0.35 + i * 0.13 + Math.random() * 0.08, long: 0.09, loud: 0.07 });
  },
  honk: () => {
    for (const at of [0, 0.19]) for (const pitch of [415, 523]) note(pitch, { at, long: 0.13, loud: 0.13, shape: 'sawtooth' });
  },
  pops: () => {
    for (let i = 0; i < 7; i++) {
      const at = i * 0.09 + Math.random() * 0.05;
      hiss(1800, 200, { at, long: 0.06, loud: 0.5 });
      note(110, { at, long: 0.07, loud: 0.35, to: 45 });
    }
  },
  descend: () => zap(2400, 160, [22, 5], 500, { long: 1.3, loud: 0.12, shape: 'triangle' }),
  warp: () => {
    duck(0.6);
    for (const [at, loud] of [[0, 0.24], [0.16, 0.1], [0.32, 0.05]]) zap(3600, 50, [70, 6], 1900, { at, long: 0.8, loud });
    note(160, { long: 0.9, loud: 0.9, to: 30, shape: 'sine' });
  },
  ascend: () => zap(180, 3800, [5, 40], 600, { long: 0.9, loud: 0.12, shape: 'triangle' }),
  blast: () => {
    duck(0.35);
    hiss(9000, 140, { long: 1.1, loud: 0.7 });
    note(190, { long: 0.9, loud: 0.9, to: 27, shape: 'sine' });
    note(95, { long: 0.8, loud: 0.4, to: 32, shape: 'sawtooth' });
    note(1400, { long: 0.5, loud: 0.12, to: 90, shape: 'square' });
  },
  beam: () => {
    for (let i = 0; i < 12; i++) note(500 * 1.122 ** i, { at: i * 0.075, long: 0.16, loud: 0.12, to: 560 * 1.122 ** i, shape: 'sine' });
  },
} satisfies Record<string, () => void>;

export type Sound = keyof typeof SOUNDS;

const CRIES: Record<string, () => void> = {
  // Ooh ooh, ah ah!
  monkey: () => {
    for (const at of [0, 0.15]) sing([330, 470, 380], [380, 520, 420], { at, long: 0.13, loud: 0.45 });
    for (const at of [0.33, 0.49]) sing([520, 860, 640], [800, 1250, 950], { at, long: 0.14, loud: 0.35 });
  },
  // One flat note: "mm" with its mouth shut, then "oo"
  cow: () => {
    sing([118, 122, 122, 122, 122, 116], [200, 210, 400, 420, 400, 280], { long: 1.3, loud: 0.8 }, 0, 2.5);
    note(122, { long: 1.2, loud: 0.2, to: 116, shape: 'sine' });
  },
  ghost: () => {
    sing([300, 430, 620, 540, 330], [340, 480, 700, 600, 380], { long: 1.1, loud: 0.35, shape: 'triangle' }, 45);
    hiss(500, 900, { long: 1, loud: 0.06 });
  },
  // Ho, ho, ho!
  santa: () => {
    [150, 140, 128].forEach((pitch, i) => {
      const at = i * 0.33;
      hiss(900, 700, { at, long: 0.08, loud: 0.25 });
      sing([pitch, pitch * 1.15, pitch * 0.8], [430, 500, 400], { at: at + 0.04, long: 0.27, loud: 0.8 }, 0, 4);
    });
  },
  // Hut, hut!
  maye: () => {
    for (const at of [0, 0.3]) {
      hiss(1600, 1200, { at, long: 0.05, loud: 0.35 });
      sing([185, 200, 165], [640, 700, 620], { at: at + 0.03, long: 0.13, loud: 1.1 });
      hiss(7000, 4000, { at: at + 0.17, long: 0.04, loud: 0.4 });
    }
  },
  // A whiny synth that slides from note to note, over a slow bass
  snoop: () => {
    sing([880, 1175, 1047, 880, 784, 880].flatMap((pitch) => [pitch, pitch, pitch]), [2000, 2600, 2200], { long: 1.7, loud: 0.3 }, 22);
    [110, 110, 98, 110].forEach((pitch, i) => note(pitch, { at: [0, 0.42, 0.85, 1.28][i], long: 0.4, loud: 0.45, to: pitch * 0.97, shape: 'triangle' }));
  },
};

/** What a character says when it turns up. */
export function cry(character: string) {
  if (isAwake() && !muted) CRIES[character]();
}

export function play(sound: Sound) {
  if (context?.state === 'running' && !muted) SOUNDS[sound]();
}

/** An engine. Pairs are what it does at a standstill, and flat out. */
interface Engine {
  /** Each one's shape, its pitch as a multiple of the engine's, how loud it is, and how far out of tune. */
  voices: [shape: OscillatorType, times: number, loud: number, cents?: number][];
  pitch: Point;
  /** Lower is more muffled. */
  bright: Point;
  /** Exhaust, wind or fire: its pitch, and how loud. */
  air: number;
  rush: Point;
  /** A stroke comes once in this many cycles, so it never clashes with the pitch. Then how strong they are, and whether each one hits or swells. */
  cycles: number;
  depth: number;
  swells?: boolean;
  /** Distortion. It is also what lets small speakers play the low notes. */
  grit: number;
  loud: number;
  /** How many times a second its pitch swings, and by how many cents. */
  swing?: [rate: Point, cents: Point];
}

const ENGINES: Record<string, Engine> = {
  // One huge cylinder that you can count
  tractor: { voices: [['sine', 1, 0.5], ['sawtooth', 1, 0.7], ['square', 2, 0.35]], pitch: [34, 66], bright: [700, 1800], air: 330, rush: [0.7, 1.3], cycles: 6, depth: 1, grit: 5, loud: 0.4 },
  // A soft, even purr
  taxi: { voices: [['sine', 0.5, 0.35], ['triangle', 1, 0.7], ['sawtooth', 2, 0.35, 8], ['triangle', 3, 0.3, -7]], pitch: [72, 184], bright: [700, 1500], air: 900, rush: [0.02, 0.2], cycles: 4, depth: 0.25, grit: 1.2, loud: 0.3 },
  // Lopes along until it moves, then screams up through the gears
  racer: { voices: [['sine', 0.25, 0.9], ['sawtooth', 1, 0.5], ['sawtooth', 2, 0.4, 16], ['square', 0.5, 0.35], ['sawtooth', 5, 0.2]], pitch: [62, 440], bright: [900, 7500], air: 2400, rush: [0.02, 0.6], cycles: 4, depth: 0.6, grit: 6, loud: 0.36 },
  // A deep throb with a shimmer on top, which loses its mind at speed
  saucer: { voices: [['sine', 1, 0.8], ['triangle', 3, 0.5, 6], ['sine', 6.02, 0.4], ['sine', 9.05, 0.25]], pitch: [55, 250], bright: [2400, 6000], air: 700, rush: [0.06, 0.7], cycles: 36, depth: 0.5, swells: true, grit: 1.4, loud: 0.4, swing: [[1.5, 7], [30, 900]] },
};

let running: { ride: string; steer: (power: number, near: number) => void; stop: () => void } | undefined;

function ignite(ride: string) {
  const { voices, pitch, bright, air, rush, cycles, depth, swells, grit, loud, swing = [[1, 1], [0, 0]] } = ENGINES[ride];
  const now = context!.currentTime;
  const volume = (level: number) => new GainNode(context!, { gain: level });
  const [mix, beat, out] = [volume(1), volume(1 - depth / 2), volume(0)];
  const filter = new BiquadFilterNode(context!, { frequency: bright[0], Q: 1.5 });
  const bass = new BiquadFilterNode(context!, { type: 'lowshelf', frequency: 130, gain: 3 });
  const curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * grit) / Math.tanh(grit));
  mix.connect(new WaveShaperNode(context!, { curve, oversample: '2x' })).connect(beat).connect(filter).connect(bass).connect(out).connect(under);
  const swinging = new OscillatorNode(context!, { frequency: swing[0][0] });
  const reach = volume(swing[1][0]);
  swinging.connect(reach);

  const notes = voices.map(([type, times, level, cents = 0]) => {
    const voice = new OscillatorNode(context!, { type, frequency: pitch[0] * times, detune: cents });
    voice.connect(volume(level / 2)).connect(mix);
    reach.connect(voice.detune);
    return { voice, times };
  });
  // A falling sawtooth starts each stroke with a thump
  const strokes = new OscillatorNode(context!, { type: swells ? 'sine' : 'sawtooth', frequency: pitch[0] / cycles });
  strokes.connect(volume(-depth / 2)).connect(beat.gain);
  const wind = new AudioBufferSourceNode(context!, { buffer: noise(), loop: true });
  const howl = volume(rush[0]);
  wind.connect(new BiquadFilterNode(context!, { type: 'bandpass', frequency: air, Q: 0.7 })).connect(howl).connect(beat);
  const parts = [...notes.map(({ voice }) => voice), swinging, strokes, wind];
  for (const part of parts) part.start();

  const steer = (power: number, near: number) => {
    const to = (param: AudioParam, value: number) => param.setTargetAtTime(value, context!.currentTime, 0.03);
    to(out.gain, loud * near * lerp(0.3, 1, power));
    to(swinging.frequency, lerp(...swing[0], power));
    to(reach.gain, lerp(...swing[1], power));
    for (const { voice, times } of notes) to(voice.frequency, lerp(...pitch, power) * times);
    to(filter.frequency, lerp(...bright, power));
    to(howl.gain, lerp(...rush, power));
    to(strokes.frequency, lerp(...pitch, power) / cycles);
  };
  const stop = () => {
    out.gain.cancelScheduledValues(context!.currentTime);
    out.gain.setTargetAtTime(0, context!.currentTime, 0.06);
    for (const part of parts) part.stop(context!.currentTime + 0.5);
  };
  return { ride, steer, stop };
}

/** The engine of a ride, or silence: how hard it works and how near it is, both 0–1. Call every frame. */
export function hum(ride?: string, power = 0, near = 1) {
  if (context?.state !== 'running') return;
  if (running?.ride !== ride) {
    running?.stop();
    running = ride ? ignite(ride) : undefined;
  }
  running?.steer(clamp(power), near);
}
