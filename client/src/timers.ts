import { play } from './sound';
import type { State } from './state';

const [panel, clock, go] = ['.panel', '#clock', '#go'].map((selector) => document.querySelector<HTMLElement>(selector)!);
let ticking: number;
let draining: Animation | undefined;

export function stopTimers() {
  clearInterval(ticking);
  panel.classList.remove('late');
}

/** Time left to answer or vote. */
export function countDown({ seconds, remaining }: State) {
  const ends = performance.now() + remaining * 1000;
  draining?.cancel();
  draining = panel.animate({ '--left': [`${(remaining / seconds) * 100}%`, '0%'] }, remaining * 1000);
  const tick = () => {
    const left = Math.max(0, Math.ceil((ends - performance.now()) / 1000));
    if (clock.textContent === String(left)) return;
    clock.textContent = String(left);
    panel.classList.toggle('late', left <= 5);
    if (left && left <= 5) play('tick');
  };
  ticking = setInterval(tick, 200);
  tick();
}

/** 3, 2, 1. */
export function getSet({ remaining }: State, each: () => void) {
  const ends = performance.now() + remaining * 1000;
  const tick = () => {
    const left = Math.max(1, Math.ceil((ends - performance.now()) / 1000));
    if (left > 3 || go.textContent === String(left)) return;
    go.textContent = String(left);
    go.animate({ scale: ['1.9', '1'], opacity: [0, 1] }, { duration: 260, easing: 'cubic-bezier(0.3, 1.8, 0.6, 1)' });
    each();
    play('count');
  };
  go.textContent = '';
  ticking = setInterval(tick, 50);
  tick();
}
