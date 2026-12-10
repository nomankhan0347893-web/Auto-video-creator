"""
main.py
-------
LAYER 4: the API layer that the React frontend talks to.

Each route below maps directly onto one numbered step from the PDF's
"HOW THE PROJECT WORKS, STEP BY STEP" section. Nothing here does any
LLM/TTS/video work itself - it only calls into chains.py, tts_service.py,
and talking_photo_service.py and returns the result. That separation is
what makes this "modular": you can swap Mistral for Groq, or HeyGen for
SadTalker, without touching this file at all.

Run with:  uvicorn main:app --reload
"""

import os
import shutil
import uuid

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from chains import generate_script, regenerate_script
from tts_service import generate_voice
from talking_photo_service import generate_talking_video

app = FastAPI(title="Auto Video Creator API")

# React (Vite/CRA) dev server and Vercel / Netlify frontends
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "https://auto-video-creator-one.vercel.app",
    ],
    allow_origin_regex=r"https://.*\.(vercel|netlify)\.app",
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
@app.post("/api/script")
def create_script(topic: str = Form(...), provider: str = Form("mistral"), length: str = Form("short")):
    if not topic.strip():
        raise HTTPException(400, "Topic cannot be empty.")
    session_id = _new_session()
    try:
        script = generate_script(topic, provider, length)
    except Exception as exc:
        raise HTTPException(500, str(exc)) from exc
    SESSION_STORE[session_id] = {"topic": topic, "script": script, "length": length}
    return {"session_id": session_id, "script": script}


# --- Step 3: "try again" button on the script screen ----------------------
@app.post("/api/script/{session_id}/regenerate")
def regenerate(session_id: str, provider: str = Form("mistral")):
    session = SESSION_STORE.get(session_id)
    if not session:
        raise HTTPException(404, "Session not found.")
    try:
        new_script = regenerate_script(session["topic"], provider, session.get("length", "short"))
    except Exception as exc:
        raise HTTPException(500, str(exc)) from exc
    session["script"] = new_script
    return {"session_id": session_id, "script": new_script}


# --- Step 3 (approve) ------------------------------------------------------
@app.post("/api/script/{session_id}/approve")
def approve_script(session_id: str):
    session = SESSION_STORE.get(session_id)
    if not session:
        raise HTTPException(404, "Session not found.")
    session["approved_script"] = session["script"]
    return {"status": "approved", "script": session["approved_script"]}


# --- Step 4 & 5: approved script -> ElevenLabs voice -----------------------
@app.post("/api/voice/{session_id}")
def create_voice(session_id: str):
    session = SESSION_STORE.get(session_id)
    if not session or "approved_script" not in session:
        raise HTTPException(400, "Approve a script before generating voice.")
    try:
        audio_path = generate_voice(session["approved_script"])
    except Exception as exc:
        raise HTTPException(500, str(exc)) from exc
    session["audio_path"] = audio_path
    return {"session_id": session_id, "audio_url": f"/api/audio/{session_id}"}


@app.get("/api/audio/{session_id}")
def get_audio(session_id: str):
    session = SESSION_STORE.get(session_id)
    if not session or "audio_path" not in session:
        raise HTTPException(404, "No audio generated yet.")
    return FileResponse(session["audio_path"], media_type="audio/mpeg")


# --- Step 5 (approve voice) -------------------------------------------------
@app.post("/api/voice/{session_id}/approve")
def approve_voice(session_id: str):
    session = SESSION_STORE.get(session_id)
    if not session or "audio_path" not in session:
        raise HTTPException(400, "No audio to approve.")
    session["approved_audio_path"] = session["audio_path"]
    return {"status": "approved"}


# --- Step 6: photo upload ----------------------------------------------------
@app.post("/api/photo/{session_id}")
def upload_photo(session_id: str, photo: UploadFile = File(...)):
    session = SESSION_STORE.get(session_id)
    if not session or "approved_audio_path" not in session:
        raise HTTPException(400, "Approve the voice recording before uploading a photo.")
    ext = os.path.splitext(photo.filename)[1] or ".jpg"
    photo_path = os.path.join(UPLOAD_DIR, f"{uuid.uuid4().hex}{ext}")
    with open(photo_path, "wb") as f:
        shutil.copyfileobj(photo.file, f)
    session["photo_path"] = photo_path
    return {"status": "uploaded"}


# --- Step 7 & 8: photo + approved audio -> talking video -------------------
@app.post("/api/video/{session_id}")
def create_video(session_id: str):
    session = SESSION_STORE.get(session_id)
    if not session or "photo_path" not in session:
        raise HTTPException(400, "Upload a photo first.")
    try:
        video_path = generate_talking_video(session["photo_path"], session["approved_audio_path"])
    except Exception as exc:
        raise HTTPException(500, str(exc)) from exc
    session["video_path"] = video_path
    return {"session_id": session_id, "video_url": f"/api/video-file/{session_id}"}


@app.get("/api/video-file/{session_id}")
def get_video(session_id: str):
    session = SESSION_STORE.get(session_id)
    if not session or "video_path" not in session:
        raise HTTPException(404, "No video generated yet.")
    return FileResponse(session["video_path"], media_type="video/mp4", filename="final_video.mp4")
