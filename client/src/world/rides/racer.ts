import { frame, FLOOR, still, X, type Character, type Mood } from '../characters';
import { halo } from '../light';
import { Art, clamp, hash, mod, smooth, tone, type Look, type Point } from '../pixels';
import { part } from './part';
import { hop, rollIn, rollOut, type Ride } from './ride';
import { SOOT, STEAM, trail } from './smoke';
import { wheel } from './wheel';

const [WIDTH, HEIGHT, ROAD, MIDDLE] = [184, 92, 84, 92];
const SEAT: Point = [-8, -16];
const FRAMES = 6;
const RED: Look = { ramp: ['#3d0716', '#7d1024', '#c8202f', '#f0483c', '#ff8a5c', '#ffd0a0'] };
const CREAM: Look = { ramp: ['#6b4a4a', '#b89a86', '#efdcb8', '#fffaf0'] };
const CARBON: Look = { ramp: ['#0d0b14', '#1b1826', '#322d42', '#5b5470'] };
const GOLD: Look = { ramp: ['#4a2a10', '#a86a1c', '#f0b43c', '#fff0a8'] };
const SIX = ['.##.', '#...', '###.', '#..#', '.##.'];

/** From 0 to 1 while the nitro burns. */
const nitro = (drive: number) => smooth(clamp((drive - 0.26) / 0.05)) * smooth(clamp((0.8 - drive) / 0.08));

function paint(tick: number, rim: string, driver?: Character, mood: Mood = 'calm') {
  const art = new Art(WIDTH, HEIGHT);
  const buzz = tick % 2;
  const y = (value: number) => value + buzz;

  // Rear wing
  part(art, CARBON, rim, (piece) => piece.line(26, y(38), 22, y(60), tone(0.5), 3).line(36, y(40), 36, y(60), tone(0.4), 3));
  part(art, RED, rim, (piece) => piece.polygon([[8, y(30)], [42, y(36)], [42, y(41)], [8, y(36)]], tone(0.7)).rect(6, y(26), 4, 16, tone(0.45)));

  if (driver) {
    const lean = mood === 'shock' ? -0.55 : -0.12;
    art.stamp(frame(driver, { ...still, mood, look: [1, 0], lean, hop: buzz, arms: [0.8, 0.95], drag: [-3, 0.6] }, rim), MIDDLE + SEAT[0] - X, ROAD + SEAT[1] - FLOOR);
  }

  // A long low wedge
  part(art, RED, rim, (piece) => {
    piece.polygon([[18, y(58)], [34, y(50)], [58, y(47)], [72, y(56)], [102, y(56)], [112, y(54)], [150, y(62)], [174, y(71)], [176, y(76)], [18, y(76)]], tone(0.6));
    piece.polygon([[34, y(50)], [58, y(47)], [64, y(51)], [36, y(54)]], tone(0.95));
    piece.polygon([[104, y(56)], [112, y(54)], [150, y(62)], [168, y(69)], [150, y(66)]], tone(0.95));
  });
  // Screen in front of the driver
  part(art, CARBON, rim, (piece) => piece.polygon([[100, y(56)], [108, y(46)], [111, y(46)], [114, y(56)]], tone(0.9)));
  // Cream stripe along the side, and a number
  part(art, CREAM, rim, (piece) => piece.polygon([[24, y(66)], [100, y(63)], [172, y(73)], [172, y(75)], [100, y(69)], [24, y(71)]], tone(0.75)).disc(84, y(66), 9, 8, tone(0.95)));
  SIX.forEach((row, j) => [...row].forEach((dot, i) => dot === '#' && art.rect(80 + i * 2, y(61 + j * 2), 2, 2, '#7d1024')));
  // Air intake, floor and nose
  part(art, CARBON, rim, (piece) => piece.polygon([[112, y(66)], [124, y(67)], [120, y(73)], [110, y(72)]], tone(0.2)).rect(20, y(75), 150, 3, tone(0.45)).polygon([[158, y(74)], [182, y(76)], [182, y(79)], [158, y(79)]], tone(0.6)));
  // Exhausts
  part(art, GOLD, rim, (piece) => piece.rect(10, y(61), 14, 5, tone(0.7)).rect(10, y(61), 14, 1, tone(1)).rect(10, y(68), 14, 5, tone(0.6)));
  art.rect(9, y(62), 2, 3, '#120d1c').rect(9, y(69), 2, 3, '#120d1c').rect(162, y(68), 5, 2, '#fff0b0');

  wheel(art, 44, ROAD - 15, 15, tick * 0.42, rim, GOLD);
  wheel(art, 140, ROAD - 13, 13, tick * 0.42 + 1, rim, GOLD);
  return art;
}

