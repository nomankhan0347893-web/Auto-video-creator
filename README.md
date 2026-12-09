# Auto Video Creator

An AI-powered web application that turns a topic into a talking-head video through a human-in-the-loop approval workflow:

```
Topic (text) → Script (LLM) → Voice (ElevenLabs) → Talking Video (SadTalker / HeyGen)
```

## Tech Stack
- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** FastAPI, LangChain (Gemini, Mistral, Groq, OpenRouter)
- **Voice & Video:** ElevenLabs TTS, HeyGen / SadTalker

## Project Structure
- `backend/` — FastAPI server, LangChain chains, TTS & talking-photo services
- `frontend/` — React UI for topic input, script/voice approval, and video download

## Local Setup

### Backend
```bash
cd backend
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements.txt
# Add API keys in backend/.env (GOOGLE_API_KEY, ELEVENLABS_API_KEY, etc.)
uvicorn main:app --reload --port 8080
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in your browser to start creating videos.
