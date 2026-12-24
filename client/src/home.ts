const LOBBY_URL = 'https://kathirmey--krillion-join.modal.run';

const form = document.querySelector('form')!;
const name = form.querySelector<HTMLInputElement>('[name=name]')!;
const room = form.querySelector<HTMLInputElement>('[name=room]')!;

name.value = localStorage.getItem('name') ?? '';
room.value = new URLSearchParams(location.search).get('room') ?? '';

function stepper(id: string, value: number, step: number, min: number, max: number) {
  const [down, up] = document.querySelectorAll<HTMLButtonElement>(`#${id} button`);
  const output = document.querySelector<HTMLOutputElement>(`#${id} output`)!;
  const add = (change: number) => {
    output.value = String(Math.min(max, Math.max(min, Number(output.value) + change)));
  };
  output.value = String(value);
  down.onclick = () => add(-step);
  up.onclick = () => add(step);
  return output;
}

const questions = stepper('questions', 7, 1, 1, 20);
const seconds = stepper('seconds', 25, 5, 5, 60);

form.onsubmit = (event) => {
  event.preventDefault();
  localStorage.setItem('name', name.value);
  const params = new URLSearchParams({
    name: name.value,
    room: room.value.toLowerCase(),
    questions: questions.value,
    seconds: seconds.value,
  });
  location.href = `${LOBBY_URL}?${params}`;
};
