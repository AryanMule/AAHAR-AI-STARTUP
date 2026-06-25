import { getSeverityWeight } from "../authLogic.js";
import "./ProfileModal.css";

const DIET_OPTIONS_MODAL = [
  { id: "vegetarian", label: "Vegetarian", icon: "🥗" },
  { id: "vegan", label: "Vegan", icon: "🌱" },
  { id: "halal", label: "Halal", icon: "☪️" },
  { id: "kosher", label: "Kosher", icon: "✡️" },
  { id: "keto", label: "Keto", icon: "🥑" },
  { id: "paleo", label: "Paleo", icon: "🍖" },
  { id: "gluten_free", label: "Gluten Free", icon: "🚫🌾" },
  { id: "dairy_free", label: "Dairy Free", icon: "🚫🥛" },
  { id: "low_sodium", label: "Low Sodium", icon: "🧂" },
  { id: "low_sugar", label: "Low Sugar", icon: "🍬" },
];

const HEALTH_OPTIONS_MODAL = [
  { id: "celiac", label: "Celiac Disease", icon: "⚕️" },
  { id: "diabetes_t1", label: "Type 1 Diabetes", icon: "💉" },
  { id: "diabetes_t2", label: "Type 2 Diabetes", icon: "📊" },
  { id: "lactose_intolerant", label: "Lactose Intolerance", icon: "🥛❌" },
  { id: "ibs", label: "IBS / IBD", icon: "🏥" },
  { id: "hypertension", label: "Hypertension", icon: "❤️‍🩹" },
  { id: "high_cholesterol", label: "High Cholesterol", icon: "🫀" },
  { id: "gout", label: "Gout", icon: "🦴" },
  { id: "eosinophilic_esophagitis", label: "EoE", icon: "🔬" },
  { id: "histamine_intolerance", label: "Histamine Intolerance", icon: "🧬" },
];

