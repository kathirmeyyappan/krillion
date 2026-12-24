import subprocess

import modal

app = modal.App("krillion-room")
image = (
    modal.Image.debian_slim(python_version="3.13")
    .uv_pip_install("fastapi[standard]==0.168.4")
    .add_local_file("server/game.py", "/root/game.py")
    .add_local_dir("client/dist", "/root/client/dist")
)


# Concurrency counts sessions (rooms), not players
@app.server(image=image, min_containers=0, max_containers=1, target_concurrency=10, max_concurrency=10)
@modal.sessioned()
class Room:
    @modal.enter()
    def start(self):
        self.process = subprocess.Popen(["uvicorn", "game:api", "--host", "0.0.0.0"], cwd="/root")

    @modal.exit()
    def stop(self):
        self.process.terminate()
