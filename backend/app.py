import os
import uvicorn
from main import app

try:
    import spaces

    @spaces.GPU
    def _gpu_keepalive():
        return "ok"
except ImportError:
    pass

if __name__ == "__main__":
    port = int(os.getenv("PORT", "7860"))
    uvicorn.run(app, host="0.0.0.0", port=port)
