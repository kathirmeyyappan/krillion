import type { Racer } from './hud';
import { KM, type View } from './world/biome';
import { frame, FLOOR, idle, still, X, type Character, type Mood, type Motion } from './world/characters';
import { halo } from './world/light';
import { lerp, mod } from './world/pixels';
import type { Journey, Ride } from './world/rides';
import type { World } from './world/world';

/** Idling repeats after this many seconds, so each frame is only drawn once. */
const LOOP = 14.4;
const STEPS = 15;
const KEPT = 1200;
const JUMP: Motion = { ...still, mood: 'happy', squash: -0.12, arms: [1.6, 1.6], drag: [0, -1.5], look: [1, 0] };

/** From someone's feet to just over their head. */
export const HEAD = 62;

export interface Part {
  actor: Racer;
  /** Where they stand, or would if they got off. */
  x: number;
  pose: Motion;
  /** How far off the ground they jumped. */
  leap: number;
  journey?: Journey;
  /** Seconds into the journey. */
  t: number;
  /** Smoke, flames and sparkles. */
  effects: boolean;
}

/** What someone does while they wait. `offset` keeps a crowd from moving as one. */
export function pose(time: number, offset: number, special?: (motion: Motion, t: number) => Motion, mood?: Mood): Motion {
  const at = Math.floor(mod(time + offset, LOOP) * STEPS) / STEPS;
  if (mood === 'happy') return { ...idle((at % 2.4) + 2.4), mood };
  return mood ? { ...idle(at % 2.4), mood, look: [0, mood === 'sad' ? 1 : 0] } : idle(at, 0, special);
}

/** Draws people and their rides, and keeps every frame it has drawn. */
export class Cast {
  private readonly sprites = new Map<string, HTMLCanvasElement>();

  constructor(private readonly world: World) {}

  draw(view: View, { actor, x, pose, leap, journey, t, effects }: Part) {
    const { ctx, ground, snap } = view;
    const y = ground + 3;
    const ride = journey?.ride;
    if (!journey || !ride) return this.stand(view, actor.character, x, y, pose, leap);

    const [seated, drive, after] = [journey.seated(t), journey.drive(t), journey.after(t)];
    const [km, up] = journey.at(t);
    const middle = snap(x - ride.seat[0] + (km - journey.km(t)) * KM);
    const moment = { view: { ...view, time: t }, x: middle, y: y - up, path: { km: (time: number) => journey.at(time)[0] }, drive, seated, after, you: Boolean(actor.you) };
    const person = () => {
      if (seated === 1) return;
      const jump = seated ? ride.climb(seated) : leap;
      this.stand(view, actor.character, x, y, jump > 8 ? JUMP : pose, jump);
    };

    if (effects) ride.under?.(moment);
    if (ride.behind) person();
    if (!ride.gone?.(after)) {
      ctx.fillStyle = 'rgba(4,8,16,.5)';
      ctx.fillRect(middle - ride.shadow, ground + 2, ride.shadow * 2, 3);
      const picture = this.ride(ride, Math.floor(t * ride.rate) % ride.frames, seated === 1 ? actor.character : undefined, ride.mood?.(t, drive));
      ctx.drawImage(picture, middle - ride.base[0], snap(y - up - ride.base[1]));
    }
    if (!ride.behind) person();
    if (effects) ride.over?.(moment);
  }

  /** How high the top of someone is, wherever they are sitting. */
  top({ leap, journey, t }: Part) {
    const ride = journey?.ride;
    if (!ride) return HEAD + leap;
    return lerp(HEAD + leap, ride.base[1] + journey.at(t)[1], journey.seated(t));
  }

  /** Draws a ride before it is needed, a little at a time. */
  async warm(ride: Ride, character: Character) {
    for (const mood of [undefined, ...ride.moods]) {
      for (let tick = 0; tick < ride.frames; tick++) {
        this.ride(ride, tick, mood && character, mood);
        await new Promise(requestAnimationFrame);
      }
    }
  }

  /** `up` is how far off the floor they are. */
  stand({ ctx, snap }: View, character: Character, x: number, floor: number, motion: Motion, up = 0) {
    const y = floor - up;
    ctx.fillStyle = 'rgba(4,8,16,.5)';
    if (up < 40) ctx.fillRect(x - 12 + up / 8, floor - 1, 24 - up / 4, 3);
    if (character.glow) halo(ctx, x, y - 28, 60, character.glow, 0.4);
    const key = motion === JUMP ? 'jump' : motion.time.toFixed(2) + motion.mood;
    ctx.drawImage(this.sprite(character.id + key, () => frame(character, motion, this.rim).canvas), x - X, snap(y - FLOOR));
  }

  private ride(ride: Ride, tick: number, driver?: Character, mood?: Mood) {
    return this.sprite(`${ride.id}${driver && mood ? driver.id + mood : ''}${tick}`, () => ride.paint(tick, this.rim, driver, mood).canvas);
  }

  private get rim() {
    return this.world.biome?.rim ?? '#ffffff';
  }

  private sprite(id: string, make: () => HTMLCanvasElement) {
    const key = this.rim + id;
    let sprite = this.sprites.get(key);
    if (!sprite) {
      if (this.sprites.size > KEPT) this.sprites.clear();
      this.sprites.set(key, (sprite = make()));
    }
    return sprite;
  }
}
