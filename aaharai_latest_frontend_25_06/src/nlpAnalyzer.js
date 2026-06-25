// ============================================================
// AAHAR-AI — NLP analyzer (no DOM)
// ============================================================

import Tesseract from "tesseract.js";
import { getProfile, getSeverityWeight, getAuthHeaders } from "./authLogic.js";

export const ALLERGEN_DB = {
  Milk: {
    keywords: [
      "milk",
      "lactose",
      "casein",
      "caseinate",
      "whey",
      "cream",
      "butter",
      "ghee",
      "cheese",
      "curd",
      "yogurt",
      "yoghurt",
      "buttermilk",
      "cheddar",
      "mozzarella",
      "feta",
      "parmesan",
      "ice cream",
      "gelato",
      "sherbet",
      "condensed milk",
      "evaporated milk",
      "milk powder",
      "lactalbumin",
      "lactoglobulin",
      "galactose",
      "paneer",
      "khoa",
      "khoya",
    ],
    icon: "🥛",
  },
  Eggs: {
    keywords: [
      "egg",
      "eggs",
      "albumin",
      "globulin",
      "lysozyme",
      "mayonnaise",
      "meringue",
      "ovalbumin",
      "ovomucin",
      "ovomucoid",
      "ovovitellin",
      "surimi",
    ],
    icon: "🥚",
  },
  Peanuts: {
    keywords: [
      "peanut",
      "peanuts",
      "groundnut",
      "groundnuts",
      "arachis",
      "beer nuts",
      "monkey nuts",
      "nut meat",
      "peanut butter",
      "peanut flour",
      "peanut oil",
    ],
    icon: "🥜",
  },
  "Tree Nuts": {
    keywords: [
      "almond",
      "almonds",
      "cashew",
      "cashews",
      "walnut",
      "walnuts",
      "pecan",
      "pecans",
      "pistachio",
      "pistachios",
      "hazelnut",
      "hazelnuts",
      "filbert",
      "macadamia",
      "brazil nut",
      "brazil nuts",
      "pine nut",
      "pine nuts",
      "chestnut",
      "chestnuts",
      "praline",
      "marzipan",
      "nougat",
      "gianduja",
    ],
    icon: "🌰",
  },
  "Wheat / Gluten": {
    keywords: [
      "wheat",
      "gluten",
      "flour",
      "bread",
      "semolina",
      "bulgur",
      "couscous",
      "durum",
      "einkorn",
      "emmer",
      "farina",
      "kamut",
      "spelt",
      "triticale",
      "malt",
      "malt extract",
      "malt vinegar",
      "barley",
      "rye",
      "seitan",
      "wheat starch",
      "wheat bran",
      "wheat germ",
      "hydrolyzed wheat protein",
      "maltodextrin",
      "atta",
      "maida",
      "suji",
      "rava",
    ],
    icon: "🌾",
  },
  Soy: {
    keywords: [
      "soy",
      "soya",
      "soybean",
      "soybeans",
      "soy lecithin",
      "soy protein",
      "soy sauce",
      "edamame",
      "miso",
      "tempeh",
      "tofu",
      "textured vegetable protein",
      "tvp",
      "soy flour",
      "soy milk",
      "soy oil",
    ],
    icon: "🫘",
  },
  Fish: {
    keywords: [
      "fish",
      "cod",
      "salmon",
      "tuna",
      "anchovy",
      "anchovies",
      "sardine",
      "sardines",
      "bass",
      "catfish",
      "flounder",
      "haddock",
      "halibut",
      "herring",
      "mackerel",
      "perch",
      "pike",
      "pollock",
      "snapper",
      "sole",
      "swordfish",
      "tilapia",
      "trout",
      "fish sauce",
      "fish oil",
      "surimi",
      "worcestershire",
    ],
    icon: "🐟",
  },
  Shellfish: {
    keywords: [
      "shrimp",
      "lobster",
      "crab",
      "crayfish",
      "crawfish",
      "prawn",
      "prawns",
      "clam",
      "clams",
      "mussel",
      "mussels",
      "oyster",
      "oysters",
      "scallop",
      "scallops",
      "squid",
      "calamari",
      "octopus",
      "snail",
      "escargot",
      "abalone",
      "langoustine",
    ],
    icon: "🦐",
  },
  Sesame: {
    keywords: [
      "sesame",
      "sesame seeds",
      "sesame oil",
      "tahini",
      "halvah",
      "hummus",
      "til",
      "gingelly",
    ],
    icon: "⚪",
  },
};

