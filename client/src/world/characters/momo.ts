import type { Ramp } from '../pixels';
import { arm, eyes, FLOOR, INK, legs, X, type Character } from './character';

const FUR: Ramp = ['#7a3f26', '#b0622f', '#dc9450'];
const FACE: Ramp = ['#eba66b', '#ffd79a', '#fff0cc'];

/** Satellite-dish ears, knuckles on the floor, nothing behind the eyes. */
export const momo: Character = {
  id: 'momo',
  name: 'Momo',
  paint(art, pose) {
    const y = FLOOR - 38 + pose.dip * 1.5;
    const sway = Math.sin((pose.tick / 6) * Math.PI) * 4;
    const low = pose.legs === 'stand' ? 5 : 0;
    art.part(INK, (piece) => piece.noodle([X - 6, FLOOR - 12], [X - 34, FLOOR - 4], [X - 27 + sway, FLOOR - 32], FUR[1]).noodle([X - 27 + sway, FLOOR - 32], [X - 24 + sway, FLOOR - 42], [X - 18 + sway, FLOOR - 34], FUR[1]));
    arm(art, { ...pose, back: [pose.back[0] - 2, pose.back[1] + low] }, 'back', [6, 22], FUR[1], FACE);
    legs(art, pose, FUR[1], FACE, 4);
    art.part(INK, (piece) => piece.ball(X, FLOOR - 17 + pose.dip, 9, 9, FUR).ball(X + 2, FLOOR - 16 + pose.dip, 6, 6, [FACE[1], FACE[1]]));
    for (const [dx, size] of [[-19, 10], [22, 9]]) art.part(INK, (piece) => piece.ball(X + dx, y - 8, size, size, FUR).ball(X + dx, y - 7, size - 4, size - 4, [FACE[0], FACE[0]]));
    art.part(INK, (piece) => {
      piece.ball(X + 1, y - 7, 14, 13, FUR).noodle([X, y - 19], [X - 4, y - 26], [X - 7, y - 24], FUR[1], 2).noodle([X + 2, y - 19], [X + 3, y - 28], [X + 7, y - 28], FUR[1], 2);
    });
    art.part(INK, (piece) => piece.ball(X + 5, y + 4, 18, 9, FACE));
    eyes(art, X - 1, y - 8, 7, pose, undefined, 2);
    art.rect(X + 6, y - 1, 2, 2, INK).rect(X + 11, y - 1, 2, 2, INK);
    art.part(INK, (piece) => piece.ball(X + 6, y + 6, 11, 4, ['#7a2036', '#7a2036']).rect(X - 5, y + 1, 23, 4, 'transparent'));
    art.rect(X - 3, y + 5, 19, 1, INK).rect(X + 1, y + 6, 4, 3, '#ffffff').rect(X + 7, y + 6, 4, 2, '#ffffff');
    art.part(INK, (piece) => piece.rect(X + 11, y + 8, 5, 5 + (pose.tick % 4 > 1 ? 2 : 0), '#ff6f8b'));
    arm(art, { ...pose, front: [pose.front[0] + 3, pose.front[1] + low] }, 'front', [7, 22], FUR[1], FACE);
  },
};
