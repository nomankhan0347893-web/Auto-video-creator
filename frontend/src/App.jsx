import { useState } from "react";
import TopicScreen from "./components/TopicScreen";
import ScriptScreen from "./components/ScriptScreen";
import VoiceScreen from "./components/VoiceScreen";
import PhotoAndVideoScreen from "./components/PhotoAndVideoScreen";

const STEPS = [
  { id: "topic",  icon: "subject",           name: "Topic",  desc: "Define the subject" },
  { id: "script", icon: "description",       name: "Script", desc: "AI generation" },
  { id: "voice",  icon: "record_voice_over", name: "Voice",  desc: "Synthesize audio" },
  { id: "video",  icon: "movie",             name: "Video",  desc: "Final assembly" },
];

export default function App() {
  const [step, setStep]           = useState("topic");
  const [sessionId, setSessionId] = useState(null);
  const [script, setScript]       = useState("");

  const goTo = (nextStep) => setStep(nextStep);

  const currentIndex = STEPS.findIndex((s) => s.id === step);

  return (
    <>
      {/* ── Animated background orbs ── */}
      <div className="bg-orbs" aria-hidden="true">
        <div className="bg-orb bg-orb-1" />
        <div className="bg-orb bg-orb-2" />
      </div>

      {/* ── Top App Bar ── */}
      <header className="top-bar">
        <div className="top-bar-logo">
          <span className="top-bar-icon">movie_edit</span>
          <span className="top-bar-title">Auto Video Creator</span>
        </div>
        <span className="top-bar-badge">Phase 3 Project</span>
      </header>

      {/* ── Desktop Sidebar ── */}
      <aside className="sidebar" aria-label="Workflow steps">
        <p className="sidebar-label">Workflow</p>
        <div className="sidebar-steps">
          {STEPS.map((s, i) => {
            const isDone   = i < currentIndex;
            const isActive = s.id === step;
            return (
              <div
                key={s.id}
                className={`sidebar-step${isActive ? " active" : ""}${isDone ? " done" : ""}`}
              >
                <div className="sidebar-step-dot">
                  <span className="sidebar-step-icon">{s.icon}</span>
                </div>
                <div>
                  <div className="sidebar-step-name">{s.name}</div>
                  <div className="sidebar-step-desc">{s.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* ── Main Layout ── */}
      <div className="main-layout">
        <main className="content-area">
          <div className="content-inner fade-up" key={step}>

            {/* Mobile step chips */}
            <div className="step-chip-row" role="tablist" aria-label="Progress steps">
              {STEPS.map((s, i) => {
                const isDone   = i < currentIndex;
                const isActive = s.id === step;
                return (
                  <span
                    key={s.id}
                    role="tab"
                    aria-selected={isActive}
                    className={`step-chip${isActive ? " active" : ""}${isDone ? " done" : ""}`}
                  >
                    {i + 1}. {s.name}
                  </span>
                );
              })}
            </div>

            {/* ── Screens ── */}
            {step === "topic" && (
              <TopicScreen
                onScriptCreated={(id, generatedScript) => {
                  setSessionId(id);
                  setScript(generatedScript);
                  goTo("script");
                }}
              />
            )}

            {step === "script" && (
              <ScriptScreen
                sessionId={sessionId}
                script={script}
                onScriptChanged={setScript}
                onApproved={() => goTo("voice")}
              />
            )}

            {step === "voice" && (
              <VoiceScreen
                sessionId={sessionId}
                onApproved={() => goTo("video")}
              />
            )}

            {step === "video" && (
              <PhotoAndVideoScreen sessionId={sessionId} />
            )}
          </div>
        </main>
      </div>

      {/* ── Mobile Bottom Nav ── */}
      <nav className="bottom-nav" aria-label="Step navigation">
        {STEPS.map((s, i) => {
          const isDone   = i < currentIndex;
          const isActive = s.id === step;
          return (
            <button
              key={s.id}
              className={`bottom-nav-item${isActive ? " active" : ""}${isDone ? " done" : ""}`}
              aria-label={s.name}
              tabIndex={0}
              disabled
            >
              <span className="bottom-nav-item-icon">{s.icon}</span>
              <span className="bottom-nav-item-label">{s.name}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}