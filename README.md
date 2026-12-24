# krillion

The home page (GitHub Pages) sends you to the lobby (`server/lobby.py`), which finds or starts the room's Modal session and redirects you there. The room server (`server/room.py`) serves the room page and its WebSocket (`server/game.py`).

Build the client:

```bash
cd client && npm install && npm run build
```

Run a room locally, at http://localhost:8000/?room=local&name=you:

```bash
uvicorn --app-dir server game:api
```

Deploy:

```bash
modal deploy server/room.py && modal deploy server/lobby.py
```
