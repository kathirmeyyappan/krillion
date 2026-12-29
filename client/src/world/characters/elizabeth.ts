import { Art } from '../pixels';
import { INK, type Character } from './puppet';

const WHITE = '#fffcf7';
const SHADE = '#d5d2da';
const GOLD = '#ffce56';
const AMBER = '#dc8b27';

const foot = new Art(13, 6)
  .polygon([[0, 5], [4, 0], [8, 0], [12, 5], [8, 4], [6, 5], [4, 4]], GOLD)
  .line(4, 4, 5, 2, AMBER).line(8, 4, 7, 2, AMBER);

const cloak = new Art(27, 46)
  .disc(13, 14, 13, 14, SHADE)
  .rect(0, 14, 27, 18, SHADE)
  .rect(1, 32, 25, 11, SHADE)
  .disc(13, 42, 12, 3, SHADE)
  .disc(13, 14, 12, 14, WHITE)
  .rect(2, 14, 25, 17, WHITE)
  .rect(3, 31, 23, 11, WHITE)
  .disc(14, 41, 11, 3, WHITE)
  .disc(5, 42, 4, 2, WHITE)
  .disc(21, 42, 4, 2, WHITE);

export const elizabeth: Character = {
  id: 'elizabeth',
  name: 'Elizabeth',
  isDefault: false,
  paint(puppet) {
    const { art, motion } = puppet;
    motion.squash *= 0.4;
    const raise = Math.min(1, (motion.trick ?? 0) * 5, (1 - (motion.trick ?? 0)) * 5);
    if (raise) motion.arms = [0.2 + raise * 0.95, 0.2];
    const { arms, controls, feet: [lift, ahead], blink, look, mood } = motion;
    for (const side of [0, 1] as const) {
      const sign = side ? 1 : -1;
      puppet.head(foot, [sign * 10 + ahead[side] - 6, lift[side]]);
      if (controls) continue;

      const angle = (arms[side] + 0.06) * Math.PI / 2;
      const wing = new Art(33, 33);
      for (let i = 0; i <= 12; i++) {
        const x = 16 + sign * (i * Math.sin(angle) + Math.sin(i * Math.PI / 12));
        const y = 16 + i * Math.cos(angle);
        const r = 2.7 - i * i / 62;
        wing.disc(x, y, r, r, WHITE);
      }
      if (!side && raise) {
        const [x, y] = puppet.at([-13 - 12 * Math.sin(angle), 29 - 12 * Math.cos(angle)]).map(Math.round);
        const top = y - Math.round(raise * 21);
        const width = Math.round(raise * 12);
        const height = Math.round(raise * 7);
        art.rect(x - 2, top, 5, y - top + 4, INK).rect(x - 1, top, 3, y - top + 3, '#c18c57');
        art.rect(x - width - 1, top - height - 1, width * 2 + 3, height * 2 + 3, INK);
        art.rect(x - width, top - height, width * 2 + 1, height * 2 + 1, WHITE);
        if (raise > 0.7) for (const d of [-6, 0, 6]) art.rect(x + d - 1, top, 3, 3, INK);
      }
      puppet.head(wing, [sign * 13 - 16, 13]);
    }
    if (controls) puppet.limb([11, 27], [20, 24], controls, 5, SHADE);
    puppet.head(cloak, [-13, 3]);
    if (controls) {
      const wing = new Art(33, 22);
      for (let i = 0; i <= 32; i++) {
        const t = i / 32;
        const x = 5 + (controls[0] + 9) * t;
        const y = 4 + (26 - controls[1]) * t + 12 * t * (1 - t);
        const r = 3.5 - 2 * t;
        wing.disc(x, y, r, r, WHITE);
      }
      puppet.head(wing, [-14, 9]);
    }

    const [cx, y] = puppet.at([look[0], 40 + look[1] * 0.5]).map(Math.round);
    for (const x of [cx - 5, cx + 5]) {
      if (controls && mood === 'shock') {
        const tilt = Math.sign(x - cx);
        art.disc(x, y, 3, 2, '#807b79').disc(x, y, 2, 1, '#ffffff');
        art.line(x - 3, y - 1 + tilt, x + 3, y - 1 - tilt, INK).dot(x + 1, y, INK);
        continue;
      }
      if (blink) {
        art.line(x - 2, y, x + 2, y, INK);
        continue;
      }
      art.disc(x, y, 3, 3, '#807b79').disc(x, y, 2, 2, '#ffffff').dot(x, y, INK);
      for (const d of [-1, 0, 1]) art.line(x + 2 * d, y - 3, x + 3 * d, y - 4, '#807b79');
    }
    const bill = y + 7;
    art.disc(cx, bill, 6, 3, '#905422').disc(cx, bill, 5, 2, GOLD);
    art.line(cx - 2, bill + 2, cx + 2, bill + 2, AMBER);
    if (!controls && mood === 'shock') art.disc(cx, bill, 3, 1, INK);
    else art.noodle([cx - 5, bill + 1], [cx, bill - 2], [cx + 5, bill + 1], '#b77a30');
  },
};
