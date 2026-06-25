import React, { useEffect, useRef, useState } from "react";
import "./HeroSection.css";

const HeroSection = () => {
  const sectionRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const [scanLine, setScanLine] = useState(0);

  // Intersection Observer for entrance animations
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold: 0.1 }
    );
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  // Scanning line animation on phone
  useEffect(() => {
    const interval = setInterval(() => {
      setScanLine((prev) => (prev >= 100 ? 0 : prev + 0.8));
    }, 16);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      className={`scanner-section ${isVisible ? "hero-visible" : ""}`}
      ref={sectionRef}
      id="hero"
    >
      {/* Ambient background blobs */}
      <div className="ambient-blob blob-1" />
      <div className="ambient-blob blob-2" />
      <div className="ambient-blob blob-3" />

      {/* Floating particles */}
      <div className="hero-bg-particles">
        {[...Array(18)].map((_, i) => (
          <div
            key={i}
            className="particle"
            style={{
              left: `${(i * 37 + 11) % 100}%`,
              top: `${(i * 53 + 7) % 100}%`,
              animationDelay: `${(i * 0.4) % 6}s`,
              animationDuration: `${4 + (i % 4)}s`,
              width: `${2 + (i % 3)}px`,
              height: `${2 + (i % 3)}px`,
            }}
          />
        ))}
      </div>

      {/* ─── LEFT CONTAINER ─── */}
      <div className="left_container hero-left-anim">
        {/* Floating decorative rings */}
        <div className="float-ring ring-1" />
        <div className="float-ring ring-2" />
        <div className="float-ring ring-3" />

        {/* Floating metric badge — top left */}
        <div className="floating-badge badge-top-left">
          <span className="badge-icon">🛡️</span>
          <div>
            <div className="badge-val">AI Protected</div>
            <div className="badge-sub">Real-time scan</div>
          </div>
        </div>

        {/* Floating metric badge — bottom right */}
        <div className="floating-badge badge-bottom-right">
          <span className="badge-icon">⚡</span>
          <div>
            <div className="badge-val">0.3s</div>
            <div className="badge-sub">Detection</div>
          </div>
        </div>

        {/* CSS-built phone mockup — no image dependency */}
        <div className="phone-widget-container">
          {/* Soft glow behind phone */}
          <div className="phone-glow" />

          <div className="css-phone-shell">
            {/* Dynamic Island */}
            <div className="css-dynamic-island">
              <div className="css-di-cam" />
              <div className="css-di-dot" />
            </div>

            {/* Screen */}
            <div className="css-phone-screen">

              {/* Top status bar */}
              <div className="css-status-bar">
                <span className="css-app-name">AAHAR AI</span>
                <div className="css-status-icons">
                  <div className="css-wifi" />
                  <div className="css-battery" />
                </div>
              </div>

              {/* Scan viewport */}
              <div className="css-scan-viewport">
                <div className="css-scan-label">📷 Scanning label…</div>

                {/* Scan frame corners */}
                <div className="css-scan-frame">
                  <div className="css-corner css-tl" />
                  <div className="css-corner css-tr" />
                  <div className="css-corner css-bl" />
                  <div className="css-corner css-br" />

                  {/* Moving scan beam */}
                  <div className="css-scan-beam" style={{ top: `${scanLine}%` }} />

                  {/* Mock food label card */}
                  <div className="css-food-label">
                    <img src="/assets/icons/product.png" alt="" className="product-cookie"/>
                    {/* <div className="css-fl-brand">OREO</div>
                    <div className="css-fl-sub">Chocolate Sandwich Cookies</div>
                    <div className="css-fl-divider" />
                    <div className="css-fl-row"><span>Calories</span><span>160</span></div>
                    <div className="css-fl-row"><span>Sugar</span><span>14g</span></div>
                    <div className="css-fl-row"><span>Wheat Flour</span><span>✓</span></div> */}
                  </div>
                </div>
              </div>

              {/* Results sheet */}
              <div className="css-results-sheet">
                <div className="css-rs-header">
                  <span className="css-rs-title">Allergen Report</span>
                  <span className="css-rs-live">● LIVE</span>
                </div>

                <div className="css-rs-list">
                  {[
                    { name: "Gluten",  level: "high",   pct: 87 },
                    { name: "Soy",     level: "medium", pct: 52 },
                    { name: "Lactose", level: "low",    pct: 14 },
                    { name: "Egg",     level: "medium", pct: 38 },
                  ].map((a) => (
                    <div key={a.name} className="css-rs-row">
                      <div className={`css-rs-dot dot-${a.level}`} />
                      <span className="css-rs-name">{a.name}</span>
                      <div className="css-rs-bar-bg">
                        <div
                          className={`css-rs-bar bar-${a.level}`}
                          style={{ width: `${a.pct}%` }}
                        />
                      </div>
                      <span className={`css-rs-pct pct-${a.level}`}>{a.pct}%</span>
                    </div>
                  ))}
                </div>

                {/* Risk score pill */}
                <div className="css-risk-score">
                  <span className="css-risk-label">Risk Score</span>
                  <span className="css-risk-val high-risk">HIGH</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── RIGHT CONTAINER ─── */}
      <div className="right_container">
        {/* Header Text Elements */}
        <div className="text-header-block hero-right-item delay-0">
          <h1 className="main-hero-title">
            Know what's in <br />
            your food,{" "}
            <span className="elegant-gradient-badge">elegantly.</span>
          </h1>
          
        </div>

        {/* Content Paragraph Description */}
        <p className="hero-editorial-description hero-right-item delay-1">
          Discover the new AAHAR-AI. An expansive, sophisticated digital
          experience. Experience custom controls, ultra refined typography, and
          seamless math-based risk scores, designed with a pure holistic focus.
        </p>

        {/* Primary Action Buttons group */}
        <div className="hero-action-buttons hero-right-item delay-2">
          <button
            onClick={() => {
              document.querySelector("#scanner")?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            }}
            className="btn-primary-explore"
          >
            Start Scanning →
          </button>
          <button className="btn-secondary-story">Read design story</button>
        </div>

        {/* Math Calculation Card Dashboard Panel */}
        <div className="precision-scoring-card hero-right-item delay-3">
          <h3 className="card-heading-title">Precision Risk Scoring</h3>
          <p className="card-supporting-text">
            Risk scoring calculated via user dynamic dashboard
          </p>

          {/* Exact Math Fraction Box Layout Rendering */}
          <div className="math-formula-box">
            <div className="math-formula-flex">
              <span className="formula-prefix">Formula =</span>
              <div className="math-fraction-block">
                <span className="fraction-numerator">SDE</span>
                <span className="fraction-denominator">Gen risks</span>
              </div>
              <span className="formula-suffix">× (10% + α)</span>
            </div>
          </div>
          <div className="severity-badge-grid">
            <div className="severity-pill status-high">
              <span className="status-title">High</span>
              <span className="status-body">Critical risk allergens</span>
            </div>
            <div className="severity-pill status-medium">
              <span className="status-title">Medium</span>
              <span className="status-body">Trace elements</span>
            </div>
            <div className="severity-pill status-low">
              <span className="status-title">Low</span>
              <span className="status-body">Safe alternatives</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HeroSection;
