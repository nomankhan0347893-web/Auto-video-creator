import { useState, useEffect } from "react";
import { uploadPhoto, createVideo, BASE_URL } from "../api";

export default function PhotoAndVideoScreen({ sessionId }) {
  const [photo, setPhoto]       = useState(null);
  const [preview, setPreview]   = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState(null);
  const [dragActive, setDragActive] = useState(false);

  function handlePhotoChange(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (!file) return;
    if (file.type.startsWith("image/")) {
      setPhoto(file);
      setPreview(URL.createObjectURL(file));
    }
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }

  function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }

  async function handleGenerateVideo() {
    if (!photo) return;
    setLoading(true);
    setError(null);
    try {
      await uploadPhoto(sessionId, photo);
      const { video_url } = await createVideo(sessionId);
      setVideoUrl(`${BASE_URL}${video_url}`);
    } catch (err) {
      setError(err.message || "Video generation failed - talking-photo renders can take a minute.");
    } finally {
      setLoading(false);
    }
  }

  const [blobUrl, setBlobUrl] = useState(null);

  useEffect(() => {
    if (videoUrl) {
      let isMounted = true;
      fetch(videoUrl)
        .then((res) => res.blob())
        .then((blob) => {
          if (isMounted) {
            setBlobUrl(URL.createObjectURL(blob));
          }
        })
        .catch((err) => console.error("Error fetching video blob:", err));
      return () => {
        isMounted = false;
      };
    }
  }, [videoUrl]);

  return (
    <div>
      <div className="glass-card" style={{ padding: "32px" }}>
        
        {/* Header */}
        <div style={{ marginBottom: "24px" }}>
          <h2 className="screen-title">Final Assembly</h2>
          <p className="screen-subtitle">
            Upload a clear photo of your face, and our AI will animate it to match the voice recording.
          </p>
        </div>

        {!videoUrl ? (
          <>
            {/* Upload Zone */}
            <div style={{ marginBottom: "24px" }}>
              <label className="field-label">Photo Upload</label>
              <div 
                className={`upload-zone ${dragActive ? 'dragging' : ''}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                {preview ? (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
                    <img src={preview} alt="Upload preview" className="photo-preview" />
                    <label style={{ cursor: "pointer", color: "var(--color-primary)", fontSize: "0.85rem", fontWeight: "600" }}>
                      Change photo
                      <input type="file" accept="image/*" onChange={handlePhotoChange} />
                    </label>
                  </div>
                ) : (
                  <>
                    <span className="upload-icon">add_photo_alternate</span>
                    <span className="upload-text">
                      Drag & drop your photo or <strong>browse</strong>
                    </span>
                    <span style={{ fontSize: "0.75rem", color: "var(--color-on-surface-variant)", opacity: 0.6 }}>
                      JPG, PNG, WebP up to 10MB
                    </span>
                    <input type="file" accept="image/*" onChange={handlePhotoChange} />
                  </>
                )}
              </div>
            </div>

            <hr className="divider" />

            {/* Error & CTA */}
            {error && (
              <div style={{ marginBottom: "16px" }}>
                <span className="status-pill error">
                  <span style={{ fontFamily: "Material Symbols Outlined", fontSize: "16px" }}>error</span>
                  {error}
                </span>
              </div>
            )}

            <button
              id="create-video-btn"
              onClick={handleGenerateVideo}
              disabled={!photo || loading}
              className="btn-primary"
              style={{ width: "100%" }}
            >
              {loading ? (
                <>
                  <span className="spinner" />
                  Bringing your photo to life... (this can take a minute)
                </>
              ) : (
                <>
                  Create my video
                  <span className="btn-icon btn-icon-arrow">arrow_forward</span>
                </>
              )}
            </button>
          </>
        ) : (
          <>
            {/* Result */}
            <div style={{ marginBottom: "24px" }}>
              <label className="field-label">Your Video is Ready</label>
              {blobUrl ? (
                <video controls src={blobUrl} />
              ) : (
                <div style={{ padding: "40px", textAlign: "center", color: "var(--color-primary)" }}>
                  <span className="spinner" style={{ marginBottom: "16px" }} />
                  <div>Loading video player...</div>
                </div>
              )}
            </div>

            <hr className="divider" />

            <a
              href={videoUrl}
              download="final_video.mp4"
              className="download-link"
            >
              <span className="btn-icon" style={{ fontVariationSettings: "'FILL' 1" }}>download</span>
              Download video
            </a>
          </>
        )}
      </div>

      {!videoUrl && (
        <p style={{
          marginTop: "14px",
          fontSize: "0.8rem",
          color: "var(--color-on-surface-variant)",
          textAlign: "center",
          opacity: 0.7,
        }}>
          ✦ For best results, use a photo with a clear view of your face looking forward.
        </p>
      )}
    </div>
  );
}
