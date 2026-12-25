import { driving, FLOOR, frame, X, type Character } from '../characters';
import { Art, INK, type Ramp } from '../pixels';

export const WIDTH = 170;
export const HEIGHT = 136;
/** Where the wheels touch the road. */
export const ROAD = 130;

const RUST: Ramp = ['#7d4226', '#b8693a', '#e39a5c'];

function wheel(art: Art, cx: number, radius: number, turn: number) {
  const cy = ROAD - radius;
  art.part(INK, (piece) => {
    for (let i = 0; i < 12; i++) {
      const angle = turn + (i / 12) * Math.PI * 2;
      piece.disc(cx + Math.cos(angle) * (radius - 2), cy + Math.sin(angle) * (radius - 2), 3, 3, '#4a3a6b');
    }
    piece.ball(cx, cy, radius - 2, radius - 2, ['#2f2447', '#4a3a6b']);
  });
  art.part(INK, (piece) => piece.ball(cx, cy, radius * 0.55, radius * 0.55, ['#e08a1f', '#ffc53f', '#fff0a8']));
  for (let i = 0; i < 3; i++) {
    const angle = turn + (i / 3) * Math.PI * 2;
    art.disc(cx + Math.cos(angle) * radius * 0.3, cy + Math.sin(angle) * radius * 0.3, 1, 1, INK);
  }
}

/** One finished frame of a wreck held together with planks and plasters. */
export function tractor(driver: Character | null, tick: number) {
  const art = new Art(WIDTH, HEIGHT);
  const y = tick % 2;
  const turn = tick * 0.35;

  for (let i = 3; i >= 0; i--) {
    const age = ((tick + i * 4) % 16) / 16;
    if (age < 0.9) art.part(INK, (piece) => piece.blob(124 - age * 44, 36 - age * 20, 4 + age * 9, 4 + age * 8, age < 0.4 ? ['#4a3f5e', '#75698c'] : ['#8d83a6', '#b9b1cc'], i));
  }

  art.part(INK, (piece) => piece.noodle([26, 92 + y], [18, 78 + y], [22, 62 + y], RUST[1], 6));
  if (driver) art.stamp(frame(driver, driving(tick)), 54 - X, 100 + y - FLOOR);

  art.part(INK, (piece) => {
    piece.rect(121, 44 + y, 7, 30, '#8d83a6').rect(126, 44 + y, 2, 30, '#5c5278').rect(118, 40 + y, 13, 5, '#8d83a6');
  });
  art.part(INK, (piece) => {
    piece.polygon([[16, 86 + y], [76, 86 + y], [82, 70 + y], [142, 73 + y], [150, 80 + y], [148, 106 + y], [80, 112 + y], [16, 110 + y]], RUST[1]);
    piece.polygon([[82, 70 + y], [142, 73 + y], [150, 80 + y], [78, 77 + y]], RUST[2]).rect(16, 86 + y, 61, 3, RUST[2]);
    piece.polygon([[16, 103 + y], [148, 100 + y], [148, 106 + y], [80, 112 + y], [16, 110 + y]], RUST[0]);
    piece.disc(112, 98 + y, 5, 3, RUST[0]).disc(136, 82 + y, 3, 2, RUST[0]).disc(86, 82 + y, 2, 2, RUST[0]);
  });
  for (let x = 124; x < 142; x += 6) art.rect(x, 86 + y, 3, 13, INK);
  art.part(INK, (piece) => piece.polygon([[82, 86 + y], [106, 90 + y], [105, 98 + y], [81, 94 + y]], '#ffd79a')).rect(84, 89 + y, 2, 2, INK).rect(101, 93 + y, 2, 2, INK);
  for (const flip of [1, -1]) art.part(INK, (piece) => piece.polygon([[113 - flip * 7, 74 + y], [117 - flip * 7, 74 + y], [117 + flip * 7, 84 + y], [113 + flip * 7, 84 + y]], '#ffc7a6'));

  const swing = Math.sin(tick * 0.9) * 4;
  art.noodle([149, 84 + y], [158, 82 + y], [157 + swing, 92 + y], INK, 1);
  art.part(INK, (piece) => piece.ball(157 + swing, 97 + y, 6, 6, ['#ffb52e', '#fff3a3', '#ffffff']));
  art.part(INK, (piece) => piece.noodle([88, 76 + y], [82, 74 + y], [78, 82 + y], '#8d83a6', 3).polygon([[70, 74 + y], [74, 73 + y], [82, 88 + y], [78, 89 + y]], '#ff4d4d'));

  wheel(art, 132, 17, turn * 1.7);
  wheel(art, 40, 28, turn);
  return art;
}
