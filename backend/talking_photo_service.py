"""
talking_photo_service.py
-------------------------
Implements the PDF's step 7: "Send the uploaded photo and the approved
audio file to the talking photo tool you chose, either the Hugging Face
model or HeyGen."

Both options are implemented here behind one function, generate_talking_video(),
so main.py and the React frontend don't need to know which one is active -
that's controlled entirely by the TALKING_PHOTO_PROVIDER env variable.

- HeyGen: a hosted API - you upload a photo + audio, poll until it's done,
  then download the result. Requires paid API credits (no free tier as
  of Feb 2026).
- SadTalker/Alternative Spaces: free public Hugging Face Spaces called through gradio_client.
  These are unmaintained community duplicates that can go down, rebuild
  mid-session, or run incompatible Gradio versions at any time. To cope
  with that, we try a LIST of known mirrors in order and fall back to the
  next one if a mirror fails, instead of giving up on the first error.
"""

import os
import time
import uuid
import requests
import traceback
from dotenv import load_dotenv

load_dotenv()

PROVIDER = os.getenv("TALKING_PHOTO_PROVIDER", "heygen").lower()
HEYGEN_API_KEY = os.getenv("HEYGEN_API_KEY")
VIDEO_OUTPUT_DIR = "/tmp/generated_videos" if os.getenv("VERCEL") else "generated_videos"

os.makedirs(VIDEO_OUTPUT_DIR, exist_ok=True)

# Known public talking photo spaces on Hugging Face, tried in order.
# Incorporates MoDA, Wav2Lip (ZeroGPU), and SadTalker mirrors.
# Add/remove/reorder via SADTALKER_SPACE in .env (comma-separated) to override this default list.
DEFAULT_SADTALKER_MIRRORS = [
    "multimodalart/MoDA-fast-talking-head",
    "John6666/SadTalker",
    "kevinwang676/SadTalker",
    "pragnakalp/Wav2lip-ZeroGPU",
]


def _generate_with_heygen(photo_path: str, audio_path: str) -> str:
    """
    HeyGen's V3 image-to-video flow: upload photo + audio as assets, then
    generate a video lip-synced to that audio.

    NOTE: as of Feb 2026, HeyGen's API has no free tier - this will fail
    with an "insufficient_credit" error unless you've purchased API
    credits separately from any web subscription. See
    https://developers.heygen.com/docs/pricing
    """
    headers = {"x-api-key": HEYGEN_API_KEY}

    with open(photo_path, "rb") as f:
        photo_upload = requests.post(
            "https://api.heygen.com/v3/assets",
            headers=headers,
            files={"file": f},
            timeout=60,
        ).json()
    photo_asset_id = photo_upload["data"]["asset_id"]

    with open(audio_path, "rb") as f:
        audio_upload = requests.post(
            "https://api.heygen.com/v3/assets",
            headers=headers,
            files={"file": f},
            timeout=60,
        ).json()
    audio_asset_id = audio_upload["data"]["asset_id"]

    generate_response = requests.post(
        "https://api.heygen.com/v3/videos",
        headers={**headers, "Content-Type": "application/json"},
        json={
            "type": "image",
            "image": {"type": "asset_id", "asset_id": photo_asset_id},
            "audio_asset_id": audio_asset_id,
            "title": "Auto Video Creator output",
            "resolution": "1080p",
            "aspect_ratio": "auto",
        },
        timeout=60,
    ).json()

    if "data" not in generate_response:
        raise RuntimeError(f"HeyGen rejected the request: {generate_response}")

    video_id = generate_response["data"]["video_id"]

    for _ in range(60):
        status = requests.get(
            f"https://api.heygen.com/v3/videos/{video_id}",
            headers=headers,
            timeout=30,
        ).json()
        data = status["data"]
        if data["status"] == "completed":
            video_url = data["video_url"]
            break
        if data["status"] == "failed":
            raise RuntimeError(f"HeyGen render failed: {data.get('failure_message')}")
        time.sleep(10)
    else:
        raise RuntimeError("HeyGen render timed out - try again in a moment.")

    video_bytes = requests.get(video_url, timeout=120).content
    filepath = os.path.join(VIDEO_OUTPUT_DIR, f"{uuid.uuid4().hex}.mp4")
    with open(filepath, "wb") as f:
        f.write(video_bytes)
    return filepath


