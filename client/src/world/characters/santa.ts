import type { Character } from './puppet';

const [COAT, WINE, FUR, FROST, SKIN, BLUSH, BOOT, GOLD] = ['#d8303a', '#861a35', '#fff8f0', '#c3c6e2', '#f8cfae', '#e58f82', '#2a2033', '#ffcf5c'];

export const santa: Character = {
  id: 'santa',
  name: 'Santa',
  paint(puppet) {
    const { drag, look } = puppet.motion;
    puppet.arm(0, [-11, 16], 11, WINE, FUR).leg(0, [-5, 6], WINE, BOOT).leg(1, [5, 6], WINE, BOOT);
    puppet.body(COAT, WINE, [0, 13, 14.5, 11]).body(FUR, FROST, [-7, 4, 5, 2], [0, 3.5, 6, 2], [7, 4, 5, 2]);
    puppet.limb([-14, 11], [0, 5], [14, 11], 2, BOOT).body(GOLD, '#b8792c', [1, 8, 2.8, 2.4]);
    puppet.limb([-2, 44], [-12, 62 + drag[1]], [-18 + drag[0] * 2, 43 - drag[1] * 2], 5, WINE);
    puppet.body(SKIN, BLUSH, [0, 33, 13, 11]);
    puppet.body(FUR, FROST, [-10 + drag[0], 28, 4.5, 6], [10 + drag[0], 28, 4.5, 6], [-5 + drag[0], 23, 6, 5], [6 + drag[0], 23, 6, 5], [0.5 + drag[0] * 1.5, 20 + drag[1], 5.5, 5]);
    puppet.body(COAT, WINE, [0, 46, 12, 6], [-3, 50, 7, 4]).body(FUR, FROST, [-18 + drag[0] * 2, 42 - drag[1] * 2, 3.8, 3.8]);
    puppet.body(FUR, FROST, [-9, 43, 5, 2.8], [-3, 44, 5, 2.8], [4, 44, 5, 2.8], [10, 43, 5, 2.8]);
    puppet.face([1, 35], 5, 3, [1.5, 23]);
    puppet.body(FUR, FROST, [-3 + look[0] * 2, 27, 5, 2.2], [6 + look[0] * 2, 27, 5, 2.2]).body(BLUSH, '#c76a68', [1.5 + look[0] * 2, 30, 2.8, 2.4]);
    puppet.arm(1, [11, 16], 11, COAT, FUR);
  },
};
