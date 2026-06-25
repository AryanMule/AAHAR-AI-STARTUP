import React, { useState, useEffect, useRef } from "react";
import "./AdminPanel.css";

export default function AdminPanel({
  adminUnlocked,
  adminPw,
  setAdminPw,
  adminPwError,
  tryAdminLogin,
  adminApiKey,
  setAdminApiKey,
  apiKeyVisible,
  setApiKeyVisible,
  adminNewPw,
  setAdminNewPw,
  saveAdminSettings,
  setAdminOpen,
  setAdminUnlocked,
}) {
  const [activeTab, setActiveTab] = useState("general");
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [retraining, setRetraining] = useState(false);
  const [consoleOutput, setConsoleOutput] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  
  const consoleEndRef = useRef(null);

  // Auto-scroll console to bottom when output changes
  useEffect(() => {
    if (consoleEndRef.current) {
      consoleEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [consoleOutput]);

  // Load stats when admin panel is unlocked
  useEffect(() => {
    if (adminUnlocked) {
      fetchStats();
    }
  }, [adminUnlocked]);

  // Parse statistics text returned from backend
  const parseStats = (text) => {
    if (!text) return null;
    const findNumber = (regex) => {
      const match = text.match(regex);
      return match ? parseInt(match[1], 10) : 0;
    };

    return {
      total: findNumber(/Total entries:\s+(\d+)/),
      verified: findNumber(/Verified \(ready\):\s+(\d+)/),
      rejected: findNumber(/Rejected \(bad data\):\s+(\d+)/),
      pending: findNumber(/Pending validation:\s+(\d+)/),
      used: findNumber(/Already used:\s+(\d+)/),
      newSamples: findNumber(/New for retraining:\s+(\d+)/),
      rawText: text
    };
  };

  const fetchStats = async () => {
    setLoadingStats(true);
    try {
      const response = await fetch("/api/admin/retrain-stats");
      const data = await response.json();
      if (data.success) {
        setStats(parseStats(data.statsText));
      } else {
        console.warn("Failed to retrieve stats:", data.error);
        setStatusMessage("⚠️ Failed to load retraining stats.");
      }
    } catch (err) {
      console.error("Error loading stats:", err);
      setStatusMessage("⚠️ Server connection error.");
    } finally {
      setLoadingStats(false);
    }
  };

  const handleRetrain = async () => {
    if (retraining) return;
    
    setRetraining(true);
    setConsoleOutput("Initializing retraining pipeline...\n");
    setStatusMessage("Retraining ML classifier...");
    
    try {
      setConsoleOutput((prev) => prev + "Connecting to Python worker...\n");
      const response = await fetch("/api/admin/retrain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminPassword: adminPw }),
      });
      
      const data = await response.json();
      if (data.success) {
        setConsoleOutput((prev) => prev + (data.output || "Success.\n"));
        setStatusMessage(
          data.retrained 
            ? "✅ Model retrained successfully!" 
            : "ℹ️ No new verified data available."
        );
        fetchStats(); // Refresh stats cards
      } else {
        setConsoleOutput(
          (prev) => 
            prev + 
            `\n❌ ERROR: ${data.error || "Retraining failed."}\n` +
            `Details: ${data.details || "Check server logs."}\n` +
            `Output:\n${data.stdout || ""}\n`
        );
        setStatusMessage("❌ Retraining failed. Check console.");
      }
    } catch (err) {
      console.error("Retraining trigger error:", err);
      setConsoleOutput((prev) => prev + `\n❌ SYSTEM ERROR: ${err.message}\n`);
      setStatusMessage("❌ Server connection lost.");
    } finally {
      setRetraining(false);
    }
  };

  return (
    <div className="admin-overlay" id="admin-panel-modal">
      <div className="admin-modal">
        {/* Header */}
        <div className="admin-header">
          <h2>🔐 Admin Workspace</h2>
          <p className="admin-subtitle">
            System configuration & core pipeline controls (authorized personnel only)
          </p>
          <button
            type="button"
            className="admin-close-btn"
            onClick={() => {
              setAdminOpen(false);
              setAdminUnlocked(false);
            }}
          >
            ✕
          </button>
        </div>

        {/* Tab Selection (Only shown when unlocked) */}
        {adminUnlocked && (
          <div className="admin-tabs">
            <button
              type="button"
              className={`admin-tab-btn ${activeTab === "general" ? "active" : ""}`}
              onClick={() => setActiveTab("general")}
            >
              🛠️ Configuration
            </button>
            <button
              type="button"
              className={`admin-tab-btn ${activeTab === "ml" ? "active" : ""}`}
              onClick={() => setActiveTab("ml")}
            >
              🧠 ML Pipeline
            </button>
          </div>
        )}

        {/* Body Content */}
        <div className="admin-body" id="admin-panel-body">
          {!adminUnlocked ? (
            /* Login Gate */
            <div className="admin-login-card" id="admin-login-section">
              <h3>🔑 Authenticate</h3>
              <p className="section-desc">
                Enter the admin password to unlock core system controls.
              </p>
              
              <div className="admin-input-group">
                <label>Admin Password</label>
                <input
                  type="password"
                  className="admin-text-input"
                  value={adminPw}
                  onChange={(e) => setAdminPw(e.target.value)}
                  placeholder="Enter administrator credential..."
                  onKeyDown={(e) => {
                    if (e.key === "Enter") tryAdminLogin();
                  }}
                  autoFocus
                />
                {adminPwError && (
                  <div className="admin-error-text">
                    ⚠️ {adminPwError}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="admin-primary-btn"
                onClick={tryAdminLogin}
                style={{ width: "100%" }}
              >
                Unlock Panel
              </button>
            </div>
          ) : (
            /* Unlocked Sections */
            <div>
              {activeTab === "general" ? (
                /* Tab 1: General configuration */
                <div id="admin-settings-section" className="slide-up-content">
                  {/* API Key */}
                  <div className="admin-input-group">
                    <label>🤖 Gemini AI Studio API Key</label>
                    <p className="section-desc" style={{ marginBottom: 12, fontSize: 13, color: "rgba(255,255,255,0.6)" }}>
                      This key is used system-wide for ingredient analyses and chatbot interactions.
                      Create one for free at{" "}
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: "#10b981", textDecoration: "underline" }}
                      >
                        Google AI Studio
                      </a>.
                    </p>
                    <div className="api-key-input-row">
                      <input
                        type={apiKeyVisible ? "text" : "password"}
                        className="admin-text-input"
                        placeholder="AI API credential..."
                        value={adminApiKey}
                        onChange={(e) => setAdminApiKey(e.target.value)}
                      />
                      <button
                        type="button"
                        className="api-key-toggle"
                        onClick={() => setApiKeyVisible((v) => !v)}
                        title="Show/hide key"
                      >
                        {apiKeyVisible ? "👁️" : "🙈"}
                      </button>
                    </div>
                    <div className="api-key-status">
                      {adminApiKey.trim().length > 10 ? (
                        <span>✅ Server is ready (API key configured)</span>
                      ) : (
                        <span style={{ color: "#facc15" }}>
                          ⚠️ No API key set. Users will fallback to regex parsing.
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Change password */}
                  <div className="admin-input-group" style={{ marginTop: 28 }}>
                    <label>🔒 Update Password</label>
                    <p className="section-desc" style={{ marginBottom: 12, fontSize: 13, color: "rgba(255,255,255,0.6)" }}>
                      Change the workspace password. (Minimum 6 characters).
                    </p>
                    <input
                      type="password"
                      className="admin-text-input"
                      value={adminNewPw}
                      onChange={(e) => setAdminNewPw(e.target.value)}
                      placeholder="Enter new admin password..."
                    />
                  </div>
                </div>
              ) : (
                /* Tab 2: Machine Learning pipeline */
                <div id="admin-ml-section" className="slide-up-content">
                  <div className="admin-input-group">
                    <label>📊 Retraining Learning Queue</label>
                    <p className="section-desc" style={{ marginBottom: 12, fontSize: 13, color: "rgba(255,255,255,0.6)" }}>
                      The learning queue collects user-validated allergen scanner classifications. 
                      Retraining feeds this data back to optimize the MLP classifier model.
                    </p>
                  </div>

                  {/* Stats Cards */}
                  <div className="admin-stats-grid">
                    <div className="admin-stat-card">
                      <span className="stat-icon">📦</span>
                      <div className="stat-val">{loadingStats ? "..." : stats?.total ?? 0}</div>
                      <div className="stat-label">Total Logs</div>
                    </div>
                    <div className="admin-stat-card">
                      <span className="stat-icon">✅</span>
                      <div className="stat-val">{loadingStats ? "..." : stats?.verified ?? 0}</div>
                      <div className="stat-label">Verified</div>
                    </div>
                    <div className="admin-stat-card">
                      <span className="stat-icon">⏳</span>
                      <div className="stat-val">{loadingStats ? "..." : stats?.pending ?? 0}</div>
                      <div className="stat-label">Pending</div>
                    </div>
                    <div className="admin-stat-card">
                      <span className="stat-icon">❌</span>
                      <div className="stat-val">{loadingStats ? "..." : stats?.rejected ?? 0}</div>
                      <div className="stat-label">Rejected</div>
                    </div>
                    <div className="admin-stat-card">
                      <span className="stat-icon">💾</span>
                      <div className="stat-val">{loadingStats ? "..." : stats?.used ?? 0}</div>
                      <div className="stat-label">Trained</div>
                    </div>
                    <div className="admin-stat-card accent-card">
                      <span className="stat-icon">🆕</span>
                      <div className="stat-val">{loadingStats ? "..." : stats?.newSamples ?? 0}</div>
                      <div className="stat-label">Retrainable</div>
                    </div>
                  </div>

                  {/* Console Output Screen */}
                  <div className="admin-console-title">🖥️ Retraining pipeline console</div>
                  <div className="admin-console-box">
                    <div className="console-header">
                      <div className="console-title-text">
                        <span className={`console-dot ${retraining ? "active" : ""}`}></span>
                        {retraining ? "worker_thread :: executing pipeline" : "worker_thread :: idle"}
                      </div>
                      <button 
                        type="button" 
                        className="admin-secondary-btn" 
                        onClick={fetchStats}
                        disabled={loadingStats || retraining}
                        style={{ padding: "4px 10px", fontSize: 11, borderRadius: 6 }}
                      >
                        Refresh Stats
                      </button>
                    </div>
                    <pre className="console-pre">
                      {consoleOutput || "Console ready. Trigger retraining below to run ML pipelines...\n"}
                      <div ref={consoleEndRef} />
                    </pre>
                  </div>

                  {/* Actions row */}
                  <div className="retrain-action-row">
                    <div className="retrain-status-msg">
                      {statusMessage}
                    </div>

                    <button
                      type="button"
                      className="admin-primary-btn"
                      onClick={handleRetrain}
                      disabled={retraining || (stats && stats.newSamples === 0)}
                    >
                      {retraining ? (
                        <>
                          <span className="retrain-spinner"></span>
                          Retraining Model...
                        </>
                      ) : (
                        "🚀 Start Retraining"
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {adminUnlocked && (
          <div className="admin-footer" id="admin-footer">
            <button
              type="button"
              className="admin-primary-btn"
              onClick={saveAdminSettings}
              disabled={retraining}
            >
              💾 Save & Exit
            </button>
            <button
              type="button"
              className="admin-secondary-btn"
              onClick={() => {
                setAdminOpen(false);
                setAdminUnlocked(false);
              }}
              disabled={retraining}
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
