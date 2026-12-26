import { Cast, pose } from './cast';
import type { Racer } from './hud';
import { label } from './labels';
import { Podium } from './podium';
import { cry, hum, play } from './sound';
import { KM, type View } from './world/biome';
import { bubble, type Feeling } from './world/bubble';
import type { Mood } from './world/characters';
import { clamp, lerp } from './world/pixels';
import { Outing, RIDES, Roam, type Beat, type Journey, type Ride } from './world/rides';
import type { Route } from './world/route';
import { World } from './world/world';

export interface Actor extends Racer {
  /** Kilometres they are about to travel. `km` is where they are before that. */
  gained: number;
  ride?: Ride;
}

/** Between people standing in the same place. */
const APART = 46;
/** Rides that get smoke and flames at once, nearest first. */
const EFFECTS = 5;

interface Remark {
  feeling: Feeling;
  began: number;
  /** When whoever said it left the screen. */
  left?: number;
  y?: number;
}

/** Shows where everyone is, on every frame. */
export interface Display {
  update(racers: Racer[], route: Route): void;
}

/** The road with everyone on it. Knows who they are and where they are going, but not why. */
export class Stage {
  actors: Actor[] = [];
  /** Overrides what you are up to. */
  mood?: Mood;
  /** CSS pixels covered at the bottom. */
  cover = 0;
  /** Only one stage can be heard at a time. */
  loud = true;
  /** Writes your name over your head too. */
  named = false;

