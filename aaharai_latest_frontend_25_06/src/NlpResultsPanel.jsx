import { useEffect, useState } from "react";
import { getProfile, getCurrentSession, getAuthHeaders } from "./authLogic.js";
import "./NlpResultsPanel.css";

function getAllergenEmoji(name = "") {
  const n = name.toLowerCase();
  if (n.includes("dairy") || n.includes("milk") || n.includes("lactose")) return "🥛";
  if (n.includes("soy") || n.includes("soya") || n.includes("lecithin")) return "🌱";
  if (n.includes("egg")) return "🥚";
  if (n.includes("wheat") || n.includes("gluten") || n.includes("flour")) return "🌾";
  if (n.includes("nut") || n.includes("peanut") || n.includes("almond") || n.includes("cashew")) return "🥜";
  if (n.includes("fish") || n.includes("seafood") || n.includes("shrimp") || n.includes("prawn")) return "🐟";
  return "⚠️";
}

function getRiskLevel(risk = "") {
  const r = (risk || "").toLowerCase();
  if (r === "high") return "high";
  if (r === "low") return "low";
  return "mod";
}

async function submitAdaptiveFeedback(feedbackType, analysis, setFeedbackUi) {
  if (!analysis) return;
  const profile = getProfile();
  const userId = getCurrentSession() || profile.name || "anonymous";
  const sourceArray = analysis.allDetectedAllergens || analysis.allergens || [];
  let allergensPresent = sourceArray.map((a) => a.name || a.allergen || "");
  if (analysis.general_warning_allergens) {
    allergensPresent = [...allergensPresent, ...analysis.general_warning_allergens];
  }
  try {
    const response = await fetch("/api/feedback", {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({
        userId,
        feedbackType,
        allergensPresent: [...new Set(allergensPresent)],
        productName: analysis.productName || analysis.productSummary || "",
        ingredientText: analysis.ingredientText || "",
        scanId: analysis.scanId || null,
      }),
    });
    const data = await response.json();
    if (data.success) {
      setFeedbackUi({ sent: true, message: data.message, insights: data.adaptive_insights || [] });
    }
  } catch (err) {
    setFeedbackUi({ sent: true, error: true, message: "Could not send feedback. Please try again." });
  }
}

