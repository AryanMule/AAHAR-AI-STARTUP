// ============================================================
// AAHAR-AI — Profile Routes (PostgreSQL)
// GET /api/profile, PUT /api/profile
// ============================================================
const express = require('express');
const router = express.Router();
const { pool } = require('../db/db');
const { authMiddleware } = require('./auth');

// GET /api/profile — get current user profile + allergies
router.get('/', authMiddleware, async (req, res) => {
    try {
        const { rows: userRows } = await pool.query(
            'SELECT id, name, email, created_at FROM users WHERE id = $1', [req.userId]
        );
        const user = userRows[0];
        if (!user) return res.status(404).json({ error: 'User not found' });

        const { rows: prefRows } = await pool.query(
            'SELECT * FROM user_preferences WHERE user_id = $1', [req.userId]
        );
        const prefs = prefRows[0] || {};

        const { rows: allergies } = await pool.query(`
            SELECT ua.*, a.name as allergen_name, a.icon
            FROM user_allergies ua JOIN allergens a ON ua.allergen_id = a.id
            WHERE ua.user_id = $1
        `, [req.userId]);

        res.json({
            ...user,
            preferences: {
                sensitivityLevel: prefs.sensitivity_level || 'moderate',
                alertPreference: prefs.alert_preference || 'strict_warning',
                dietPreferences: JSON.parse(prefs.diet_preferences || '[]'),
                medicalConditions: JSON.parse(prefs.medical_conditions || '[]'),
                customAllergens: JSON.parse(prefs.custom_allergens || '[]'),
                emergencyContact: {
                    name: prefs.emergency_contact_name || '',
                    phone: prefs.emergency_contact_phone || ''
                }
            },
            allergies: allergies.map(a => ({
                allergen: a.allergen_name,
                icon: a.icon,
                severity: a.severity,
                weight: a.weight
            }))
        });
    } catch (err) {
        console.error('Profile fetch error:', err);
        res.status(500).json({ error: 'Failed to fetch profile' });
    }
});

// PUT /api/profile — update profile + allergies
router.put('/', authMiddleware, async (req, res) => {
    try {
        const { name, allergies, preferences } = req.body;

        if (name) {
            await pool.query('UPDATE users SET name = $1, updated_at = NOW() WHERE id = $2', [name, req.userId]);
        }

        if (preferences) {
            await pool.query(`
                INSERT INTO user_preferences
                (user_id, sensitivity_level, alert_preference, diet_preferences, medical_conditions, custom_allergens, emergency_contact_name, emergency_contact_phone)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                ON CONFLICT (user_id) DO UPDATE SET
                    sensitivity_level = EXCLUDED.sensitivity_level,
                    alert_preference = EXCLUDED.alert_preference,
                    diet_preferences = EXCLUDED.diet_preferences,
                    medical_conditions = EXCLUDED.medical_conditions,
                    custom_allergens = EXCLUDED.custom_allergens,
                    emergency_contact_name = EXCLUDED.emergency_contact_name,
                    emergency_contact_phone = EXCLUDED.emergency_contact_phone
            `, [
                req.userId,
                preferences.sensitivityLevel || 'moderate',
                preferences.alertPreference || 'strict_warning',
                JSON.stringify(preferences.dietPreferences || []),
                JSON.stringify(preferences.medicalConditions || []),
                JSON.stringify(preferences.customAllergens || []),
                preferences.emergencyContact?.name || '',
                preferences.emergencyContact?.phone || ''
            ]);
        }

        if (allergies && Array.isArray(allergies)) {
            // Clear existing and re-insert
            await pool.query('DELETE FROM user_allergies WHERE user_id = $1', [req.userId]);
            for (const a of allergies) {
                let dbAllergenName = a.allergen || '';
                const norm = dbAllergenName.toLowerCase().trim();
                
                if (norm.includes('dairy') || norm.includes('milk')) {
                    dbAllergenName = 'Dairy';
                } else if (norm.includes('gluten') || norm.includes('wheat')) {
                    dbAllergenName = 'Gluten';
                } else if (norm.includes('egg')) {
                    dbAllergenName = 'Eggs';
                } else if (norm.includes('peanut')) {
                    dbAllergenName = 'Peanuts';
                } else if (norm.includes('tree nut') || norm.includes('treenut')) {
                    dbAllergenName = 'Tree Nuts';
                } else if (norm.includes('soy')) {
                    dbAllergenName = 'Soy';
                } else if (norm.includes('shellfish')) {
                    dbAllergenName = 'Shellfish';
                } else if (norm.includes('fish')) {
                    dbAllergenName = 'Fish';
                } else if (norm.includes('sesame')) {
                    dbAllergenName = 'Sesame';
                }

                await pool.query(`
                    INSERT INTO user_allergies (user_id, allergen_id, severity, weight)
                    SELECT $1, id, $2, $3 FROM allergens WHERE name = $4
                `, [req.userId, (a.severity || 'medium').toLowerCase(), a.weight || 0.6, dbAllergenName]);
            }
        }

        res.json({ success: true });
    } catch (err) {
        console.error('Profile update error:', err);
        res.status(500).json({ error: 'Failed to update profile' });
    }
});

module.exports = router;
