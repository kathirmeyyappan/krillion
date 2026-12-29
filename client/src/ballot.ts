import { badge } from './hud';
import { shake } from './shake';
import { play } from './sound';
import type { Actor } from './stage';
import { km, LEVELS, list, type Claim } from './state';
import { ride } from './world/rides';

/** What an answer can be voted, in metres. The same as on the server. */
export const VOTES = [0, 1000, 3000, 6000, 8500];
/** Metres from one end of the bar to the other. */
const FULL = 10000;
/** Steps down a pile before new faces cover the last. The same as in the styles. */
const TALLEST = 7;

export const level = (metres: number) => (metres ? LEVELS[ride(metres).id][1] : '#8d7fae');

/** An answer that isn't on the list, whose it is, and a bar for what it is worth. */
export function ballot(answer: string, by: Actor[]) {
  const item = document.createElement('li');
  item.className = 'ballot';
  const [head, name, who, bar, worth, notches, votes] = ['header', 'strong', 'span', 'div', 'b', 'footer', 'small'].map((tag) => document.createElement(tag));
  name.textContent = answer;
  who.append(...by.slice(0, 3).map(badge), by.length > 3 ? `${by.length} players` : list(by.map(({ name, you }) => (you ? 'You' : name))));
  head.append(name, who);
  item.append(head, bar, worth, notches, votes);
  return item;
}

/** Throws the face of everyone who has voted at the bar where they said, piling up under it. Returns the new votes. */
function pile(faces: Element, votes: Claim['votes'], everyone: Actor[]) {
  const piled: Record<number, number> = {};
  const landed: number[] = [];
  for (const [name, metres] of Object.entries(votes)) {
    let face = [...faces.querySelectorAll('img')].find(({ title }) => title === name);
    if (!face) {
      face = badge(everyone.find((actor) => actor.name === name)!);
      face.title = name;
      faces.append(face);
    }
    const before = piled[metres] ?? 0;
    piled[metres] = before + 1;
    face.style.left = `${(metres / FULL) * 100}%`;
    face.style.setProperty('--down', String(Math.min(before, TALLEST)));
    if (face.dataset.metres === String(metres)) continue;
    face.dataset.metres = String(metres);
    face.animate({ translate: ['0 3em', '0', '0 0.4em', '0'], scale: ['1', '1.3 0.7', '1', '1'], opacity: [0, 1, 1, 1] }, { duration: 420, easing: 'ease-in' });
    landed.push(metres);
  }
  return landed;
}

/** Moves the bar to where the votes are now. */
export function tally(item: Element, { score, votes }: Claim, everyone: Actor[]) {
  const [worth, count] = ['b', 'small'].map((tag) => item.querySelector<HTMLElement>(tag)!);
  (item as HTMLElement).style.setProperty('--worth', String(score / FULL));
  (item as HTMLElement).style.setProperty('--level', level(score));
  count.textContent = `${Object.keys(votes).length} voted`;
  const landed = pile(item.querySelector('footer')!, votes, everyone);
  if (landed.includes(0)) shake(item);
  if (landed.length) play(landed.includes(0) ? 'thud' : 'pop');
  const text = `+${km(score)}`;
  if (worth.textContent === text) return;
  if (worth.textContent) worth.animate({ scale: [1.5, 1] }, { duration: 300, easing: 'ease-out' });
  worth.textContent = text;
}
