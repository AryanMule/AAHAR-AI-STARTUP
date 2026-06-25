"""
AAHAR-AI — Dataset Generator for Allergen Text Classifier
Generates realistic ingredient texts with multi-label allergen annotations.
Based on real-world food product patterns from Indian and global markets.
"""

import pandas as pd
import numpy as np
import random
import os
import json

# Seed for reproducibility
random.seed(42)
np.random.seed(42)

# ═══════════════════════════════════════════════════════════════
# INGREDIENT POOLS (Real-world ingredients per allergen category)
# ═══════════════════════════════════════════════════════════════

ALLERGEN_INGREDIENTS = {
    'milk': [
        'milk', 'whole milk', 'skimmed milk', 'milk solids', 'milk powder',
        'whey', 'whey protein', 'whey powder', 'casein', 'caseinate',
        'sodium caseinate', 'calcium caseinate', 'lactose', 'cream',
        'butter', 'butter oil', 'ghee', 'cheese', 'cheese powder',
        'cheddar cheese', 'mozzarella', 'parmesan', 'paneer', 'curd',
        'yogurt', 'buttermilk', 'condensed milk', 'evaporated milk',
        'lactalbumin', 'lactoglobulin', 'milk fat', 'cream cheese',
        'sour cream', 'ice cream', 'khoa', 'khoya', 'milk protein',
        'dairy cream', 'milk chocolate', 'curds'
    ],
    'eggs': [
        'egg', 'eggs', 'whole egg', 'egg white', 'egg yolk', 'egg powder',
        'dried egg', 'albumin', 'egg albumin', 'globulin', 'lysozyme',
        'mayonnaise', 'meringue', 'ovalbumin', 'ovomucin', 'ovomucoid',
        'egg lecithin', 'egg solids', 'pasteurized eggs'
    ],
    'peanuts': [
        'peanut', 'peanuts', 'groundnut', 'groundnuts', 'peanut oil',
        'peanut butter', 'peanut flour', 'peanut protein', 'arachis oil',
        'arachis hypogaea', 'roasted peanuts', 'crushed peanuts',
        'peanut paste', 'groundnut oil'
    ],
    'tree_nuts': [
        'almond', 'almonds', 'cashew', 'cashews', 'cashew nut',
        'walnut', 'walnuts', 'pistachio', 'pistachios', 'hazelnut',
        'hazelnuts', 'pecan', 'pecans', 'macadamia', 'brazil nut',
        'pine nut', 'pine nuts', 'praline', 'marzipan', 'nougat',
        'almond flour', 'almond milk', 'almond butter', 'cashew butter',
        'mixed nuts', 'tree nuts', 'nut paste', 'badam', 'kaju'
    ],
    'wheat': [
        'wheat', 'wheat flour', 'whole wheat', 'refined wheat flour',
        'maida', 'atta', 'semolina', 'suji', 'rava', 'gluten',
        'wheat starch', 'wheat bran', 'wheat germ', 'wheat protein',
        'hydrolyzed wheat protein', 'durum wheat', 'spelt', 'bulgur',
        'couscous', 'seitan', 'flour', 'all purpose flour', 'bread flour',
        'wheat gluten', 'vital wheat gluten', 'enriched flour',
        'enriched wheat flour', 'bleached flour', 'self raising flour'
    ],
    'soy': [
        'soy', 'soya', 'soybean', 'soybeans', 'soy lecithin',
        'soy protein', 'soy protein isolate', 'soy sauce', 'soya sauce',
        'soy flour', 'soy oil', 'soybean oil', 'soy milk', 'tofu',
        'tempeh', 'edamame', 'miso', 'textured vegetable protein',
        'textured soy protein', 'soy concentrate', 'hydrolyzed soy protein'
    ],
    'fish': [
        'fish', 'cod', 'salmon', 'tuna', 'anchovy', 'anchovies',
        'sardine', 'sardines', 'mackerel', 'herring', 'fish sauce',
        'fish oil', 'fish extract', 'fish protein', 'surimi',
        'worcestershire sauce', 'omega 3 fish oil', 'cod liver oil',
        'dried fish', 'fish powder', 'fish paste'
    ],
    'shellfish': [
        'shrimp', 'prawns', 'lobster', 'crab', 'crayfish', 'crawfish',
        'clam', 'clams', 'mussel', 'mussels', 'oyster', 'oysters',
        'scallop', 'scallops', 'squid', 'calamari', 'octopus',
        'shellfish', 'crustacean', 'shrimp paste', 'prawn crackers'
    ],
    'sesame': [
        'sesame', 'sesame seeds', 'sesame oil', 'tahini', 'halvah',
        'sesame paste', 'til', 'til oil', 'gingelly oil', 'sesame flour',
        'roasted sesame', 'black sesame', 'white sesame'
    ]
}

