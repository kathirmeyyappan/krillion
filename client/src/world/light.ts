import type { Layer, Live } from './biome';
import { Art, hash, mod, rgb } from './pixels';

const halos = new Map<string, HTMLCanvasElement>();

/** A soft round light in pixel steps. */
export function halo(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, colour: string, strength = 1) {
  const key = `${colour}${radius}`;
  let glow = halos.get(key);
  if (!glow) {
    glow = new Art(radius * 2, radius * 2).paint((px, py) => [...rgb(colour), Math.max(0, 1 - Math.hypot(px - radius, py - radius) / radius) ** 2]).canvas;
    halos.set(key, glow);
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = strength;
  ctx.drawImage(glow, Math.round(x - radius), Math.round(y - radius));
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/** Slanting beams that slowly breathe. */
export const beams = (colour: string, strength: number, slant = 0.55): Live => ({ ctx, width, ground, time, scroll }) => {
  const [r, g, b] = rgb(colour);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const wide = 14 + hash(i, 1) * 46;
    const x = mod(hash(i, 2) * width * 1.6 - scroll * 0.25, width * 1.6 + 200) - 60;
    const glow = strength * (0.45 + 0.55 * Math.sin(time * (0.25 + hash(i, 3) * 0.3) + i * 2) ** 2);
    const fade = ctx.createLinearGradient(0, 0, 0, ground);
    fade.addColorStop(0, `rgba(${r},${g},${b},${glow})`);
    fade.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = fade;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + wide, 0);
    ctx.lineTo(x + wide * 1.4 - ground * slant, ground);
    ctx.lineTo(x - ground * slant, ground);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
};

/** Glowing specks that wander: pollen, fireflies, embers. */
export const motes = (count: number, colour: string, size: number, depth: number, rise = 3): Live => ({ ctx, width, ground, time, scroll }) => {
  for (let i = 0; i < count; i++) {
    const pace = 0.5 + hash(i, 1, size);
    const x = mod(hash(i, 2, size) * width * 2 + Math.sin(time * pace * 0.6 + i) * 16 - scroll * depth * pace, width + 40) - 20;
    const y = mod(hash(i, 3, size) * ground - time * rise * pace + Math.sin(time * pace + i * 3) * 7, ground + 20);
    const pulse = 0.35 + 0.65 * Math.sin(time * pace * 1.7 + i * 5) ** 2;
    halo(ctx, x, y, size * 5, colour, pulse * 0.55);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fffbe0';
    ctx.fillRect(Math.round(x), Math.round(y), size > 1 ? 2 : 1, size > 1 ? 2 : 1);
    ctx.globalAlpha = 1;
  }
};

/** Glows on the marked spots of a picture. Each flickers a little by itself. */
export const lights = (layer: Layer, glows: Record<string, [colour: string, radius: number]>): Live => ({ ctx, width, time, spots }) => {
  for (const [name, [colour, radius]] of Object.entries(glows)) {
    spots(layer, name).forEach(([x, y], i) => {
      if (x > -radius && x < width + radius) halo(ctx, x, y, radius, colour, 0.46 + Math.sin(time * (1.3 + hash(i, 1)) + i * 2) * 0.09);
    });
  }
};

/** Glints running down a waterfall, and the spray at its foot. */
export const falls = (layer: Layer, name: string, tall: number): Live => ({ ctx, time, spots }) => {
  ctx.fillStyle = '#ffffff';
  spots(layer, name).forEach(([x, y], i) => {
    for (let j = 0; j < 16; j++) {
      const age = mod(time * (0.5 + hash(j, i) * 0.4) + hash(i, j, 1), 1);
      ctx.globalAlpha = 0.8 * (1 - age);
      ctx.fillRect(Math.round(x - 3 + hash(j, i, 2) * 6), Math.round(y + age * tall), 1, 5);
    }
    ctx.globalAlpha = 1;
  });
};

/** Birds crossing the sky, far off. */
export const flock = (count: number, colour: string, height: number): Live => ({ ctx, width, ground, scroll, time }) => {
  ctx.fillStyle = colour;
  const lead = mod(time * 14 - scroll * 0.06, width + 400) - 150;
  for (let i = 0; i < count; i++) {
    const row = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
    const x = Math.round(lead - Math.abs(row) * 11 - hash(i) * 4);
    const y = Math.round(ground * height + row * 5 + Math.sin(time * 0.8 + i) * 2);
    const flap = Math.round(Math.sin(time * 7 + i) * 2);
    ctx.fillRect(x, y, 2, 1);
    ctx.fillRect(x - 2, y - flap, 2, 1);
    ctx.fillRect(x + 2, y - flap, 2, 1);
  }
};

/** Animals walking by. Their picture holds the frames of a stride, one above the other. `at` says where each one goes, in pixels. */
export const herd = (layer: Layer, frames: number, depth: number, at: number[], pace: number, up = 0): Live => ({ ctx, width, ground, scroll, time, snap }) => {
  const { image, width: wide = 1, height = 1 } = layer;
  const tall = height / frames;
  const around = Math.max(width, 900) + 700;
  at.forEach((from, i) => {
    const x = snap(mod(from + time * pace - scroll * depth + 300, around) - 300);
    if (x > width || x < -wide) return;
    ctx.drawImage(image!, 0, Math.floor(mod(time * 5 + i * 1.7, frames)) * tall, wide, tall, x, ground - tall - up, wide, tall);
  });
};
