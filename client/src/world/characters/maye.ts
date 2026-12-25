import type { Point } from '../pixels';
import type { Character } from './puppet';

const [NAVY, NIGHT, SILVER, STEEL, RED, WHITE, SKIN, TAN, BALL, HIDE] = ['#1d3f7a', '#0f2148', '#d5dce6', '#8b95ad', '#d02a3c', '#ffffff', '#f3c6a2', '#cf8f78', '#a4552f', '#6b2f22'];
const TEN = ['.#..###', '##..#.#', '.#..#.#', '.#..#.#', '###.###'];

export const maye: Character = {
  id: 'maye',
  name: 'Maye',
  paint(puppet) {
    const { look } = puppet.motion;
    puppet.arm(0, [-9, 18], 11, NIGHT, TAN).leg(0, [-4, 8], STEEL, NIGHT).leg(1, [4, 8], SILVER, NAVY).body(SILVER, STEEL, [0, 7, 7, 4]);
    // Shoulder pads
    puppet.body(NAVY, NIGHT, [0, 13, 9, 7], [-8, 18, 5.5, 4], [8, 18, 5.5, 4]);
    const [left, top] = puppet.at([-2.5, 17]);
    TEN.forEach((row, y) => [...row].forEach((dot, x) => dot === '#' && puppet.art.rect(left + x, top + y, 1, 1, WHITE)));
    puppet.body(SILVER, STEEL, [-1, 34, 15, 13.5], [-3, 27, 12, 9]);
    // A stripe over the top, and a streak on the side
    puppet.limb([-14, 37], [-3, 53], [11, 43], 2, RED);
    puppet.limb([-14, 32], [-9, 36], [-4, 32], 3, NAVY).limb([-13, 29], [-9, 32], [-5, 29], 2, RED);
    puppet.body(SKIN, TAN, [5 + look[0], 30, 9.5, 8.5]).face([5, 32], 4, 3.6, [4, 25]);
    const bar = (...points: Point[]) => points.slice(1).forEach((to, i) => puppet.art.line(...puppet.at(points[i]), ...puppet.at(to), RED, 2));
    bar([-3, 28], [9, 27.5], [16, 28.5]);
    bar([-3, 22.5], [9, 21.5], [15, 23]);
    bar([16, 28.5], [15, 23]);
    bar([9, 28], [9, 22]);
    puppet.arm(1, [10, 17], 11, NAVY, SKIN);
    const angle = puppet.motion.arms[1] * (Math.PI / 2);
    const [x, y] = [10 + Math.sin(angle) * 13, 17 - Math.cos(angle) * 13];
    puppet.body(BALL, HIDE, [x, y, 5.5, 3.6]).limb([x - 2, y + 1], [x, y + 1.5], [x + 2, y + 1], 1, WHITE);
  },
};
