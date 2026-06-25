// ============================================================
// AAHAR-AI — Adaptive Allergy Intelligence Engine (PostgreSQL)
// Dynamic allergen learning, closed-loop feedback, discovery
// ============================================================
const { pool } = require('../db/db');

const COMMON_ALLERGENS = ['dairy', 'nuts', 'gluten', 'soy', 'eggs', 'shellfish', 'wheat', 'peanuts', 'tree nuts'];

// ══════════════════════════════════════════════════════════════
// STEP 1: PROFILE VALIDATION — determine operating mode
// ══════════════════════════════════════════════════════════════
async function validateProfile(userProfile) {
    const knownAllergies = (userProfile.allergies || []).filter(a => a.allergen || a.name);
    const hasKnown = knownAllergies.length > 0;

    // Load suspected allergies from DB
    const suspected = await getSuspectedAllergies(userProfile.userId || userProfile.name || 'anonymous');

    return {
        mode: hasKnown ? 'KNOWN_ALLERGY' : (suspected.length > 0 ? 'ADAPTIVE' : 'GENERAL_SAFETY'),
        knownAllergies,
        suspectedAllergies: suspected
    };
}

// ══════════════════════════════════════════════════════════════
// STEP 2: GENERAL SAFETY MODE — warn about all common allergens
// ══════════════════════════════════════════════════════════════
function generalSafetyCheck(detectedAllergens) {
    const commonFound = [];
    for (const detected of detectedAllergens) {
        const name = (detected.name || detected.allergen || '').toLowerCase();
        for (const common of COMMON_ALLERGENS) {
            if (name.includes(common) || common.includes(name)) {
                commonFound.push(name);
                break;
            }
        }
    }

    if (commonFound.length === 0) return null;

    return {
        type: 'general_safety',
        warning: `⚠️ This product contains common allergens: ${[...new Set(commonFound)].join(', ')}. Since your allergy profile is not defined, consume cautiously.`,
        allergens: [...new Set(commonFound)],
        riskLevel: 'CAUTION'
    };
}

// ══════════════════════════════════════════════════════════════
// STEP 3: PERSONALIZED RISK EVALUATION — adaptive scoring
// ══════════════════════════════════════════════════════════════
function personalizedRiskEvaluation(detectedAllergens, profileResult) {
    const risks = [];
    const knownMap = {};
    const suspectedMap = {};

    for (const a of profileResult.knownAllergies) {
        knownMap[(a.allergen || a.name || '').toLowerCase()] = a;
    }
    for (const s of profileResult.suspectedAllergies) {
        suspectedMap[s.allergen_name.toLowerCase()] = s;
    }

    for (const detected of detectedAllergens) {
        const name = (detected.name || detected.allergen || '').toLowerCase();
        const confidence = detected.confidence || 0.7;
        let riskScore;
        let category;

        if (knownMap[name]) {
            // Known allergy: confidence × severity
            const sevWeight = { high: 1.0, medium: 0.6, low: 0.3 }[knownMap[name].severity || 'medium'];
            riskScore = confidence * sevWeight;
            category = 'known';
        } else if (suspectedMap[name]) {
            // Suspected: confidence × suspicion_confidence
            riskScore = confidence * suspectedMap[name].confidence;
            category = 'suspected';
        } else {
            // Unknown: confidence × 0.3 baseline
            riskScore = confidence * 0.3;
            category = 'unknown';
        }

        // Classify
        let status;
        if (riskScore > 0.7) status = 'UNSAFE';
        else if (riskScore >= 0.4) status = 'CAUTION';
        else status = 'SAFE';

        risks.push({
            allergen: name,
            confidence,
            riskScore: Math.round(riskScore * 100) / 100,
            status,
            category,
            suspicionConfidence: suspectedMap[name]?.confidence || null,
            triggers: detected.triggers || []
        });
    }

    // Overall risk = max of individual risks
    const maxRisk = risks.length > 0 ? Math.max(...risks.map(r => r.riskScore)) : 0;
    let overallStatus;
    if (maxRisk > 0.7) overallStatus = 'UNSAFE';
    else if (maxRisk >= 0.4) overallStatus = 'CAUTION';
    else overallStatus = 'SAFE';

    return {
        overallScore: Math.round(maxRisk * 100) / 100,
        overallStatus,
        risks
    };
}

