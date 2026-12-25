import { HEAD, pose, type Cast } from './cast';
import type { Racer } from './hud';
import { label } from './labels';
import { cry, play } from './sound';
import type { View } from './world/biome';
import { halo } from './world/light';
import { Art, clamp, draw, hash, tone, type Look } from './world/pixels';
import { part } from './world/rides/part';

/** First, second and third: where from the middle, how high, and seconds until they turn up. */
const STEPS = [
  { x: 0, height: 62, after: 2, look: { ramp: ['#7a3d0c', '#c77812', '#ffbf2e', '#ffe27a', '#fff6cf'] } },
  { x: -48, height: 42, after: 1.2, look: { ramp: ['#35364d', '#6a6f8c', '#a9b0c8', '#d9deec', '#ffffff'] } },
  { x: 48, height: 28, after: 0.4, look: { ramp: ['#42190f', '#7d351b', '#b9602e', '#e2935a', '#ffd0a0'] } },
];
const WIDE = 48;
/** How much higher each row of the stand is. */
const TIER = 27;
/** The first row of the stand that can see over the winner. */
const HIGH = 6;
/** From the middle to the crowd, who keep their distance. Phones only have room for some of it. */
const HALF = 165;
/** Everyone has turned up. */
const PARTY = 2.6;
const NUMBERS = [
  ['.#.', '##.', '.#.', '.#.', '###'],
  ['##.', '..#', '.#.', '#..', '###'],
  ['##.', '..#', '.#.', '..#', '##.'],
];
const CROWN = ['#...#...#', '##.###.##', '#########', '#########', '.#######.'];
const PAPER = ['#ff5c7a', '#ffe14d', '#6fd3ff', '#7dff8a', '#c77dff', '#fff6e0'];

const crown = draw(20, 13, (art) => {
  CROWN.forEach((row, y) => [...row].forEach((dot, x) => dot === '#' && art.rect(1 + x * 2, 1 + y * 2, 2, 2, y > 3 ? '#c77812' : y ? '#ffc53a' : '#fff0a8')));
  art.rect(9, 6, 2, 2, '#ff3d62').outline('#120d1c');
});

function step(place: number, height: number, look: Look) {
  const art = new Art(WIDE + 2, height + 2);
  part(art, look, '#ffffff', (piece) => {
    piece.rect(3, 6, WIDE - 4, height, tone(0.42)).rect(1, 1, WIDE, 7, tone(0.8)).rect(1, 7, WIDE, 2, tone(0.15));
    piece.rect(3, 9, 5, height, tone(0.6)).rect(WIDE - 6, 9, 5, height, tone(0.25));
  });
  NUMBERS[place].forEach((row, y) => [...row].forEach((dot, x) => dot === '#' && art.rect(20 + x * 4 - 1, 13 + y * 3 - (height < 32 ? 2 : 0), 4, 3, '#120d1c')));
  return art.canvas;
}

/** The end of a game: the first three on a podium, and everyone else sulking on stands to either side. */
export class Podium {
  private readonly steps: { actor: Racer; place: number }[];
  private readonly crowd: Racer[];
  private landed = 0;
  private readonly pictures = STEPS.map(({ height, look }, i) => step(i, height, look));

  /** Furthest first. */
  constructor(actors: Racer[]) {
    // Someone level with the one ahead shares their place
    this.steps = actors.slice(0, 3).map((actor) => ({ actor, place: actors.findIndex(({ km }) => km === actor.km) }));
    this.crowd = actors.slice(3);
  }

