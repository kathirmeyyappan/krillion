from urllib.parse import urlencode

import modal

app = modal.App("krillion")
image = modal.Image.debian_slim(python_version="3.13").uv_pip_install("fastapi[standard]==0.168.4")
tokens = modal.Dict.from_name("krillion-tokens", create_if_missing=True)

with image.imports():
    import httpx
    from fastapi.responses import RedirectResponse


# One join at a time, so a new room can't get two sessions
@app.function(image=image, max_containers=1)
@modal.fastapi_endpoint()
def join(room: str, name: str, character: str = "", questions: int = 7, seconds: int = 25):
    server = modal.Server.from_name("krillion-room", "Room")
    url = server.get_url()

    token = tokens.get(room)
    if not token or httpx.get(url, headers={"Modal-Authorization": f"Bearer {token}"}).is_error:
        token = server.sessions.start(idle_timeout=120).token
        tokens[room] = token

    settings = {"room": room, "name": name, "character": character, "questions": questions, "seconds": seconds}
    query = urlencode({"modal_session_token": token, **settings})
    return RedirectResponse(f"{url}?{query}")
