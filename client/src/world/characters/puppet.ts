import { Art, hash, lerp, type Point } from '../pixels';

export const WIDTH = 96;
export const HEIGHT = 92;
/** Where the feet touch the ground, and the middle of the body. */
export const FLOOR = 82;
export const X = 46;
export const INK = '#120d1c';

export type Mood = 'calm' | 'happy' | 'shock' | 'sad' | 'cross';

/** Everything that changes from frame to frame. A character only says how it is drawn. */
export interface Motion {
  time: number;
  trick?: number;
  mood: Mood;
  /** Above 0 is flattened, below 0 is stretched. */
  squash: number;
  /** Sideways shear. The top moves most. */
  lean: number;
  hop: number;
  /** Where the eyes and face point, -1 to 1. */
  look: Point;
  blink: boolean;
  /** Arm angles: 0 hangs down, 1 is straight out, 2 is straight up. */
  arms: Point;
  controls?: Point;
  /** Feet lifted, in pixels, and how far each is ahead. */
  feet: [lift: Point, ahead: Point];
  /** Loose parts such as ears and tails trail behind by this much. */
  drag: Point;
}

export const still: Motion = { time: 0, mood: 'calm', squash: 0, lean: 0, hop: 0, look: [0.4, 0], blink: false, arms: [0.15, 0.15], feet: [[0, 0], [0, 0]], drag: [0, 0] };

/** Draws round shapes that squash, lean and hop together. Heights are measured up from the floor. */
export class Puppet {
  readonly art = new Art(WIDTH, HEIGHT);

  readonly motion: Motion;

  constructor(motion: Motion) {
    this.motion = { ...motion };
  }

  at([x, y]: Point): Point {
    const { squash, lean, hop } = this.motion;
    return [X + x * (1 + squash * 0.8) + (lean * y * y) / 60, FLOOR - y * (1 - squash) - hop];
  }

  /** A blob with a shadow on its lower left. Shapes passed together share one outline. */
  body(colour: string, dark: string, ...balls: [x: number, y: number, rx: number, ry: number][]) {
    const { squash } = this.motion;
    const piece = new Art(WIDTH, HEIGHT);
    for (const tint of [dark, colour]) {
      for (const [x, y, rx, ry] of balls) {
        const [cx, cy] = this.at([x, y]);
        const [wide, tall] = [rx * (1 + squash * 0.8), ry * (1 - squash)];
        if (tint === dark) piece.disc(cx, cy, wide, tall, dark);
        else piece.disc(cx + wide * 0.14, cy - tall * 0.13, wide * 0.84, tall * 0.85, colour);
      }
    }
    return this.add(piece);
  }

  limb(from: Point, bend: Point, to: Point, width: number, colour: string, tip?: [size: number, colour: string]) {
    const piece = new Art(WIDTH, HEIGHT);
    const [a, b, c] = [from, bend, to].map((point) => this.at(point));
    for (let t = 0; t <= 1; t += 0.03) {
      const [x, y] = [0, 1].map((i) => lerp(lerp(a[i], b[i], t), lerp(b[i], c[i], t), t));
      piece.rect(x - width / 2, y - width / 2, width, width, colour);
    }
    if (tip) piece.disc(c[0], c[1], tip[0], tip[0], tip[1]);
    return this.add(piece);
  }

  leg(side: 0 | 1, hip: Point, colour: string, foot: string) {
    const [lift, ahead] = this.motion.feet;
    const to: Point = [hip[0] + ahead[side], 2 + lift[side]];
    return this.limb(hip, [hip[0] + ahead[side] * 0.7 + 1, (hip[1] + to[1]) / 2], to, 3, colour).body(foot, foot, [to[0] + 1.5, to[1], 3.4, 2]);
  }

  arm(side: 0 | 1, [x, y]: Point, length: number, colour: string, hand: string) {
    const angle = this.motion.arms[side] * (Math.PI / 2);
    const out = side ? 1 : -1;
    const reach = (part: number, turn: number): Point => [x + out * Math.sin(angle + turn) * length * part, y - Math.cos(angle + turn) * length * part];
    return this.limb([x, y], reach(0.6, -0.5), reach(1, 0), 3, colour, [2, hand]);
  }