  /** Calls back with where each person is. `time` is since the game ended. */
  draw(view: View, cast: Cast, time: number, airborne: (name: string) => number, seen: (name: string, x: number) => void) {
    const { ctx, width, ground, snap } = view;
    const middle = snap(width / 2);
    const over = time > PARTY;
    const bounce = (i: number) => (over && i < STEPS.length ? Math.max(0, Math.sin(time * (5 + hash(i) * 3) + i * 2.4)) * 7 : 0);
    const heads: { actor: Racer; x: number; y: number }[] = [];
    const stand = (actor: Racer, x: number, floor: number, i: number, up = 0) => {
      const leap = airborne(actor.name) + bounce(i) + up;
      const mood = i < STEPS.length ? 'happy' : 'sad';
      cast.stand(view, actor, x, floor, pose(view.time, i * 3.1, undefined, over ? mood : undefined), leap);
      heads.push({ actor, x, y: floor - leap - HEAD });
      seen(actor.name, x);
    };

    const near = Math.min(HALF, width / 2 - 55);
    const rows = this.seats(near, width);
    // Two stands, unless there is anyone to hold up in between
    const gap = rows.length > HIGH ? 0 : near - 20;
    let last = this.crowd.length;
    for (let row = rows.length - 1; row >= 0; row--) {
      const floor = ground + 3 - row * TIER;
      const first = last - rows[row].length;
      const reach = Math.max(...rows[0].map(Math.abs)) + 20;
      if (row) for (const side of [-1, 1]) this.bench(view, middle + (side * (gap + reach)) / 2, (reach - gap) / 2, floor);
      rows[row].forEach((x, i) => stand(this.crowd[first + i], snap(middle + x), floor, first + i + 3));
      last = first;
    }

    halo(ctx, middle, ground - 100, 150, '#ffe9a0', over ? 0.5 : 0);
    // The winner is in front
    this.steps.map((standing, i) => ({ ...standing, i, ...STEPS[i] })).reverse().forEach(({ actor, place, i, x, after }) => {
      const { height } = STEPS[place];
      const risen = Math.round((height + 2) * clamp((time - after) / 0.25));
      const left = middle + x - WIDE / 2 - 1;
      if (risen) ctx.drawImage(this.pictures[place], 0, 0, WIDE + 2, risen, left, ground + 3 - risen, WIDE + 2, risen);
      const fall = clamp((time - after - 0.15) / 0.4);
      if (!fall) return;
      // They land one at a time, the winner last
      if (fall === 1 && this.landed + i === this.steps.length - 1) {
        this.landed++;
        play('thud');
        cry(actor.character.id);
      }
      stand(actor, middle + x, ground + 3 - height, i, 300 * (1 - fall ** 2));
      const { y } = heads.at(-1)!;
      if (!place && over) ctx.drawImage(crown.canvas, middle + x - 10, snap(y - 1 + Math.sin(time * 4) * 1.5));
      if (!place && over) heads.at(-1)!.y -= 5;
    });
    label(view, heads.reverse().sort((a, b) => Number(b.actor.you ?? false) - Number(a.actor.you ?? false)));
    if (over) this.confetti(view, time - PARTY);
  }

  /** How far from the middle everyone in each row stands, front row first. They squeeze in the more there are. */
  private seats(near: number, width: number) {
    const reach = Math.min(near + 300, width / 2 - 10);
    for (const [gap, most] of [[44, 2], [34, 4], [26, 5], [19, 99]]) {
      const rows: number[][] = [];
      for (let left = this.crowd.length; left > 0; left -= rows.at(-1)!.length) {
        const from = rows.length >= HIGH ? 0 : near;
        const row = [];
        for (let x = from + (rows.length % 2 ? 0.75 : 0.3) * gap; !row.length || x < reach; x += gap) row.push(-x, x);
        rows.push(row.slice(0, left));
      }
      if (rows.length <= most) return rows;
    }
    return [];
  }

  private bench({ ctx }: View, middle: number, reach: number, floor: number) {
    ctx.fillStyle = '#1c1226';
    ctx.fillRect(middle - reach - 6, floor - 1, reach * 2 + 12, TIER + 3);
    ctx.fillStyle = '#6b4030';
    ctx.fillRect(middle - reach - 5, floor, reach * 2 + 10, 7);
    ctx.fillStyle = '#b87850';
    ctx.fillRect(middle - reach - 5, floor, reach * 2 + 10, 2);
  }

  private confetti({ ctx, width, height, snap }: View, time: number) {
    for (let i = 0; i < 90; i++) {
      const speed = 60 + hash(i, 1) * 60;
      const fallen = time * speed - hash(i, 2) * height;
      if (fallen < 0) continue;
      const x = hash(i, 3) * width + Math.sin(time * 2 + i) * 12;
      const turn = Math.abs(Math.sin(time * (4 + hash(i, 4) * 5) + i));
      ctx.fillStyle = PAPER[i % PAPER.length];
      ctx.fillRect(snap(x), snap(fallen % height), 4, 1 + Math.round(turn * 3));
    }
  }
}
