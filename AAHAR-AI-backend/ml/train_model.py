"""
AAHAR-AI — Multi-Label Allergen Text Classifier
Trains a TF-IDF + Neural Network model to predict allergens from ingredient text.

Model Architecture:
    TF-IDF Vectorizer (10,000 features)
          ↓
    Dense(512, ReLU) + BatchNorm + Dropout(0.4)
          ↓
    Dense(256, ReLU) + BatchNorm + Dropout(0.3)
          ↓
    Dense(128, ReLU) + Dropout(0.2)
          ↓
    Dense(9, Sigmoid)  →  Multi-label probabilities

Training: Binary Cross-Entropy Loss, Adam Optimizer
Evaluation: Per-label Precision, Recall, F1, plus Hamming Loss
"""

import os
import json
import numpy as np
import pandas as pd
import joblib
from datetime import datetime

from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.neural_network import MLPClassifier
from sklearn.multioutput import MultiOutputClassifier
from sklearn.metrics import (
    classification_report, hamming_loss, accuracy_score,
    precision_score, recall_score, f1_score
)
from sklearn.preprocessing import MultiLabelBinarizer

# ═══════════════════════════════════════════════════════════════
# CONFIGURATION
# ═══════════════════════════════════════════════════════════════

ALLERGEN_LABELS = [
    'milk', 'eggs', 'peanuts', 'tree_nuts', 'wheat',
    'soy', 'fish', 'shellfish', 'sesame'
]

TFIDF_MAX_FEATURES = 10000
TEST_SIZE = 0.15
VAL_SIZE = 0.15
RANDOM_STATE = 42

# MLP Configuration
MLP_CONFIG = {
    'hidden_layer_sizes': (512, 256, 128),
    'activation': 'relu',
    'solver': 'adam',
    'alpha': 0.001,           # L2 regularization
    'batch_size': 64,
    'learning_rate': 'adaptive',
    'learning_rate_init': 0.001,
    'max_iter': 200,
    'early_stopping': True,
    'validation_fraction': 0.1,
    'n_iter_no_change': 15,
    'random_state': RANDOM_STATE,
    'verbose': True
}


def load_dataset(csv_path):
    """Load and validate the training dataset."""
    print(f"\n📂 Loading dataset from: {csv_path}")
    df = pd.read_csv(csv_path)

    # Validate columns
    assert 'text' in df.columns, "Missing 'text' column"
    for label in ALLERGEN_LABELS:
        assert label in df.columns, f"Missing label column: {label}"

    # Clean text
    df['text'] = df['text'].astype(str).str.lower().str.strip()
    df = df[df['text'].str.len() > 10]  # Remove too-short entries

    print(f"   Loaded {len(df)} valid samples")
    return df


def build_tfidf_vectorizer(texts):
    """Build and fit TF-IDF vectorizer."""
    print(f"\n🔤 Building TF-IDF Vectorizer (max_features={TFIDF_MAX_FEATURES})")

    vectorizer = TfidfVectorizer(
        max_features=TFIDF_MAX_FEATURES,
        ngram_range=(1, 2),       # Unigrams + Bigrams (captures "peanut butter", "soy lecithin")
        min_df=2,                  # Ignore very rare terms
        max_df=0.95,               # Ignore too-common terms
        sublinear_tf=True,         # Apply sublinear TF scaling
        strip_accents='unicode',
        token_pattern=r'(?u)\b\w[\w\-]+\b'  # Keep hyphenated words
    )

    X = vectorizer.fit_transform(texts)
    print(f"   Vocabulary size: {len(vectorizer.vocabulary_)}")
    print(f"   Feature matrix shape: {X.shape}")

    # Top features
    feature_names = vectorizer.get_feature_names_out()
    print(f"   Sample features: {list(feature_names[:10])}")

    return vectorizer, X


def train_model(X_train, y_train, X_val, y_val):
    """Train Multi-Label MLP Classifier."""
    print(f"\n🧠 Training Multi-Label Neural Network")
    print(f"   Architecture: Input({X_train.shape[1]}) → 512 → 256 → 128 → 9")
    print(f"   Training samples: {X_train.shape[0]}")
    print(f"   Validation samples: {X_val.shape[0]}")

    # Use MultiOutputClassifier to wrap MLP for multi-label
    base_mlp = MLPClassifier(**MLP_CONFIG)
    model = MultiOutputClassifier(base_mlp, n_jobs=-1)

    print(f"\n   Training started at {datetime.now().strftime('%H:%M:%S')}...")
    model.fit(X_train, y_train)
    print(f"   Training completed at {datetime.now().strftime('%H:%M:%S')}")

    return model


