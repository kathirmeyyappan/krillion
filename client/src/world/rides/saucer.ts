import { KM, type View } from '../biome';
import { frame, FLOOR, INK, still, X, type Character, type Mood } from '../characters';
import { halo } from '../light';
import { Art, clamp, hash, smooth, tone, type Look, type Point } from '../pixels';
import { blast, flame, streaks, VIOLET } from './blast';
import { part } from './part';
import type { Mover, Ride } from './ride';

const [WIDTH, HEIGHT, MIDDLE] = [140, 96, 70];
/** The bottom of the hull, and how far above the road that is. */
const [HULL, HOVER] = [82, 74];
const FRAMES = 12;
/** How far through the drive it goes off, having gathered itself. */
const LAUNCH = 0.12;
/** From 0 to 1 while it burns. */
const burn = (drive: number) => smooth(clamp((drive - LAUNCH) / 0.02)) * smooth(clamp((0.88 - drive) / 0.12));
const METAL: Look = { ramp: ['#1b1440', '#3a2f7a', '#6a5fc0', '#a99df0', '#e6e0ff'] };
const UNDER: Look = { ramp: ['#0e0a26', '#231a52', '#40348a'] };
const LAMPS = ['#7dffd0', '#ff7de0', '#ffe66d'];

function paint(tick: number, rim: string, driver?: Character, mood: Mood = 'calm') {
  const art = new Art(WIDTH, HEIGHT);
  // Dome, with whoever is inside looking out
  const edge = (y: number) => 33 * Math.sqrt(1 - ((58 - y) / 50) ** 2);
  for (let y = 9; y < 58; y++) art.rect(MIDDLE - edge(y), y, edge(y) * 2, 1, y % 4 ? '#2b6f8f' : '#2f7898');
  if (driver) art.stamp(frame(driver, { ...still, controls: [10, 13], mood, look: [1, 0], arms: [0.3, 1.2], drag: [-1, 0] }, rim), MIDDLE - X, 68 - FLOOR);
  for (let y = 9; y < 58; y++) for (const side of [-1, 1]) art.rect(MIDDLE + side * edge(y) - 1, y, 2, 1, '#9ff0ff').dot(MIDDLE + side * (edge(y) + 1), y, INK);
  art.rect(MIDDLE - 9, 7, 18, 2, '#9ff0ff').rect(MIDDLE - 8, 6, 16, 1, INK);
  for (let i = 0; i < 12; i++) art.rect(MIDDLE - 25 + i * 0.9, 37 - i * 1.7, 2, 2, '#ffffff');
  art.disc(MIDDLE, 4, 2, 2, '#ff7de0');

  part(art, UNDER, rim, (piece) => piece.disc(MIDDLE, 71, 42, 11, tone(0.5)).disc(MIDDLE, 77, 20, 6, tone(0.9)));
  part(art, METAL, rim, (piece) => {
    piece.disc(MIDDLE, 64, 64, 11, tone(0.42)).disc(MIDDLE, 61, 60, 9, tone(0.68)).disc(MIDDLE, 57, 34, 6, tone(0.9));
    for (let i = -5; i <= 5; i++) piece.line(MIDDLE + i * 6, 56, MIDDLE + i * 11, 70, tone(0.5));
  });
  // Lamps chase each other round the edge
  for (let i = 0; i < 9; i++) {
    const across = (i - 4) / 4.4;
    const [x, y] = [MIDDLE + across * 57, 65 + Math.sqrt(1 - across * across) * 6];
    const lit = (i + tick) % 3 === 0;
    art.disc(x, y, 3, 3, '#120d1c').disc(x, y, 2, 2, lit ? LAMPS[Math.floor((i + tick) / 3) % 3] : '#4d4590');
  }
  return art;
}

/** Light that carries someone between the road and the hull. */
function beam({ ctx, time }: View, x: number, top: number, road: number, strength: number) {
  const light = ctx.createLinearGradient(0, top, 0, road);
  light.addColorStop(0, `rgba(150,255,225,${0.75 * strength})`);
  light.addColorStop(1, `rgba(150,255,225,${0.18 * strength})`);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = light;
  ctx.beginPath();
  for (const [dx, y] of [[-15, top], [15, top], [34, road], [-34, road]]) ctx.lineTo(x + dx, y);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#e8fff6';
  for (let i = 0; i < 26; i++) {
    const t = (time * (0.6 + hash(i, 1)) + hash(i, 2)) % 1;
    const y = road + (top - road) * t;
    sparkle(ctx, x + (hash(i, 3) - 0.5) * (60 - 34 * t), y, i % 4 === 0 ? 2 : 1, strength * Math.sin(t * Math.PI));
  }
  halo(ctx, x, road, 50, '#96ffe1', strength * 0.8);
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, alpha: number) {
  [x, y] = [Math.round(x), Math.round(y)];
  ctx.globalAlpha = clamp(alpha);
  ctx.fillRect(x - size, y, size * 2 + 1, 1);
  ctx.fillRect(x, y - size, 1, size * 2 + 1);
  ctx.globalAlpha = 1;
}

