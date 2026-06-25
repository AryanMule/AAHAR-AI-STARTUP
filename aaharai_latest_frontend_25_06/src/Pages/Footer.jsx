export default function Footer({ handleFooterBrandClick }) {
  return (
    <footer className="sg-footer">
      <div className="sg-footer-glow"></div>

      <div className="sg-container sg-footer-grid">
        {/* LEFT — Brand & Socials */}
        <div className="sg-footer-about">
          <h2
            className="sg-footer-brand"
            id="footer-brand"
            onClick={handleFooterBrandClick}
          >
            AAHAR<span>.AI</span>
          </h2>

          <p className="sg-footer-text">
            AI-powered food safety assistant that scans, analyzes and helps you
            make healthier, safer food choices.
          </p>

          <div className="sg-footer-socials">
            <a href="#">
              <i className="fab fa-github"></i>
            </a>
            <a href="#">
              <i className="fab fa-linkedin"></i>
            </a>
            <a href="#">
              <i className="fab fa-instagram"></i>
            </a>
            <a href="#">
              <i className="fas fa-envelope"></i>
            </a>
          </div>
        </div>

        {/* LINKS */}
        <div className="sg-footer-links">
          <h4>Quick Links</h4>
          <a href="#">Home</a>
          <a href="#">Scanner</a>
          <a href="#">How it Works</a>
          <a href="#">Features</a>
          <a href="#">Contact</a>
        </div>

        {/* FEATURES */}
        <div className="sg-footer-links">
          <h4>Features</h4>
          <a href="#">Scan Food</a>
          <a href="#">Read Labels</a>
          <a href="#">AI Analysis</a>
          <a href="#">Risk Score</a>
          <a href="#">Recommendations</a>
        </div>

        {/* NEWSLETTER */}
        <div className="sg-footer-newsletter">
          <h3>Stay Updated</h3>
          <p>
            Get exclusive early access to AI features, food safety updates and
            smart food tips.
          </p>
          <div className="newsletter-box">
            <input type="email" placeholder="Enter your email" />
            <button>Subscribe</button>
          </div>
        </div>
      </div>

      <div className="sg-footer-bottom">
        <p>© 2026 AAHAR.AI. All rights reserved.</p>
        <p>Made with 💚 for safer food choices</p>
      </div>
    </footer>
  );
}
