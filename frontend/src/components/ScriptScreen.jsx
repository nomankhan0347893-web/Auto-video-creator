import { useState } from "react";
import { regenerateScript, approveScript } from "../api";

export default function ScriptScreen({ sessionId, script, onScriptChanged, onApproved }) {
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  async function handleTryAgain() {
    setLoading(true);
    setError(null);
    try {
      const { script: newScript } = await regenerateScript(sessionId);
      onScriptChanged(newScript);
    } catch (err) {
      setError(err.message || "Regeneration failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleApprove() {
    setLoading(true);
    setError(null);
    try {
      await approveScript(sessionId);
      onApproved();
    } catch (err) {
      setError(err.message || "Could not approve script.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {/* Card */}
      <div className="glass-card" style={{ padding: "32px" }}>

        {/* Header */}
        <div style={{ marginBottom: "20px" }}>
          <h2 className="screen-title">Review your script</h2>
          <p className="screen-subtitle">
            Read through the AI-generated script. Approve it or ask for a rewrite.
          </p>
        </div>

        {/* Script display */}
        <div style={{ marginBottom: "24px" }}>
          <label className="field-label">Generated Script</label>
          <div id="script-content" className="script-box">
            {script || (
              <span style={{ color: "var(--color-on-surface-variant)", fontStyle: "italic" }}>
                No script yet…
              </span>
            )}
          </div>
        </div>

        <hr className="divider" />

        {/* Actions */}
        <div className="row-divider">
          <button
            id="try-again-btn"
            type="button"
            className="btn-ghost"
            onClick={handleTryAgain}
            disabled={loading}
            style={{ width: "100%" }}
          >
            {loading ? (
              <>
                <span className="spinner" />
                Rewriting…
              </>
            ) : (
              <>
                <span className="btn-icon">refresh</span>
                Try again
              </>
            )}
          </button>

          <button
            id="approve-script-btn"
            type="button"
            className="btn-primary"
            onClick={handleApprove}
            disabled={loading || !script}
            style={{ width: "100%" }}
          >
            {loading ? (
              <>
                <span className="spinner" />
                Approving…
              </>
            ) : (
              <>
                Approve script
                <span className="btn-icon btn-icon-arrow">arrow_forward</span>
              </>
            )}
          </button>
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

      {/* Tip note */}
      <p style={{
        marginTop: "14px",
        fontSize: "0.8rem",
        color: "var(--color-on-surface-variant)",
        textAlign: "center",
        opacity: 0.7,
      }}>
        ✦ This is the most important step — review carefully before approving.
      </p>
    </div>
  );
}
