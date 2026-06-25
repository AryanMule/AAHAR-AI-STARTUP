// ============================================================
// AAHAR-AI — Chatbot Routes (Gemini-powered)
// POST /api/chat — Chat with AAHAR-AI Personal Advisor
// ============================================================
const express = require('express');
const router = express.Router();
const { pool } = require('../db/db');
const { authMiddleware } = require('./auth');
const fs = require('fs');
const path = require('path');

const configPath = path.join(__dirname, '..', 'admin-config.json');
const GEMINI_MODEL = 'gemini-2.0-flash';

function getApiKey(req) {
    try {
        if (fs.existsSync(configPath)) {
            const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
            if (config.geminiApiKey) return config.geminiApiKey;
        }
    } catch (e) { /* ignore */ }
    return req.body?.apiKey || req.query?.apiKey || process.env.GEMINI_API_KEY || null;
}

function getGeminiUrl(apiKey) {
    return `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;
}

// POST /api/chat — Send message to chatbot
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { message, history } = req.body;
        if (!message || !message.trim()) {
            return res.status(400).json({ error: 'Message is required' });
        }

        const userId = req.userId;
        const apiKey = getApiKey(req);

        // 1. Fetch User Profile
        const { rows: userRows } = await pool.query(
            'SELECT id, name, email FROM users WHERE id = $1', [userId]
        );
        const user = userRows[0];
        if (!user) return res.status(404).json({ error: 'User not found' });

        // 2. Fetch Preferences
        const { rows: prefRows } = await pool.query(
            'SELECT * FROM user_preferences WHERE user_id = $1', [userId]
        );
        const prefs = prefRows[0] || {};

        // 3. Fetch Allergies
        const { rows: allergyRows } = await pool.query(`
            SELECT ua.*, a.name as allergen_name, a.icon
            FROM user_allergies ua JOIN allergens a ON ua.allergen_id = a.id
            WHERE ua.user_id = $1
        `, [userId]);

        // 4. Fetch Recent Scan History (last 5 scans)
        const { rows: scanRows } = await pool.query(`
            SELECT id, scan_type, input_text, risk_score, source, created_at
            FROM scan_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5
        `, [userId]);

        // 5. Fetch Suspected Allergies from Adaptive Learning
        const { rows: suspectedRows } = await pool.query(`
            SELECT * FROM suspected_allergies WHERE user_id = $1 ORDER BY confidence DESC
        `, [String(userId)]); // Match type of user_id in suspected_allergies

        // 6. Build Context Strings
        const allergiesText = allergyRows.length > 0
            ? allergyRows.map(a => `${a.allergen_name} (${a.severity})`).join(', ')
            : 'None configured';

        const profileContext = [
            `Name: ${user.name}`,
            `Known Allergies: ${allergiesText}`,
            `Sensitivity Level: ${prefs.sensitivity_level || 'moderate'}`,
            `Dietary Preferences: ${prefs.diet_preferences ? JSON.parse(prefs.diet_preferences).join(', ') : 'None'}`,
            `Medical Conditions: ${prefs.medical_conditions ? JSON.parse(prefs.medical_conditions).join(', ') : 'None'}`,
            `Custom Allergens: ${prefs.custom_allergens ? JSON.parse(prefs.custom_allergens).join(', ') : 'None'}`
        ].join('\n');

        const scansText = scanRows.length > 0
            ? scanRows.map((s, idx) => {
                const preview = s.input_text 
                    ? s.input_text.substring(0, 100) + (s.input_text.length > 100 ? '...' : '')
                    : 'Image/Product scan';
                return `Scan #${idx + 1} (${s.scan_type}): Text: "${preview}", Risk: ${s.risk_score}, Source: ${s.source}`;
            }).join('\n')
            : 'No scan history yet';

        const suspectedText = suspectedRows.length > 0
            ? suspectedRows.map(s => `- ${s.allergen_name} (status: ${s.status}, confidence: ${Math.round(s.confidence * 100)}%, discomfort reports: ${s.negative_count})`).join('\n')
            : 'No suspected allergens from feedback yet';

        const chatHistoryText = history && history.length > 0
            ? history.map(h => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.content}`).join('\n')
            : 'None';

        // 7. Call Gemini AI or use Fallback
        if (!apiKey) {
            return res.json({ response: getLocalFallbackResponse(user, message, allergiesText, allergyRows, prefs, scanRows, suspectedRows) });
        }

        const prompt = `You are AAHAR.AI Assistant, a personal health and allergen advisor.
