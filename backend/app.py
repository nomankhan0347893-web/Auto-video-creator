import os
import uvicorn
from main import app

try:
    import spaces
    import gradio as gr

    @spaces.GPU
    def _gpu_keepalive():
        return "ok"

    with gr.Blocks() as demo:
        gr.Markdown("## Auto Video Creator API")
        btn = gr.Button("Check GPU Status")
        out = gr.Textbox(label="Status")
        btn.click(_gpu_keepalive, outputs=out)

    demo.launch(prevent_thread_lock=True)
    server = getattr(demo, "server", None)
    config = getattr(server, "config", None)
    target = (
        getattr(demo, "server_app", None)
        or getattr(demo, "app", None)
        or getattr(config, "app", None)
    )
    while target is not None and not hasattr(target, "middleware_stack") and hasattr(target, "app"):
        target = target.app

    if target is not None and getattr(target, "middleware_stack", None) is not None:
        orig_stack = target.middleware_stack

        async def _dispatch(scope, receive, send):
            path = scope.get("path", "")
            if scope["type"] == "http" and (path.startswith("/v1") or path.startswith("/gradio_api/v1")):
                if path.startswith("/gradio_api"):
                    new_path = path[len("/gradio_api"):]
                    scope = {**scope, "path": new_path, "raw_path": new_path.encode()}
                await app(scope, receive, send)
                return
            await orig_stack(scope, receive, send)

        target.middleware_stack = _dispatch
        print("[app.py] Hooked /v1 dispatch onto", type(target))
    else:
        print("[app.py] WARNING: could not find FastAPI app on demo")

    demo.block_thread()
except ImportError:
    if __name__ == "__main__":
        port = int(os.getenv("PORT", "8080"))
        uvicorn.run(app, host="0.0.0.0", port=port)
