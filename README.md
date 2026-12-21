# Auto Video Creator

Turn a topic and a portrait into a short talking-head video. The app asks you to review and approve the script and the voiceover before requesting a render.

## Live demo

[Open the portfolio demo](https://auto-video-creator-r0t8jpm33-kashifkhan09001-labs-projects.vercel.app). This deployment link may require Vercel sign-in.

## Tech stack

- React, Vite, and Tailwind CSS for the review screens.
- FastAPI and LangChain for the script, session, and media workflows.
- ElevenLabs for narration, and HeyGen or SadTalker for video.

## Getting started

Install Git, Python 3.10+, a current Node.js LTS release, and FFmpeg if using SadTalker. In PowerShell:

```powershell
git clone https://github.com/nomankhan0347893-web/Auto-video-creator.git
cd Auto-video-creator/backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
```

Create `backend/.env` with the keys for the providers you will use. Then start the backend from `backend`:

```powershell
.\.venv\Scripts\python -m uvicorn main:app --reload --port 8080
```

In a second terminal opened at the repository root:

```powershell
cd frontend
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). The development frontend uses the API on port 8080 by default.

## Environment variables

| Name | Purpose |
| --- | --- |
| `MISTRAL_API_KEY`, `GROQ_API_KEY`, `GOOGLE_API_KEY`, `OPENROUTER_API_KEY` | Backend key for the script provider you select. The OpenRouter adapter also imports `langchain_openai`, which is not pinned in the requirements. |
| `DEFAULT_LLM_PROVIDER`, `OPENROUTER_MODEL` | Optional script provider and OpenRouter model overrides. |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Narration API key and optional voice selection. |
| `TALKING_PHOTO_PROVIDER`, `HEYGEN_API_KEY` | Select `heygen` or `sadtalker`; supply the key when using HeyGen. |
| `SADTALKER_SPACE`, `SADTALKER_TIMEOUT_SECONDS`, `HF_TOKEN`, `HUGGINGFACEHUB_API_TOKEN` | Optional SadTalker Space override, timeout, and Hugging Face token. |
| `VITE_API_URL` | Optional public backend URL in the frontend configuration. Do not put provider keys in Vite variables. |

## Privacy and limitations

Use portraits and audio you are authorized to share. HeyGen and SadTalker are remote renderers. The SadTalker fallback can send the same portrait and generated audio to more than one community-hosted Hugging Face Space. The backend keeps sessions in memory, so a restart can clear approvals.

See the [workflow guide](GUIDE.md) and [Apache 2.0 license](LICENSE).
