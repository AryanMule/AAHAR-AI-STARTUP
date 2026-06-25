import React, { useState } from "react";
import {
  getCurrentUser,
  SEVERITY_WEIGHTS,
  updateCurrentUser,
} from "../authLogic";
import "./Onboarding.css";

const Onboarding = ({ setPhase }) => {
  const [obStep, setObStep] = useState(1);
  const [obAllergenSeverity, setObAllergenSeverity] = useState({});
  const [obCustomList, setObCustomList] = useState([]);
  const [obCustomInput, setObCustomInput] = useState("");
  const [obSensitivity, setObSensitivity] = useState("strict");
  const [obAlert, setObAlert] = useState("strict_warning");
  const [obDiet, setObDiet] = useState(() => new Set());
  const [obMedical, setObMedical] = useState(() => new Set());
  const [obEmergName, setObEmergName] = useState("");
  const [obEmergPhone, setObEmergPhone] = useState("");

  const OB_TOTAL_STEPS = 3;
  const obProgressPct = (obStep / OB_TOTAL_STEPS) * 100;

  const OB_ALLERGENS = [
    { id: "milk", label: "Milk / Dairy", icon: "🥛" },
    { id: "eggs", label: "Eggs", icon: "🥚" },
    { id: "peanuts", label: "Peanuts", icon: "🥜" },
    { id: "tree_nuts", label: "Tree Nuts", icon: "🌰" },
    { id: "wheat", label: "Wheat / Gluten", icon: "🌾" },
    { id: "soy", label: "Soy", icon: "🫘" },
    { id: "fish", label: "Fish", icon: "🐟" },
    { id: "shellfish", label: "Shellfish", icon: "🦐" },
    { id: "sesame", label: "Sesame", icon: "⚪" },
    { id: "mustard", label: "Mustard", icon: "🟡" },
    { id: "celery", label: "Celery", icon: "🥬" },
    { id: "sulfites", label: "Sulfites", icon: "🧪" },
  ];

  const OB_DIETS = [
    { id: "vegetarian", label: "🥗 Vegetarian" },
    { id: "vegan", label: "🌱 Vegan" },
    { id: "halal", label: "☪️ Halal" },
    { id: "kosher", label: "✡️ Kosher" },
    { id: "keto", label: "🥑 Keto" },
    { id: "paleo", label: "🍖 Paleo" },
    { id: "gluten_free", label: "🚫🌾 Gluten Free" },
    { id: "dairy_free", label: "🚫🥛 Dairy Free" },
    { id: "low_sodium", label: "🧂 Low Sodium" },
    { id: "low_sugar", label: "🍬 Low Sugar" },
  ];

  const OB_MEDICAL = [
    { id: "celiac", label: "⚕️ Celiac Disease" },
    { id: "diabetes_t1", label: "💉 Type 1 Diabetes" },
    { id: "diabetes_t2", label: "📊 Type 2 Diabetes" },
    { id: "lactose_intolerant", label: "🥛❌ Lactose Intolerance" },
    { id: "ibs", label: "🏥 IBS / IBD" },
    { id: "hypertension", label: "❤️‍🩹 Hypertension" },
    { id: "high_cholesterol", label: "🫀 High Cholesterol" },
    { id: "gout", label: "🦴 Gout" },
    { id: "eosinophilic_esophagitis", label: "🔬 EoE" },
    { id: "histamine_intolerance", label: "🧬 Histamine Intolerance" },
  ];

  const toggleObAllergen = (id) => {
    setObAllergenSeverity((prev) => {
      const next = { ...prev };
      if (next[id] !== undefined) delete next[id];
      else next[id] = "medium";
      return next;
    });
  };

  const setObSev = (id, sev) => {
    setObAllergenSeverity((prev) => ({ ...prev, [id]: sev }));
  };

  const addObCustom = () => {
    const val = obCustomInput.trim();
    if (!val) return;
    setObCustomList((l) => [...l, val]);
    setObCustomInput("");
  };

  const removeObCustom = (idx) => {
    setObCustomList((l) => l.filter((_, i) => i !== idx));
  };

  const onboardingNext = () => {
    if (obStep >= OB_TOTAL_STEPS) {
      finishOnboarding();
      return;
    }
    setObStep((s) => s + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onboardingPrev = () => {
    if (obStep > 1) {
      setObStep((s) => s - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const finishOnboarding = () => {
    const allergies = [];
    Object.entries(obAllergenSeverity).forEach(([id, severity]) => {
      const opt = OB_ALLERGENS.find((a) => a.id === id);
      allergies.push({
        allergen: opt ? opt.label : id,
        severity: severity.charAt(0).toUpperCase() + severity.slice(1),
        weight: SEVERITY_WEIGHTS[severity] || 0.6,
      });
    });

    updateCurrentUser({
      allergies,
      customAllergens: obCustomList,
      sensitivityLevel: obSensitivity,
      alertPreference: obAlert,
      dietPreferences: [...obDiet],
      medicalConditions: [...obMedical],
      emergencyContact: {
        name: obEmergName.trim(),
        phone: obEmergPhone.trim(),
        relation: "",
      },
    });
    setPhase("app");
  };

  return (
    <div className="ob-layout-wrapper">
      {/* Top Banner & Progress Tracker */}
      <header className="ob-navbar">
        <div className="ob-nav-container">
          <span className="ob-brand">AAHAR-AI</span>
          <div className="ob-progress-track">
            <div className="ob-progress-fill" style={{ width: `${obProgressPct}%` }} />
          </div>
          <div className="ob-step-counter">Step {obStep} of {OB_TOTAL_STEPS}</div>
        </div>
      </header>

      {/* Main Fluid Content Container */}
      <main className="ob-main-container">
        
        {/* Step 1: Allergies */}
        {obStep === 1 && (
          <section className="ob-view-panel">
            <div className="ob-panel-header">
              <h2>⚠️ Your Allergen Profile</h2>
              <p>Select your allergens and set their severity level to baseline your safety radar.</p>
            </div>

            <div className="ob-grid-selection">
              {OB_ALLERGENS.map((a) => {
                const selected = obAllergenSeverity[a.id] !== undefined;
                const sev = obAllergenSeverity[a.id] || "medium";
                return (
                  <div
                    key={a.id}
                    className={`ob-card-item ${selected ? "selected" : ""}`}
                    onClick={() => toggleObAllergen(a.id)}
                  >
                    <div className="ob-card-top">
                      <span className="ob-card-emoji">{a.icon}</span>
                      <span className="ob-card-title">{a.label}</span>
                      <div className="ob-custom-checkbox">
                        {selected && "✓"}
                      </div>
                    </div>
                    {selected && (
                      <div className="ob-nested-severity" onClick={(e) => e.stopPropagation()}>
                        {["low", "medium", "high"].map((level) => (
                          <button
                            key={level}
                            type="button"
                            className={`ob-sev-tab ${sev === level ? "active" : ""}`}
                            onClick={() => setObSev(a.id, level)}
                          >
                            {level.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="ob-block-section">
              <h3 className="ob-section-heading">➕ Add Custom Allergens</h3>
              <div className="ob-input-group">
                <input
                  type="text"
                  className="ob-text-field"
                  value={obCustomInput}
                  onChange={(e) => setObCustomInput(e.target.value)}
                  placeholder="e.g., Kiwi, Latex, Strawberries"
                />
                <button type="button" className="ob-action-btn-black" onClick={addObCustom}>
                  Add
                </button>
              </div>
              <div className="ob-tags-cloud">
                {obCustomList.map((c, i) => (
                  <span key={i} className="ob-tag" onClick={() => removeObCustom(i)}>
                    {c} <span className="ob-tag-remove">×</span>
                  </span>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Step 2: Sensitivity */}
        {obStep === 2 && (
          <section className="ob-view-panel">
            <div className="ob-panel-header">
              <h2>🎛️ Sensitivity Settings</h2>
              <p>Configure data matches and filter behaviors according to your comfort thresholds.</p>
            </div>

            <div className="ob-block-section">
              <h3 className="ob-section-heading">🔒 Sensitivity Level</h3>
              <div className="ob-vertical-stack">
                {["strict", "moderate", "mild"].map((v) => (
                  <div
                    key={v}
                    className={`ob-row-option ${obSensitivity === v ? "selected" : ""}`}
                    onClick={() => setObSensitivity(v)}
                  >
                    <span className="ob-row-icon">
                      {v === "strict" ? "🔴" : v === "moderate" ? "🟡" : "🟢"}
                    </span>
                    <div className="ob-row-details">
                      <strong>{v.charAt(0).toUpperCase() + v.slice(1)}</strong>
                      <p>
                        {v === "strict" && "Avoid even trace configurations. Maximum security."}
                        {v === "moderate" && "Standard matching framework. Flags clear threats."}
                        {v === "mild" && "Relaxed tracking parameters. Minimal warning overlays."}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="ob-block-section">
              <h3 className="ob-section-heading">🔔 Alert Style</h3>
              <div className="ob-split-tabs">
                <button
                  type="button"
                  className={`ob-split-tab ${obAlert === "strict_warning" ? "active" : ""}`}
                  onClick={() => setObAlert("strict_warning")}
                >
                  🚨 Strict Warning
                </button>
                <button
                  type="button"
                  className={`ob-split-tab ${obAlert === "soft_suggestion" ? "active" : ""}`}
                  onClick={() => setObAlert("soft_suggestion")}
                >
                  💡 Soft Suggestion
                </button>
              </div>
            </div>

            <div className="ob-block-section">
              <h3 className="ob-section-heading">🥗 Dietary Preferences</h3>
              <div className="ob-tags-cloud">
                {OB_DIETS.map((d) => {
                  const active = obDiet.has(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      className={`ob-choice-chip ${active ? "active" : ""}`}
                      onClick={() =>
                        setObDiet((prev) => {
                          const n = new Set(prev);
                          if (n.has(d.id)) n.delete(d.id); else n.add(d.id);
                          return n;
                        })
                      }
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Step 3: Medical Options */}
        {obStep === 3 && (
          <section className="ob-view-panel">
            <div className="ob-panel-header">
              <h2>🏥 Medical & Emergency Profile <span className="ob-subtitle-tag">Optional</span></h2>
              <p>Assists local matching layers for specific conditions. Data remains strictly private.</p>
            </div>

            <div className="ob-block-section">
              <h3 className="ob-section-heading">⚕️ Known Clinical Considerations</h3>
              <div className="ob-tags-cloud">
                {OB_MEDICAL.map((m) => {
                  const active = obMedical.has(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={`ob-choice-chip ${active ? "active" : ""}`}
                      onClick={() =>
                        setObMedical((prev) => {
                          const n = new Set(prev);
                          if (n.has(m.id)) n.delete(m.id); else n.add(m.id);
                          return n;
                        })
                      }
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="ob-block-section">
              <h3 className="ob-section-heading">🆘 Emergency Contact</h3>
              <div className="ob-form-row">
                <input
                  type="text"
                  className="ob-text-field"
                  value={obEmergName}
                  onChange={(e) => setObEmergName(e.target.value)}
                  placeholder="Contact Name"
                />
                <input
                  type="text"
                  className="ob-text-field"
                  value={obEmergPhone}
                  onChange={(e) => setObEmergPhone(e.target.value)}
                  placeholder="Primary Phone Value"
                />
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Persistent Bottom Controls Panel */}
      <footer className="ob-control-footer">
        <div className="ob-footer-container">
          <button
            type="button"
            className="ob-nav-btn ob-back-action"
            style={{ opacity: obStep > 1 ? 1 : 0, pointerEvents: obStep > 1 ? "auto" : "none" }}
            onClick={onboardingPrev}
          >
            ← Back
          </button>
          
          <div className="ob-action-cluster">
            <button type="button" className="ob-nav-btn ob-skip-action" onClick={finishOnboarding}>
              Skip Onboarding
            </button>
            <button type="button" className="ob-prime-btn" onClick={onboardingNext}>
              {obStep >= OB_TOTAL_STEPS ? "🚀 Launch AAHAR-AI" : "Continue →"}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Onboarding;