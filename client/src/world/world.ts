import { GROUND, type Biome, type Layer, type Live, type View } from './biome';
import { Art, clamp, fbm, hash, lerp, mod, noise, smooth } from './pixels';
import { BIOME_KM, Route } from './route';

/** Ground pixels per kilometre. */
export const KM = 360;
/** Screen pixels per art pixel, so slow layers glide instead of ticking. */
const FINE = 2;
/** Layers at least this near have a real border on the road. */
const NEAR = 0.4;
/** Half the width of a border, in art pixels. */
const EDGE = 80;

/** Which parts of a border belong to the next biome. Above ground whole columns switch, so grass keeps its roots. */
const taken = (x: number, y: number) => {
  const t = (x / (EDGE * 2)) * 1.3 - 0.15;
  return (y < 0 ? noise(x / 5, 0, 999, 3) * 0.6 + noise(x / 19, 0, 999, 4) * 0.4 : fbm(x / 26, y / 9, 999, 5, 3) * 1.6 - 0.3) < t;
};
/** A shoreline that curves in towards the road. `y` counts up from the road. */
const wet = (x: number, y: number) => y < 42 * (1 - (x / (EDGE * 2)) ** 1.6) + noise(x / 9, 0, 999, 6) * 5 - 4;
const mask = (keep: (x: number, y: number) => boolean) => {
  const art = new Art(EDGE * 2, 400);
  for (let y = 0; y < 400; y++) for (let x = 0; x < EDGE * 2; x++) if (keep(x, y - 300)) art.dot(x, y, '#000000');
  return art;
};
/** What stays of a layer at the border it arrives by and the one it leaves by. */
const LAND = [mask(taken), mask((x, y) => !taken(x, y))];
const SHORE = [mask((x, y) => wet(EDGE * 2 - x, -y)), mask((x, y) => wet(x, -y))];

/** Where to start a picture so that both ends of its stretch fall in a gap between the trees. */
const starts = new Map<Art, number>();
function gap(art: Art, length: number, hangs = false) {
  let best = starts.get(art);
  if (best !== undefined) return best;
  const tall = Array.from({ length: art.width }, (_, x) => {
    let count = 0;
    for (let y = 0; y < art.height; y++) if (art.solid(x, hangs ? y : art.height - 1 - y)) count = y;
    return count;
  });
  const crowd = tall.map((_, x) => {
    let sum = 0;
    for (let dx = -EDGE; dx <= EDGE; dx += 4) sum += tall[mod(x + dx, art.width)] ** 2 * (1 - Math.abs(dx) / EDGE / 1.5);
    return sum;
  });
  const cost = (x: number) => crowd[x] + crowd[mod(Math.round(x + length), art.width)];
  best = 0;
  for (let x = 0; x < art.width; x++) if (cost(x) < cost(best)) best = x;
  starts.set(art, best);
  return best;
}

/** Draws the road at any distance, with the cast on it. Knows nothing about the game. */
export class World {
  km = 0;
  /** Kilometres per second. The faster it goes, the softer the scenery gets, so the ride stays easy to see. */
  speed = 0;
  route = new Route(0);
  /** Draws whoever is on the road. */
  cast?: Live;
  shake = 0;
  /** Where on the screen `km` is, from 0 at the left to 1 at the right. */
  place = 0.22;

