import { Art, hash, mod, noise, type Ramp } from './pixels';

/** What a biome sees when it draws live: the canvas, where the ground starts, and how far things have scrolled. */
export interface View {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  ground: number;
  scroll: number;
  time: number;
}

/** A strip that repeats sideways, with its bottom edge on the ground. */
export interface Layer {
  speed: number;
  art: Art;
}

export type Live = (view: View) => void;

export interface Prop {
  art: Art | ((time: number) => Art);
  /** Pixels to sink below the ground line. */
  sink?: number;
  weight?: number;
}

export interface Biome {
  name: string;
  sky: Ramp;
  /** Tints cars and characters so they sit in the scene. */
  light: [colour: string, strength: number];
  dark?: boolean;
  dust: string;
  /** Back to front. */
  backdrop: (Layer | Live)[];
  /** The road and what grows beside it. */
  ground: Art;
  /** Standing well behind the road. */
  far: Prop[];
  /** Just behind the road. */
  near: Prop[];
  /** Passing in front of the camera. */
  front: Prop[];
  /** Big one-off sights, spread evenly through the biome. */
  landmarks: Prop[];
  /** Weather and creatures, over everything but the front. */
  air?: Live;
}

export const STRIP = 640;
export const GROUND = 40;
/** Room above the ground line for grass and stones. */
export const VERGE = 8;

export const strip = (speed: number, height: number, paint: (art: Art) => void): Layer => {
  const art = new Art(STRIP, height, true);
  paint(art);
  return { speed, art };
};

/** Rolling skyline that repeats with the strip. Low detail for hills, high for crags. */
export const skyline = (base: number, height: number, bumps: number, detail: number, seed: number) => (x: number) => {
  let y = 0;
  let size = 1;
  let total = 0;
  for (let octave = 0; octave < detail; octave++) {
    const period = bumps * 2 ** octave;
    y += noise((x / STRIP) * period, period, seed + octave) * size;
    total += size;
    size *= 0.5;
  }
  return base - (y / total) * height;
};

/** A verge, a road and a near edge, in flat bands. */
export function road(paint: { verge: Ramp; road: Ramp; edge: string; seed: number; stripes?: string }) {
  const art = new Art(STRIP, GROUND + VERGE, true);
  const { verge, road, edge, seed, stripes } = paint;
  const scallop = (x: number, size: number) => Math.round(Math.abs(Math.sin((x / STRIP) * Math.PI * Math.round(STRIP / size))) * 3);
  for (let x = 0; x < STRIP; x++) {
    const top = VERGE - scallop(x, 14);
    const far = VERGE + 8 + scallop(x, 20);
    const near = VERGE + 30 - scallop(x + 7, 16);
    art.rect(x, top, 1, far - top, verge[1]).rect(x, top, 1, 2, verge[2]).rect(x, far, 1, 1, edge);
    art.rect(x, far + 1, 1, near - far, road[1]).rect(x, far + 1, 1, 3, road[0]);
    art.rect(x, near, 1, 1, edge).rect(x, near + 1, 1, 3, verge[2]).rect(x, near + 4, 1, 20, verge[1]);
  }
  for (let i = 0; i < 46; i++) {
    const [x, y, wide] = [hash(i, seed) * STRIP, VERGE + 15 + hash(i, seed, 1) * 11, 3 + hash(i, seed, 2) * 7];
    art.rect(x, y, wide, 1, road[i % 2 ? 2 : 0]);
    if (i % 5 === 0) art.rect(x + 1, y - 1, wide - 2, 1, road[2]).rect(x, y + 1, wide, 1, road[0]);
  }
  for (let i = 0; i < 40; i++) {
    const [x, y] = [hash(i, seed, 3) * STRIP, VERGE + (i % 2 ? 4 : 37)];
    art.line(x, y, x - 2, y - 3, verge[0]).line(x + 1, y, x + 1, y - 4, verge[0]).line(x + 2, y, x + 4, y - 3, verge[0]);
  }
  if (stripes) for (let x = 0; x < STRIP; x += 64) art.rect(x, VERGE + 19, 32, 3, stripes);
  return art;
}

/** Drifting specks that wrap around the screen: embers, petals, fireflies, stars. */
export function drift(
  { ctx, width, ground, scroll, time }: View,
  options: { count: number; colours: string[]; vx: number; vy: number; depth: number; size?: number; sway?: number; blink?: boolean; top?: number },
) {
  const { count, colours, vx, vy, depth, size = 1, sway = 0, blink, top = 0 } = options;
  const span = ground + 30 - top;
  for (let i = 0; i < count; i++) {
    if (blink && Math.sin(time * (1 + hash(i, 7) * 2) + i) < 0) continue;
    const pace = 0.6 + hash(i, 3) * 0.8;
    const x = mod(hash(i, 1) * width * 2 + time * vx * pace - scroll * depth * pace + Math.sin(time * pace + i) * sway, width + 20) - 10;
    const y = top + mod(hash(i, 2) * span + time * vy * pace, span);
    ctx.fillStyle = colours[i % colours.length];
    ctx.fillRect(Math.round(x), Math.round(y), size, size);
  }
}

/** Two-frame birds. */
export function birds({ ctx, width, scroll, time }: View, count: number, colour: string, y: number) {
  ctx.fillStyle = colour;
  for (let i = 0; i < count; i++) {
    const x = Math.round(mod(hash(i, 21) * width * 2 + time * (8 + i) - scroll * 0.12, width + 40) - 20);
    const top = Math.round(y + hash(i, 22) * 26 + Math.sin(time * 0.8 + i) * 3);
    const up = Math.sin(time * 7 + i * 2) > 0;
    ctx.fillRect(x, top, 1, 1);
    ctx.fillRect(x - 2, top - (up ? 1 : 0), 2, 1);
    ctx.fillRect(x + 1, top - (up ? 1 : 0), 2, 1);
    if (up) {
      ctx.fillRect(x - 3, top - 2, 1, 1);
      ctx.fillRect(x + 3, top - 2, 1, 1);
    }
  }
}

/** Slow clouds, each a pile of lit blobs. */
export const clouds = (speed: number, height: number, ramp: Ramp, count: number, size: number, seed: number) =>
  strip(speed, height, (art) => {
    for (let i = 0; i < count; i++) {
      const x = ((i + hash(i, seed) * 0.7) / count) * STRIP;
      const y = 14 + hash(i, seed, 1) * (height * 0.45);
      const scale = size * (0.6 + hash(i, seed, 2) * 0.8);
      for (let j = -2; j <= 2; j++) {
        const lift = (1 - Math.abs(j) / 2.6) * scale * 0.5;
        art.blob(x + j * scale * 0.75, y - lift * 0.6, scale * 0.62, scale * 0.3 + lift * 0.5, ramp, seed + i * 7 + j, 0.15);
      }
          }
  });