// ══════════════════════════════════════════════════════════════
// STEP 4: FEEDBACK PROCESSING — closed-loop learning
// ══════════════════════════════════════════════════════════════
async function processFeedback(userId, feedbackType, allergensPresent, productName, ingredientText, scanId) {
    // Save feedback record
    await pool.query(`
        INSERT INTO scan_feedback (user_id, scan_id, feedback_type, allergens_present, product_name, ingredient_text)
        VALUES ($1, $2, $3, $4, $5, $6)
    `, [userId, scanId || null, feedbackType, JSON.stringify(allergensPresent), productName || '', ingredientText || '']);

    // Update suspected allergies for each allergen present
    for (const allergen of allergensPresent) {
        const name = (typeof allergen === 'string' ? allergen : allergen.name || allergen.allergen || '').toLowerCase();
        if (!name) continue;

        // Check existing suspected allergy
        const { rows } = await pool.query(
            'SELECT * FROM suspected_allergies WHERE user_id = $1 AND allergen_name = $2',
            [userId, name]
        );
        const existing = rows[0];

        if (feedbackType === 'discomfort') {
            if (existing) {
                const newNeg = existing.negative_count + 1;
                const newConf = calculateConfidence(newNeg, existing.positive_count);
                const newTrend = newConf > existing.confidence ? 'increasing' : 'stable';
                const newStatus = getStatus(newConf, newNeg);
                await pool.query(`
                    UPDATE suspected_allergies 
                    SET negative_count = $1, confidence = $2, trend = $3, status = $4, updated_at = NOW()
                    WHERE user_id = $5 AND allergen_name = $6
                `, [newNeg, newConf, newTrend, newStatus, userId, name]);
            } else {
                await pool.query(`
                    INSERT INTO suspected_allergies (user_id, allergen_name, confidence, negative_count, positive_count, trend, status)
                    VALUES ($1, $2, $3, $4, $5, $6, $7)
                `, [userId, name, 0.2, 1, 0, 'increasing', 'monitoring']);
            }
        } else if (feedbackType === 'safe') {
            if (existing) {
                const newPos = existing.positive_count + 1;
                const newConf = calculateConfidence(existing.negative_count, newPos);
                const newTrend = newConf < existing.confidence ? 'decreasing' : 'stable';
                const newStatus = getStatus(newConf, existing.negative_count);
                await pool.query(`
                    UPDATE suspected_allergies 
                    SET positive_count = $1, confidence = $2, trend = $3, status = $4, updated_at = NOW()
                    WHERE user_id = $5 AND allergen_name = $6
                `, [newPos, newConf, newTrend, newStatus, userId, name]);
            }
            // If "safe" and no existing record → do nothing (no suspicion to reduce)
        }
    }

    // ── VERIFIED LEARNING: Cross-reference feedback with learning queue ──
    // This validates or rejects Gemini's ingredient-allergen mappings
    // based on real user health outcomes.
    await validateLearningQueue(feedbackType, allergensPresent, ingredientText);
}

// ══════════════════════════════════════════════════════════════
// STEP 4B: VERIFIED LEARNING — validate Gemini's mappings
// via user feedback (Knowledge Distillation validation layer)
// ══════════════════════════════════════════════════════════════

/**
 * Cross-reference user feedback with the ML learning queue.
 *
 * Logic:
 *   - "discomfort" feedback: If allergens in this product match a learning
 *     queue entry, that's a CONFIRMATION (Gemini was right).
 *   - "safe" feedback: If allergens Gemini flagged are in this product but
 *     user felt safe, that's a REJECTION (Gemini may have been wrong).
 *
 * Verification thresholds:
 *   - 2+ confirmations → verified = 1 (approved for retraining)
 *   - 3+ rejections with 0 confirmations → rejected = 1 (Gemini was wrong)
 */