export default function NlpResultsPanel({ analysis, rawText, mode, onClear }) {
  const [feedbackUi, setFeedbackUi] = useState(null);
  const [saveStatus, setSaveStatus] = useState(null);
  const [customName, setCustomName] = useState("");
  const [customBrand, setCustomBrand] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    setFeedbackUi(null);
    setSaveStatus(null);
    setCustomName("");
    setCustomBrand("");
  }, [analysis]);

  function buildSpeechText(analysis) {
    let text = (analysis.personalizedSummary || analysis.summary || "") + ". ";
    if (analysis.allergens?.length) {
      text += "Allergens detected: " + analysis.allergens.map((a) => `${a.name}, risk level ${a.risk}`).join(". ") + ". ";
    }
    if (analysis.health_score) {
      text += `Health score: ${analysis.health_score} out of 100. Status: ${analysis.health_status || "Unknown"}. `;
    }
    if (analysis.consumption_recommendation) {
      text += `Consumption level: ${analysis.consumption_recommendation.level}. Frequency: ${analysis.consumption_recommendation.frequency}. `;
    }
    if (analysis.healthWarnings?.length) text += "Health warnings: " + analysis.healthWarnings.join(". ") + ". ";
    if (analysis.suggestions?.length) text += "Suggestions: " + analysis.suggestions.join(". ") + ". ";
    return text;
  }

  const handleReadAloud = () => {
    if (!analysis) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(buildSpeechText(analysis));
    utterance.rate = 0.85;
    utterance.pitch = 1;
    utterance.onend = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  if (mode === "loading") {
    return (
      <div id="nlp-results" style={{ display: "block" }}>
        <div className="dp-loading">
          <div className="dp-spinner" />
          <p className="dp-loading-text">{analysis?.message || "Analyzing ingredients..."}</p>
          {typeof analysis?.progress === "number" && (
            <div className="dp-loading-bar-wrap">
              <div className="dp-loading-bar" style={{ width: `${analysis.progress}%` }} />
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!analysis) return <div id="nlp-results" style={{ display: "none" }} />;

  const saveScannedProductDetails = async () => {
    if (!analysis.scanId) { setSaveStatus({ error: true, message: "Please log in to save product details." }); return; }
    if (!customName.trim()) { setSaveStatus({ error: true, message: "Product name is required." }); return; }
    try {
      setSaveStatus({ message: "Saving…" });
      const response = await fetch("/api/scan/save-product", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ scanId: analysis.scanId, name: customName.trim(), brand: customBrand.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to save");
      setSaveStatus({ success: true, message: "Saved!", product: result });
      analysis.productName = result.productName;
      analysis.brand = result.brand;
    } catch (err) {
      setSaveStatus({ error: true, message: err.message });
    }
  };

  const allergens = analysis.allergens || [];
  const riskPct = Math.round((analysis.riskScore || analysis.overallRiskScore || 0) * 100);
  const classification = (analysis.classification || "safe").toLowerCase();

  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (riskPct / 100) * circumference;
  const gaugeColor = classification === "safe" ? "var(--dp-green)" : classification === "warning" ? "var(--dp-amber)" : "var(--dp-red)";

  const detectedProfileMatchIngredients =
    analysis.allDetectedAllergens?.length > 0
      ? analysis.allDetectedAllergens.filter((item) =>
          allergens.some((ua) => ua.name.toLowerCase() === item.allergen.toLowerCase())
        )
      : [];

  return (
    <div className="dp-panel">

      {/* ── HERO ─────────────────────────────────────────────── */}
      <div className="dp-hero">
        <div className="dp-hero-badge">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 11 2 2 4-4"/></svg>
          AI Analysis Report
        </div>
        <div className="dp-hero-row">
          <div className="dp-hero-left">
            <h1 className="dp-hero-title">{analysis.productName || "Scanned Product"}</h1>
            <p className="dp-hero-sub">{analysis.personalizedSummary || analysis.summary}</p>
            <span className={`dp-status-pill ${classification}`}>
              {classification === "safe"
                ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 11 2 2 4-4"/></svg>
                : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              }
              {classification === "safe" ? "Safe" : classification === "warning" ? "Moderate Risk" : "High Risk"} · {riskPct}%
            </span>
          </div>
          <div className="dp-gauge-wrap">
            <div className="dp-gauge-rel">
              <svg width="88" height="88" viewBox="0 0 88 88">
                <circle cx="44" cy="44" r={radius} stroke="rgba(255,255,255,0.07)" strokeWidth="6" fill="none" />
                <circle cx="44" cy="44" r={radius}
                  stroke={gaugeColor}
                  strokeWidth="6"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  transform="rotate(-90 44 44)"
                />
              </svg>
              <div className="dp-gauge-val">{riskPct}%</div>
            </div>
            <span className="dp-gauge-label">Risk Score</span>
          </div>
        </div>
      </div>

      {/* ── METRIC CARDS ─────────────────────────────────────── */}
      <div className="dp-metrics">
        <div className="dp-metric">
          <div className="dp-metric-icon purple">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <div className="dp-metric-val">{riskPct}%</div>
          <div className="dp-metric-lbl">Risk Score</div>
        </div>
        <div className="dp-metric">
          <div className="dp-metric-icon green">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </div>
          <div className="dp-metric-val">{allergens.length}</div>
          <div className="dp-metric-lbl">Profile Allergens</div>
        </div>
        <div className="dp-metric">
          <div className="dp-metric-icon amber">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
          </div>
          <div className="dp-metric-val">{analysis.totalDetected || allergens.length}</div>
          <div className="dp-metric-lbl">Detected</div>
        </div>
        <div className="dp-metric">
          <div className="dp-metric-icon red">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </div>
          <div className={`dp-metric-val dp-class-val ${classification}`}>{analysis.classification || "Safe"}</div>
          <div className="dp-metric-lbl">Classification</div>
        </div>
      </div>

      {/* ── PRODUCT DETAILS ──────────────────────────────────── */}
      <div className="dp-section">
        <div className="dp-section-hd">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
          Product details (optional)
        </div>
        {analysis.productName ? (
          <div className="dp-saved-product">
            <span className="dp-saved-brand">{analysis.brand || "Unknown Brand"}</span>
            <p className="dp-saved-name">🛒 {analysis.productName}</p>
          </div>
        ) : saveStatus?.success ? (
          <div className="dp-saved-product">
            <span className="dp-saved-brand">{saveStatus.product?.brand || "Unknown Brand"}</span>
            <p className="dp-saved-name">🛒 {saveStatus.product?.productName}</p>
            <span className="dp-saved-badge">✓ Saved to scan history</span>
          </div>
        ) : (
          <div className="dp-product-form">
            <div className="dp-form-group">
              <div className="dp-form-label">Product name</div>
              <input type="text" className="dp-input" placeholder="e.g. Oreo Cookies" value={customName} onChange={(e) => setCustomName(e.target.value)} />
            </div>
            <div className="dp-form-group">
              <div className="dp-form-label">Brand</div>
              <input type="text" className="dp-input" placeholder="e.g. Nabisco" value={customBrand} onChange={(e) => setCustomBrand(e.target.value)} />
            </div>
            <button className="dp-save-btn" onClick={saveScannedProductDetails}>Save</button>
          </div>
        )}
        {saveStatus?.message && !saveStatus.success && (
          <p className={`dp-form-status ${saveStatus.error ? "error" : ""}`}>{saveStatus.message}</p>
        )}
      </div>

      <div className="dp-divider" />

      {/* ── MATCHED ALLERGENS ────────────────────────────────── */}
      <div className="dp-section">
        <div className="dp-section-hd">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          Matched allergens ({allergens.length})
        </div>
        {allergens.length > 0 ? allergens.map((item, i) => {
          const level = getRiskLevel(item.risk);
          const barWidth = level === "high" ? "88%" : level === "low" ? "28%" : "60%";
          const barColor = level === "high" ? "linear-gradient(90deg,var(--dp-red),#f87171)" : level === "low" ? "linear-gradient(90deg,var(--dp-green),#6ee7b7)" : "linear-gradient(90deg,var(--dp-accent),var(--dp-accent2))";
          const labelColor = level === "high" ? "var(--dp-red)" : level === "low" ? "var(--dp-green)" : "var(--dp-amber)";
          const levelLabel = level === "high" ? "High" : level === "low" ? "Low" : "Moderate";
          return (
            <div key={i} className="dp-allergen-row">
              <div className="dp-allergen-icon">{getAllergenEmoji(item.name)}</div>
              <div style={{ flex: 1 }}>
                <div className="dp-allergen-name">{item.name}</div>
                {item.triggers?.length > 0 && (
                  <div className="dp-allergen-triggers">Triggered by: {item.triggers.join(", ")}</div>
                )}
                <div className="dp-risk-bar-wrap">
                  <div className="dp-risk-label-row">
                    <span>Sensitivity level</span>
                    <span style={{ color: labelColor }}>{levelLabel}</span>
                  </div>
                  <div className="dp-risk-bar">
                    <div className="dp-risk-fill" style={{ width: barWidth, background: barColor }} />
                  </div>
                </div>
              </div>
              <span className={`dp-allergen-tag ${level}`}>{levelLabel}</span>
            </div>
          );
        }) : <p className="dp-empty">No matched profile allergens found.</p>}
      </div>

      <div className="dp-divider" />

      {/* ── DETECTED INGREDIENTS ─────────────────────────────── */}
      <div className="dp-section">
        <div className="dp-section-hd">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
          Detected profile-match ingredients
        </div>
        {detectedProfileMatchIngredients.length > 0 ? detectedProfileMatchIngredients.map((item, i) => (
          <div key={i} className="dp-ingr-row" style={{ borderBottom: i === detectedProfileMatchIngredients.length - 1 ? "none" : undefined }}>
            <div className="dp-ingr-left">
              <div className="dp-ingr-dot" />
              <div>
                <div className="dp-ingr-name">{item.ingredient}</div>
                <div className="dp-ingr-match">Matches: {item.allergen}</div>
              </div>
            </div>
            <span className="dp-conf-badge">{Math.round((item.confidence || 0.8) * 100)}%</span>
          </div>
        )) : <p className="dp-empty">No profile-matching ingredients detected.</p>}
      </div>

      {/* ── SAFE FOR ─────────────────────────────────────────── */}
      {analysis.safeFor?.length > 0 && (
        <>
          <div className="dp-divider" />
          <div className="dp-section">
            <div className="dp-section-hd">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 11 2 2 4-4"/></svg>
              Safe for
            </div>
            <div className="dp-safe-tags">
              {analysis.safeFor.map((item, i) => (
                <span key={i} className="dp-safe-tag">✓ {item}</span>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ── HEALTH WARNINGS ──────────────────────────────────── */}
      {analysis.healthWarnings?.length > 0 && (
        <>
          <div className="dp-divider" />
          <div className="dp-section">
            <div className="dp-section-hd" style={{ color: "var(--dp-amber)" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--dp-amber)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              Health warnings
            </div>
            {analysis.healthWarnings.map((w, i) => (
              <div key={i} className="dp-warning-box">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--dp-amber)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 1 }}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                <div className="dp-warning-text">{w}</div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="dp-divider" />

      {/* ── FEEDBACK ─────────────────────────────────────────── */}
      <div className="dp-section">
        <div className="dp-feedback-card">
          <div className="dp-feedback-title">How did this product make you feel?</div>
          <div className="dp-feedback-sub">Your feedback helps AAHAR.AI learn your sensitivities over time</div>
          {feedbackUi?.sent ? (
            <div className={`dp-feedback-result ${feedbackUi.error ? "error" : "success"}`}>
              <p>{feedbackUi.message}</p>
              {feedbackUi.insights?.map((ins, i) => <p key={i} className="dp-insight">{ins}</p>)}
            </div>
          ) : (
            <div className="dp-feedback-btns">
              <button className="dp-fb-btn fine" onClick={() => submitAdaptiveFeedback("safe", analysis, setFeedbackUi)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
                I felt fine
              </button>
              <button className="dp-fb-btn disc" onClick={() => submitAdaptiveFeedback("discomfort", analysis, setFeedbackUi)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M16 16s-1.5-2-4-2-4 2-4 2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
                I felt discomfort
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="dp-divider" />

      {/* ── RAW INGREDIENTS ──────────────────────────────────── */}
      <div className="dp-section">
        <div className="dp-section-hd">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
          Ingredients text
        </div>
        <div className="dp-raw-box">{analysis.ingredientText || rawText}</div>
      </div>

      {/* ── FOOTER ───────────────────────────────────────────── */}
      <div className="dp-footer">
        <button className="dp-footer-btn" onClick={handleReadAloud}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
          {isSpeaking ? "Stop" : "Read aloud"}
        </button>
        <button className="dp-footer-btn clear" onClick={onClear}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          Clear
        </button>
      </div>

    </div>
  );
}