import React from "react";
import "./AnalysisReportModal.css";

export default function AnalysisReportModal({ user, onClose }) {
  if (!user) return null;

  const scanHistory = user.scanHistory || [];
  const totalScans = scanHistory.length;

  // Calculate metrics
  const safeScans = scanHistory.filter((h) => h.decision === "SAFE").length;
  const cautionScans = scanHistory.filter((h) => h.decision === "CAUTION").length;
  const unsafeScans = scanHistory.filter((h) => h.decision === "UNSAFE").length;

  const avgRisk = totalScans
    ? (scanHistory.reduce((acc, h) => acc + (h.overallRisk || 0), 0) / totalScans) * 100
    : 0;

  // Count triggered allergens in scan history
  const allergenCounts = {};
  scanHistory.forEach((h) => {
    if (Array.isArray(h.allergens)) {
      h.allergens.forEach((a) => {
        const allergenName = typeof a === "string" ? a : a.name || a.allergen || "";
        if (allergenName) {
          allergenCounts[allergenName] = (allergenCounts[allergenName] || 0) + 1;
        }
      });
    }
  });

  const sortedAllergens = Object.entries(allergenCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const maxAllergenCount = Math.max(...sortedAllergens.map(([_, count]) => count), 1);

  // Risk Trend data (last 10 scans chronologically)
  const trendScans = [...scanHistory]
    .reverse()
    .slice(-10);

  // SVG Line Chart coordinates calculation
  const chartWidth = 320;
  const chartHeight = 120;
  const chartPadding = { top: 15, right: 15, bottom: 20, left: 25 };

  const getTrendPathD = () => {
    if (trendScans.length < 2) return "";
    return trendScans
      .map((h, i) => {
        const x =
          chartPadding.left +
          (i * (chartWidth - chartPadding.left - chartPadding.right)) /
            (trendScans.length - 1);
        const y =
          chartHeight -
          chartPadding.bottom -
          (h.overallRisk || 0) * (chartHeight - chartPadding.top - chartPadding.bottom);
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  };

  const getTrendAreaD = () => {
    if (trendScans.length < 2) return "";
    const linePath = getTrendPathD();
    const firstX = chartPadding.left;
    const lastX =
      chartWidth -
      chartPadding.right;
    const bottomY = chartHeight - chartPadding.bottom;
    return `${linePath} L ${lastX.toFixed(1)} ${bottomY.toFixed(1)} L ${firstX.toFixed(1)} ${bottomY.toFixed(1)} Z`;
  };

  // SVG Donut Chart calculations
  const radius = 38;
  const strokeWidth = 10;
  const circum = 2 * Math.PI * radius; // ~238.76

  const safeStroke = totalScans ? (safeScans / totalScans) * circum : 0;
  const cautionStroke = totalScans ? (cautionScans / totalScans) * circum : 0;
  const unsafeStroke = totalScans ? (unsafeScans / totalScans) * circum : 0;

  // Generate Personalized Insights
  const getInsights = () => {
    const list = [];

    if (totalScans === 0) {
      list.push({
        type: "info",
        title: "No Scans Recorded",
        desc: "Scan products using the AAHAR-AI Scanner to start generating safety insights.",
      });
      return list;
    }

    const safeRatio = (safeScans / totalScans) * 100;
    if (safeRatio >= 75) {
      list.push({
        type: "success",
        title: "High Safety Compliance",
        desc: `Great job! ${safeRatio.toFixed(0)}% of your scanned items are SAFE. You are successfully maintaining a diet compatible with your profile.`,
      });
    } else if (safeRatio < 40) {
      list.push({
        type: "danger",
        title: "High Hazard Exposure",
        desc: `Caution: Over ${(100 - safeRatio).toFixed(0)}% of scanned items contain warning flags. We recommend reviewing ingredients more closely before purchasing.`,
      });
    }

    // Checking profile diets vs unsafe scans
    const userDiets = user.dietPreferences || [];
    if (userDiets.length > 0 && (cautionScans > 0 || unsafeScans > 0)) {
      list.push({
        type: "warning",
        title: "Dietary Preferences Match",
        desc: `You have configured ${userDiets.length} lifestyle diets (${userDiets.join(
          ", "
        )}). We detected ingredients that may conflict with your preferences in ${
          cautionScans + unsafeScans
        } scans.`,
      });
    }

    // Checking severity allergens
    const profileAllergies = user.allergies || [];
    const highSeverityAllergens = profileAllergies
      .filter((a) => (a.severity || "").toLowerCase() === "high")
      .map((a) => a.allergen.toLowerCase());

    let highTriggeredCount = 0;
    let highTriggeredNames = [];
    sortedAllergens.forEach(([name, count]) => {
      if (highSeverityAllergens.includes(name.toLowerCase())) {
        highTriggeredCount += count;
        highTriggeredNames.push(name);
      }
    });

    if (highTriggeredCount > 0) {
      list.push({
        type: "danger",
        title: "Critical Allergen Alarms",
        desc: `WARNING: A high severity allergen (${highTriggeredNames.join(
          ", "
        )}) was found in your scan logs ${highTriggeredCount} times. Take absolute caution as even micro-exposures could trigger reactions.`,
      });
    }

    // Medical conditions recommendations
    const medConditions = user.medicalConditions || [];
    if (medConditions.includes("hypertension")) {
      list.push({
        type: "info",
        title: "Hypertension Advice",
        desc: "Watch out for hidden sodium levels, monosodium glutamate (MSG), and chemical preservatives in high-risk processed foods scanned.",
      });
    }
    if (medConditions.includes("diabetes_t1") || medConditions.includes("diabetes_t2")) {
      list.push({
        type: "info",
        title: "Diabetes Care Insight",
        desc: "Pay close attention to high glycemic index additives, maltodextrin, syrup bases, and starch fillers detected in processed food items.",
      });
    }
    if (medConditions.includes("celiac")) {
      list.push({
        type: "danger",
        title: "Celiac Gluten Alarm",
        desc: "Celiac disease is logged. Scan all items for rye, barley, wheat derivatives, malt flavorings, and cross-contamination indicators.",
      });
    }

    return list;
  };

  const insightsList = getInsights();

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="report-overlay" id="analysis-report-overlay">
      <div className="report-modal">
        {/* Header */}
        <div className="report-header no-print">
          <div className="report-title-area">
            <span className="report-badge">
              <span className="report-badge-dot"></span>
              Comprehensive Health Dossier
            </span>
            <h2>📊 AAHAR-AI Health Analysis Report</h2>
            <p className="report-subtitle">
              Generated on {new Date().toLocaleDateString()} for {user.name} ({user.email})
            </p>
          </div>
          <div className="report-header-actions">
            <button className="report-print-btn" onClick={handlePrint} type="button">
              🖨️ Save PDF / Print
            </button>
            <button className="report-close-btn" onClick={onClose} type="button">
              ✕
            </button>
          </div>
        </div>

        {/* Printable Header (Visible only when printing) */}
        <div className="print-only print-header">
          <div className="print-logo">AAHAR-AI</div>
          <h1>Health & Allergen Analysis Report</h1>
          <div className="print-meta-grid">
            <div><strong>Patient/User:</strong> {user.name}</div>
            <div><strong>Email Address:</strong> {user.email}</div>
            <div><strong>Dossier Date:</strong> {new Date().toLocaleDateString()}</div>
            <div><strong>Alert Preference:</strong> {user.alertPreference === "soft_suggestion" ? "Soft Suggestion" : "Strict Warning"}</div>
          </div>
        </div>

        <div className="report-body">
          {/* Section 1: Dashboard Stats Grid */}
          <div className="report-section-grid">
            <div className="report-stat-card">
              <div className="stat-icon">📜</div>
              <div className="stat-details">
                <span className="stat-val">{totalScans}</span>
                <span className="stat-lbl">Processed Scans</span>
              </div>
            </div>
            <div className="report-stat-card">
              <div className="stat-icon" style={{ color: "#ef4444" }}>⚠️</div>
              <div className="stat-details">
                <span className="stat-val">{unsafeScans + cautionScans}</span>
                <span className="stat-lbl">Alerts Flagged</span>
              </div>
            </div>
            <div className="report-stat-card">
              <div className="stat-icon" style={{ color: "#4ade80" }}>🛡️</div>
              <div className="stat-details">
                <span className="stat-val">{totalScans ? ((safeScans / totalScans) * 100).toFixed(0) : 0}%</span>
                <span className="stat-lbl">Safety Index</span>
              </div>
            </div>
            <div className="report-stat-card">
              <div className="stat-icon" style={{ color: "#c084fc" }}>🎛️</div>
              <div className="stat-details">
                <span className="stat-val" style={{ fontSize: "16px", textTransform: "capitalize" }}>
                  {user.sensitivityLevel}
                </span>
                <span className="stat-lbl">Sensitivity Grade</span>
              </div>
            </div>
          </div>

          {/* Section 2: Visual Diagnostics Grid */}
          <div className="report-layout-grid">
            {/* Safety Ratio Card */}
            <div className="report-card chart-card">
              <h3>🎨 Safety Distribution</h3>
              <p className="card-desc">Scan decision split ratio</p>
              <div className="donut-chart-container">
                <svg width="150" height="150" viewBox="0 0 100 100" className="donut-chart-svg">
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="transparent"
                    stroke="rgba(255, 255, 255, 0.05)"
                    strokeWidth={strokeWidth}
                  />
                  {totalScans > 0 ? (
                    <>
                      {/* Safe segment */}
                      {safeScans > 0 && (
                        <circle
                          cx="50"
                          cy="50"
                          r={radius}
                          fill="transparent"
                          stroke="#10b981"
                          strokeWidth={strokeWidth}
                          strokeDasharray={`${safeStroke} ${circum}`}
                          strokeDashoffset={circum}
                          transform="rotate(-90 50 50)"
                          className="donut-segment"
                        />
                      )}
                      {/* Caution segment */}
                      {cautionScans > 0 && (
                        <circle
                          cx="50"
                          cy="50"
                          r={radius}
                          fill="transparent"
                          stroke="#f59e0b"
                          strokeWidth={strokeWidth}
                          strokeDasharray={`${cautionStroke} ${circum}`}
                          strokeDashoffset={circum - safeStroke}
                          transform="rotate(-90 50 50)"
                          className="donut-segment"
                        />
                      )}
                      {/* Unsafe segment */}
                      {unsafeScans > 0 && (
                        <circle
                          cx="50"
                          cy="50"
                          r={radius}
                          fill="transparent"
                          stroke="#ef4444"
                          strokeWidth={strokeWidth}
                          strokeDasharray={`${unsafeStroke} ${circum}`}
                          strokeDashoffset={circum - safeStroke - cautionStroke}
                          transform="rotate(-90 50 50)"
                          className="donut-segment"
                        />
                      )}
                    </>
                  ) : (
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="transparent"
                      stroke="rgba(255,255,255,0.12)"
                      strokeWidth={strokeWidth}
                    />
                  )}
                  <text x="50" y="47" textAnchor="middle" dominantBaseline="middle" fill="#fff" className="chart-center-val">
                    {totalScans}
                  </text>
                  <text x="50" y="58" textAnchor="middle" dominantBaseline="middle" fill="rgba(255,255,255,0.5)" className="chart-center-lbl">
                    SCANS
                  </text>
                </svg>

                <div className="donut-legend">
                  <div className="legend-item">
                    <span className="legend-color safe"></span>
                    <span className="legend-label">Safe ({safeScans})</span>
                  </div>
                  <div className="legend-item">
                    <span className="legend-color caution"></span>
                    <span className="legend-label">Caution ({cautionScans})</span>
                  </div>
                  <div className="legend-item">
                    <span className="legend-color unsafe"></span>
                    <span className="legend-label">Unsafe ({unsafeScans})</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Risk Trend Timeline Chart */}
            <div className="report-card chart-card">
              <h3>📈 Risk Score Trend</h3>
              <p className="card-desc">Safety progression of last 10 scans</p>
              <div className="trend-chart-container">
                {trendScans.length >= 2 ? (
                  <svg width="100%" height="100%" viewBox={`0 0 ${chartWidth} ${chartHeight}`} preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="trend-glow" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    {/* Grid lines */}
                    <line x1={chartPadding.left} y1={chartPadding.top} x2={chartWidth - chartPadding.right} y2={chartPadding.top} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" />
                    <line
                      x1={chartPadding.left}
                      y1={chartPadding.top + (chartHeight - chartPadding.top - chartPadding.bottom) / 2}
                      x2={chartWidth - chartPadding.right}
                      y2={chartPadding.top + (chartHeight - chartPadding.top - chartPadding.bottom) / 2}
                      stroke="rgba(255,255,255,0.05)"
                      strokeDasharray="3 3"
                    />
                    <line x1={chartPadding.left} y1={chartHeight - chartPadding.bottom} x2={chartWidth - chartPadding.right} y2={chartHeight - chartPadding.bottom} stroke="rgba(255,255,255,0.1)" />

                    {/* Area path */}
                    <path d={getTrendAreaD()} fill="url(#trend-glow)" />

                    {/* Line path */}
                    <path d={getTrendPathD()} fill="none" stroke="#10b981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

                    {/* Circles on coordinates */}
                    {trendScans.map((h, i) => {
                      const cx =
                        chartPadding.left +
                        (i * (chartWidth - chartPadding.left - chartPadding.right)) /
                          (trendScans.length - 1);
                      const cy =
                        chartHeight -
                        chartPadding.bottom -
                        (h.overallRisk || 0) * (chartHeight - chartPadding.top - chartPadding.bottom);
                      const strokeColor = h.decision === "UNSAFE" ? "#ef4444" : h.decision === "CAUTION" ? "#f59e0b" : "#10b981";
                      return (
                        <g key={h.id}>
                          <circle cx={cx} cy={cy} r="5" fill="#0b130e" stroke={strokeColor} strokeWidth="2.5" className="trend-node" />
                          <title>
                            {h.productSummary || "Scan"}: {((h.overallRisk || 0) * 100).toFixed(0)}% risk
                          </title>
                        </g>
                      );
                    })}

                    {/* X axis labels */}
                    <text x={chartPadding.left} y={chartHeight - 4} fill="rgba(255,255,255,0.4)" fontSize="8">
                      Older
                    </text>
                    <text x={chartWidth - chartPadding.right} y={chartHeight - 4} textAnchor="end" fill="rgba(255,255,255,0.4)" fontSize="8">
                      Recent
                    </text>
                    {/* Y axis labels */}
                    <text x={chartPadding.left - 5} y={chartPadding.top + 3} textAnchor="end" fill="#ef4444" fontSize="8" fontWeight="600">
                      1.0
                    </text>
                    <text x={chartPadding.left - 5} y={chartHeight - chartPadding.bottom + 3} textAnchor="end" fill="#10b981" fontSize="8" fontWeight="600">
                      0.0
                    </text>
                  </svg>
                ) : (
                  <div className="no-trend-data">
                    <p>Not enough scan data to build trend visualization. Keep scanning!</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="report-layout-grid grid-2">
            {/* Allergen Triggers Card */}
            <div className="report-card">
              <h3>🚨 Top Detected Allergens</h3>
              <p className="card-desc">Frequencies flagged in your scanned logs</p>
              <div className="allergens-breakdown-list">
                {sortedAllergens.length > 0 ? (
                  sortedAllergens.map(([name, count]) => {
                    const widthPct = (count / maxAllergenCount) * 100;
                    return (
                      <div className="allergen-bar-row" key={name}>
                        <div className="allergen-bar-info">
                          <span className="allergen-bar-name">{name}</span>
                          <span className="allergen-bar-count">
                            {count} {count === 1 ? "scan" : "scans"}
                          </span>
                        </div>
                        <div className="allergen-bar-track">
                          <div className="allergen-bar-fill" style={{ width: `${widthPct}%` }}></div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="empty-section-desc">No allergens detected in your scan history yet.</p>
                )}
              </div>
            </div>

            {/* User Profile Config Check */}
            <div className="report-card">
              <h3>📋 Active Medical Profile</h3>
              <p className="card-desc">Current restrictions logged in AAHAR-AI</p>
              <div className="health-config-summary">
                <div className="config-block">
                  <span className="config-block-lbl">⚠️ Configured Allergens</span>
                  <div className="config-badges">
                    {(user.allergies || []).length > 0 ? (
                      (user.allergies || []).map((a) => (
                        <span key={a.allergen} className={`config-badge badge-${(a.severity || "medium").toLowerCase()}`}>
                          {a.allergen} ({a.severity})
                        </span>
                      ))
                    ) : (
                      <span className="config-no-data">None declared</span>
                    )}
                  </div>
                </div>
                <div className="config-block">
                  <span className="config-block-lbl">🥗 Diets Followed</span>
                  <div className="config-badges">
                    {(user.dietPreferences || []).length > 0 ? (
                      (user.dietPreferences || []).map((d) => (
                        <span key={d} className="config-badge badge-diet">
                          {d.replace("_", " ")}
                        </span>
                      ))
                    ) : (
                      <span className="config-no-data">None declared</span>
                    )}
                  </div>
                </div>
                <div className="config-block">
                  <span className="config-block-lbl">🏥 Diagnosed Medical Conditions</span>
                  <div className="config-badges">
                    {(user.medicalConditions || []).length > 0 ? (
                      (user.medicalConditions || []).map((m) => (
                        <span key={m} className="config-badge badge-medical">
                          {m.replace("_", " ")}
                        </span>
                      ))
                    ) : (
                      <span className="config-no-data">None declared</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Personalized Insights */}
          <div className="report-card full-width">
            <h3>🔬 Intelligent Health Insights</h3>
            <p className="card-desc">Tailored analysis generated by the AAHAR-AI engine</p>
            <div className="insights-vertical-feed">
              {insightsList.map((ins, index) => (
                <div className={`insight-card-item ins-${ins.type}`} key={index}>
                  <div className="insight-card-icon">
                    {ins.type === "danger" ? "🚨" : ins.type === "warning" ? "⚠️" : ins.type === "success" ? "✅" : "💡"}
                  </div>
                  <div className="insight-card-details">
                    <h4>{ins.title}</h4>
                    <p>{ins.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 4: Emergency Contacts Card */}
          {user.emergencyContact && (user.emergencyContact.name || user.emergencyContact.phone) && (
            <div className="report-card full-width emergency-banner">
              <div className="emergency-icon">🆘</div>
              <div className="emergency-details">
                <h3>Severe Reaction Emergency Protocol</h3>
                <p>
                  In the event of accidental consumption of severe allergens, notify the configured contact immediately.
                </p>
                <div className="emergency-contact-card">
                  <div>
                    <strong>Emergency Guardian:</strong> {user.emergencyContact.name || "Declared Contact"}
                  </div>
                  <div>
                    <strong>Phone Call Connection:</strong>{" "}
                    <a href={`tel:${user.emergencyContact.phone}`} className="phone-link">
                      {user.emergencyContact.phone || "No phone number configured"}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Section 5: Scan History Logs Table */}
          <div className="report-card full-width">
            <h3>📜 Comprehensive Scan Logs</h3>
            <p className="card-desc">Detailed chronological list of scanned ingredients</p>
            <div className="table-responsive">
              <table className="scans-table">
                <thead>
                  <tr>
                    <th>Date / Time</th>
                    <th>Product / Text Summary</th>
                    <th>Allergens Detected</th>
                    <th>Overall Risk</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {scanHistory.length > 0 ? (
                    scanHistory.map((h) => (
                      <tr key={h.id}>
                        <td>{new Date(h.date).toLocaleString()}</td>
                        <td className="table-summary">{h.productSummary || h.ingredients}</td>
                        <td>
                          {h.allergens && h.allergens.length > 0
                            ? h.allergens
                                .map((a) => (typeof a === "string" ? a : a.name || a.allergen))
                                .join(", ")
                            : "None"}
                        </td>
                        <td>{((h.overallRisk || 0) * 100).toFixed(0)}%</td>
                        <td>
                          <span className={`table-badge badge-${(h.decision || "safe").toLowerCase()}`}>
                            {h.decision || "SAFE"}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="table-empty">
                        No food items scanned yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Print Footer */}
        <div className="print-only print-footer">
          <p>AAHAR-AI Platform — Automated Food Safety Diagnostics & Intelligent Allergen Scans.</p>
          <p>Page 1 of 1 — Personal Medical Document</p>
        </div>
      </div>
    </div>
  );
}
