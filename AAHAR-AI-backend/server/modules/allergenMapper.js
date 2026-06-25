// ============================================================
// AAHAR-AI — Allergen Mapping Engine (PostgreSQL)
// 4-Strategy Pipeline: DB → ML Model → Keywords → Gemini AI
// ============================================================
const { pool } = require('../db/db');
const { predictWithML, mlResultToAllergenFormat } = require('./mlClassifier');

// Gemini API URL builder
function getGeminiUrl(apiKey) {
    return `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
}

/**
 * Map ingredients to allergens using a 4-strategy pipeline:
 * 1. Database ingredient_allergens table lookup
 * 2. Trained ML Model (TF-IDF + Neural Network) — runs on full text
 * 3. Keyword matching against allergen keywords
 * 4. Gemini AI fallback for unmapped unknowns
 *
 * @param {string[]} ingredients - normalized ingredient list
 * @param {string} apiKey - Gemini API key (optional, for AI fallback)
 * @returns {Promise<Object[]>} - allergen results
 */
async function mapAllergens(ingredients, apiKey) {
    const results = [];
    const unmapped = [];

    // Load all allergens with keywords
    const { rows: allergens } = await pool.query('SELECT * FROM allergens');

    for (const ingredient of ingredients) {
        const normalized = ingredient.toLowerCase().trim();
        let matched = false;

        // Strategy 1: Check ingredient_allergens DB table
        const { rows: dbMapping } = await pool.query(`
            SELECT ia.*, a.name as allergen_name, a.icon
            FROM ingredient_allergens ia
            JOIN ingredients i ON ia.ingredient_id = i.id
            JOIN allergens a ON ia.allergen_id = a.id
            WHERE i.normalized_name = $1
        `, [normalized]);

        if (dbMapping.length > 0) {
            for (const m of dbMapping) {
                results.push({
                    ingredient: ingredient,
                    allergen: m.allergen_name,
                    icon: m.icon,
                    confidence: m.confidence_score,
                    risk: m.risk_level,
                    source: 'database'
                });
            }
            matched = true;
        }

        // Strategy 3: Keyword matching against allergen keywords
        if (!matched) {
            for (const allergen of allergens) {
                const keywords = JSON.parse(allergen.keywords || '[]');
                for (const kw of keywords) {
                    if (normalized.includes(kw) || kw.includes(normalized)) {
                        results.push({
                            ingredient: ingredient,
                            allergen: allergen.name,
                            icon: allergen.icon,
                            confidence: 0.7,
                            risk: 'likely',
                            source: 'keyword'
                        });
                        matched = true;
                        break;
                    }
                }
                if (matched) break;
            }
        }

        if (!matched) {
            unmapped.push(ingredient);
        }
    }

    // Strategy 2: ML Model — runs on the FULL ingredient text for holistic detection
    // This catches allergens that individual ingredient tokenization might miss
    const fullText = ingredients.join(', ');
    try {
        const mlResult = await predictWithML(fullText);
        if (mlResult && mlResult.detected && mlResult.detected.length > 0) {
            const mlAllergens = mlResultToAllergenFormat(mlResult);
            // Add ML detections that weren't already found by DB lookup
            const existingAllergens = new Set(results.map(r => r.allergen.toLowerCase()));
            for (const mlA of mlAllergens) {
                if (!existingAllergens.has(mlA.allergen.toLowerCase())) {
                    results.push(mlA);
                    existingAllergens.add(mlA.allergen.toLowerCase());
                }
            }
        }
    } catch (mlErr) {
        console.warn('ML prediction skipped:', mlErr.message);
    }

    // Strategy 4: Gemini AI fallback for unmapped ingredients
    if (unmapped.length > 0 && apiKey) {
        try {
            const aiResults = await geminiAllergenFallback(unmapped, apiKey);
            results.push(...aiResults);

            // ── LEARNING: Save Gemini's answers to learning queue ──
            // These are UNVERIFIED — they'll only be used for retraining
            // after user feedback confirms them via the Adaptive Engine.
            if (aiResults.length > 0) {
                const fullIngredientText = ingredients.join(', ');
                await saveToLearningQueue(aiResults, fullIngredientText);
            }
        } catch (err) {
            console.warn('AI fallback failed:', err.message);
        }
    }

    return results;
}

/**
 * Save Gemini-identified ingredient-allergen mappings to the learning queue.
 * Uses ON CONFLICT DO NOTHING to deduplicate — same ingredient+allergen pair is saved only once.
 * Entries start as unverified and require user feedback validation before retraining.
 */
async function saveToLearningQueue(aiResults, fullIngredientText) {
    try {
        for (const result of aiResults) {
            if (result.ingredient && result.allergen && result.confidence >= 0.5) {
                await pool.query(`
                    INSERT INTO ml_learning_queue 
                        (ingredient_text, ingredient_name, allergen_name, gemini_confidence, risk_level, source)
                    VALUES ($1, $2, $3, $4, $5, 'gemini')
                    ON CONFLICT (ingredient_name, allergen_name) DO NOTHING
                `, [
                    fullIngredientText,
                    result.ingredient.toLowerCase().trim(),
                    result.allergen.toLowerCase().trim(),
                    result.confidence,
                    result.risk || 'possible'
                ]);
            }
        }
    } catch (err) {
        // Non-critical: don't break the scan if learning queue save fails
        console.warn('Learning queue save failed:', err.message);
    }
}

/**
 * Use Gemini AI to classify unmapped ingredients
 */
async function geminiAllergenFallback(ingredients, apiKey) {
    const prompt = `As a food allergen expert, analyze these ingredients and identify any allergen associations.
Ingredients: ${ingredients.join(', ')}

For each ingredient that may be or contain an allergen, respond with JSON array:
[{"ingredient": "name", "allergen": "Big 9 allergen name or Other", "confidence": 0.0-1.0, "risk": "definite|likely|possible", "explanation": "brief reason"}]

If an ingredient has NO allergen association, don't include it.
Respond ONLY with the JSON array, no markdown.`;

    const response = await fetch(getGeminiUrl(apiKey), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.1, maxOutputTokens: 1024 }
        })
    });

    if (!response.ok) return [];

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return [];

    const cleaned = rawText.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    const parsed = JSON.parse(cleaned);

    return (Array.isArray(parsed) ? parsed : []).map(r => ({
        ingredient: r.ingredient,
        allergen: r.allergen,
        icon: '🤖',
        confidence: r.confidence || 0.5,
        risk: r.risk || 'possible',
        source: 'ai'
    }));
}

module.exports = { mapAllergens };
