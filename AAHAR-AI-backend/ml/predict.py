"""
AAHAR-AI — ML Prediction Server
Lightweight Flask API that loads the trained model and serves predictions.
Called by the Node.js backend for ML-based allergen detection.

Usage:
    python3 predict.py
    
Endpoints:
    POST /predict  →  { "text": "wheat flour, sugar, milk powder..." }
    Returns:        →  { "predictions": { "milk": 0.95, "wheat": 0.88, ... }, "detected": [...] }
    
    GET /health    →  { "status": "ok", "model_loaded": true }
"""

import os
import sys
import json
import joblib
import numpy as np
from http.server import HTTPServer, BaseHTTPRequestHandler

# ═══════════════════════════════════════════════════════════════
# LOAD MODEL
# ═══════════════════════════════════════════════════════════════

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(SCRIPT_DIR, 'model')

ALLERGEN_LABELS = [
    'milk', 'eggs', 'peanuts', 'tree_nuts', 'wheat',
    'soy', 'fish', 'shellfish', 'sesame'
]

# Display names for output
LABEL_DISPLAY = {
    'milk': 'Milk / Dairy',
    'eggs': 'Eggs',
    'peanuts': 'Peanuts',
    'tree_nuts': 'Tree Nuts',
    'wheat': 'Wheat / Gluten',
    'soy': 'Soy',
    'fish': 'Fish',
    'shellfish': 'Shellfish',
    'sesame': 'Sesame'
}

print("Loading ML model...")
try:
    model = joblib.load(os.path.join(MODEL_DIR, 'allergen_classifier.joblib'))
    vectorizer = joblib.load(os.path.join(MODEL_DIR, 'tfidf_vectorizer.joblib'))
    
    # Load metadata for info
    with open(os.path.join(MODEL_DIR, 'model_metadata.json'), 'r') as f:
        metadata = json.load(f)
    
    MODEL_LOADED = True
    print(f"✅ Model loaded successfully!")
    print(f"   Architecture: {metadata.get('architecture', 'unknown')}")
    print(f"   Macro F1: {metadata.get('overall_metrics', {}).get('macro_f1', 'N/A')}")
except Exception as e:
    print(f"❌ Failed to load model: {e}")
    MODEL_LOADED = False
    model = None
    vectorizer = None
    metadata = {}


def predict_allergens(text, threshold=0.5):
    """
    Predict allergens from ingredient text.
    
    Args:
        text: Raw ingredient text string
        threshold: Confidence threshold for detection (0.0-1.0)
    
    Returns:
        dict with predictions and detected allergens
    """
    if not MODEL_LOADED:
        return {'error': 'Model not loaded', 'predictions': {}, 'detected': []}
    
    # Vectorize
    X = vectorizer.transform([text.lower().strip()])
    
    # Get binary predictions
    pred = model.predict(X)[0]
    
    # Get probability estimates from each sub-estimator
    probabilities = {}
    for j, estimator in enumerate(model.estimators_):
        proba = estimator.predict_proba(X)[0]
        label = ALLERGEN_LABELS[j]
        # Binary classifier: probability of class 1
        if len(proba) > 1:
            probabilities[label] = round(float(proba[1]), 4)
        else:
            probabilities[label] = round(float(proba[0]), 4) if pred[j] == 1 else 0.0
    
    # Build detected list (above threshold)
    detected = []
    for label in ALLERGEN_LABELS:
        prob = probabilities.get(label, 0)
        if pred[ALLERGEN_LABELS.index(label)] == 1 or prob >= threshold:
            detected.append({
                'name': LABEL_DISPLAY.get(label, label),
                'key': label,
                'confidence': prob,
                'risk': 'definite' if prob >= 0.85 else 'likely' if prob >= 0.6 else 'possible',
                'source': 'ml_model'
            })
    
    # Sort by confidence descending
    detected.sort(key=lambda x: x['confidence'], reverse=True)
    
    return {
        'predictions': probabilities,
        'detected': detected,
        'model_version': metadata.get('trained_at', 'unknown'),
        'threshold': threshold
    }


# ═══════════════════════════════════════════════════════════════
# HTTP SERVER
# ═══════════════════════════════════════════════════════════════

ML_PORT = 5050

class MLHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path == '/predict':
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            
            try:
                data = json.loads(body)
                text = data.get('text', '')
                threshold = data.get('threshold', 0.5)
                
                if not text:
                    self._respond(400, {'error': 'No text provided'})
                    return
                
                result = predict_allergens(text, threshold)
                self._respond(200, result)
                
            except json.JSONDecodeError:
                self._respond(400, {'error': 'Invalid JSON'})
            except Exception as e:
                self._respond(500, {'error': str(e)})
        else:
            self._respond(404, {'error': 'Not found'})
    
    def do_GET(self):
        if self.path == '/health':
            self._respond(200, {
                'status': 'ok',
                'model_loaded': MODEL_LOADED,
                'model_type': metadata.get('model_type', 'unknown'),
                'macro_f1': metadata.get('overall_metrics', {}).get('macro_f1', None),
                'labels': ALLERGEN_LABELS
            })
        else:
            self._respond(404, {'error': 'Not found'})
    
    def _respond(self, status, data):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode('utf-8'))
    
    def log_message(self, format, *args):
        # Suppress default logging for cleaner output
        pass


if __name__ == '__main__':
    if not MODEL_LOADED:
        print("\n⚠️  Model not found. Run 'python3 train_model.py' first.")
        sys.exit(1)
    
    # Quick self-test
    print("\n🧪 Quick self-test:")
    test = predict_allergens("wheat flour, sugar, palm oil, milk powder, soy lecithin, salt")
    for d in test['detected']:
        print(f"   {d['name']:20s} → {d['confidence']:.0%} ({d['risk']})")
    
    print(f"\n🚀 ML Prediction Server starting on http://localhost:{ML_PORT}")
    print(f"   POST /predict  — Predict allergens from text")
    print(f"   GET  /health   — Health check\n")
    
    server = HTTPServer(('localhost', ML_PORT), MLHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n🛑 ML Server stopped.")
        server.server_close()
