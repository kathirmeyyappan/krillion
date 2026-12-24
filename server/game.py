from collections import defaultdict
from contextlib import suppress

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

Room = dict[str, WebSocket | None]

api = FastAPI()
rooms: defaultdict[str, Room] = defaultdict(dict)


async def broadcast(room: Room):
    players = [{"name": name, "connected": socket is not None} for name, socket in room.items()]
    for socket in list(room.values()):
        if socket:
            with suppress(WebSocketDisconnect, RuntimeError):
                await socket.send_json({"players": players})


@api.websocket("/ws")
async def play(socket: WebSocket, name: str):
    room = rooms[socket.headers.get("x-modal-server-session-id", "local")]
    await socket.accept()
    room[name] = socket
    await broadcast(room)

    async for _ in socket.iter_json():
        pass

    # Skip if they already reconnected
    if room[name] is socket:
        room[name] = None
        await broadcast(room)


@api.get("/")
def page():
    return FileResponse("client/dist/room.html")


api.mount("/", StaticFiles(directory="client/dist"))
