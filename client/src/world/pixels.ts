/** Colours from darkest to lightest. */
export type Ramp = string[];
export type Point = [number, number];

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** An ordered dither threshold, 0–1. */
export const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** A repeatable 0–1 value for any numbers. */
export function hash(a: number, b?: number, c?: number) {
  let h = Math.imul(2166136261 ^ Math.floor(a), 16777619) ^ (2166136261 >>> 13);
  if (b !== undefined) h = Math.imul(h ^ Math.floor(b), 16777619) ^ (h >>> 13);
  if (c !== undefined) h = Math.imul(h ^ Math.floor(c), 16777619) ^ (h >>> 13);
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
  const [left, right] = [mod(cx, period), mod(cx + 1, period)];
  return lerp(lerp(hash(left, cy, seed), hash(right, cy, seed), tx), lerp(hash(left, cy + 1, seed), hash(right, cy + 1, seed), tx), ty);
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
  const level = Math.round(clamp(light) * 255).toString(16).padStart(2, '0');
  return `#${level}${level}${level}`;
};

/** Packed pixels for hex colours. */
const packed = new Map<string, number>();
function pack(colour: string) {
  let value = packed.get(colour);
  if (value === undefined) {
    const [r, g, b] = rgb(colour);
    packed.set(colour, (value = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0));
  }
  return value;
}

/** A small picture drawn in whole pixels. With `wraps`, shapes crossing one side come back on the other. */
export class Art {
  /** Red, green, blue and alpha bytes. */
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  private readonly pixels: Uint32Array;
  private baked?: HTMLCanvasElement;

  constructor(
    readonly width: number,
    readonly height: number,
    readonly wraps = false,
  ) {
    this.data = new Uint8ClampedArray(width * height * 4);
    this.pixels = new Uint32Array(this.data.buffer);
  }

  /** The finished picture. Draw nothing more after asking for it. */
  get canvas() {
    if (!this.baked) {
      this.baked = document.createElement('canvas');
      this.baked.width = this.width;
      this.baked.height = this.height;
      this.baked.getContext('2d')!.putImageData(new ImageData(this.data, this.width, this.height), 0, 0);
    }
    return this.baked;
  }

  solid(x: number, y: number) {
    if (this.wraps) x = mod(x, this.width);
    return x >= 0 && y >= 0 && x < this.width && y < this.height && this.pixels[y * this.width + x] !== 0;
  }

  rect(x: number, y: number, width: number, height: number, colour: string) {
    [x, y, width, height] = [Math.round(x), Math.round(y), Math.round(width), Math.round(height)];
    const value = pack(colour);
    for (let row = Math.max(0, y); row < Math.min(this.height, y + height); row++) {
      for (let at = x; at < x + width; at++) {
        const column = this.wraps ? mod(at, this.width) : at;
        if (column >= 0 && column < this.width) this.pixels[row * this.width + column] = value;
      }
    }
    return this;
  }

  /** Copies another picture on top. */
  stamp(art: Art, x = 0, y = 0) {
    for (let row = 0; row < art.height; row++) {
      for (let column = 0; column < art.width; column++) {
        const value = art.pixels[row * art.width + column];
        const [tx, ty] = [x + column, y + row];
        if (value && tx >= 0 && ty >= 0 && tx < this.width && ty < this.height) this.pixels[ty * this.width + tx] = value;
      }
    }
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

  /** A bendy line. For hoses, wires and ropes. */
  noodle([x0, y0]: Point, [bendX, bendY]: Point, [x1, y1]: Point, colour: string, width = 1) {
    for (let t = 0; t <= 1; t += 0.02) {
      const x = lerp(lerp(x0, bendX, t), lerp(bendX, x1, t), t);
      const y = lerp(lerp(y0, bendY, t), lerp(bendY, y1, t), t);
      this.rect(x - width / 2, y - width / 2, width, width, colour);
    }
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
    const { data } = this;
    const size = 255 / steps;
    for (let y = 0, i = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++, i += 4) {
        const colour = at(x, y);
        const nudge = bayer(x, y);
        for (let c = 0; c < 3; c++) data[i + c] = Math.floor(colour[c] / size + nudge) * size;
        data[i + 3] = (Math.floor(colour[3] * 12 + nudge) / 12) * 255;
      }
    }
    return this;
  }

  /** Adds a one-pixel edge around everything drawn so far. */
  outline(colour: string) {
    const edge: Point[] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (!this.solid(x, y) && (this.solid(x - 1, y) || this.solid(x + 1, y) || this.solid(x, y - 1) || this.solid(x, y + 1))) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) this.dot(x, y, colour);
    return this;
  }

  /** A copy smeared sideways, for scenery rushing past. */
  smeared(reach: number) {
    const copy = new Art(this.width, this.height, this.wraps);
    const span = reach * 2 + 1;
    for (let y = 0; y < this.height; y++) {
      const sum = [0, 0, 0, 0];
      const add = (x: number, sign: number) => {
        const i = (y * this.width + mod(x, this.width)) * 4;
        const alpha = this.data[i + 3] * sign;
        for (let c = 0; c < 3; c++) sum[c] += this.data[i + c] * alpha;
        sum[3] += alpha;
      };
      for (let x = -reach; x <= reach; x++) add(x, 1);
      for (let x = 0; x < this.width; x++) {
        const i = (y * this.width + x) * 4;
        if (sum[3] > 0) for (let c = 0; c < 3; c++) copy.data[i + c] = sum[c] / sum[3];
        copy.data[i + 3] = sum[3] / span;
        add(x - reach, -1);
        add(x + reach + 1, 1);
      }
    }
    return copy;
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
  const { width, height, data, wraps } = art;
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
  return art;
}

export function draw(width: number, height: number, paint: (art: Art) => void) {
  const art = new Art(width, height);
  paint(art);
  return art;
}