function stardust({ ctx, time }: View, path: Mover, x: number, y: number) {
  const now = path.km(time);
  for (let i = Math.floor((time - 1.3) / 0.012); i * 0.012 < time; i++) {
    const age = (time - i * 0.012) / 1.3;
    if (i < 0 || age > 1) continue;
    ctx.fillStyle = LAMPS[i % 3];
    sparkle(ctx, x - (now - path.km(i * 0.012)) * KM + (hash(i, 1) - 0.5) * 90, y + (hash(i, 2) - 0.5) * 26 + age * 26, hash(i, 3) > 0.7 ? 2 : 1, 1 - age);
  }
}

/** Drops out of the sky, beams you up, gathers itself, and is gone in a burst of violet fire. */
export const saucer: Ride = {
  id: 'saucer',
  frames: FRAMES,
  rate: 12,
  base: [MIDDLE, HULL + HOVER],
  seat: [0, 0] as Point,
  shadow: 40,
  place: 0.52,
  board: 1,
  leave: 1.1,
  rush: 9,
  pace: (t) => 0.02 * smooth(clamp(t / 0.03)) * smooth(clamp((1 - t) / 0.03)) + burn(t),
  revs: (t) => (t < LAUNCH ? 0.75 * (t / LAUNCH) ** 2 : 0.15 + 0.85 * burn(t)),
  come: (t) => [0.25 * (1 - t) ** 2, 330 * (1 - smooth(t)) + Math.sin(t * 9) * 8 * (1 - t)],
  go: (t) => [0.7 * t ** 3, 420 * t ** 3],
  climb: (t) => smooth(t) * (HOVER + 14),
  behind: true,
  paint,
  moods: ['calm', 'shock'],
  mood: (_, drive) => (burn(drive) > 0.3 ? 'shock' : 'calm'),
  under({ view, x, y, path, drive, seated }) {
    halo(view.ctx, x, y - HOVER - 12, 90, '#8f7dff', 0.55);
    if (seated > 0 && seated < 1) beam(view, x, y - HOVER - 4, view.ground + 3, clamp(Math.sin(seated * Math.PI) * 3));
    if (drive > 0) stardust(view, path, x - 30, y - HOVER - 14);
    // Light pours in before it goes off
    const gather = drive < LAUNCH ? drive / LAUNCH : 0;
    if (gather) {
      halo(view.ctx, x - 50, y - HOVER - 18, Math.round(4 + gather * 9) * 10, VIOLET[2], gather);
      for (let i = 0; i < 40; i++) {
        const near = (view.time * 2.2 + hash(i, 1)) % 1;
        const angle = hash(i, 2) * Math.PI * 2;
        view.ctx.fillStyle = VIOLET[1 + (i % 3)];
        sparkle(view.ctx, x - 50 + Math.cos(angle) * (1 - near) * 130, y - HOVER - 18 + Math.sin(angle) * (1 - near) * 80, i % 3 ? 1 : 2, near * gather);
      }
    }
    flame(view, x - 44, y - HOVER - 18, (330 + Math.sin(view.time * 37) * 30) * burn(drive), 27, VIOLET, 3);
  },
  over({ view, x, y, drive, driving, you }) {
    if (drive) blast(view, x - 50, y - HOVER - 18, driving - (driving / drive) * LAUNCH, VIOLET, you);
    if (you) streaks(view, burn(drive) * 1.4, ['#ffffff', VIOLET[2], VIOLET[1]]);
  },
  shake: (_, drive) => (drive > 0 && drive < LAUNCH ? (drive / LAUNCH) * 2 : burn(drive) * (1.6 + 7 * clamp(1 - (drive - LAUNCH) / 0.1))),
  cue(was, now) {
    if (was.time < 0.05 && now.time >= 0.05) return 'descend';
    if (was.drive < LAUNCH && now.drive >= LAUNCH) return 'warp';
    if (was.after < 0.1 && now.after >= 0.1) return 'ascend';
    if ((was.seated === 0 && now.seated > 0) || (was.seated === 1 && now.seated < 1)) return 'beam';
  },
  warp: burn,
};