/** One blue-white tongue of fire. */
function jet(ctx: CanvasRenderingContext2D, x: number, y: number, long: number, time: number) {
  for (const [colour, size] of [['#2a5bff', 1], ['#4fd0ff', 0.72], ['#e8fbff', 0.42]] as const) {
    ctx.fillStyle = colour;
    for (let i = 0; i < long * size; i += 2) {
      const thick = Math.max(1, Math.round((1 - i / (long * size)) * 6 * size + (hash(i, Math.floor(time * 30)) - 0.5) * 3));
      ctx.fillRect(Math.round(x - i), Math.round(y - thick / 2), 2, thick);
    }
  }
}

/** Revs, then the nitro kicks in and the edges of the world stretch. */
export const racer: Ride = {
  id: 'racer',
  frames: FRAMES,
  rate: 24,
  base: [MIDDLE, ROAD],
  seat: SEAT,
  shadow: 84,
  place: 0.4,
  board: 0.6,
  leave: 1.4,
  pace: (t) => smooth(clamp(t / 0.12)) * smooth(clamp((1 - t) / 0.2)) * (0.3 + 0.7 * nitro(t)),
  come: rollIn,
  go: rollOut,
  climb: hop(-SEAT[1]),
  paint,
  moods: ['happy', 'shock'],
  mood: (_, drive) => (nitro(drive) > 0.3 ? 'shock' : 'happy'),
  under({ view, x, y, path, drive }) {
    const { ctx, time } = view;
    const boost = nitro(drive);
    // Wheels spinning as it sets off
    if (drive > 0 && drive < 0.2) trail(view, path, STEAM, { x: x - 52, y: y - 5, every: 0.015, life: 0.8, size: 4, rise: 22, alpha: 0.85, seed: 7 });
    if (!boost) trail(view, path, SOOT, { x: x - 86, y: y - 18, every: 0.05, life: 0.4, size: 1.6, rise: 8, alpha: 0.5, seed: 8 });
    halo(ctx, x + 78, y - 16, 60, '#fff0b0', 0.6);
    if (!boost) return;
    halo(ctx, x - 100, y - 16, 80, '#4f9dff', boost);
    for (const up of [21, 14]) jet(ctx, x - 82, y - up, (44 + Math.sin(time * 50 + up) * 9) * boost, time + up);
  },
  over({ view: { ctx, width, height, time }, drive, you }) {
    const boost = you ? nitro(drive) : 0;
    if (!boost) return;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) {
      const long = 40 + hash(i, 1) * 120;
      ctx.globalAlpha = boost * (0.12 + hash(i, 2) * 0.3);
      ctx.fillRect(Math.round(width - mod(time * (900 + hash(i, 3) * 900) + hash(i, 4) * 2000, width + long)), Math.round(hash(i, 5) * height), Math.round(long), 1);
    }
    ctx.globalAlpha = 1;
  },
  shake: (_, drive) => nitro(drive) * 1.6,
  cue: (was, now) => (was.drive < 0.26 && now.drive >= 0.26 ? 'whoosh' : undefined),
  warp: nitro,
};