# Neutral ingredients (non-allergenic)
NEUTRAL_INGREDIENTS = [
    'sugar', 'salt', 'water', 'rice', 'corn', 'corn starch', 'potato starch',
    'tapioca starch', 'rice flour', 'corn flour', 'vegetable oil', 'palm oil',
    'sunflower oil', 'canola oil', 'olive oil', 'coconut oil', 'coconut',
    'vinegar', 'citric acid', 'ascorbic acid', 'baking soda', 'baking powder',
    'yeast', 'pectin', 'gelatin', 'agar agar', 'guar gum', 'xanthan gum',
    'carrageenan', 'sodium bicarbonate', 'potassium sorbate', 'calcium carbonate',
    'iron', 'zinc', 'vitamin a', 'vitamin b1', 'vitamin b2', 'vitamin b6',
    'vitamin b12', 'vitamin c', 'vitamin d', 'vitamin e', 'folic acid',
    'niacin', 'thiamine', 'riboflavin', 'pantothenic acid', 'biotin',
    'black pepper', 'turmeric', 'cumin', 'coriander', 'chili', 'chilli',
    'garlic', 'ginger', 'onion', 'onion powder', 'garlic powder',
    'paprika', 'cinnamon', 'cardamom', 'cloves', 'nutmeg', 'bay leaf',
    'oregano', 'basil', 'thyme', 'rosemary', 'parsley', 'dill',
    'tomato', 'tomato paste', 'tomato puree', 'tomato powder',
    'potato', 'peas', 'green peas', 'chickpeas', 'lentils', 'dal',
    'beans', 'kidney beans', 'black beans', 'mung beans', 'rajma',
    'apple', 'banana', 'mango', 'strawberry', 'blueberry', 'raspberry',
    'lemon', 'lime', 'orange', 'pineapple', 'grape', 'cherry',
    'cocoa', 'cocoa powder', 'cocoa butter', 'dark chocolate',
    'honey', 'jaggery', 'molasses', 'maple syrup', 'corn syrup',
    'maltodextrin', 'dextrose', 'fructose', 'glucose', 'invert sugar',
    'natural flavors', 'artificial flavors', 'vanilla', 'vanilla extract',
    'caramel color', 'annatto', 'beta carotene', 'red 40', 'yellow 5',
    'modified food starch', 'emulsifier', 'stabilizer', 'preservative',
    'sodium benzoate', 'calcium propionate', 'tbhq', 'bha', 'bht',
    'monosodium glutamate', 'msg', 'iodized salt', 'rock salt',
    'green chili', 'red chili', 'curry leaves', 'mustard seeds',
    'fennel seeds', 'fenugreek', 'asafoetida', 'tamarind',
    'jaggery powder', 'mishri', 'oats', 'millet', 'ragi', 'jowar',
    'bajra', 'quinoa', 'buckwheat', 'amaranth', 'sago', 'sabudana'
]

