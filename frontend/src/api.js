// api.js
// Thin wrapper around fetch() so components never construct URLs themselves.
// Matches the FastAPI routes in backend/main.py one-to-one.

const RAW_BASE_URL = (
  import.meta.env.VITE_API_URL ??
  (import.meta.env.DEV ? "http://localhost:8080" : "")
).replace(/\/$/, "");
const BASE_URL = RAW_BASE_URL.endsWith(".hf.space")
  ? `${RAW_BASE_URL}/gradio_api`
  : RAW_BASE_URL;

async function parseError(res) {
  const text = await res.text();
  try {
    const data = JSON.parse(text);
    if (typeof data.detail === "string" && data.detail.includes("GROQ_API_KEY")) {
      return "Groq is unavailable on this server. Choose Gemini or try again after the server key is configured.";
    }
    return (
      (Array.isArray(data.detail) ? data.detail[0]?.msg : data.detail) ||
      text ||
      `Request failed (${res.status})`
    );
  } catch {
    return text || `Request failed (${res.status})`;
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function createScript(
  topic,
  provider = "groq",
  length = "short",
  options = {},
) {
  const res = await fetch(`${BASE_URL}/v1/script`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topic, provider, length, ...options }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json(); // { session_id, script }
}

export async function regenerateScript(sessionId, provider = "groq") {
  const res = await fetch(`${BASE_URL}/v1/script/${sessionId}/regenerate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function approveScript(sessionId, script) {
  const res = await fetch(`${BASE_URL}/v1/script/${sessionId}/approve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ script }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function createVoice(sessionId, voice) {
  const res = await fetch(`${BASE_URL}/v1/voice/${sessionId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(voice),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json(); // { audio_url }
}

export async function approveVoice(sessionId) {
  const res = await fetch(`${BASE_URL}/v1/voice/${sessionId}/approve`, {
    method: "POST",
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function uploadPhoto(sessionId, file) {
  const content_base64 = await fileToBase64(file);
  const res = await fetch(`${BASE_URL}/v1/photo/${sessionId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: file.name || "photo.jpg",
      content_base64,
    }),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function createVideo(sessionId, settings, signal) {
  const res = await fetch(`${BASE_URL}/v1/video/${sessionId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify(settings),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json(); // { video_url }
}

export { BASE_URL };

export async function renderStatus(id, method = "GET") {
  const res = await fetch(BASE_URL + "/v1/render/" + id, { method });
  if (!res.ok) throw Error(await parseError(res));
  return res.json();
}
