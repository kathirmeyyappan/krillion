import './fonts';
import { dock } from './dock';
import { Stage } from './stage';
import { characters } from './world/characters';
import { mod } from './world/pixels';

const LOBBY_URL = 'https://kathirmey--krillion-join.modal.run';

// Boots the server while they fill in the form
fetch(`${LOBBY_URL}/warm`, { mode: 'no-cors' });

const form = document.querySelector('form')!;
const name = form.querySelector<HTMLInputElement>('[name=name]')!;
/** Only when joining. A new room gets a made-up code. */
const code = form.querySelector<HTMLInputElement>('[name=room]');
const submit = form.querySelector<HTMLButtonElement>('button')!;

const stage = new Stage(document.querySelector('canvas')!, Math.floor(Math.random() * 1e6));
stage.roam(0.1);
dock(form, stage);

function stepper<T>(id: string, choices: T[], start: T, show = String as (choice: T) => string, changed?: (choice: T) => void) {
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
  form.querySelector(`#${id}`)?.append(button('<', -1), output, button('>', 1));
  move(0);
  return () => choices[at];
}

const range = (from: number, to: number, step: number) => Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);

const saved = characters.find(({ id }) => id === localStorage.getItem('character')) ?? characters[0];
const show = (character: typeof saved) => {
  localStorage.setItem('character', character.id);
  stage.actors = [{ name: 'You', character, colour: '#ffffff', km: 0, gained: 0, you: true }];
};
const character = stepper('character', characters, saved, ({ name }) => name, show);
const questions = stepper('questions', range(1, 20, 1), 7);
const seconds = stepper('seconds', range(5, 60, 5), 25);

name.value = localStorage.getItem('name') ?? '';
if (code) code.value = new URLSearchParams(location.search).get('room') ?? '';

const LETTERS = 'bcdfghjkmnpqrstvwxz';
const invent = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

form.onsubmit = (event) => {
  event.preventDefault();
  localStorage.setItem('name', name.value.trim());
  const params = new URLSearchParams({
    name: name.value.trim(),
    character: character().id,
    room: code?.value.trim().toLowerCase() ?? invent(),
    questions: String(questions()),
    seconds: String(seconds()),
  });
  submit.disabled = true;
  submit.textContent = 'Loading…';
  stage.roam(0.5);
  location.href = `${LOBBY_URL}?${params}`;
};

// The back button brings the page back as it was left
window.onpageshow = ({ persisted }) => persisted && location.reload();
