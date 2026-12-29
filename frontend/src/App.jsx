import { useState, useRef, useEffect } from "react";
import * as api from "./api";

// The legacy production Space has Gemini configured. Keep local providers intact.
const legacySpace = api.BASE_URL.startsWith("https://noman112345-auto-video-creator-api.hf.space/");
const steps = ["Idea", "Script", "Voice", "Video"];
const engines = {
  eleven: "ElevenLabs · Uses credits",
  edge: "Edge · Free",
  google: "Google gTTS · Free",
  piper: "Piper · Free, English only",
};
const frames = {
  original: "Original",
  portrait: "9:16 Vertical",
  square: "1:1 Square",
  landscape: "16:9 Wide",
};
const titles = [
  "What’s your video about?",
  "Make it sound like you",
  "Choose your narration",
  "Frame your video",
];
const tips = [
  "Describe your audience and the point you want them to remember. Pick a language and template or paste your own script.",
  "Read your draft aloud. Short sentences and natural pauses help the narration flow.",
  "Listen for names and pronunciations before continuing. Try a different voice or record your own take.",
  "Use a well-lit, front-facing portrait with one visible face. Only use photos and recordings you have permission to share.",
];

function Select({ label, value, options, change }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {Object.entries(options).map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function usePreview() {
  const [media, setMedia] = useState({ file: null, url: "" });
  useEffect(
    () => () => {
      if (media.url) URL.revokeObjectURL(media.url);
    },
    [media],
  );
  return [
    media.file,
    (file) => setMedia({ file, url: file ? URL.createObjectURL(file) : "" }),
    media.url,
  ];
}

function loadDrafts() {
  try {
    return JSON.parse(localStorage.getItem("studio.drafts") || "[]");
  } catch {
    return [];
  }
}
const languages = {
  "Roman Urdu": "ur",
  English: "en",
  Urdu: "ur",
  Hindi: "hi",
};
const choices = (keys) => Object.fromEntries(keys.map((key) => [key, key]));

export default function App() {
  const [lang, setLang] = useState("Roman Urdu"),
    [style, setStyle] = useState("Explainer");
  const [captions, setCaptions] = useState("off"),
    [brand, setBrand] = useState(""),
    [color, setColor] = useState("#ffffff");
  const [history, setHistory] = useState(loadDrafts),
    [manual, setManual] = useState(false);
  const [project, setProject] = useState(() => Date.now()),
    [rendering, setRendering] = useState(false);
  const abort = useRef(null);
  const original = useRef(null);
  const [imported, setImported] = useState(false);
  const [editing, setEditing] = useState(false);
  const [output, setOutput, outputUrl] = usePreview();
  function clearExport() {
    original.current = null;
    setImported(false);
    setVideo("");
    setOutput(null);
  }

  const [step, go] = useState(0),
    [topic, setTopic] = useState(""),
    [provider, setProvider] = useState(legacySpace ? "gemini" : "groq"),
    [length, setLength] = useState("20s");
  const [id, setId] = useState(""),
    [script, setScript] = useState("");
  const [engine, setEngine] = useState("edge"),
    [language, setLanguage] = useState("ur"),
    [gender, setGender] = useState("female");
  const [audio, setAudio] = useState(""),
    [take, setTake, clip] = usePreview(),
    [recording, setRecording] = useState(false);
  const recorder = useRef(null),
    timer = useRef(null);
  const [file, setFile, photo] = usePreview(),
    [uploaded, setUploaded] = useState(false),
    [frame, setFrame] = useState("original"),
    [quality, setQuality] = useState("720"),
    [video, setVideo] = useState("");
  const [busy, setBusy] = useState(""),
    [error, setError] = useState("");

  const locked = !!busy || recording;
  const words = script.trim().split(/\s+/).filter(Boolean).length;
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  useEffect(() => {
    if (!topic.trim() && !script.trim()) return;
    const snapshot = {
      project,
      topic,
      script,
      lang,
      style,
      length,
      brand,
      color,
      captions,
      frame,
      quality,
      manual,
    };
    const update = () => {
      const next = [
        snapshot,
        ...loadDrafts().filter((d) => d.project !== project),
      ].slice(0, 12);
      try {
        localStorage.setItem("studio.drafts", JSON.stringify(next));
        setHistory(next);
      } catch {
        setError(
          "Browser storage is unavailable. Copy your script before leaving.",
        );
      }
    };
    const task = setTimeout(update, 300);
    window.addEventListener("pagehide", update);
    return () => {
      clearTimeout(task);
      window.removeEventListener("pagehide", update);
    };
  }, [
    project,
    topic,
    script,
    lang,
    style,
    length,
    brand,
    color,
    captions,
    frame,
    quality,
    manual,
  ]);
  function restore(d) {
    setProject(d.project || Date.now());
    setTopic(d.topic || "");
    setScript(d.script || "");
    setStyle(d.style || "Explainer");
    setLang(d.lang || "Roman Urdu");
    setLanguage(languages[d.lang] || "ur");
    setLength(d.length || "20s");
    setFrame(d.frame || "original");
    setQuality(d.quality || "720");
    setCaptions(d.captions || "off");
    setBrand(d.brand || "");
    setColor(d.color || "#ffffff");
    setManual(!!d.script || !!d.manual);
    setTake(null);
    setAudio("");
    setFile(null);
    clearExport();
    setUploaded(false);
    setId("");
    navigate(0);
  }
  function navigate(i) {
    setError("");
    go(i);
    window.scrollTo(0, 0);
  }
  async function run(label, fn) {
    setBusy(label);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(
        e.message === "Failed to fetch"
          ? "Cannot reach the server. Check your connection and try again."
          : e.message,
      );
    } finally {
      setBusy("");
    }
  }
  function draft() {
    run(
      manual && step === 0 ? "Opening script…" : "Writing your draft…",
      async () => {
        const result =
          step === 0
            ? await api.createScript(topic.trim(), provider, length, {
                language: lang,
                style,
                draft: manual ? script : "",
              })
            : await api.regenerateScript(id, provider);
        setId(result.session_id);
        setLanguage(languages[lang]);
        setScript(result.script);
        navigate(1);
      },
    );
  }
  function voiceSettings(change) {
    return (value) => {
      change(value);
      setAudio("");
      setError("");
    };
  }
  function synthesize() {
    run("Preparing narration…", async () => {
      const res = await api.createVoice(id, {
        engine,
        language,
        male: gender === "male",
      });
      setAudio(api.BASE_URL + res.audio_url + "?v=" + Date.now());
    });
  }
  function record() {
    if (recording) {
      recorder.current.stop();
      return;
    }
    run("Waiting for microphone…", async () => {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw Error(
          "Use a browser with microphone support on HTTPS or localhost.",
        );
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => {
        stream.getTracks().forEach((t) => t.stop());
        clearTimeout(timer.current);
        setRecording(false);
      };
      try {
        const mic = new MediaRecorder(stream, { audioBitsPerSecond: 96000 });
        recorder.current = mic;
        const chunks = [];
        mic.ondataavailable = (e) => chunks.push(e.data);
        mic.onstop = () => {
          release();
          setTake(new Blob(chunks, { type: mic.mimeType }));
        };
        mic.onerror = () => {
          release();
          setError("Recording interrupted. Try again.");
        };
        mic.start();
        setRecording(true);
        setTake(null);
        timer.current = setTimeout(() => {
          if (mic.state === "recording") mic.stop();
        }, 360000);
      } catch (e) {
        release();
        throw e;
      }
    });
  }
  function approve() {
    run("Saving narration…", async () => {
      if (engine === "record") {
        const recording = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(Error("Could not read recording."));
          reader.readAsDataURL(take);
        });
        await api.createVoice(id, { engine, recording });
      }
      await api.approveVoice(id);
      setUploaded(false);
      clearExport();
      navigate(3);
    });
  }
  async function finishExport(controller) {
    setEditing(true);
    try {
      const { compose } = await import("./compose");
      const blob = await compose(
        original.current,
        { frame, quality: Number(quality), script, brand, color, captions },
        controller.signal,
        setBusy,
      );
      setOutput(blob);
    } catch (e) {
      if (!controller.signal.aborted) throw e;
    } finally {
      setEditing(false);
    }
  }

  function render() {
    run("Preparing portrait…", async () => {
      if (original.current) {
        const controller = new AbortController();
        abort.current = controller;
        try {
          await finishExport(controller);
        } finally {
          abort.current = null;
        }
        return;
      }
      if (!uploaded) {
        await api.uploadPhoto(id, file);
        setUploaded(true);
      }
      const controller = new AbortController();
      abort.current = controller;
      setBusy("Rendering video… Keep this tab open. This can take several minutes.");
      const poll = setInterval(async () => {
        try {
          const { stage } = await api.renderStatus(id);
          if (stage && abort.current === controller) {
            setBusy(stage + "…");
            setRendering(true);
          }
        } catch {
          /* A temporary status failure does not interrupt the render. */
        }
      }, 1000);
      try {
        const browserExport = api.BASE_URL.includes(".hf.space/");
        const res = await api.createVideo(
          id,
          browserExport
            ? { frame: "original", captions: "off", brand: "" }
            : { frame, quality: Number(quality), captions, brand, color },
          controller.signal,
        );
        const url = api.BASE_URL + res.video_url + "?v=" + Date.now();
        if (!browserExport) setVideo(url);
        clearInterval(poll);
        setRendering(false);
        if (browserExport) {
          setBusy("Preparing the original video…");
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok)
            throw Error(
              "Cannot load the generated video. Please retry.",
            );
          original.current = await response.blob();
          if (brand.trim() || captions !== "off" || frame !== "original")
            await finishExport(controller);
          else setOutput(original.current);
        }
      } catch (e) {
        if (e.name !== "AbortError") throw e;
      } finally {
        clearInterval(poll);
        abort.current = null;
        setRendering(false);
      }
    });
  }
  async function cancel() {
    const controller = abort.current;
    try {
      const result = await api.renderStatus(id, "DELETE");
      if (result.cancelled) controller?.abort();
    } catch {
      setError("Could not cancel the render. Try again.");
    }
  }
  return (
    <>
      <header>
        <strong>
          <i>▶</i> Auto Video Creator
        </strong>
        <button disabled={locked} onClick={() => restore({ brand, color })}>
          ＋ New project
        </button>
      </header>
      <main>
        <nav aria-label="Progress">
          {steps.map((name, i) => (
            <button
              key={name}
              disabled={locked || i >= step || (imported && i > 0)}
              aria-current={step === i ? "step" : undefined}
              onClick={() => {
                if (imported) clearExport();
                navigate(i);
              }}
            >
              <b>{i < step ? "✓" : i + 1}</b>
              {name}
            </button>
          ))}
        </nav>
        <article>
          <section>
            <small>STEP 0{step + 1} / 04</small>
            <h1>{titles[step]}</h1>
            <fieldset disabled={locked}>
              {step === 0 && (
                <>
                  <div className="row">
                    <Select
                      label="Script language"
                      options={choices(Object.keys(languages))}
                      value={lang}
                      change={setLang}
                    />
                    <Select
                      label="Template"
                      options={choices([
                        "Explainer",
                        "Quick tips",
                        "Short story",
                        "Product demo",
                      ])}
                      value={style}
                      change={setStyle}
                    />
                  </div>
                  <label>
                    Video idea
                    <textarea
                      maxLength={1500}
                      placeholder="Explain how solar panels work to a curious teenager…"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                    />
                  </label>
                  <div className="row">
                    <button
                      aria-pressed={!manual}
                      onClick={() => setManual(false)}
                    >
                      AI draft
                    </button>
                    <button
                      aria-pressed={manual}
                      onClick={() => setManual(true)}
                    >
                      My script
                    </button>
                  </div>
                  {manual && (
                    <label>
                      Paste or edit your script
                      <textarea
                        rows={6}
                        maxLength={12000}
                        value={script}
                        onChange={(e) => setScript(e.target.value)}
                      />
                    </label>
                  )}
                  {!manual && (
                    <>
                      {" "}
                      <div className="examples">
                        Try a topic{" "}
                        {[
                          "AI in everyday life",
                          "Saving money",
                          "Space travel",
                        ].map((t) => (
                          <button key={t} onClick={() => setTopic(t)}>
                            {t}
                          </button>
                        ))}
                      </div>
                      <div className="row">
                        <Select
                          label="Script model"
                          value={provider}
                          change={setProvider}
                          options={{
                            ...(!legacySpace && { groq: "Groq · GPT-OSS 20B" }),
                            gemini: "Gemini · Flash Lite",
                          }}
                        />
                        <Select
                          label="Target length"
                          value={length}
                          change={setLength}
                          options={{
                            "10s": "10 seconds",
                            "20s": "20 seconds",
                            "40s": "40 seconds",
                            "1m": "1 minute",
                            "90s": "90 seconds",
                            long: "3–6 minutes",
                          }}
                        />
                      </div>
                    </>
                  )}
                  <button
                    className="primary"
                    disabled={!topic.trim() || (manual && !script.trim())}
                    onClick={draft}
                  >
                    {manual ? "Review script →" : "Generate script →"}
                  </button>
                </>
              )}
              {step === 1 && (
                <>
                  <label>
                    Script
                    <textarea
                      rows={10}
                      maxLength={12000}
                      value={script}
                      onChange={(e) => setScript(e.target.value)}
                    />
                  </label>
                  <p>
                    {words} words · About {Math.ceil(words / 2.4)} seconds
                  </p>
                  <div className="row">
                    <button onClick={draft}>Rewrite draft</button>
                    <button
                      className="primary"
                      disabled={!words}
                      onClick={() =>
                        run("Saving script…", async () => {
                          await api.approveScript(id, script);
                          setAudio("");
                          setTake(null);
                          navigate(2);
                        })
                      }
                    >
                      Choose voice →
                    </button>
                  </div>
                </>
              )}
              {step === 2 && (
                <>
                  <div className="row">
                    {["AI voice", "Record myself"].map((name, i) => (
                      <button
                        key={name}
                        aria-pressed={(engine === "record") === Boolean(i)}
                        onClick={() =>
                          voiceSettings(setEngine)(i ? "record" : "edge")
                        }
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                  {engine !== "record" && (
                    <>
                      <Select
                        label="Voice service"
                        value={engine}
                        change={voiceSettings(setEngine)}
                        options={engines}
                      />
                      <div className="row">
                        {engine !== "google" && (
                          <Select
                            label="Voice"
                            options={{ female: "Female", male: "Male" }}
                            value={gender}
                            change={voiceSettings(setGender)}
                          />
                        )}
                        {["edge", "google"].includes(engine) && (
                          <Select
                            label="Language"
                            options={{ ur: "Urdu", hi: "Hindi", en: "English" }}
                            value={language}
                            change={voiceSettings(setLanguage)}
                          />
                        )}
                      </div>
                      <button onClick={synthesize}>
                        {audio ? "Regenerate audio" : "Generate audio"}
                      </button>
                      {audio && <audio controls src={audio} />}
                    </>
                  )}
                </>
              )}
            </fieldset>
            {step === 2 && engine === "record" && (
              <>
                <blockquote>{script}</blockquote>
                <p>Up to 6 minutes. Your take uploads when you continue.</p>
                <button disabled={!!busy} onClick={record}>
                  {recording
                    ? "■ Stop recording"
                    : take
                      ? "Record again"
                      : "● Start recording"}
                </button>
                {clip && <audio controls src={clip} />}
              </>
            )}
            {step === 2 && (
              <button
                className="primary"
                disabled={locked || !(engine === "record" ? take : audio)}
                onClick={approve}
              >
                Use narration →
              </button>
            )}
            {step === 0 && (
              <details className="existing">
                <summary>Edit existing MP4</summary>
                <p>
                  Add subtitles or a watermark to a downloaded video. The file
                  stays in this browser.
                </p>
                <label>
                  Select MP4
                  <input
                    disabled={locked}
                    type="file"
                    accept="video/mp4"
                    onChange={(e) => {
                      const source = e.target.files[0];
                      if (!source) return;
                      clearExport();
                      original.current = source;
                      setImported(true);
                      setOutput(source);
                      navigate(3);
                    }}
                  />
                </label>
              </details>
            )}
            {step === 3 && (
              <fieldset disabled={locked}>
                {imported ? (
                  <label>
                    Spoken script for subtitles
                    <textarea
                      maxLength={12000}
                      value={script}
                      onChange={(e) => setScript(e.target.value)}
                    />
                  </label>
                ) : (
                  <label>
                    Portrait · JPEG or PNG, up to 8 MB
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      onChange={(e) => {
                        const f = e.target.files[0];
                        if (!f) return;
                        if (f.size > 8388608) {
                          setError("Choose a smaller photo.");
                          e.target.value = "";
                          setFile(null);
                          clearExport();
                          return;
                        }
                        setFile(f);
                        clearExport();
                        setUploaded(false);
                        setError("");
                      }}
                    />
                  </label>
                )}
                {photo && !imported && !video && (
                  <img alt="Selected portrait" src={photo} />
                )}
                <div className="row">
                  <Select
                    label="Frame"
                    value={frame}
                    change={setFrame}
                    options={frames}
                  />
                  {frame !== "original" && (
                    <Select
                      label="Resolution"
                      value={quality}
                      change={setQuality}
                      options={{
                        480: "480p",
                        720: "720p HD",
                        1080: "1080p Full HD",
                      }}
                    />
                  )}
                </div>
                <p>
                  {frame === "original"
                    ? "Keep the generator’s original size and quality."
                    : "Black bars preserve the full picture. Upscaling adds no new detail."}
                </p>
                <Select
                  label="Burn-in subtitles"
                  value={captions}
                  change={setCaptions}
                  options={{
                    off: "Off",
                    white: "White with outline",
                    yellow: "Yellow with outline",
                  }}
                />
                {captions !== "off" && (
                  <p>
                    Timing is estimated from the script. Match your recording to
                    the script for best results.
                  </p>
                )}
                <div className="row">
                  <label>
                    Brand name
                    <input
                      maxLength={36}
                      placeholder="Optional watermark"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                    />
                  </label>
                  <label>
                    Brand color
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                    />
                  </label>
                </div>
                {(brand.trim() || captions !== "off") && (
                  <div className="styleSample" aria-label="Overlay preview">
                    <strong style={{ color }}>{brand}</strong>
                    {captions !== "off" && (
                      <span
                        style={{
                          color: captions === "yellow" ? "#ffdf36" : "white",
                        }}
                      >
                        {script.trim().split(/\s+/).slice(0, 6).join(" ") ||
                          "Enter your script above"}
                      </span>
                    )}
                  </div>
                )}
                <button
                  className="primary"
                  disabled={!file && !imported}
                  onClick={render}
                >
                  {video || output || imported
                    ? "Export with these settings"
                    : "Create video"}
                </button>
                {!busy && (video || output) && (
                  <>
                    <video controls playsInline src={outputUrl || video} />
                    <a
                      href={outputUrl || video}
                      download="Auto-Video-Creator.mp4"
                    >
                      Download last export ↓
                    </a>
                  </>
                )}
              </fieldset>
            )}
            {busy && <p role="status">{busy}</p>}
            {editing && (
              <button onClick={() => abort.current?.abort()}>
                Cancel export
              </button>
            )}
            {rendering && !editing && (
              <>
                <progress aria-label="Rendering" />
                <button onClick={cancel}>Cancel render</button>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            {imported && (
              <button
                disabled={locked}
                onClick={() => {
                  clearExport();
                  navigate(0);
                }}
              >
                Back to editor
              </button>
            )}
            {step > 0 && !imported && (
              <button
                className="back"
                disabled={locked}
                onClick={() => navigate(step - 1)}
              >
                ← Back to {steps[step - 1].toLowerCase()}
              </button>
            )}
          </section>
          <aside>
            <div className="art" aria-hidden="true">
              <div>▶</div>
            </div>
            <small>STUDIO TIP</small>
            <h2>
              {
                [
                  "Start with one idea",
                  "Find your rhythm",
                  "Check the delivery",
                  "Keep faces clear",
                ][step]
              }
            </h2>
            <p>{tips[step]}</p>
            <div className="drafts">
              <h2>Recent drafts</h2>
              <p>
                Up to 12 scripts and settings autosaved in this browser. Photos
                and audio stay out of draft history.
              </p>
              {history.map((d) => (
                <button
                  key={d.project}
                  disabled={locked}
                  onClick={() => restore(d)}
                >
                  {d.topic || "Untitled"}
                  <small>
                    {d.lang} · {d.style}
                  </small>
                </button>
              ))}
            </div>
            {step === 2 && engine !== "record" && (
              <blockquote>{script}</blockquote>
            )}
          </aside>
        </article>
      </main>
    </>
  );
}