def _ensure_wav(audio_path: str) -> str:
    """Convert audio to WAV if it isn't already - some Spaces choke on MP3
    input coming from ElevenLabs. Requires ffmpeg on PATH."""
    import shutil
    import subprocess
    if audio_path.lower().endswith(".wav"):
        return audio_path
    if not shutil.which("ffmpeg"):
        print("[SadTalker] Warning: ffmpeg not found on PATH; using original MP3 audio.")
        return audio_path
    wav_path = audio_path.rsplit(".", 1)[0] + ".wav"
    subprocess.run(["ffmpeg", "-y", "-i", audio_path, wav_path], check=True)
    return wav_path


def _get_audio_duration(audio_path: str) -> float:
    """Get audio duration in seconds so SadTalker doesn't truncate the
    generated video to its 5-second default."""
    import wave
    import contextlib
    try:
        with contextlib.closing(wave.open(audio_path, 'r')) as f:
            frames = f.getnframes()
            rate = f.getframerate()
            return frames / float(rate)
    except Exception:
        return 15.0


def _extract_video_path(result):
    """Different SadTalker Space versions return the video in different
    shapes: a plain path string, a dict like {'video': path, ...}, or
    nested dicts like {'video': {'path': ...}}. Normalize to a single local file path."""
    if isinstance(result, list):
        result = result[0]
    if isinstance(result, dict):
        video = result.get("video") or result.get("name") or result.get("data") or result.get("path")
        if isinstance(video, dict):
            return video.get("path") or video.get("name") or video.get("url")
        return video
    return result


def _call_sadtalker_mirror(space_name: str, photo_path: str, wav_path: str, duration: float, timeout_seconds: float):
    """Try a single Hugging Face Space. Inspects the API and invokes the appropriate
    endpoint and parameter signature based on the detected model/space version."""
    from gradio_client import Client, handle_file

    import inspect
    print(f"[SadTalker] Initializing client for space: {space_name} with timeout: {timeout_seconds}s")
    hf_token = os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACEHUB_API_TOKEN")
    client_kwargs = {"httpx_kwargs": {"timeout": float(timeout_seconds)}}
    if hf_token:
        init_params = inspect.signature(Client.__init__).parameters
        if "token" in init_params:
            client_kwargs["token"] = hf_token
        elif "hf_token" in init_params:
            client_kwargs["hf_token"] = hf_token
    # Set the timeout for the underlying httpx client used by gradio_client to prevent premature ReadTimeout
    client = Client(space_name, **client_kwargs)
    
    print(f"[SadTalker] Inspecting API schema...")
    api_info = client.view_api(return_format="dict")
    
    # 1. MoDA-fast-talking-head support
    if "/generate_motion" in api_info.get("named_endpoints", {}):
        print(f"[SadTalker] Detected MoDA-fast-talking-head model. Calling /generate_motion...")
        return client.predict(
            source_image_path=handle_file(photo_path),
            driving_audio_path=handle_file(wav_path),
            emotion_name="Neutral",
            cfg_scale=1.2,
            api_name="/generate_motion"
        )
        
    # 2. Wav2lip-ZeroGPU support
    if "/run_infrence" in api_info.get("named_endpoints", {}):
        print(f"[SadTalker] Detected Wav2lip model. Calling /run_infrence...")
        return client.predict(
            input_image=handle_file(photo_path),
            input_audio=handle_file(wav_path),
            api_name="/run_infrence"
        )
    
    # 3. Standard newer SadTalker space (/test endpoint with 16 params)
    if "/test" in api_info.get("named_endpoints", {}):
        print(f"[SadTalker] Detected newer SadTalker model with '/test' endpoint. Calling with 16 parameters...")
        return client.predict(
            source_image=handle_file(photo_path),
            driven_audio=handle_file(wav_path),
            preprocess="crop",
            still_mode=True,
            use_enhancer=False,
            batch_size=1,
            size="256",
            pose_style=0,
            facerender="facevid2vid",
            exp_scale=1,
            use_ref_video=False,
            ref_video=None,
            ref_info="pose",
            use_idle_mode=False,
            length_of_audio=duration,
            use_blink=True,
            api_name="/test",
        )
        
    # 4. Old unnamed endpoint (8 params, like older kevinwang676/SadTalker)
    unnamed_endpoints = api_info.get("unnamed_endpoints", {})
    if 0 in unnamed_endpoints or "0" in unnamed_endpoints:
        endpoint_key = 0 if 0 in unnamed_endpoints else "0"
        param_count = len(unnamed_endpoints[endpoint_key].get("parameters", []))
        if param_count == 8:
            print(f"[SadTalker] Detected old-style 8-parameter unnamed endpoint. Calling with fn_index=0...")
            return client.predict(
                handle_file(photo_path),    # source_image
                handle_file(wav_path),      # input_audio
                "crop",                     # preprocess
                False,                      # still_mode_fewer_hand_motion_works_with_preprocess_full
                False,                      # gfpgan_as_face_enhancer
                1,                          # batch_size_in_generation
                "256",                      # face_model_resolution
                0,                          # pose_style
                fn_index=0
            )

    # 5. Fallback: try standard 16-parameter format
    print(f"[SadTalker] Warning: Space API structure unknown. Attempting generic 16-param predict...")
    return client.predict(
        source_image=handle_file(photo_path),
        driven_audio=handle_file(wav_path),
        preprocess="crop",
        still_mode=False,
        use_enhancer=False,
        batch_size=1,
        size=256,
        pose_style=0,
        facerender="facevid2vid",
        exp_scale=1,
        use_ref_video=False,
        ref_video=None,
        ref_info="pose",
        use_idle_mode=False,
        length_of_audio=duration,
        use_blink=True,
        api_name="/test",
    )


