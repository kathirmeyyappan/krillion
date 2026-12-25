import { frame, FLOOR, INK, still, X, type Character } from '../characters';
import { Art, fbm, shade, tone, type Look, type Point } from '../pixels';
import { stroke } from '../shapes';

export const WIDTH = 150;
export const HEIGHT = 110;
/** Where the wheels touch the ground, and the middle. */
export const ROAD = 100;
export const MIDDLE = 74;

const RUST: Look = { ramp: ['#2f1a22', '#522b2a', '#7d4530', '#a8683d', '#cf9656'] };
const IRON: Look = { ramp: ['#1c1a2b', '#302f42', '#4c4e60', '#7d8288'] };
const RUBBER: Look = { ramp: ['#120f1d', '#1f1b2c', '#332d42'] };

/** Adds a piece drawn in greys, coloured, lit and outlined. */
function part(art: Art, look: Look, rim: string, paint: (piece: Art) => void) {
  const piece = new Art(art.width, art.height);
  paint(piece);
  art.stamp(shade(piece, { ...look, rim }).outline(INK));
}

function wheel(art: Art, x: number, radius: number, turn: number, rim: string) {
  const y = ROAD - radius;
  const spot = (angle: number, reach: number): Point => [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach];
  part(art, RUBBER, rim, (piece) => {
    for (let i = 0; i < 14; i++) piece.disc(...spot(turn + (i / 14) * Math.PI * 2, radius - 1), 1, 1, tone(0.7));
    piece.disc(x, y, radius - 2, radius - 2, tone(0.35)).disc(x + 1, y - 1, radius - 5, radius - 5, tone(0.75));
  });
  part(art, RUST, rim, (piece) => {
    piece.disc(x, y, radius * 0.52, radius * 0.52, tone(0.35)).disc(x + 1, y - 1, radius * 0.42, radius * 0.42, tone(0.75));
    for (let i = 0; i < 5; i++) piece.line(x, y, ...spot(turn + (i / 5) * Math.PI * 2, radius * 0.44), tone(0.15));
    piece.disc(x, y, 1, 1, tone(1));
  });
}

/** One finished frame of a rusty wreck. `turn` is how far the wheels have rolled, in radians. */
export function tractor(driver: Character | null, time: number, turn: number, rim: string) {
  const art = new Art(WIDTH, HEIGHT);
  const beat = Math.floor(time * 14);
  const y = beat % 2;

  part(art, RUST, rim, (piece) => void stroke(piece, [26, 74 + y], -1.75, 24, 6, 4, 0.2, 0.8, 4));
  if (driver) art.stamp(frame(driver, { ...still, time, look: [1, 0], squash: y * 0.04, arms: [0.75, 0.85], drag: [-1.5, y] }, rim), 48 - X, 74 + y - FLOOR);
  part(art, IRON, rim, (piece) => piece.rect(101, 36 + y, 5, 26, tone(0.45)).rect(104, 36 + y, 2, 26, tone(0.8)).rect(99, 34 + y, 9, 3, tone(0.6)));
  part(art, RUST, rim, (piece) => {
    const body = new Art(WIDTH, HEIGHT).polygon([[18, 70 + y], [62, 70 + y], [66, 57 + y], [116, 59 + y], [122, 64 + y], [121, 84 + y], [64, 88 + y], [18, 86 + y]], '#ffffff');
    for (let py = 50; py < 92; py++) {
      for (let px = 14; px < 126; px++) {
        if (body.solid(px, py)) piece.dot(px, py, tone(1.02 - (py - y - 54) * 0.02 + (fbm(px / 9, (py - y) / 6, 999, 4) - 0.5) * 0.8));
      }
    }
    for (let px = 98; px < 116; px += 4) piece.rect(px, 66 + y, 2, 12, tone(0));
    for (const px of [70, 80, 90, 118]) piece.dot(px, 62 + y, tone(1));
  });
  part(art, { ramp: ['#5a3d33', '#94694a', '#c79a69'] }, rim, (piece) => piece.polygon([[68, 69 + y], [90, 72 + y], [89, 79 + y], [67, 76 + y]], tone(0.6)).line(70, 73 + y, 87, 75 + y, tone(0.2)).dot(70, 71 + y, tone(0)).dot(87, 77 + y, tone(0)));
  part(art, IRON, rim, (piece) => piece.line(70, 60 + y, 63, 56 + y, tone(0.5), 2).line(60, 52 + y, 66, 62 + y, tone(0.8), 2));
  const swing = Math.sin(time * 11) * 2;
  art.line(121, 66 + y, 126 + swing, 74 + y, INK).disc(126 + swing, 77 + y, 5, 5, INK).disc(126 + swing, 77 + y, 4, 4, '#ffd98a').disc(127 + swing, 76 + y, 2, 2, '#fffbe0');
  wheel(art, 108, 13, turn * 1.8, rim);
  wheel(art, 38, 23, turn, rim);
  return art;
}
