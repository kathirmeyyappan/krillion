import { badge } from './hud';
import type { Actor } from './stage';

const board = document.querySelector<HTMLElement>('#board')!;

export function row(actor: Actor, detail: string, distance: string) {
  const item = document.createElement('li');
  const [name, small, far] = ['strong', 'span', 'b'].map((tag) => document.createElement(tag));
  [name.textContent, small.textContent, far.textContent] = [actor.name, detail, distance];
  item.classList.toggle('you', actor.you);
  item.style.setProperty('--colour', actor.colour);
  item.append(badge(actor), name, small, far);
  return item;
}

/** Best on top, turning up from the bottom. */
export function rank(heading: string, rows: [by: number, row: HTMLElement][], seconds = 2.4) {
  const sorted = rows.sort(([a], [b]) => b - a).map(([, item]) => item);
  const gap = Math.min(0.35, seconds / sorted.length);
  sorted.forEach((item, i) => item.style.setProperty('--delay', `${(sorted.length - 1 - i) * gap}s`));
  board.querySelector('h2')!.textContent = heading;
  board.querySelector('ol')!.replaceChildren(...sorted);
  board.hidden = false;
}