Your goal is to answer the user's questions about food safety, specific ingredients, or their health profile.

═══ USER HEALTH PROFILE ═══
${profileContext}

═══ RECENT SCAN HISTORY ═══
${scansText}

═══ ADAPTIVE INTEL (SUSPECTED ALLERGENS FROM FEEDBACK) ═══
${suspectedText}

═══ CONVERSATION HISTORY ═══
${chatHistoryText}

═══ USER MESSAGE ═══
"${message}"

═══ INSTRUCTIONS ═══
1. Respond to the user's message in a helpful, friendly, and scientifically accurate manner.
2. Be direct and concise. Focus on safety and allergen risks.
3. If they ask about the safety of ingredients/products, check against their Profile, Scan History, and Suspected Allergens.
4. If a potential danger is detected, format it with warnings (e.g. 🚨 or ⚠️).
5. Explain your reasoning (e.g., "whey protein contains milk, which is a Dairy derivative").
6. Keep your response concise (maximum 3 short paragraphs or bullet points).
7. You may use markdown formatting (bold, lists, etc.) to make it highly readable.`;

        try {
            const response = await fetch(getGeminiUrl(apiKey), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0.3, maxOutputTokens: 1000 }
                })
            });

            if (!response.ok) {
                const errText = await response.text();
                throw new Error(`Gemini API returned status ${response.status}: ${errText}`);
            }

            const data = await response.json();
            const responseText = data.candidates?.[0]?.content?.parts?.[0]?.text || "I'm sorry, I could not generate a response. Please try again.";
            res.json({ response: responseText });
        } catch (geminiErr) {
            console.warn('Gemini API call failed, falling back to local chat logic:', geminiErr.message);
            res.json({ response: getLocalFallbackResponse(user, message, allergiesText, allergyRows, prefs, scanRows, suspectedRows) });
        }

    } catch (err) {
        console.error('Chat route error:', err);
        res.status(500).json({ error: 'Failed to process chat: ' + err.message });
    }
});

function getLocalFallbackResponse(user, message, allergiesText, allergyRows, prefs, scanRows, suspectedRows) {
    const msg = message.toLowerCase();
    
    // Check if user is asking for scan history
    if (msg.includes('scan') || msg.includes('history') || msg.includes('scanned')) {
        let response = `Hi ${user.name}! Here is a summary of your recent scan history:\n\n`;
        if (!scanRows || scanRows.length === 0) {
            response += `You don't have any recent scans yet. Try scanning a product label or typing an ingredient list above!`;
        } else {
            scanRows.forEach((s, idx) => {
                const dateStr = new Date(s.created_at).toLocaleDateString();
                const textPreview = s.input_text 
                    ? `"${s.input_text.substring(0, 60)}${s.input_text.length > 60 ? '...' : ''}"`
                    : 'Image/Product scan';
                const riskEmoji = s.risk_score > 70 ? '🚨' : (s.risk_score > 30 ? '⚠️' : '✅');
                response += `${idx + 1}. **${s.scan_type.toUpperCase()} Scan** (${dateStr}) — ${riskEmoji} Risk Score: **${s.risk_score}%**\n   *Ingredients:* ${textPreview}\n\n`;
            });
            response += `Let me know if you want details on any specific scan!`;
        }
        return response;
    }

    // Check if user is asking for profile/allergy status
    if (msg.includes('profile') || msg.includes('allergy') || msg.includes('allergies') || msg.includes('diet') || msg.includes('preference')) {
        let response = `Hi ${user.name}! Here is a summary of your current profile settings:\n\n`;
        response += `👤 **Name:** ${user.name}\n`;
        response += `📧 **Email:** ${user.email}\n`;
        response += `⚠️ **Configured Allergies:** ${allergiesText}\n`;
        response += `🎛️ **Sensitivity Level:** ${prefs.sensitivity_level || 'moderate'}\n`;
        
        const diets = prefs.diet_preferences ? JSON.parse(prefs.diet_preferences) : [];
        response += `🥗 **Dietary Preferences:** ${diets.length > 0 ? diets.join(', ') : 'None'}\n\n`;
        
        if (suspectedRows && suspectedRows.length > 0) {
            response += `🧠 **Adaptive Intelligence suspected allergens:**\n`;
            suspectedRows.forEach(s => {
                response += `- ${s.allergen_name} (${s.status}, confidence: ${Math.round(s.confidence * 100)}%)\n`;
            });
            response += `\n`;
        }
        response += `You can update these settings anytime in your profile modal!`;
        return response;
    }

    // Check for combinational / dynamic food queries (Mini LLM fallback)
    const miniLLMResponse = getLocalMiniLLMResponse(user, message, allergyRows);
    if (miniLLMResponse) {
        return miniLLMResponse;
    }

    // Detailed Allergen Explanations
    let allergenExplanations = [];

    // 1. Dairy
    const dairyKeywords = ['milk', 'dairy', 'whey', 'casein', 'caseinate', 'lactose', 'butter', 'cream', 'ghee', 'cheese', 'yogurt', 'curd'];
    if (msg.split(/\s+/).some(word => dairyKeywords.some(kw => word.includes(kw))) || msg.includes('dairy')) {
        const hasAllergy = allergyRows.some(a => a.allergen_name === 'Dairy');
        let expl = `🥛 **Dairy / Milk:**\n`;
        if (hasAllergy) {
            expl += `⚠️ **High Risk:** Dairy is configured in your allergy profile. You should strictly avoid milk, butter, cheese, ghee, yogurt, and derivatives like **whey**, **casein**, and **caseinates** (common in protein powders and processed foods).`;
        } else {
            expl += `• Dairy triggers include milk, butter, cheese, whey, casein, lactose, and cream. Since Dairy is **not** currently configured in your allergy profile, these ingredients are likely safe for you, unless you have lactose intolerance or an unconfigured sensitivity.`;
        }
        allergenExplanations.push(expl);
    }

    // 2. Gluten / Wheat
    const glutenKeywords = ['wheat', 'gluten', 'barley', 'rye', 'semolina', 'maida', 'atta', 'flour', 'bread', 'pasta'];
    if (msg.split(/\s+/).some(word => glutenKeywords.some(kw => word.includes(kw))) || msg.includes('gluten')) {
        const hasAllergy = allergyRows.some(a => a.allergen_name === 'Gluten');
        let expl = `🌾 **Gluten / Wheat:**\n`;
        if (hasAllergy) {
            expl += `⚠️ **High Risk:** Gluten is configured in your allergy profile. Avoid wheat, maida, atta, semolina, barley, rye, and processed foods containing wheat gluten. Look for certified 'Gluten-Free' labels.`;
        } else {
            expl += `• Gluten triggers include wheat, maida, barley, rye, and semolina. Since Gluten is **not** currently in your allergy profile, wheat-based products are likely safe for you.`;
        }
        allergenExplanations.push(expl);
    }

    // 3. Soy
    const soyKeywords = ['soy', 'soya', 'tofu', 'lecithin', 'edamame'];
    if (msg.split(/\s+/).some(word => soyKeywords.some(kw => word.includes(kw)))) {
        const hasAllergy = allergyRows.some(a => a.allergen_name === 'Soy');
        let expl = `🌱 **Soy / Soybean:**\n`;
        if (hasAllergy) {
            expl += `⚠️ **High Risk:** Soy is in your allergy profile. Watch out for soy sauce, tofu, edamame, soybean oil, and **soy lecithin** (extremely common emulsifier in chocolates and baked goods).`;
        } else {
            expl += `• Soy triggers include soy protein, tofu, soy sauce, and soy lecithin. Since Soy is **not** currently in your allergy profile, soy derivatives are likely safe.`;
        }
        allergenExplanations.push(expl);
    }

    // 4. Eggs
    const eggKeywords = ['egg', 'albumin', 'mayo', 'mayonnaise', 'meringue'];
    if (msg.split(/\s+/).some(word => eggKeywords.some(kw => word.includes(kw))) || msg.includes('egg')) {
        const hasAllergy = allergyRows.some(a => a.allergen_name === 'Eggs');
        let expl = `🥚 **Eggs:**\n`;
        if (hasAllergy) {
            expl += `⚠️ **High Risk:** Eggs are configured in your allergy profile. Avoid whole eggs, egg whites/yolks, mayonnaise, meringue, and hidden egg proteins like **albumin** or **globulin** (found in baked products and batters).`;
        } else {
            expl += `• Egg triggers include egg white, yolk, albumin, and egg powder. Since Eggs are **not** in your profile, egg-based products are likely safe.`;
        }
        allergenExplanations.push(expl);
    }

    // 5. Peanuts / Tree Nuts
    const nutKeywords = ['peanut', 'cashew', 'almond', 'walnut', 'pistachio', 'hazelnut', 'nut'];
    if (msg.split(/\s+/).some(word => nutKeywords.some(kw => word.includes(kw)))) {
        const hasPeanuts = allergyRows.some(a => a.allergen_name === 'Peanuts');
        const hasTreeNuts = allergyRows.some(a => a.allergen_name === 'Tree Nuts');
        let expl = `🥜 **Nuts (Peanuts & Tree Nuts):**\n`;
        if (hasPeanuts || hasTreeNuts) {
            expl += `⚠️ **High Risk:** Peanut/Tree Nut allergies are in your profile. Avoid peanuts, cashews, almonds, walnuts, pistachios, hazelnuts, nut butters, and foods processed in shared facilities (cross-contamination risk).`;
        } else {
            expl += `• Peanut/Tree Nut triggers include peanuts, cashews, almonds, and walnuts. Since nuts are **not** in your profile, nut-based products are likely safe.`;
        }
        allergenExplanations.push(expl);
    }

    // 6. Shellfish
    const shellfishKeywords = ['shrimp', 'prawn', 'crab', 'lobster', 'shellfish', 'oyster', 'clam', 'mussel'];
    if (msg.split(/\s+/).some(word => shellfishKeywords.some(kw => word.includes(kw))) || msg.includes('shellfish')) {
        const hasAllergy = allergyRows.some(a => a.allergen_name === 'Shellfish');
        let expl = `🍤 **Shellfish:**\n`;
        if (hasAllergy) {
            expl += `⚠️ **High Risk:** Shellfish allergy is in your profile. You should strictly avoid prawns, shrimp, crabs, lobsters, oysters, clams, mussels, and any sauces or flavorings containing shellfish extracts.`;
        } else {
            expl += `• Shellfish triggers include shrimp, prawns, crab, lobster, oysters, and clams. Since Shellfish is **not** currently in your allergy profile, these items are likely safe.`;
        }
        allergenExplanations.push(expl);
    }

    // 7. Fish
    const fishKeywords = ['fish', 'salmon', 'tuna', 'cod', 'sardine', 'mackerel', 'anchovy', 'anchovies', 'gelatin'];
    if (msg.split(/\s+/).some(word => fishKeywords.some(kw => word.includes(kw)))) {
        const hasAllergy = allergyRows.some(a => a.allergen_name === 'Fish');
        let expl = `🐟 **Fish:**\n`;
        if (hasAllergy) {
            expl += `⚠️ **High Risk:** Fish allergy is in your profile. Avoid all finned fish (salmon, tuna, cod, etc.), fish sauce, Worcestershire sauce, and foods containing fish gelatin or omega-3 supplements sourced from fish.`;
        } else {
            expl += `• Fish triggers include salmon, tuna, cod, fish sauce, and fish gelatin. Since Fish is **not** in your profile, finned fish is likely safe.`;
        }
        allergenExplanations.push(expl);
    }

    // 8. Sesame
    const sesameKeywords = ['sesame', 'tahini', 'til', 'gingelly'];
    if (msg.split(/\s+/).some(word => sesameKeywords.some(kw => word.includes(kw)))) {
        const hasAllergy = allergyRows.some(a => a.allergen_name === 'Sesame');
        let expl = `🥯 **Sesame:**\n`;
        if (hasAllergy) {
            expl += `⚠️ **High Risk:** Sesame allergy is in your profile. Avoid sesame seeds (til), tahini, sesame oil (gingelly oil), and baked goods (buns, crackers) garnished with sesame seeds.`;
        } else {
            expl += `• Sesame triggers include sesame seeds, tahini, and sesame oil. Since Sesame is **not** in your profile, sesame products are likely safe.`;
        }
        allergenExplanations.push(expl);
    }

    if (allergenExplanations.length > 0) {
        let text = `Hi ${user.name}! Here is the allergen risk explanation based on your query:\n\n`;
        text += allergenExplanations.join('\n\n') + '\n\n';
        text += `*Note: Always inspect raw ingredient lists and verify food labels for cross-contamination safety.*`;
        return text;
    }

    // Default general response
    let text = `Hi ${user.name}! I am currently running in **Local Safety Mode** (Gemini AI API limit reached or offline).\n\n`;
    text += `I analyzed your query: "${message}".\n\n`;
    text += `No direct matches to your configured allergies (**${allergiesText}**) were detected in the keywords of your query. However, please read the ingredient labels carefully before consuming any product!`;
    return text;
}

