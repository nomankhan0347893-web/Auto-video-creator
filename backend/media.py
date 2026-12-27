import tempfile
import re
import asyncio
import base64
import subprocess
import sys
import uuid
from io import BytesIO
from pathlib import Path
from threading import Lock
from typing import Literal

from fastapi import HTTPException
from PIL import Image
from pydantic import BaseModel, Field
from tts_service import AUDIO_OUTPUT_DIR, generate_voice, _clean_script_for_tts

models = Path(AUDIO_OUTPUT_DIR) / "piper"
download_lock = Lock()


class Voice(BaseModel):
    engine: Literal["edge", "eleven", "piper", "google", "record"] = "edge"
    male: bool = False
    language: Literal["ur", "en", "hi"] = "ur"
    recording: str = Field("", max_length=22000000)


class Export(BaseModel):
    captions: Literal["off", "white", "yellow"] = "off"
    brand: str = Field("", max_length=36)
    color: str = Field("#FFFFFF", pattern=r"^#[a-fA-F0-9]{6}$")
    frame: Literal["original", "portrait", "landscape", "square"] = "original"
    quality: Literal[480, 720, 1080] = 720


def validate_photo(data):
    try:
        encoded = data.split(",", 1)[-1]
        if len(encoded) > 11200000:
            raise ValueError()
        raw = base64.b64decode(encoded, validate=True)
        with Image.open(BytesIO(raw)) as img:
            if img.format not in ("JPEG", "PNG") or img.width * img.height > 25000000:
                raise ValueError()
            ext = ".jpg" if img.format == "JPEG" else ".png"
            img.verify()
        return raw, ext
    except Exception as exc:
        raise HTTPException(400, "Choose a JPEG or PNG under 8 MB and 25 MP.") from exc


def narrate(script, choice):
    text = _clean_script_for_tts(script)
    path = Path(AUDIO_OUTPUT_DIR) / (uuid.uuid4().hex + ".mp3")
    if choice.engine == "eleven":
        return generate_voice(script, "JBFqnCBsd6RMkjVDRZzb" if choice.male else "Xb7hH8MSUJpSbSDYk0k2")
    if choice.engine == "edge":
        import edge_tts
        voices = {"ur": ("ur-PK-UzmaNeural", "ur-PK-AsadNeural"),
                  "hi": ("hi-IN-SwaraNeural", "hi-IN-MadhurNeural"),
                  "en": ("en-US-JennyNeural", "en-US-GuyNeural")}
        asyncio.run(edge_tts.Communicate(text, voices[choice.language][choice.male]).save(str(path)))
    elif choice.engine == "google":
        from gtts import gTTS
        gTTS(text, lang=choice.language, timeout=30).save(str(path))
    else:
        if choice.engine == "piper":
            name = "en_US-ryan-medium" if choice.male else "en_US-lessac-medium"
            with download_lock:
                models.mkdir(exist_ok=True)
                if not all((models / (name + suffix)).exists() for suffix in (".onnx", ".onnx.json")):
                    subprocess.run([sys.executable, "-m", "piper.download_voices", name],
                                   cwd=models, timeout=180, check=True)
            wav = path.with_suffix(".wav")
            try:
                subprocess.run([sys.executable, "-m", "piper", "-m", str(models / (name + ".onnx")),
                                "-f", str(wav)], input=text.encode(), timeout=180, check=True)
                data = wav.read_bytes()
            finally:
                wav.unlink(missing_ok=True)
        else:
            data = base64.b64decode(choice.recording.split(",", 1)[-1], validate=True)
        subprocess.run(["ffmpeg", "-v", "error", "-protocol_whitelist", "pipe",
                        "-format_whitelist", "matroska,webm,mov,ogg,wav,mp3",
                        "-i", "pipe:0", "-vn", "-t", "360", "-ac", "1", "-ar", "44100",
                        str(path)], input=data, timeout=60, check=True)
    if path.stat().st_size < 128:
        raise ValueError("Empty audio")
    return str(path)


def stamp(seconds):
    ticks = round(seconds * 100)
    return f"{ticks//360000}:{ticks//6000%60:02}:{ticks//100%60:02}.{ticks%100:02}"


def overlay(source, settings, script, path):
    duration = float(subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", source], timeout=20))
    color = settings.color[5:7] + settings.color[3:5] + settings.color[1:3]
    caption = "00FFFF" if settings.captions == "yellow" else "FFFFFF"
    lines = ["[Script Info]", "ScriptType: v4.00+", "PlayResY: 720", "PlayResX: 720",
             "[V4+ Styles]",
             "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
             "[Events]", "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text"]
    for name, size, tint, align in [("Caption", 37, caption, 2), ("Brand", 26, color, 7)]:
        lines.insert(-2, f"Style: {name},Arial,{size},&H00{tint},&H0,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,2,1,{align},30,30,42,1")

    def add(start, end, style, text):
        clean = re.sub(r"[{}\\\r\n]", " ", text)
        lines.append(f"Dialogue: 0,{stamp(start)},{stamp(end)},{style},,0,0,0,,{clean}")

    if settings.brand.strip():
        add(0, duration, "Brand", settings.brand)
    if settings.captions != "off":
        words = _clean_script_for_tts(script).split()
        for i in range(0, len(words), 6):
            add(duration*i/len(words), duration*min(i+6, len(words))/len(words),
                "Caption", " ".join(words[i:i+6]))
    path.write_text("\n".join(lines)+"\n", encoding="utf-8")


def export_video(source, settings, script="", stopped=lambda: False):
    filters = []
    if settings.frame != "original":
        short = settings.quality
        long = {480: 854, 720: 1280, 1080: 1920}[short]
        w, h = {"portrait": (short, long), "landscape": (long, short),
                "square": (short, short)}[settings.frame]
        filters.append(f"scale={w}:{h}:force_original_aspect_ratio=decrease:force_divisible_by=2,"
                       f"pad={w}:{h}:(ow-iw)/2:(oh-ih)/2,setsar=1")
    source = Path(source).resolve()
    output = source.with_name(uuid.uuid4().hex + ".mp4")
    with tempfile.TemporaryDirectory() as folder:
        if settings.captions != "off" or settings.brand.strip():
            overlay(source, settings, script, Path(folder)/"text.ass")
            filters.append("ass=text.ass")
        if not filters:
            return str(source)
        cmd = ["ffmpeg", "-v", "error", "-i", source, "-vf", ",".join(filters),
               "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "fast",
               "-crf", "20", "-c:a", "aac", "-movflags", "+faststart", output]
        with subprocess.Popen(cmd, cwd=folder) as proc:
            for _ in range(1200):
                if stopped():
                    break
                try:
                    if proc.wait(timeout=.5) == 0:
                        return str(output)
                    break
                except subprocess.TimeoutExpired:
                    continue
            proc.kill()
            proc.wait()
        output.unlink(missing_ok=True)
        if stopped():
            raise InterruptedError()
        raise RuntimeError("Export failed")