def evaluate_model(model, X_test, y_test, label_names):
    """Comprehensive model evaluation."""
    print(f"\n📊 Evaluating Model on {X_test.shape[0]} test samples")
    print("=" * 60)

    y_pred = model.predict(X_test)

    # Per-label metrics
    print(f"\n{'Label':15s} {'Precision':>10s} {'Recall':>10s} {'F1-Score':>10s} {'Support':>10s}")
    print("-" * 60)

    metrics = {}
    for i, label in enumerate(label_names):
        p = precision_score(y_test[:, i], y_pred[:, i], zero_division=0)
        r = recall_score(y_test[:, i], y_pred[:, i], zero_division=0)
        f1 = f1_score(y_test[:, i], y_pred[:, i], zero_division=0)
        support = int(y_test[:, i].sum())
        print(f"{label:15s} {p:10.4f} {r:10.4f} {f1:10.4f} {support:10d}")
        metrics[label] = {'precision': round(p, 4), 'recall': round(r, 4), 'f1': round(f1, 4), 'support': support}

    print("-" * 60)

    # Overall metrics
    h_loss = hamming_loss(y_test, y_pred)
    macro_p = precision_score(y_test, y_pred, average='macro', zero_division=0)
    macro_r = recall_score(y_test, y_pred, average='macro', zero_division=0)
    macro_f1 = f1_score(y_test, y_pred, average='macro', zero_division=0)
    micro_f1 = f1_score(y_test, y_pred, average='micro', zero_division=0)
    subset_acc = accuracy_score(y_test, y_pred)  # Exact match ratio

    print(f"\n{'Macro Avg':15s} {macro_p:10.4f} {macro_r:10.4f} {macro_f1:10.4f}")
    print(f"{'Micro Avg':15s} {'':10s} {'':10s} {micro_f1:10.4f}")
    print(f"\n   Hamming Loss:     {h_loss:.4f}  (lower is better)")
    print(f"   Subset Accuracy:  {subset_acc:.4f}  (exact match ratio)")
    print(f"   Macro F1-Score:   {macro_f1:.4f}")
    print(f"   Micro F1-Score:   {micro_f1:.4f}")

    overall = {
        'hamming_loss': round(h_loss, 4),
        'subset_accuracy': round(subset_acc, 4),
        'macro_precision': round(macro_p, 4),
        'macro_recall': round(macro_r, 4),
        'macro_f1': round(macro_f1, 4),
        'micro_f1': round(micro_f1, 4)
    }

    return metrics, overall, y_pred


def test_predictions(model, vectorizer, label_names):
    """Test the model on sample ingredient texts."""
    test_cases = [
        "wheat flour, sugar, palm oil, milk powder, whey, soy lecithin, salt, vanilla",
        "rice, water, salt, turmeric, cumin, coriander, chili, vegetable oil",
        "sugar, cocoa butter, whole milk, almonds, cashews, soy lecithin, vanilla",
        "maida, eggs, butter, sugar, baking powder, vanilla extract, cream",
        "potato, sunflower oil, salt, paprika, onion powder, garlic powder",
        "shrimp, fish sauce, soy sauce, sugar, garlic, chili, sesame oil",
        "peanut butter, sugar, palm oil, salt, groundnut oil",
        "oats, honey, coconut, rice flour, ragi, jaggery, cardamom",
    ]

    print(f"\n🧪 Sample Predictions:")
    print("=" * 60)

    for text in test_cases:
        X = vectorizer.transform([text.lower()])
        pred = model.predict(X)[0]
        proba_all = []

        # Get probabilities from each sub-estimator
        for j, estimator in enumerate(model.estimators_):
            proba = estimator.predict_proba(X)[0]
            # For binary classification, probability of class 1
            if len(proba) > 1:
                proba_all.append(round(float(proba[1]), 3))
            else:
                proba_all.append(round(float(proba[0]), 3) if pred[j] == 1 else 0.0)

        detected = [(label_names[i], proba_all[i]) for i in range(len(label_names)) if pred[i] == 1]

        print(f"\n   Input: \"{text[:70]}{'...' if len(text) > 70 else ''}\"")
        if detected:
            print(f"   Detected: {', '.join(f'{name} ({prob:.0%})' for name, prob in detected)}")
        else:
            print(f"   Detected: No allergens (safe)")


