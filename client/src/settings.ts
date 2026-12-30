import { mod } from './world/pixels';

/** Everything about a game that its host can change. */
export interface Settings {
  questions: number;
  seconds: number;
  repeats: boolean;
  voting: boolean;
  /** Otherwise the host says when to go on from the answers. */
  auto_next: boolean;
  /** Whether the menu lists the room. */
  public: boolean;
}

const range = (from: number, to: number, step: number) => Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);

/** Steps through choices with < and >. */
export function stepper<T>(parent: Element, choices: readonly T[], start: T, show = String as (choice: T) => string, changed?: (choice: T) => void) {
  let at = Math.max(0, choices.indexOf(start));
  const output = document.createElement('output');
  const button = (label: string, step: number) => {
    const made = document.createElement('button');
    [made.type, made.textContent, made.ariaLabel] = ['button', label, step < 0 ? 'Previous' : 'Next'];
    made.onclick = () => move(step);
    return made;
  };
  const move = (step: number) => {
    at = mod(at + step, choices.length);
    output.value = show(choices[at]);
    if (step) output.animate({ translate: [`${step * 14}px`, '0'], opacity: [0, 1] }, { duration: 140, easing: 'ease-out' });
    changed?.(choices[at]);
  };
  parent.append(button('<', -1), output, button('>', 1));
  move(0);
  return () => choices[at];
}

function field(row: Element, title: string, kind: string) {
  const [box, name, controls] = ['div', 'span', 'div'].map((tag) => document.createElement(tag));
  name.textContent = title;
  controls.className = kind;
  box.append(name, controls);
  row.append(box);
  return controls;
}

/** Fills the page's two rows of settings, and returns what they are set to. */
export function adjust(start: Settings): () => Settings {
  const [numbers, choices] = ['#numbers', '#choices'].map((id) => document.querySelector(id)!);
  for (const old of document.querySelectorAll('.settings > div')) old.remove();

  /** Two buttons, of which one is on. */
  const choice = (name: 'repeats' | 'voting' | 'auto_next' | 'public', title: string, ...labels: string[]) => {
    const parent = field(choices, title, 'choice');
    const [on] = labels.map((text, i) => {
      const [label, input] = [document.createElement('label'), document.createElement('input')];
      label.className = 'button';
      [input.type, input.name, input.checked] = ['radio', name, start[name] === !i];
      label.append(input, text);
      parent.append(label);
      return input;
    });
    return () => on.checked;
  };

  const questions = stepper(field(numbers, 'Questions', 'stepper'), range(1, 20, 1), start.questions);
  const seconds = stepper(field(numbers, 'Seconds each', 'stepper'), range(5, 60, 5), start.seconds);
  const repeats = choice('repeats', 'Repeat answers', 'Allowed', 'Banned');
  const voting = choice('voting', 'Invalid answers', 'Vote', 'No vote');
  const autoNext = choice('auto_next', 'Next round', 'Auto', 'Manual');
  const isPublic = choice('public', 'Visibility', 'Public', 'Private');
  return () => ({ questions: questions(), seconds: seconds(), repeats: repeats(), voting: voting(), auto_next: autoNext(), public: isPublic() });
}
