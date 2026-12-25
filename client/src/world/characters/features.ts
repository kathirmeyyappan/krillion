import type { Art } from '../pixels';
import { INK, type Motion } from './puppet';

/** A lifelike eye and its brow. `side` is -1 for the one on the left. */
export function eye(art: Art, x: number, y: number, side: -1 | 1, { mood, blink, look }: Motion, skin: string, iris: string, brow: string, thick = 1) {
  const glance = Math.round(look[0]);
  if (mood === 'shock') art.disc(x, y, 3, 3, INK).disc(x, y, 2, 2, '#ffffff').rect(x + glance, y, 1, 1, INK);
  else if (mood === 'happy') art.rect(x - 1, y - 1, 3, 1, INK).rect(x - 2, y, 1, 1, INK).rect(x + 2, y, 1, 1, INK).rect(x - 1, y + 2, 3, 1, skin);
  else if (blink) art.rect(x - 2, y + 1, 5, 1, INK).rect(x - 1, y + 2, 3, 1, skin);
  else art.rect(x - 2, y - 1, 5, 1, INK).rect(x - 2, y, 5, 2, '#fffaf2').rect(x - 1 + glance, y, 2, 2, iris).rect(x - 1, y + 2, 3, 1, skin);
  const slope = mood === 'cross' ? side : mood === 'sad' ? -side : 0;
  const up = y - (mood === 'shock' ? 6 : mood === 'happy' ? 5 : 4);
  art.line(x - 3, up + slope * 1.4, x + 2, up - slope * 1.4, brow, thick);
}

/** A mouth, with teeth when it laughs. */
export function mouth(art: Art, x: number, y: number, { mood }: Motion, lip: string) {
  if (mood === 'happy') art.rect(x - 4, y - 1, 9, 1, INK).rect(x - 3, y, 7, 2, '#fffaf2').rect(x - 2, y + 2, 5, 1, '#c2434f');
  else if (mood === 'shock') art.disc(x, y + 1, 2, 3, INK).rect(x - 1, y + 3, 3, 1, '#c2434f');
  else if (mood === 'sad') art.rect(x - 2, y, 5, 1, INK).rect(x - 3, y + 1, 1, 1, INK).rect(x + 3, y + 1, 1, 1, INK);
  else if (mood === 'cross') art.rect(x - 3, y, 6, 1, INK);
  else art.rect(x - 2, y, 5, 1, INK).rect(x - 3, y - 1, 1, 1, INK).rect(x + 3, y - 1, 1, 1, INK).rect(x - 1, y + 1, 3, 1, lip);
}

/** Runs down from an eye when sad. */
export function tear(art: Art, x: number, y: number, { mood, time }: Motion) {
  if (mood === 'sad') art.rect(x, y + ((time * 14) % 10), 2, 3, '#9fe8ff');
}
