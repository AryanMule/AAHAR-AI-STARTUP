// ============================================================
// AAHAR-AI — Database Connection Helper (PostgreSQL)
// ============================================================
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

async function initDb() {
    const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
    await pool.query(schema);
    console.log('✅ Database schema initialized');
    await seedDb();
}

async function seedDb() {
    const { rows } = await pool.query('SELECT count(*) as c FROM allergens');
    if (parseInt(rows[0].c) > 0) return; // Already seeded

    const defaultAllergens = [
        { name: 'Dairy', icon: '🥛', keywords: ['milk', 'cheese', 'butter', 'cream', 'whey', 'casein', 'lactose', 'yogurt', 'curd', 'ghee', 'paneer'] },
        { name: 'Gluten', icon: '🌾', keywords: ['wheat', 'flour', 'barley', 'rye', 'oats', 'semolina', 'maida', 'atta', 'gluten'] },
        { name: 'Soy', icon: '🌱', keywords: ['soy', 'soya', 'soybean', 'tofu', 'lecithin', 'edamame'] },
        { name: 'Eggs', icon: '🥚', keywords: ['egg', 'albumin', 'ovalbumin', 'lysozyme', 'meringue', 'mayonnaise'] },
        { name: 'Tree Nuts', icon: '🌰', keywords: ['almond', 'cashew', 'walnut', 'pistachio', 'hazelnut', 'macadamia', 'pecan', 'tree nut', 'nuts'] },
        { name: 'Peanuts', icon: '🥜', keywords: ['peanut', 'groundnut', 'arachis'] },
        { name: 'Shellfish', icon: '🦐', keywords: ['shrimp', 'prawn', 'crab', 'lobster', 'shellfish', 'crustacean'] },
        { name: 'Fish', icon: '🐟', keywords: ['fish', 'salmon', 'tuna', 'cod', 'anchovy'] },
        { name: 'Sesame', icon: '🌱', keywords: ['sesame', 'tahini'] }
    ];

    for (const a of defaultAllergens) {
        await pool.query(
            'INSERT INTO allergens (name, icon, keywords) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
            [a.name, a.icon, JSON.stringify(a.keywords)]
        );
    }

    console.log('🌱 Database seeded with default allergens');
}

async function closePool() {
    await pool.end();
}

module.exports = { initDb, pool, closePool };
