import { useState } from "react";
import { createScript } from "../api";

export default function TopicScreen({ onScriptCreated }) {
  const [topic,          setTopic]          = useState("");
  const [provider,       setProvider]       = useState("mistral");
  const [lengthType,     setLengthType]     = useState("short");
  const [exactDuration,  setExactDuration]  = useState("90s");
  const [loading,        setLoading]        = useState(false);
  const [error,          setError]          = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const selectedLength = lengthType === "short" ? exactDuration : "long";
      const { session_id, script } = await createScript(topic, provider, selectedLength);
      onScriptCreated(session_id, script);
    } catch (err) {
      setError(err.message || "Something went wrong generating the script.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {/* Card */}
      <div className="glass-card" style={{ padding: "32px" }}>

        {/* Header */}
        <div style={{ marginBottom: "24px" }}>
          <h2 className="screen-title">What's your video about?</h2>
          <p className="screen-subtitle">
            Provide a detailed topic and our AI will craft a compelling script.
          </p>
        </div>

        {/* Topic textarea */}
        <div style={{ marginBottom: "20px" }}>
          <label htmlFor="topic-input" className="field-label">Topic</label>
          <textarea
            id="topic-input"
            className="glass-textarea"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. The new phone that just launched, its key features, and why it's a game changer in the mobile industry..."
            rows={5}
            disabled={loading}
          />
        </div>

        <hr className="divider" />

        {/* Bottom row: model select + CTA */}
        <div className="row-divider" style={{ alignItems: "flex-end" }}>
          {/* Selects column */}
          <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "16px" }}>
            {/* AI Model selector */}
            <div>
              <label htmlFor="provider-select" className="field-label">AI Model</label>
              <div className="select-wrap">
                <select
                  id="provider-select"
                  className="glass-select"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  disabled={loading}
                >
                  <option value="mistral">Mistral (Fastest)</option>
                  <option value="groq">Groq (Llama)</option>
                  <option value="gemini">Gemini</option>
                  <option value="openrouter">OpenRouter</option>
                </select>
                <span className="select-arrow">expand_more</span>
              </div>
            </div>

            {/* Script Length selector */}
            <div>
              <label htmlFor="length-select" className="field-label">Script length</label>
              <div className="select-wrap">
                <select
                  id="length-select"
                  className="glass-select"
                  value={lengthType}
                  onChange={(e) => setLengthType(e.target.value)}
                  disabled={loading}
                >
                  <option value="short">Short (under 90 sec)</option>
                  <option value="long">Long (3-6 min)</option>
                </select>
                <span className="select-arrow">expand_more</span>
              </div>
            </div>

            {/* Target Duration sub-selector (only if Short is selected) */}
            {lengthType === "short" && (
              <div>
                <label htmlFor="duration-select" className="field-label">Exact Short Duration</label>
                <div className="select-wrap">
                  <select
                    id="duration-select"
                    className="glass-select"
                    value={exactDuration}
                    onChange={(e) => setExactDuration(e.target.value)}
                    disabled={loading}
                  >
                    <option value="10s">10 sec</option>
                    <option value="20s">20 sec</option>
                    <option value="40s">40 sec</option>
                    <option value="1m">1 min (60 sec)</option>
                    <option value="90s">90 sec (1.5 min)</option>
                  </select>
                  <span className="select-arrow">expand_more</span>
                </div>
              </div>
            )}
          </div>

          {/* Submit button */}
          <div>
            <button
              id="generate-script-btn"
              type="submit"
              className="btn-primary"
              style={{ width: "100%" }}
              disabled={loading || !topic.trim()}
            >
              {loading ? (
                <>
                  <span className="spinner" />
                  Writing your script…
                </>
              ) : (
                <>
                  Write my script
                  <span className="btn-icon btn-icon-arrow">arrow_forward</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div style={{ marginTop: "16px" }}>
            <span className="status-pill error">
              <span style={{ fontFamily: "Material Symbols Outlined", fontSize: "16px" }}>error</span>
              {error}
            </span>
          </div>
        )}
      </div>
    </form>
  );
}