# Product templates (Indian + International)
PRODUCT_TEMPLATES = {
    'biscuit': {
        'base': ['sugar', 'palm oil', 'salt', 'baking soda', 'emulsifier', 'vanilla'],
        'common_allergens': ['wheat', 'milk', 'soy'],
        'optional_allergens': ['eggs', 'tree_nuts', 'peanuts']
    },
    'chocolate': {
        'base': ['sugar', 'cocoa butter', 'cocoa', 'vanilla', 'emulsifier'],
        'common_allergens': ['milk', 'soy'],
        'optional_allergens': ['tree_nuts', 'peanuts', 'wheat']
    },
    'bread': {
        'base': ['yeast', 'salt', 'sugar', 'vegetable oil', 'preservative'],
        'common_allergens': ['wheat'],
        'optional_allergens': ['milk', 'eggs', 'soy', 'sesame']
    },
    'noodles': {
        'base': ['salt', 'vegetable oil', 'onion powder', 'garlic powder', 'spices'],
        'common_allergens': ['wheat'],
        'optional_allergens': ['soy', 'eggs', 'fish', 'shellfish']
    },
    'chips': {
        'base': ['potato', 'vegetable oil', 'salt', 'sugar', 'spices'],
        'common_allergens': [],
        'optional_allergens': ['wheat', 'milk', 'soy']
    },
    'ice_cream': {
        'base': ['sugar', 'water', 'vanilla', 'emulsifier', 'stabilizer', 'caramel color'],
        'common_allergens': ['milk', 'eggs'],
        'optional_allergens': ['tree_nuts', 'peanuts', 'soy', 'wheat']
    },
    'cake': {
        'base': ['sugar', 'palm oil', 'baking powder', 'vanilla', 'salt'],
        'common_allergens': ['wheat', 'eggs', 'milk'],
        'optional_allergens': ['soy', 'tree_nuts', 'peanuts']
    },
    'sauce': {
        'base': ['water', 'sugar', 'salt', 'vinegar', 'spices', 'garlic', 'onion'],
        'common_allergens': ['soy'],
        'optional_allergens': ['wheat', 'fish', 'shellfish', 'sesame']
    },
    'cereal': {
        'base': ['sugar', 'salt', 'corn starch', 'vitamin a', 'vitamin b1', 'iron'],
        'common_allergens': ['wheat'],
        'optional_allergens': ['milk', 'tree_nuts', 'soy']
    },
    'curry_paste': {
        'base': ['water', 'salt', 'turmeric', 'cumin', 'coriander', 'chili', 'garlic', 'ginger'],
        'common_allergens': [],
        'optional_allergens': ['peanuts', 'fish', 'soy', 'sesame', 'tree_nuts']
    },
    'protein_bar': {
        'base': ['sugar', 'corn syrup', 'cocoa', 'palm oil', 'salt', 'vanilla'],
        'common_allergens': ['milk', 'soy'],
        'optional_allergens': ['peanuts', 'tree_nuts', 'wheat', 'eggs']
    },
    'namkeen': {
        'base': ['vegetable oil', 'salt', 'turmeric', 'chili', 'cumin', 'black pepper'],
        'common_allergens': ['wheat', 'peanuts'],
        'optional_allergens': ['tree_nuts', 'sesame', 'soy']
    },
    'mithai': {
        'base': ['sugar', 'ghee', 'cardamom', 'saffron', 'rose water'],
        'common_allergens': ['milk'],
        'optional_allergens': ['wheat', 'tree_nuts', 'peanuts', 'sesame']
    },
    'soup': {
        'base': ['water', 'salt', 'onion', 'garlic', 'pepper', 'corn starch', 'vegetable oil'],
        'common_allergens': [],
        'optional_allergens': ['wheat', 'milk', 'soy', 'fish', 'shellfish', 'eggs']
    },
    'salad_dressing': {
        'base': ['water', 'vinegar', 'sugar', 'salt', 'spices', 'vegetable oil'],
        'common_allergens': ['eggs'],
        'optional_allergens': ['milk', 'soy', 'wheat', 'fish', 'sesame']
    },
    'energy_drink': {
        'base': ['water', 'sugar', 'citric acid', 'natural flavors', 'caffeine', 'vitamin b6', 'vitamin b12'],
        'common_allergens': [],
        'optional_allergens': ['milk']
    },
    'pickle': {
        'base': ['salt', 'vegetable oil', 'turmeric', 'chili', 'fenugreek', 'vinegar'],
        'common_allergens': [],
        'optional_allergens': ['sesame', 'peanuts']
    },
    'pasta_sauce': {
        'base': ['tomato puree', 'water', 'sugar', 'salt', 'garlic', 'onion', 'olive oil', 'basil', 'oregano'],
        'common_allergens': [],
        'optional_allergens': ['wheat', 'milk', 'soy']
    }
}


def generate_ingredient_text(product_type=None, force_allergens=None, force_no_allergens=False):
    """Generate a realistic ingredient list with known allergen labels."""
    
    if product_type is None:
        product_type = random.choice(list(PRODUCT_TEMPLATES.keys()))
    
    template = PRODUCT_TEMPLATES[product_type]
    ingredients = list(template['base'])
    labels = {k: 0 for k in ALLERGEN_INGREDIENTS.keys()}
    
    if force_no_allergens:
        # Add only neutral ingredients
        extra = random.sample(NEUTRAL_INGREDIENTS, random.randint(2, 6))
        ingredients.extend(extra)
    else:
        # Add common allergens with high probability
        for allergen in template['common_allergens']:
            if force_allergens and allergen in force_allergens:
                ing = random.choice(ALLERGEN_INGREDIENTS[allergen])
                ingredients.append(ing)
                labels[allergen] = 1
            elif random.random() < 0.85:
                ing = random.choice(ALLERGEN_INGREDIENTS[allergen])
                ingredients.append(ing)
                labels[allergen] = 1
        
        # Add optional allergens with lower probability
        for allergen in template['optional_allergens']:
            if force_allergens and allergen in force_allergens:
                ing = random.choice(ALLERGEN_INGREDIENTS[allergen])
                ingredients.append(ing)
                labels[allergen] = 1
            elif random.random() < 0.3:
                ing = random.choice(ALLERGEN_INGREDIENTS[allergen])
                ingredients.append(ing)
                labels[allergen] = 1
        
        # Force specific allergens if requested
        if force_allergens:
            for allergen in force_allergens:
                if labels[allergen] == 0:
                    ing = random.choice(ALLERGEN_INGREDIENTS[allergen])
                    ingredients.append(ing)
                    labels[allergen] = 1
    
    # Add some neutral ingredients for realism
    n_neutral = random.randint(2, 5)
    neutrals = random.sample(NEUTRAL_INGREDIENTS, min(n_neutral, len(NEUTRAL_INGREDIENTS)))
    ingredients.extend(neutrals)
    
    # Shuffle and format
    random.shuffle(ingredients)
    
    # Vary formatting (comma-separated, with percentages, etc.)
    fmt = random.choice(['comma', 'comma_upper', 'mixed', 'with_pct'])
    if fmt == 'comma':
        text = ', '.join(ingredients)
    elif fmt == 'comma_upper':
        text = ', '.join(i.upper() for i in ingredients)
    elif fmt == 'mixed':
        text = ', '.join(i.title() if random.random() > 0.5 else i for i in ingredients)
    elif fmt == 'with_pct':
        parts = []
        for i, ing in enumerate(ingredients):
            if i < 3 and random.random() > 0.5:
                pct = random.randint(5, 40)
                parts.append(f'{ing} ({pct}%)')
            else:
                parts.append(ing)
        text = ', '.join(parts)
    
    return text, labels


