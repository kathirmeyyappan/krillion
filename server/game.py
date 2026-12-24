"""Serves the room page and runs the rooms."""

from collections import defaultdict
from contextlib import suppress

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

api = FastAPI()

# Session id -> player name -> their socket, or None while they're away.
rooms: defaultdict[str, dict[str, WebSocket | None]] = defaultdict(dict)


async def broadcast(room: dict[str, WebSocket | None]):
    players = [{"name": name, "connected": socket is not None} for name, socket in room.items()]
    for socket in list(room.values()):
        if socket:
            with suppress(WebSocketDisconnect, RuntimeError):  # they just dropped
                await socket.send_json({"players": players})


@api.websocket("/ws")
async def play(socket: WebSocket, name: str):
    room = rooms[socket.headers.get("x-modal-server-session-id", "local")]
    await socket.accept()
    room[name] = socket
    await broadcast(room)

    async for _message in socket.iter_json():
        pass  # game messages go here

    if room[name] is socket:  # they may have already reconnected
        room[name] = None
        await broadcast(room)


@api.get("/")
def page():
    return FileResponse("client/dist/room.html")


api.mount("/", StaticFiles(directory="client/dist"))
