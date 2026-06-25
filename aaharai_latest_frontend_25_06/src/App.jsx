import { useEffect, useRef, useState } from "react";
import "./styles.css";
import "./profile.css";
import "./onboarding.css";
import { animate, useMotionTemplate, useMotionValue } from "motion/react";
import NlpResultsPanel from "./NlpResultsPanel.jsx";
import {
  isLoggedIn,
  getCurrentUser,
  registerUser,
  loginUser,
  logoutUser,
  updateCurrentUser,
  deleteAccount,
  clearScanHistory,
  SEVERITY_WEIGHTS,
  persistAdminSettings,
  verifyAdminPassword,
  getApiKey,
  addToScanHistory,
  syncUserFromServer,
} from "./authLogic.js";
import {
  runAnalyzeIngredientText,
  runAnalyzeIngredientImage,
  runAnalyzeProductImage,
} from "./nlpAnalyzer.js";

// Pages & Components
import HeroSection from "./Pages/HeroSection.jsx";
import Insights from "./Pages/Insights.jsx";
import ScannerSection from "./Pages/ScannerSection.jsx";
import AuthScreen from "./Pages/AuthScreen.jsx";
import Onboarding from "./Pages/Onboarding.jsx";
import Navbar from "./Pages/Navbar.jsx";
import HowItWorks from "./Pages/HowItWorks.jsx";
import FormulaSection from "./Pages/FormulaSection.jsx";
import FoodSafetySection from "./Pages/FoodSafetySection.jsx";
import TeamSection from "./Pages/TeamSection.jsx";
import Footer from "./Pages/Footer.jsx";
import ProfileModal from "./Pages/ProfileModal.jsx";
import AdminPanel from "./Pages/AdminPanel.jsx";
import Chatbot from "./Pages/Chatbot.jsx";
import LoadingScreen from "./Pages/LoadingScreen.jsx";
import AnalysisReportModal from "./Pages/AnalysisReportModal.jsx";

// ---------------------------------------------------------------------------
// Allergen / Onboarding constants (used only during onboarding flow)
// ---------------------------------------------------------------------------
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