def save_model(model, vectorizer, metrics, overall, output_dir):
    """Save model, vectorizer, and metadata for Node.js integration."""
    os.makedirs(output_dir, exist_ok=True)

    # Save model
    model_path = os.path.join(output_dir, 'allergen_classifier.joblib')
    joblib.dump(model, model_path)
    print(f"\n💾 Model saved: {model_path} ({os.path.getsize(model_path) / 1024 / 1024:.1f} MB)")

    # Save vectorizer
    vectorizer_path = os.path.join(output_dir, 'tfidf_vectorizer.joblib')
    joblib.dump(vectorizer, vectorizer_path)
    print(f"   Vectorizer saved: {vectorizer_path} ({os.path.getsize(vectorizer_path) / 1024 / 1024:.1f} MB)")

    # Save metadata
    metadata = {
        'model_type': 'MultiOutputClassifier(MLPClassifier)',
        'architecture': '512 → 256 → 128 → 9 (sigmoid)',
        'tfidf_features': TFIDF_MAX_FEATURES,
        'ngram_range': '(1, 2)',
        'labels': ALLERGEN_LABELS,
        'n_labels': len(ALLERGEN_LABELS),
        'per_label_metrics': metrics,
        'overall_metrics': overall,
        'trained_at': datetime.now().isoformat(),
        'framework': 'scikit-learn',
        'python_version': '3.12'
    }
    metadata_path = os.path.join(output_dir, 'model_metadata.json')
    with open(metadata_path, 'w') as f:
        json.dump(metadata, f, indent=2)
    print(f"   Metadata saved: {metadata_path}")


# ═══════════════════════════════════════════════════════════════
# MAIN TRAINING PIPELINE
# ═══════════════════════════════════════════════════════════════

def main():
    print("=" * 60)
    print("🛡️  AAHAR-AI — Allergen Text Classifier Training Pipeline")
    print("=" * 60)
    
    script_dir = os.path.dirname(os.path.abspath(__file__))
    csv_path = os.path.join(script_dir, 'allergen_dataset.csv')
    model_dir = os.path.join(script_dir, 'model')
    
    # Step 1: Load dataset
    df = load_dataset(csv_path)
    
    # Step 2: Split dataset
    texts = df['text'].values
    labels = df[ALLERGEN_LABELS].values
    
    X_temp, X_test, y_temp, y_test = train_test_split(
        texts, labels, test_size=TEST_SIZE, random_state=RANDOM_STATE
    )
    X_train, X_val, y_train, y_val = train_test_split(
        X_temp, y_temp, test_size=VAL_SIZE / (1 - TEST_SIZE), random_state=RANDOM_STATE
    )
    
    print(f"\n📊 Data Split:")
    print(f"   Train: {len(X_train)} | Validation: {len(X_val)} | Test: {len(X_test)}")
    
    # Step 3: Build TF-IDF features
    vectorizer, _ = build_tfidf_vectorizer(X_train)
    X_train_tfidf = vectorizer.transform(X_train)
    X_val_tfidf = vectorizer.transform(X_val)
    X_test_tfidf = vectorizer.transform(X_test)
    
    # Step 4: Train model
    model = train_model(X_train_tfidf, y_train, X_val_tfidf, y_val)
    
    # Step 5: Evaluate
    metrics, overall, y_pred = evaluate_model(model, X_test_tfidf, y_test, ALLERGEN_LABELS)
    
    # Step 6: Test predictions
    test_predictions(model, vectorizer, ALLERGEN_LABELS)
    
    # Step 7: Save everything
    save_model(model, vectorizer, metrics, overall, model_dir)
    
    print(f"\n{'=' * 60}")
    print(f"✅ Training complete! Model ready for integration.")
    print(f"   Macro F1: {overall['macro_f1']:.4f}")
    print(f"   Hamming Loss: {overall['hamming_loss']:.4f}")
    print(f"{'=' * 60}")


if __name__ == '__main__':
    main()
