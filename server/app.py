import subprocess
from urllib.parse import urlencode

import modal

DATASET_URL = "https://github.com/fwsoapy/krillion-solver/archive/2a58d46833bdeeae3476ea03621033caaec3e378.tar.gz"

app = modal.App("krillion")
tokens = modal.Dict.from_name("krillion-tokens", create_if_missing=True)

base_image = modal.Image.debian_slim(python_version="3.13").uv_pip_install("fastapi[standard]==0.168.4")
room_image = (
    base_image.apt_install("curl")
    .uv_pip_install("rapidfuzz==4.0.1")
    .run_commands(f"mkdir /root/dataset && curl -fL {DATASET_URL} | tar xz --strip-components=1 -C /root/dataset")
    .add_local_file("server/game.py", "/root/game.py")
    .add_local_file("server/prompts.py", "/root/prompts.py")
    .add_local_dir("client/dist", "/root/client/dist")
)

with base_image.imports():
    import httpx
    from fastapi import FastAPI, HTTPException
    from fastapi.middleware.cors import CORSMiddleware


# Concurrency counts sessions (rooms), not players
@app.server(
    image=room_image,
    min_containers=0,
    max_containers=1,
    # Long enough to fill in the menu, which boots this
    scaledown_window=300,
    target_concurrency=10,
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


@app.function(image=base_image, scaledown_window=300)
@modal.concurrent(max_inputs=100)
@modal.asgi_app()
def join():
    api = FastAPI()
    # The menu is on another site
    api.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"])

    def link(token: str) -> str:
        return f"{Room.get_url()}?{urlencode({'modal_session_token': token})}"

    def is_open(room: str) -> bool:
        token = tokens.get(room)
        return bool(token) and httpx.get(Room.get_url(), headers={"Modal-Authorization": f"Bearer {token}"}).is_success

    @api.post("/warm")
    def warm():
        # Starting a session is what boots a container
        Room.sessions.start(idle_timeout=5)

    @api.post("/create")
    def create(room: str):
        if is_open(room):
            raise HTTPException(409)
        tokens[room] = Room.sessions.start(idle_timeout=120).token
        return link(tokens[room])

    @api.post("/join")
    def enter(room: str):
        if not is_open(room):
            raise HTTPException(404)
        return link(tokens[room])

    return api