const OB_TOTAL_STEPS = 3;

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------
function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast-notification";
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("visible"));
  setTimeout(() => {
    toast.classList.remove("visible");
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

// ---------------------------------------------------------------------------
// App — central state orchestrator
// ---------------------------------------------------------------------------
export default function App() {
  // Loading screen
  const [appReady, setAppReady] = useState(false);

  // Auth & phase
  const [user, setUser] = useState(() => getCurrentUser());
  const [phase, setPhase] = useState(() => (isLoggedIn() ? "app" : "auth"));
  const [authTab, setAuthTab] = useState("login");
  const [authError, setAuthError] = useState("");

  // Onboarding state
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

  // Profile modal state
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileDiet, setProfileDiet] = useState(() => new Set());
  const [profileMedical, setProfileMedical] = useState(() => new Set());
  const [profileEmergName, setProfileEmergName] = useState("");
  const [profileEmergPhone, setProfileEmergPhone] = useState("");
  const [reportOpen, setReportOpen] = useState(false);

  // Admin panel state
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminPw, setAdminPw] = useState("");
  const [adminPwError, setAdminPwError] = useState("");
  const [adminApiKey, setAdminApiKey] = useState(() => getApiKey());
  const [adminNewPw, setAdminNewPw] = useState("");
  const [apiKeyVisible, setApiKeyVisible] = useState(false);

  // Scanner / analysis state
  const [currentMode, setCurrentMode] = useState("product");
  const [ingredientText, setIngredientText] = useState("");
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState("");
  const [stream, setStream] = useState(null);
  const [camStarted, setCamStarted] = useState(false);
  const [nlpLoading, setNlpLoading] = useState(false);
  const [nlpLoadingMessage, setNlpLoadingMessage] = useState("");
  const [nlpLoadingProgress, setNlpLoadingProgress] = useState(null);
  const [lastAnalysis, setLastAnalysis] = useState(null);
  const [rawOcrText, setRawOcrText] = useState(null);

  // Refs
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const footerClicksRef = useRef({ count: 0, timer: null });
  const containerRef = useRef(null);

  // Motion gradient (decorative, used by child pages if needed)
  const turn = useMotionValue(0);
  useEffect(() => {
    animate(turn, 1, { ease: "linear", duration: 25, repeat: Infinity });
  }, [turn]);
  const gradient = useMotionTemplate`conic-gradient(from ${turn}turn, transparent 0%, #f472b600 5%, #f472b6 10%, #c084fc 18%, #818cf8 26%, #38bdf8 34%, #2dd4bf 42%, #fbbf24 46%, #fbbf2400 52%, transparent 56%)`;

  // Intersection observer for scroll animations
  useEffect(() => {
    if (isLoggedIn()) {
      syncUserFromServer().then((u) => {
        if (u) {
          setUser(u);
        }
      });
    }
  }, []);

  // Intersection observer for scroll animations
  useEffect(() => {
    if (phase !== "app") return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const el = entry.target;
            const delay = parseInt(el.dataset.delay, 10) || 0;
            setTimeout(() => el.classList.add("visible"), delay);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -60px 0px" },
    );
    document
      .querySelectorAll("[data-animate]")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [phase]);

  // Navbar scroll shadow
  useEffect(() => {
    if (phase !== "app") return;
    const nav = document.getElementById("sg-nav");
    if (!nav) return;
    const onScroll = () => {
      if (window.scrollY > 60) nav.classList.add("scrolled");
      else nav.classList.remove("scrolled");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [phase]);

  // Stop camera stream on unmount
  useEffect(() => {
    return () => {
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [stream]);

  // ---------------------------------------------------------------------------
  // Auth handlers
  // ---------------------------------------------------------------------------
  const switchAuthTab = (tab) => {
    setAuthTab(tab);
    setAuthError("");
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError("");
    const form = e.target;
    const email = form["login-email"].value;
    const password = form["login-password"].value;
    try {
      await loginUser(email, password);
      setUser(getCurrentUser());
      setPhase("app");
    } catch (err) {
      setAuthError(err.message);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError("");
    const form = e.target;
    const name = form["reg-name"].value;
    const email = form["reg-email"].value;
    const password = form["reg-password"].value;
    try {
      await registerUser({ name, email, password });
      setUser(getCurrentUser());
      setObStep(1);
      setObAllergenSeverity({});
      setObCustomList([]);
      setObSensitivity("strict");
      setObAlert("strict_warning");
      setObDiet(new Set());
      setObMedical(new Set());
      setObEmergName("");
      setObEmergPhone("");
      setPhase("onboarding");
    } catch (err) {
      setAuthError(err.message);
    }
  };

  const handleLogout = () => {
    logoutUser();
    window.location.reload();
  };

  // ---------------------------------------------------------------------------
  // Onboarding handlers
  // ---------------------------------------------------------------------------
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
  };

  const onboardingPrev = () => {
    if (obStep > 1) setObStep((s) => s - 1);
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
    setUser(getCurrentUser());
    setPhase("app");
  };

  // ---------------------------------------------------------------------------
  // Profile modal handlers
  // ---------------------------------------------------------------------------
  const openProfileModal = () => {
    const u = getCurrentUser();
    if (!u) return;
    setProfileDiet(new Set(u.dietPreferences || []));
    setProfileMedical(new Set(u.medicalConditions || []));
    setProfileEmergName(u.emergencyContact?.name || "");
    setProfileEmergPhone(u.emergencyContact?.phone || "");
    setProfileOpen(true);
  };

  const saveProfileFromModal = () => {
    updateCurrentUser({
      dietPreferences: [...profileDiet],
      medicalConditions: [...profileMedical],
      emergencyContact: {
        name: profileEmergName.trim(),
        phone: profileEmergPhone.trim(),
        relation: "",
      },
    });
    setUser(getCurrentUser());
    setProfileOpen(false);
    showToast("✅ Profile saved!");
  };

  const clearScanHistoryUI = () => {
    if (confirm("Clear all scan history?")) {
      clearScanHistory();
      setUser(getCurrentUser());
    }
  };

  // ---------------------------------------------------------------------------
  // Admin panel handlers
  // ---------------------------------------------------------------------------
  const handleFooterBrandClick = () => {
    const f = footerClicksRef.current;
    f.count += 1;
    if (f.timer) clearTimeout(f.timer);
    f.timer = setTimeout(() => {
      f.count = 0;
    }, 2000);
    if (f.count >= 5) {
      f.count = 0;
      setAdminOpen(true);
      setAdminUnlocked(false);
      setAdminPw("");
      setAdminPwError("");
      setAdminApiKey(getApiKey());
      setAdminNewPw("");
    }
  };

  const tryAdminLogin = async () => {
    if (!adminPw) {
      setAdminPwError("Please enter the admin password.");
      return;
    }
    const valid = await verifyAdminPassword(adminPw);
    if (!valid) {
      setAdminPwError("Incorrect password.");
      return;
    }
    setAdminUnlocked(true);
    setAdminPwError("");
  };

  const saveAdminSettings = async () => {
    const apiKey = adminApiKey.trim();
    await persistAdminSettings({
      apiKey,
      adminPassword: adminPw || "aaharai_admin",
      newAdminPassword: adminNewPw.trim() || null,
    });
    setAdminOpen(false);
    showToast("✅ Admin settings saved! API key synced to server.");
  };

  // ---------------------------------------------------------------------------
  // Scanner / NLP handlers
  // ---------------------------------------------------------------------------
  const clearNlp = () => {
    setLastAnalysis(null);
    setRawOcrText(null);
    setNlpLoading(false);
    window.speechSynthesis.cancel();
  };

  const switchMode = (mode) => {
    setCurrentMode(mode);
    setUploadPreviewUrl("");
    clearNlp();
  };

  const startWebcam = () => {
    navigator.mediaDevices
      .getUserMedia({ video: true })
      .then((s) => {
        setStream(s);
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          videoRef.current.play();
        }
        setCamStarted(true);
      })
      .catch(() =>
        alert("Could not access camera. Please allow camera permissions."),
      );
  };

  const captureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const ctx = canvas.getContext("2d");
    video.pause();
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageDataURL = canvas.toDataURL("image/png");
    video.play();
    return imageDataURL;
  };

  const runAfterAnalysis = (analysis, raw) => {
    try {
      addToScanHistory(raw || ingredientText || "", analysis);
    } catch (e) {
      console.warn("Could not save to scan history:", e);
    }
    setLastAnalysis(analysis);
    setRawOcrText(raw);
    setNlpLoading(false);
  };

  const analyzeIngredientText = async () => {
    if (!ingredientText.trim()) {
      alert("Please enter or paste an ingredient list.");
      return;
    }
    setNlpLoading(true);
    setNlpLoadingMessage("Analyzing ingredients with AI (personalized for you)...");
    setNlpLoadingProgress(null);
    try {
      const analysis = await runAnalyzeIngredientText(ingredientText);
      runAfterAnalysis(analysis, null);
    } catch (err) {
      setNlpLoading(false);
      alert("Analysis failed: " + err.message);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setUploadPreviewUrl(ev.target.result);
    reader.readAsDataURL(file);
  };

  const analyzeUploadedImage = async () => {
    if (!uploadPreviewUrl) {
      alert("Please upload an image first.");
      return;
    }
    setNlpLoading(true);
    setNlpLoadingMessage(
      currentMode === "product"
        ? "Identifying product with AI vision..."
        : "Sending image to server for analysis...",
    );
    setNlpLoadingProgress(null);
    try {
      if (currentMode === "product") {
        const { analysis, rawText } = await runAnalyzeProductImage(uploadPreviewUrl);
        runAfterAnalysis(analysis, rawText);
      } else {
        const { analysis, rawText } = await runAnalyzeIngredientImage(
          uploadPreviewUrl,
          { onOcrProgress: (p) => setNlpLoadingProgress(p) },
        );
        runAfterAnalysis(analysis, rawText);
      }
    } catch (err) {
      setNlpLoading(false);
      alert("Analysis failed: " + err.message);
    }
  };

  const onCaptureClick = async () => {
    const imageDataURL = captureFrame();
    if (!imageDataURL) return;
    setNlpLoading(true);
    setNlpLoadingMessage(
      currentMode === "product"
        ? "Identifying product with AI vision..."
        : "Sending image to server for analysis...",
    );
    setNlpLoadingProgress(null);
    try {
      if (currentMode === "product") {
        const { analysis, rawText } = await runAnalyzeProductImage(imageDataURL);
        runAfterAnalysis(analysis, rawText);
      } else {
        const { analysis, rawText } = await runAnalyzeIngredientImage(
          imageDataURL,
          { onOcrProgress: (p) => setNlpLoadingProgress(p) },
        );
        runAfterAnalysis(analysis, rawText);
      }
    } catch (err) {
      setNlpLoading(false);
      alert("Analysis failed: " + err.message);
    }
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <>
      {/* ── Loading Screen (shows once on first visit) ── */}
      {!appReady && (
        <LoadingScreen onComplete={() => setAppReady(true)} />
      )}

      <div id="home" style={!appReady ? { visibility: "hidden" } : {}}>
      {/* ── Auth Phase ───────────────────────────────────────────────────── */}
      {phase === "auth" && (
        <AuthScreen
          setUser={setUser}
          authError={authError}
          successMessage=""
          setPhase={setPhase}
        />
      )}

      {/* ── Onboarding Phase ─────────────────────────────────────────────── */}
      {phase === "onboarding" && <Onboarding setPhase={setPhase} />}

      {/* ── App Phase ────────────────────────────────────────────────────── */}
      {phase === "app" && (
        <>
          <Navbar
            user={user}
            openProfileModal={openProfileModal}
            handleLogout={handleLogout}
          />

          <HeroSection />
          <Insights />
          <ScannerSection />
          <HowItWorks />
          <FormulaSection />
          <FoodSafetySection />
          <TeamSection />

          <Footer handleFooterBrandClick={handleFooterBrandClick} />
          <Chatbot />
        </>
      )}

      {/* ── Profile Modal (rendered outside phase blocks so it can overlay) */}
      {profileOpen && user && (
        <ProfileModal
          user={user}
          profileDiet={profileDiet}
          setProfileDiet={setProfileDiet}
          profileMedical={profileMedical}
          setProfileMedical={setProfileMedical}
          profileEmergName={profileEmergName}
          setProfileEmergName={setProfileEmergName}
          profileEmergPhone={profileEmergPhone}
          setProfileEmergPhone={setProfileEmergPhone}
          saveProfileFromModal={saveProfileFromModal}
          setProfileOpen={setProfileOpen}
          clearScanHistoryUI={clearScanHistoryUI}
          deleteAccount={deleteAccount}
          openAnalysisReport={() => {
            setProfileOpen(false);
            setReportOpen(true);
          }}
        />
      )}

      {/* ── Analysis Report Modal ── */}
      {reportOpen && user && (
        <AnalysisReportModal
          user={user}
          onClose={() => setReportOpen(false)}
        />
      )}

      {/* ── Admin Panel (rendered outside phase blocks so it can overlay) ── */}
      {adminOpen && (
        <AdminPanel
          adminUnlocked={adminUnlocked}
          adminPw={adminPw}
          setAdminPw={setAdminPw}
          adminPwError={adminPwError}
          tryAdminLogin={tryAdminLogin}
          adminApiKey={adminApiKey}
          setAdminApiKey={setAdminApiKey}
          apiKeyVisible={apiKeyVisible}
          setApiKeyVisible={setApiKeyVisible}
          adminNewPw={adminNewPw}
          setAdminNewPw={setAdminNewPw}
          saveAdminSettings={saveAdminSettings}
          setAdminOpen={setAdminOpen}
          setAdminUnlocked={setAdminUnlocked}
        />
      )}
    </div>
    </>
  );
}