async function validateLearningQueue(feedbackType, allergensPresent, ingredientText) {
    try {
        // Get allergen names from the feedback
        const allergenNames = allergensPresent
            .map(a => (typeof a === 'string' ? a : a.name || a.allergen || '').toLowerCase())
            .filter(n => n.length > 0);

        if (allergenNames.length === 0) return;

        // Find learning queue entries that match these allergens
        const placeholders = allergenNames.map((_, i) => `$${i + 1}`).join(',');
        const { rows: queueEntries } = await pool.query(`
            SELECT * FROM ml_learning_queue 
            WHERE allergen_name IN (${placeholders}) 
            AND rejected = 0 AND used_in_training = 0
        `, allergenNames);

        for (const entry of queueEntries) {
            if (feedbackType === 'discomfort') {
                // User felt discomfort + this allergen was in the product
                // → Gemini's identification is CONFIRMED
                const newConfirmations = entry.confirmation_count + 1;
                const shouldVerify = newConfirmations >= 2; // Require 2+ confirmations

                await pool.query(`
                    UPDATE ml_learning_queue 
                    SET confirmation_count = $1, 
                        verified = $2,
                        updated_at = NOW()
                    WHERE id = $3
                `, [newConfirmations, shouldVerify ? 1 : 0, entry.id]);

                if (shouldVerify) {
                    console.log(`✅ ML Learning: Verified "${entry.ingredient_name}" → ${entry.allergen_name} (${newConfirmations} confirmations)`);

                    // ── DATABASE OVERRIDE: Instantly promote to production DB ──
                    // This gives live-demo "self-learning" capability:
                    // scan → report discomfort → re-scan → system already knows!
                    try {
                        // Ensure the ingredient exists in the ingredients table
                        await pool.query(
                            'INSERT INTO ingredients (name, normalized_name) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING',
                            [entry.ingredient_name, entry.ingredient_name.toLowerCase().trim()]
                        );
                        // Get ingredient and allergen IDs
                        const { rows: ingRows } = await pool.query(
                            'SELECT id FROM ingredients WHERE normalized_name = $1', [entry.ingredient_name.toLowerCase().trim()]
                        );
                        const { rows: algRows } = await pool.query(
                            'SELECT id FROM allergens WHERE LOWER(name) = $1', [entry.allergen_name.toLowerCase().trim()]
                        );
                        if (ingRows[0] && algRows[0]) {
                            await pool.query(`
                                INSERT INTO ingredient_allergens (ingredient_id, allergen_id, confidence_score, risk_level, source)
                                VALUES ($1, $2, $3, $4, 'verified_feedback')
                                ON CONFLICT (ingredient_id, allergen_id) DO UPDATE SET
                                    confidence_score = GREATEST(ingredient_allergens.confidence_score, EXCLUDED.confidence_score),
                                    source = 'verified_feedback'
                            `, [ingRows[0].id, algRows[0].id, entry.gemini_confidence || 0.8, entry.risk_level || 'likely']);
                            console.log(`🔄 DB Override: "${entry.ingredient_name}" → ${entry.allergen_name} now in production DB`);
                        }
                    } catch (dbErr) {
                        console.warn('DB override failed (non-critical):', dbErr.message);
                    }
                }

            } else if (feedbackType === 'safe') {
                // User felt safe despite this allergen being flagged
                // → Gemini's identification might be WRONG
                const newRejections = entry.rejection_count + 1;
                const shouldReject = newRejections >= 3 && entry.confirmation_count === 0;

                await pool.query(`
                    UPDATE ml_learning_queue 
                    SET rejection_count = $1,
                        rejected = $2,
                        updated_at = NOW()
                    WHERE id = $3
                `, [newRejections, shouldReject ? 1 : 0, entry.id]);

                if (shouldReject) {
                    console.log(`❌ ML Learning: Rejected "${entry.ingredient_name}" → ${entry.allergen_name} (Gemini was wrong)`);
                }
            }
        }
    } catch (err) {
        // Non-critical: don't break feedback processing
        console.warn('Learning queue validation failed:', err.message);
    }
}

// ══════════════════════════════════════════════════════════════
// STEP 5: DYNAMIC ALLERGY PROFILE UPDATE — confidence escalation
// ══════════════════════════════════════════════════════════════
function calculateConfidence(negativeCount, positiveCount) {
    // Behavioral confidence based on feedback ratio
    const total = negativeCount + positiveCount;
    if (total === 0) return 0;
    const behavioral = negativeCount / total;
    // Scale: more data = higher confidence
    const dataScale = Math.min(1.0, total / 10); // saturates at 10 data points
    return Math.round(behavioral * dataScale * 100) / 100;
}

function getStatus(confidence, negativeCount) {
    if (confidence > 0.9) return 'probable';
    if (confidence > 0.75 || negativeCount >= 3) return 'suspected';
    return 'monitoring';
}

