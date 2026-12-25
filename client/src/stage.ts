import { Hud, type Racer } from './hud';
import { KM, type View } from './world/biome';
import { frame, FLOOR, idle, still, X, type Character, type Mood, type Motion } from './world/characters';
import { halo } from './world/light';
import { clamp, lerp, mod } from './world/pixels';
import { Outing, Roam, type Journey } from './world/rides/outing';
import { backfire, fumes, startled } from './world/rides/smoke';
import { FRAMES, MIDDLE, RATE, ROAD, SEAT, tractor } from './world/rides/tractor';
import { Route } from './world/route';
import { World } from './world/world';

export interface Actor extends Racer {
  /** Kilometres they are about to travel. `km` is where they are before that. */
  gained: number;
}

/** Idling repeats after this many seconds, so each frame is only drawn once. */
const LOOP = 14.4;
const STEPS = 15;
/** Between people standing in the same place. */
const APART = 46;
const KEPT = 900;
const JUMP: Motion = { ...still, mood: 'happy', squash: -0.12, arms: [1.6, 1.6], drag: [0, -1.5], look: [1, 0] };

/** The road with everyone on it. Knows who they are and where they are going, but not why. */
export class Stage {
  actors: Actor[] = [];
  /** Overrides what you are up to. */
  mood?: Mood;
  /** CSS pixels covered at the bottom. */
  cover = 0;

  private readonly world: World;
  private readonly hud?: Hud;
  private readonly leaps = new Map<string, { began: number; height: number }>();
  /** Where everyone was last drawn, as parts of the screen's width. */
  private readonly seen = new Map<string, number>();
  private readonly sprites = new Map<string, HTMLCanvasElement>();
  private journey?: Journey;
  private began = 0;
  private time = 0;

  constructor(canvas: HTMLCanvasElement, seed: number, hud?: Hud) {
    this.world = new World(canvas);
    this.world.route = new Route(seed);
    this.hud = hud;
    canvas.onpointerdown = ({ clientX }) => {
      const [name] = [...this.seen].find(([, at]) => Math.abs(at * canvas.clientWidth - clientX) < 40) ?? [];
      if (name) this.leap(name);
    };
    requestAnimationFrame(this.step);
  }

  private get you() {
    return this.actors.find((actor) => actor.you);
  }

  /** Makes someone jump, in art pixels. */
  leap(name: string, height = 26) {
    if (this.airborne(name) < height) this.leaps.set(name, { began: this.time, height });
  }

  private airborne(name: string) {
    const leap = this.leaps.get(name);
    if (!leap) return 0;
    const t = (this.time - leap.began) / (0.1 + leap.height * 0.012);
    return t < 1 ? Math.sin(t * Math.PI) * leap.height : 0;
  }

  /** Loads the road up to a distance. */
  ready = (km: number) => this.world.route.ready(this.world.km, km);

  /** Draws the ride before it is needed, a little at a time. */
  async warm() {
    for (let n = 0; n < FRAMES; n++) {
      for (const mood of [undefined, 'calm', 'shock'] as const) {
        this.tractor(n, mood && this.you?.character, mood);
        await new Promise(requestAnimationFrame);
      }
    }
  }

  /** Drives on forever. */
  roam(speed: number) {
    this.journey = new Roam(this.world.km, speed);
    this.began = this.time;
  }

  /** Takes everyone as far as they gained. Done once you are back on your feet. */
  go() {
    const { km = 0, gained = 0 } = this.you ?? {};
    const outing = new Outing(km, gained);
    this.journey = outing;
    this.began = this.time;
    return new Promise((done) => setTimeout(done, outing.done * 1000));
  }

  private step = (now: number) => {
    const { world, journey, you } = this;
    const dt = Math.min(0.1, now / 1000 - this.time);
    this.time = now / 1000;
    const t = this.time - this.began;
    const seated = journey?.seated(t) ?? 0;
    const ease = 1 - Math.exp(-dt * 2.6);
    world.km = journey?.km(t) ?? you?.km ?? 0;
    world.speed = journey ? (journey.km(t + 0.03) - journey.km(t - 0.03)) / 0.06 : 0;
    world.shake = seated === 1 ? backfire(t) * 1.2 : 0;
    world.place += ((seated ? 0.3 : 0.22) - world.place) * ease;
    world.covered += (this.cover - world.covered) * (1 - Math.exp(-dt * 9));
    world.cast = (view) => this.cast(view, t, seated);
    world.draw(this.time);
    document.documentElement.style.setProperty('--contrast', world.route.contrast(Route.stretch(world.km)));
    this.hud?.update(this.actors.map((actor) => ({ ...actor, km: actor.you ? world.km : actor.km + actor.gained * this.progress(t) })), world.route);
    if (journey instanceof Outing && t > journey.over) this.journey = undefined;
    requestAnimationFrame(this.step);
  };

