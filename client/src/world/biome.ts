import type { Motion } from './characters';
import { Art, fbm, noise, shade, type Look, type Rgb } from './pixels';

/** What a biome sees when it draws live: the canvas, where the ground starts, and how far things have scrolled. */
export interface View {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  ground: number;
  scroll: number;
  time: number;
}

export type Live = (view: View) => void;

/** A picture that repeats sideways and scrolls at its own speed. */
export interface Layer {
  speed: number;
  art: Art;
  /** Pixels from the ground line to its bottom edge, or from the top of the screen when it hangs. */
  drop?: number;
  hangs?: boolean;
  /** A smeared copy that takes over at speed. */
  fast?: Art;
  /** Pixels per second it moves by itself. */
  wind?: number;
}

export interface Biome {
  name: string;
  /** Paints the sky for a screen size, once. */
  sky: (width: number, height: number, ground: number) => Art;
  /** Behind the traveller, back to front. */
  back: (Layer | Live)[];
  /** In front of the traveller. */
  front: (Layer | Live)[];
  /** Light that lands on the traveller. */
  rim: string;
  /** What the traveller does here while waiting. `t` runs 0–1. */
  idle: (motion: Motion, t: number) => Motion;
}

/** Biomes are painted when first needed. Each can come in several looks. */
export interface BiomeKind {
  looks: number;
  make: (look: number) => Biome;
}

export const STRIP = 960;
/** Pixels of earth under the ground line. */
export const GROUND = 46;

/** Paints a repeating layer in greys, then colours it. */
export function strip(speed: number, height: number, look: Look, paint: (art: Art) => void, rest: Partial<Layer> = {}): Layer {
  const art = new Art(STRIP, height, true);
  paint(art);
  shade(art, look);
  return { speed, art, fast: speed > 0.4 && speed <= 1 ? art.smeared(10) : undefined, ...rest };
}

/** A rolling skyline that repeats with the strip. */
export const skyline = (base: number, height: number, bumps: number, seed: number, octaves = 3) => (x: number) =>
  base - fbm((x / STRIP) * bumps, 0.5, bumps, seed, octaves) * height;

/** Drifting mist, thickest at the bottom. */
export function mist(speed: number, height: number, colour: Rgb, thickness: number, seed: number, wind = 4, drop = 0): Layer {
  const art = new Art(STRIP, height, true).paint((x, y) => {
    const puff = fbm(x / 80, y / 22, STRIP / 80, seed, 4);
    const rise = y / height;
    return [...colour, Math.max(0, Math.min(1, (puff - 0.62 + rise * 0.5) * 2.2)) * thickness * Math.min(1, rise * 2) * (0.7 + noise(x / 120, 0, STRIP / 120, seed) * 0.6)];
  });
  return { speed, art, wind, drop };
}
