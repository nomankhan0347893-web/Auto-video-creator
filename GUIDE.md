# Auto Video Creator — Full Walkthrough (LangChain + Mistral, no OpenAI)

This guide follows the PDF section by section. Code lives in `backend/` and
`frontend/`, referenced by filename as we go.

---

## 1. "What you are going to build" — in plain terms

Four things need to happen in order, and each one hands its output to the next:

```
topic (text) → script (text) → voice (audio) → talking video (video)
```

The PDF's one hard rule: **the person approves every stage before the next
one starts.** That's why the backend never chains all four steps together
automatically — it exposes one endpoint per stage and waits for the frontend
to call the next one only after an "approve" click.

---

## 2. The 4-layer architecture (matches your usual pattern)

| Layer | File | Job |
|---|---|---|
| 1. Provider logic | `backend/llm_providers.py` | Which LLM company/API answers the request |
| 2. Prompts | `backend/prompts.py` | What we ask the LLM to do |
| 3. Chains | `backend/chains.py` | Wires prompt → model → parser together |
| 4. API / UI | `backend/main.py`, `frontend/` | Talks to the person |

Same separation you used in CareerBridge: swap Mistral for Groq by changing
one line in `.env`, and nothing else in the codebase needs to know.

---

## 3. "How the project works, step by step" — mapped to code

**Step 1 — person types a topic.**
`frontend/src/components/TopicScreen.jsx` — a textarea + submit button.

**Step 2 — website writes a script with a language model.**
This is the actual **LangChain** part. In `backend/chains.py`:

```python
script_chain = script_prompt | llm | StrOutputParser()
script_chain.invoke({"topic": topic})
```

Read the `|` as "then send the output into." This is called an **LCEL chain**
(LangChain Expression Language) — LangChain's way of composing three separate
concerns (a prompt template, a model, an output parser) into one pipeline you
call with `.invoke()`. Nothing here is Mistral-specific; if `llm` were a Groq
or Gemini object instead, the exact same line of code would still work. That's
the entire point of using LangChain instead of calling each provider's raw API
directly — your chain code never has to change when you swap providers.

**Step 3 — approve or try again.**
`backend/main.py` → `/api/script/{id}/regenerate` and `/api/script/{id}/approve`.
`frontend/src/components/ScriptScreen.jsx` renders the two buttons.

**Step 4 — script → voice recording.**
`backend/tts_service.py` sends the approved script to ElevenLabs and saves
the returned MP3. This step is **not** LangChain — LangChain is for
LLM/reasoning steps; ElevenLabs is a plain audio API, so it's called directly
with `requests`.

**Step 5 — approve or regenerate the voice.**
`frontend/src/components/VoiceScreen.jsx` — an `<audio>` player with the same
approve / try-again pattern as the script screen.

**Step 6 — photo upload.**
`frontend/src/components/PhotoAndVideoScreen.jsx`, `POST /api/photo/{id}`.

**Step 7 — photo + approved audio → talking video.**
`backend/talking_photo_service.py` supports **both** options the PDF
mentions, switchable via `.env`:
- `TALKING_PHOTO_PROVIDER=heygen` → hosted API, no GPU needed.
- `TALKING_PHOTO_PROVIDER=sadtalker` → free Hugging Face Space via `gradio_client`.

**Step 8 — show and download the finished video.**
`GET /api/video-file/{id}` streams the file back; the frontend shows a
`<video>` tag and a download link.

---

## 4. Why Mistral instead of OpenAI

`langchain-mistralai` is Mistral's own official LangChain integration
(installed in `requirements.txt`). It behaves exactly like every other
LangChain chat model — same `.invoke()`, same prompt template format — which
is why swapping it into `llm_providers.py` didn't require touching
`prompts.py` or `chains.py` at all:

```python
from langchain_mistralai import ChatMistralAI
llm = ChatMistralAI(model="mistral-small-latest", api_key=...)
```

Get a free key at console.mistral.ai. `llm_providers.py` also keeps Groq,
Gemini, and OpenRouter wired up as instant fallbacks — the same "several
free accounts" mindset the PDF recommends for ElevenLabs applies to LLM
providers too, since a whole class hitting one free tier at once will
exhaust it fast.

### 4b. OpenRouter — a fourth option, and why it's not OpenAI

OpenRouter is a separate company from OpenAI. It's a routing service: one
API key gives you access to models from Mistral, Meta, Google, and others,
including many free-tier models (any model slug ending in `:free` on
openrouter.ai/models). It just happens to expose its API in the same
*shape* OpenAI's API uses, so LangChain's `ChatOpenAI` class can talk to it —
you just point `base_url` at OpenRouter's address and use an OpenRouter key
instead of an OpenAI one. No request ever touches OpenAI's servers:

```python
from langchain_openai import ChatOpenAI
llm = ChatOpenAI(
    model="mistralai/mistral-small-3.1-24b-instruct:free",
    api_key=os.getenv("OPENROUTER_API_KEY"),
    base_url="https://openrouter.ai/api/v1",
)
```

This is handy as a "backup for your backup" — if Mistral's direct API, Groq,
*and* Gemini all hit rate limits during class testing, OpenRouter can often
still serve a free Mistral or Llama model through its own pool.

---

## 5. "Tools you can use" — what this build actually uses

| PDF suggestion | What this build uses | Why |
|---|---|---|
| React for the website | React (Vite), 4 components | matches PDF exactly |
| Language model for script | **Mistral** via LangChain (Groq/Gemini/OpenRouter as backup) | your no-OpenAI requirement |
| ElevenLabs for voice | ElevenLabs REST API | matches PDF exactly |
| SadTalker or HeyGen for talking photo | both implemented, pick via `.env` | matches PDF exactly |

---

## 6. Running it locally

```bash
# backend
cd backend
python -m venv venv && source venv/bin/activate   # or venv\Scripts\activate on Windows
pip install -r requirements.txt
cp .env.example .env    # fill in your real keys
uvicorn main:app --reload

# frontend (new terminal)
cd frontend
npm create vite@latest . -- --template react
npm install
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
npm run dev
```

(The `create_file` output already gives you `src/App.jsx` and
`src/components/*` — just make sure Tailwind is configured to scan `src/**`
in `tailwind.config.js`, and import `index.css` with the three `@tailwind`
directives in `App.jsx`'s entry point.)

---

## 7. "Things to remember about free tools" — how the code handles this

- **ElevenLabs limits**: `tts_service.py` raises a clear `RuntimeError` with
  ElevenLabs' own error message on failure, so you'll see "quota exceeded"
  instead of a generic crash — makes it obvious when to switch accounts.
- **Slow talking-photo renders**: `PhotoAndVideoScreen.jsx`'s button text
  changes to "this can take a minute" while loading, and `talking_photo_service.py`
  polls HeyGen every 5 seconds instead of a single blocking call, so it never
  looks frozen.
- **Approved assets never drift**: `main.py`'s `SESSION_STORE` only lets step
  N read from step N-1's `approved_*` key — e.g. `/api/voice/{id}` fails with
  a 400 unless `approved_script` exists. There's no code path where the final
  video can use an unapproved script or audio file.

---

## 8. What to submit (per the PDF)

1. The running website — deploy backend (Render/Railway) + frontend (Vercel), or run locally for the demo.
2. Three sample videos, different topics + photos.
3. A short doc (this GUIDE.md, trimmed down, works well) explaining each tool choice.
4. A screen recording of one full run, topic → download.

## 9. What's deliberately left out (per the PDF's "what will not be included")

No YouTube auto-upload, no multi-language support, no auto background music —
all listed in `main.py`'s comments as "future work," not built here.
