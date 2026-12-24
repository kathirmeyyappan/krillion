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
def join(room: str, name: str):
    server = modal.Server.from_name("krillion-room", "Room")
    url = server.get_url()

    token = tokens.get(room)
    if not token or httpx.get(url, headers={"Modal-Authorization": f"Bearer {token}"}).is_error:
        token = server.sessions.start(idle_timeout=120).token
        tokens[room] = token

    query = urlencode({"modal_session_token": token, "room": room, "name": name})
    return RedirectResponse(f"{url}?{query}")
