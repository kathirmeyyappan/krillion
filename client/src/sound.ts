import { clamp, lerp, type Point } from './world/pixels';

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

/** Samples a second in `public/sounds`, at 8 bits each. */
const RATE = 11025;
/** Each sample is held this many times, for the crunch of an old console. */
const HOLD = 4;

/** One clip in a sound. The clip has the sound's own name unless it says otherwise. */
interface Take {
  clip?: string;
  at?: number;
  loud?: number;
  /** Speed and pitch together. */
  rate?: number;
  /** How much the speed can vary each time. */
  vary?: number;
}

const SOUNDS = {
  type: [{ loud: 0.54, vary: 0.2 }],
  press: [{ loud: 0.65 }],
  swish: [{ loud: 0.98 }],
  leave: [{ loud: 0.88 }],
  thud: [{ loud: 1.15 }],
  copy: [{ loud: 0.43 }],
  wrong: [{ loud: 1.08 }],
  suggest: [{ loud: 0.3 }],
  lock: [{ loud: 0.61 }],
  pop: [{ loud: 1.29, vary: 0.15 }],
  tick: [{ loud: 0.64 }],
  count: [{ loud: 1.88 }],
  go: [{ loud: 1.23 }],
  start: [{ loud: 0.61 }],
  end: [{ loud: 0.58 }],
  row: [{ loud: 1.15, vary: 0.1 }],
  cheer: [{ loud: 0.8 }],
  aww: [{ loud: 0.46 }],
  laugh: [{ loud: 0.37, vary: 0.1 }],
  grump: [{ loud: 0.84, vary: 0.1 }],
  honk: [{ loud: 0.51 }, { loud: 0.51, at: 0.22 }],
  bang: [{ loud: 0.88, vary: 0.1 }],
  boom: [{ loud: 1.08 }],
  skid: [{ loud: 0.34 }],
  blast: [{ loud: 1.48 }],
  // Unburnt fuel going off as it slows down
  pops: [0, 0.13, 0.2, 0.36, 0.45, 0.62].map((at) => ({ clip: 'bang', at, loud: 0.39, rate: 1.5, vary: 0.4 })),
  descend: [{ loud: 0.31 }],
  beam: [{ loud: 0.43 }],
  warp: [{ loud: 1.23 }],
  ascend: [{ loud: 0.37 }],
  // The noise or tune of each character
  monkey: [{ loud: 0.48 }],
  cow: [{ loud: 1 }],
  ghost: [{ loud: 0.69 }],
  santa: [{ loud: 0.77 }],
  maye: [{ loud: 0.79 }],
  snoop: [{ loud: 0.87 }],
} satisfies Record<string, Take[]>;

export type Sound = keyof typeof SOUNDS;

/** An engine is loops that speed up. Pairs are at a standstill, and flat out. */
interface Engine {
  loops: { clip: string; rate: Point; loud: Point }[];
  /** Lower is more muffled. */
  bright: Point;
  /** How many times a second its pitch swings, and by how many cents. */
  swing?: [rate: Point, cents: Point];
}

const ENGINES: Record<string, Engine> = {
  // One huge cylinder that you can count
  tractor: { loops: [{ clip: 'tractor', rate: [0.75, 1.9], loud: [0.45, 0.8] }], bright: [1500, 5000] },
  taxi: { loops: [{ clip: 'taxi', rate: [0.55, 1.6], loud: [0.36, 0.95] }], bright: [900, 3000] },
  // Lopes along until it moves, then screams up through the gears
  racer: { loops: [{ clip: 'idle', rate: [1, 3], loud: [0.58, 0] }, { clip: 'racer', rate: [0.25, 1.35], loud: [0, 1.5] }], bright: [2500, 9000] },
  // A deep throb that loses its mind at speed
  saucer: { loops: [{ clip: 'saucer', rate: [0.8, 3], loud: [0.6, 1] }], bright: [2000, 9000], swing: [[1.5, 8], [40, 700]] },
};

const clips = new Map<string, AudioBuffer>();
async function load(name: string) {
  const file = await fetch(`sounds/${name}.wav`);
  const samples = new Uint8Array(await file.arrayBuffer()).subarray(44);
  const clip = new AudioBuffer({ length: samples.length * HOLD, sampleRate: RATE * HOLD });
  clip.getChannelData(0).forEach((_, i, channel) => (channel[i] = samples[Math.floor(i / HOLD)] / 128 - 1));
  clips.set(name, clip);
}
for (const name of ['tractor', 'taxi', 'idle', 'racer', 'saucer', ...Object.keys(SOUNDS).filter((name) => name !== 'pops')]) load(name);

/** Makes way for anything big. */
function duck(seconds: number) {
  under.gain.setTargetAtTime(0.15, context!.currentTime, 0.02);
  under.gain.setTargetAtTime(1, context!.currentTime + seconds, 0.25);
}

export function play(sound: Sound, out: AudioNode = master) {
  if (!isAwake() || muted) return;
  if (sound === 'boom' || sound === 'warp') duck(0.7);
  for (const { clip = sound, at = 0, loud = 1, rate = 1, vary = 0 } of SOUNDS[sound] as Take[]) {
    if (!clips.has(clip)) continue;
    const source = new AudioBufferSourceNode(context!, { buffer: clips.get(clip), playbackRate: rate * (1 + (Math.random() - 0.5) * vary) });
    source.connect(new GainNode(context!, { gain: loud })).connect(out);
    source.start(context!.currentTime + at);
  }
}

let crying: GainNode | undefined;
/** The noise or tune of a character when it turns up. It cuts off the last one. */
export function cry(character: string) {
  crying?.gain.setTargetAtTime(0, context!.currentTime, 0.03);
  crying = new GainNode(context!);
  crying.connect(master);
  play(character as Sound, crying);
}

let running: { ride: string; steer: (power: number, near: number) => void; stop: () => void } | undefined;

function ignite(ride: string) {
  const { loops, bright, swing = [[1, 1], [0, 0]] } = ENGINES[ride];
  const out = new GainNode(context!, { gain: 0 });
  const filter = new BiquadFilterNode(context!, { frequency: bright[0] });
  filter.connect(out).connect(under);
  const swinging = new OscillatorNode(context!, { frequency: swing[0][0] });
  const reach = new GainNode(context!, { gain: swing[1][0] });
  swinging.connect(reach);
  const parts = loops.map(({ clip, rate, loud }) => {
    const source = new AudioBufferSourceNode(context!, { buffer: clips.get(clip), loop: true, playbackRate: rate[0] });
    const volume = new GainNode(context!, { gain: loud[0] });
    reach.connect(source.detune);
    source.connect(volume).connect(filter);
    return { source, volume, rate, loud };
  });
  const sources = [swinging, ...parts.map(({ source }) => source)];
  for (const source of sources) source.start();

  const steer = (power: number, near: number) => {
    const to = (param: AudioParam, [least, most]: Point) => param.setTargetAtTime(lerp(least, most, power), context!.currentTime, 0.03);
    out.gain.setTargetAtTime(near, context!.currentTime, 0.03);
    to(filter.frequency, bright);
    to(swinging.frequency, swing[0]);
    to(reach.gain, swing[1]);
    for (const { source, volume, rate, loud } of parts) {
      to(source.playbackRate, rate);
      to(volume.gain, loud);
    }
  };
  const stop = () => {
    out.gain.cancelScheduledValues(context!.currentTime);
    out.gain.setTargetAtTime(0, context!.currentTime, 0.06);
    for (const source of sources) source.stop(context!.currentTime + 0.5);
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
