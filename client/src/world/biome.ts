import type { Motion } from './characters';
import { Art, fbm, noise, shade, type Look, type Rgb } from './pixels';

/** What a layer sees when it draws live, in art pixels. */
export interface View {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  /** Where the ground line is. */
  ground: number;
  /** How far the road has scrolled. */
  scroll: number;
  /** Kilometres since this biome began. Below 0 while it is still ahead. */
  into: number;
  time: number;
  /** Where a column of a layer's picture is on the screen, so live things can sit on it. */
  find: (layer: Layer, column: number) => number;
  /** Rounds to the finest step the screen can show, for smooth slow movement. */
  snap: (value: number) => number;
}

export type Live = (view: View) => void;

/**
 * One depth of the scene. How it leaves for the next biome depends on its depth:
 * near layers have a real border on the road, far ones sink and rise at the horizon, and air fades.
 */
export interface Layer {
  /** How fast it scrolls: 0 is the sky, 1 is the road, more is in front of the traveller. */
  depth: number;
  /** A picture that repeats sideways. */
  art?: Art;
  /** A smeared copy that takes over at speed. */
  fast?: Art;
  /** Or something drawn live. */
  live?: Live;
  /** Light, weather and mist. */
  air?: boolean;
  /** Pixels from the ground line to its bottom edge, or from the top of the screen when it hangs. */
  drop?: number;
  hangs?: boolean;
  /** Water and lava: narrows to a shore at the border instead of breaking up. */
  shore?: boolean;
  /** Pixels per second it moves by itself. */
  wind?: number;
}

export interface Biome {
  name: string;
  /** Paints the sky for a screen size, once. */
  sky: (width: number, height: number, ground: number) => Art;
  layers: Layer[];
  /** Light that lands on the traveller. */
  rim: string;
  /** What the traveller does here while waiting. `t` runs 0–1. */
  idle: (motion: Motion, t: number) => Motion;
}

/** Biomes are painted when first needed. Each can come in several looks. */
export interface BiomeKind {
  /** For each look, a colour that stands out against its sky. The race line wears it. */
  contrast: string[];
  make: (look: number) => Biome;
}

export const STRIP = 960;
/** Pixels of earth under the ground line. */
export const GROUND = 46;

/** Paints a repeating layer in greys, then colours it. */
export function strip(depth: number, height: number, look: Look, paint: (art: Art) => void, rest: Partial<Layer> = {}): Layer {
  const art = new Art(STRIP, height, true);
  paint(art);
  shade(art, look);
  return { depth, art, fast: depth > 0.4 && depth <= 1 ? art.smeared(10) : undefined, ...rest };
}

export const live = (depth: number, draw: Live): Layer => ({ depth, live: draw });
export const air = (depth: number, draw: Live): Layer => ({ depth, live: draw, air: true });

/** A rolling skyline that repeats with the strip. */
export const skyline = (base: number, height: number, bumps: number, seed: number, octaves = 3) => (x: number) =>
  base - fbm((x / STRIP) * bumps, 0.5, bumps, seed, octaves) * height;

/** Drifting mist, thickest at the bottom. */
export function mist(depth: number, height: number, colour: Rgb, thickness: number, seed: number, wind = 4, drop = 0): Layer {
  const art = new Art(STRIP, height, true).paint((x, y) => {
    const puff = fbm(x / 80, y / 22, STRIP / 80, seed, 4);
    const rise = y / height;
    return [...colour, Math.max(0, Math.min(1, (puff - 0.62 + rise * 0.5) * 2.2)) * thickness * Math.min(1, rise * 2) * (0.7 + noise(x / 120, 0, STRIP / 120, seed) * 0.6)];
  });
  return { depth, art, wind, drop, air: true };
}
