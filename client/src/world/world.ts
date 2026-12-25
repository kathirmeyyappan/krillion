import { GROUND, type Biome, type Layer, type Live, type View } from './biome';
import { biomes } from './biomes';
import { Art, bayer, clamp, hash, mod, smooth } from './pixels';

export const BIOME_KM = 3;
/** Ground pixels per kilometre. */
export const KM = 620;
const FADE_KM = 0.45;

export const biomeAt = (km: number) => biomes[mod(Math.floor(km / BIOME_KM), biomes.length)];

/** Checkerboards from empty to full, for dissolving one biome into the next. */
const MASKS = Array.from({ length: 17 }, (_, level) => {
  const art = new Art(4, 4);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (bayer(x, y) < level / 16) art.dot(x, y, '#000');
  return art.canvas;
});

/** Draws the scenery at any distance, with the cast in it. Knows nothing about the game. */
export class World {
  km = 0;
  /** Draws whoever is on the road. */
  cast?: Live;
  shake = 0;

  private readonly ctx: CanvasRenderingContext2D;
  private spare = new Art(1, 1);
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
    this.spare = new Art(this.canvas.width, this.canvas.height);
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
    this.blend(view, next, (biome, onto) => biome.front.forEach((layer) => this.layer(layer, onto)));
  }

  biome() {
    return biomeAt(this.km + FADE_KM / 2);
  }

  /** Draws with this biome, dissolving into the next near its end. */
  private blend(view: View, next: number, paint: (biome: Biome, view: View) => void) {
    paint(biomeAt(this.km), view);
    if (!next) return;
    const { ctx } = this.spare;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, view.width, view.height);
    paint(biomeAt(this.km + BIOME_KM), { ...view, ctx });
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
    const { art, speed, drop = 0, hangs, wind = 0 } = layer;
    const y = hangs ? drop : view.ground + drop - art.height;
    const from = Math.round(mod(view.scroll * speed + view.time * wind, art.width));
    for (let x = -from; x < view.width; x += art.width) view.ctx.drawImage(art.canvas, x, y);
  }
}
