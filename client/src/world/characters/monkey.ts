import type { Character } from './puppet';

const [FUR, DARK, FACE, WARM] = ['#8a5140', '#57303a', '#f6dcb0', '#d9a983'];

export const monkey: Character = {
  id: 'monkey',
  name: 'Monkey',
  isDefault: true,
  paint(puppet) {
    const { trick = 0 } = puppet.motion;
    if (trick) {
      const swing = Math.sin(trick * Math.PI * 10);
      const reach = Math.sin(trick * Math.PI);
      puppet.motion.arms = [0.2 + reach * (1.1 + swing * 0.6), 0.2 + reach * (1.1 - swing * 0.6)];
      puppet.motion.drag = [swing * reach, reach];
      puppet.motion.lean = swing * reach * 0.16;
    }
    const { drag, look } = puppet.motion;
    puppet.limb([-5, 7], [-24, 2 + drag[1] * 2], [-19 + drag[0] * 3, 20 + drag[1] * 3], 2, DARK).arm(0, [-5, 15], 12, DARK, WARM);
    puppet.leg(0, [-3.5, 7], DARK, DARK).leg(1, [3.5, 7], DARK, DARK).body(FUR, DARK, [0, 11, 7, 7]).body(FACE, WARM, [1.5, 10, 4, 4]);
    for (const side of [-1, 1]) puppet.body(FUR, DARK, [side * 15 + drag[0], 31 - drag[1], 5.5, 6]).body(WARM, WARM, [side * 15 + drag[0], 31 - drag[1], 2.5, 3]);
    puppet.limb([0, 39], [-2, 45], [-5 + drag[0] * 2, 46 + drag[1]], 2, FUR).limb([2, 39], [2, 46], [5 + drag[0] * 2, 47 + drag[1]], 2, FUR);
    puppet.body(FUR, DARK, [0, 29, 14, 12]).body(FACE, WARM, [-3.5 + look[0], 30, 6.5, 7], [6 + look[0], 30, 6.5, 7], [1.5 + look[0], 24, 10, 6]);
    puppet.face([1, 30], 5, 4, [1, 23]).arm(1, [5, 15], 12, FUR, FACE);
  },
};
