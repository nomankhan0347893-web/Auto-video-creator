from typing import Literal
from media import Voice, Export, narrate, export_video, validate_photo
import os
import uuid

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from chains import generate_script

from talking_photo_service import PROVIDER, generate_talking_video
from threading import Event


class ScriptRequest(BaseModel):
    topic: str = Field(max_length=1500)
    provider: Literal["groq", "gemini"] = "groq"
    length: str = "short"
    language: Literal["Roman Urdu", "English", "Urdu", "Hindi"] = "Roman Urdu"
    style: Literal["Explainer", "Product demo", "Short story", "Quick tips"] = "Explainer"
    draft: str = Field("", max_length=12000)


class RegenerateRequest(BaseModel):
    provider: Literal["groq", "gemini"] = "groq"


class Edit(BaseModel):
    script: str


class PhotoUploadRequest(BaseModel):
    filename: str = "photo.jpg"
    content_base64: str

app = FastAPI(title="Auto Video Creator API")

# React (Vite/CRA) dev server and Vercel frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "https://auto-video-creator-one.vercel.app",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "/tmp/uploaded_photos" if os.getenv("VERCEL") else "uploaded_photos"
os.makedirs(UPLOAD_DIR, exist_ok=True)

# In-memory store of "approved" assets per session, so the final video step
# always uses exactly what the person approved (the PDF is explicit that
# this must never drift). A real deployment would use a database or Redis
# instead of a Python dict, but a dict is enough for the class project.
SESSION_STORE: dict[str, dict] = {}


def _new_session() -> str:
    session_id = uuid.uuid4().hex
    SESSION_STORE[session_id] = {}
    return session_id


@app.get("/")
def health():
    return {"status": "ok"}


# --- Step 1 & 2: person types a topic -> website writes the script -------
@app.post("/v1/script")
def create_script(body: ScriptRequest):
    if not body.topic.strip():
        raise HTTPException(400, "Topic cannot be empty.")
    try:
        script = body.draft.strip() or generate_script(body.topic, body.provider, body.length, body.language, body.style)
    except Exception as exc:
        raise HTTPException(502, "Script generation failed. Check the provider key and quota.") from exc
    session_id = _new_session()
    SESSION_STORE[session_id] = {"topic": body.topic, "script": script, "length": body.length, "language": body.language, "style": body.style}
    return {"session_id": session_id, "script": script}


# --- Step 3: "try again" button on the script screen ----------------------
@app.post("/v1/script/{session_id}/regenerate")
def regenerate(session_id: str, body: RegenerateRequest):
    session = SESSION_STORE.get(session_id)
    if not session:
        raise HTTPException(404, "Session not found.")
    try:
        new_script = generate_script(session["topic"], body.provider, session["length"], session["language"], session["style"], rewrite=True)
    except Exception as exc:
        raise HTTPException(502, "Rewrite failed. Check your provider key and quota.") from exc
    invalidate(session)
    session["script"] = new_script
    return {"session_id": session_id, "script": new_script}


# --- Step 3 (approve) ------------------------------------------------------
def invalidate(session):
    for key in ("audio_path", "approved_audio_path", "photo_path", "video_path", "source"):
        session.pop(key, None)
    session.pop("approved_script", None)


@app.post("/v1/script/{session_id}/approve")
def approve_script(session_id: str, body: Edit | None = None):
    session = SESSION_STORE.get(session_id)
    if not session:
        raise HTTPException(404, "Session not found.")
    if body:
        if not 0 < len(body.script.strip()) <= 12000:
            raise HTTPException(400, "Enter 1 to 12,000 characters.")
        session["script"] = body.script.strip()
    invalidate(session)
    session["approved_script"] = session["script"]
    return {"status": "approved", "script": session["approved_script"]}


