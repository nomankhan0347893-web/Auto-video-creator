// api.js
// Thin wrapper around fetch() so components never construct URLs themselves.
// Matches the FastAPI routes in backend/main.py one-to-one.

const BASE_URL = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:8080" : "");

export async function createScript(topic, provider = "mistral", length = "short") {
  const form = new FormData();
  form.append("topic", topic);
  form.append("provider", provider);
  form.append("length", length);
  const res = await fetch(`${BASE_URL}/api/script`, { method: "POST", body: form });
  if (!res.ok) throw new Error((await res.json()).detail);
  return res.json(); // { session_id, script }
}

export async function regenerateScript(sessionId, provider = "mistral") {
  const form = new FormData();
  form.append("provider", provider);
  const res = await fetch(`${BASE_URL}/api/script/${sessionId}/regenerate`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) throw new Error((await res.json()).detail);
  return res.json();
}

export async function approveScript(sessionId) {
  const res = await fetch(`${BASE_URL}/api/script/${sessionId}/approve`, { method: "POST" });
  if (!res.ok) throw new Error((await res.json()).detail);
  return res.json();
}

export async function createVoice(sessionId) {
  const res = await fetch(`${BASE_URL}/api/voice/${sessionId}`, { method: "POST" });
  if (!res.ok) throw new Error((await res.json()).detail);
  return res.json(); // { audio_url }
}

export async function approveVoice(sessionId) {
  const res = await fetch(`${BASE_URL}/api/voice/${sessionId}/approve`, { method: "POST" });
  if (!res.ok) throw new Error((await res.json()).detail);
  return res.json();
}

export async function uploadPhoto(sessionId, file) {
  const form = new FormData();
  form.append("photo", file);
  const res = await fetch(`${BASE_URL}/api/photo/${sessionId}`, { method: "POST", body: form });
  if (!res.ok) throw new Error((await res.json()).detail);
  return res.json();
}

export async function createVideo(sessionId) {
  const res = await fetch(`${BASE_URL}/api/video/${sessionId}`, { method: "POST" });
  if (!res.ok) throw new Error((await res.json()).detail);
  return res.json(); // { video_url }
}

export { BASE_URL };
