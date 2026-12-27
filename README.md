# Auto Video Creator

Turn a topic and a portrait into a short talking-head video. The app asks you to review and approve the script and the voiceover before requesting a render.

## Live demo

[Open the portfolio demo](https://auto-video-creator-r0t8jpm33-kashifkhan09001-labs-projects.vercel.app). This deployment link may require Vercel sign-in.

## Setup

**[Download the Roman Urdu setup guide (PDF)](https://github.com/nomankhan0347893-web/Auto-video-creator/raw/refs/heads/main/docs/Auto-Video-Creator-Setup.pdf)** · [Text instructions](GUIDE.md)

Use Git, Python 3.12, Node.js 24 LTS and FFmpeg with ffprobe. Windows PowerShell, from a new folder:

```powershell
git clone https://github.com/nomankhan0347893-web/Auto-video-creator.git
cd Auto-video-creator
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
if (!(Test-Path backend/.env)) { if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env } }
notepad backend/.env
```

Keep `TALKING_PHOTO_PROVIDER=sadtalker`. To try it without a script API key, enter a topic and use **My script** with **Record myself**. For AI drafts, add a [Groq key](https://console.groq.com/keys) to the backend file. Never put keys in frontend code.

Start the FastAPI backend from the project root:

```powershell
cd backend
..\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8080
```

Open another terminal at the project root for React and Vite:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev -- --port 5173 --strictPort
```

Open [the editor](http://localhost:5173). Check [API health](http://127.0.0.1:8080/) and [API docs](http://127.0.0.1:8080/docs).

## Workflow

1. Choose a language, template and length. Generate with Groq or Gemini, or paste a script.
2. Edit the draft. Choose Edge, Google gTTS, Piper, ElevenLabs or a microphone recording.
3. Approve the voice, add a portrait, and choose the frame, subtitles and branding.
4. Render and download the MP4. Re-export the same result with different settings using FFmpeg.

## Privacy and limitations

The local API is intended for trusted development use. Do not expose it publicly. Only upload portraits and audio you have permission to share. The SadTalker pipeline can send both to multiple community Hugging Face Spaces. A Space may be offline, queued or quota-limited. Cancelling locally cannot recall an upload. Cloud speech and script providers receive the corresponding text.

Up to 12 drafts and settings are saved in the browser. Server approvals are in memory. Local uploads and generated media remain on disk. Subtitles use approximate script timing. See the [license](LICENSE).