  private readonly world: World;
  private readonly journeys = new Map<string, Journey>();
  private readonly leaps = new Map<string, { began: number; height: number }>();
  /** Where everyone was last drawn, as parts of the screen's width. */
  private readonly seen = new Map<string, number>();
  /** Who is ahead of you (1), behind you (-1), or neither (0). */
  private readonly sides = new Map<string, number>();
  private readonly remarks = new Map<string, Remark>();
  private readonly bubbles = new Map<string, HTMLCanvasElement>();
  /** Your ride a frame ago. */
  private last?: Beat;
  private podium?: Podium;
  private warming = false;
  private began = 0;
  /** Below 1 in a replay. */
  private rate = 1;
  /** How much scenery had gone by when the journeys began. */
  private from = 0;
  private time = 0;
  /** When a remark was last out loud. A whole crowd at once is only noise. */
  private heard = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    route: Route,
    private readonly display?: Display,
    private readonly cast = new Cast(),
  ) {
    this.world = new World(canvas);
    this.world.route = route;
    canvas.onpointerdown = ({ clientX }) => {
      const [name] = [...this.seen].find(([, at]) => Math.abs(at * canvas.clientWidth - clientX) < 40) ?? [];
      if (!name) return;
      this.leap(name);
      cry(this.actors.find((actor) => actor.name === name)!.character.id);
    };
    requestAnimationFrame(this.step);
  }

  /** Fits into a small part of the screen, from its next change of size. */
  set small(yes: boolean) {
    [this.world.rows, this.world.below] = yes ? [230, 26] : [400, undefined];
  }

  /** Loads the road up to a distance. */
  ready = (km: number) => this.world.route.ready(this.world.km, km);

  /** Draws every ride with every character here, long before they are needed. */
  async warm() {
    if (this.warming) return;
    this.warming = true;
    for (const ride of RIDES) for (const character of new Set(this.actors.map((actor) => actor.character))) await this.cast.warm(ride, character);
    this.warming = false;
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

  /** You drive on forever. */
  roam(speed: number) {
    for (const { name } of this.actors) this.journeys.set(name, new Roam(this.world.km, speed, RIDES[0]));
    [this.began, this.from] = [this.time, this.world.road];
  }

  /** Everyone sets off at once, each in their own ride. */
  go() {
    [this.began, this.from, this.rate] = [this.time, this.world.road, 1];
    this.actors = this.actors.map((actor) => {
      if (actor.gained) this.journeys.set(actor.name, new Outing(actor.km, actor.gained, actor.ride));
      return { ...actor, km: actor.km + actor.gained, gained: 0 };
    });
    this.sides.clear();
  }

  /** Shows a ride again from some seconds into it, at a part of its speed. */
  replay(actors: Actor[], from: number, rate: number) {
    this.actors = actors;
    this.journeys.clear();
    this.world.jump(actors.find((actor) => actor.you)!.km);
    this.go();
    [this.began, this.rate] = [this.time - from / rate, rate];
  }

  /** Everyone meets at a podium, or goes back to the road. */
  celebrate(yes: boolean) {
    this.podium = yes ? new Podium([...this.actors].sort((a, b) => b.km - a.km)) : undefined;
    if (!yes) return;
    this.journeys.clear();
    this.began = this.time;
  }

  private km({ name, km }: Actor, t: number) {
    return this.journeys.get(name)?.km(t) ?? km;
  }

  private step = (now: number) => {
    const { world, actors, journeys } = this;
    const dt = Math.min(0.1, now / 1000 - this.time);
    this.time = now / 1000;
    const t = (this.time - this.began) * this.rate;
    const you = actors.find((actor) => actor.you);
    if (you) {
      const journey = journeys.get(you.name);
      const seated = journey?.seated(t) ?? 0;
      const [drive, ride] = [journey?.drive(t) ?? 0, seated === 1 ? journey?.ride : undefined];
      const km = this.km(you, t);
      if (!journey && Math.abs(km - world.km) > 0.01) world.jump(km);
      const speed = journey ? (journey.km(t + 0.03) - journey.km(t - 0.03)) / 0.06 : 0;
      world.km = km;
      world.rush = journey instanceof Outing ? (journey.ride?.rush ?? 1) : 1;
      world.speed = speed * world.rush;
      if (journey) world.road = this.from + journey.road(t);
      world.shake = ride?.shake?.(t, drive) ?? 0;
      world.warp = ride?.warp?.(drive) ?? 0;
      if (this.loud && !(journey instanceof Roam)) this.listen(journey, t);
      world.place += ((this.podium ? 0.5 : (ride?.place ?? 0.22)) - world.place) * (1 - Math.exp(-dt * 2.6));
    }
    world.covered += (this.cover - world.covered) * (1 - Math.exp(-dt * 9));
    world.cast = (view) => this.perform(view, t);
    world.draw(this.time);
    this.canvas.parentElement!.style.setProperty('--contrast', world.route.contrast(world.stretch));
    this.display?.update(actors.map((actor) => ({ ...actor, km: this.km(actor, t) })), world.route);
    for (const [name, journey] of journeys) if (journey instanceof Outing && t > journey.over) journeys.delete(name);
    requestAnimationFrame(this.step);
  };

  /** Your own ride, out loud. */
  private listen(journey: Journey | undefined, time: number) {
    const ride = journey?.ride;
    const now = journey && { time, drive: journey.drive(time), seated: journey.seated(time), after: journey.after(time) };
    if (journey && ride && !ride.gone?.(now!.after)) {
      const [along, up] = journey.at(time);
      const [before, above] = journey.at(time - 0.03);
      const { drive } = now!;
      const power = drive > 0 && drive < 1 ? (ride.revs ?? ride.pace)(drive) : Math.hypot(along - before, (up - above) / KM) / 0.05;
      hum(ride.id, power, 1 / (1 + (Math.hypot((along - journey.km(time)) * KM, up) / 260) ** 2));
    } else hum();
    const cue = this.last && now && this.last.time < time && ride?.cue?.(this.last, now);
    if (cue) play(cue);
    this.last = now;
  }

  private perform(view: View, t: number) {
    const { width, ground, snap } = view;
    this.seen.clear();
    if (this.podium) return this.podium.draw(view, this.cast, t, (name) => this.airborne(name), (name, x) => this.seen.set(name, x / width));
    const you = this.actors.find((actor) => actor.you);
    if (!you) return;
    const middle = snap(width * this.world.place);
    const special = this.world.biome?.idle;
    const parts = [you, ...this.actors.filter((actor) => actor !== you)].map((actor, i) => ({
      actor,
      x: snap(middle + (this.km(actor, t) - this.world.km) * KM + i * APART),
      pose: pose(this.time, i * 3.1, special, i ? undefined : this.mood),
      leap: this.airborne(actor.name),
      journey: this.journeys.get(actor.name),
      t,
      effects: false,
    }));

    const near = parts.filter(({ x }) => x > -260 && x < width + 200).sort((a, b) => Math.abs(a.x - middle) - Math.abs(b.x - middle));
    near.forEach((part, i) => (part.effects = i < EFFECTS));
    // You are in front
    for (const part of [...near].reverse()) {
      this.cast.draw(view, part);
      this.seen.set(part.actor.name, part.x / width);
    }
    const heads = parts.map((part) => ({ ...part, y: ground - this.cast.top(part) }));
    label(view, heads.filter(({ actor }) => this.named || actor !== you).sort((a, b) => Math.abs(a.x - middle) - Math.abs(b.x - middle)));
    heads.slice(1).forEach(({ actor, x, y }, i) => {
      if (this.journeys.size) this.notice(actor.name, (this.km(actor, t) - this.world.km) * KM, x - middle, Math.sign(actor.km - you.km));
      this.remark(view, actor, x, y - 14, i);
    });
  }

  /** Someone passing you, or being passed, has feelings about it, as long as it lasts. `end` is the side they finish on. */
  private notice(name: string, lead: number, along: number, end: number) {
    const side = lead > 20 ? 1 : along < -20 ? -1 : 0;
    const before = this.sides.get(name);
    this.sides.set(name, side);
    if (before === undefined || before === side || side !== end) return;
    this.remarks.set(name, { feeling: side > 0 ? 'laugh' : 'grump', began: this.time });
    if (!this.loud || this.time - this.heard < 1.5) return;
    this.heard = this.time;
    play(side > 0 ? 'laugh' : 'grump');
  }

  /** A bubble follows whoever said it, and waits a second at the edge of the screen once they are gone. */
  private remark({ ctx, width, ground, snap }: View, { name, colour }: Actor, x: number, over: number, lane: number) {
    const remark = this.remarks.get(name);
    if (!remark) return;
    const at = clamp(x, 22, width - 22);
    if (at !== x) remark.left ??= this.time;
    const age = this.time - remark.began;
    if (remark.left ? this.time - remark.left > 1 : age > 2.2) return void this.remarks.delete(name);

    const key = remark.feeling + colour;
    if (!this.bubbles.has(key)) this.bubbles.set(key, bubble(remark.feeling, colour));
    const picture = this.bubbles.get(key)!;
    const size = Math.min(1, age / 0.12) * (1 + 0.25 * Math.max(0, 1 - Math.abs(age - 0.14) / 0.1));
    const shiver = remark.feeling === 'grump' ? Math.sin(this.time * 60) : 0;
    const bounce = remark.feeling === 'laugh' ? Math.abs(Math.sin(this.time * 14)) * 3 : 0;
    const wanted = remark.left ? ground - 80 - (lane % 4) * 36 : over;
    remark.y = lerp(remark.y ?? wanted, wanted, 0.2);
    const y = remark.y + Math.sin(this.time * 5 + lane) * 2 - bounce;
    ctx.drawImage(picture, snap(at + shiver - (picture.width / 2) * size), snap(y - picture.height * size), picture.width * size, picture.height * size);
  }
}
