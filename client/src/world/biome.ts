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

/** A verge, a road and a near edge. */
export function road(paint: { verge: Ramp; road: Ramp; seed: number; tufts?: string[]; stripes?: string; ruts?: boolean }) {
  const art = new Art(STRIP, GROUND + VERGE, true);
  const { verge, road, seed, tufts, stripes, ruts } = paint;
  const speckle = (x: number, y: number) => noise(x / 5, STRIP / 5, seed + Math.floor(y / 2)) * 0.6 + hash(x, y, seed) * 0.3;
  for (let x = 0; x < STRIP; x++) {
    const near = 26 + Math.round(noise(x / 16, STRIP / 16, seed) * 2);
    const far = 8 + Math.round(noise(x / 20, STRIP / 20, seed + 9) * 2);
    for (let y = 0; y < GROUND; y++) {
      const inside = y >= far && y < near;
      const edge = y === far ? -0.35 : y === near ? 0.4 : 0;
      const rut = ruts && inside && Math.abs(y - 17) > 3 && Math.abs(y - 17) < 6 ? -0.3 : 0;
      const ramp = inside ? road : verge;
      const light = inside ? speckle(x, y) + edge + rut : speckle(x, y) + edge + (y < far ? 0.15 : -0.15 - (y - near) * 0.02);
      const level = Math.min(ramp.length - 1, Math.max(0, Math.round(light * (ramp.length - 1))));
      art.dot(x, VERGE + y, ramp[level]);
    }
  }
  if (stripes) for (let x = 0; x < STRIP; x += 64) art.rect(x, VERGE + 16, 30, 2, stripes);
  if (tufts) {
    for (let i = 0; i < 240; i++) {
      const x = hash(i, seed) * STRIP;
      const y = VERGE + (i % 3 ? hash(i, seed, 1) * 7 : 30 + hash(i, seed, 2) * 9);
      const tall = 2 + hash(i, seed, 3) * 4;
      const colour = tufts[Math.floor(hash(i, seed, 4) * tufts.length)];
      art.line(x, y, x + (hash(i, 5) > 0.5 ? 1 : -1), y - tall, colour);
    }
  }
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
      art.rect(x - scale * 1.9, y + scale * 0.26, scale * 3.8, 1, ramp[0]);
    }
  });
