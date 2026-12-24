# krillion

The home page (GitHub Pages) sends you to the lobby (`server/lobby.py`), which finds or starts the room's Modal session and redirects you there. The room server (`server/room.py`) serves the room page and its WebSocket (`server/game.py`).

Build the client:

```bash
cd client && npm install && npm run build
```

Run a room locally, at http://localhost:8000/?room=local&name=you:

```bash
mkdir -p dataset && curl -fL https://github.com/fwsoapy/krillion-solver/archive/2a58d46833bdeeae3476ea03621033caaec3e378.tar.gz | tar xz --strip-components=1 -C dataset
uvicorn --app-dir server game:api
```

Deploy:

```bash
modal deploy server/room.py && modal deploy server/lobby.py
```
