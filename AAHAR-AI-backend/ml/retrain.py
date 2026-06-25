"""
AAHAR-AI — Verified Retraining Pipeline
Retrains the ML model using the original dataset PLUS verified
learnings from the knowledge distillation pipeline.

Only uses data that has been:
  1. Initially identified by Gemini AI
  2. Validated by 2+ real users via discomfort/safe feedback
  3. NOT rejected by contradicting user feedback

Usage:
    python3 retrain.py              # retrain with verified data
    python3 retrain.py --stats      # show learning queue statistics
    python3 retrain.py --dry-run    # show what would be added without retraining
"""

import os
import sys
import json
import shutil
import pandas as pd
import numpy as np
import joblib
from datetime import datetime

# ═══════════════════════════════════════════════════════════════
# PATHS
# ═══════════════════════════════════════════════════════════════

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
ORIGINAL_DATASET = os.path.join(SCRIPT_DIR, 'allergen_dataset.csv')
MODEL_DIR = os.path.join(SCRIPT_DIR, 'model')
BACKUP_DIR = os.path.join(SCRIPT_DIR, 'model_backups')

ALLERGEN_LABELS = [
    'milk', 'eggs', 'peanuts', 'tree_nuts', 'wheat',
    'soy', 'fish', 'shellfish', 'sesame'
]

# Mapping from Gemini's allergen names to our label columns
ALLERGEN_NAME_MAP = {
    'milk': 'milk', 'dairy': 'milk', 'milk / dairy': 'milk', 'lactose': 'milk',
    'eggs': 'eggs', 'egg': 'eggs',
    'peanuts': 'peanuts', 'peanut': 'peanuts', 'groundnut': 'peanuts',
    'tree nuts': 'tree_nuts', 'tree_nuts': 'tree_nuts', 'nuts': 'tree_nuts',
    'almond': 'tree_nuts', 'cashew': 'tree_nuts', 'walnut': 'tree_nuts',
    'wheat': 'wheat', 'gluten': 'wheat', 'wheat / gluten': 'wheat',
    'soy': 'soy', 'soya': 'soy', 'soybean': 'soy',
    'fish': 'fish',
    'shellfish': 'shellfish', 'crustacean': 'shellfish',
    'sesame': 'sesame'
}


def load_env_db_url():
    """Load the PostgreSQL DATABASE_URL from .env file."""
    # Try reading from environment variable first
    if os.environ.get('DATABASE_URL'):
        return os.environ.get('DATABASE_URL')
    
    # Try reading from server/.env
    env_paths = [
        os.path.join(PROJECT_DIR, 'server', '.env'),
        os.path.join(PROJECT_DIR, '.env')
    ]
    for path in env_paths:
        if os.path.exists(path):
            with open(path, 'r') as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith('#'):
                        if 'DATABASE_URL=' in line:
                            return line.split('DATABASE_URL=', 1)[1].strip().strip('"').strip("'")
    return None


def get_db_connection():
    """Connect to the AAHAR-AI PostgreSQL database."""
    db_url = load_env_db_url()
    import psycopg2
    if not db_url:
        # fallback to defaults
        return psycopg2.connect(
            host="localhost",
            database="aaharai_db",
            user="aaharai",
            password="your_postgres_password",
            port="5432"
        )
    return psycopg2.connect(db_url)