// ══════════════════════════════════════════════════════════════
// STEP 6: ALLERGY DISCOVERY ENGINE — cross-product pattern detection
// ══════════════════════════════════════════════════════════════
async function discoverAllergies(userId) {
    const insights = [];

    // Get all suspected allergies with sufficient data
    const { rows: suspected } = await pool.query(
        'SELECT * FROM suspected_allergies WHERE user_id = $1 AND negative_count >= 2 ORDER BY confidence DESC',
        [userId]
    );

    for (const s of suspected) {
        if (s.confidence >= 0.5 && s.status !== 'monitoring') {
            // Get recent feedback history to find product patterns
            const { rows: recentFeedback } = await pool.query(`
                SELECT product_name, allergens_present FROM scan_feedback 
                WHERE user_id = $1 AND feedback_type = 'discomfort' AND allergens_present LIKE $2
                ORDER BY created_at DESC LIMIT 5
            `, [userId, `%${s.allergen_name}%`]);

            const products = recentFeedback
                .map(f => f.product_name)
                .filter(p => p && p.length > 0);

            insights.push({
                type: 'suspected_allergy',
                allergen: s.allergen_name,
                confidence: s.confidence,
                status: s.status,
                trend: s.trend,
                negativeReports: s.negative_count,
                message: buildDiscoveryMessage(s),
                relatedProducts: [...new Set(products)].slice(0, 3)
            });
        }
    }

    return insights;
}

function buildDiscoveryMessage(suspected) {
    const pct = Math.round(suspected.confidence * 100);
    if (suspected.status === 'probable') {
        return `🔴 You may have a probable sensitivity to ${suspected.allergen_name} (Confidence: ${pct}%). You reported discomfort ${suspected.negative_count} times with products containing this allergen. Consider consulting an allergist.`;
    }
    if (suspected.status === 'suspected') {
        return `🟠 You may have sensitivity to ${suspected.allergen_name} (Confidence: ${pct}%). Based on ${suspected.negative_count} reports of discomfort.`;
    }
    return `🟡 Monitoring: Possible sensitivity to ${suspected.allergen_name} (Confidence: ${pct}%).`;
}

// ══════════════════════════════════════════════════════════════
// STEP 7: CONFIDENCE MODEL — weighted combination
// ══════════════════════════════════════════════════════════════
function computeAdaptiveConfidence(detectionConfidence, behavioralConfidence) {
    // confidence = 0.5 × detection + 0.5 × behavioral
    return Math.round((0.5 * detectionConfidence + 0.5 * (behavioralConfidence || 0)) * 100) / 100;
}

// ══════════════════════════════════════════════════════════════
// STEP 8: OUTPUT GENERATION — structured adaptive response
// ══════════════════════════════════════════════════════════════
async function generateAdaptiveOutput(analysis, userProfile) {
    const userId = userProfile.userId || userProfile.name || 'anonymous';

    // Step 1: Profile validation
    const profileResult = await validateProfile(userProfile);

    // Extract detected allergens from analysis (handle both Gemini and local formats)
    const detectedAllergens = extractAllergens(analysis);

    // Step 2: General Safety Mode
    let generalWarning = null;
    if (profileResult.mode === 'GENERAL_SAFETY' || profileResult.mode === 'ADAPTIVE') {
        generalWarning = generalSafetyCheck(detectedAllergens);
        // If no allergens were extracted but we have ingredient text, scan text directly
        if (!generalWarning && profileResult.mode === 'GENERAL_SAFETY') {
            const ingredientText = (analysis.ingredientText || analysis.identifiedIngredients || '').toLowerCase();
            if (ingredientText) {
                const textAllergens = scanTextForAllergens(ingredientText);
                if (textAllergens.length > 0) {
                    generalWarning = {
                        type: 'general_safety',
                        warning: `⚠️ This product contains common allergens: ${textAllergens.join(', ')}. Since your allergy profile is not defined, consume cautiously.`,
                        allergens: textAllergens,
                        riskLevel: 'CAUTION'
                    };
                }
            }
        }
    }

    // Step 3: Personalized risk evaluation
    const riskEval = personalizedRiskEvaluation(detectedAllergens, profileResult);

    // Step 6: Allergy discovery
    const adaptiveInsights = await discoverAllergies(userId);

    // Build profile updates from suspected allergies
    const profileUpdates = {};
    for (const s of profileResult.suspectedAllergies) {
        profileUpdates[s.allergen_name] = {
            confidence: s.confidence,
            trend: s.trend,
            status: s.status
        };
    }

    return {
        adaptive_mode: profileResult.mode,
        risk_assessment: {
            status: riskEval.overallStatus,
            score: riskEval.overallScore,
            details: riskEval.risks
        },
        general_warning: generalWarning?.warning || null,
        general_warning_allergens: generalWarning?.allergens || [],
        adaptive_insights: adaptiveInsights,
        profile_updates: profileUpdates,
        suspected_allergies: profileResult.suspectedAllergies.map(s => ({
            name: s.allergen_name,
            confidence: s.confidence,
            status: s.status,
            trend: s.trend
        }))
    };
}