export default function ProfileModal({
  user,
  profileDiet,
  setProfileDiet,
  profileMedical,
  setProfileMedical,
  profileEmergName,
  setProfileEmergName,
  profileEmergPhone,
  setProfileEmergPhone,
  saveProfileFromModal,
  setProfileOpen,
  clearScanHistoryUI,
  deleteAccount,
  openAnalysisReport,
}) {
  if (!user) return null;

  const initials = user.name
    ? user.name
        .trim()
        .split(/\s+/)
        .map((p) => p[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  const formatDate = (d) => {
    const date = new Date(d);
    return (
      date.toLocaleDateString() +
      " " +
      date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    );
  };

  return (
    <div className="profile-overlay visible" id="profile-modal">
      <div className="profile-modal">
        {/* ── Header ─────────────────────────────── */}
        <div className="profile-header">
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {/* Avatar circle */}
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                background: "linear-gradient(135deg, #1b4332, #10b981)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 18,
                fontWeight: 800,
                color: "#ffffff",
                flexShrink: 0,
                boxShadow: "0 4px 14px rgba(16,185,129,0.3)",
              }}
            >
              {initials}
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#fff" }}>
                {user.name}&apos;s Health Profile
              </h2>
              <p className="profile-subtitle">
                Personalized allergen detection settings
              </p>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center" }}>
            <button
              type="button"
              className="profile-report-btn"
              onClick={openAnalysisReport}
              style={{
                background: "rgba(16,185,129,0.15)",
                border: "1px solid rgba(74,222,128,0.3)",
                borderRadius: 10,
                color: "#4ade80",
                fontSize: 12,
                fontWeight: 700,
                padding: "8px 14px",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
                transition: "all 0.2s",
                marginRight: 12
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(16,185,129,0.25)";
                e.currentTarget.style.transform = "translateY(-1px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(16,185,129,0.15)";
                e.currentTarget.style.transform = "translateY(0)";
              }}
            >
              📊 View Report
            </button>
            <button
              type="button"
              className="profile-close-btn"
              onClick={() => setProfileOpen(false)}
            >
              ✕
            </button>
          </div>
        </div>

        {/* ── Body ───────────────────────────────── */}
        <div className="profile-body">

          {/* Allergen Profile */}
          <div className="profile-section">
            <h3>⚠️ Allergen Profile</h3>
            <p className="section-desc">
              Configured allergens with severity weights used for risk scoring
            </p>
            <div id="profile-allergies-list">
              {(user.allergies || []).length > 0 ? (
                (user.allergies || []).map((a, i) => (
                  <div className="profile-allergy-row" key={i}>
                    <span className="profile-allergy-name">{a.allergen}</span>
                    <span
                      className={
                        "profile-severity-badge sev-" +
                        (a.severity || "medium").toLowerCase()
                      }
                    >
                      {a.severity} · {a.weight || getSeverityWeight(a.severity)}x
                    </span>
                  </div>
                ))
              ) : (
                <p className="empty-history">
                  No allergens configured yet. Complete onboarding to set them up.
                </p>
              )}
            </div>
          </div>

          {/* Sensitivity */}
          <div className="profile-section">
            <h3>🎛️ Sensitivity Settings</h3>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <div
                style={{
                  background: "rgba(16,185,129,0.1)",
                  border: "1px solid rgba(74,222,128,0.25)",
                  borderRadius: 10,
                  padding: "8px 16px",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#4ade80",
                }}
              >
                Level: {(user.sensitivityLevel || "moderate").toUpperCase()}
              </div>
              <div
                style={{
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 10,
                  padding: "8px 16px",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.7)",
                }}
              >
                {user.alertPreference === "soft_suggestion"
                  ? "💡 Soft Suggestion Mode"
                  : "🚨 Strict Warning Mode"}
              </div>
            </div>
          </div>

          {/* Diet Preferences */}
          <div className="profile-section">
            <h3>🥗 Diet Preferences</h3>
            <p className="section-desc">
              Select all diets that apply to your lifestyle
            </p>
            <div className="chip-grid">
              {DIET_OPTIONS_MODAL.map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  className={"chip" + (profileDiet.has(opt.id) ? " active" : "")}
                  onClick={() =>
                    setProfileDiet((prev) => {
                      const n = new Set(prev);
                      if (n.has(opt.id)) n.delete(opt.id);
                      else n.add(opt.id);
                      return n;
                    })
                  }
                >
                  <span className="chip-icon">{opt.icon}</span>
                  {opt.label}
                  <span className="chip-check">✓</span>
                </button>
              ))}
            </div>
          </div>

          {/* Medical Conditions */}
          <div className="profile-section">
            <h3>🏥 Medical Conditions</h3>
            <p className="section-desc">
              Flag any diagnosed conditions relevant to your food safety
            </p>
            <div className="chip-grid">
              {HEALTH_OPTIONS_MODAL.map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  className={
                    "chip" + (profileMedical.has(opt.id) ? " active" : "")
                  }
                  onClick={() =>
                    setProfileMedical((prev) => {
                      const n = new Set(prev);
                      if (n.has(opt.id)) n.delete(opt.id);
                      else n.add(opt.id);
                      return n;
                    })
                  }
                >
                  <span className="chip-icon">{opt.icon}</span>
                  {opt.label}
                  <span className="chip-check">✓</span>
                </button>
              ))}
            </div>
          </div>

          {/* Emergency Contact */}
          <div className="profile-section">
            <h3>🆘 Emergency Contact</h3>
            <p className="section-desc">
              Contact notified in case of a severe allergic reaction alert
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <input
                type="text"
                className="profile-text-input"
                placeholder="Contact name"
                value={profileEmergName}
                onChange={(e) => setProfileEmergName(e.target.value)}
                style={{ flex: 1, minWidth: 150 }}
              />
              <input
                type="text"
                className="profile-text-input"
                placeholder="Phone number"
                value={profileEmergPhone}
                onChange={(e) => setProfileEmergPhone(e.target.value)}
                style={{ flex: 1, minWidth: 150 }}
              />
            </div>
          </div>

          {/* Scan History */}
          <div className="profile-section">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>📜 Scan History
                <span style={{
                  marginLeft: 8,
                  fontSize: 12,
                  fontWeight: 600,
                  background: "rgba(74,222,128,0.12)",
                  color: "#4ade80",
                  padding: "3px 10px",
                  borderRadius: 20,
                  border: "1px solid rgba(74,222,128,0.2)",
                }}>
                  {(user.scanHistory || []).length} scans
                </span>
              </h3>
              {(user.scanHistory || []).length > 0 && (
                <button
                  type="button"
                  onClick={openAnalysisReport}
                  className="profile-section-report-btn"
                  style={{
                    background: "linear-gradient(135deg, #10b981, #059669)",
                    border: "none",
                    borderRadius: 8,
                    color: "#ffffff",
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "6px 12px",
                    cursor: "pointer",
                    boxShadow: "0 2px 8px rgba(16,185,129,0.2)",
                    transition: "all 0.2s"
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-1px)";
                    e.currentTarget.style.filter = "brightness(1.1)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.filter = "none";
                  }}
                >
                  📊 Generate Analysis Report
                </button>
              )}
            </div>
            <p className="section-desc">Recent ingredient analysis results</p>
            <div id="scan-history-list">
              {(user.scanHistory || []).length === 0 ? (
                <p className="empty-history">No scans recorded yet.</p>
              ) : (
                (user.scanHistory || []).slice(0, 20).map((h) => {
                  const riskPct = h.overallRisk
                    ? ` · ${(h.overallRisk * 100).toFixed(0)}% risk`
                    : "";
                  const badgeClass =
                    h.decision === "UNSAFE"
                      ? "unsafe"
                      : h.decision === "CAUTION"
                      ? "caution"
                      : "safe";
                  return (
                    <div className="history-entry" key={h.id}>
                      <div className="history-info">
                        <div className="history-date">
                          {formatDate(h.date)}{riskPct}
                        </div>
                        <div className="history-product">
                          {(h.productSummary || h.ingredients || "").substring(0, 80)}
                        </div>
                      </div>
                      <span className={`history-badge ${badgeClass}`}>
                        {h.decision || "SAFE"}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
            {(user.scanHistory || []).length > 0 && (
              <button
                type="button"
                className="clear-history-btn"
                onClick={clearScanHistoryUI}
              >
                🗑️ Clear Scan History
              </button>
            )}
          </div>

          {/* Danger Zone */}
          <div className="profile-section danger-zone">
            <h3>🚨 Danger Zone</h3>
            <p className="section-desc">
              Permanently removes your account and all associated data from this device.
            </p>
            <button
              type="button"
              className="delete-account-btn"
              onClick={() => {
                if (confirm("Are you sure? This will permanently delete your account and all your data.")) {
                  deleteAccount();
                  window.location.reload();
                }
              }}
            >
              Delete My Account
            </button>
          </div>
        </div>

        {/* ── Footer ─────────────────────────────── */}
        <div className="profile-footer">
          <button
            type="button"
            className="profile-save-btn"
            onClick={saveProfileFromModal}
          >
            💾 Save Changes
          </button>
          <button
            type="button"
            className="profile-cancel-btn"
            onClick={() => setProfileOpen(false)}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
