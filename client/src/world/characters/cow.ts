import type { Character } from './puppet';

const [HIDE, SHADE, PATCH, PINK, ROSE, HORN] = ['#f7efe2', '#bfb0bd', '#40304f', '#f5a9a6', '#c8738a', '#e9cf95'];

export const cow: Character = {
  id: 'cow',
  name: 'Cow',
  isDefault: true,
  paint(puppet) {
    const { trick = 0 } = puppet.motion;
    if (trick) {
      const flick = Math.sin(trick * Math.PI * 12) * Math.sin(trick * Math.PI);
      puppet.motion.drag = [flick, flick * 1.8];
      puppet.motion.look = [-1, 0];
    }
    const { drag, look } = puppet.motion;
    puppet.limb([-7, 12], [-18, 12], [-17 + drag[0] * 3, 3 + drag[1] * 3], 2, SHADE, [2, PATCH]).arm(0, [-7, 17], 11, SHADE, PATCH);
    puppet.leg(0, [-4, 7], SHADE, PATCH).leg(1, [4, 7], SHADE, PATCH).body(HIDE, SHADE, [0, 12, 9, 8]).body(PATCH, PATCH, [-4, 12, 2, 3]).body(PINK, ROSE, [3, 6, 4, 2]);
    for (const side of [-1, 1]) {
      puppet.limb([side * 10, 35], [side * 16, 36 + drag[1]], [side * 20 + drag[0], 31 - drag[1] * 2], 4, side < 0 ? SHADE : PATCH, [2, side < 0 ? PINK : PATCH]);
      puppet.limb([side * 6, 40], [side * 9, 42], [side * 8, 47], 3, HORN);
    }
    puppet.body(HIDE, SHADE, [0, 31, 13, 11]).body(PATCH, PATCH, [-7, 38, 5, 3]).body(PINK, ROSE, [2 + look[0], 23, 13, 6]);
    puppet.face([1, 32], 5, 4, [2, 20]);
    for (const side of [-1, 1]) {
      const [x, y] = puppet.at([2 + look[0] * 2 + side * 5, 25]);
      puppet.art.rect(x, y, 2, 2, ROSE);
    }
    puppet.body('#ffd15c', '#c98a2e', [1, 14, 2.6, 2.6]).arm(1, [7, 17], 11, HIDE, PATCH);
  },
};
