export type Ramp = string[];
export type Point = [number, number];

/** The outline around everything in the foreground. */
export const INK = '#20172c';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Whether an ordered dither covers this pixel at a 0–1 density. */
export const dither = (x: number, y: number, density: number) => BAYER[(y & 3) * 4 + (x & 3)] < density * 16;

/** A repeatable 0–1 value for any numbers. */
export function hash(...values: number[]) {
  let h = 2166136261;
  for (const value of values) h = Math.imul(h ^ Math.floor(value), 16777619) ^ (h >>> 13);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

export function random(seed: number) {
  let count = 0;
  return (min = 0, max = 1) => min + hash(seed, count++) * (max - min);
}

export const mod = (value: number, by: number) => ((value % by) + by) % by;
export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const smooth = (t: number) => t * t * (3 - 2 * t);

/** Smooth 0–1 noise that repeats every `period` steps. */
export function noise(x: number, period: number, seed: number) {
  const cell = Math.floor(x);
  const a = hash(mod(cell, period), seed);
  const b = hash(mod(cell + 1, period), seed);
  return a + (b - a) * smooth(x - cell);
}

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
    x = Math.round(x);
    y = Math.round(y);
    this.ctx.fillStyle = colour;
    this.ctx.fillRect(x, y, Math.round(width), Math.round(height));
    if (!this.wraps) return this;
    if (x < 0) this.ctx.fillRect(x + this.width, y, Math.round(width), Math.round(height));
    if (x + width > this.width) this.ctx.fillRect(x - this.width, y, Math.round(width), Math.round(height));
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
    const steps = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= steps; i++) {
      this.rect(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, width, width, colour);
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

  /** A scalloped lump in flat tones, lit from the upper left. For leaves, clouds and smoke. */
  blob(cx: number, cy: number, rx: number, ry: number, ramp: Ramp, seed = 1, rough = 0.16) {
    const lumps = Math.max(6, Math.round((rx + ry) / 4));
    const spin = hash(seed) * Math.PI;
    for (let y = -Math.ceil(ry); y <= ry; y++) {
      for (let x = -Math.ceil(rx); x <= rx; x++) {
        const reach = (px: number, py: number) => Math.hypot(px / rx, py / ry) / (1 - rough + rough * Math.abs(Math.sin((Math.atan2(py / ry, px / rx) * lumps) / 2 + spin)));
        if (reach(x, y) > 1) continue;
        let tone = 0;
        while (tone < ramp.length - 1 && reach(x + rx * 0.2 * (tone + 1), y + ry * 0.24 * (tone + 1)) < 1 - tone * 0.24) tone++;
        this.dot(cx + x, cy + y, ramp[tone]);
      }
    }
    return this;
  }

  /** A flat cartoon ball: a shadow crescent, the main colour and an optional shine. */
  ball(cx: number, cy: number, rx: number, ry: number, [shade, base, shine]: Ramp) {
    for (let y = -Math.ceil(ry); y <= ry; y++) {
      for (let x = -Math.ceil(rx); x <= rx; x++) {
        if (Math.hypot(x / (rx + 0.2), y / (ry + 0.2)) > 1) continue;
        const lit = Math.hypot((x + rx * 0.22) / rx, (y + ry * 0.24) / ry) < 1;
        const shiny = shine && Math.hypot((x + rx * 0.45) / rx, (y + ry * 0.55) / ry) < 0.22;
        this.dot(cx + x, cy + y, shiny ? shine : lit ? base : shade);
      }
    }
    return this;
  }

  /** A bendy line of one colour. For arms, legs and hoses. */
  noodle([x0, y0]: Point, [bendX, bendY]: Point, [x1, y1]: Point, colour: string, width = 3) {
    for (let t = 0; t <= 1; t += 0.02) {
      const u = 1 - t;
      const x = u * u * x0 + 2 * u * t * bendX + t * t * x1;
      const y = u * u * y0 + 2 * u * t * bendY + t * t * y1;
      this.rect(x - width / 2, y - width / 2, width, width, colour);
    }
    return this;
  }

  /** Draws a piece with its own coloured edge, so pieces stay readable where they overlap. */
  part(edge: string, paint: (art: Art) => void) {
    const piece = new Art(this.width, this.height);
    paint(piece);
    return this.stamp(piece.outline(edge), 0, 0);
  }

  /** A box shaded round, darkest at the right. For trunks, towers and silos. */
  column(x: number, y: number, width: number, height: number, ramp: Ramp) {
    for (let dx = 0; dx < width; dx++) {
      const light = 1 - Math.abs((dx + 0.5) / width - 0.32) * 1.45;
      for (let dy = 0; dy < height; dy++) this.dot(x + dx, y + dy, pick(ramp, light));
    }
    return this;
  }

  /** Fills everything below a skyline. `shade` returns a 0–1 light level. */
  land(top: (x: number) => number, ramp: Ramp, shade: (x: number, depth: number, slope: number) => number) {
    for (let x = 0; x < this.width; x++) {
      const start = Math.round(top(x));
      const slope = top(x + 3) - top(x - 3);
      for (let y = Math.max(0, start); y < this.height; y++) this.dot(x, y, pick(ramp, shade(x, y - start, slope)));
    }
    return this;
  }

  stamp(art: Art, x: number, y: number) {
    x = Math.round(x);
    y = Math.round(y);
    this.ctx.drawImage(art.canvas, x, y);
    if (this.wraps && x < 0) this.ctx.drawImage(art.canvas, x + this.width, y);
    if (this.wraps && x + art.width > this.width) this.ctx.drawImage(art.canvas, x - this.width, y);
    return this;
  }

  /** Adds a one-pixel edge around everything drawn so far. */
  outline(colour: string) {
    const { data } = this.ctx.getImageData(0, 0, this.width, this.height);
    const solid = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < this.width && y < this.height && data[(y * this.width + x) * 4 + 3] > 0;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) this.dot(x, y, colour);
      }
    }
    return this;
  }
}

/** The ramp colour for a 0–1 light level, in hard steps. */
export const pick = (ramp: Ramp, light: number) => ramp[Math.round(clamp(light) * (ramp.length - 1))];

export function draw(width: number, height: number, paint: (art: Art) => void) {
  const art = new Art(width, height);
  paint(art);
  return art;
}
