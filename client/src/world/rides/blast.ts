import type { View } from '../biome';
import { halo } from '../light';
import { clamp, hash, mod, noise } from '../pixels';

/** Fire, from its cool edge to its white-hot middle. */
export type Heat = [edge: string, body: string, core: string, middle: string];
export const VIOLET: Heat = ['#4a14c8', '#a02cff', '#ff6bff', '#fff0ff'];
export const RED_HOT: Heat = ['#a80f0c', '#f0321a', '#ff8a1e', '#fff2b8'];

/** Seconds an explosion lasts. */
const LASTS = 0.9;

/** A tongue of fire that streams out behind, torn at the end. */
export function flame({ ctx, time }: View, x: number, y: number, long: number, thick: number, heat: Heat, seed: number) {
  if (long < 4) return;
  halo(ctx, x - long * 0.2, y, thick * 4, heat[1], 0.8);
  heat.forEach((colour, i) => {
    const size = [1, 0.8, 0.56, 0.3][i];
    ctx.fillStyle = colour;
    for (let back = 0; back < long * size; back += 3) {
      const t = back / (long * size);
      const lick = noise(back / 22 - time * 26, seed + i, 999, 7) - 0.5;
      const wide = thick * size * Math.min(1, 0.5 + t * 4) * (1 - t) ** 0.55 * (0.8 + lick * (0.5 + t));
      const sway = lick * t * thick * 0.9;
      if (wide > 0.5) ctx.fillRect(Math.round(x - back), Math.round(y + sway - wide), 3, Math.max(1, Math.round(wide * 2)));
    }
  });
  // Bits that tear off
  for (let i = 0; i < 26; i++) {
    const t = mod(time * (1.8 + hash(i, seed)) + hash(i, seed, 1), 1);
    const size = hash(i, seed, 2) < 0.3 ? 3 : 2;
    ctx.fillStyle = heat[1 + (i % 3)];
    ctx.fillRect(Math.round(x - long * (0.4 + t * 1.1)), Math.round(y + (hash(i, seed, 3) - 0.5) * thick * (1.4 + t * 2.4)), size * 3, size);
  }
}

/** The moment it all goes off, `age` seconds in. Everything is thrown out sideways. */
export function blast({ ctx, width, height }: View, x: number, y: number, age: number, heat: Heat, you: boolean) {
  if (age < 0 || age > LASTS) return;
  const t = age / LASTS;
  const out = 1 - (1 - t) ** 3;
  halo(ctx, x, y, Math.round(30 - t * 26) * 10, heat[1], 1 - t);
  // Two rings, wider than they are tall
  for (const [ring, late] of [[2, 0], [3, 0.12]] as const) {
    const wide = Math.max(0, out - late);
    ctx.fillStyle = heat[ring];
    ctx.globalAlpha = (1 - t) ** 1.5;
    for (let i = 0; i < 120; i++) {
      const angle = (i / 120) * Math.PI * 2;
      const rough = noise(i / 5, ring, 24, 3);
      const size = Math.round((1 - t) * rough * 12);
      const reach = wide * (0.86 + rough * 0.28);
      ctx.fillRect(Math.round(x + Math.cos(angle) * reach * 330), Math.round(y + Math.sin(angle) * reach * 105), size * 2, size);
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 110; i++) {
    const side = hash(i, 1) < 0.75 ? -1 : 1;
    const far = (0.15 + hash(i, 2)) * out * (side < 0 ? 420 : 170);
    const long = Math.round((1 - t) * (6 + hash(i, 3) * 26)) + 1;
    ctx.fillStyle = heat[i % 4];
    ctx.fillRect(Math.round(x + side * far - long / 2), Math.round(y + (hash(i, 4) - 0.5) * 150 * out * (0.3 + hash(i, 2))), long, hash(i, 5) < 0.3 ? 4 : 2);
  }
  if (!you || age > 0.22) return;
  ctx.globalAlpha = (1 - age / 0.22) * 0.85;
  ctx.fillStyle = heat[3];
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
}

/** Lines of light rushing past the whole screen. */
export function streaks({ ctx, width, height, time }: View, strength: number, colours: string[]) {
  if (strength <= 0) return;
  for (let i = 0; i < 60; i++) {
    const long = 60 + hash(i, 1) * 260;
    ctx.globalAlpha = clamp(strength) * (0.12 + hash(i, 2) * 0.4);
    ctx.fillStyle = colours[i % colours.length];
    ctx.fillRect(Math.round(width - mod(time * (1800 + hash(i, 3) * 2400) + hash(i, 4) * 3000, width + long)), Math.round(hash(i, 5) * height), Math.round(long), i % 7 ? 1 : 2);
  }
  ctx.globalAlpha = 1;
}
