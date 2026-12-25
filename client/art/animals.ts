import { type Art, tone, type Point } from '../src/world/pixels';
import { stroke } from '../src/world/shapes';

/** Four walking legs. `step` runs 0–1 through a stride. */
function legs(art: Art, at: number[], hip: number, length: number, thick: number, step: number, light: number) {
  at.forEach((x, i) => stroke(art, [x, hip], Math.PI / 2 + Math.sin((step + [0.5, 0, 0.75, 0.25][i % 4]) * Math.PI * 2) * 0.24, length, thick, thick * 0.6, 0, i % 2 ? light : light * 0.6, i));
}

/** Antlers up. `x` is its middle. */
export function stag(art: Art, x: number, floor: number, light: number, step = 0) {
  const y = floor + 3;
  legs(art, [x - 9, x - 13, x + 9, x + 13], y - 16, 18, 3, step, light);
  art.disc(x, y - 22, 17, 8, tone(light)).disc(x + 10, y - 24, 9, 8, tone(light * 1.1));
  stroke(art, [x + 14, y - 26], -1.1, 19, 11, 5, -0.15, light * 1.1);
  art.disc(x + 24, y - 45, 6, 4, tone(light * 1.2)).disc(x + 30, y - 43, 4, 2, tone(light * 1.2));
  for (const side of [-1, 1]) {
    stroke(art, [x + 21, y - 50], -Math.PI / 2 + side * 0.75, 20, 1, 1, -side * 1.1, 1.3);
    for (const t of [6, 11]) stroke(art, [x + 21 + side * t * 0.8, y - 50 - t * 0.7], -Math.PI / 2, 8, 1, 1, side * 0.4, 1.3);
  }
}

export function elephant(art: Art, x: number, floor: number, tall: number, step: number, light = 0.4) {
  const at = (dx: number, dy: number): Point => [x + dx * tall, floor - dy * tall];
  legs(art, [-0.3, -0.38, 0.24, 0.32].map((dx) => x + dx * tall), floor - tall * 0.45, tall * 0.45, tall * 0.17, step, light);
  art.disc(...at(-0.06, 0.62), tall * 0.45, tall * 0.29, tone(light)).disc(...at(-0.08, 0.7), tall * 0.38, tall * 0.23, tone(light * 1.25));
  stroke(art, at(-0.48, 0.66), Math.PI / 2 + 0.25, tall * 0.34, 2, 1, -0.3, light);
  stroke(art, at(0.68, 0.72), Math.PI / 2 - 0.35, tall * 0.62, tall * 0.13, 3, 0.9 + Math.sin(step * Math.PI * 2) * 0.3, light * 1.2);
  art.disc(...at(0.52, 0.76), tall * 0.2, tall * 0.21, tone(light * 1.2)).disc(...at(0.36, 0.72), tall * 0.14, tall * 0.23, tone(light * 0.55)).disc(...at(0.35, 0.74), tall * 0.12, tall * 0.2, tone(light * 0.95));
  if (tall > 40) stroke(art, at(0.64, 0.6), 0.5, tall * 0.24, 3, 1, -0.9, 2);
}

export function giraffe(art: Art, x: number, floor: number, tall: number, step: number, light = 0.5) {
  const at = (dx: number, dy: number): Point => [x + dx * tall, floor - dy * tall];
  legs(art, [-0.13, -0.17, 0.11, 0.14].map((dx) => x + dx * tall), floor - tall * 0.42, tall * 0.42, tall * 0.05, step, light);
  art.disc(...at(-0.02, 0.48), tall * 0.19, tall * 0.09, tone(light)).disc(...at(0.08, 0.53), tall * 0.1, tall * 0.1, tone(light));
  const { end } = stroke(art, at(0.12, 0.54), -1.2, tall * 0.46, tall * 0.1, tall * 0.045, 0.06, light * 1.15);
  art.disc(end[0] + 2, end[1], tall * 0.045, tall * 0.03, tone(light * 1.2)).disc(end[0] + tall * 0.06, end[1] + 1, tall * 0.035, tall * 0.02, tone(light * 1.2));
  for (const dx of [-2, 1]) art.rect(end[0] + dx, end[1] - tall * 0.07, 1, tall * 0.05, tone(light));
  stroke(art, at(-0.2, 0.5), Math.PI / 2 + 0.2, tall * 0.2, 1, 1, 0, light);
}
