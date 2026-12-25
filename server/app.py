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
    from fastapi import FastAPI
    from fastapi.responses import RedirectResponse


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


# One join at a time, so a new room can't get two sessions
@app.function(image=base_image, max_containers=1, scaledown_window=300)
@modal.asgi_app()
def join():
    api = FastAPI()

    @api.get("/warm")
    def warm():
        # Starting a session is what boots a container
        Room.sessions.start(idle_timeout=5)

    @api.get("/")
    def enter(room: str, name: str, character: str = "", questions: int = 7, seconds: int = 25):
        url = Room.get_url()

        token = tokens.get(room)
        if not token or httpx.get(url, headers={"Modal-Authorization": f"Bearer {token}"}).is_error:
            token = Room.sessions.start(idle_timeout=120).token
            tokens[room] = token

        settings = {"room": room, "name": name, "character": character, "questions": questions, "seconds": seconds}
        query = urlencode({"modal_session_token": token, **settings})
        return RedirectResponse(f"{url}?{query}")

    return api
