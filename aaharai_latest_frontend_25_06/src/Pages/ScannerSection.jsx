import React, { useRef, useState, useEffect } from "react";
import {
  runAnalyzeIngredientText,
  runAnalyzeIngredientImage,
  runAnalyzeProductImage,
} from "../nlpAnalyzer.js";
import { addToScanHistory } from "../authLogic.js";
import NlpResultsPanel from "../NlpResultsPanel";
import "./ScannerSection.css";

const ScannerSection = () => {
  const [currentMode, setCurrentMode] = useState("product");
  const [viewMethod, setViewMethod] = useState("camera"); // "camera" or "upload"
  const [uploadPreviewUrl, setUploadPreviewUrl] = useState("");
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState(""); // Freezes captured camera frame
  const [lastAnalysis, setLastAnalysis] = useState(null);
  const [rawOcrText, setRawOcrText] = useState(null);
  const [nlpLoading, setNlpLoading] = useState(false);
  const [nlpLoadingMessage, setNlpLoadingMessage] = useState("");
  const [nlpLoadingProgress, setNlpLoadingProgress] = useState(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [camStarted, setCamStarted] = useState(false);
  const [ingredientText, setIngredientText] = useState("");
  const [stream, setStream] = useState(null);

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

  const stopWebcam = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    setCamStarted(false);
    setStream(null);
  };

  const captureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const ctx = canvas.getContext("2d");

    // Set matching aspect dimensions
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageDataURL = canvas.toDataURL("image/png");
    return imageDataURL;
  };

  const switchMode = (mode) => {
    setCurrentMode(mode);
    clearActiveImage();
    clearNlp();
  };

  const clearActiveImage = () => {
    setUploadPreviewUrl("");
    setCapturedPreviewUrl("");
    clearNlp();
    const el = document.getElementById("image-upload-input");
    if (el) el.value = "";
  };

  const clearNlp = () => {
    setLastAnalysis(null);
    setRawOcrText(null);
    setNlpLoading(false);
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  };

  const onCaptureClick = () => {
    const imageDataURL = captureFrame();
    if (!imageDataURL) return;
    setCapturedPreviewUrl(imageDataURL);
    stopWebcam(); // Turn off camera stream to conserve resources while previewing
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setUploadPreviewUrl(ev.target.result);
    reader.readAsDataURL(file);
  };

  const executeImageAnalysis = async (targetImageUrl) => {
    if (!targetImageUrl) {
      alert("No image target found for analysis.");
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
        const { analysis, rawText } =
          await runAnalyzeProductImage(targetImageUrl);
        runAfterAnalysis(analysis, rawText);
      } else {
        const { analysis, rawText } = await runAnalyzeIngredientImage(
          targetImageUrl,
          { onOcrProgress: (p) => setNlpLoadingProgress(p) },
        );
        runAfterAnalysis(analysis, rawText);
      }
    } catch (err) {
      setNlpLoading(false);
      alert("Analysis failed: " + err.message);
    }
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
    setNlpLoadingMessage(
      "Analyzing ingredients with AI (personalized for you)...",
    );
    setNlpLoadingProgress(null);
    try {
      const analysis = await runAnalyzeIngredientText(ingredientText);
      runAfterAnalysis(analysis, null);
    } catch (err) {
      setNlpLoading(false);
      alert("Analysis failed: " + err.message);
    }
  };

   useEffect(() => {
    const elements = document.querySelectorAll("[data-animate]");

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          entry.target.classList.add("visible");

          // Animate only once
          observer.unobserve(entry.target);
        });
      },
      {
        threshold: 0.15,
        rootMargin: "0px 0px -80px 0px",
      }
    );

    elements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return (
    <div className="sg-scanner-wrapper">
      <section className="sg-section sg-section-scanner" id="scanner">
        <div className="sg-container unique-split-layout">
          {/* Left Column: Navigation Controls */}
          <div className="scanner-control-panel">
            <div className="sg-section-header" data-animate="fade-up">
              <div className="sg-section-tag" >The Scanner</div>
              <h2 className="sg-section-title">
                Scan. Analyze.
                <br />
                <span className="sg-gradient-text">Eat. Safe.</span>
              </h2>
            </div>

            <div className="sg-mode-tabs" data-animate="fade-up" data-delay="100">
              <button
                type="button"
                className={`sg-mode-tab ${currentMode === "product" ? "active" : ""}`}
                onClick={() => switchMode("product")}
              >
                <span className="tab-icon">📦</span> Product Image
              </button>
              <button
                type="button"
                className={`sg-mode-tab ${currentMode === "ocr" ? "active" : ""}`}
                onClick={() => switchMode("ocr")}
              >
                <span className="tab-icon">🏷️</span> Read Ingredients
              </button>
              <button
                type="button"
                className={`sg-mode-tab ${currentMode === "text" ? "active" : ""}`}
                onClick={() => switchMode("text")}
              >
                <span className="tab-icon">⌨️</span> Type It
              </button>
            </div>

            <div className="scanner-meta-card" data-animate="fade-up" data-delay="100">
              <h4>Scanner Mode Info</h4>
              <p className="sg-scanner-instruction">
                {currentMode === "text"
                  ? "Paste or type your ingredient list below and click Analyze!"
                  : currentMode === "product"
                    ? "Take a photo of the product or its packaging — our AI will identify it instantly!"
                    : "Point at the ingredient label on the package and capture a clear image."}
              </p>
            </div>
          </div>

          {/* Right Column: Interactive Workspace Panel */}
          <div className="scanner-workspace-panel" data-animate="fade-up" data-delay="300">
            <div className="sg-scanner-card">
              {/* Segmented Toggle Control (Hidden if "Type It" is active or if an image is currently captured/uploaded) */}
              {currentMode !== "text" &&
                !capturedPreviewUrl &&
                !uploadPreviewUrl && (
                  <div className="sg-view-toggle">
                    <button
                      type="button"
                      className={`toggle-btn ${viewMethod === "camera" ? "active" : ""}`}
                      onClick={() => setViewMethod("camera")}
                    >
                      Use Camera
                    </button>
                    <button
                      type="button"
                      className={`toggle-btn ${viewMethod === "upload" ? "active" : ""}`}
                      onClick={() => setViewMethod("upload")}
                    >
                      Upload File
                    </button>
                  </div>
                )}

              {/* CAMERA WORKSPACE VIEW */}
              {currentMode !== "text" && viewMethod === "camera" && (
                <div className="sg-camera-container animate-fade-in">
                  {!capturedPreviewUrl ? (
                    /* Active Stream Window */
                    <>
                      <div className="sg-camera-area">
                        <video ref={videoRef} id="video" autoPlay playsInline />
                        <canvas
                          ref={canvasRef}
                          id="canvas"
                          style={{ display: "none" }}
                        />

                        <div className="sg-camera-overlay">
                          <div className="sg-camera-corner sg-corner-tl"></div>
                          <div className="sg-camera-corner sg-corner-tr"></div>
                          <div className="sg-camera-corner sg-corner-bl"></div>
                          <div className="sg-camera-corner sg-corner-br"></div>
                        </div>
                      </div>

                      <div className="sg-camera-buttons">
                        {!camStarted ? (
                          <button
                            type="button"
                            className="sg-btn sg-btn-primary sg-btn-lg"
                            onClick={startWebcam}
                          >
                            ▶ Start Camera
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="sg-btn sg-btn-capture"
                            onClick={onCaptureClick}
                          >
                            {currentMode === "product"
                              ? "📸 Capture Product"
                              : "🏷️ Freeze & Capture Label"}
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    /* Captured Image Preview Frame Mode */
                    <div className="sg-upload-preview animate-fade-in">
                      <div className="preview-container-wrapper">
                        <img
                          id="camera-preview-img"
                          alt="Captured workspace frame"
                          src={capturedPreviewUrl}
                        />
                        <div className="preview-badge">Snapshot Captured</div>
                      </div>
                      <div className="sg-upload-actions">
                        <button
                          type="button"
                          className="sg-btn sg-btn-analyze"
                          onClick={() =>
                            executeImageAnalysis(capturedPreviewUrl)
                          }
                        >
                          🔬 Analyze Captured Snapshot
                        </button>
                        <button
                          type="button"
                          className="sg-upload-remove"
                          onClick={clearActiveImage}
                        >
                          ✕ Remove Image
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* UPLOAD WORKSPACE VIEW */}
              {currentMode !== "text" && viewMethod === "upload" && (
                <div className="sg-upload-area animate-fade-in">
                  {!uploadPreviewUrl ? (
                    /* Dropzone File Target Area */
                    <label
                      className="sg-upload-dropzone"
                      htmlFor="image-upload-input"
                    >
                      <span className="dropzone-icon">☁️</span>
                      <span className="dropzone-text">
                        Drag & drop or click to browse
                      </span>
                      <span className="dropzone-subtext">
                        Supports PNG, JPG, or WEBP formats
                      </span>
                      <input
                        type="file"
                        id="image-upload-input"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={handleImageUpload}
                      />
                    </label>
                  ) : (
                    /* Uploaded Preview Mode */
                    <div className="sg-upload-preview animate-fade-in">
                      <div className="preview-container-wrapper">
                        <img
                          id="upload-preview-img"
                          alt="Uploaded preview"
                          src={uploadPreviewUrl}
                        />
                        <div className="preview-badge file-badge">
                          File Uploaded
                        </div>
                      </div>
                      <div className="sg-upload-actions">
                        <button
                          type="button"
                          className="sg-btn sg-btn-analyze"
                          onClick={() => executeImageAnalysis(uploadPreviewUrl)}
                        >
                          🔬 Analyze Uploaded Image
                        </button>
                        <button
                          type="button"
                          className="sg-upload-remove"
                          onClick={clearActiveImage}
                        >
                          ✕ Remove Image
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* MANUAL TEXT FIELD INPUT LAYER */}
              {currentMode === "text" && (
                <div className="sg-text-input-area visible">
                  <textarea
                    id="ingredient-textarea"
                    className="sg-textarea"
                    value={ingredientText}
                    onChange={(e) => setIngredientText(e.target.value)}
                    placeholder="Paste or type your ingredient list here...\n\nExample: Wheat flour, sugar, palm oil, whey powder, soy lecithin."
                  />
                  <button
                    type="button"
                    className="sg-btn sg-btn-primary sg-btn-lg"
                    onClick={analyzeIngredientText}
                  >
                    🔬 Analyze Ingredients
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Global Data Pipeline Viewport */}
        <div className="sg-container panel-results-container">
          <NlpResultsPanel
            mode={nlpLoading ? "loading" : "results"}
            analysis={
              nlpLoading
                ? { message: nlpLoadingMessage, progress: nlpLoadingProgress }
                : lastAnalysis
            }
            rawText={rawOcrText}
            onClear={clearNlp}
          />
        </div>
      </section>
    </div>
  );
};

export default ScannerSection;
