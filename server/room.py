"""The container that rooms live in. One session is one room."""

import subprocess

import modal

app = modal.App("krillion-room")
image = (
    modal.Image.debian_slim()
    .uv_pip_install("fastapi[standard]")
    .add_local_file("server/game.py", "/root/game.py")
    .add_local_dir("client/dist", "/root/client/dist")
)


# Concurrency counts sessions, so this is up to 10 rooms with any number of players in each.
@app.server(image=image, min_containers=0, max_containers=1, target_concurrency=10, max_concurrency=10)
@modal.sessioned()
class Room:
    @modal.enter()
    def start(self):
        self.process = subprocess.Popen(["uvicorn", "game:api", "--host", "0.0.0.0"], cwd="/root")

    @modal.exit()
    def stop(self):
        self.process.terminate()