def generate_dataset(n_samples=5000):
    """Generate a full training dataset."""
    
    data = []
    allergen_names = list(ALLERGEN_INGREDIENTS.keys())
    
    # Phase 1: Template-based generation (60% of data)
    for _ in range(int(n_samples * 0.6)):
        text, labels = generate_ingredient_text()
        data.append({'text': text, **labels})
    
    # Phase 2: Force each allergen to have sufficient positive samples (20%)
    per_allergen = int(n_samples * 0.2) // len(allergen_names)
    for allergen in allergen_names:
        for _ in range(per_allergen):
            text, labels = generate_ingredient_text(force_allergens=[allergen])
            data.append({'text': text, **labels})
    
    # Phase 3: Multi-allergen combinations (10%)
    for _ in range(int(n_samples * 0.1)):
        n_allergens = random.randint(2, 4)
        combo = random.sample(allergen_names, n_allergens)
        text, labels = generate_ingredient_text(force_allergens=combo)
        data.append({'text': text, **labels})
    
    # Phase 4: Allergen-free samples (10%)
    for _ in range(int(n_samples * 0.1)):
        text, labels = generate_ingredient_text(force_no_allergens=True)
        data.append({'text': text, **labels})
    
    df = pd.DataFrame(data)
    
    # Shuffle
    df = df.sample(frac=1, random_state=42).reset_index(drop=True)
    
    return df


if __name__ == '__main__':
    print("=" * 60)
    print("AAHAR-AI — Generating Allergen Training Dataset")
    print("=" * 60)
    
    # Generate dataset
    df = generate_dataset(n_samples=6000)
    
    # Save
    output_dir = os.path.dirname(os.path.abspath(__file__))
    csv_path = os.path.join(output_dir, 'allergen_dataset.csv')
    df.to_csv(csv_path, index=False)
    
    # Print statistics
    allergen_cols = list(ALLERGEN_INGREDIENTS.keys())
    print(f"\n📊 Dataset Statistics:")
    print(f"   Total samples: {len(df)}")
    print(f"   Features: ingredient text")
    print(f"   Labels: {len(allergen_cols)} allergen classes (multi-label)")
    print(f"\n   Per-allergen positive sample counts:")
    for col in allergen_cols:
        pos = df[col].sum()
        pct = (pos / len(df)) * 100
        print(f"   • {col:15s}: {pos:5d} ({pct:.1f}%)")
    
    # Sample distribution
    total_labels = df[allergen_cols].sum(axis=1)
    print(f"\n   Allergens per sample distribution:")
    for n in range(max(int(total_labels.max()) + 1, 5)):
        count = (total_labels == n).sum()
        if count > 0:
            print(f"   • {n} allergens: {count} samples")
    
    print(f"\n✅ Dataset saved to: {csv_path}")
    print(f"   File size: {os.path.getsize(csv_path) / 1024:.1f} KB")
    
    # Show a few examples
    print(f"\n📋 Sample entries:")
    for i in range(3):
        row = df.iloc[i]
        active = [col for col in allergen_cols if row[col] == 1]
        print(f"\n   [{i+1}] Text: \"{row['text'][:80]}...\"")
        print(f"       Allergens: {active if active else ['NONE']}")
