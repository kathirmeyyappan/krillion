import { Art, type Point } from '../pixels';
import { INK, type Character } from './puppet';

const WHITE = '#fffcf7';
const SHADE = '#d5d2da';
const GOLD = '#ffce56';
const AMBER = '#dc8b27';

const foot = new Art(13, 6)
  .polygon([[0, 5], [4, 0], [8, 0], [12, 5], [8, 4], [6, 5], [4, 4]], GOLD)
  .line(4, 4, 5, 2, AMBER).line(8, 4, 7, 2, AMBER);

const cloak = new Art(25, 46)
  .disc(12, 13, 12, 13, SHADE)
  .rect(0, 13, 25, 29, SHADE)
  .disc(12, 41, 12, 4, SHADE)
  .disc(13, 12, 11, 12, WHITE)
  .rect(3, 12, 22, 29, WHITE)
  .disc(13, 40, 11, 3, WHITE);

export const elizabeth: Character = {
  id: 'elizabeth',
  name: 'Elizabeth',
  paint(puppet) {
    const { art, motion } = puppet;
    const raise = Math.min(1, (motion.trick ?? 0) * 5, (1 - (motion.trick ?? 0)) * 5);
    if (raise) motion.arms = [0.2 + raise * 0.95, 0.2];
    const { arms, feet: [lift, ahead], blink, look, mood } = motion;
    for (const side of [0, 1] as const) {
      const sign = side ? 1 : -1;
      puppet.head(foot, [sign * 9 + ahead[side] - 6, lift[side]]);

      const angle = (arms[side] + 0.12) * Math.PI / 2;
      const wing = new Art(33, 33);
      for (let i = 0; i <= 12; i++) {
        const x = 16 + sign * (i * Math.sin(angle) + Math.sin(i * Math.PI / 12));
        const y = 16 + i * Math.cos(angle);
        const r = 3 - i * i / 72;
        wing.disc(x, y, r, r, side ? WHITE : SHADE);
      }
      if (!side && raise) {
        const [x, y] = puppet.at([-11 - 12 * Math.sin(angle), 28 - 12 * Math.cos(angle)]).map(Math.round);
        const top = y - Math.round(raise * 21);
        const width = Math.round(raise * 12);
        const height = Math.round(raise * 7);
        art.rect(x - 2, top, 5, y - top + 4, INK).rect(x - 1, top, 3, y - top + 3, '#c18c57');
        art.rect(x - width - 1, top - height - 1, width * 2 + 3, height * 2 + 3, INK);
        art.rect(x - width, top - height, width * 2 + 1, height * 2 + 1, WHITE);
        if (raise > 0.7) for (const d of [-6, 0, 6]) art.rect(x + d - 1, top, 3, 3, INK);
      }
      puppet.head(wing, [sign * 11 - 16, 12]);
    }
    puppet.head(cloak, [-12, 3]);

    const face = (x: number, y: number) => puppet.at([x + look[0] * 1.5, y + look[1]]).map(Math.round) as Point;
    for (const side of [-1, 1]) {
      const [x, y] = face(side * 5, 39);
      if (blink || mood === 'happy') {
        art.noodle([x - 2, y], [x, y - (blink ? 0 : 3)], [x + 2, y], INK);
        continue;
      }
      for (const d of [-1, 0, 1]) art.line(x + d * 2, y - 2, x + d * 3, y - 5, INK);
      art.disc(x, y, 3, 3, INK).disc(x, y, 2, 2, '#ffffff').dot(x + look[0], y + look[1], INK);
    }
    const [x, y] = face(0, 31);
    art.disc(x, y, 6, 3, INK).disc(x, y, 5, 2, AMBER).disc(x, y - 1, 4, 1, GOLD);
    if (mood === 'shock') art.disc(x, y, 4, 1, INK);
    else art.noodle([x - 5, y + 1], [x, y - 2], [x + 5, y + 1], INK);
  },
};
