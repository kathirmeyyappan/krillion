import type { Point } from '../pixels';
import type { Character } from './puppet';

const [SKIN, DEEP, HAIR, PART, BLUE, DUSK, PALE, GOLD, AMBER, JEAN, SHOE] = ['#a56a45', '#6f3f31', '#1c141d', '#5b3a34', '#3a6fd8', '#1e3a86', '#b9d2ff', '#ffd35a', '#b8792c', '#30365e', '#f4f1ff'];

export const snoop: Character = {
  id: 'snoop',
  name: 'Snoop',
  paint(puppet) {
    const { drag, look, mood, blink } = puppet.motion;
    const { art } = puppet;
    const line = (from: Point, to: Point, colour: string) => art.line(...puppet.at(from), ...puppet.at(to), colour);
    puppet.arm(0, [-7, 23], 14, DUSK, DEEP).leg(0, [-3.5, 11], JEAN, SHOE).leg(1, [3.5, 11], JEAN, SHOE);
    // A plaid shirt, open over a white one
    puppet.body(BLUE, DUSK, [0, 20, 8.5, 6], [0, 13, 8, 7]);
    for (const y of [10, 14, 18]) line([-7, y], [7, y], DUSK);
    for (const x of [-5, 5]) line([x, 21], [x, 8], PALE);
    puppet.limb([0, 23], [0, 16], [0, 8], 4, SHOE);
    // Two braids down each side
    for (const [x, end] of [[-9, 16], [-6.5, 20], [9, 16]]) {
      const tip: Point = [x * 1.35 + drag[0] * 4, end + drag[1] * 2];
      puppet.limb([x * 0.7, 48], [x * 1.45, 36], tip, 2, HAIR).body(GOLD, AMBER, [...tip, 1.3, 1.3]);
    }
    puppet.body(SKIN, DEEP, [-8.5, 36, 2, 3.5]);
    // The longest, thinnest face there is
    puppet.body(SKIN, DEEP, [0.5, 44, 8.5, 8], [1, 37, 8.5, 7], [2 + look[0], 30, 5.5, 6.5]);
    puppet.body(HAIR, HAIR, [-0.5, 49.5, 8.5, 4]);
    for (const x of [-4, 0, 4]) line([x * 1.3, 49], [x, 53], PART);
    puppet.face([1.5, 40], 4, 3.4, [2.5, 28.5]);
    const [x, y] = puppet.at([2.5 + look[0] * 2, 32]).map(Math.round);
    art.rect(x - 1, y - 6, 2, 4, DEEP).rect(x - 2, y - 2, 5, 2, DEEP);
    art.rect(x - 4, y + 1, 4, 1, HAIR).rect(x + 1, y + 1, 4, 1, HAIR).rect(x - 5, y + 2, 1, 2, HAIR).rect(x + 5, y + 2, 1, 2, HAIR);
    puppet.body(HAIR, HAIR, [2.5 + look[0] * 1.5, 24, 1.4, 2.2]);
    // Never quite awake
    if ((mood === 'calm' || mood === 'cross') && !blink) {
      for (const side of [-1, 1]) {
        const [ex, ey] = puppet.at([1.5 + side * 4 + look[0] * 2, 40]).map(Math.round);
        art.rect(ex - 2, ey - 4, 5, 9, SKIN).rect(ex - 2, ey - 2, 5, 2, DEEP).rect(ex - 2, ey, 5, 1, HAIR).rect(ex - 2, ey + 1, 5, 2, SHOE).rect(ex + look[0], ey + 1, 2, 2, HAIR);
        art.line(ex - 2, ey - 5 + (mood === 'cross' ? side : 0), ex + 2, ey - 5 - (mood === 'cross' ? side : 0), HAIR);
      }
    }
    puppet.limb([-4, 24], [0, 12], [5, 24], 1, GOLD).body(GOLD, AMBER, [0.5, 16, 2.4, 2.4]);
    puppet.arm(1, [7.5, 22], 14, BLUE, SKIN);
  },
};
