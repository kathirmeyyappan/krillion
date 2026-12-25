import type { Racer } from './hud';
import type { View } from './world/biome';
import { INK } from './world/characters';
import { clamp } from './world/pixels';

const TALL = 13;
/** How many names can pile up over each other. */
const PILE = 5;

/** Writes names over heads, moving them up where they would touch. Whoever finds no room goes without, so put the important ones first. */
export function label({ ctx, width, snap }: View, heads: { actor: Racer; x: number; y: number }[]) {
  ctx.font = '16px VT323';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  const taken: [left: number, right: number, y: number][] = [];
  for (const { actor, x, y } of heads) {
    if (x < 0 || x > width) continue;
    const half = ctx.measureText(actor.name).width / 2 + 3;
    const middle = snap(clamp(x, half, width - half));
    const free = Array.from({ length: PILE }, (_, i) => snap(y - i * TALL)).find((at) => taken.every(([left, right, other]) => middle + half < left || middle - half > right || Math.abs(at - other) >= TALL));
    if (free === undefined) continue;
    taken.push([middle - half, middle + half, free]);
    ctx.strokeText(actor.name, middle, free);
    ctx.fillStyle = actor.colour;
    ctx.fillText(actor.name, middle, free);
  }
}
