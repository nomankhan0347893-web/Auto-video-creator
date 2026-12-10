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
        btn = gr.Button("Status")
        out = gr.Textbox()
        btn.click(_gpu_keepalive, outputs=out)

    app = gr.mount_gradio_app(app, demo, path="/gradio")
except ImportError:
    pass

if __name__ == "__main__":
    port = int(os.getenv("PORT", "7860"))
    uvicorn.run(app, host="0.0.0.0", port=port)
