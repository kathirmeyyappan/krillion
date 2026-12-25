import { INK } from './characters';
import { draw } from './pixels';

export type Feeling = 'love' | 'grump';

const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];

/** A speech bubble with its tail at the bottom middle, edged in someone's colour. */
export const bubble = (feeling: Feeling, colour: string) =>
  draw(34, 34, (art) => {
    const shape = (grow: number, tint: string) =>
      art
        .rect(5 - grow, 3 - grow, 24 + grow * 2, 20 + grow * 2, tint)
        .rect(3 - grow, 5 - grow, 28 + grow * 2, 16 + grow * 2, tint)
        .polygon([[12 - grow, 22], [22 + grow, 22], [17, 29 + grow]], tint);
    shape(2, INK);
    shape(1, colour);
    shape(-1, '#fff8ea');
    if (feeling === 'love') {
      HEART.forEach((row, y) => [...row].forEach((dot, x) => dot === '#' && art.rect(10 + x * 2, 7 + y * 2, 2, 2, y > 3 ? '#c81e44' : '#ff3d62')));
      art.rect(12, 9, 2, 2, '#ffc2cf');
      return;
    }
    // A knot of scribble, going nowhere
    let last = [17, 13];
    for (let i = 1; i < 70; i++) {
      const next = [17 + Math.cos(i * 0.83) * (3 + (i % 7)), 13 + Math.sin(i * 1.13) * (3 + (i % 5))];
      if (i % 2) art.line(last[0], last[1], next[0], next[1], i % 3 ? '#2a2036' : '#6b5a80');
      last = next;
    }
  }).canvas;