  private readonly ctx: CanvasRenderingContext2D;
  private readonly spare = document.createElement('canvas').getContext('2d')!;
  private readonly skies = new Map<Biome, Art>();
  private width = 1;
  private height = 1;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** About how many art pixels tall the view should be. */
    private readonly rows = 240,
  ) {
    this.ctx = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  /** The biome the traveller is standing in. */
  get biome() {
    return this.route.biome(Route.stretch(this.km));
  }

  private resize() {
    const width = this.canvas.clientWidth * devicePixelRatio;
    const height = this.canvas.clientHeight * devicePixelRatio;
    const scale = Math.max(1, Math.round(Math.min(height / this.rows, width / 190)));
    this.width = Math.max(1, Math.ceil(width / scale));
    this.height = Math.max(1, Math.ceil(height / scale));
    for (const { canvas } of [this.ctx, this.spare]) [canvas.width, canvas.height] = [this.width * FINE, this.height * FINE];
    this.skies.clear();
  }

  draw(time: number) {
    const { ctx, width, height, km, route } = this;
    const view: View = { ctx, width, height, ground: height - GROUND, scroll: km * KM, into: 0, time, find: () => 0, snap: (value) => Math.round(value * FINE) / FINE };
    const here = Route.stretch(km);
    const jolt = this.shake ? (hash(time * 60) - 0.5) * 2 * this.shake : 0;
    ctx.setTransform(FINE, 0, 0, FINE, 0, view.snap(jolt) * FINE);
    ctx.imageSmoothingEnabled = false;

    const scenes: { layer: Layer; stretch: number }[] = [];
    let covered = false;
    for (let stretch = Math.max(0, here - 1); stretch <= here + 2; stretch++) {
      if (!this.inSight(stretch)) break;
      const biome = route.biome(stretch);
      ctx.globalAlpha = covered ? this.arriving(stretch, 0) : 1;
      if (this.arriving(stretch + 1, 0) < 1) {
        this.sky(biome, view);
        covered = true;
      }
      for (const layer of biome.layers) scenes.push({ layer, stretch });
    }
    ctx.globalAlpha = 1;
    scenes.sort((a, b) => a.layer.depth - b.layer.depth);
    const front = scenes.findIndex(({ layer }) => layer.depth > 1);
    for (const { layer, stretch } of scenes.slice(0, front)) this.layer(layer, stretch, view);
    this.cast?.(view);
    const calm = 1 - clamp((this.speed - 0.35) * 2);
    if (calm) for (const { layer, stretch } of scenes.slice(front)) this.layer(layer, stretch, view, calm);
  }

  private border(stretch: number, depth: number) {
    return this.width * this.place + (stretch * BIOME_KM - this.km) * KM * depth;
  }

  private inSight(stretch: number) {
    return stretch * BIOME_KM - this.km < Math.max(1.4, (this.width * (1 - this.place) + EDGE) / KM / NEAR);
  }

  /** Kilometres a layer takes to come or go. The furthest take longest, and show up before you arrive. */
  private span = (depth: number) => lerp(1.9, 1, clamp(depth / NEAR));

  private arriving(stretch: number, depth: number) {
    return stretch ? smooth(clamp((this.km - stretch * BIOME_KM) / this.span(depth) + 0.7)) : 1;
  }

  /** How much of a far layer has risen, 0–1. */
  private presence(stretch: number, depth: number) {
    const left = smooth(clamp((this.km - (stretch + 1) * BIOME_KM) / this.span(depth) + 0.45));
    return this.arriving(stretch, depth) * (1 - left);
  }

  private sky(biome: Biome, { ctx, width, height, ground }: View) {
    let sky = this.skies.get(biome);
    if (!sky) this.skies.set(biome, (sky = biome.sky(width, height, ground)));
    ctx.drawImage(sky.canvas, 0, 0);
  }

  private layer(layer: Layer, stretch: number, shared: View, strength = 1) {
    const { ctx } = shared;
    const view: View = {
      ...shared,
      into: this.km - stretch * BIOME_KM,
      find: ({ art, depth, hangs }, column) => (art ? mod(this.border(stretch, depth) + column - gap(art, BIOME_KM * KM * depth, hangs) + 80, art.width) - 80 : 0),
    };
    const { depth } = layer;
    if (layer.air) {
      const presence = this.presence(stretch, Math.min(depth, NEAR)) * strength;
      if (presence < 0.02) return;
      if (presence > 0.98) return this.paint(layer, view);
      return this.through(view, presence, (onto) => this.paint(layer, onto));
    }
    if (depth < NEAR) {
      const presence = this.presence(stretch, depth);
      if (!presence) return;
      ctx.save();
      ctx.translate(0, view.snap((1 - presence) * ((layer.art?.height ?? 230) + 6)));
      this.paint(layer, view);
      return ctx.restore();
    }
    const [start, to] = [this.border(stretch, depth), this.border(stretch + 1, depth)].map(view.snap);
    const from = stretch ? start : -Infinity;
    if (to + EDGE < 0 || from - EDGE > view.width) return;
    ctx.globalAlpha = strength;
    this.window(layer, view, start, from + EDGE, to - EDGE);
    if (from + EDGE > 0) this.edge(layer, view, start, from, (layer.shore ? SHORE : LAND)[0], strength);
    if (to - EDGE < view.width) this.edge(layer, view, start, to, (layer.shore ? SHORE : LAND)[1], strength);
    ctx.globalAlpha = 1;
  }

  /** Draws a layer between two places on the screen. */
  private window(layer: Layer, view: View, start: number, from: number, to: number) {
    [from, to] = [Math.max(0, from), Math.min(view.width, to)];
    if (from >= to) return;
    const { ctx } = view;
    if (layer.live) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(from, 0, to - from, view.height);
      ctx.clip();
      layer.live(view);
      return ctx.restore();
    }
    this.tile(layer, view, start, from, to);
  }

  /** Draws the part of a layer at a border, with only its own patches left in. */
  private edge(layer: Layer, view: View, start: number, at: number, mask: Art, strength: number) {
    if (at + EDGE < 0 || at - EDGE > view.width) return;
    this.through(view, strength, (onto) => {
      this.window(layer, onto, start, at - EDGE, at + EDGE);
      onto.ctx.globalCompositeOperation = 'destination-in';
      onto.ctx.drawImage(mask.canvas, at - EDGE, view.ground - 300);
      onto.ctx.globalCompositeOperation = 'source-over';
    });
  }

  /** Paints on a spare canvas first, then puts that on the screen. */
  private through(view: View, strength: number, paint: (view: View) => void) {
    const { spare } = this;
    spare.setTransform(1, 0, 0, 1, 0, 0);
    spare.clearRect(0, 0, spare.canvas.width, spare.canvas.height);
    spare.setTransform(FINE, 0, 0, FINE, 0, 0);
    spare.imageSmoothingEnabled = false;
    paint({ ...view, ctx: spare });
    view.ctx.globalAlpha = strength;
    view.ctx.drawImage(spare.canvas, 0, 0, view.width, view.height);
    view.ctx.globalAlpha = 1;
  }

  private paint(layer: Layer, view: View) {
    if (layer.live) return layer.live(view);
    this.tile(layer, view, -view.scroll * layer.depth, 0, view.width);
  }

  private tile(layer: Layer, { ctx, ground, time, snap }: View, start: number, from: number, to: number) {
    const { art, fast, depth, drop = 0, hangs, wind = 0 } = layer;
    if (!art) return;
    const y = hangs ? drop : ground + drop - art.height;
    const origin = depth < NEAR || layer.air ? 0 : gap(art, BIOME_KM * KM * depth, hangs);
    const rush = fast ? clamp((this.speed - 0.35) * 1.4) : 0;
    const alpha = ctx.globalAlpha;
    for (const [picture, strength] of [[art, rush < 1 ? 1 : 0], [fast, rush]] as const) {
      if (!strength || !picture) continue;
      ctx.globalAlpha = alpha * strength;
      for (let x = from; x < to; ) {
        const column = mod(snap(x - start + origin + time * wind), art.width);
        const length = Math.min(to - x, art.width - column);
        ctx.drawImage(picture.canvas, column, 0, length, art.height, x, y, length, art.height);
        x += Math.max(1 / FINE, length);
      }
    }
    ctx.globalAlpha = alpha;
  }
}