  private progress = (t: number) => (this.journey instanceof Outing ? this.journey.progress(t) : 0);

  private get biome() {
    const { name = '', rim = '#ffffff', idle: special } = this.world.biome ?? {};
    return { name, rim, special };
  }

  private cast(view: View, t: number, seated: number) {
    const { journey, you } = this;
    if (!you) return;
    const { ctx, width, ground, snap } = view;
    this.seen.clear();
    const [x, y] = [snap(width * this.world.place), ground + 3];
    const crowd = this.actors.filter((actor) => actor !== you);
    crowd.forEach((actor, i) => {
      const km = actor.km + (this.progress(t) > 0.5 ? actor.gained : 0);
      const at = x + (km - this.world.km) * KM + (i + 1) * APART;
      if (at > -APART && at < width + APART) this.stand(view, actor, snap(at), y, this.pose(i + 1));
    });

    const ride = journey?.ride?.(t);
    if (ride !== undefined) {
      const middle = snap(x - SEAT[0] + (ride - this.world.km) * KM);
      const full = seated === 1;
      ctx.fillStyle = 'rgba(4,8,16,.5)';
      ctx.fillRect(middle - 56, ground + 2, 112, 3);
      fumes({ ...view, time: t }, { km: journey!.ride! }, middle, y);
      halo(ctx, middle + 54, y - 24, 46, '#ffd98a', 0.5);
      ctx.drawImage(this.tractor(Math.floor(t * RATE) % FRAMES, full ? you.character : undefined, startled(t) ? 'shock' : 'calm'), middle - MIDDLE, snap(y - ROAD));
      if (full) return;
    }
    this.stand(view, you, x, y, this.pose(0, this.mood), seated && seated * -SEAT[1] + Math.sin(seated * Math.PI) * 24);
  }

  private pose(i: number, mood?: Mood) {
    const time = Math.floor(mod(this.time + i * 3.1, LOOP) * STEPS) / STEPS;
    const motion = idle(time, 0, this.biome.special);
    if (mood === 'happy') return { ...idle((time % 2.4) + 2.4, 0), mood };
    return mood ? { ...idle(time % 2.4, 0), mood, look: [0, mood === 'sad' ? 1 : 0] as Motion['look'] } : motion;
  }

  private stand({ ctx, snap, ground, width }: View, { name, character }: Actor, x: number, y: number, pose: Motion, climb = 0) {
    const up = climb || this.airborne(name);
    const motion = up > 8 ? JUMP : pose;
    this.seen.set(name, x / width);
    ctx.fillStyle = 'rgba(4,8,16,.5)';
    if (!climb) ctx.fillRect(x - 12 + up / 8, ground + 2, 24 - up / 4, 3);
    if (character.glow) halo(ctx, x, y - 28 - up, 60, character.glow, 0.4);
    const key = motion === JUMP ? 'jump' : `${motion.time.toFixed(2)}${motion.mood}`;
    ctx.drawImage(
      this.sprite(`${character.id}${key}`, () => frame(character, motion, this.biome.rim).canvas),
      x - X,
      snap(y - FLOOR - up),
    );
  }

  private tractor(n: number, driver?: Character, mood: Mood = 'calm') {
    const key = driver ? driver.id + mood : '';
    return this.sprite(`tractor${key}${n}`, () => tractor(driver ?? null, n, this.biome.rim, mood).canvas);
  }

  private sprite(id: string, make: () => HTMLCanvasElement) {
    const key = this.biome.name + id;
    let sprite = this.sprites.get(key);
    if (!sprite) {
      if (this.sprites.size > KEPT) this.sprites.clear();
      this.sprites.set(key, (sprite = make()));
    }
    return sprite;
  }
}
