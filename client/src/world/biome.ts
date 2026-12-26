import type { Motion } from './characters';
import type { Point } from './pixels';

/** Ground pixels per kilometre. */
export const KM = 720;
/** Kilometres of real distance that a biome lasts, more or less. */
export const BIOME_KM = 7.5;
/** Kilometres of scenery painted for each biome. It goes round again and again until the biome ends. */
export const LAP_KM = 3;
/** Layers at least this near have a real border on the road. */
export const NEAR = 0.4;
/** Half the width of a border. */
export const EDGE = 160;

/** What a layer sees when it draws live, in art pixels. */
export interface View {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  /** Where the ground line is. */
  ground: number;
  /** How far the road has scrolled. */
  scroll: number;
  /** Kilometres since this lap of the biome began. Below 0 while it is still ahead. */
  into: number;
  time: number;
  /** Light that lands on the traveller. */
  rim: string;
  /** Where the marked spots of a picture are on the screen, so live things can sit on them. */
  spots: (layer: Layer, name: string) => Point[];
  /** Rounds to the finest step the screen can show, for smooth slow movement. */
  snap: (value: number) => number;
}

export type Live = (view: View) => void;

/** Where a layer goes. How it leaves for the next biome depends on its depth: see `World`. */
export interface Place {
  /** How fast it scrolls: 0 is the sky, 1 is the road, more is in front of the traveller. */
  depth: number;
  /** Stands in one place, this many kilometres into a lap, instead of stretching across all of it. */
  at?: number;
  /** Light, weather and mist. */
  air?: boolean;
  /** Pixels from the ground line to its bottom edge, or from the top of the screen when it hangs. */
  drop?: number;
  hangs?: boolean;
  /** Stands on the bottom of the screen, whatever its size. */
  sits?: boolean;
  /** Pixels per second it moves by itself. */
  wind?: number;
}

/** A painted layer, as saved by `art/paint.ts`. */
export interface Painted extends Place {
  width: number;
  height: number;
  marks: Record<string, Point[]>;
}

export interface Layer extends Place, Partial<Omit<Painted, keyof Place>> {
  image?: CanvasImageSource;
  /** A smeared copy that takes over at speed, and one of nothing but streaks for when it all flies past. */
  fast?: CanvasImageSource;
  streaks?: CanvasImageSource;
  live?: Live;
}

export interface Biome {
  name: string;
  /** Lined up by its `sun` mark. */
  sky: Layer;
  layers: Layer[];
  /** Light that lands on the traveller. */
  rim: string;
  /** What the traveller does here while waiting. `t` runs 0–1. */
  idle: (motion: Motion, t: number) => Motion;
}

export interface BiomeKind {
  id: string;
  /** For each look, a colour that stands out against its sky. The race line wears it. */
  contrast: string[];
  /** Puts the painted layers in order, with live things between them. */
  make: (look: number, art: Record<string, Layer>) => Biome;
}

export const live = (depth: number, draw: Live): Layer => ({ depth, live: draw });
export const air = (depth: number, draw: Live): Layer => ({ depth, live: draw, air: true });

function smear(image: ImageBitmap) {
  const ctx = document.createElement('canvas').getContext('2d')!;
  [ctx.canvas.width, ctx.canvas.height] = [image.width, image.height];
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 1 / 9;
  for (let i = -4; i <= 4; i++) ctx.drawImage(image, i * 4, 0);
  return createImageBitmap(ctx.canvas);
}

/** How much smaller streaks are kept. */
const STREAK = 8;
/** The average of every 128 pixels in a row. */
function streak(image: ImageBitmap) {
  let [from, to] = [0, 1].map(() => document.createElement('canvas').getContext('2d')!);
  for (const { canvas } of [from, to]) [canvas.width, canvas.height] = [Math.ceil(image.width / STREAK), image.height];
  from.imageSmoothingQuality = 'high';
  from.drawImage(image, 0, 0, from.canvas.width, image.height);
  for (const by of [1, 2, 4, 8]) {
    to.clearRect(0, 0, to.canvas.width, image.height);
    to.globalCompositeOperation = 'lighter';
    to.globalAlpha = 0.5;
    for (const x of [-by / 2, by / 2]) to.drawImage(from.canvas, x, 0);
    [from, to] = [to, from];
  }
  return from.canvas;
}

export async function load(kind: BiomeKind, look: number): Promise<Biome> {
  const folder = `art/${kind.id}-${look}`;
  const painted: Record<string, Painted> = await (await fetch(`${folder}/layers.json`)).json();
  const layers = Object.entries(painted).map(async ([name, layer]): Promise<[string, Layer]> => {
    const image = await createImageBitmap(await (await fetch(`${folder}/${name}.webp`)).blob());
    const rushes = layer.depth > NEAR && layer.depth <= 1 && layer.at === undefined;
    return [name, { ...layer, image, fast: rushes ? await smear(image) : undefined, streaks: rushes ? streak(image) : undefined }];
  });
  return kind.make(look, Object.fromEntries(await Promise.all(layers)));
}