# --- Step 4 & 5: approved script -> ElevenLabs voice -----------------------
@app.post("/v1/voice/{session_id}")
def create_voice(session_id: str, body: Voice = Voice()):
    session = SESSION_STORE.get(session_id)
    if not session or "approved_script" not in session:
        raise HTTPException(400, "Approve a script before generating voice.")
    try:
        audio_path = narrate(session["approved_script"], body)
    except Exception as exc:
        raise HTTPException(502, "Voice failed. Check the provider or try recording.") from exc
    for key in ("approved_audio_path", "photo_path", "video_path", "source"):
        session.pop(key, None)
    session["audio_path"] = audio_path
    return {"session_id": session_id, "audio_url": f"/v1/audio/{session_id}"}


@app.get("/v1/audio/{session_id}")
def get_audio(session_id: str):
    session = SESSION_STORE.get(session_id)
    if not session or "audio_path" not in session:
        raise HTTPException(404, "No audio generated yet.")
    return FileResponse(session["audio_path"], media_type="audio/mpeg")


# --- Step 5 (approve voice) -------------------------------------------------
@app.post("/v1/voice/{session_id}/approve")
def approve_voice(session_id: str):
    session = SESSION_STORE.get(session_id)
    if not session or "audio_path" not in session:
        raise HTTPException(400, "No audio to approve.")
    session["approved_audio_path"] = session["audio_path"]
    return {"status": "approved"}


# --- Step 6: photo upload ----------------------------------------------------
@app.post("/v1/photo/{session_id}")
def upload_photo(session_id: str, body: PhotoUploadRequest):
    session = SESSION_STORE.get(session_id)
    if not session or "approved_audio_path" not in session:
        raise HTTPException(400, "Approve the voice recording before uploading a photo.")
    raw, ext = validate_photo(body.content_base64)
    photo_path = os.path.join(UPLOAD_DIR, uuid.uuid4().hex + ext)
    with open(photo_path, "wb") as f:
        f.write(raw)
    session.pop("source", None)
    session.pop("video_path", None)
    session["photo_path"] = photo_path
    return {"status": "uploaded"}


# --- Step 7 & 8: photo + approved audio -> talking video -------------------
@app.post("/v1/video/{session_id}")
def create_video(session_id: str, body: Export = Export()):
    session = SESSION_STORE.get(session_id)
    if not session or "photo_path" not in session:
        raise HTTPException(400, "Upload a photo first.")
    if PROVIDER != "sadtalker":
        raise HTTPException(400, "Choose SadTalker for free video generation.")
    job = {"stage": "Animating portrait", "stop": Event()}
    if session.setdefault("job", job) is not job:
        raise HTTPException(409, "Another render is running.")
    photo = session["photo_path"]
    audio = session["approved_audio_path"]

    def stopped():
        return job["stop"].is_set() or session.get("photo_path") != photo or session.get("approved_audio_path") != audio

    try:
        if "source" not in session:
            source = generate_talking_video(photo, audio)
            if stopped():
                raise InterruptedError()
            session["source"] = source
        job["stage"] = "Exporting MP4"
        video_path = export_video(session["source"], body, session["approved_script"], stopped)
        if stopped():
            raise InterruptedError()
        session["video_path"] = video_path
        return {"session_id": session_id, "video_url": f"/v1/video-file/{session_id}"}
    except InterruptedError as exc:
        raise HTTPException(409, "Render cancelled.") from exc
    except Exception as exc:
        raise HTTPException(502, "Render failed. Check SadTalker availability and FFmpeg.") from exc
    finally:
        if session.get("job") is job:
            session.pop("job")


@app.get("/v1/render/{session_id}")
def progress(session_id: str):
    return {"stage": SESSION_STORE.get(session_id, {}).get("job", {}).get("stage")}


@app.delete("/v1/render/{session_id}")
def cancel(session_id: str):
    job = SESSION_STORE.get(session_id, {}).pop("job", None)
    if job:
        job["stop"].set()
    return {"cancelled": bool(job)}


@app.get("/v1/video-file/{session_id}")
def get_video(session_id: str):
    session = SESSION_STORE.get(session_id)
    if not session or "video_path" not in session:
        raise HTTPException(404, "No video generated yet.")
    return FileResponse(session["video_path"], media_type="video/mp4", filename="final_video.mp4")
