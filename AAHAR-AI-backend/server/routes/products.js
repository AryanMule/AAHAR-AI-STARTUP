// ============================================================
// AAHAR-AI — Product Routes (PostgreSQL)
// GET /api/products/:id, POST /api/products
// ============================================================
const express = require('express');
const router = express.Router();
const { pool } = require('../db/db');
const { authMiddleware } = require('./auth');

// GET /api/products/search?q=name
router.get('/search', async (req, res) => {
    try {
        const q = req.query.q;
        if (!q) return res.status(400).json({ error: 'Search query required' });

        const { rows: products } = await pool.query(`
            SELECT p.*, STRING_AGG(i.name, ', ') as ingredients_list
            FROM products p
            LEFT JOIN product_ingredients pi ON p.id = pi.product_id
            LEFT JOIN ingredients i ON pi.ingredient_id = i.id
            WHERE p.name ILIKE $1 OR p.brand ILIKE $1
            GROUP BY p.id
            LIMIT 20
        `, [`%${q}%`]);

        res.json(products);
    } catch (err) {
        console.error('Product search error:', err);
        res.status(500).json({ error: 'Search failed' });
    }
});

// GET /api/products/:id
router.get('/:id', async (req, res) => {
    try {
        const { rows: productRows } = await pool.query('SELECT * FROM products WHERE id = $1', [req.params.id]);
        const product = productRows[0];
        if (!product) return res.status(404).json({ error: 'Product not found' });

        const { rows: ingredients } = await pool.query(`
            SELECT i.name, pi.position
            FROM product_ingredients pi JOIN ingredients i ON pi.ingredient_id = i.id
            WHERE pi.product_id = $1 ORDER BY pi.position
        `, [req.params.id]);

        const { rows: nutritionRows } = await pool.query(
            'SELECT * FROM nutrition_data WHERE product_id = $1', [req.params.id]
        );
        const nutrition = nutritionRows[0] || null;

        res.json({ ...product, ingredients, nutrition });
    } catch (err) {
        console.error('Product fetch error:', err);
        res.status(500).json({ error: 'Failed to fetch product' });
    }
});

// POST /api/products — add a new product (with ingredients)
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { name, brand, ingredients, barcode, description } = req.body;
        if (!name) return res.status(400).json({ error: 'Product name is required' });

        const { rows } = await pool.query(`
            INSERT INTO products (name, brand, barcode, description)
            VALUES ($1, $2, $3, $4) RETURNING id
        `, [name, brand || 'Unknown', barcode || null, description || null]);

        const productId = rows[0].id;

        if (ingredients && Array.isArray(ingredients)) {
            for (let idx = 0; idx < ingredients.length; idx++) {
                const ing = ingredients[idx];
                const normalized = ing.toLowerCase().trim();

                await pool.query(
                    'INSERT INTO ingredients (name, normalized_name) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING',
                    [ing, normalized]
                );

                const { rows: ingRows } = await pool.query(
                    'SELECT id FROM ingredients WHERE normalized_name = $1', [normalized]
                );
                if (ingRows[0]) {
                    await pool.query(
                        'INSERT INTO product_ingredients (product_id, ingredient_id, position) VALUES ($1, $2, $3) ON CONFLICT (product_id, ingredient_id) DO NOTHING',
                        [productId, ingRows[0].id, idx]
                    );
                }
            }
        }

        res.status(201).json({ id: productId, name, brand });
    } catch (err) {
        console.error('Product create error:', err);
        res.status(500).json({ error: 'Failed to create product' });
    }
});

module.exports = router;
