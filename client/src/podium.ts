import { HEAD, pose, type Cast } from './cast';
import type { Racer } from './hud';
import { label } from './labels';
import { cry, play } from './sound';
import type { View } from './world/biome';
import { halo } from './world/light';
import { Art, clamp, draw, hash, tone, } from './world/pixels';
import { part } from './world/rides/part';

/** First, second and third: which side of the winner, how high, and seconds until they turn up. */
const STEPS = [
  { side: 0, height: 62, after: 2, look: { ramp: ['#7a3d0c', '#c77812', '#ffbf2e', '#ffe27a', '#fff6cf'] } },
  { side: -1, height: 42, after: 1.2, look: { ramp: ['#35364d', '#6a6f8c', '#a9b0c8', '#d9deec', '#ffffff'] } },
  { side: 1, height: 28, after: 0.4, look: { ramp: ['#42190f', '#7d351b', '#b9602e', '#e2935a', '#ffd0a0'] } },
];
/** The narrowest step. People who tie share one, which gets wider, and then has rows. */
const WIDE = 48;
/** How much higher each row on a step is. */
const RISE = 18;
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

function step(place: number, wide: number, row: number) {
  const { look } = STEPS[place];
  const height = STEPS[place].height + row * RISE;
  const art = new Art(wide + 2, height + 2);
  part(art, look, '#ffffff', (piece) => {
    piece.rect(3, 6, wide - 4, height, tone(0.42)).rect(1, 1, wide, 7, tone(0.8)).rect(1, 7, wide, 2, tone(0.15));
    piece.rect(3, 9, 5, height, tone(0.6)).rect(wide - 6, 9, 5, height, tone(0.25));
  });
  if (!row) NUMBERS[place].forEach((dots, y) => [...dots].forEach((dot, x) => dot === '#' && art.rect(wide / 2 - 5 + x * 4, 13 + y * 3 - (height < 32 ? 2 : 0), 4, 3, '#120d1c')));
  return art.canvas;
}

/** The end of a game: the first three on a podium, and everyone else sulking on stands to either side. */
export class Podium {
  /** Who came first, second and third. A tie leaves the place after it empty. */
  private readonly steps: Racer[][];
  private readonly crowd: Racer[];
  private readonly landed = new Set<number>();
  private readonly pictures = new Map<string, HTMLCanvasElement>();

  /** Furthest first. */
  constructor(actors: Racer[]) {
    const place = ({ km }: Racer) => actors.findIndex((actor) => actor.km === km);
    this.steps = STEPS.map((_, i) => actors.filter((actor) => place(actor) === i));
    this.crowd = actors.filter((actor) => place(actor) >= STEPS.length);
  }

  /** Calls back with where each person is. `time` is since the game ended. */
  draw(view: View, cast: Cast, time: number, airborne: (name: string) => number, seen: (name: string, x: number) => void) {
    const { ctx, width, ground, snap } = view;
    const middle = snap(width / 2);
    const over = time > PARTY;
    const happy = this.steps.flat().length;
    const bounce = (i: number) => (over && i < happy ? Math.max(0, Math.sin(time * (5 + hash(i) * 3) + i * 2.4)) * 7 : 0);
    const heads: { actor: Racer; x: number; y: number }[] = [];
    const stand = (actor: Racer, x: number, floor: number, i: number, up = 0) => {
      const leap = airborne(actor.name) + bounce(i) + up;
      const mood = i < happy ? 'happy' : 'sad';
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
      rows[row].forEach((x, i) => stand(this.crowd[first + i], snap(middle + x), floor, first + i + happy));
      last = first;
    }

    halo(ctx, middle, ground - 100, 150, '#ffe9a0', over ? 0.5 : 0);
    const { gap: apart, most, wide } = this.sizes(this.crowd.length ? Math.max(near * 2 - 30, WIDE * 3) : width - 10);
    // The winner is in front, and lands last
    for (let place = STEPS.length - 1; place >= 0; place--) {
      const tied = this.steps[place];
      if (!tied.length) continue;
      const { side, height, after } = STEPS[place];
      const x = middle + (side * (wide[0] + wide[place])) / 2;
      const fall = clamp((time - after - 0.15) / 0.4);
      if (fall === 1 && !this.landed.has(place)) {
        this.landed.add(place);
        play('thud');
        cry(tied[0].character.id);
      }
      for (let row = Math.ceil(tied.length / most) - 1; row >= 0; row--) {
        const tall = height + row * RISE;
        const risen = Math.round((tall + 2) * clamp((time - after) / 0.25));
        if (risen) ctx.drawImage(this.picture(place, wide[place], row), 0, 0, wide[place] + 2, risen, snap(x - wide[place] / 2 - 1), ground + 3 - risen, wide[place] + 2, risen);
        if (!fall) continue;
        const people = tied.slice(row * most, (row + 1) * most);
        // Between the heads of the row in front
        const aside = tied.length > most ? (row % 2 ? 1 : -1) * (apart / 4) : 0;
        people.forEach((actor, i) => {
          const at = snap(x + aside + (i - (people.length - 1) / 2) * apart);
          stand(actor, at, ground + 3 - tall, this.steps.slice(0, place).flat().length + row * most + i, 300 * (1 - fall ** 2));
          if (place || !over) return;
          const head = heads.at(-1)!;
          ctx.drawImage(crown.canvas, at - 10, snap(head.y - 1 + Math.sin(time * 4) * 1.5));
          head.y -= 5;
        });
      }
    }
    label(view, heads.reverse().sort((a, b) => Number(b.actor.you ?? false) - Number(a.actor.you ?? false)));
    if (over) this.confetti(view, time - PARTY);
  }

  /** How far apart people on a step are, how many fit in a row, and how wide each step is. */
  private sizes(room: number) {
    const longest = Math.max(...this.steps.map(({ length }) => length));
    const fit = (gap: number) => {
      const widths = (most: number) => this.steps.map(({ length }) => Math.max(WIDE, Math.min(most, length) * gap + 14));
      let most = 1;
      for (; most < longest; most++) {
        const [first, second, third] = widths(most + 1);
        if (first + 2 * Math.max(second, third) > room) break;
      }
      return { gap, most, wide: widths(most) };
    };
    const rows = ({ most }: { most: number }) => Math.ceil(longest / most);
    return [34, 26, 20].map(fit).sort((a, b) => rows(a) - rows(b))[0];
  }

  private picture(place: number, wide: number, row: number) {
    const key = [place, wide, row].join();
    if (!this.pictures.has(key)) this.pictures.set(key, step(place, wide, row));
    return this.pictures.get(key)!;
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
