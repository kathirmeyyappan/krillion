import './fonts';
import { dock } from './dock';
import { shake } from './shake';
import { awake, cry, isAwake, play } from './sound';
import { Stage } from './stage';
import { characters } from './world/characters';
import { mod } from './world/pixels';
import { Route } from './world/route';

const JOIN_URL = import.meta.env.VITE_JOIN_URL ?? 'https://kathirmey--krillion-join.modal.run';
/** Kilometres a second behind the menu. */
const CRUISE = 0.1;

// Boots the server while they fill in the form
fetch(`${JOIN_URL}/warm`, { method: 'POST' });

const form = document.querySelector('form')!;
const name = form.querySelector<HTMLInputElement>('[name=name]')!;
const roomName = form.querySelector<HTMLInputElement>('[name=room]')!;
const creating = !!form.querySelector('#questions');
const buttons = form.querySelectorAll('button');
let pressed = buttons[0];
let ask = pressed.textContent;
const note = form.querySelector<HTMLElement>('#note')!;

const stage = new Stage(document.querySelector('canvas')!, new Route(Math.floor(Math.random() * 1e6)));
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

const defaults = characters.filter(({ isDefault }) => isDefault);
const saved = characters.find(({ id }) => id === localStorage.getItem('character')) ?? defaults[Math.floor(Math.random() * defaults.length)];
const show = (character: typeof saved) => {
  localStorage.setItem('character', character.id);
  if (isAwake()) cry(character.id);
  else if (navigator.userActivation?.isActive) awake.then(() => cry(character.id));
  stage.actors = [{ name: 'You', character, colour: '#ffffff', km: 0, gained: 0, you: true }];
};
const character = stepper('character', characters, saved, ({ name }) => name, show);
stage.roam(CRUISE);
const questions = stepper('questions', range(1, 20, 1), 7);
const seconds = stepper('seconds', range(5, 60, 5), 25);

name.value = localStorage.getItem('name') ?? '';
roomName.value = new URLSearchParams(location.search).get('room') ?? '';

/** Resolves to the room's address, or nothing when a new room's code is taken or there is no room to join. */
async function address(room: string) {
  const answer = await fetch(`${JOIN_URL}/${creating ? 'create' : 'join'}?${new URLSearchParams({ room, public: chosen('public') })}`, { method: 'POST' });
  if (answer.status === 404 || answer.status === 409) return;
  if (!answer.ok) throw new Error(answer.statusText);
  return (await answer.json()) as string;
}

function fail(text: string) {
  buttons.forEach((button) => (button.disabled = false));
  pressed.textContent = ask;
  stage.roam(CRUISE);
  note.textContent = text;
  shake(form);
  play('wrong');
  roomName.select();
}

const other = form.querySelector<HTMLAnchorElement>('a')!;
const elsewhere = other.href;
/** What they typed is still there on the other page. */
const keep = () => {
  localStorage.setItem('name', name.value.trim());
  other.href = `${elsewhere}?${new URLSearchParams({ room: roomName.value })}`;
};
keep();
form.oninput = () => {
  note.textContent = '';
  keep();
};
roomName.oninput = () => (roomName.value = roomName.value.toLowerCase().replace(/[^a-z]/g, ''));

const rooms = form.querySelector<HTMLElement>('#rooms');
async function list() {
  const answer = await fetch(`${JOIN_URL}/rooms`).catch(() => undefined);
  rooms!.hidden = !answer?.ok;
  if (!answer?.ok) return;
  const codes: string[] = await answer.json();
  const choices = codes.map((code) => {
    const choice = document.createElement('button');
    [choice.type, choice.textContent, choice.className] = ['button', code, 'quiet'];
    choice.onclick = () => {
      roomName.value = code;
      roomName.dispatchEvent(new Event('input', { bubbles: true }));
    };
    return choice;
  });
  rooms!.querySelector('p')!.replaceChildren(...(choices.length ? choices : ['none right now']));
}
if (rooms) {
  list();
  document.addEventListener('visibilitychange', () => document.hidden || list());
}

/** A button to join a room, and a box to tick when creating one. */
const observe = form.querySelector<HTMLInputElement>('#observe')!;
const chosen = (setting: string) => form.querySelector<HTMLInputElement>(`[name=${setting}]:checked`)?.value ?? 'true';
const observing = (button: Element) => button === observe || observe.checked;
// Observers don't need a name
for (const button of buttons) {
  button.onclick = () => {
    name.required = !observing(button);
  };
}

form.onsubmit = async (event) => {
  event.preventDefault();
  const room = roomName.value;
  pressed = event.submitter as HTMLButtonElement;
  ask = pressed.textContent;
  const player = observing(pressed) ? 'observer' : name.value.trim();
  if (player.toLowerCase() === 'observer' && matchMedia('(max-width: 899px)').matches) return fail('Observers need a bigger screen. Open this on a computer.');
  buttons.forEach((button) => (button.disabled = true));
  pressed.textContent = 'Loading…';
  note.textContent = '';
  stage.roam(0.5);
  play('start');
  try {
    const url = await address(room);
    if (!url) return fail(creating ? `There's already a room with the code “${room}”. Pick another, or join it.` : `There's no room with the code “${room}”. Check it, or create one.`);
    const settings = { room, name: player, character: character().id, creator: String(creating), questions: String(questions()), seconds: String(seconds()), auto_next: chosen('auto_next'), repeats: chosen('repeats') };
    location.href = `${url}&${new URLSearchParams(settings)}`;
  } catch {
    fail(`Could not ${creating ? 'create' : 'join'} room. Try again in a moment.`);
  }
};

// The back button brings the page back as it was left
window.onpageshow = ({ persisted }) => persisted && location.reload();
