import { EDGE, KM, LAP_KM, NEAR, type Layer, type Live, type View } from './biome';
import { clamp, hash, lerp, mod, smooth, type Point } from './pixels';
import { Route } from './route';

/** The scenery starts this far into its first lap, so its beginning is never on screen. */
const START = 1.2;
/** Far things that stand alone come round again after at least this many pixels, so there is only ever one in sight. */
const LONELY = 2000;

const lapAt = (road: number) => Math.max(0, Math.floor((road + START) / LAP_KM));
const startOf = (lap: number) => lap * LAP_KM - START;

/** Laps of the same biome, one after another. */
interface Run {
  stretch: number;
  first: number;
}

/** Draws the road at any distance, with the cast on it. Knows nothing about the game. */
export class World {
  km = 0;
  /** Kilometres of scenery gone by. On a good ride that is far more than `km`. */
  road = 0;
  /** How many of them go by for each real one. */
  rush = 1;
  /** Kilometres of scenery per second. The faster it goes, the softer the scenery gets, so the ride stays easy to see. */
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

  /** About how many art pixels tall the view should be. Takes effect when its size next changes. */
  rows = 450;
  /** How much road shows below the ground line when nothing covers it. The usual amount if not set. */
  below?: number;

  /** What is on the road so far, and the first lap that isn't decided yet. */
  private runs: Run[] = [];
  private next = 0;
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

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  /** The biome the traveller is standing in. */
  get biome() {
    return this.route.biome(this.stretch);
  }

  /** Which stretch of the route the traveller is on. */
  get stretch() {
    const here = lapAt(this.road);
    return this.runs.findLast(({ first }) => first <= here)?.stretch ?? Route.stretch(this.km);
  }

  /** Puts the traveller somewhere else altogether. */
  jump(km: number) {
    [this.km, this.road, this.runs, this.next] = [km, 0, [], 0];
  }

  /** Decides which biome each lap belongs to, just before it comes into view. */
  private look() {
    while (this.inSight(this.next)) {
      const stretch = Route.stretch(this.km + Math.max(0, startOf(this.next) - this.road) / this.rush);
      if (stretch > (this.runs.at(-1)?.stretch ?? -1)) this.runs.push({ stretch, first: this.next });
      this.next++;
    }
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
    this.look();
    const { ctx, width, height, road, route, runs } = this;
    const view: View = {
      ctx,
      width,
      height,
      ground: height - this.verge - Math.round(Math.max(0, this.covered / this.scale + 34 - this.verge)),
      scroll: road * KM,
      into: 0,
      time,
      rim: this.biome?.rim ?? '#ffffff',
      spots: () => [],
      snap: (value) => Math.round(value * this.fine) / this.fine,
    };
    const here = lapAt(road);
    const jolt = this.shake ? (hash(time * 60) - 0.5) * 2 * this.shake : 0;
    ctx.setTransform(this.fine, 0, 0, this.fine, 0, view.snap(jolt) * this.fine);
    ctx.imageSmoothingEnabled = false;

    const scenes: { layer: Layer; run: number; lap: number }[] = [];
    let covered = false;
    for (let run = Math.max(0, runs.findLastIndex(({ first }) => first < here)); run < runs.length; run++) {
      const biome = route.biome(runs[run].stretch);
      if (!biome) continue;
      ctx.globalAlpha = covered ? this.arriving(run, 0) : 1;
      if (this.arriving(run + 1, 0) < 1) {
        this.sky(biome.sky, view);
        covered = true;
      }
      const [first, end] = [runs[run].first, runs[run + 1]?.first ?? this.next];
      for (const layer of biome.layers) {
        if (layer.depth < NEAR || layer.air) scenes.push({ layer, run, lap: first });
        else for (let lap = Math.max(first, here - 1); lap < end; lap++) scenes.push({ layer, run, lap });
      }
    }
    ctx.globalAlpha = 1;
    scenes.sort((a, b) => a.layer.depth - b.layer.depth);
    const front = scenes.filter(({ layer }) => layer.depth <= 1).length;
    for (const { layer, run, lap } of scenes.slice(0, front)) this.layer(layer, run, lap, view, layer.live || layer.at !== undefined ? 1 - this.streaking(layer) : 1);
    this.cast?.(view);
    const calm = 1 - clamp((this.speed - 0.35) * 2);
    if (calm) for (const { layer, run, lap } of scenes.slice(front)) this.layer(layer, run, lap, view, calm);
    if (this.warp > 0.02 && !this.slow) this.bend(view.ground / height);
  }

