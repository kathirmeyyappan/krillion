import { Art, type Point } from '../pixels';
import { mouth, tear } from './features';
import { INK, type Character, type Motion } from './puppet';

const [SKIN, LIT, SHADE, DEEP, HAIR, SHEEN, BLUE, DUSK, PALE, GOLD, AMBER, JEAN, SHOE, LENS, GLINT] = ['#8f5a3c', '#b87c54', '#6b3d2c', '#4a2822', '#17121a', '#4b3c44', '#3a6fd8', '#1e3a86', '#b9d2ff', '#ffd35a', '#b8792c', '#30365e', '#f4f1ff', '#0c0a12', '#7fa6d8'];

function face(motion: Motion) {
  const art = new Art(48, 48);
  const { look, mood } = motion;
  const x = Math.round(look[0] * 1.5);
  // Ears, then a long face with high cheekbones that narrows to the chin
  art.rect(13, 20, 4, 7, SHADE).rect(35, 20, 3, 7, SHADE);
  art.polygon([[17, 9], [34, 9], [37, 14], [37, 24], [34, 32], [31, 41], [28, 45], [23, 45], [20, 41], [17, 32], [14, 24], [14, 14]], SHADE);
  art.polygon([[20, 9], [34, 9], [36, 14], [36, 24], [33, 32], [30, 40], [28, 43], [24, 43], [22, 40], [20, 32], [17, 24], [17, 14]], SKIN);
  // Light on the forehead, cheekbones and chin
  art.polygon([[27, 12], [33, 13], [34, 17], [27, 17]], LIT).polygon([[29 + x, 26], [35, 24], [34, 28], [31 + x, 30]], LIT).polygon([[17 + x, 26], [21 + x, 26], [21 + x, 29], [19 + x, 28]], LIT);
  // Hollow cheeks and lines beside the mouth
  art.line(18, 30, 21, 36, SHADE).line(33, 31, 31, 36, SHADE).line(21 + x, 29, 20 + x, 33, SHADE).line(31 + x, 29, 32 + x, 33, SHADE);
  // A long broad nose
  art.polygon([[25 + x, 18], [27 + x, 18], [29 + x, 28], [23 + x, 28]], SKIN).rect(26 + x, 19, 1, 8, LIT).rect(23 + x, 28, 7, 2, SHADE).rect(25 + x, 27, 3, 2, LIT).rect(23 + x, 29, 2, 1, DEEP).rect(28 + x, 29, 2, 1, DEEP);
  // Thin moustache that runs down to a goatee
  art.rect(21 + x, 32, 11, 1, HAIR).rect(26 + x, 32, 1, 1, SHADE).line(20 + x, 33, 20 + x, 36, HAIR).line(32 + x, 33, 32 + x, 36, HAIR);
  mouth(art, 26 + x, 35, motion, '#a5584e');
  art.polygon([[24 + x, 39], [29 + x, 39], [28 + x, 46], [25 + x, 46]], HAIR).line(20 + x, 37, 23 + x, 41, HAIR).line(32 + x, 37, 29 + x, 41, HAIR);
  // Hair pulled back in rows from a middle part
  art.polygon([[14, 20], [13, 12], [17, 6], [26, 4], [34, 6], [38, 12], [37, 20], [34, 14], [26, 10], [18, 14]], HAIR);
  for (const [from, to] of [[17, 15], [20, 18], [23, 22], [29, 30], [32, 34], [35, 36]]) art.line(from, 7 + Math.abs(from - 26) / 3, to, 12 + Math.abs(from - 26) / 3, SHEEN);
  art.line(26, 4, 26, 10, SHADE);
  // Shades, which slip down his nose when he is startled
  const down = mood === 'shock' ? 6 : 0;
  if (down) for (const side of [-1, 1]) art.disc(26 + x + side * 6, 17, 3, 3, INK).disc(26 + x + side * 6, 17, 2, 2, '#ffffff').rect(26 + x + side * 6, 17, 1, 1, INK);
  const slope = mood === 'cross' ? 1 : mood === 'sad' ? -1 : 0;
  for (const side of [-1, 1]) {
    const middle = 26 + x + side * 6;
    const top = 19 + down;
    art.polygon([[middle - 5, top], [middle + 5, top], [middle + 4, top + 5], [middle + 2, top + 7], [middle - 2, top + 7], [middle - 4, top + 5]], LENS);
    art.line(middle - 2, top + 1, middle - 4, top + 4, GLINT).rect(middle, top + 1, 2, 1, SHEEN);
    art.line(middle - 3, top - 4 + slope * side - (down ? 8 : mood === 'happy' ? 1 : 0), middle + 2, top - 4 - slope * side - (down ? 8 : mood === 'happy' ? 1 : 0), HAIR, 1);
  }
  art.rect(23 + x, 19 + down, 7, 2, LENS).line(14, 20, 17 + x, 20 + down, LENS).line(36 + x, 20 + down, 37, 20, LENS);
  tear(art, 34 + x, 27, motion);
  return art;
}

export const snoop: Character = {
  id: 'snoop',
  name: 'Snoop',
  isDefault: false,
  paint(puppet) {
    const { trick = 0 } = puppet.motion;
    if (trick) {
      const sway = Math.sin(trick * Math.PI * 4);
      puppet.motion.lean = sway * 0.24;
      puppet.motion.squash = sway * sway * 0.11;
      puppet.motion.drag = [-sway * 1.5, sway * sway];
      puppet.motion.arms = [0.2, 0.2 + Math.sin(trick * Math.PI) * (0.9 + sway * 0.3)];
      puppet.motion.feet = [[0, sway * sway * 3], [0, sway * 4]];
    }
    const { drag } = puppet.motion;
    const line = (from: Point, to: Point, colour: string) => puppet.art.line(...puppet.at(from), ...puppet.at(to), colour);
    const braid = (x: number, end: number) => {
      const [tipX, tipY]: Point = [x * 1.3 + drag[0] * 4, end + drag[1] * 2];
      puppet.limb([x * 0.8, 46], [x * 1.35, 34], [tipX, tipY], 3, HAIR);
      for (let i = 0; i < 9; i++) {
        const t = i / 9;
        const across = (1 - t) ** 2 * x * 0.8 + 2 * t * (1 - t) * x * 1.35 + t * t * tipX;
        line([across - 1, 46 + (tipY - 46) * t], [across + 1, 45 + (tipY - 46) * t], SHEEN);
      }
      puppet.body(GOLD, AMBER, [tipX, tipY, 1.4, 1.2]);
    };
    puppet.spread().arm(0, [-9, 17], 12, DUSK, SHADE).leg(0, [-3.5, 10], JEAN, SHOE).leg(1, [3.5, 10], JEAN, SHOE);
    // A plaid shirt, open over a white one
    puppet.body(BLUE, DUSK, [0, 18, 9, 5.5], [0, 12, 8, 7]);
    for (const y of [9, 13, 17]) line([-7, y], [7, y], DUSK);
    for (const x of [-5, 5]) line([x, 19], [x, 7], PALE);
    puppet.limb([0, 21], [0, 15], [0, 7], 4, SHOE);
    for (const [x, end] of [[-12, 12], [-9, 9], [11, 12]]) braid(x, end);
    puppet.head(face(puppet.motion), [-25, 10]);
    puppet.limb([-6, 18], [0, 4], [7, 18], 1, GOLD).body(GOLD, AMBER, [0.5, 10, 2.4, 2.4]);
    puppet.arm(1, [11, 17], 12, BLUE, SKIN);
  },
};
