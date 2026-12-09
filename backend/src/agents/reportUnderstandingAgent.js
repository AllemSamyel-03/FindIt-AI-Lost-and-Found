const { analyzeDescriptionWithGemini } = require('../services/geminiService');
const { ITEM_CATEGORIES } = require('../utils/constants');
const { tokenize, normalizeText } = require('../services/similarityService');
const { logAgentExecution } = require('./agentLogger');

const AGENT_NAME = 'Report Understanding Agent';

const KNOWN_BRANDS = [
  'Dell', 'Apple', 'HP', 'Lenovo', 'Asus', 'Acer', 'Samsung', 'Sony', 'Boat', 'JBL',
  'Logitech', 'HydroFlask', 'Milton', 'Cello', 'Casio', 'Fossil', 'Nike', 'Adidas',
  'Puma', 'Wildcraft', 'American Tourister', 'Ray-Ban', 'OnePlus', 'Xiaomi', 'Anker',
];

const KNOWN_COLORS = [
  'Black', 'White', 'Blue', 'Navy', 'Red', 'Green', 'Silver', 'Gray', 'Grey',
  'Brown', 'Tan', 'Pink', 'Purple', 'Yellow', 'Orange', 'Gold', 'Beige',
];

const CATEGORY_HINTS = {
  Electronics: ['laptop', 'phone', 'charger', 'earbuds', 'headphones', 'calculator', 'tablet', 'mouse', 'usb', 'pendrive', 'powerbank', 'watch'],
  'ID Cards': ['id card', 'student id', 'badge', 'license', 'passport', 'library card', 'bus pass', 'lanyard'],
  Wallets: ['wallet', 'purse', 'cardholder', 'money', 'cash'],
  Bags: ['bag', 'backpack', 'satchel', 'pouch', 'tote', 'luggage', 'sleeve'],
  Books: ['book', 'textbook', 'notebook', 'journal', 'binder', 'notes', 'novel'],
  Clothing: ['jacket', 'hoodie', 'sweater', 'coat', 'cap', 'hat', 'scarf', 'shirt'],
  Accessories: ['bottle', 'flask', 'glasses', 'spectacles', 'umbrella', 'watch', 'bracelet', 'ring'],
  Keys: ['key', 'keys', 'keychain', 'fob'],
};

function deterministicUnderstandReport(payload) {
  const combined = `${payload.itemName || ''} ${payload.description || ''} ${payload.extraDetails || ''}`;
  const lower = normalizeText(combined);

  let detectedCategory = payload.category;
  if (!ITEM_CATEGORIES.includes(detectedCategory)) {
    detectedCategory = 'Other';
    for (const [cat, hints] of Object.entries(CATEGORY_HINTS)) {
      if (hints.some((h) => lower.includes(h))) {
        detectedCategory = cat;
        break;
      }
    }
  }

  let detectedBrand = payload.brand || null;
  if (!detectedBrand) {
    detectedBrand = KNOWN_BRANDS.find((b) => lower.includes(b.toLowerCase())) || null;
  }

  let detectedColor = payload.color || null;
  if (!detectedColor) {
    detectedColor = KNOWN_COLORS.find((c) => new RegExp(`\\b${c.toLowerCase()}\\b`).test(lower)) || null;
  }

  const featurePatterns = [
    /(?:with|has|featuring|sticker|scuff|scratch|dent|engraved|initials|case|cover|lanyard|crack)[^.,;]*/gi,
  ];
  const extractedFeatures = new Set();
  if (payload.extraDetails) {
    payload.extraDetails
      .split(/[,;.]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((s) => extractedFeatures.add(s));
  }
  for (const regex of featurePatterns) {
    const matches = combined.match(regex) || [];
    matches.forEach((m) => extractedFeatures.add(m.trim()));
  }

  const keywords = tokenize(combined, false).slice(0, 12);

  return {
    item_name: payload.itemName || 'Unidentified Item',
    category: detectedCategory,
    brand: detectedBrand,
    color: detectedColor,
    identifying_features: Array.from(extractedFeatures).slice(0, 6),
    keywords,
    normalized_summary: `${detectedColor ? `${detectedColor} ` : ''}${detectedBrand ? `${detectedBrand} ` : ''}${payload.itemName || detectedCategory} reported in ${detectedCategory}.`,
    provider: 'deterministic_nlp',
  };
}

async function runReportUnderstandingAgent(payload) {
  const start = Date.now();
  try {
    const aiRes = await analyzeDescriptionWithGemini({
      itemName: payload.itemName,
      category: payload.category,
      description: `${payload.description || ''} ${payload.extraDetails || ''}`.trim(),
      brand: payload.brand,
      color: payload.color,
    });

    if (aiRes.usedGemini) {
      const output = { ...aiRes.data, provider: 'gemini' };
      logAgentExecution({
        agentName: AGENT_NAME,
        task: 'Analyze & structure report text',
        inputSummary: `${payload.itemName} (${payload.category})`,
        outputSummary: `Gemini extracted ${output.keywords?.length || 0} keywords, brand=${output.brand || 'N/A'}`,
        executionStatus: 'success',
        durationMs: Date.now() - start,
      });
      return { structuredAttributes: output, usedGemini: true };
    }

    const fallbackOutput = deterministicUnderstandReport(payload);
    logAgentExecution({
      agentName: AGENT_NAME,
      task: 'Analyze & structure report text (fallback)',
      inputSummary: `${payload.itemName} (${payload.category})`,
      outputSummary: `Deterministic NLP extracted ${fallbackOutput.keywords.length} keywords, brand=${fallbackOutput.brand || 'N/A'}`,
      executionStatus: 'fallback',
      errorMessage: aiRes.reason,
      durationMs: Date.now() - start,
    });
    return { structuredAttributes: fallbackOutput, usedGemini: false, fallbackReason: aiRes.reason };
  } catch (err) {
    const fallbackOutput = deterministicUnderstandReport(payload);
    logAgentExecution({
      agentName: AGENT_NAME,
      task: 'Analyze & structure report text (error recovery)',
      inputSummary: payload.itemName,
      outputSummary: 'Recovered using deterministic NLP',
      executionStatus: 'error',
      errorMessage: err.message,
      durationMs: Date.now() - start,
    });
    return { structuredAttributes: fallbackOutput, usedGemini: false, fallbackReason: err.message };
  }
}

module.exports = { runReportUnderstandingAgent };
