// ============================================================
// AAHAR-AI — ML Classifier Integration Module
// Connects to the Python ML prediction server for trained
// multi-label allergen detection from ingredient text.
//
// Pipeline position: DB Lookup → ML MODEL → Keywords → Gemini AI
// ============================================================

const ML_SERVER_URL = 'http://localhost:5050';
const ML_TIMEOUT_MS = 5000; // 5 second timeout

let mlServerAvailable = null; // cached status

/**
 * Check if the ML prediction server is running
 * @returns {Promise<boolean>}
 */
async function isMLServerAvailable() {
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 2000);

        const response = await fetch(`${ML_SERVER_URL}/health`, {
            signal: controller.signal
        });
        clearTimeout(timeout);

        if (response.ok) {
            const data = await response.json();
            mlServerAvailable = data.model_loaded === true;
            return mlServerAvailable;
        }
        mlServerAvailable = false;
        return false;
    } catch (e) {
        mlServerAvailable = false;
        return false;
    }
}

/**
 * Predict allergens from ingredient text using the trained ML model.
 *
 * @param {string} ingredientText - Raw ingredient text
 * @param {number} threshold - Confidence threshold (0.0-1.0), default 0.5
 * @returns {Promise<Object|null>} - Prediction result or null if ML server unavailable
 *
 * Returns: {
 *   predictions: { milk: 0.95, eggs: 0.12, ... },
 *   detected: [{ name, key, confidence, risk, source }],
 *   model_version: "...",
 *   threshold: 0.5
 * }
 */
async function predictWithML(ingredientText, threshold = 0.5) {
    // Quick check: if we know server is down, skip
    if (mlServerAvailable === false) {
        // Re-check every 60 seconds
        if (!predictWithML._lastCheck || Date.now() - predictWithML._lastCheck > 60000) {
            predictWithML._lastCheck = Date.now();
            const available = await isMLServerAvailable();
            if (!available) return null;
        } else {
            return null;
        }
    }

    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), ML_TIMEOUT_MS);

        const response = await fetch(`${ML_SERVER_URL}/predict`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: ingredientText, threshold }),
            signal: controller.signal
        });

        clearTimeout(timeout);

        if (!response.ok) {
            console.warn('ML prediction failed:', response.status);
            return null;
        }

        const result = await response.json();
        mlServerAvailable = true;
        return result;
    } catch (err) {
        console.warn('ML server unreachable:', err.message);
        mlServerAvailable = false;
        return null;
    }
}

/**
 * Convert ML predictions to the allergen format used by the rest of the pipeline.
 * This maps ML output to the same structure as allergenMapper.js results.
 *
 * @param {Object} mlResult - Output from predictWithML()
 * @returns {Object[]} - Allergen results compatible with riskEvaluator.js
 */
function mlResultToAllergenFormat(mlResult) {
    if (!mlResult || !mlResult.detected) return [];

    const ICON_MAP = {
        'Milk / Dairy': '🥛',
        'Eggs': '🥚',
        'Peanuts': '🥜',
        'Tree Nuts': '🌰',
        'Wheat / Gluten': '🌾',
        'Soy': '🫘',
        'Fish': '🐟',
        'Shellfish': '🦐',
        'Sesame': '⚪'
    };

    return mlResult.detected.map(d => ({
        ingredient: `ML-detected: ${d.key}`,
        allergen: d.name,
        icon: ICON_MAP[d.name] || '🤖',
        confidence: d.confidence,
        risk: d.risk,
        source: 'ml_model'
    }));
}

module.exports = {
    isMLServerAvailable,
    predictWithML,
    mlResultToAllergenFormat
};
