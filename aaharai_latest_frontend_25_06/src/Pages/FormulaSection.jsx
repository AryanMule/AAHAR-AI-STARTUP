export default function FormulaSection() {
  return (
    <section
      className="formula-section-wrapper"
      id="facts"
      data-animate="fade-up"
      data-delay="100"
    >
      <div className="left-image-formula"></div>

      <div className="right-text-formula">
        <h2>
          AI that understands <span>your food.</span>
        </h2>

        {/* Allergy Risk Engine */}
        <div className="formula-content-a">
          <div className="formula-card-content">
            <div className="card-left">
              <div className="icon-wrapper shield-icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div className="card-details">
                <h3>Allergy Risk Engine</h3>
                <p className="formula">
                  Risk = [Confidence] × [Severity Weight]
                </p>
                <div className="progress-bar">
                  <span className="bar-segment active"></span>
                  <span className="bar-segment active"></span>
                  <span className="bar-segment active"></span>
                  <span className="bar-segment active"></span>
                  <span className="bar-segment"></span>
                  <span className="bar-segment"></span>
                  <span className="bar-segment"></span>
                  <span className="bar-segment"></span>
                </div>
                <p className="card-description">
                  AI calculates real-time risk based on ingredient confidence
                  and allergen severity.
                </p>
              </div>
            </div>
            <div className="card-right risk-status">
              <span className="status-label">RISK SCORE</span>
              <span className="status-value green-text">Low</span>
            </div>
          </div>
        </div>

        <div className="formula-content-b">
          {/* Decision Latency */}
          <div className="formula-content-b-1">
            <div className="card-left">
              <div className="icon-wrapper lightning-icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                </svg>
              </div>
              <div className="card-details">
                <h3>Decision Latency</h3>
                <div className="metric-value">0.0024s</div>
                <p className="card-description">
                  Ultra-fast inference for real-time allergy detection
                </p>
              </div>
            </div>
            <div className="card-right graph-container">
              <svg className="mini-graph" viewBox="0 0 100 30">
                <path
                  d="M0,20 Q15,18 30,22 T60,10 T85,18 L100,15"
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="2"
                />
                <circle cx="100" cy="15" r="3" fill="#3b82f6" />
              </svg>
            </div>
          </div>

          {/* Model Accuracy */}
          <div className="formula-content-b-2">
            <div className="card-left">
              <div className="icon-wrapper target-icon">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="10" />
                  <circle cx="12" cy="12" r="6" />
                  <circle cx="12" cy="12" r="2" />
                </svg>
              </div>
              <div className="card-details">
                <h3>Model Accuracy</h3>
                <div className="metric-value">99.9%</div>
                <p className="card-description">
                  Trained on global ingredient datasets with continuous learning
                </p>
              </div>
            </div>
            <div className="card-right accuracy-radial">
              <div className="progress-circle">
                <div className="circle-inner">
                  <span className="percent">99.9%</span>
                  <span className="percent-label">ACCURACY</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
