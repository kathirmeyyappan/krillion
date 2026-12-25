import { INK, FLOOR, X, type Character } from './character';

const [SHEET, SHADE] = ['#ffffff', '#b9c4f5'];

/** Not scary. Floats, so the legs in a pose do nothing. */
export const boo: Character = {
  id: 'boo',
  name: 'Boo',
  paint(art, pose) {
    const y = FLOOR - 42 + pose.dip * 2;
    const wave = pose.tick % 4 > 1 ? 2 : 0;
    const raised = pose.front[1] < -25;
    art.part(INK, (piece) => {
      for (let row = -26; row < 33; row++) {
        const half = row < 0 ? Math.sqrt(1 - (row / 26.5) ** 2) * 17 : 17 + (row / 33) ** 2 * 5;
        const lean = Math.sin(row * 0.09 + pose.tick * 0.5) * 2;
        for (let x = -Math.round(half); x <= half; x++) {
          if (row > 27 + Math.sin(x * 0.55 + pose.tick * 0.9) * 4) continue;
          piece.dot(X + x + lean, y + row, x > half * 0.62 - row * 0.05 ? SHADE : SHEET);
        }
      }
    });
    art.part(INK, (piece) => piece.ball(X - 18, y + (raised ? -10 : 9) + wave, 6, 4, [SHADE, SHEET]));
    if (pose.blink) art.rect(X - 7, y - 8, 9, 2, INK).rect(X + 6, y - 10, 7, 2, INK);
    else art.disc(X - 2, y - 9, 5, 7, INK).disc(X + 11, y - 11, 3, 5, INK).disc(X - 3, y - 12, 1, 2, '#ffffff').disc(X + 10, y - 13, 1, 1, '#ffffff');
    art.rect(X - 12, y - 1, 6, 3, '#ff9ec4').rect(X + 13, y - 2, 4, 3, '#ff9ec4');
    art.part(INK, (piece) => piece.ball(X + 5, y + 4, 7, 5, ['#5b2a6e', '#5b2a6e']));
    art.part(INK, (piece) => piece.noodle([X + 6, y + 6], [X + 10, y + 16], [X + 14 + wave, y + 13], '#ff5f9e', 6));
    art.part(INK, (piece) => piece.ball(X + 21, y + (raised ? -12 : 7) - wave, 6, 4, [SHADE, SHEET]));
  },
};