export async function extractWithOCR(imageData, { onProgress } = {}) {
  const result = await Tesseract.recognize(imageData, "eng", {
    logger: (m) => {
      if (m.status === "recognizing text" && onProgress) {
        onProgress(Math.round(m.progress * 100));
      }
    },
  });

  const text = result.data.text.trim();
  if (!text) {
    throw new Error(
      "No text detected in the image. Please try again with a clearer photo of the ingredient label.",
    );
  }
  return text;
}

export function computeRiskScores(analysis) {
  const profile = getProfile();
  const userAllergies = profile.allergies || [];

  const CONFIDENCE_MAP = { definite: 1.0, likely: 0.8, possible: 0.4 };

  if (analysis.allergens && analysis.allergens.length > 0) {
    let maxRisk = 0;
    analysis.allergens.forEach((a) => {
      const confidence = CONFIDENCE_MAP[a.risk] || 0.5;
      const userMatch = userAllergies.find((ua) =>
        a.name
          .toLowerCase()
          .includes(
            ua.allergen
              .toLowerCase()
              .split("/")[0]
              .trim()
              .split(" ")[0]
              .toLowerCase(),
          ),
      );
      const sevWeight = userMatch ? getSeverityWeight(userMatch.severity) : 0.5;
      a.riskScore = +(confidence * sevWeight).toFixed(2);
      if (a.riskScore > maxRisk) maxRisk = a.riskScore;

      if (userMatch && !a.personalNote) {
        a.personalNote = `⚠️ CRITICAL — Matches your ${userMatch.severity} severity ${userMatch.allergen} allergy! Risk: ${(a.riskScore * 100).toFixed(0)}%`;
      }
    });
    analysis.overallRiskScore = maxRisk;
  } else {
    analysis.overallRiskScore = 0;
  }

  if (profile.sensitivityLevel === "mild") {
    analysis.allergens = (analysis.allergens || []).filter(
      (a) => a.risk === "definite" || a.riskScore >= 0.6,
    );
  } else if (profile.sensitivityLevel === "strict") {
    // keep all
  } else {
    analysis.allergens = (analysis.allergens || []).filter(
      (a) => a.risk !== "possible" || a.riskScore >= 0.3,
    );
  }
}

