import { Art } from '../pixels';
import { frame, FLOOR, INK, still, WIDTH, X, type Character } from './puppet';

const SIZE = 44;

/** A character's head in a badge edged with the player's colour. */
export function icon(character: Character, colour: string) {
  const whole = frame(character, still, '#ffffff');
  const art = new Art(SIZE, SIZE);
  const middle = (SIZE - 1) / 2;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const away = Math.hypot(x - middle, y - middle);
      if (away > 22) continue;
      const [px, py] = [X - 21 + x, FLOOR - 53 + y];
      const i = (py * WIDTH + px) * 4;
      if (away > 18.6) art.dot(x, y, colour);
      else if (away > 17.6) art.dot(x, y, INK);
      else if (whole.solid(px, py)) art.dot(x, y, `#${[0, 1, 2].map((c) => whole.data[i + c].toString(16).padStart(2, '0')).join('')}`);
      else art.dot(x, y, '#34325a');
    }
  }
  return art;
}
