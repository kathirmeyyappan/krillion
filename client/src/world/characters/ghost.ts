import { Art } from '../pixels';
import { FLOOR, HEIGHT, INK, WIDTH, X, type Character } from './puppet';

const [SHEET, SHADE] = ['#f2f7ff', '#a9b6e8'];

/** Floats, so its feet do nothing. */
export const ghost: Character = {
  id: 'ghost',
  name: 'Ghost',
  isDefault: true,
  glow: '#8fb4ff',
  paint(puppet) {
    const { trick = 0 } = puppet.motion;
    if (trick) {
      const rise = Math.sin(trick * Math.PI);
      puppet.motion.hop += 14 * rise;
      puppet.motion.arms = [0.2 + rise * 1.5, 0.2 + rise * 1.5];
      puppet.motion.lean = Math.sin(trick * Math.PI * 2) * 0.32;
    }
    const { time, drag, squash, lean, hop } = puppet.motion;
    const bob = 5 + Math.sin(time * 2.6) * 2;
    puppet.motion.hop += bob;
    puppet.arm(0, [-11, 21], 8, SHADE, SHADE);
    const sheet = new Art(WIDTH, HEIGHT);
    for (let y = 44; y > -3; y -= 0.5) {
      const half = (y > 28 ? Math.sqrt(1 - ((y - 28) / 16.5) ** 2) * 13.5 : 13.5 + ((28 - y) / 28) ** 2 * 4) * (1 + squash * 0.8);
      const trail = ((28 - Math.min(28, y)) / 28) ** 2 * (Math.sin(time * 4 + y * 0.15) * 2 + drag[0] * 4);
      for (let x = -half; x <= half; x++) {
        if (y < 3 + Math.sin(x * 0.7 + time * 6) * 2.6) continue;
        sheet.dot(X + x + trail + (lean * y * y) / 60, FLOOR - y * (1 - squash) - hop - bob, x < -half * 0.55 + (28 - y) * 0.06 ? SHADE : SHEET);
      }
    }
    puppet.art.stamp(sheet.outline(INK));
    puppet.face([2, 30], 5, 5, [2, 22]).arm(1, [11, 21], 8, SHEET, SHEET);
  },
};