def _generate_with_sadtalker(photo_path: str, audio_path: str) -> str:
    """
    Calls a public talking photo Space on Hugging Face through gradio_client.
    Requires: pip install gradio_client

    Free public Spaces are unmaintained community duplicates - they go
    down, hit BUILD_ERROR, get overloaded, run incompatible Gradio
    versions, or rebuild mid-session at any time. Rather than fail on the
    first mirror's hiccup, we try each mirror in MIRRORS in order and
    move to the next one on any failure (including timeout).
    """
    import concurrent.futures

    space_env = os.getenv("SADTALKER_SPACE")
    mirrors = [s.strip() for s in space_env.split(",")] if space_env else DEFAULT_SADTALKER_MIRRORS
    timeout_seconds = int(os.getenv("SADTALKER_TIMEOUT_SECONDS", "300"))
    if os.getenv("VERCEL"):
        timeout_seconds = min(timeout_seconds, 90)

    wav_path = _ensure_wav(audio_path)
    duration = _get_audio_duration(wav_path)

    last_error = None
    for space_name in mirrors:
        print(f"[SadTalker] Trying mirror: {space_name}")
        executor = concurrent.futures.ThreadPoolExecutor(max_workers=1)
        try:
            future = executor.submit(
                _call_sadtalker_mirror, space_name, photo_path, wav_path, duration, timeout_seconds
            )
            result = future.result(timeout=timeout_seconds)
        except Exception as e:
            # Add clean error logging showing mirror name, error type, and error message
            error_class = type(e).__name__
            error_details = str(e)
            print(f"[SadTalker FAIL] Mirror '{space_name}' failed with {error_class}: {error_details}")
            last_error = e
            continue  # try the next mirror
        finally:
            executor.shutdown(wait=False, cancel_futures=True)

        video_path = _extract_video_path(result)
        if not video_path:
            print(f"[SadTalker FAIL] Mirror '{space_name}' returned no video path, trying next.")
            last_error = RuntimeError(f"'{space_name}' returned an empty result")
            continue

        filepath = os.path.join(VIDEO_OUTPUT_DIR, f"{uuid.uuid4().hex}.mp4")
        with open(video_path, "rb") as src, open(filepath, "wb") as dst:
            dst.write(src.read())
        print(f"[SadTalker SUCCESS] Video generated successfully via '{space_name}'")
        return filepath

    raise RuntimeError(
        f"All Hugging Face Spaces failed ({', '.join(mirrors)}). "
        f"Last error: {last_error}. Free public Spaces are inherently "
        f"unreliable. If this keeps happening, verify network connection "
        f"or use a paid provider like HeyGen."
    )


def generate_talking_video(photo_path: str, audio_path: str) -> str:
    """Single entry point - step 7 of the PDF."""
    if PROVIDER == "heygen":
        return _generate_with_heygen(photo_path, audio_path)
    elif PROVIDER == "sadtalker":
        return _generate_with_sadtalker(photo_path, audio_path)
    raise ValueError(f"Unknown TALKING_PHOTO_PROVIDER '{PROVIDER}'")