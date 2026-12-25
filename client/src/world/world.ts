import { GROUND, type Biome, type Layer, type Live, type View } from './biome';
import { biomes } from './biomes';
import { Art, bayer, clamp, hash, mod, smooth } from './pixels';

export const BIOME_KM = 3;
/** Ground pixels per kilometre. */
export const KM = 360;
const FADE_KM = 0.45;

const painted = new Map<string, Biome>();

/** Paints a biome the first time it is needed, and picks one of its looks. */
export function biomeAt(km: number, seed = 0) {
  const stretch = Math.max(0, Math.floor(km / BIOME_KM));
  const index = stretch % biomes.length;
  const look = (Math.floor(stretch / biomes.length) + seed) % biomes[index].looks;
  const key = `${index}/${look}`;
  if (!painted.has(key)) painted.set(key, biomes[index].make(look));
  return painted.get(key)!;
}

/** Checkerboards from empty to full, for dissolving one biome into the next. */
const MASKS = Array.from({ length: 17 }, (_, level) => {
  const art = new Art(4, 4);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (bayer(x, y) < level / 16) art.dot(x, y, '#000');
  return art.canvas;
});

const sheet = () => document.createElement('canvas').getContext('2d')!;

/** Draws the scenery at any distance, with the cast in it. Knows nothing about the game. */
export class World {
  km = 0;
  /** Changes which looks the biomes have. Share it, so everyone in a room sees the same world. */
  seed = 0;
  /** Kilometres per second. The faster it goes, the softer the scenery gets, so the ride stays easy to see. */
  speed = 0;
  /** Draws whoever is on the road. */
  cast?: Live;
  shake = 0;

  private readonly ctx: CanvasRenderingContext2D;
  private readonly spare = sheet();
  private skies = new Map<Biome, Art>();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** About how many art pixels tall the view should be. */
    private readonly rows = 250,
  ) {
    this.ctx = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  private resize() {
    const width = this.canvas.clientWidth * devicePixelRatio;
    const height = this.canvas.clientHeight * devicePixelRatio;
    const scale = Math.max(1, Math.round(Math.min(height / this.rows, width / 190)));
    this.canvas.width = Math.max(1, Math.ceil(width / scale));
    this.canvas.height = Math.max(1, Math.ceil(height / scale));
    this.spare.canvas.width = this.canvas.width;
    this.spare.canvas.height = this.canvas.height;
    this.skies.clear();
  }

  draw(time: number) {
    const { ctx, km } = this;
    const { width, height } = this.canvas;
    const view: View = { ctx, width, height, ground: height - GROUND, scroll: km * KM, time };
    const next = smooth(clamp((mod(km, BIOME_KM) - BIOME_KM + FADE_KM) / FADE_KM));

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.shake) ctx.translate(0, Math.round((hash(time * 60) - 0.5) * 2 * this.shake));
    this.blend(view, next, (biome, onto) => this.back(biome, onto));
    this.cast?.(view);
    const rush = clamp((this.speed - 0.35) * 2);
    if (rush === 1) return;
    ctx.globalAlpha = 1 - rush;
    this.blend(view, next, (biome, onto) => biome.front.forEach((layer) => this.layer(layer, onto)));
    ctx.globalAlpha = 1;
  }

  biome() {
    return biomeAt(this.km + FADE_KM / 2, this.seed);
  }

  /** Draws with this biome, dissolving into the next near its end. */
  private blend(view: View, next: number, paint: (biome: Biome, view: View) => void) {
    paint(biomeAt(this.km, this.seed), view);
    if (!next) return;
    const ctx = this.spare;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, view.width, view.height);
    paint(biomeAt(this.km + BIOME_KM, this.seed), { ...view, ctx });
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = ctx.createPattern(MASKS[Math.round(next * 16)], 'repeat')!;
    ctx.fillRect(0, 0, view.width, view.height);
    view.ctx.drawImage(this.spare.canvas, 0, 0);
  }

  private back(biome: Biome, view: View) {
    let sky = this.skies.get(biome);
    if (!sky) this.skies.set(biome, (sky = biome.sky(view.width, view.height, view.ground)));
    view.ctx.drawImage(sky.canvas, 0, 0);
    biome.back.forEach((layer) => this.layer(layer, view));
  }

  private layer(layer: Layer | Live, view: View) {
    if (typeof layer === 'function') return layer(view);
    const { art, fast, speed, drop = 0, hangs, wind = 0 } = layer;
    const { ctx, width, scroll, time } = view;
    const y = hangs ? drop : view.ground + drop - art.height;
    const from = Math.round(mod(scroll * speed + time * wind, art.width));
    const rush = fast ? clamp((this.speed - 0.35) * 1.4) : 0;
    const tile = ({ canvas }: Art) => {
      for (let x = -from; x < width; x += art.width) ctx.drawImage(canvas, x, y);
    };
    if (rush < 1) tile(art);
    if (!rush) return;
    ctx.globalAlpha = rush;
    tile(fast!);
    ctx.globalAlpha = 1;
  }
}
