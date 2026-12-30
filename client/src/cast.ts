import type { Racer } from './hud';
import { KM, type View } from './world/biome';
import { frame, FLOOR, idle, still, X, type Character, type Mood, type Motion } from './world/characters';
import { halo } from './world/light';
import { lerp, mod } from './world/pixels';
import type { Journey, Ride } from './world/rides';

/** Idling repeats after this many seconds, so each frame is only drawn once. */
const LOOP = 14.4;
const STEPS = 15;
/** Light on every ride. The same in all biomes, so they never have to be drawn again on the way. */
const LIGHT = '#fff0cf';
const KEPT = 1200;
/** Seconds until a picture of someone that nobody has seen goes. Longer than their idling takes. */
const STALE = 20;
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
  // Slumped, and sobbing
  if (mood === 'sad') return { ...idle(at % 2.4), mood, squash: 0.1 + 0.09 * Math.abs(Math.sin((at / 1.2) * Math.PI * 2)), lean: 0.16, look: [0, 1] };
  return mood ? { ...idle(at % 2.4), mood, look: [0, 0] } : idle(at, 0, special);
}

interface Picture {
  key: string;
  paint: () => HTMLCanvasElement;
}

/** Draws people and their rides, and keeps every frame it has drawn. Several cameras can share one. */
export class Cast {
  private readonly people = new Map<string, HTMLCanvasElement>();
  /** When each of those was last seen, oldest first. */
  private readonly seen = new Map<string, number>();
  private readonly rides = new Map<string, HTMLCanvasElement>();
  /** What each person, and each ride, looked like a moment ago. */
  private readonly shown = new Map<string, HTMLCanvasElement>();
  private now = 0;
  /** Pictures that can still be painted this frame. */
  private spare = 0;

  draw(view: View, { actor, x, pose, leap, journey, t, effects }: Part) {
    const { ctx, ground, snap } = view;
    const y = ground + 3;
    const ride = journey?.ride;
    if (!journey || !ride) return this.stand(view, actor, x, y, pose, leap);

    const [seated, drive, after] = [journey.seated(t), journey.drive(t), journey.after(t)];
    const [km, up] = journey.at(t);
    const middle = snap(x - ride.seat[0] + (km - journey.km(t)) * KM);
    const moment = { view: { ...view, time: t }, x: middle, y: y - up, path: { km: (time: number) => journey.at(time)[0] - journey.km(time) + journey.road(time) }, drive, driving: journey.driving(t), seated, after, you: Boolean(actor.you) };
    const person = () => {
      if (seated === 1) return;
      const jump = seated ? ride.climb(seated) : leap;
      this.stand(view, actor, x, y, jump > 8 ? JUMP : pose, jump);
    };

    if (effects) ride.under?.(moment);
    if (ride.behind) person();
    if (!ride.gone?.(after)) {
      ctx.fillStyle = 'rgba(4,8,16,.5)';
      ctx.fillRect(middle - ride.shadow, ground + 2, ride.shadow * 2, 3);
      const driver = seated === 1 ? actor.character : undefined;
      const picture = this.picture(ride, Math.floor(t * ride.rate) % ride.frames, driver, ride.mood?.(t, drive));
      ctx.drawImage(this.frame(this.rides, actor.name + ride.id + driver?.id, view.time, picture), middle - ride.base[0], snap(y - up - ride.base[1]));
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
        const picture = this.picture(ride, tick, mood && character, mood);
        if (this.rides.has(picture.key)) continue;
        this.rides.set(picture.key, picture.paint());
        await new Promise((done) => setTimeout(done, 80));
      }
    }
  }

  /** `up` is how far off the floor they are. */
  stand({ ctx, snap, time, rim }: View, { name, character }: Racer, x: number, floor: number, motion: Motion, up = 0) {
    const y = floor - up;
    ctx.fillStyle = 'rgba(4,8,16,.5)';
    if (up < 40) ctx.fillRect(x - 12 + up / 8, floor - 1, 24 - up / 4, 3);
    if (character.glow) halo(ctx, x, y - 28, 60, character.glow, 0.4);
    const key = rim + character.id + (motion === JUMP ? 'jump' : motion.time.toFixed(2) + motion.mood);
    this.seen.delete(key);
    this.seen.set(key, time);
    for (const [old, at] of this.seen) {
      if (time - at < STALE && this.seen.size <= KEPT) break;
      this.seen.delete(old);
      this.people.delete(old);
    }
    ctx.drawImage(this.frame(this.people, name + character.id, time, { key, paint: () => frame(character, motion, rim).canvas }), x - X, snap(y - FLOOR));
  }

  private picture(ride: Ride, tick: number, driver?: Character, mood?: Mood): Picture {
    return { key: `${ride.id}${driver && mood ? driver.id + mood : ''}${tick}`, paint: () => ride.paint(tick, LIGHT, driver, mood).canvas };
  }

  /** Paints a few new pictures at a time. Whoever misses out keeps their last one a moment longer, so the road stays smooth. */
  private frame(kept: Map<string, HTMLCanvasElement>, who: string, time: number, { key, paint }: Picture) {
    if (time !== this.now) [this.now, this.spare] = [time, 1];
    let canvas = kept.get(key);
    if (!canvas && (this.spare > 0 || !this.shown.has(who))) {
      this.spare--;
      kept.set(key, (canvas = paint()));
    }
    canvas ??= this.shown.get(who)!;
    this.shown.set(who, canvas);
    return canvas;
  }
}
