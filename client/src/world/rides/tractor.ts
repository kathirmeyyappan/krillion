import { frame, FLOOR, INK, still, X, type Character, type Mood } from '../characters';
import { Art, clamp, fbm, hash, noise, tone, type Look, type Point } from '../pixels';
import { stroke } from '../shapes';
import { halo } from '../light';
import { explosion } from './explosion';
import { part } from './part';
import { hop, rollIn, type Ride } from './ride';
import { backfire, fumes, GAP, startled } from './smoke';
import { sputter } from './trip';

/** Seconds between being left alone and blowing up. */
const FUSE = 0.45;

const [WIDTH, HEIGHT] = [170, 126];
/** Where the wheels touch the ground, and the middle. */
const [ROAD, MIDDLE] = [116, 82];
const SEAT: Point = [-30, -34];
const FRAMES = 14;

const RUST: Look = { ramp: ['#170d14', '#2e191c', '#4e2a24', '#72412d', '#8f5b3b', '#ad8056'] };
const IRON: Look = { ramp: ['#100d17', '#201d2b', '#363344', '#57566a', '#83858f'] };
/** Steel that has rusted from the edges in. */
const STEEL: Look = { ramp: ['#15121c', '#2c2932', '#4a434a', '#6d605f', '#93857c'] };
const RUBBER: Look = { ramp: ['#0f0c18', '#1b1726', '#2c2638'] };
const HOLE: Look = { ramp: ['#08060d', '#130d15', '#21151c'] };

/** Sheet metal: flaking paint, eaten edges and holes right through. */
function sheet(art: Art, rim: string, points: Point[], seed: number, light = 0.8, rot = 0.3, look = RUST) {
  const [left, top] = [0, 1].map((i) => Math.min(...points.map((point) => point[i])));
  const shape = new Art(art.width, art.height).polygon(points, '#ffffff');
  part(art, look, rim, (piece) => {
    for (let y = 0; y < art.height; y++) {
      for (let x = 0; x < art.width; x++) {
        if (!shape.solid(x, y)) continue;
        const [dx, dy] = [x - left, y - top];
        const eaten = fbm(dx / 7 + seed * 9, dy / 5, 999, seed, 3);
        const edge = !shape.solid(x, y + 3) || !shape.solid(x - 2, y) || !shape.solid(x + 2, y);
        if (eaten < (edge ? rot + 0.1 : rot - 0.04)) continue;
        const dent = noise(dx / 6, dy / 9, 999, seed + 5);
        piece.dot(x, y, tone(light * (0.35 + dent * 0.95) - (eaten < rot + 0.12 ? 0.35 : 0) - dy * 0.006));
      }
    }
  });
}

/** A tyre with a bite out of it, or one with no air in it. */
function wheel(art: Art, x: number, radius: number, turn: number, rim: string, { flat = 0, bite = 0, lean = 1 }) {
  const y = ROAD - radius + flat;
  const at = (angle: number, reach: number): Point => {
    const down = Math.max(0, Math.sin(angle));
    const [dx, dy] = [Math.cos(angle) * reach * lean * (1 + (flat * down) / radius), Math.sin(angle) * reach];
    return [x + dx, Math.min(ROAD - 1, y + dy)];
  };
  const chewed = (angle: number) => bite && Math.cos(angle - turn) > 0.86;
  const ring = (piece: Art, reach: (angle: number) => number, light: number) =>
    piece.polygon(Array.from({ length: 40 }, (_, i) => at((i / 40) * Math.PI * 2, reach((i / 40) * Math.PI * 2))), tone(light));
  part(art, RUBBER, rim, (piece) => {
    ring(piece, (angle) => radius - (chewed(angle) ? bite : 0) - hash((angle - turn) * 9, radius) * 1.2, 0.3);
    ring(piece, (angle) => radius - 3 - (chewed(angle) ? bite : 0), 0.7);
    for (let i = 0; i < 15; i++) {
      const angle = turn + (i / 15) * Math.PI * 2;
      if (!chewed(angle) && hash(i, radius) > 0.3) piece.disc(...at(angle, radius), 1, 1, tone(0.6));
    }
    if (bite) for (const side of [-0.55, 0.55]) piece.line(...at(turn + side, radius - 4), ...at(turn + side * 0.7, radius + 4), tone(0.8), 2);
  });
  part(art, RUST, rim, (piece) => {
    ring(piece, () => radius * 0.56, 0.3);
    ring(piece, () => radius * 0.47, 0.62);
    for (let i = 0; i < 6; i++) {
      const angle = turn + (i / 6) * Math.PI * 2;
      if (i === 2) piece.disc(...at(angle, radius * 0.3), radius * 0.15, radius * 0.15, tone(0));
      else piece.line(x, y, ...at(angle, radius * 0.45), tone(0.12));
    }
    piece.disc(x, y, 2, 2, tone(0.9)).dot(x, y, tone(0));
  });
}