// ── Helpers ──────────────────────────────────────────────────

async function getSuspectedAllergies(userId) {
    try {
        const { rows } = await pool.query(
            'SELECT * FROM suspected_allergies WHERE user_id = $1 ORDER BY confidence DESC',
            [userId]
        );
        return rows;
    } catch (e) {
        return [];
    }
}

function extractAllergens(analysis) {
    // 1. Prioritize allDetectedAllergens (from updated local pipeline)
    if (analysis.allDetectedAllergens && Array.isArray(analysis.allDetectedAllergens) && analysis.allDetectedAllergens.length > 0) {
        return analysis.allDetectedAllergens.map(a => ({
            name: a.allergen || a.name || '',
            confidence: a.confidence || 0.7,
            triggers: [a.ingredient],
            risk: a.risk || 'possible'
        }));
    }
    // 2. Handle Gemini AI format (allergens array)
    if (analysis.allergens && Array.isArray(analysis.allergens) && analysis.allergens.length > 0) {
        return analysis.allergens.map(a => ({
            name: a.name || a.allergen || '',
            confidence: riskToConfidence(a.risk),
            triggers: a.triggers || [],
            risk: a.risk || 'possible'
        }));
    }
    // 3. Handle old local pipeline format (matchedAllergens)
    if (analysis.matchedAllergens && Array.isArray(analysis.matchedAllergens) && analysis.matchedAllergens.length > 0) {
        return analysis.matchedAllergens.map(a => ({
            name: a.allergen || a.name || '',
            confidence: a.confidence || 0.7,
            triggers: [a.ingredient],
            risk: a.risk || 'possible'
        }));
    }
    return [];
}

function riskToConfidence(risk) {
    switch ((risk || '').toLowerCase()) {
        case 'definite': return 0.95;
        case 'likely': return 0.75;
        case 'possible': return 0.5;
        default: return 0.6;
    }
}

function scanTextForAllergens(text) {
    const allergenKeywords = {
        dairy: ['milk', 'cheese', 'butter', 'cream', 'whey', 'casein', 'lactose', 'yogurt', 'curd', 'ghee', 'paneer'],
        gluten: ['wheat', 'flour', 'barley', 'rye', 'oats', 'semolina', 'maida', 'atta', 'gluten'],
        soy: ['soy', 'soya', 'soybean', 'tofu', 'lecithin', 'edamame'],
        eggs: ['egg', 'albumin', 'ovalbumin', 'lysozyme', 'meringue', 'mayonnaise'],
        nuts: ['almond', 'cashew', 'walnut', 'pistachio', 'hazelnut', 'macadamia', 'pecan', 'tree nut'],
        peanuts: ['peanut', 'groundnut', 'arachis'],
        shellfish: ['shrimp', 'prawn', 'crab', 'lobster', 'shellfish', 'crustacean']
    };

    const found = [];
    for (const [allergen, keywords] of Object.entries(allergenKeywords)) {
        for (const kw of keywords) {
            if (text.includes(kw)) {
                found.push(allergen);
                break;
            }
        }
    }
    return [...new Set(found)];
}

module.exports = {
    validateProfile,
    generalSafetyCheck,
    personalizedRiskEvaluation,
    processFeedback,
    discoverAllergies,
    computeAdaptiveConfidence,
    generateAdaptiveOutput,
    getSuspectedAllergies,
    COMMON_ALLERGENS
};