export async function analyzeWithGemini(ingredientText) {
  const profile = getProfile();

  try {
    const response = await fetch("/api/scan/text", {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({
        text: ingredientText,
        userProfile: {
          name: profile.name || "User",
          allergies: profile.allergies || [],
          sensitivityLevel: profile.sensitivityLevel || "moderate",
          dietPreferences: profile.dietPreferences || [],
          medicalConditions: profile.medicalConditions || [],
          customAllergens: profile.customAllergens || [],
        },
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      console.error("Backend scan error:", errData);
      console.warn("Falling back to keyword matching...");
      return analyzeWithKeywords(ingredientText);
    }

    const analysis = await response.json();
    if (!analysis._source) analysis._source = "gemini";
    computeRiskScores(analysis);
    console.log("Backend analysis successful:", analysis);
    return analysis;
  } catch (error) {
    console.error("Backend analysis failed:", error);
    console.warn("Falling back to keyword matching...");
    return analyzeWithKeywords(ingredientText);
  }
}

export function analyzeWithKeywords(ingredientText) {
  const lowerText = ingredientText.toLowerCase();
  const allergens = [];
  const found = new Set();
  const profile = getProfile();

  for (const [allergenName, allergenInfo] of Object.entries(ALLERGEN_DB)) {
    const triggers = [];
    for (const keyword of allergenInfo.keywords) {
      if (lowerText.includes(keyword)) {
        triggers.push(keyword);
      }
    }
    if (triggers.length > 0) {
      found.add(allergenName);
      const userAllergy = (profile.allergies || []).find((a) =>
        allergenName
          .toLowerCase()
          .includes(a.allergen.toLowerCase().split(" ")[0]),
      );
      const confidence =
        triggers.length > 3 ? 1.0 : triggers.length > 1 ? 0.9 : 0.8;
      const sevWeight = userAllergy
        ? getSeverityWeight(userAllergy.severity)
        : 0.5;
      const riskScore = +(confidence * sevWeight).toFixed(2);
      allergens.push({
        name: allergenName,
        risk: "definite",
        triggers: [...new Set(triggers)],
        explanation: `Found keyword(s): ${[...new Set(triggers)].join(", ")}`,
        personalNote: userAllergy
          ? `⚠️ CRITICAL — Matches your ${userAllergy.severity} severity ${userAllergy.allergen} allergy! Risk score: ${(riskScore * 100).toFixed(0)}%`
          : "",
        riskScore,
      });
    }
  }

  if (profile.customAllergens) {
    for (const custom of profile.customAllergens) {
      if (lowerText.includes(custom.toLowerCase())) {
        allergens.push({
          name: custom,
          risk: "definite",
          triggers: [custom],
          explanation: `Custom allergen "${custom}" found in ingredients`,
          personalNote: "⚠️ This is YOUR custom allergen!",
        });
      }
    }
  }

  const ambiguous = [
    "natural flavors",
    "natural flavours",
    "artificial flavors",
    "artificial flavours",
    "spices",
    "seasoning",
    "modified starch",
    "modified food starch",
    "hydrolyzed protein",
    "lecithin",
    "emulsifier",
    "stabilizer",
    "thickener",
  ];
  const ambiguousFound = ambiguous.filter((a) => lowerText.includes(a));
  if (ambiguousFound.length > 0) {
    allergens.push({
      name: "Unknown / Ambiguous",
      risk: "possible",
      triggers: ambiguousFound,
      explanation:
        "These ingredients may contain hidden allergens. Check with the manufacturer.",
      personalNote: "",
    });
  }

  const safeFor = Object.keys(ALLERGEN_DB).filter((a) => !found.has(a));
  const userName = profile.name || "there";

  const result = {
    productSummary:
      "Product analyzed using keyword matching (set up your Gemini API key in My Profile for AI-powered analysis)",
    personalizedSummary:
      allergens.length > 0
        ? `Hey ${userName}, we found ${allergens.filter((a) => a.risk === "definite").length} allergen(s) in this product. ${allergens.some((a) => a.personalNote) ? "Some of these match YOUR known allergies — please be careful!" : "Review the details below to see if any affect you."}`
        : `Hey ${userName}, no common allergens detected! Always double-check with the manufacturer to be safe.`,
    allergens: allergens,
    safeFor: safeFor,
    dietaryFlags: [],
    healthWarnings: [],
    summary:
      allergens.length > 0
        ? `Found ${allergens.filter((a) => a.risk === "definite").length} definite allergen(s) and ${allergens.filter((a) => a.risk !== "definite").length} possible concern(s).`
        : "No common allergens detected in the ingredient list.",
    _source: "fallback",
  };
  computeRiskScores(result);
  return result;
}

export async function runAnalyzeIngredientText(text) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Please enter or paste an ingredient list.");
  return analyzeWithGemini(trimmed);
}

export async function runAnalyzeIngredientImage(
  imageData,
  { onOcrProgress } = {},
) {
  const profile = getProfile();

  try {
    const response = await fetch("/api/scan/image-base64", {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({
        imageData: imageData,
        scanType: "ocr",
        userProfile: {
          name: profile.name || "User",
          allergies: profile.allergies || [],
          sensitivityLevel: profile.sensitivityLevel || "moderate",
          dietPreferences: profile.dietPreferences || [],
          medicalConditions: profile.medicalConditions || [],
          customAllergens: profile.customAllergens || [],
        },
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || "Server analysis failed");
    }

    const analysis = await response.json();
    if (!analysis._source) analysis._source = "gemini";
    computeRiskScores(analysis);
    return { analysis, rawText: analysis._ocrText || null };
  } catch {
    const text = await extractWithOCR(imageData, { onProgress: onOcrProgress });
    const analysis = analyzeWithKeywords(text);
    return { analysis, rawText: text };
  }
}

export async function runAnalyzeProductImage(imageData) {
  const profile = getProfile();

  try {
    const response = await fetch("/api/scan/image-base64", {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({
        imageData: imageData,
        scanType: "product",
        userProfile: {
          name: profile.name || "User",
          allergies: profile.allergies || [],
          sensitivityLevel: profile.sensitivityLevel || "moderate",
          dietPreferences: profile.dietPreferences || [],
          medicalConditions: profile.medicalConditions || [],
          customAllergens: profile.customAllergens || [],
        },
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      console.error("Backend product scan error:", errData);
      return runAnalyzeIngredientImage(imageData);
    }

    const analysis = await response.json();
    console.log("Backend product analysis successful:", analysis);
    if (!analysis._source) analysis._source = "gemini-vision";
    computeRiskScores(analysis);
    return { analysis, rawText: analysis.identifiedIngredients || null };
  } catch (error) {
    console.error("Product analysis failed:", error);
    return runAnalyzeIngredientImage(imageData);
  }
}
