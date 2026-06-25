/* eslint-disable no-unused-vars */
import { useState, useCallback, useRef } from "react";
import "./AuthScreen.css";
import { getCurrentUser, loginUser, registerUser } from "../authLogic";
const EyeOpen = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
    <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);
const EyeClosed = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M3.98 8.223A10.477 10.477 0 001.934 12c1.292 4.338 5.31 7.5 10.066 7.5.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
  </svg>
);
const STRENGTH_LABELS = ["", "Weak", "Fair", "Good", "Strong"];
function checkPasswordStrength(password) {
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return Math.min(score, 4);
}
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
export default function AuthScreen({
  setUser,
  authError = "",
  successMessage = "",
  setPhase,
}) {
  const [authTab, setAuthTab] = useState("login");
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState("");
  const [localSuccess, setLocalSuccess] = useState("");
  const [passwordStrength, setPasswordStrength] = useState(0);
  const [showPasswords, setShowPasswords] = useState({});
  const loginFormRef = useRef(null);
  const registerFormRef = useRef(null);
  const displayError = authError || localError;
  const displaySuccess = successMessage || localSuccess;
  /* ── Tab switching ── */
  const switchTab = useCallback(
    (tab) => {
      if (tab === authTab) return;
      setAuthTab(tab);
      setLocalError("");
      setLocalSuccess("");
      setPasswordStrength(0);
    },
    [authTab],
  );
  /* ── Password visibility ── */
  const togglePassword = (field) => {
    setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }));
  };
  /* ── Login handler ── */
  const handleLogin = async (e) => {
    e.preventDefault();
    setLocalError("");
    setLocalSuccess("");
    const form = e.target;
    if (!form) return;
    const email = form.elements["login-email"].value.trim();
    const password = form.elements["login-password"].value;
    if (!email) {
      setLocalError("Please enter your email address.");
      return;
    }
    if (!isValidEmail(email)) {
      setLocalError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setLocalError("Please enter your password.");
      return;
    }
    setLoading(true);
    try {
      await loginUser(email, password);
      if (setUser) {
        setUser(getCurrentUser());
      }
      setPhase("app");
    } catch (err) {
      setLocalError(err?.message || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };
  /* ── Register handler ── */
  const handleRegister = async (e) => {
    e.preventDefault();
    setLocalError("");
    setLocalSuccess("");
    const form = e.target;
    const name = form["reg-name"].value;
    const email = form["reg-email"].value;
    const password = form["reg-password"].value;
    if (!name) {
      setLocalError("Please enter your full name.");
      return;
    }
    if (!email) {
      setLocalError("Please enter your email address.");
      return;
    }
    if (!isValidEmail(email)) {
      setLocalError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setLocalError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    try {
      await registerUser({ name, email, password });
      if (setUser) {
        setUser(getCurrentUser());
      }
      setPhase("onboarding");
    } catch (err) {
      setLocalError(err.message);
    }
  };

  return (
    <div className="auth-screen" id="auth-screen">
      {/* ── Background layers ── */}
      <div className="bg-gradient" />
      <div className="bg-grid" />
      <div className="bg-glow bg-glow--1" />
      <div className="bg-glow bg-glow--2" />
      <div className="bg-glow bg-glow--3" />

      {/* ── Particles ── */}
      <div className="auth-particles" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="particle" />
        ))}
      </div>
      {/* ── Main container ── */}
      <div className="auth-container">
        {/* ── Hero panel (left) ── */}
        <div className="auth-hero">
          <div className="hero-badge">
            <span className="badge-dot" />
            Powered by AI
          </div>
          <h1 className="hero-title">
            <span className="hero-icon"> AAHAR</span>
           <span className="hero-accent">-AI</span>
          </h1>
          <p className="hero-subtitle">
            AI-based Allergen Assessment, Health Analysis and Recommendation
            System
          </p>
          <div className="hero-features">
            <div className="feature-item">
              <div className="feature-icon">🔬</div>
              <div className="feature-text">
                <strong>Smart Allergen Detection</strong>
                <span>Instantly identify allergens in any food product</span>
              </div>
            </div>
            <div className="feature-item">
              <div className="feature-icon">📊</div>
              <div className="feature-text">
                <strong>Health Analytics</strong>
                <span>Personalized nutritional insights &amp; tracking</span>
              </div>
            </div>
            <div className="feature-item">
              <div className="feature-icon">💡</div>
              <div className="feature-text">
                <strong>AI Recommendations</strong>
                <span>Safe food alternatives tailored for you</span>
              </div>
            </div>
          </div>
          {/* <div className="hero-stats">
            <div className="stat">
              <span className="stat-number">50K+</span>
              <span className="stat-label">Users Protected</span>
            </div>
            <div className="stat">
              <span className="stat-number">99.2%</span>
              <span className="stat-label">Accuracy Rate</span>
            </div>
            <div className="stat">
              <span className="stat-number">10M+</span>
              <span className="stat-label">Foods Analyzed</span>
            </div>
          </div> */}
        </div>
        {/* ── Auth card (right) ── */}
        <div className="auth-card">
          <div className="card-header">
            <h2 className="card-title">
              {authTab === "login" ? "Welcome back" : "Create your account"}
            </h2>
            <p className="card-subtitle">
              {authTab === "login"
                ? "Enter your credentials to access your account"
                : "Start your journey to safer, smarter eating"}
            </p>
          </div>
          {/* Tabs */}
          <div className="auth-tabs">
            <button
              type="button"
              className={"auth-tab" + (authTab === "login" ? " active" : "")}
              onClick={() => switchTab("login")}
            >
              Sign In
            </button>
            <button
              type="button"
              className={"auth-tab" + (authTab === "register" ? " active" : "")}
              onClick={() => switchTab("register")}
            >
              Create Account
            </button>
            <div
              className={
                "tab-indicator" + (authTab === "register" ? " right" : "")
              }
            />
          </div>
          {/* Error banner */}
          <div className={"auth-error" + (displayError ? " visible" : "")}>
            {displayError}
          </div>
          {/* Success banner */}
          <div className={"auth-success" + (displaySuccess ? " visible" : "")}>
            {displaySuccess}
          </div>
          {/* ────── LOGIN FORM ────── */}
          <form
            ref={loginFormRef}
            className={"auth-form" + (authTab === "login" ? " active" : "")}
            id="login-form"
            onSubmit={handleLogin}
            noValidate
          >
            <div className="form-group">
              <label htmlFor="login-email">Email Address</label>
              <div className="input-wrapper">
                <svg
                  className="input-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                </svg>
                <input
                  type="email"
                  id="login-email"
                  name="login-email"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                />
              </div>
            </div>
            <div className="form-group">
              <div className="label-row">
                <label htmlFor="login-password">Password</label>
                <a href="#" className="forgot-link">
                  Forgot password?
                </a>
              </div>
              <div className="input-wrapper">
                <svg
                  className="input-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
                <input
                  type={showPasswords["login"] ? "text" : "password"}
                  id="login-password"
                  name="login-password"
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="toggle-password"
                  onClick={() => togglePassword("login")}
                  aria-label="Toggle password visibility"
                >
                  {showPasswords["login"] ? <EyeClosed /> : <EyeOpen />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              className={"auth-submit" + (loading ? " loading" : "")}
              disabled={loading}
            >
              <span className="btn-text">Sign In</span>
              <svg
                className="btn-arrow"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
              <div className="btn-loader" />
            </button>
          </form>
          {/* ────── REGISTER FORM ────── */}
          <form
            ref={registerFormRef}
            className={"auth-form" + (authTab === "register" ? " active" : "")}
            id="register-form"
            onSubmit={handleRegister}
            noValidate
          >
            <div className="form-group">
              <label htmlFor="reg-name">Full Name</label>
              <div className="input-wrapper">
                <svg
                  className="input-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                </svg>
                <input
                  type="text"
                  id="reg-name"
                  name="reg-name"
                  placeholder="Enter your full name"
                  required
                  autoComplete="name"
                />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="reg-email">Email Address</label>
              <div className="input-wrapper">
                <svg
                  className="input-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                </svg>
                <input
                  type="email"
                  id="reg-email"
                  name="reg-email"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="reg-password">Password</label>
              <div className="input-wrapper">
                <svg
                  className="input-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
                <input
                  type={showPasswords["register"] ? "text" : "password"}
                  id="reg-password"
                  name="reg-password"
                  placeholder="Create a strong password (6+ chars)"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  onChange={(e) =>
                    setPasswordStrength(checkPasswordStrength(e.target.value))
                  }
                />
                <button
                  type="button"
                  className="toggle-password"
                  onClick={() => togglePassword("register")}
                  aria-label="Toggle password visibility"
                >
                  {showPasswords["register"] ? <EyeClosed /> : <EyeOpen />}
                </button>
              </div>
              {/* Password strength meter */}
              <div
                className={
                  "password-strength" + (passwordStrength > 0 ? " visible" : "")
                }
                data-strength={passwordStrength}
              >
                <div className="strength-bars">
                  <div className="strength-bar" />
                  <div className="strength-bar" />
                  <div className="strength-bar" />
                  <div className="strength-bar" />
                </div>
                <span className="strength-text">
                  {STRENGTH_LABELS[passwordStrength]}
                </span>
              </div>
            </div>
            <button
              type="submit"
              className={"auth-submit" + (loading ? " loading" : "")}
              disabled={loading}
            >
              <span className="btn-text">Create Account</span>
              <svg
                className="btn-arrow"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
              <div className="btn-loader" />
            </button>
          </form>

          <p className="auth-footer">
            By continuing, you agree to our <a href="#">Terms of Service</a> and{" "}
            <a href="#">Privacy Policy</a>
          </p>
        </div>
      </div>
    </div>
  );
}
