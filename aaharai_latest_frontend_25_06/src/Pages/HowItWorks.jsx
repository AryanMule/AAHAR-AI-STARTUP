export default function HowItWorks() {
  return (
    <section className="how-it-works" id="how-it-works">
      <h2 className="section-title" data-animate="fade-up">
        Your health, <span>our priority</span>{" "}
      </h2>

      <div className="steps-container">
        {/* Step 1 */}
        <div className="step-card" data-animate="fade-up" data-delay="100">
          <div className="icon-wrapper step-1-icon">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
              <line x1="7" y1="12" x2="17" y2="12" />
              <line x1="12" y1="8" x2="12" y2="16" />
            </svg>
          </div>
          <div className="step-content">
            <span className="step-badge badge-blue">Step 1</span>
            <h3 className="step-heading">Scan Product</h3>
            <p className="step-description">
              Scan the barcode of any packaged food product using your camera.
            </p>
          </div>
        </div>

        <div className="step-arrow" data-animate="fade-up" data-delay="100">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="2" y1="12" x2="22" y2="12" strokeDasharray="4 4" />
            <polyline points="15 5 22 12 15 19" />
          </svg>
        </div>

        {/* Step 2 */}
        <div className="step-card" data-animate="fade-up" data-delay="200">
          <div className="icon-wrapper step-2-icon">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
              <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"></path>
            </svg>
          </div>
          <div className="step-content">
            <span className="step-badge badge-purple">Step 2</span>
            <h3 className="step-heading">AI Analysis</h3>
            <p className="step-description">
              Our AI retrieves ingredients and analyzes for potential allergens.
            </p>
          </div>
        </div>

        <div className="step-arrow" data-animate="fade-up" data-delay="200">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="2" y1="12" x2="22" y2="12" strokeDasharray="4 4" />
            <polyline points="15 5 22 12 15 19" />
          </svg>
        </div>

        {/* Step 3 */}
        <div className="step-card" data-animate="fade-up" data-delay="300">
          <div className="icon-wrapper step-3-icon">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              <polyline points="9 11 11 13 15 9"></polyline>
            </svg>
          </div>
          <div className="step-content">
            <span className="step-badge badge-green">Step 3</span>
            <h3 className="step-heading">Get Results</h3>
            <p className="step-description">
              Receive instant safety assessment and personalized recommendations.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
