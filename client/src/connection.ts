import { play } from './sound';

export const HOME_URL = 'https://krillion.kathirm.com/';
export const room = new URLSearchParams(location.search).get('room')!;
/** Tries at getting back into the room before giving up. */
const TRIES = 5;

const lost = document.querySelector<HTMLElement>('#lost')!;
let socket: WebSocket;
let tries = 0;

document.querySelector<HTMLElement>('#home')!.onclick = () => location.assign(HOME_URL);

/** Stays in touch with the room, and says so when it can't. */
export function connect(path: string, hear: (message: any) => void) {
  socket = new WebSocket(path + location.search);
  const hanging = setTimeout(() => socket.close(), 4000);
  socket.onopen = () => clearTimeout(hanging);
  socket.onmessage = (event) => {
    lost.hidden = true;
    tries = 0;
    hear(JSON.parse(event.data));
  };
  socket.onclose = () => {
    clearTimeout(hanging);
    lost.textContent = 'Reconnecting…';
    if (lost.hidden) play('leave');
    lost.hidden = false;
    if (++tries > TRIES) location.replace(`${HOME_URL}?${new URLSearchParams({ room })}`);
    else setTimeout(connect, 1000, path, hear);
  };
}

export const send = (message: object) => socket.send(JSON.stringify(message));
