import { clamp } from './pixels';
import type { World } from './world';

const DROP = 0.75;
const REV = 0.45;

/** Seconds on the road: about 4 for 1 km, 8 for 8.5 km. */
export const driveSeconds = (km: number) => clamp(3.4 + km * 0.55, 3.5, 8.2);
export const cutsceneSeconds = (km: number) => DROP + REV + driveSeconds(km);

/** Pulls away hard, holds the boost, then brakes long and soft. */
function progress(t: number) {
  const pull = 0.22;
  const brake = 0.45;
  const top = 1 / (pull / 2 + (1 - pull - brake) + brake / 3);
  if (t < pull) return (top * t * t) / (2 * pull);
  const pulled = (top * pull) / 2;
  if (t < 1 - brake) return pulled + top * (t - pull);
  const left = (1 - t) / brake;
  return 1 - ((top * brake) / 3) * left ** 3;
}

/** The whole cutscene as a function of seconds since it began, so late joiners can start in the middle. */
export function driveAt(world: World, from: number, distance: number, seconds: number) {
  const drop = clamp(seconds / DROP);
  const bounce = drop < 0.6 ? 1 - (drop / 0.6) ** 2 : Math.abs(Math.sin(((drop - 0.6) / 0.4) * Math.PI)) * 0.09;
  world.lift = Math.round(bounce * 190);
  const revving = seconds > DROP && seconds < DROP + REV;
  const length = driveSeconds(distance);
  const t = clamp((seconds - DROP - REV) / length);
  world.km = from + distance * progress(t);
  world.speed = t > 0 && t < 1 ? ((progress(Math.min(1, t + 0.01)) - progress(t)) / 0.01 / length) * distance : 0;
  world.shake = revving ? 1 : world.speed > 1 ? 1 : 0;
  return { done: t >= 1, km: world.km - from };
}
