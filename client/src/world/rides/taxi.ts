import { halo } from '../light';
import { Art, clamp, hash, tone, type Look, type Point } from '../pixels';
import { part } from './part';
import { hop, rollIn, rollOut, type Ride } from './ride';
import { STEAM, trail } from './smoke';
import { cruise } from './trip';
import { wheel } from './wheel';

const [WIDTH, HEIGHT, ROAD, MIDDLE] = [150, 82, 74, 74];
const FRAMES = 10;
/** When it beeps at whoever is waiting. */
const HELLO = 1.1;
const PAINT: Look = { ramp: ['#5a2a10', '#a35a14', '#e09a22', '#ffc53a', '#ffe07a', '#fff4c0'] };
const CHROME: Look = { ramp: ['#2b2a3a', '#5d6076', '#a4a9bd', '#e8ecf5'] };
const GLASS: Look = { ramp: ['#141a30', '#22304f', '#3a5478', '#7fb0c8'] };
const SIGN = ['### .#. #.# ###', '.#. #.# #.# .#.', '.#. ### .#. .#.', '.#. #.# #.# .#.', '.#. #.# #.# ###'];

function paint(tick: number, rim: string) {
  const art = new Art(WIDTH, HEIGHT);
  const loop = (tick / FRAMES) * Math.PI * 2;
  const dip = Math.round(Math.sin(loop) * 0.8);
  const y = (value: number) => value + dip;

  // Aerial with a ball that never keeps up
  const sway = Math.sin(loop - 1) * 3;
  art.noodle([28, y(38)], [25, y(24)], [22 - sway, y(12)], '#120d1c', 1).disc(22 - sway, y(11), 2, 2, '#ff5c5c');

  part(art, GLASS, rim, (piece) => {
    piece.polygon([[40, y(40)], [49, y(17)], [94, y(17)], [110, y(40)]], tone(0.3));
    for (const x of [58, 66, 98]) piece.line(x, y(18), x - 9, y(39), tone(0.85), x === 66 ? 1 : 3);
  });
  // Pillars and roof
  part(art, PAINT, rim, (piece) => {
    piece.line(37, y(40), 47, y(16), tone(0.6), 4).line(72, y(16), 72, y(40), tone(0.5), 4).line(94, y(16), 109, y(40), tone(0.75), 4);
    piece.polygon([[46, y(18)], [51, y(13)], [92, y(13)], [98, y(18)]], tone(0.85));
  });
  // Body, rounded at both ends
  part(art, PAINT, rim, (piece) => {
    piece.polygon([[10, y(46)], [14, y(40)], [40, y(37)], [110, y(38)], [130, y(42)], [138, y(49)], [138, y(62)], [10, y(62)]], tone(0.62));
    piece.rect(12, y(41), 124, 3, tone(0.9)).rect(10, y(58), 128, 5, tone(0.28));
    piece.line(72, y(41), 72, y(60), tone(0.3)).line(104, y(41), 101, y(60), tone(0.3)).line(43, y(41), 46, y(60), tone(0.3));
  });
  for (let i = 0; i < 31; i++) for (const row of [0, 1]) art.rect(12 + i * 4, y(48 + row * 4), 4, 4, (i + row) % 2 ? '#1a1426' : '#fff4d8');
  part(art, CHROME, rim, (piece) => {
    piece.rect(62, y(44), 6, 2, tone(0.9)).rect(92, y(44), 6, 2, tone(0.9));
    piece.rect(5, y(59), 16, 5, tone(0.6)).rect(5, y(59), 16, 2, tone(1)).rect(128, y(59), 16, 5, tone(0.6)).rect(128, y(59), 16, 2, tone(1));
  });
  art.disc(135, y(49), 4, 4, '#120d1c').disc(135, y(49), 3, 3, '#fff0b0').rect(10, y(47), 3, 7, '#ff4d4d');

  // The sign on the roof
  part(art, CHROME, rim, (piece) => piece.rect(62, y(11), 22, 3, tone(0.4)));
  art.rect(62, y(1), 22, 10, '#120d1c').rect(63, y(2), 20, 8, '#fff3b0');
  SIGN.forEach((row, j) => [...row].forEach((dot, i) => dot === '#' && art.dot(65 + i + (i > 7 ? 1 : 0), y(4 + j) - 1, '#7a2f12')));

  for (const x of [36, 112]) wheel(art, x, ROAD - 12, 12, loop / 2.5, rim, CHROME, 0.8);
  return art;
}

/** Two little lines on each side of a horn. */
function beep(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = '#fff3b0';
  for (const [dx, dy, wide] of [[0, -8, 6], [4, 0, 9], [0, 8, 6]]) ctx.fillRect(Math.round(x + dx), Math.round(y + dy), wide, 2);
}

/** Dependable. Says hello, and goodbye. */
export const taxi: Ride = {
  id: 'taxi',
  frames: FRAMES,
  rate: 18,
  base: [MIDDLE, ROAD],
  seat: [8, -12] as Point,
  shadow: 66,
  place: 0.3,
  board: 0.6,
  leave: 1.6,
  rush: 2.6,
  pace: cruise(0.2, 0.22),
  come: rollIn,
  go: rollOut,
  climb: hop(12),
  behind: true,
  paint,
  moods: [],
  under({ view, x, y, path }) {
    trail(view, path, STEAM, { x: x - 72, y: y - 9, every: 0.06, life: 0.7, size: 2.4, rise: 14, alpha: 0.6, seed: 6 });
    halo(view.ctx, x + 74, y - 24, 54, '#ffe9a0', 0.6);
    halo(view.ctx, x - 1, y - 67, 26, '#ffe27a', 0.5);
  },
  over({ view: { ctx, time }, x, y, after }) {
    const beeping = (after > 0 ? after : time - HELLO) * 5;
    if (beeping > 0 && beeping < 3 && beeping % 1.5 < 0.9) beep(ctx, x + 72, y - 34);
  },
  cue: (was, now) => ((was.time < HELLO && now.time >= HELLO) || (was.after < 0 && now.after >= 0) ? 'honk' : undefined),
  shake: (time) => clamp(hash(Math.floor(time * 3)) - 0.9) * 4,
};