  /** Two eyes and a mouth. This is where all the acting happens. */
  face([x, y]: Point, apart: number, size: number, mouth: Point) {
    const { mood, blink, look, time } = this.motion;
    const { art } = this;
    for (const side of [-1, 1]) {
      const [cx, cy] = this.at([x + side * apart + look[0] * 2, y + look[1] * 2]).map(Math.round);
      const [wide, tall] = [Math.max(1, Math.round(size * 0.5)), Math.round(size)];
      if (mood === 'shock') art.disc(cx, cy, tall, tall, INK).disc(cx, cy, tall - 1, tall - 1, '#ffffff').rect(cx + look[0], cy + look[1], 1, 1, INK);
      else if (blink && mood !== 'happy') art.rect(cx - wide, cy + 1, wide * 2 + 1, 1, INK);
      else if (mood === 'happy') art.line(cx - wide - 1, cy + 1, cx, cy - 2, INK, 2).line(cx, cy - 2, cx + wide + 1, cy + 1, INK, 2);
      else {
        art.disc(cx, cy, wide, tall, INK).rect(cx - wide + 1, cy - tall + 1, Math.max(1, wide - 1), 2, '#ffffff');
        const slope = mood === 'cross' ? side : mood === 'sad' ? -side : 0;
        if (slope) art.line(cx - wide - 1, cy - tall - 1 + slope * 1.6, cx + wide, cy - tall - 1 - slope * 1.6, INK, 2);
      }
    }
    const [mx, my] = this.at([mouth[0] + look[0] * 2, mouth[1] + look[1]]).map(Math.round);
    if (mood === 'happy') art.disc(mx, my, 3, 2, INK).rect(mx - 3, my - 2, 7, 1, INK).rect(mx - 1, my + 1, 3, 1, '#ff7d8d');
    else if (mood === 'shock') art.disc(mx, my + 1, 2, 3, INK);
    else if (mood === 'sad') {
      art.rect(mx - 2, my, 5, 1, INK).rect(mx - 3, my + 1, 2, 1, INK).rect(mx + 2, my + 1, 2, 1, INK);
      const [tx, ty] = this.at([x + apart + 3, y - 4]);
      art.rect(tx, ty + ((time * 14) % 12), 2, 3, '#9fe8ff');
    } else if (mood === 'cross') art.rect(mx - 2, my, 5, 1, INK);
    else art.dot(mx - 1, my, INK).dot(mx, my + 1, INK).dot(mx + 1, my, INK);
    return this;
  }

  /** Stops the arms short of the face. For big heads. */
  spread() {
    this.motion.arms = this.motion.arms.map((angle) => Math.min(angle, 1.4)) as Point;
    return this;
  }

  /** Bends a head drawn flat along with the body. Its bottom left corner is at `x` and `y`. */
  head(flat: Art, [x, y]: Point) {
    const { squash, lean, hop } = this.motion;
    const piece = new Art(WIDTH, HEIGHT);
    for (let row = 0; row < HEIGHT; row++) {
      const up = (FLOOR - hop - row) / (1 - squash);
      for (let column = 0; column < WIDTH; column++) {
        const [u, v] = [(column - X - (lean * up * up) / 60) / (1 + squash * 0.8) - x, flat.height - 1 - (up - y)].map(Math.round);
        if (flat.solid(u, v)) piece.dot(column, row, flat.at(u, v));
      }
    }
    return this.add(piece);
  }

  private add(piece: Art) {
    this.art.stamp(piece.outline(INK));
    return this;
  }
}

/** What someone does while waiting: mostly breathing and looking about, now and then something daft. Never a new expression, which has to mean something. */
export function idle(time: number, seed = 0, special: (motion: Motion, t: number) => Motion = sneeze): Motion {
  const breath = Math.sin(time * 3.2);
  const act = Math.floor(time / 2.4 + seed);
  const t = (time / 2.4 + seed) % 1;
  const motion: Motion = {
    ...still,
    time,
    squash: breath * 0.035,
    arms: [0.2 + breath * 0.06, 0.2 + breath * 0.06],
    look: [Math.round(Math.sin(act * 2.4 + seed) * 1.4), Math.round(Math.sin(act * 1.7) * 0.8)],
    blink: hash(Math.floor(time * 7), seed) > 0.95,
    drag: [Math.sin(time * 2) * 0.4, breath * 0.4],
  };
  return [motion, hops(motion, t), { ...motion, trick: t }, dance(motion, t), motion, special(motion, t)][act % 6];
}