def get_learning_stats():
    """Show statistics about the learning queue."""
    conn = get_db_connection()
    cursor = conn.cursor()

    # Check if table exists
    cursor.execute("""
        SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'ml_learning_queue'
        )
    """)
    exists = cursor.fetchone()[0]
    if not exists:
        print("❌ ml_learning_queue table doesn't exist yet. Run the server first to create it.")
        conn.close()
        return

    cursor.execute("SELECT COUNT(*) FROM ml_learning_queue")
    total = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM ml_learning_queue WHERE verified = 1")
    verified = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM ml_learning_queue WHERE rejected = 1")
    rejected = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM ml_learning_queue WHERE verified = 0 AND rejected = 0")
    pending = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM ml_learning_queue WHERE used_in_training = 1")
    used = cursor.fetchone()[0]

    print("=" * 60)
    print("📊 ML Learning Queue Statistics")
    print("=" * 60)
    print(f"   Total entries:          {total}")
    print(f"   ✅ Verified (ready):     {verified}")
    print(f"   ❌ Rejected (bad data):  {rejected}")
    print(f"   ⏳ Pending validation:   {pending}")
    print(f"   📦 Already used:         {used}")
    print(f"   🆕 New for retraining:   {verified - used}")

    if verified > 0:
        print(f"\n   Verified entries:")
        cursor.execute("""
            SELECT ingredient_name, allergen_name, gemini_confidence, confirmation_count, created_at 
            FROM ml_learning_queue WHERE verified = 1 ORDER BY confirmation_count DESC LIMIT 20
        """)
        rows = cursor.fetchall()
        for row in rows:
            print(f"   • {row[0]:30s} → {row[1]:15s} (conf: {row[2]:.0%}, {row[3]} confirmations)")

    conn.close()


def extract_verified_data():
    """Extract verified learning queue entries and convert to training format."""
    conn = get_db_connection()
    cursor = conn.cursor()

    # Check if table exists
    cursor.execute("""
        SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'ml_learning_queue'
        )
    """)
    exists = cursor.fetchone()[0]
    if not exists:
        conn.close()
        return pd.DataFrame()

    # Get verified, unused entries
    cursor.execute("""
        SELECT ingredient_text, ingredient_name, allergen_name, gemini_confidence
        FROM ml_learning_queue 
        WHERE verified = 1 AND rejected = 0 AND used_in_training = 0
    """)
    rows = cursor.fetchall()

    conn.close()

    if not rows:
        return pd.DataFrame()

    # Convert to training format
    # Group by ingredient_text to create multi-label rows
    text_allergens = {}
    for ingredient_text, ingredient_name, allergen_name, confidence in rows:
        text = ingredient_text.lower().strip()
        if text not in text_allergens:
            text_allergens[text] = {label: 0 for label in ALLERGEN_LABELS}
        
        # Map Gemini's allergen name to our label
        mapped_label = ALLERGEN_NAME_MAP.get(allergen_name.lower(), None)
        if mapped_label and mapped_label in ALLERGEN_LABELS:
            text_allergens[text][mapped_label] = 1

    # Build DataFrame
    records = []
    for text, labels in text_allergens.items():
        record = {'text': text}
        record.update(labels)
        records.append(record)

    return pd.DataFrame(records)


def mark_as_used():
    """Mark verified entries as used in training."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        UPDATE ml_learning_queue 
        SET used_in_training = 1, updated_at = CURRENT_TIMESTAMP
        WHERE verified = 1 AND rejected = 0 AND used_in_training = 0
    """)
    conn.commit()
    conn.close()


def backup_current_model():
    """Create a versioned backup of the current model."""
    if not os.path.exists(MODEL_DIR):
        return None

    os.makedirs(BACKUP_DIR, exist_ok=True)
    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    backup_path = os.path.join(BACKUP_DIR, f'model_{timestamp}')
    shutil.copytree(MODEL_DIR, backup_path)
    print(f"   💾 Backup saved: {backup_path}")
    return backup_path


