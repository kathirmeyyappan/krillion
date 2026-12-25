import { Art, INK, type Point, type Ramp } from '../pixels';

export const WIDTH = 92;
export const HEIGHT = 96;
/** Where the feet touch the ground, and the middle of the body. */
export const FLOOR = 90;
export const X = 42;

export interface Pose {
  /** Pixels the upper body sinks, for breathing and landing. */
  dip: number;
  /** Hands, relative to the middle of the body at the ground. */
  back: Point;
  front: Point;
  legs: 'stand' | 'jump' | 'none';
  blink?: boolean;
  /** Frame of small loops: tails, hems and smells. */
  tick: number;
}

export interface Character {
  id: string;
  name: string;
  paint: (art: Art, pose: Pose) => void;
}

export const idle = (tick: number): Pose => ({
  dip: [0, 0, 1, 2, 2, 1][tick % 6],
  back: [-15, -9],
  front: [15, -9],
  legs: 'stand',
  blink: tick % 20 === 7,
  tick,
});

export const jumping = (tick: number): Pose => ({ dip: -5, back: [-22, -36 + (tick % 2) * 3], front: [24, -38 + ((tick + 1) % 2) * 3], legs: 'jump', tick });
export const driving = (tick: number): Pose => ({ dip: tick % 2, back: [18, -18], front: [21, -16], legs: 'none', tick });

/** One finished frame. */
export function frame(character: Character, pose: Pose) {
  const art = new Art(WIDTH, HEIGHT);
  character.paint(art, pose);
  return art;
}

/** Noodle legs in clown shoes. */
export function legs(art: Art, pose: Pose, colour: string, shoe: Ramp, apart = 5) {
  if (pose.legs === 'none') return;
  const jump = pose.legs === 'jump';
  for (const side of [-1, 1]) {
    const hip: Point = [X + side * (apart - 1), FLOOR - 13 + pose.dip];
    const foot: Point = [X + side * (apart + (jump ? 6 : 0)), FLOOR - 4 - (jump ? 3 - side * 2 : 0)];
    art.part(INK, (piece) => piece.noodle(hip, [hip[0] + side * (3 + pose.dip), (hip[1] + foot[1]) / 2], foot, colour));
    art.part(INK, (piece) => piece.ball(foot[0] + 2, foot[1] + 1, 5, 3, shoe).rect(foot[0] - 3, foot[1] + 3, 11, 1, shoe[0]));
  }
}

/** A noodle arm with a mitten. `shoulder` is how far the arm starts from the middle of the body and above the ground. */
export function arm(art: Art, pose: Pose, side: 'back' | 'front', [wide, high]: Point, sleeve: string, hand: Ramp) {
  const out = side === 'back' ? -1 : 1;
  const from: Point = [X + out * wide, FLOOR - high + pose.dip];
  const to: Point = [X + pose[side][0], FLOOR + pose[side][1] + pose.dip];
  const bend: Point = [(from[0] + to[0]) / 2 + out * 5, (from[1] + to[1]) / 2 + 3];
  art.part(INK, (piece) => piece.noodle(from, bend, to, sleeve));
  art.part(INK, (piece) => piece.ball(to[0], to[1], 4, 4, hand).rect(to[0] - out * 3 - 1, to[1] - 5, 2, 3, hand[1]));
}

/** Two boiled eggs that touch, looking ahead. */
export function eyes(art: Art, x: number, y: number, size: number, pose: Pose, lid?: string, pupil = 3) {
  for (const [cx, r, look] of [[x, size, 0.4], [x + size * 1.8, size * 0.85, 0.3]]) {
    art.part(INK, (piece) => piece.ball(cx, y, r, r, pose.blink ? [lid ?? INK, lid ?? INK] : ['#c9d3ea', '#ffffff']));
    if (pose.blink) art.rect(cx - r + 1, y + 1, r * 2 - 1, 1, INK);
    else {
      art.rect(cx + r * look - 1, y - 1, pupil, pupil, INK);
      if (lid) for (let row = -Math.round(r); row < -r * 0.35; row++) {
        const half = Math.round(Math.sqrt(r * r - row * row));
        art.rect(cx - half, y + row, half * 2 + 1, 1, lid);
      }
    }
  }
}
export { INK };
