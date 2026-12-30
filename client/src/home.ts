import './fonts';
import { dock } from './dock';
import { JOIN_URL } from './join';
import { adjust, stepper } from './settings';
import { shake } from './shake';
import { awake, cry, isAwake, play } from './sound';
import { Stage } from './stage';
import { characters } from './world/characters';
import { Route } from './world/route';

/** Kilometres a second behind the menu. */
const CRUISE = 0.1;

// Boots the server while they fill in the form
fetch(`${JOIN_URL}/warm`, { method: 'POST' });

const form = document.querySelector('form')!;
const name = form.querySelector<HTMLInputElement>('[name=name]')!;
const roomName = form.querySelector<HTMLInputElement>('[name=room]')!;
const creating = !!form.querySelector('#numbers');
const buttons = form.querySelectorAll('button');
let pressed = buttons[0];
let ask = pressed.textContent;
const note = form.querySelector<HTMLElement>('#note')!;

const stage = new Stage(document.querySelector('canvas')!, new Route(Math.floor(Math.random() * 1e6)));
dock(form, stage);

const defaults = characters.filter(({ isDefault }) => isDefault);
const saved = characters.find(({ id }) => id === localStorage.getItem('character')) ?? defaults[Math.floor(Math.random() * defaults.length)];
const show = (character: typeof saved) => {
  localStorage.setItem('character', character.id);
  if (isAwake()) cry(character.id);
  else if (navigator.userActivation?.isActive) awake.then(() => cry(character.id));
  stage.actors = [{ name: 'You', character, colour: '#ffffff', km: 0, gained: 0, you: true }];
};
const character = stepper(form.querySelector('#character')!, characters, saved, ({ name }) => name, show);
stage.roam(CRUISE);
const settings = creating && adjust({ questions: 7, seconds: 25, repeats: true, voting: true, auto_next: true, public: true });

name.value = localStorage.getItem('name') ?? '';
roomName.value = new URLSearchParams(location.search).get('room') ?? '';

/** Resolves to the room's address, or nothing when a new room's code is taken or there is no room to join. */
async function address(room: string) {
  const answer = await fetch(`${JOIN_URL}/${creating ? 'create' : 'join'}?${new URLSearchParams({ room })}`, { method: 'POST' });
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
    const choices = { room, name: player, character: character().id, creator: creating, ...(settings && settings()) };
    location.href = `${url}&${new URLSearchParams(Object.entries(choices).map(([key, value]) => [key, String(value)]))}`;
  } catch {
    fail(`Could not ${creating ? 'create' : 'join'} room. Try again in a moment.`);
  }
};

// The back button brings the page back as it was left
window.onpageshow = ({ persisted }) => persisted && location.reload();
