import { badge } from './hud';
import { play } from './sound';
import type { Actor } from './stage';
import { km, LEVELS, list, type Claim } from './state';
import { ride } from './world/rides';

/** What an answer can be voted, in metres. The same as on the server. */
export const VOTES = [0, 1000, 3000, 6000, 8500];
/** Metres from one end of the bar to the other. */
const FULL = 10000;

export const level = (metres: number) => (metres ? LEVELS[ride(metres).id][1] : '#8d7fae');

/** An answer that isn't on the list, whose it is, and a bar for what it is worth. */
export function ballot(answer: string, by: Actor[]) {
  const item = document.createElement('li');
  item.className = 'ballot';
  const [head, name, who, bar, votes, worth, scale] = ['header', 'strong', 'span', 'div', 'small', 'b', 'footer'].map((tag) => document.createElement(tag));
  name.textContent = answer;
  who.append(...by.slice(0, 3).map(badge), by.length > 3 ? `${by.length} players` : list(by.map(({ name, you }) => (you ? 'You' : name))));
  head.append(name, who);
  bar.append(votes);
  for (const part of [0, 0.5, 1]) scale.append(Object.assign(document.createElement('i'), { textContent: (part * FULL) / 1000 }));
  item.append(head, bar, worth, scale);
  return item;
}

/** Moves the bar to where the votes are now. */
export function tally(item: Element, { score, votes }: Claim) {
  const [worth, count] = ['b', 'small'].map((tag) => item.querySelector<HTMLElement>(tag)!);
  (item as HTMLElement).style.setProperty('--worth', String(score / FULL));
  (item as HTMLElement).style.setProperty('--level', level(score));
  count.textContent = `${votes} voted`;
  const text = `+${km(score)}`;
  if (worth.textContent === text) return;
  if (worth.textContent) {
    worth.animate({ scale: [1.5, 1] }, { duration: 300, easing: 'ease-out' });
    play('pop');
  }
  worth.textContent = text;
}
