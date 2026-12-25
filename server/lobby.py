from urllib.parse import urlencode

import modal

app = modal.App("krillion")
image = modal.Image.debian_slim(python_version="3.13").uv_pip_install("fastapi[standard]==0.168.4")
tokens = modal.Dict.from_name("krillion-tokens", create_if_missing=True)

with image.imports():
    import httpx
    from fastapi import FastAPI
    from fastapi.responses import RedirectResponse


# One join at a time, so a new room can't get two sessions
@app.function(image=image, max_containers=1, scaledown_window=300)
@modal.asgi_app()
def join():
    api = FastAPI()
    server = modal.Server.from_name("krillion-room", "Room")

    @api.get("/warm")
    def warm():
        # Starting a session is what boots a container
        server.sessions.start(idle_timeout=5)

    @api.get("/")
    def enter(room: str, name: str, character: str = "", questions: int = 7, seconds: int = 25):
        url = server.get_url()

        token = tokens.get(room)
        if not token or httpx.get(url, headers={"Modal-Authorization": f"Bearer {token}"}).is_error:
            token = server.sessions.start(idle_timeout=120).token
            tokens[room] = token

        settings = {"room": room, "name": name, "character": character, "questions": questions, "seconds": seconds}
        query = urlencode({"modal_session_token": token, **settings})
        return RedirectResponse(f"{url}?{query}")

    return api
