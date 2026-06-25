-- ============================================================
-- AAHAR-AI Database Schema
-- PostgreSQL
-- ============================================================

-- Users & Authentication
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Master allergen list (before tables that reference it)
CREATE TABLE IF NOT EXISTS allergens (
    id SERIAL PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    category TEXT DEFAULT 'common',
    icon TEXT DEFAULT '⚠️',
    keywords TEXT NOT NULL DEFAULT '[]'
);

-- User allergy profiles
CREATE TABLE IF NOT EXISTS user_allergies (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    allergen_id INTEGER NOT NULL REFERENCES allergens(id),
    severity TEXT CHECK(severity IN ('low', 'medium', 'high')) DEFAULT 'medium',
    weight REAL DEFAULT 0.6,
    UNIQUE(user_id, allergen_id)
);

-- User preferences
CREATE TABLE IF NOT EXISTS user_preferences (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    sensitivity_level TEXT CHECK(sensitivity_level IN ('mild', 'moderate', 'strict')) DEFAULT 'moderate',
    alert_preference TEXT DEFAULT 'strict_warning',
    diet_preferences TEXT DEFAULT '[]',
    medical_conditions TEXT DEFAULT '[]',
    custom_allergens TEXT DEFAULT '[]',
    emergency_contact_name TEXT DEFAULT '',
    emergency_contact_phone TEXT DEFAULT ''
);

-- Products
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    brand TEXT DEFAULT 'Unknown',
    image_url TEXT,
    barcode TEXT,
    description TEXT,
    verified INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Normalized ingredients
CREATE TABLE IF NOT EXISTS ingredients (
    id SERIAL PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    normalized_name TEXT NOT NULL,
    category TEXT DEFAULT 'general'
);

-- Product ↔ Ingredient mapping
CREATE TABLE IF NOT EXISTS product_ingredients (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
    position INTEGER DEFAULT 0,
    UNIQUE(product_id, ingredient_id)
);

-- Ingredient ↔ Allergen mapping with confidence
CREATE TABLE IF NOT EXISTS ingredient_allergens (
    id SERIAL PRIMARY KEY,
    ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
    allergen_id INTEGER NOT NULL REFERENCES allergens(id),
    confidence_score REAL DEFAULT 0.8,
    risk_level TEXT CHECK(risk_level IN ('definite', 'likely', 'possible')) DEFAULT 'likely',
    source TEXT DEFAULT 'system',
    UNIQUE(ingredient_id, allergen_id)
);

-- Nutrition data per product
CREATE TABLE IF NOT EXISTS nutrition_data (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    serving_size TEXT,
    calories REAL,
    total_fat REAL,
    saturated_fat REAL,
    sodium REAL,
    total_carbs REAL,
    sugar REAL,
    protein REAL,
    fiber REAL,
    extra_data TEXT DEFAULT '{}'
);

-- Scan history
CREATE TABLE IF NOT EXISTS scan_history (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id),
    scan_type TEXT CHECK(scan_type IN ('product_image', 'product', 'ocr', 'text')) NOT NULL,
    input_text TEXT,
    result_json TEXT NOT NULL,
    risk_score REAL,
    source TEXT DEFAULT 'gemini',
    created_at TIMESTAMP DEFAULT NOW()
);

-- User feedback for closed-loop learning
CREATE TABLE IF NOT EXISTS feedback (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scan_id INTEGER NOT NULL REFERENCES scan_history(id) ON DELETE CASCADE,
    feedback_type TEXT CHECK(feedback_type IN ('correct', 'incorrect', 'missing_allergen', 'false_positive')) NOT NULL,
    allergen_id INTEGER REFERENCES allergens(id),
    comment TEXT,
    processed INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_allergies_user ON user_allergies(user_id);
CREATE INDEX IF NOT EXISTS idx_product_ingredients_product ON product_ingredients(product_id);
CREATE INDEX IF NOT EXISTS idx_ingredient_allergens_ingredient ON ingredient_allergens(ingredient_id);
CREATE INDEX IF NOT EXISTS idx_scan_history_user ON scan_history(user_id);
CREATE INDEX IF NOT EXISTS idx_feedback_scan ON feedback(scan_id);
CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);

-- ============================================================
-- Adaptive Allergy Intelligence — Dynamic learning tables
-- ============================================================

-- Suspected allergies — dynamically learned from user feedback patterns
CREATE TABLE IF NOT EXISTS suspected_allergies (
    id SERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    allergen_name TEXT NOT NULL,
    confidence REAL DEFAULT 0.0,
    negative_count INTEGER DEFAULT 0,
    positive_count INTEGER DEFAULT 0,
    trend TEXT DEFAULT 'stable',
    status TEXT DEFAULT 'monitoring',
    first_reported_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, allergen_name)
);

-- Per-scan user feedback for adaptive learning
CREATE TABLE IF NOT EXISTS scan_feedback (
    id SERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    scan_id INTEGER,
    feedback_type TEXT CHECK(feedback_type IN ('discomfort', 'safe')) NOT NULL,
    allergens_present TEXT DEFAULT '[]',
    product_name TEXT,
    ingredient_text TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_suspected_allergies_user ON suspected_allergies(user_id);
CREATE INDEX IF NOT EXISTS idx_scan_feedback_user ON scan_feedback(user_id);
CREATE INDEX IF NOT EXISTS idx_scan_feedback_type ON scan_feedback(feedback_type);

-- ============================================================
-- ML Verified Learning Pipeline — Knowledge Distillation
-- ============================================================

CREATE TABLE IF NOT EXISTS ml_learning_queue (
    id SERIAL PRIMARY KEY,
    ingredient_text TEXT NOT NULL,
    ingredient_name TEXT NOT NULL,
    allergen_name TEXT NOT NULL,
    gemini_confidence REAL DEFAULT 0.5,
    risk_level TEXT DEFAULT 'possible',
    verified INTEGER DEFAULT 0,
    rejected INTEGER DEFAULT 0,
    confirmation_count INTEGER DEFAULT 0,
    rejection_count INTEGER DEFAULT 0,
    used_in_training INTEGER DEFAULT 0,
    source TEXT DEFAULT 'gemini',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(ingredient_name, allergen_name)
);

CREATE INDEX IF NOT EXISTS idx_ml_learning_verified ON ml_learning_queue(verified);
CREATE INDEX IF NOT EXISTS idx_ml_learning_ingredient ON ml_learning_queue(ingredient_name);
CREATE INDEX IF NOT EXISTS idx_ml_learning_allergen ON ml_learning_queue(allergen_name);