const foodProfiles = {
    milk: {
        name: 'Milk / Dairy',
        triggers: ['milk', 'dairy', 'whey', 'casein', 'caseinate', 'lactose', 'butter', 'cream', 'ghee', 'cheese', 'yogurt', 'curd', 'doodh'],
        allergenName: 'Dairy',
        notes: 'Dairy contains lactose and casein, which are common allergens and can be heavy to digest.'
    },
    oats: {
        name: 'Oats',
        triggers: ['oats', 'oatmeal', 'cereal'],
        notes: 'Oats are rich in beta-glucan soluble fiber, which is excellent for heart health and digestion.'
    },
    chicken: {
        name: 'Chicken / Meat',
        triggers: ['chicken', 'meat', 'beef', 'pork', 'lamb', 'mutton'],
        notes: 'Meat is a concentrated source of animal protein and iron.'
    },
    fish: {
        name: 'Fish / Seafood',
        triggers: ['fish', 'salmon', 'tuna', 'cod', 'seafood', 'shrimp', 'prawn', 'crab', 'lobster'],
        allergenName: 'Fish',
        notes: 'Fish and seafood are rich in omega-3 fatty acids but are common allergens.'
    },
    banana: {
        name: 'Banana',
        triggers: ['banana', 'bananas'],
        notes: 'Bananas are rich in potassium, vitamin B6, and quick-release carbohydrates.'
    },
    citrus: {
        name: 'Citrus Fruits',
        triggers: ['orange', 'lemon', 'lime', 'citrus', 'pineapple', 'grapefruit'],
        notes: 'Citrus fruits are highly acidic and rich in Vitamin C.'
    },
    tea: {
        name: 'Tea / Coffee',
        triggers: ['tea', 'coffee', 'caffeine', 'green tea', 'matcha'],
        notes: 'Tea and coffee contain caffeine and antioxidants like catechins or polyphenols.'
    },
    honey: {
        name: 'Honey',
        triggers: ['honey', 'shehed'],
        notes: 'Honey is a natural sweetener with antimicrobial properties.'
    },
    egg: {
        name: 'Eggs',
        triggers: ['egg', 'eggs', 'albumin'],
        allergenName: 'Eggs',
        notes: 'Eggs are a high-quality protein source but are a common allergen.'
    },
    gluten: {
        name: 'Gluten / Wheat',
        triggers: ['wheat', 'gluten', 'barley', 'rye', 'semolina', 'maida', 'atta', 'flour', 'bread', 'pasta'],
        allergenName: 'Gluten',
        notes: 'Gluten is a protein found in wheat, barley, and rye, which causes reactions in celiac disease or gluten sensitivity.'
    }
};