  /** A fisheye lens, looking at the traveller. */
  private bend(ground: number) {
    const { ctx, spare, place, warp } = this;
    const { width, height } = ctx.canvas;
    const [middle, reach] = [width * place, width * Math.max(place, 1 - place)];
    const from = (x: number) => {
      const across = (x - middle) / reach;
      return middle + reach * (across - 0.27 * warp * across ** 3);
    };
    for (const context of [ctx, spare]) context.setTransform(1, 0, 0, 1, 0, 0);
    spare.clearRect(0, 0, width, height);
    spare.drawImage(ctx.canvas, 0, 0);
    const step = Math.ceil(width / 120);
    for (let x = 0; x < width; x += step) {
      const across = (x + step / 2 - middle) / reach;
      const tall = height * (1 - 0.34 * warp * across ** 2);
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

  /** Where a lap begins on the screen, for a depth. */
  private border(lap: number, depth: number) {
    return this.width * this.place + (startOf(lap) - this.road) * KM * depth;
  }

  private get verge() {
    return this.below ?? Math.round(Math.max(84, this.height * 0.2));
  }

  private inSight(lap: number) {
    return startOf(lap) - this.road < Math.max(1.4, (this.width * (1 - this.place) + EDGE) / KM / NEAR);
  }

  /** How close a layer is to nothing but streaks, 0–1. */
  private streaking = ({ depth, air }: Layer) => (depth < NEAR || air ? 0 : clamp((this.speed * KM * depth - 1300) / 1600));

  /** Kilometres since a run began. Below 0 while it is still ahead. */
  private past = (run: number) => (this.runs[run] ? this.road - startOf(this.runs[run].first) : -Infinity);

  /** Kilometres a layer takes to come or go. The furthest take longest, and show up before you arrive. */
  private span = (depth: number) => lerp(1.9, 1, clamp(depth / NEAR));

  private arriving(run: number, depth: number) {
    return run ? smooth(clamp(this.past(run) / this.span(depth) + 0.7)) : 1;
  }

  /** How much of a far layer has risen, 0–1. */
  private presence(run: number, depth: number) {
    return this.arriving(run, depth) * (1 - smooth(clamp(this.past(run + 1) / this.span(depth) + 0.45)));
  }

  private sky({ image, width = 0, height = 0, marks }: Layer, view: View) {
    const x = clamp(Math.round(view.width * 0.66 - marks!.sun[0][0]), Math.min(0, view.width - width), 0);
    const y = view.ground - height;
    view.ctx.drawImage(image!, x, y);
    if (y > 0) view.ctx.drawImage(image!, 0, 0, width, 1, x, 0, width, y);
  }

  /** Near layers end at a real border on the road, far ones sink and rise at the horizon, and air fades. */
  private layer(layer: Layer, run: number, lap: number, shared: View, strength = 1) {
    const { ctx, snap } = shared;
    const { depth } = layer;
    const presence = depth < NEAR || layer.air ? this.presence(run, Math.min(depth, NEAR)) : 1;
    if (presence * strength < 0.02) return;
    const sunk = depth < NEAR && !layer.air ? snap((1 - presence) * ((layer.height ?? 300) + 6)) : 0;
    const view: View = {
      ...shared,
      into: this.road - startOf(lap),
      spots: (of, name) => (of.marks?.[name] ?? []).map(([x, y]): Point => {
        const left = this.left(of, lap, shared) + x;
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
      const [from, to] = [lap ? this.border(lap, depth) : 0, this.border(lap + 1, depth)];
      ctx.beginPath();
      ctx.rect(from, 0, to - from, view.height);
      ctx.clip();
    }
    if (layer.live) layer.live(view);
    else this.picture(layer, lap, view);
    ctx.restore();
  }

  private repeats = ({ depth, at, air }: Layer) => at === undefined && (depth < NEAR || !!air);

  private left(layer: Layer, lap: number, { scroll, time, snap }: View) {
    const { depth, at, width = 0, wind = 0 } = layer;
    if (this.repeats(layer)) return snap(-scroll * depth - time * wind);
    const border = this.border(lap, depth);
    if (at === undefined) return snap(border - EDGE);
    const middle = border + at * KM * depth;
    const again = Math.ceil(LONELY / LAP_KM / KM / depth) * LAP_KM * KM * depth;
    return snap(middle + (depth < NEAR ? Math.max(0, Math.round((this.width / 2 - middle) / again)) * again : 0) - width / 2);
  }

  private top({ height = 0, drop = 0, hangs, sits }: Layer, ground: number) {
    return hangs ? drop : (sits ? ground + this.verge : ground) + drop - height;
  }

  private picture(layer: Layer, lap: number, view: View) {
    const { ctx } = view;
    const { image, fast, streaks, width = 1, height = 1 } = layer;
    const y = this.top(layer, view.ground);
    let x = this.left(layer, lap, view);
    if (this.repeats(layer)) {
      for (x = mod(x, width) - width; x < view.width; x += width) if (x + width > 0) ctx.drawImage(image!, x, y);
      return;
    }
    if (x > view.width || x + width < 0) return;
    const rush = fast ? clamp((this.speed - 0.35) * 1.4) : 0;
    const gone = streaks ? this.streaking(layer) : 0;
    const { globalAlpha } = ctx;
    if (rush < 1) ctx.drawImage(image!, x, y);
    ctx.globalAlpha = globalAlpha * rush;
    if (rush && gone < 1) ctx.drawImage(fast!, x, y);
    if (!gone) return;
    ctx.globalAlpha = globalAlpha * gone;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(streaks!, x, y, width, height);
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
