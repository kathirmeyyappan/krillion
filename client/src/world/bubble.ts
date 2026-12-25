import { INK } from './characters';
import { draw } from './pixels';

export type Feeling = 'laugh' | 'grump';

const LAUGH = [
  '.......yyyyyyy.......',
  '.....yyyyyyyyyyy.....',
  '....yyyyyyyyyyyyy....',
  '...yyyyyyyyyyyyyyy...',
  '..yyydddyyyyydddyyy..',
  '..yydyyydyyydyyydyy..',
  '..bbyyyyyyyyyyyyybb..',
  '.bbbyyyyyyyyyyyyybbb.',
  'bbBbdddddddddddddbBbb',
  'bbbbdwwwwwwwwwwwdbbbb',
  'bbbbydwwwwwwwwwdybbbb',
  '.bb.yydddrrrdddyy.bb.',
  '....oyydrrrrrdyyo....',
  '.....ooydddddyoo.....',
  '.......ooooooo.......',
];
const TINTS: Record<string, string> = { y: '#ffd23c', o: '#f09a2a', d: '#4a2418', w: '#ffffff', r: '#f0486a', b: '#4ab4ff', B: '#c8ecff' };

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
    if (feeling === 'laugh') {
      LAUGH.forEach((row, y) => [...row].forEach((dot, x) => dot !== '.' && art.rect(7 + x, 6 + y, 1, 1, TINTS[dot])));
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
