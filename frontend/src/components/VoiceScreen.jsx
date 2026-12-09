import { useState, useEffect } from "react";
import { createVoice, approveVoice, BASE_URL } from "../api";

export default function VoiceScreen({ sessionId, onApproved }) {
  const [audioUrl, setAudioUrl] = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState(null);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      const { audio_url } = await createVoice(sessionId);
      // Cache-bust so the <audio> tag doesn't replay a stale cached file
      setAudioUrl(`${BASE_URL}${audio_url}?t=${Date.now()}`);
    } catch (err) {
      setError(err.message || "Voice generation failed.");
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    handleGenerate();
  }, []);

  async function handleApprove() {
    setLoading(true);
    setError(null);
    try {
      await approveVoice(sessionId);
      onApproved();
    } catch (err) {
      setError(err.message || "Could not approve voice.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="glass-card" style={{ padding: "32px" }}>

        {/* Header */}
        <div style={{ marginBottom: "24px" }}>
          <h2 className="screen-title">Listen to the voice</h2>
          <p className="screen-subtitle">
            ElevenLabs will synthesize your script into a natural-sounding voice recording.
          </p>
        </div>

        {/* Status / Audio */}
        <div style={{ marginBottom: "24px", minHeight: "80px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
          {loading && !audioUrl && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "16px", padding: "24px 0" }}>
              <div style={{ position: "relative", width: "56px", height: "56px" }}>
                <div style={{
                  position: "absolute", inset: 0,
                  border: "3px solid rgba(78,222,163,0.15)",
                  borderTopColor: "var(--color-primary)",
                  borderRadius: "50%",
                  animation: "spin 0.75s linear infinite",
                }} />
                <span style={{
                  position: "absolute", inset: 0,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontFamily: "Material Symbols Outlined",
                  fontSize: "24px", color: "var(--color-primary)",
                }}>
                  record_voice_over
                </span>
              </div>
              <span className="status-pill loading">
                <span className="spinner" />
                Generating voice with ElevenLabs…
              </span>
            </div>
          )}

          {loading && audioUrl && (
            <span className="status-pill loading" style={{ marginBottom: "12px" }}>
              <span className="spinner" />
              Regenerating…
            </span>
          )}

          {error && (
            <div style={{ marginBottom: "12px" }}>
              <span className="status-pill error">
                <span style={{ fontFamily: "Material Symbols Outlined", fontSize: "16px" }}>error</span>
                {error}
              </span>
            </div>
          )}

          {audioUrl && (
            <div>
              <label className="field-label">Voice Recording</label>
              <audio id="voice-preview" controls src={audioUrl} />
            </div>
          )}
        </div>

        <hr className="divider" />

        {/* Actions */}
        <div className="row-divider">
          <button
            id="regenerate-voice-btn"
            type="button"
            className="btn-ghost"
            onClick={handleGenerate}
            disabled={loading}
            style={{ width: "100%" }}
          >
            {loading ? (
              <>
                <span className="spinner" />
                Working…
              </>
            ) : (
              <>
                <span className="btn-icon">refresh</span>
                Generate again
              </>
            )}
          </button>

          <button
            id="approve-voice-btn"
            type="button"
            className="btn-primary"
            onClick={handleApprove}
            disabled={loading || !audioUrl}
            style={{ width: "100%" }}
          >
            {loading ? (
              <>
                <span className="spinner" />
                Approving…
              </>
            ) : (
              <>
                Approve voice
                <span className="btn-icon btn-icon-arrow">arrow_forward</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
