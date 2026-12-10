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
    fastapi_app = getattr(demo, "server_app", None) or getattr(demo, "app", None)
    if fastapi_app is not None:
        fastapi_app.include_router(app.router)
    demo.block_thread()
except ImportError:
    if __name__ == "__main__":
        port = int(os.getenv("PORT", "8080"))
        uvicorn.run(app, host="0.0.0.0", port=port)
