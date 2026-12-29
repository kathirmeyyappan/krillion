import { Art, type Point } from '../pixels';
import { eye, mouth, tear } from './features';
import type { Character, Motion } from './puppet';

const [COAT, WINE, FUR, FROST, GREY, SKIN, WARM, BLUSH, BOOT, GOLD, AMBER] = ['#d8303a', '#861a35', '#ffffff', '#dfe0ee', '#a9adca', '#f6c9a6', '#e09a80', '#e0705f', '#2a2033', '#ffcf5c', '#a86a24'];

function face(motion: Motion) {
  const art = new Art(48, 48);
  const { look, drag } = motion;
  const x = Math.round(look[0] * 1.5);
  const sway = Math.round(drag[0]);
  const strands = (colour: string, ...lines: [Point, Point, Point][]) => lines.forEach(([from, bend, to]) => art.noodle(from, bend, to, colour));
  // A long wavy beard, and hair over the ears
  art.polygon([[7, 17], [40, 17], [42, 27], [40, 36], [34 + sway, 43], [25 + sway, 48], [16 + sway, 44], [8, 37], [5, 27]], FROST);
  art.polygon([[10, 26], [38, 26], [38, 35], [32 + sway, 42], [25 + sway, 46], [18 + sway, 42], [11, 35]], FUR);
  strands(GREY, [[7, 22], [5, 30], [11, 38]], [[11, 28], [9, 36], [17 + sway, 44]], [[16, 33], [15, 38], [21 + sway, 46]], [[31, 33], [34, 38], [28 + sway, 45]], [[37, 28], [38, 36], [32 + sway, 43]], [[41, 22], [42, 30], [38, 38]], [[24, 38], [22, 41], [25 + sway, 47]]);
  // Weathered skin, lit from the right
  art.polygon([[11, 14], [37, 14], [37, 25], [33, 31], [15, 31], [11, 25]], WARM).polygon([[14, 14], [37, 14], [36, 25], [32, 30], [18, 30], [14, 24]], SKIN);
  for (const side of [-1, 1] as const) {
    const middle = 24 + x + side * 7;
    art.disc(middle + side * 2, 27, 3, 1, BLUSH).rect(middle + side * 5, 21, 1, 1, WARM).rect(middle + side * 5, 23, 1, 1, WARM);
    eye(art, middle, 21, side, motion, WARM, '#2f6fb5', FROST);
    const lift = motion.mood === 'shock' ? 2 : motion.mood === 'happy' ? 1 : 0;
    const slope = motion.mood === 'cross' ? 1.5 : motion.mood === 'sad' ? -1.5 : 0;
    // Bushy brows
    art.polygon([[middle - side * 4, 18 - lift + slope], [middle - side, 15 - lift], [middle + side * 5, 17 - lift - slope], [middle + side * 4, 19 - lift - slope], [middle - side * 3, 19 - lift + slope]], FUR);
    // Half-moon glasses, low on the nose
    art.line(middle - 4, 23, middle - 3, 25, GOLD).line(middle - 3, 25, middle + 3, 25, GOLD).line(middle + 3, 25, middle + 4, 23, GOLD);
  }
  art.rect(22 + x, 23, 5, 1, GOLD);
  // Nose, then a moustache that curls up at the ends
  art.disc(25 + x, 26, 3, 3, BLUSH).disc(26 + x, 25, 2, 2, '#f09a86').rect(27 + x, 24, 1, 1, '#ffd9c8');
  mouth(art, 25 + x, 33, motion, BLUSH);
  for (const side of [-1, 1]) {
    const at = (out: number) => 25 + x + side * out;
    art.polygon([[at(0), 28], [at(6), 28], [at(11), 31], [at(16), 28], [at(14), 33], [at(8), 35], [at(2), 32]], FUR);
    strands(GREY, [[at(2), 32], [at(8), 35], [at(14), 32]], [[at(3), 30], [at(7), 31], [at(10), 32]]);
  }
  art.rect(25 + x, 29, 1, 3, GREY);
  tear(art, 32 + x, 25, motion);
  return art;
}

export const santa: Character = {
  id: 'santa',
  name: 'Santa',
  isDefault: true,
  paint(puppet) {
    const { trick = 0 } = puppet.motion;
    if (trick) {
      const bounce = Math.sin(trick * Math.PI * 3) ** 2;
      puppet.motion.squash = bounce * 0.14;
      puppet.motion.drag = [bounce, -bounce * 2];
      puppet.motion.blink = bounce > 0.6;
      puppet.motion.arms = [0.2 + bounce * 0.6, 0.2 + bounce * 0.6];
    }
    const { drag } = puppet.motion;
    puppet.spread().arm(0, [-13, 15], 10, WINE, FUR).leg(0, [-5, 6], WINE, BOOT).leg(1, [5, 6], WINE, BOOT);
    puppet.body(COAT, WINE, [0, 13, 14.5, 11]).body(FUR, GREY, [-7, 4, 5, 2], [0, 3.5, 6, 2], [7, 4, 5, 2]);
    puppet.limb([-14, 11], [0, 5], [14, 11], 3, BOOT).body(GOLD, AMBER, [1, 8, 2.8, 2.4]).body(BOOT, BOOT, [1, 8, 0.8, 0.6]);
    puppet.limb([-2, 47], [-13, 62 + drag[1]], [-19 + drag[0] * 2, 42 - drag[1] * 2], 6, WINE);
    puppet.head(face(puppet.motion), [-24, 9]);
    puppet.body(COAT, WINE, [0, 46, 13, 7], [-4, 51, 8, 4]).body(FUR, GREY, [-19 + drag[0] * 2, 41 - drag[1] * 2, 4, 4]);
    puppet.body(FUR, GREY, [-11, 42, 5, 3], [-4, 43.5, 5, 3], [4, 43.5, 5, 3], [11, 42, 5, 3]);
    puppet.arm(1, [15, 15], 10, COAT, FUR);
  },
};
