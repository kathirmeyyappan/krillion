import type { Ramp } from '../pixels';
import { arm, eyes, FLOOR, INK, legs, X, type Character } from './character';

const HIDE: Ramp = ['#c9c3e0', '#ffffff'];
const PATCH: Ramp = ['#2a2040', '#4a3a6b'];
const HOOF: Ramp = ['#2a2040', '#4a3a6b', '#8f7cc0'];
const SNOUT: Ramp = ['#ee7a94', '#ffaebb', '#ffe0e2'];

/** A snout with a cow attached. */
export const daisy: Character = {
  id: 'daisy',
  name: 'Daisy',
  paint(art, pose) {
    const y = FLOOR - 46 + pose.dip * 1.5;
    const flick = pose.tick % 8 > 5 ? 5 : 0;
    art.part(INK, (piece) => piece.noodle([X - 10, FLOOR - 16], [X - 20, FLOOR - 12], [X - 23, FLOOR - 22 - flick], HIDE[1], 2).ball(X - 23, FLOOR - 24 - flick, 4, 4, PATCH));
    arm(art, pose, 'back', [10, 25], HIDE[1], HOOF);
    legs(art, pose, HIDE[1], HOOF, 6);
    art.part(INK, (piece) => {
      piece.ball(X, FLOOR - 21 + pose.dip, 14, 13, HIDE).ball(X - 8, FLOOR - 19 + pose.dip, 5, 6, PATCH);
      piece.ball(X + 4, FLOOR - 11 + pose.dip, 7, 4, SNOUT).rect(X, FLOOR - 8 + pose.dip, 2, 3, SNOUT[0]).rect(X + 6, FLOOR - 8 + pose.dip, 2, 3, SNOUT[0]);
    });
    for (const out of [-1, 1]) {
      art.part(INK, (piece) => piece.ball(X + 1 + out * 17, y - 13 + (flick ? out : 0), 7, 4, out < 0 ? HIDE : PATCH).rect(X - 1 + out * 17, y - 13 + (flick ? out : 0), 5, 2, SNOUT[1]));
      art.part(INK, (piece) => piece.noodle([X + 1 + out * 7, y - 20], [X + 1 + out * 13, y - 23], [X + 1 + out * 11, y - 30], '#ffe3a0', 4));
    }
    art.part(INK, (piece) => piece.ball(X + 1, y - 9, 13, 13, HIDE).ball(X - 6, y - 12, 7, 8, PATCH));
    eyes(art, X - 1, y - 12, 5, pose, '#b48cff', 2);
    art.part(INK, (piece) => piece.ball(X + 5, y + 3, 20, 11, SNOUT));
    art.disc(X + 1, y, 2, 3, '#a83258').disc(X + 14, y, 2, 3, '#a83258').noodle([X - 7, y + 7], [X + 6, y + 12], [X + 18, y + 6], '#a83258', 1);
    art.part(INK, (piece) => piece.rect(X - 6, y + 17, 15, 3, '#ff4d4d').ball(X + 2, y + 24, 5, 5, ['#d98b1f', '#ffcf3f', '#fff3b0']).rect(X + 1, y + 26, 3, 3, INK));
    arm(art, pose, 'front', [11, 25], HIDE[1], HOOF);
  },
};
