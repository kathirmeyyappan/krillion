const HOME_URL = 'https://kathirm.com/krillion/';

interface Player {
  name: string;
  connected: boolean;
}

const params = new URLSearchParams(location.search);
const room = params.get('room')!;
const name = params.get('name')!;

const invite = document.querySelector<HTMLAnchorElement>('#invite')!;
const list = document.querySelector('#players')!;

invite.href = invite.textContent = `${HOME_URL}?${new URLSearchParams({ room })}`;

function render(players: Player[]) {
  list.replaceChildren(
    ...players.map((player) => {
      const item = document.createElement('li');
      item.textContent = player.connected ? player.name : `${player.name} (away)`;
      return item;
    }),
  );
}

function connect() {
  const socket = new WebSocket(`/ws?${new URLSearchParams({ name })}`);
  socket.onmessage = (event) => render(JSON.parse(event.data).players);
  socket.onclose = () => setTimeout(connect, 1000);
}

connect();
