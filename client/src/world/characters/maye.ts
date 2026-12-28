import { Art, type Point } from '../pixels';
import { eye, mouth, tear } from './features';
import type { Character, Motion } from './puppet';

const [NAVY, NIGHT, SHELL, SHINE, STEEL, SLATE, RED, WINE, WHITE, SKIN, WARM, DUSK, BALL, HIDE] = ['#1d3f7a', '#0f2148', '#c3cbd6', '#f4f7fb', '#8b95a8', '#59627a', '#d8283c', '#8e1730', '#ffffff', '#f0bd98', '#cf8a6c', '#8a5348', '#a4552f', '#6b2f22'];
const TEN = ['.##..####', '###..#..#', '.##..#..#', '.##..#..#', '.##..#..#', '####.####'];

function face(motion: Motion) {
  const art = new Art(48, 48);
  const x = Math.round(motion.look[0]);
  // The shell of the helmet, lit from the right
  art.polygon([[14, 2], [30, 1], [38, 6], [42, 14], [42, 20], [36, 22], [27, 40], [16, 41], [8, 37], [5, 28], [5, 14], [8, 7]], STEEL);
  art.polygon([[15, 3], [30, 2], [37, 6], [41, 14], [41, 19], [34, 21], [26, 38], [17, 39], [11, 35], [8, 26], [8, 14], [10, 8]], SHELL);
  art.polygon([[24, 3], [31, 3], [36, 7], [38, 12], [33, 9], [25, 6]], SHINE);
  // Its opening
  art.polygon([[41, 18], [24, 19], [21, 24], [22, 36], [27, 42], [41, 40]], NIGHT);
  // In the shade of the helmet, then in the light
  art.polygon([[24, 19], [40, 19], [41, 27], [40, 35], [37, 41], [30, 42], [25, 37]], WARM).polygon([[28, 21], [40, 21], [41, 28], [39, 35], [36, 40], [31, 40], [28, 34]], SKIN);
  art.rect(24, 19, 17, 2, DUSK);
  for (const side of [-1, 1] as const) eye(art, 33 + x + side * 4, 25, side, motion, WARM, '#3f6f8f', DUSK, 1);
  // Nose
  art.rect(34 + x, 25, 1, 4, WARM).rect(33 + x, 29, 4, 1, WARM).rect(34 + x, 28, 2, 1, '#ffd9ba');
  mouth(art, 34 + x, 34, motion, WARM);
  tear(art, 38 + x, 28, motion);
  // Chin strap
  art.line(21, 27, 29, 39, WHITE, 2).polygon([[27, 38], [38, 38], [37, 43], [30, 44]], WHITE).rect(29, 42, 8, 1, STEEL);
  // The minuteman on the side, trailing red
  art.polygon([[9, 13], [17, 8], [23, 11], [24, 17], [18, 18], [13, 16]], NAVY).rect(18, 12, 3, 3, WHITE).dot(19, 11, WHITE).dot(21, 13, WHITE);
  art.line(6, 15, 14, 18, RED, 2).line(7, 19, 15, 20, RED, 1).line(6, 12, 9, 13, RED);
  // Ear hole and vents
  art.disc(16, 26, 2, 2, SLATE).rect(15, 25, 2, 2, NIGHT).line(16, 4, 22, 2, SLATE);
  // Face mask
  const bar = (...points: Point[]) => {
    for (const [down, colour] of [[1, WINE], [0, RED]] as const) points.slice(1).forEach(([toX, toY], i) => art.line(points[i][0], points[i][1] + down, toX, toY + down, colour));
  };
  bar([20, 19], [27, 20], [43, 20]);
  bar([20, 28], [29, 31], [45, 31]);
  bar([25, 37], [32, 38], [44, 37]);
  art.line(43, 20, 46, 31, RED, 1).line(46, 31, 44, 38, RED, 1).line(29, 31, 32, 38, RED, 1).line(39, 31, 39, 38, RED, 1);
  return art;
}

export const maye: Character = {
  id: 'maye',
  name: 'Maye',
  isDefault: true,
  paint(puppet) {
    const { trick = 0 } = puppet.motion;
    const toss = Math.max(0, Math.min(1, (trick - 0.3) / 0.4));
    const height = 4 * toss * (1 - toss);
    if (trick) {
      puppet.motion.arms = [0.2, 0.2 + Math.min(1, trick / 0.3, (1 - trick) / 0.3)];
      puppet.motion.look = [1, -height];
    }
    puppet.spread().arm(0, [-9, 18], 11, NIGHT, WARM).leg(0, [-4, 8], STEEL, NIGHT).leg(1, [4, 8], SHELL, NAVY).body(SHELL, STEEL, [0, 7, 7, 4]);
    // Shoulder pads, with a stripe over each
    puppet.body(NAVY, NIGHT, [0, 13, 9.5, 7.5], [-8.5, 18, 6, 4], [8.5, 18, 6, 4]);
    puppet.limb([-14, 18], [-12, 21], [-8, 21.5], 1, RED).limb([14, 18], [12, 21], [8, 21.5], 1, RED);
    const [left, top] = puppet.at([-5.5, 16]);
    TEN.forEach((row, y) => [...row].forEach((dot, x) => dot === '#' && puppet.art.rect(left + x, top + y, 1, 1, WHITE)));
    puppet.head(face(puppet.motion), [-24, 10]);
    puppet.arm(1, [14, 15], 10, NAVY, SKIN);
    const angle = puppet.motion.arms[1] * (Math.PI / 2);
    const [x, y] = [14 + Math.sin(angle) * 12, 15 - Math.cos(angle) * 12 + height * 30];
    puppet.body(BALL, HIDE, [x, y, 5.5, 3.6]).limb([x - 2, y + 1], [x, y + 1.5], [x + 2, y + 1], 1, WHITE);
  },
};
