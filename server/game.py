import asyncio
import random
import time
from collections import Counter
from contextlib import suppress
from dataclasses import dataclass, field
from typing import Annotated, Literal

from fastapi import FastAPI, Query, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

import prompts

READY_SECONDS = 5
RESULTS_SECONDS = 5
# Has to outlast `Outing` in the client
RIDE_SECONDS = 8.5
RIDE_SECONDS_PER_METRE = 0.0005


@dataclass
class Player:
    name: str
    character: str = ""
    socket: WebSocket | None = None
    depth: int = 0
    playing: bool = False
    draft: str = ""
    answer: prompts.Answer | None = None
    gained: int = 0


@dataclass
class Room:
    questions: int
    seconds: int
    seed: int = field(default_factory=lambda: random.randrange(1_000_000))
    players: dict[str, Player] = field(default_factory=dict)
    phase: Literal["waiting", "ready", "question", "reveal", "finished"] = "waiting"
    number: int = 0
    prompt: prompts.Prompt | None = None
    deadline: float = 0
    all_locked: asyncio.Event = field(default_factory=asyncio.Event)
    game: asyncio.Task | None = None

    @property
    def host(self) -> Player | None:
        return next((player for player in self.players.values() if player.socket), None)

    async def play(self):
        for player in self.players.values():
            player.depth = 0
        for self.number, file in enumerate(random.sample(prompts.FILES, self.questions), 1):
            self.prompt = await asyncio.to_thread(prompts.load, file)
            await self.ready()
            await self.ask()
            await self.reveal()
        self.phase = "finished"
        await self.broadcast()

    async def ready(self):
        self.deadline = time.monotonic() + READY_SECONDS
        self.phase = "ready"
        await self.broadcast()
        await asyncio.sleep(READY_SECONDS)

    async def ask(self):
        for player in self.players.values():
            player.playing, player.draft, player.answer, player.gained = True, "", None, 0
        self.all_locked.clear()
        self.deadline = time.monotonic() + self.seconds
        self.phase = "question"
        await self.broadcast()
        with suppress(TimeoutError):
            await asyncio.wait_for(self.all_locked.wait(), self.seconds)
        for player in self.players.values():
            player.answer = player.answer or prompts.match(player.draft, self.prompt)

    async def reveal(self):
        matching = Counter(player.answer for player in self.players.values() if player.answer)
        for player in self.players.values():
            if player.answer:
                player.gained = round(player.answer.depth / matching[player.answer])
                player.depth += player.gained
        self.phase = "reveal"
        await self.broadcast()
        await asyncio.sleep(RESULTS_SECONDS)
        if matching:
            longest = max(player.gained for player in self.players.values())
            await asyncio.sleep(RIDE_SECONDS + longest * RIDE_SECONDS_PER_METRE)

    async def guess(self, player: Player, text: str):
        if self.phase != "question" or not player.playing or player.answer:
            return
        player.draft = text
        answer = prompts.match(text, self.prompt)
        if not answer:
            await send(player.socket, {"rejected": text})
            return
        if prompts.normalize(text) != prompts.normalize(answer.text):
            await send(player.socket, {"suggested": answer.text})
            return
        player.answer = answer
        await self.broadcast()
        self.end_early()

    def end_early(self):
        connected = [player for player in self.players.values() if player.playing and player.socket]
        if connected and all(player.answer for player in connected):
            self.all_locked.set()

    async def broadcast(self):
        for player in list(self.players.values()):
            if player.socket:
                await send(player.socket, self.state(player))

    def state(self, viewer: Player) -> dict:
        def describe(player: Player) -> dict:
            revealed = self.phase == "reveal"
            return {
                "name": player.name,
                "character": player.character,
                "connected": player.socket is not None,
                "depth": player.depth,
                "locked": player.answer is not None,
                "answer": player.answer.text if player.answer and (revealed or player is viewer) else None,
                "gained": player.gained if revealed else None,
            }

        return {
            "phase": self.phase,
            "you": viewer.name,
            "host": self.host.name if self.host else None,
            "seed": self.seed,
            "number": self.number,
            "questions": self.questions,
            "prompt": self.prompt.text if self.prompt and self.phase != "ready" else None,
            "seconds": self.seconds,
            "remaining": max(0, self.deadline - time.monotonic()),
            "playing": viewer.playing,
            "players": [describe(player) for player in self.players.values()],
        }


async def send(socket: WebSocket, message: dict):
    with suppress(WebSocketDisconnect, RuntimeError):
        await socket.send_json(message)


api = FastAPI()
rooms: dict[str, Room] = {}


@api.websocket("/ws")
async def connect(
    socket: WebSocket,
    name: str,
    character: str = "",
    questions: Annotated[int, Query(ge=1, le=20)] = 7,
    seconds: Annotated[int, Query(ge=5, le=60)] = 25,
):
    room = rooms.setdefault(socket.headers.get("x-modal-server-session-id", "local"), Room(questions, seconds))
    player = room.players.setdefault(name, Player(name))
    await socket.accept()
    player.socket, player.character = socket, character
    await room.broadcast()

    async for message in socket.iter_json():
        if message["type"] == "guess":
            await room.guess(player, message["text"])
        elif message["type"] == "draft":
            player.draft = message["text"]
        elif message["type"] == "start" and player is room.host and (not room.game or room.game.done()):
            room.game = asyncio.create_task(room.play())

    # Skip if they already reconnected
    if player.socket is socket:
        player.socket = None
        await room.broadcast()
        room.end_early()


@api.get("/")
def page():
    return FileResponse("client/dist/room.html")


api.mount("/", StaticFiles(directory="client/dist"))
