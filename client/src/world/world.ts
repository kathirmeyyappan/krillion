import { BIOME_KM, EDGE, KM, NEAR, type Layer, type Live, type View } from './biome';
import { clamp, hash, lerp, mod, smooth, type Point } from './pixels';
import { Route } from './route';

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
  /** CSS pixels covered at the bottom. The road moves up to stay in view. */
  covered = 0;
  /** How far the view stretches towards its edges, 0–1. */
  warp = 0;

  private readonly ctx: CanvasRenderingContext2D;
  private readonly spare = document.createElement('canvas').getContext('2d')!;
  /** Steps per art pixel. Two where art pixels are big enough to see slow layers tick, unless the computer can't keep up. */
  private fine = 1;
  private scale = 1;
  private slow = false;
  private late = 0;
  private last = 0;
  private width = 1;
  private height = 1;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** About how many art pixels tall the view should be. */
    private readonly rows = 450,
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
    const scale = Math.max(1, Math.round(Math.min(height / this.rows, width / 340)));
    this.scale = scale / devicePixelRatio;
    this.fine = !this.slow && this.scale > 1.2 ? 2 : 1;
    this.width = Math.max(1, Math.ceil(width / scale));
    this.height = Math.max(1, Math.ceil(height / scale));
    for (const { canvas } of [this.ctx, this.spare]) [canvas.width, canvas.height] = [this.width * this.fine, this.height * this.fine];
  }

  draw(time: number) {
    this.keepUp();
    const { ctx, width, height, km, route } = this;
    const view: View = {
      ctx,
      width,
      height,
      ground: height - this.verge - Math.round(Math.max(0, this.covered / this.scale + 34 - this.verge)),
      scroll: km * KM,
      into: 0,
      time,
      spots: () => [],
      snap: (value) => Math.round(value * this.fine) / this.fine,
    };
    const here = Route.stretch(km);
    const jolt = this.shake ? (hash(time * 60) - 0.5) * 2 * this.shake : 0;
    ctx.setTransform(this.fine, 0, 0, this.fine, 0, view.snap(jolt) * this.fine);
    ctx.imageSmoothingEnabled = false;

    const scenes: { layer: Layer; stretch: number }[] = [];
    let covered = false;
    for (let stretch = Math.max(0, here - 1); stretch <= here + 2; stretch++) {
      if (!this.inSight(stretch)) break;
      const biome = route.biome(stretch);
      if (!biome) continue;
      ctx.globalAlpha = covered ? this.arriving(stretch, 0) : 1;
      if (this.arriving(stretch + 1, 0) < 1) {
        this.sky(biome.sky, view);
        covered = true;
      }
      for (const layer of biome.layers) scenes.push({ layer, stretch });
    }
    ctx.globalAlpha = 1;
    scenes.sort((a, b) => a.layer.depth - b.layer.depth);
    const front = scenes.filter(({ layer }) => layer.depth <= 1).length;
    for (const { layer, stretch } of scenes.slice(0, front)) this.layer(layer, stretch, view);
    this.cast?.(view);
    const calm = 1 - clamp((this.speed - 0.35) * 2);
    if (calm) for (const { layer, stretch } of scenes.slice(front)) this.layer(layer, stretch, view, calm);
    if (this.warp > 0.02 && !this.slow) this.bend(view.ground / height);
  }

  /** Stretches the edges of the finished picture, away from the traveller. */
  private bend(ground: number) {
    const { ctx, spare, place, warp } = this;
    const { width, height } = ctx.canvas;
    const [middle, reach] = [width * place, width * Math.max(place, 1 - place)];
    const from = (x: number) => {
      const across = (x - middle) / reach;
      return middle + reach * (across - 0.2 * warp * across ** 3);
    };
    for (const context of [ctx, spare]) context.setTransform(1, 0, 0, 1, 0, 0);
    spare.clearRect(0, 0, width, height);
    spare.drawImage(ctx.canvas, 0, 0);
    const step = Math.ceil(width / 40);
    for (let x = 0; x < width; x += step) {
      const across = (x + step / 2 - middle) / reach;
      const tall = height * (1 - 0.14 * warp * across ** 2);
      ctx.drawImage(spare.canvas, from(x), (height - tall) * ground, from(x + step) - from(x), tall, x, 0, step, height);
    }
  }

  private keepUp() {
    const now = performance.now();
    const gap = now - this.last;
    this.last = now;
    // Long gaps are a hidden tab.
    if (gap < 200) this.late = clamp(this.late + (gap > 24 ? 1 : -1), 0, 20);
    if (this.late < 20 || this.slow) return;
    this.slow = true;
    this.resize();
  }

  /** Where a stretch of road begins on the screen, for a depth. */
  private border(stretch: number, depth: number) {
    return this.width * this.place + (Route.start(stretch) - this.km) * KM * depth;
  }

  /** How much road shows below the ground line when nothing covers it. */
  private get verge() {
    return Math.round(Math.max(84, this.height * 0.2));
  }

  private inSight(stretch: number) {
    return Route.start(stretch) - this.km < Math.max(1.4, (this.width * (1 - this.place) + EDGE) / KM / NEAR);
  }

  /** Kilometres a layer takes to come or go. The furthest take longest, and show up before you arrive. */
  private span = (depth: number) => lerp(1.9, 1, clamp(depth / NEAR));

  private arriving(stretch: number, depth: number) {
    return stretch ? smooth(clamp((this.km - Route.start(stretch)) / this.span(depth) + 0.7)) : 1;
  }

  /** How much of a far layer has risen, 0–1. */
  private presence(stretch: number, depth: number) {
    const left = smooth(clamp((this.km - Route.start(stretch + 1)) / this.span(depth) + 0.45));
    return this.arriving(stretch, depth) * (1 - left);
  }

  private sky({ image, width = 0, height = 0, marks }: Layer, view: View) {
    const x = clamp(Math.round(view.width * 0.66 - marks!.sun[0][0]), Math.min(0, view.width - width), 0);
    const y = view.ground - height;
    view.ctx.drawImage(image!, x, y);
    if (y > 0) view.ctx.drawImage(image!, 0, 0, width, 1, x, 0, width, y);
  }

  /** Near layers end at a real border on the road, far ones sink and rise at the horizon, and air fades. */
  private layer(layer: Layer, stretch: number, shared: View, strength = 1) {
    const { ctx, snap } = shared;
    const { depth } = layer;
    const presence = depth < NEAR || layer.air ? this.presence(stretch, Math.min(depth, NEAR)) : 1;
    if (presence < 0.02) return;
    const sunk = depth < NEAR && !layer.air ? snap((1 - presence) * ((layer.height ?? 300) + 6)) : 0;
    const view: View = {
      ...shared,
      into: this.km - Route.start(stretch),
      spots: (of, name) => (of.marks?.[name] ?? []).map(([x, y]): Point => {
        const left = this.left(of, stretch, shared) + x;
        return [this.repeats(of) ? mod(left + 100, of.width!) - 100 : left, this.top(of, shared.ground) + y];
      }),
    };
    if (layer.air && layer.live) {
      if (presence * strength > 0.98) return layer.live(view);
      return this.through(view, presence * strength, layer.live);
    }
    ctx.save();
    ctx.globalAlpha = strength * (layer.air ? presence : 1);
    ctx.translate(0, sunk);
    if (layer.live && depth >= NEAR) {
      const [from, to] = [stretch ? this.border(stretch, depth) : 0, this.border(stretch + 1, depth)];
      ctx.beginPath();
      ctx.rect(from, 0, to - from, view.height);
      ctx.clip();
    }
    if (layer.live) layer.live(view);
    else this.picture(layer, stretch, view);
    ctx.restore();
  }

  private repeats = ({ depth, at, air }: Layer) => at === undefined && (depth < NEAR || !!air);

  private left(layer: Layer, stretch: number, { scroll, time, snap }: View) {
    const { depth, at, width = 0, wind = 0 } = layer;
    if (this.repeats(layer)) return snap(-scroll * depth - time * wind);
    const border = this.border(stretch, depth);
    return snap(at === undefined ? border - EDGE : border + at * KM * depth - width / 2);
  }

  private top({ height = 0, drop = 0, hangs, sits }: Layer, ground: number) {
    return hangs ? drop : (sits ? ground + this.verge : ground) + drop - height;
  }

  private picture(layer: Layer, stretch: number, view: View) {
    const { ctx } = view;
    const { image, fast, width = 1 } = layer;
    const y = this.top(layer, view.ground);
    let x = this.left(layer, stretch, view);
    if (this.repeats(layer)) {
      for (x = mod(x, width) - width; x < view.width; x += width) if (x + width > 0) ctx.drawImage(image!, x, y);
      return;
    }
    if (x > view.width || x + width < 0) return;
    const rush = fast ? clamp((this.speed - 0.35) * 1.4) : 0;
    if (rush < 1) ctx.drawImage(image!, x, y);
    if (!rush) return;
    ctx.globalAlpha *= rush;
    ctx.drawImage(fast!, x, y);
  }

  /** Paints on a spare canvas first, then puts that on the screen. */
  private through(view: View, strength: number, paint: Live) {
    const { spare } = this;
    spare.setTransform(this.fine, 0, 0, this.fine, 0, 0);
    spare.clearRect(0, 0, view.width, view.height);
    spare.imageSmoothingEnabled = false;
    paint({ ...view, ctx: spare });
    view.ctx.globalAlpha = strength;
    view.ctx.drawImage(spare.canvas, 0, 0, view.width, view.height);
    view.ctx.globalAlpha = 1;
  }
}
