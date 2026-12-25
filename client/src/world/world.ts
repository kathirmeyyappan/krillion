import type { Avatar } from './avatars';
import { GROUND, VERGE, type Biome, type Layer, type Prop, type View } from './biome';
import { biomes } from './biomes';
import type { Car } from './cars';
import { Art, clamp, dither, hash, mod, pick, smooth } from './pixels';

export const BIOME_KM = 3;
/** Ground pixels per kilometre. */
const KM = 620;
const FADE_KM = 0.45;

export const biomeAt = (km: number) => biomes[mod(Math.floor(km / BIOME_KM), biomes.length)];

const MASKS = Array.from({ length: 17 }, (_, level) => {
  const art = new Art(4, 4);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (dither(x, y, level / 16)) art.dot(x, y, '#000');
  return art.canvas;
});

/** Draws the road, the scenery and the traveller at any distance. Knows nothing about the game. */
export class World {
  km = 0;
  /** Kilometres per second, for dust, wheels and streaks. */
  speed = 0;
  avatar?: Avatar;
  car?: Car;
  /** Where the traveller stands, from 0 at the left to 1 at the right. */
  place = 0.2;
  /** Pixels the car is above the road, while it drops in. */
  lift = 0;
  shake = 0;

  private readonly ctx: CanvasRenderingContext2D;
  private scene = new Art(1, 1);
  private spare = new Art(1, 1);
  private readonly skies = new Map<string, Art>();
  private readonly tinted = new Art(96, 72);

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** About how many art pixels tall the view should be. */
    private readonly rows = 190,
  ) {
    this.ctx = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  private resize() {
    const width = this.canvas.clientWidth * devicePixelRatio;
    const height = this.canvas.clientHeight * devicePixelRatio;
    const scale = Math.max(1, Math.round(Math.min(height / this.rows, width / 150)));
    this.canvas.width = Math.max(1, Math.ceil(width / scale));
    this.canvas.height = Math.max(1, Math.ceil(height / scale));
    this.scene = new Art(this.canvas.width, this.canvas.height);
    this.spare = new Art(this.canvas.width, this.canvas.height);
    this.skies.clear();
  }

  draw(time: number) {
    const { ctx, km } = this;
    const { width, height } = this.canvas;
    const view: View = { ctx, width, height, ground: height - GROUND, scroll: km * KM, time };

    const into = mod(km, BIOME_KM);
    const next = smooth(clamp((into - BIOME_KM + FADE_KM) / FADE_KM));
    const here = biomeAt(km);
    const there = biomeAt(km + BIOME_KM);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.shake) ctx.translate(0, Math.round((hash(time * 60) - 0.5) * 2 * this.shake));

    this.backdrop(here, view);
    if (next > 0) {
      const { ctx: spare } = this.spare;
      spare.globalCompositeOperation = 'source-over';
      this.backdrop(there, { ...view, ctx: spare });
      spare.globalCompositeOperation = 'destination-in';
      spare.fillStyle = spare.createPattern(MASKS[Math.round(next * 16)], 'repeat')!;
      spare.fillRect(0, 0, width, height);
      ctx.drawImage(this.spare.canvas, 0, 0);
    }

    this.props(view, 0.5, 58, -5, (biome) => biome.far, 11);
    this.landmarks(view);
    this.ground(view);
    this.props(view, 1, 74, 3, (biome) => biome.near, 23);
    this.traveller(view, next > 0.5 ? there : here);
    (next > 0.5 ? there : here).air?.(view);
    this.streaks(view);
    this.props(view, 1.5, 210, GROUND + 4, (biome) => biome.front, 37);
  }

  private backdrop(biome: Biome, view: View) {
    const { ctx, width, height, ground, scroll } = view;
    let sky = this.skies.get(biome.name);
    if (!sky) {
      sky = new Art(width, height);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) sky.dot(x, y, pick(biome.sky, y / (ground + 4), x, y));
      }
      this.skies.set(biome.name, sky);
    }
    ctx.drawImage(sky.canvas, 0, 0);
    for (const layer of biome.backdrop) {
      if (typeof layer === 'function') layer(view);
      else this.tile(view, layer, ground + 6 - layer.art.height, scroll * layer.speed);
    }
  }

  private tile({ ctx, width }: View, { art }: Layer, y: number, scroll: number) {
    for (let x = -Math.round(mod(scroll, art.width)); x < width; x += art.width) ctx.drawImage(art.canvas, x, y);
  }

  private ground({ ctx, width, ground, scroll }: View) {
    const start = scroll - width * this.place;
    const y = ground - VERGE;
    for (let x = 0; x < width; ) {
      const at = start + x;
      const edge = (Math.floor(at / (BIOME_KM * KM)) + 1) * BIOME_KM * KM;
      const { ground: art } = biomeAt((at + 0.5) / KM);
      const from = Math.floor(mod(at, art.width));
      const length = Math.max(1, Math.min(width - x, art.width - from, Math.ceil(edge - at)));
      ctx.drawImage(art.canvas, from, 0, length, art.height, x, y, length, art.height);
      x += length;
    }
  }

  private stand({ ctx, time }: View, prop: Prop, x: number, bottom: number) {
    const art = typeof prop.art === 'function' ? prop.art(time) : prop.art;
    ctx.drawImage(art.canvas, Math.round(x - art.width / 2), Math.round(bottom - art.height + (prop.sink ?? 0)));
  }

  /** Scatters props at fixed places in the world, so driving back would show the same ones. */
  private props(view: View, speed: number, gap: number, offset: number, kind: (biome: Biome) => Prop[], seed: number) {
    const { width, ground, scroll } = view;
    const start = (scroll - width * this.place) * speed;
    for (let i = Math.floor((start - 100) / gap); i * gap < start + width + 100; i++) {
      const at = (i + hash(i, seed) * 0.8) * gap;
      const props = kind(biomeAt(at / speed / KM));
      let roll = hash(i, seed, 1) * props.reduce((sum, { weight = 1 }) => sum + weight, 0);
      const prop = props.find(({ weight = 1 }) => (roll -= weight) < 0);
      if (prop) this.stand(view, prop, at - start, ground + offset);
    }
  }

  private landmarks(view: View) {
    const { width, ground, scroll } = view;
    const speed = 0.72;
    const first = Math.floor((scroll - width) / KM / BIOME_KM);
    for (let index = first; index <= first + 2; index++) {
      const { landmarks } = biomeAt((index + 0.5) * BIOME_KM);
      landmarks.forEach((prop, i) => {
        const at = (index + (i + 0.5) / landmarks.length) * BIOME_KM * KM;
        const x = (at - scroll) * speed + width * 0.55;
        if (x > -160 && x < width + 160) this.stand(view, prop, x, ground + 2);
      });
    }
  }

  private traveller({ ctx, width, ground, time }: View, biome: Biome) {
    const { avatar, car, speed } = this;
    if (!avatar) return;
    const x = Math.round(width * this.place);
    const road = ground + 22;
    const { ctx: sprite, canvas } = this.tinted;
    sprite.globalCompositeOperation = 'source-over';
    sprite.clearRect(0, 0, canvas.width, canvas.height);
    const middle = canvas.width / 2;
    const floor = canvas.height - 4;

    ctx.fillStyle = 'rgba(10, 8, 24, 0.35)';
    const shadow = car ? car.width / 2 - this.lift / 4 : 8;
    for (let row = -2; row <= 2; row++) {
      const half = Math.round(shadow * Math.sqrt(1 - (row / 3) ** 2));
      if (half > 0) ctx.fillRect(x - half, road + row, half * 2, 1);
    }

    if (car) {
      const bounce = speed > 0.01 ? Math.round(Math.sin(time * 22) * clamp(speed * 1.5) * 0.7) : 0;
      if (biome.dark) this.headlights(ctx, x + car.width / 2 - 2, road - 12);
      car.draw(sprite, avatar, { x: middle, y: floor, turn: this.km * 40, bounce, time });
    } else {
      avatar.draw(sprite, middle, floor, time);
    }
    sprite.globalCompositeOperation = 'source-atop';
    [sprite.fillStyle, sprite.globalAlpha] = biome.light;
    sprite.fillRect(0, 0, canvas.width, canvas.height);
    sprite.globalAlpha = 1;
    ctx.drawImage(canvas, x - middle, Math.round(road - floor - this.lift));

    if (car && speed > 0.05) {
      ctx.fillStyle = biome.dust;
      for (let i = 0; i < 22; i++) {
        const age = mod(time * 2.4 + hash(i, 5), 1);
        const size = Math.round((1 - age) * 3 * clamp(speed * 1.6));
        if (!size) continue;
        ctx.fillRect(
          Math.round(x - car.width / 2 + 4 - age * (14 + speed * 46) * (0.6 + hash(i, 6))),
          Math.round(road - age * 13 * hash(i, 8)),
          size,
          size,
        );
      }
    }
  }

  private headlights(ctx: CanvasRenderingContext2D, x: number, y: number) {
    for (let dx = 0; dx < 70; dx++) {
      const half = 2 + dx * 0.2;
      for (let dy = -half; dy < half; dy++) {
        if (!dither(x + dx, Math.round(y + dy + dx * 0.1), 0.5 * (1 - dx / 70))) continue;
        ctx.fillStyle = 'rgba(255, 232, 160, 0.55)';
        ctx.fillRect(Math.round(x + dx), Math.round(y + dy + dx * 0.1), 1, 1);
      }
    }
  }

  private streaks({ ctx, width, ground, time }: View) {
    const strength = clamp((this.speed - 0.7) / 0.8);
    if (!strength) return;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.5 * strength})`;
    for (let i = 0; i < 14; i++) {
      const length = 20 + hash(i, 1) * 50 * strength;
      const x = width - mod(hash(i, 2) * width * 2 + time * (500 + hash(i, 3) * 500), width + 90);
      ctx.fillRect(Math.round(x), Math.round(hash(i, Math.floor(time * 2 + hash(i, 4))) * (ground + 20)), Math.round(length), 1);
    }
  }
}