/** One finished frame of a wreck that should have been scrapped years ago. Every piece rattles on its own. */
function paint(tick: number, rim: string, driver?: Character, mood: Mood = 'calm') {
  const art = new Art(WIDTH, HEIGHT);
  const loop = (tick / FRAMES) * Math.PI * 2;
  const rattle = (seed: number) => Math.round((hash(tick, seed) - 0.5) * 2.6);
  // The chewed tyre thumps down once a turn and throws everything up.
  const thump = Math.max(0, Math.cos(loop - Math.PI / 2)) ** 6;
  const [rear, front] = [-Math.round(thump * 4) + rattle(1) * 0.5, -Math.round(thump * 1.5) + rattle(2)].map(Math.round);
  const flap = Math.sin(loop * 2) * 3 + thump * 5;

  // Fuel can roped to the back, with a hose.
  art.noodle([22, 80 + rear], [36, 66 + rear], [66, 90 + rear], '#2b2433', 2);
  part(art, { ramp: ['#3a1218', '#6b2323', '#93382c'] }, rim, (piece) => piece.polygon([[11, 76 + rear], [24, 73 + rear], [27, 91 + rear], [14, 94 + rear]], tone(0.6)).polygon([[21, 74 + rear], [24, 73 + rear], [27, 91 + rear], [23, 92 + rear]], tone(0.2)).rect(14, 71 + rear, 6, 3, tone(0.9)).line(13, 85 + rear, 25, 82 + rear, tone(0)));

  // A sagging frame that everything else hangs from.
  part(art, IRON, rim, (piece) => {
    for (let i = 0; i < 106; i++) piece.rect(24 + i, 92 + rear + Math.sin((i / 106) * Math.PI) * 7 + (i / 106) * (front - rear), 1, 5, tone(0.35 + noise(i / 4, 1, 999, 3) * 0.5));
  });

  // The seat: split, on one bent spring.
  part(art, IRON, rim, (piece) => {
    for (let i = 0; i < 9; i++) piece.rect(39 + (i % 2) * 3 - i * 0.4, 88 + rear - i * 1.5, 6, 1, tone(0.8));
  });
  part(art, { ramp: ['#24121e', '#472330', '#69363a'] }, rim, (piece) => void stroke(piece, [34, 80 + rear], -2, 24, 7, 4, 0.6, 0.9, 4));
  art.rect(26, 63 + rear, 4, 2, '#d8c9a6').rect(25, 65 + rear, 2, 4, '#b7a583').rect(30, 71 + rear, 3, 2, '#d8c9a6');
  if (driver) {
    art.stamp(frame(driver, { ...still, look: [1, 0.2], mood, squash: rear < -1 ? -0.05 : 0.02, hop: Math.max(0, thump) * 2, arms: [0.8, 0.95], drag: [-1.5, thump * 3 - 0.8] }, rim), MIDDLE + SEAT[0] - X, ROAD + SEAT[1] + rear - FLOOR);
  }

  // What is left of the back end.
  sheet(art, rim, [[24, 84 + rear], [40, 87 + rear], [58, 80 + rear], [66, 83 + rear], [64, 101 + rear], [42, 98 + rear], [24, 100 + rear]], 3, 0.75, 0.36);

  // The engine, out in the open.
  part(art, HOLE, rim, (piece) => piece.polygon([[70, 74 + front], [112, 70 + front], [116, 98 + front], [70, 101 + front]], tone(0.5)));
  part(art, IRON, rim, (piece) => piece.rect(76, 82 + front, 32, 15, tone(0.45)).rect(76, 82 + front, 32, 2, tone(0.85)).rect(80, 88 + front, 9, 6, tone(0.15)).rect(93, 88 + front, 4, 4, tone(0.7)));
  for (const i of [0, 1, 2]) {
    const pop = Math.round(Math.abs(Math.sin(loop * 2 + i * 2.1)) * 3);
    part(art, IRON, rim, (piece) => {
      piece.rect(78 + i * 10, 75 + front - pop, 7, 9 + pop, tone(0.55)).rect(83 + i * 10, 75 + front - pop, 2, 9 + pop, tone(1));
      for (let y = 77; y < 83; y += 2) piece.rect(77 + i * 10, y + front - pop, 9, 1, tone(0.15));
    });
  }
  art.noodle([79, 95 + front], [92, 104 + front], [104, 86 + front], '#6e2f2a', 2).noodle([88, 80 + front], [96, 70 + front], [109, 84 + front], '#3f5a52', 2);
  part(art, IRON, rim, (piece) => piece.disc(108, 91 + front, 5, 5, tone(0.4)).disc(108, 91 + front, 3, 3, tone(0.8)).line(108, 91 + front, 108 + Math.cos(loop * 4) * 4, 91 + front + Math.sin(loop * 4) * 4, tone(0)));
  if (tick % 5 < 2) art.rect(100, 84 + front, 3, 2, '#ffb14a').rect(101, 83 + front, 1, 4, '#fff0b8');

  // Dashboard, full of holes, and a steering wheel bent into an egg.
  sheet(art, rim, [[62, 77 + rear], [71, 70 + rear], [77, 73 + front], [76, 98 + front], [63, 100 + rear]], 8, 0.8, 0.33);
  part(art, IRON, rim, (piece) => piece.line(73, 74 + rear, 69, 69 + rear, tone(0.6), 2).line(65, 63 + rear, 69, 67 + rear, tone(0.9), 2).line(69, 67 + rear, 70, 75 + rear, tone(0.5), 2));

  // The exhaust: kinked, dented, and split at the top.
  part(art, STEEL, rim, (piece) => {
    const pipe = (x0: number, y0: number, x1: number, y1: number) => {
      for (let i = 0; i <= 20; i++) {
        const [px, py] = [x0 + ((x1 - x0) * i) / 20, y0 + ((y1 - y0) * i) / 20 + front];
        for (let w = 0; w < 6; w++) piece.rect(px + w, py, 1, 2, tone([0.2, 0.4, 0.65, 0.95, 0.7, 0.35][w] * (0.75 + noise(py / 3, w, 999, 31) * 0.4)));
      }
    };
    pipe(95, 80, 95, 62);
    pipe(95, 62, 100, 52);
    pipe(100, 52, 98, 39);
    piece.rect(93, 69 + front, 10, 3, tone(0.8)).rect(96, 36 + front, 3, 4, tone(0.5)).rect(102, 34 + front, 3, 6, tone(0.8));
  });
  art.rect(98, 58 + front, 3, 3, INK).rect(101, 46 + front, 2, 2, INK).dot(99, 59 + front, '#ff8a3a').rect(97, 74 + front, 2, 4, '#7a452c').rect(100, 41 + front, 2, 3, '#7a452c');

  // The bonnet: crumpled, held at one end, flapping at the other.
  const lift = (x: number) => ((x - 70) / 52) * flap;
  sheet(art, rim, ([[66, 72], [80, 66], [88, 70], [101, 64], [113, 67], [125, 56], [128, 61], [121, 72], [122, 79], [110, 77], [103, 79], [98, 74], [88, 80], [76, 79], [67, 82]] as Point[]).map(([x, y]): Point => [x, y + front - lift(x)]), 12, 1.05, 0.24);
  for (const [x0, y0, x1, y1] of [[80, 67, 86, 78], [101, 65, 98, 73], [113, 68, 110, 76]]) art.line(x0, y0 + front - lift(x0), x1, y1 + front - lift(x1), '#24131a');
  art.noodle([112, 66 + front - lift(112)], [120, 82 + front], [114, 97 + front], '#a58d62', 1);

  // The radiator is on its way out.
  const tip = 3 + thump * 2 + rattle(5) * 0.6;
  sheet(art, rim, [[112, 72 + front], [123, 69 + front], [128 + tip, 95 + front], [117 + tip, 99 + front]], 16, 0.8, 0.14, STEEL);
  for (const i of [0, 1, 2, 3]) if (i !== 2) art.line(114 + i * 2.6, 75 + front - i * 0.6, 118 + tip + i * 2.6 - (i === 1 ? 3 : 0), 94 + front - i * 0.6, INK);

  // One cracked headlight on its wires. The other is just wires.
  const swing = Math.sin(loop) * 5;
  const lit = ![3, 4, 9].includes(tick);
  art.noodle([124, 74 + front], [133, 72 + front], [132 + swing, 87 + front], INK, 1).noodle([122, 72 + front], [130, 66 + front], [133 + swing * 0.4, 73 + front], '#7a2f2a', 1);
  art.disc(132 + swing, 91 + front, 5, 5, INK).disc(132 + swing, 91 + front, 4, 4, lit ? '#e8b45c' : '#4c4338').disc(133 + swing, 90 + front, 2, 2, lit ? '#fff0b8' : '#6e6250');
  art.line(130 + swing, 88 + front, 133 + swing, 92 + front, INK).line(133 + swing, 92 + front, 131 + swing, 94 + front, INK);

  wheel(art, 112, 13, loop * 2 + 1, rim, { flat: 4, lean: 0.86 + Math.sin(loop * 2) * 0.08 });
  wheel(art, 42, 26, loop, rim, { bite: 6 });

  // Half a mudguard, the torn end dragging.
  part(art, RUST, rim, (piece) => {
    for (let i = 0; i < 30; i++) {
      const t = i / 30;
      const angle = -1.15 - t * 1.55;
      const loose = clamp((t - 0.6) * 2.5) * (3 + flap * 0.7);
      const eaten = fbm(i / 4, 2, 999, 21, 3);
      if (eaten > 0.33) piece.rect(42 + Math.cos(angle) * 30 - loose, ROAD - 26 + Math.sin(angle) * 29 + rear + loose, 4, 2 + eaten * 3, tone(0.3 + noise(i / 3, 5, 999, 22) * 0.6));
    }
  });
  return art;
}

/** Falls apart, sputters along, and blows up the moment it is left alone. */
export const tractor: Ride = {
  id: 'tractor',
  frames: FRAMES,
  rate: 14,
  base: [MIDDLE, ROAD],
  seat: SEAT,
  shadow: 56,
  place: 0.3,
  board: 0.6,
  leave: 3,
  pace: sputter,
  come: rollIn,
  go: () => [0, 0],
  climb: hop(-SEAT[1]),
  paint,
  moods: ['calm', 'shock'],
  mood: (time) => (startled(time) ? 'shock' : 'calm'),
  under({ view, x, y, path, after }) {
    if (after < FUSE) fumes(view, path, x, y);
    halo(view.ctx, x + 54, y - 24, 46, '#ffd98a', after < FUSE ? 0.5 : 0);
  },
  over({ view, x, y, after }) {
    if (after > FUSE) explosion(view, x, y, after - FUSE);
  },
  shake: (time, drive) => (drive < 1 ? backfire(time) * 1.2 : 0),
  cue(was, now) {
    if (was.after < FUSE && now.after >= FUSE) return 'boom';
    if (now.after < 0 && Math.floor(was.time / GAP) < Math.floor(now.time / GAP)) return 'bang';
  },
  gone: (after) => after > FUSE,
};
