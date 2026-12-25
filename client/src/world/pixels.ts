/** Colours from darkest to lightest. */
export type Ramp = string[];
export type Point = [number, number];

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** An ordered dither threshold, 0–1. */
export const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** A repeatable 0–1 value for any numbers. */
export function hash(...values: number[]) {
  let h = 2166136261;
  for (const value of values) h = Math.imul(h ^ Math.floor(value), 16777619) ^ (h >>> 13);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

export const mod = (value: number, by: number) => ((value % by) + by) % by;
export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Smooth 0–1 noise that repeats every `period` steps sideways. */
export function noise(x: number, y: number, period: number, seed: number) {
  const [cx, cy] = [Math.floor(x), Math.floor(y)];
  const [tx, ty] = [smooth(x - cx), smooth(y - cy)];
  const at = (dx: number, dy: number) => hash(mod(cx + dx, period), cy + dy, seed);
  return lerp(lerp(at(0, 0), at(1, 0), tx), lerp(at(0, 1), at(1, 1), tx), ty);
}

/** Layered noise, for clouds, mist and rock. */
export function fbm(x: number, y: number, period: number, seed: number, octaves = 4) {
  let [sum, size, total] = [0, 1, 0];
  for (let i = 0; i < octaves; i++) {
    sum += noise(x * 2 ** i, y * 2 ** i, period * 2 ** i, seed + i) * size;
    total += size;
    size /= 2;
  }
  return sum / total;
}

export type Rgb = [number, number, number];
export const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** A colour part way along a ramp, 0–1. */
export function along(ramp: Rgb[], t: number) {
  const at = clamp(t) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(at));
  return mix(ramp[i], ramp[i + 1], at - i);
}

/** A grey for shapes that `shade` will colour later. */
export const tone = (light: number) => {
  const level = Math.round(clamp(light) * 255);
  return `rgb(${level},${level},${level})`;
};

/** A small canvas drawn in whole pixels. With `wraps`, shapes crossing one side come back on the other. */
export class Art {
  readonly canvas = document.createElement('canvas');
  readonly ctx: CanvasRenderingContext2D;

  constructor(
    readonly width: number,
    readonly height: number,
    readonly wraps = false,
  ) {
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
  }

  rect(x: number, y: number, width: number, height: number, colour: string) {
    [x, y, width, height] = [Math.round(x), Math.round(y), Math.round(width), Math.round(height)];
    this.ctx.fillStyle = colour;
    this.ctx.fillRect(x, y, width, height);
    if (this.wraps && x < 0) this.ctx.fillRect(x + this.width, y, width, height);
    if (this.wraps && x + width > this.width) this.ctx.fillRect(x - this.width, y, width, height);
    return this;
  }

  dot(x: number, y: number, colour: string) {
    return this.rect(x, y, 1, 1, colour);
  }

  disc(cx: number, cy: number, rx: number, ry: number, colour: string) {
    for (let y = Math.ceil(-ry); y <= ry; y++) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.3)) ** 2)));
      this.rect(cx - half, cy + y, half * 2 + 1, 1, colour);
    }
    return this;
  }

  line(x0: number, y0: number, x1: number, y1: number, colour: string, width = 1) {
    const steps = Math.ceil(Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0)));
    for (let i = 0; i <= steps; i++) this.rect(lerp(x0, x1, i / steps), lerp(y0, y1, i / steps), width, width, colour);
    return this;
  }

  polygon(points: Point[], colour: string) {
    const ys = points.map(([, y]) => y);
    for (let y = Math.floor(Math.min(...ys)); y < Math.max(...ys); y++) {
      const crossings: number[] = [];
      points.forEach(([x0, y0], i) => {
        const [x1, y1] = points[(i + 1) % points.length];
        if (y0 <= y + 0.5 !== y1 <= y + 0.5) crossings.push(x0 + ((y + 0.5 - y0) / (y1 - y0)) * (x1 - x0));
      });
      crossings.sort((a, b) => a - b);
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        const left = Math.round(crossings[i]);
        this.rect(left, y, Math.max(1, Math.round(crossings[i + 1]) - left), 1, colour);
      }
    }
    return this;
  }

  /** Sets every pixel from a function that returns red, green, blue and 0–1 alpha, softened into pixel-art steps. */
  paint(at: (x: number, y: number) => [...Rgb, number], steps = 20) {
    const image = this.ctx.createImageData(this.width, this.height);
    const size = 255 / steps;
    for (let y = 0, i = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++, i += 4) {
        const colour = at(x, y);
        const nudge = bayer(x, y);
        for (let c = 0; c < 3; c++) image.data[i + c] = Math.floor(colour[c] / size + nudge) * size;
        image.data[i + 3] = (Math.floor(colour[3] * 12 + nudge) / 12) * 255;
      }
    }
    this.ctx.putImageData(image, 0, 0);
    return this;
  }

  /** Adds a one-pixel edge around everything drawn so far. */
  outline(colour: string) {
    const { data } = this.ctx.getImageData(0, 0, this.width, this.height);
    const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < this.width && y < this.height && data[(y * this.width + x) * 4 + 3] > 0;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) this.dot(x, y, colour);
      }
    }
    return this;
  }
}

export interface Look {
  ramp: Ramp;
  /** Colour of the edges that face the light. */
  rim?: string;
  /** Which way the light is. */
  sun?: Point;
  /** Air in front of the layer: its colour, and how thick it is at the top and at the bottom. */
  haze?: [colour: string, top: number, bottom: number];
}

/** Colours a layer drawn in greys: ramp, lit edges, then haze. Pixels that aren't grey glow, so they are left alone. */
export function shade(art: Art, { ramp, rim, sun = [1, -1], haze }: Look) {
  const { width, height, ctx, wraps } = art;
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  const source = data.slice();
  const colours = ramp.map(rgb);
  const edge = rim && rgb(rim);
  const air = haze && rgb(haze[0]);
  const empty = (x: number, y: number) => {
    if (wraps) x = mod(x, width);
    return y >= 0 && x >= 0 && x < width && y < height && source[(y * width + x) * 4 + 3] === 0;
  };
  for (let y = 0, i = 0; y < height; y++) {
    const thick = haze ? lerp(haze[1], haze[2], y / height) : 0;
    for (let x = 0; x < width; x++, i += 4) {
      if (!source[i + 3]) continue;
      const nudge = bayer(x, y) - 0.5;
      let colour: Rgb = [source[i], source[i + 1], source[i + 2]];
      if (colour[0] === colour[1] && colour[1] === colour[2]) {
        colour = colours[Math.round(clamp((colour[0] / 255) * (colours.length - 1) + nudge * 0.7, 0, colours.length - 1))];
        const open = edge && empty(x + sun[0] * 3, y + sun[1] * 3) && empty(x + sun[0] * 5, y + sun[1] * 5);
        if (open && empty(x + sun[0], y + sun[1])) colour = mix(colour, edge!, 0.85);
        else if (open && empty(x + sun[0] * 2, y + sun[1] * 2)) colour = mix(colour, edge!, 0.35);
      }
      if (air) colour = mix(colour, air, clamp(Math.round((thick + nudge * 0.1) * 14) / 14));
      [data[i], data[i + 1], data[i + 2]] = colour;
    }
  }
  ctx.putImageData(image, 0, 0);
  return art;
}

export function draw(width: number, height: number, paint: (art: Art) => void) {
  const art = new Art(width, height);
  paint(art);
  return art;
}