const actions = {
    freeze: {
        keywords: ['freeze', 'freezing', 'frozen', 'overnight', 'fridge', 'refrigerator', 'store', 'storage'],
        handle: (foods, user) => {
            const foodNames = foods.map(f => f.name).join(' and ');
            const hasOats = foods.some(f => f.name === 'Oats');
            const hasMilk = foods.some(f => f.name === 'Milk / Dairy');
            
            let customText = '';
            if (hasOats && hasMilk) {
                customText = `• **Overnight Oats:** Freezing or refrigerating oats with milk overnight is extremely popular. It gives the oats a creamy texture, breaks down starches for easier digestion, and preserves nutrients perfectly.\n`;
            } else {
                customText = `• **Storage Safety:** Storing **${foodNames}** in the freezer or refrigerator is standard practice for preservation.\n`;
            }
            
            return `❄️ **Storage / Freezing:**\n` +
                   customText +
                   `• **Best Practice:** Always use a clean, airtight container. If freezing liquid-heavy mixtures, leave 1 inch of headspace as liquids expand when frozen. Thaw safely in the refrigerator before eating.`;
        }
    },
    mix: {
        keywords: ['mix', 'combine', 'combination', 'with', 'together', 'one go', 'blend', 'shake', 'eat with', 'drink with', '+', 'and'],
        handle: (foods, user, allergyRows) => {
            const foodNames = foods.map(f => f.name).join(' and ');
            
            // Check specific combinations
            const hasMilk = foods.some(f => f.name === 'Milk / Dairy');
            const hasOats = foods.some(f => f.name === 'Oats');
            const hasChicken = foods.some(f => f.name === 'Chicken / Meat');
            const hasBanana = foods.some(f => f.name === 'Banana');
            const hasCitrus = foods.some(f => f.name === 'Citrus Fruits');
            const hasTea = foods.some(f => f.name === 'Tea / Coffee');
            const hasFish = foods.some(f => f.name === 'Fish / Seafood');

            let customText = '';
            if (hasMilk && hasOats) {
                customText = `• **Combination:** Oats + Milk is a classic, highly nutritious combination. The complex carbs and soluble fiber in oats pair beautifully with the high-quality protein and calcium in milk for sustained energy.`;
            } else if (hasMilk && hasChicken) {
                customText = `• **Combination:** Chicken/Meat + Milk is traditionally discouraged in many wellness systems. Since both are concentrated protein sources (poultry protein vs. mammalian milk casein), they digest at different rates and can cause bloating, acid reflux, or heaviness in sensitive stomachs.`;
            } else if (hasMilk && hasBanana) {
                customText = `• **Combination:** Banana + Milk is popular for weight gain and energy, but heavy on digestion. Avoid if you have congestion or weak digestion.`;
            } else if (hasMilk && hasCitrus) {
                customText = `• **Combination:** Citrus + Milk should be avoided. The citric acid instantly curdles milk protein in your stomach, leading to gas, bloating, and indigestion.`;
            } else if (hasMilk && hasTea) {
                customText = `• **Combination:** Green Tea + Milk is safe, but milk proteins bind to tea antioxidants, reducing green tea's weight loss and heart health benefits.`;
            } else if (hasMilk && hasFish) {
                customText = `• **Combination:** Fish + Milk is traditionally discouraged due to digestive heaviness. Modern science shows no toxic reaction, but it is high in protein and heavy to digest together.`;
            } else {
                customText = `• **Combination:** Combining **${foodNames}** is generally safe, but digesting multiple heavy foods at once may occasionally cause mild bloating.`;
            }

            // Check if any of these foods are user allergens
            const activeAllergens = foods.filter(f => f.allergenName && allergyRows.some(a => a.allergen_name === f.allergenName));
            let allergenWarning = '';
            if (activeAllergens.length > 0) {
                allergenWarning = `\n🚨 **Allergen Alert:** Note that **${activeAllergens.map(a => a.name).join(', ')}** is configured in your allergy profile! You should **AVOID** this combination.`;
            }

            return `🍽️ **Food Combination Check:**\n` +
                   `${customText}${allergenWarning}`;
        }
    },
    cook: {
        keywords: ['cook', 'cooking', 'boil', 'boiling', 'heat', 'heating', 'warm', 'raw', 'hot'],
        handle: (foods, user) => {
            const foodNames = foods.map(f => f.name).join(' and ');
            return `🔥 **Cooking / Heating:**\n` +
                   `• **Safety:** Heating or cooking **${foodNames}** is normal and often improves digestibility (e.g. cooking oats in milk, cooking chicken). \n` +
                   `• **Exception:** If honey is involved, avoid heating it above 40°C (104°F) as it can degrade nutrients and release compounds that are hard to digest.`;
        }
    },
    general: {
        keywords: [],
        handle: (foods, user, allergyRows) => {
            let response = `ℹ️ **General Info:**\n`;
            foods.forEach(f => {
                const hasAllergy = f.allergenName && allergyRows.some(a => a.allergen_name === f.allergenName);
                const allergyStatus = hasAllergy 
                    ? `⚠️ **Configured in your profile as an Allergen!**` 
                    : `✅ Not listed in your configured allergens.`;
                
                response += `• **${f.name}**: ${f.notes} (${allergyStatus})\n`;
            });
            return response;
        }
    }
};

function getLocalMiniLLMResponse(user, message, allergyRows) {
    const msg = message.toLowerCase();
    
    // 1. Identify matched foods
    const matchedFoods = [];
    for (const [key, food] of Object.entries(foodProfiles)) {
        if (food.triggers.some(trigger => msg.includes(trigger))) {
            matchedFoods.push(food);
        }
    }
    
    if (matchedFoods.length === 0) return null; // No food items matched, fall back to default keyword search
    
    // 2. Identify matched actions
    const matchedActions = [];
    for (const [key, action] of Object.entries(actions)) {
        if (key !== 'general' && action.keywords.some(kw => msg.includes(kw))) {
            matchedActions.push(action);
        }
    }
    
    // If food items are matched but no specific action, use general information
    if (matchedActions.length === 0) {
        matchedActions.push(actions.general);
    }
    
    // 3. Build response sections
    let response = `Hi ${user.name}! Here is a local analysis based on your query:\n\n`;
    
    const sections = matchedActions.map(action => action.handle(matchedFoods, user, allergyRows));
    response += sections.join('\n\n') + '\n\n';
    response += `*(Note: Running in Local Safety Mode. Please check with a medical professional for critical health decisions.)*`;
    
    return response;
}

module.exports = router;
