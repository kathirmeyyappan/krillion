import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Lock
from urllib.parse import urlencode

import modal

app = modal.App("krillion")
tokens = modal.Dict.from_name("krillion-tokens", create_if_missing=True)
public_rooms = modal.Dict.from_name("krillion-public-rooms", create_if_missing=True)
games = modal.Volume.from_name("krillion-games", create_if_missing=True)
new_questions = modal.Volume.from_name("krillion-new-questions", create_if_missing=True)

base_image = modal.Image.debian_slim(python_version="3.13").uv_pip_install("fastapi[standard]==0.168.4")
room_image = (
    base_image.uv_pip_install("rapidfuzz==4.0.1", "PyStemmer==3.2.1", "wordfreq==3.1.1", "indic-transliteration==2.3.117", "tenacity==9.2.1")
    .add_local_file("server/game.py", "/root/game.py")
    .add_local_file("server/prompts.py", "/root/prompts.py")
    .add_local_file("server/pull.py", "/root/pull.py")
    .add_local_dir("client/dist", "/root/client/dist")
    .add_local_dir("data", "/root/data")
)

with base_image.imports():
    import httpx
    from fastapi import FastAPI, HTTPException
    from fastapi.middleware.cors import CORSMiddleware


# Concurrency counts sessions (rooms), not players
@app.server(
    image=room_image,
    volumes={"/root/games": games, "/root/new-questions": new_questions},
    min_containers=0,
    max_containers=3,
    # Rooms only live in its memory
    nonpreemptible=True,
    # Long enough to fill in the menu, which boots this
    scaledown_window=300,
    target_concurrency=4,
    max_concurrency=10,
    startup_timeout=120,
    experimental_options={"queue_timeout": 120},
)
@modal.sessioned()
class Room:
    @modal.enter()
    def start(self):
        self.process = subprocess.Popen(["uvicorn", "game:api", "--host", "0.0.0.0"], cwd="/root")

    @modal.exit()
    def stop(self):
        self.process.terminate()


# By then, the answers of the day before are final
@app.function(
    image=room_image,
    volumes={"/root/new-questions": new_questions},
    schedule=modal.Cron("0 3 * * *", timezone="America/New_York"),
    timeout=3600,
)
def pull():
    subprocess.run(["python", "pull.py"], cwd="/root", check=True)


@app.function(image=base_image, volumes={"/games": games}, scaledown_window=300)
@modal.concurrent(max_inputs=100)
@modal.asgi_app()
def join():
    api = FastAPI()
    # The menu is on another site
    api.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"])

    # The volume can't reload while it is being read
    reading = Lock()

    def link(token: str) -> str:
        return f"{Room.get_url()}?{urlencode({'modal_session_token': token})}"

    def visit(token: str, path: str = "") -> httpx.Response:
        return httpx.get(f"{Room.get_url()}{path}", headers={"Modal-Authorization": f"Bearer {token}"})

    def is_open(room: str) -> bool:
        token = tokens.get(room)
        return bool(token) and visit(token).is_success

    def is_occupied(token: str) -> bool:
        answer = visit(token, "/occupied")
        if not answer.is_success:
            public_rooms.pop(token, None)
        return answer.is_success and answer.json()

    @api.post("/warm")
    def warm():
        # Starting a session is what boots a container
        Room.sessions.start(idle_timeout=5)

    @api.get("/rooms")
    def rooms() -> list[str]:
        listed = dict(public_rooms.items())
        with ThreadPoolExecutor() as pool:
            return sorted(code for code, occupied in zip(listed.values(), pool.map(is_occupied, listed)) if occupied)

    @api.post("/create")
    def create(room: str, public: bool = False):
        if is_open(room):
            raise HTTPException(409)
        tokens[room] = Room.sessions.start(idle_timeout=120).token
        if public:
            public_rooms[tokens[room]] = room
        return link(tokens[room])

    @api.post("/join")
    def enter(room: str):
        if not is_open(room):
            raise HTTPException(404)
        return link(tokens[room])

    @api.get("/logins")
    def logins() -> list[dict]:
        with reading:
            games.reload()
            lines = [line for file in Path("/games").glob("*.jsonl") for line in file.read_text().splitlines()]
        return sorted(map(json.loads, lines), key=lambda game: game["at"], reverse=True)

    return api
