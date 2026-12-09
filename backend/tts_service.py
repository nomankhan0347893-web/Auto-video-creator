"""
tts_service.py
--------------
Turns the PDF's step 4 ("Connect the approved script to ElevenLabs... get
back an audio file") into a single function.

This is plain requests to ElevenLabs' REST API - it's not a LangChain piece,
because text-to-speech isn't a language-model reasoning step, it's an audio
API call. Keeping it in its own file still follows the PDF's "modular"
spirit: LLM logic, TTS logic, and video logic never touch each other's code.
"""

import os
import uuid
import requests
from dotenv import load_dotenv

load_dotenv()

ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY")
ELEVENLABS_VOICE_ID = os.getenv("ELEVENLABS_VOICE_ID", "JBFqnCBsd6RMkjVDRZzb")
AUDIO_OUTPUT_DIR = "/tmp/generated_audio" if os.getenv("VERCEL") else "generated_audio"

os.makedirs(AUDIO_OUTPUT_DIR, exist_ok=True)


import re

def _clean_script_for_tts(text: str) -> str:
    """Strips titles, timestamp markers like (0-10 sec), and section headers
    so ElevenLabs only reads the actual spoken voiceover text."""
    # Remove lines starting with "Video Title:" or "Title:"
    text = re.sub(r'^(?:Video\s+)?Title:.*$', '', text, flags=re.MULTILINE | re.IGNORECASE)
    # Remove timestamp parentheticals like (0-10 sec), (0-3 sec), (10-25 sec), etc.
    text = re.sub(r'\(\s*\d+[\s\-\:\.]+\d+\s*(?:sec|seconds|s)?\s*\)', '', text, flags=re.IGNORECASE)
    # Remove standalone bracket headers like [Opening Hook], [Main Explanation], etc.
    text = re.sub(r'\[.*?\]', '', text)
    # Join non-empty lines cleanly
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    return " ".join(lines)


def generate_voice(script_text: str, voice_id: str | None = None) -> str:
    """
    Sends the approved script to ElevenLabs and saves the returned audio
    to disk. Returns the local file path, which main.py then serves back
    to the React app for the "play the voice recording" step (step 5).

    Raises a RuntimeError with the API's own message on failure, instead of
    a generic exception, so the frontend can show *why* it failed.
    """
    cleaned_text = _clean_script_for_tts(script_text)
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id or ELEVENLABS_VOICE_ID}"

    headers = {
        "xi-api-key": ELEVENLABS_API_KEY,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
    }
    payload = {
        "text": cleaned_text,
        "model_id": "eleven_multilingual_v2",
        "voice_settings": {"stability": 0.45, "similarity_boost": 0.8},
    }

    response = requests.post(url, headers=headers, json=payload, timeout=60)

    if response.status_code != 200:
        raise RuntimeError(f"ElevenLabs error {response.status_code}: {response.text}")

    filename = f"{uuid.uuid4().hex}.mp3"
    filepath = os.path.join(AUDIO_OUTPUT_DIR, filename)
    with open(filepath, "wb") as f:
        f.write(response.content)

    return filepath
