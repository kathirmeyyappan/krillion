import { BIOME_KM, EDGE, KM, NEAR, type Place } from '../src/world/biome';
import { Art, fbm, noise, shade, smooth, type Look, type Point, type Rgb } from '../src/world/pixels';

/** A finished layer: its picture, where it goes, and named spots for live things to sit on. */
export interface Painting extends Place {
  art: Art;
  marks: Record<string, Point[]>;
}
export type Paint = (art: Art, mark: (name: string, x: number, y: number) => void) => void;

/** Far layers repeat every this many pixels. */
export const STRIP = 1920;
/** Near layers are as long as the biome, plus a border at both ends. */
export const long = (depth: number) => (depth < NEAR ? STRIP : Math.round(BIOME_KM * KM * depth + EDGE * 2));

/** Which parts of a border belong to the next biome. Just above ground whole columns switch, so grass keeps its roots. */
const taken = (x: number, up: boolean, y: number) => {
  const t = (x / (EDGE * 2)) * 1.3 - 0.15;
  return (up ? noise(x / 6, 0, 999, 3) * 0.5 + noise(x / 34, 0, 999, 4) * 0.5 : fbm(x / 44, (y + 999) / 14, 999, 5, 3) * 1.6 - 0.3) < t;
};
/** A shoreline that curves in towards the road. */
const wet = (x: number, up: number) => up < 90 * (1 - (x / (EDGE * 2)) ** 1.6) + noise(x / 13, 0, 999, 6) * 8 - 6;

function cut(art: Art, line: number, shore: boolean) {
  for (let y = 0; y < art.height; y++) {
    for (let x = 0; x < EDGE * 2; x++) {
      const end = art.width - EDGE * 2 + x;
      if (!(shore ? wet(EDGE * 2 - x, line - y) : taken(x, y < line && y > line - 130, y - line))) art.clear(x, y);
      if (!(shore ? wet(x, line - y) : !taken(x, y < line && y > line - 130, y - line))) art.clear(end, y);
    }
  }
}

function finish(art: Art, look: Look, paint: Paint) {
  const marks: Painting['marks'] = {};
  paint(art, (name, x, y) => (marks[name] ??= []).push([Math.round(x), Math.round(y)]));
  shade(art, look);
  return { art, marks };
}

/** Paints a layer across the whole biome in greys, then colours it. `shore` is for water and lava. */
export function strip(depth: number, height: number, look: Look, paint: Paint, { shore = false, ...place }: Partial<Place> & { shore?: boolean } = {}): Painting {
  const done = finish(new Art(long(depth), height, depth < NEAR), look, paint);
  if (depth >= NEAR) cut(done.art, place.hangs ? 0 : height - (place.drop ?? 0), shore);
  return { depth, ...place, ...done };
}

/** One thing that stands in one place, `at` kilometres into the biome. */
export const prop = (depth: number, at: number, [width, height]: Point, look: Look, paint: Paint, place: Partial<Place> = {}): Painting => ({
  depth,
  at,
  ...place,
  ...finish(new Art(width, height), look, paint),
});

/** Paints one thing with colours of its own on top of a layer. `shade` leaves them alone. */
export function tinted(art: Art, look: Look, paint: (piece: Art) => void) {
  const piece = new Art(art.width, art.height);
  paint(piece);
  art.stamp(shade(piece, look, true));
}

/** The sky, with its bottom on the horizon. Its sun or moon always hangs in the same part of the screen. */
export const sky = (sun: Point, at: (x: number, y: number) => Rgb): Painting => ({
  depth: 0,
  art: new Art(1700, 760).paint((x, y) => [...at(x, y), 1], 30),
  marks: { sun: [sun] },
});

/** A rolling skyline that repeats with the strip. */
export const skyline = (base: number, height: number, bumps: number, seed: number, octaves = 3) => (x: number) =>
  base - fbm((x / STRIP) * bumps, 0.5, bumps, seed, octaves) * height;

/** Drifting mist, thickest at the bottom. */
export function mist(depth: number, height: number, colour: Rgb, thickness: number, seed: number, wind = 4, drop = 0): Painting {
  const art = new Art(STRIP, height, true).paint((x, y) => {
    const puff = fbm(x / 160, y / 34, STRIP / 160, seed, 5);
    const rise = y / height;
    return [...colour, Math.max(0, Math.min(1, (puff - 0.62 + rise * 0.55) * 2.2)) * thickness * smooth(Math.min(1, rise * 1.6)) * (0.7 + noise(x / 240, 0, STRIP / 240, seed) * 0.6)];
  });
  return { depth, art, marks: {}, wind, drop, air: true };
}
