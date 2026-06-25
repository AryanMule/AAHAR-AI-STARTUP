import React, { useEffect, useState } from "react";
import "./LoadingScreen.css";

const LoadingScreen = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState("loading"); // "loading" | "done" | "exit"
  const [scanLine, setScanLine] = useState(0);
  const [statusText, setStatusText] = useState("Initializing AI Engine…");

  const steps = [
    { at: 15,  text: "Loading allergen database…" },
    { at: 35,  text: "Calibrating risk model…" },
    { at: 55,  text: "Connecting NLP analyzer…" },
    { at: 75,  text: "Verifying user profile…" },
    { at: 90,  text: "Almost ready…" },
    { at: 100, text: "Welcome to AAHAR AI 🌿" },
  ];

  // Progress bar drive
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        // Ease in slow → fast → slow
        const increment = prev < 40 ? 0.6 : prev < 80 ? 1.2 : 0.5;
        return Math.min(prev + increment, 100);
      });
    }, 24);
    return () => clearInterval(interval);
  }, []);

  // Status text synced to progress
  useEffect(() => {
    const match = [...steps].reverse().find((s) => progress >= s.at);
    if (match) setStatusText(match.text);
    if (progress >= 100) {
      setTimeout(() => setPhase("done"), 400);
      setTimeout(() => setPhase("exit"), 1000);
      setTimeout(() => onComplete?.(), 1600);
    }
  }, [progress]);

  // Scan beam sweep
  useEffect(() => {
    const interval = setInterval(() => {
      setScanLine((prev) => (prev >= 100 ? 0 : prev + 1.4));
    }, 16);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className={`ls-root ${phase === "exit" ? "ls-exit" : ""}`}>
      {/* Animated mesh background */}
      <div className="ls-mesh" />

      {/* Ambient blobs */}
      <div className="ls-blob ls-blob-1" />
      <div className="ls-blob ls-blob-2" />
      <div className="ls-blob ls-blob-3" />

      {/* Particles */}
      <div className="ls-particles">
        {[...Array(24)].map((_, i) => (
          <div
            key={i}
            className="ls-particle"
            style={{
              left: `${(i * 41 + 7) % 100}%`,
              top: `${(i * 57 + 13) % 100}%`,
              animationDelay: `${(i * 0.3) % 5}s`,
              animationDuration: `${3 + (i % 4)}s`,
              width: `${2 + (i % 3)}px`,
              height: `${2 + (i % 3)}px`,
              opacity: 0.3 + (i % 3) * 0.15,
            }}
          />
        ))}
      </div>

      {/* Center card */}
      <div className={`ls-card ${phase === "done" ? "ls-card-done" : ""}`}>

        {/* Scan beam across the whole card */}
        <div
          className="ls-card-scanbeam"
          style={{ top: `${scanLine}%` }}
        />

        {/* Logo ring */}
        <div className="ls-logo-ring">
          <div className="ls-ring ls-ring-outer" />
          <div className="ls-ring ls-ring-middle" />
          <div className="ls-ring ls-ring-inner" />

          {/* Logo */}
          <div className="ls-logo-center">
            <div className="ls-logo-icon">🌿</div>
            <div className="ls-logo-dot" />
          </div>
        </div>

        {/* Brand name */}
        <div className="ls-brand">
          <span className="ls-brand-main">AAHAR</span>
          <span className="ls-brand-sub"> AI</span>
        </div>
        <div className="ls-tagline">Intelligent Food Safety Platform</div>

        {/* Progress bar */}
        <div className="ls-progress-wrap">
          <div className="ls-progress-track">
            <div
              className="ls-progress-fill"
              style={{ width: `${progress}%` }}
            />
            <div
              className="ls-progress-glow"
              style={{ left: `${progress}%` }}
            />
          </div>
          <div className="ls-progress-pct">{Math.floor(progress)}%</div>
        </div>

        {/* Status text */}
        <div className="ls-status">{statusText}</div>

        {/* Loading dots */}
        <div className="ls-dots">
          <span className="ls-dot" style={{ animationDelay: "0s" }} />
          <span className="ls-dot" style={{ animationDelay: "0.18s" }} />
          <span className="ls-dot" style={{ animationDelay: "0.36s" }} />
        </div>
      </div>

      {/* Bottom watermark */}
      <div className="ls-watermark">Powered by AI · Built for safety</div>
    </div>
  );
};

export default LoadingScreen;