def retrain(dry_run=False):
    """Main retraining pipeline."""
    print("=" * 60)
    print("🧠 AAHAR-AI — Verified Retraining Pipeline")
    print("=" * 60)

    # Step 1: Load original dataset
    if not os.path.exists(ORIGINAL_DATASET):
        print(f"❌ Original dataset not found: {ORIGINAL_DATASET}")
        sys.exit(1)

    original_df = pd.read_csv(ORIGINAL_DATASET)
    print(f"\n📂 Original dataset: {len(original_df)} samples")

    # Step 2: Extract verified learnings
    verified_df = extract_verified_data()
    if verified_df.empty:
        print(f"\n⚠️  No new verified data available for retraining.")
        print(f"   Data enters the learning queue when Gemini identifies unknown ingredients.")
        print(f"   It becomes 'verified' when 2+ users confirm via discomfort feedback.")
        print(f"   Run 'python3 retrain.py --stats' to check the queue status.")
        return

    print(f"🆕 New verified learnings: {verified_df.shape[0]} samples")

    # Show what's being added
    for _, row in verified_df.iterrows():
        active = [col for col in ALLERGEN_LABELS if row.get(col, 0) == 1]
        print(f"   + \"{row['text'][:60]}...\" → {active}")

    if dry_run:
        print(f"\n🔍 Dry run complete. No changes made.")
        return

    # Step 3: Backup current model
    print(f"\n📦 Backing up current model...")
    backup_path = backup_current_model()

    # Step 4: Merge datasets
    combined_df = pd.concat([original_df, verified_df], ignore_index=True)
    combined_df = combined_df.drop_duplicates(subset=['text'], keep='last')
    print(f"📊 Combined dataset: {len(combined_df)} samples ({len(combined_df) - len(original_df)} new)")

    # Step 5: Retrain using the same pipeline as train_model.py
    from train_model import build_tfidf_vectorizer, train_model, evaluate_model, save_model, test_predictions
    from sklearn.model_selection import train_test_split

    # Save combined dataset temporarily
    combined_path = os.path.join(SCRIPT_DIR, 'allergen_dataset_combined.csv')
    combined_df.to_csv(combined_path, index=False)

    # Use the existing training pipeline
    texts = combined_df['text'].values
    labels = combined_df[ALLERGEN_LABELS].values

    X_temp, X_test, y_temp, y_test = train_test_split(texts, labels, test_size=0.15, random_state=42)
    X_val = X_test # simple placeholder if validation is small, but let's match train_model exactly
    # To be extremely clean, check validation split:
    val_size = min(len(X_temp), 100) # dynamic validation split to avoid splits that are too small
    X_train, X_val, y_train, y_val = train_test_split(X_temp, y_temp, test_size=0.176, random_state=42)

    print(f"\n📊 Retrain Split: Train={len(X_train)} | Val={len(X_val)} | Test={len(X_test)}")

    vectorizer, _ = build_tfidf_vectorizer(X_train)
    X_train_tfidf = vectorizer.transform(X_train)
    X_val_tfidf = vectorizer.transform(X_val)
    X_test_tfidf = vectorizer.transform(X_test)

    model = train_model(X_train_tfidf, y_train, X_val_tfidf, y_val)
    metrics, overall, y_pred = evaluate_model(model, X_test_tfidf, y_test, ALLERGEN_LABELS)
    test_predictions(model, vectorizer, ALLERGEN_LABELS)
    save_model(model, vectorizer, metrics, overall, MODEL_DIR)

    # Step 6: Mark entries as used
    mark_as_used()

    # Step 7: Update metadata with retraining info
    metadata_path = os.path.join(MODEL_DIR, 'model_metadata.json')
    metadata = {}
    if os.path.exists(metadata_path):
        try:
            with open(metadata_path, 'r') as f:
                metadata = json.load(f)
        except Exception:
            pass
    metadata['retrained_at'] = datetime.now().isoformat()
    metadata['original_samples'] = len(original_df)
    metadata['verified_learnings'] = len(verified_df)
    metadata['total_samples'] = len(combined_df)
    metadata['model_version'] = metadata.get('model_version', 0) + 1
    metadata['backup_path'] = backup_path
    with open(metadata_path, 'w') as f:
        json.dump(metadata, f, indent=2)

    # Cleanup
    if os.path.exists(combined_path):
        os.remove(combined_path)

    print(f"\n{'=' * 60}")
    print(f"✅ Retraining complete!")
    print(f"   Model version: {metadata.get('model_version', 1)}")
    print(f"   New samples added: {len(verified_df)}")
    print(f"   Macro F1: {overall['macro_f1']:.4f}")
    print(f"   Backup at: {backup_path}")
    print(f"\n   ⚠️  Restart the ML prediction server to load the new model:")
    print(f"   $ python3 predict.py")
    print(f"{'=' * 60}")


if __name__ == '__main__':
    if '--stats' in sys.argv:
        get_learning_stats()
    elif '--dry-run' in sys.argv:
        retrain(dry_run=True)
    else:
        retrain()