function hops(motion: Motion, t: number): Motion {
  const hop = (t * 3) % 1;
  const up = hop > 0.25 && hop < 0.85 ? Math.sin(((hop - 0.25) / 0.6) * Math.PI) : 0;
  return { ...motion, hop: up * 13, squash: up ? -0.16 * up : 0.24 * Math.sin((hop < 0.25 ? hop / 0.25 : (1 - hop) / 0.15) * Math.PI), arms: [0.4 + up * 1.4, 0.4 + up * 1.4], feet: [[up * 2, up * 4], [-up * 2, up * 3]], drag: [0, hop < 0.55 ? -1.5 : 1.8] };
}

function dance(motion: Motion, t: number): Motion {
  const beat = Math.sin(t * Math.PI * 10);
  return { ...motion, lean: beat * 0.32, squash: Math.abs(beat) * 0.13 - 0.05, arms: [1.1 + beat * 0.8, 1.1 - beat * 0.8], feet: [[Math.max(0, beat) * 4, Math.max(0, -beat) * 4], [0, 0]], look: [beat, 0], drag: [-beat * 1.6, 0.5] };
}

/** For places full of pollen. */
export function sneeze(motion: Motion, t: number): Motion {
  if (t < 0.5) return { ...motion, squash: -0.2 * t, lean: -t * 0.5, look: [0, 1], arms: [0.5, 0.9] };
  const after = (t - 0.5) * 2;
  const kick = Math.exp(-after * 5) * Math.cos(after * 16);
  return { ...motion, blink: after < 0.4, squash: kick * 0.34, lean: kick * 0.55, hop: Math.max(0, kick) * 3, arms: [1.6 * (1 - after), 1.6 * (1 - after)], drag: [-kick * 2.4, kick * 2] };
}

/** For places that are far too hot. */
export function fan(motion: Motion, t: number): Motion {
  const flap = Math.sin(t * Math.PI * 22);
  return { ...motion, blink: true, squash: 0.13 + Math.sin(t * Math.PI * 14) * 0.05, lean: -0.12, look: [0, 1], arms: [0.3, 1.75 + flap * 0.3], drag: [flap, -1] };
}

/** For places that are far too cold. */
export function shiver(motion: Motion, t: number): Motion {
  const shake = Math.sin(t * Math.PI * 40);
  return { ...motion, squash: 0.12 + shake * 0.02, lean: shake * 0.045, look: [0, 1], arms: [1.25 + shake * 0.1, 1.25 - shake * 0.1], drag: [shake, 0] };
}

/** For places worth looking up at. */
export function gaze(motion: Motion, t: number): Motion {
  const rise = Math.sin(t * Math.PI);
  return { ...motion, lean: -rise * 0.12, squash: -rise * 0.06, look: [Math.sin(t * Math.PI * 2), -1], arms: [0.4 + rise * 0.3, 0.4 + rise * 0.3], drag: [0, rise] };
}

/** For places with music in the air. */
export function groove(motion: Motion, t: number): Motion {
  const beat = Math.sin(t * Math.PI * 8);
  const snap = Math.abs(beat);
  return { ...motion, blink: true, lean: beat * 0.16, squash: snap * 0.1, arms: [0.5 + snap * 0.5, 1.2 - snap * 0.6], feet: [[0, snap * 3], [0, 0]], look: [beat, snap], drag: [-beat, snap] };
}

/** A bouncy walk. */
export function walk(time: number): Motion {
  const step = time * 9;
  const swing = Math.sin(step);
  const bounce = Math.abs(Math.cos(step));
  return { ...still, time, squash: 0.07 - bounce * 0.13, lean: 0.1, hop: bounce * 2.5, arms: [0.35 + swing * 0.5, 0.35 - swing * 0.5], feet: [[Math.max(0, Math.cos(step)) * 4, Math.max(0, -Math.cos(step)) * 4], [swing * 5, -swing * 5]], look: [1, 0], blink: hash(Math.floor(time * 7)) > 0.95, drag: [-1.2, bounce * 2 - 1] };
}

export interface Character {
  id: string;
  name: string;
  /** New players can start as it. */
  isDefault: boolean;
  /** Light it gives off. */
  glow?: string;
  paint: (puppet: Puppet) => void;
}

/** One finished frame, with light catching the edges that face it. */
export function frame(character: Character, motion: Motion, rim: string) {
  const puppet = new Puppet(motion);
  character.paint(puppet);
  const { art } = puppet;
  const lit: Point[] = [];
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) if (art.solid(x, y) && !art.solid(x + 1, y - 1) && !art.solid(x + 3, y - 3)) lit.push([x, y]);
  for (const [x, y] of lit) art.dot(x, y, rim);
  return art;
}
