const LOBBY_URL = 'https://kathirmey--krillion-join.modal.run';

const form = document.querySelector('form')!;
const name = form.querySelector<HTMLInputElement>('[name=name]')!;
const room = form.querySelector<HTMLInputElement>('[name=room]')!;

name.value = localStorage.getItem('name') ?? '';
room.value = new URLSearchParams(location.search).get('room') ?? '';

form.onsubmit = (event) => {
  event.preventDefault();
  localStorage.setItem('name', name.value);
  location.href = `${LOBBY_URL}?${new URLSearchParams({ name: name.value, room: room.value.toLowerCase() })}`;
};
