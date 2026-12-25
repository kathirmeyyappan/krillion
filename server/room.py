import subprocess

import modal

DATASET_URL = "https://github.com/fwsoapy/krillion-solver/archive/2a58d46833bdeeae3476ea03621033caaec3e378.tar.gz"

app = modal.App("krillion-room")
image = (
    modal.Image.debian_slim(python_version="3.13")
    .apt_install("curl")
    .uv_pip_install("fastapi[standard]==0.168.4", "rapidfuzz==4.0.1")
    .run_commands(f"mkdir /root/dataset && curl -fL {DATASET_URL} | tar xz --strip-components=1 -C /root/dataset")
    .add_local_file("server/game.py", "/root/game.py")
    .add_local_file("server/prompts.py", "/root/prompts.py")
    .add_local_dir("client/dist", "/root/client/dist")
)


# Concurrency counts sessions (rooms), not players
@app.server(
    image=image,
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
