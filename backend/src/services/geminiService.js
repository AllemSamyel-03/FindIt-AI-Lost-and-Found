const fs = require('fs');
const path = require('path');
const { z } = require('zod');
const config = require('../config/env');

function isGeminiConfigured() {
  return Boolean(config.geminiApiKey && config.geminiApiKey.trim().length > 10);
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

function extractJsonText(rawText) {
  if (!rawText || typeof rawText !== 'string') return null;
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const firstBracket = cleaned.indexOf('[');
  let start = -1;
  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
    start = firstBrace;
  } else if (firstBracket !== -1) {
    start = firstBracket;
  }
  if (start === -1) return null;
  const candidate = cleaned.slice(start);
  try {
    return JSON.parse(candidate);
  } catch {
    return null;
  }
}

async function callGeminiApi(parts, timeoutMs = 12000) {
  if (!isGeminiConfigured()) {
    return { ok: false, reason: 'GEMINI_API_KEY not configured' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      config.geminiModel
    )}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      return {
        ok: false,
        reason: `Gemini API HTTP ${response.status}: ${errBody.slice(0, 180)}`,
      };
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = extractJsonText(text);
    if (!parsed) {
      return { ok: false, reason: 'Invalid JSON returned by Gemini' };
    }
    return { ok: true, data: parsed };
  } catch (err) {
    return {
      ok: false,
      reason: err.name === 'AbortError' ? 'Gemini API request timed out' : err.message,
    };
  } finally {
    clearTimeout(timer);
  }
}

const DescriptionSchema = z.object({
  item_name: z.string().min(1).optional(),
  category: z.string().optional(),
  brand: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  identifying_features: z.array(z.string()).default([]),
  keywords: z.array(z.string()).default([]),
  normalized_summary: z.string().default(''),
});

const ImageSchema = z.object({
  detected_objects: z.array(z.string()).default([]),
  category_guess: z.string().optional(),
  dominant_colors: z.array(z.string()).default([]),
  recognizable_brand: z.string().nullable().optional(),
  visual_tags: z.array(z.string()).default([]),
  concise_description: z.string().default(''),
  text_alignment_notes: z.string().optional(),
});

const QuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        id: z.string(),
        prompt: z.string(),
        expected_keywords: z.array(z.string()).default([]),
      })
    )
    .min(1),
});

const AnswerEvalSchema = z.object({
  semantic_similarity: z.number().min(0).max(1),
  assessment: z.enum(['match', 'partial', 'mismatch', 'uncertain']),
  rationale: z.string(),
});

async function analyzeDescriptionWithGemini({ itemName, category, description, brand, color }) {
  const prompt = `You are the Report Understanding Agent for a Lost & Found system.
Extract structured JSON from this item report.
Input:
- Item Name: ${itemName || 'Unknown'}
- Category: ${category || 'Unknown'}
- Brand: ${brand || 'Unknown'}
- Color: ${color || 'Unknown'}
- Description: ${description || ''}

Return ONLY JSON matching:
{
  "item_name": "concise normalized item name",
  "category": "one of Electronics, ID Cards, Wallets, Bags, Books, Clothing, Accessories, Keys, Other",
  "brand": "brand or null",
  "color": "primary color or null",
  "identifying_features": ["list of distinguishing marks, stickers, cases, model details"],
  "keywords": ["8-12 concise lowercase search keywords"],
  "normalized_summary": "1 sentence factual summary"
}`;

  const result = await callGeminiApi([{ text: prompt }]);
  if (!result.ok) {
    return { usedGemini: false, reason: result.reason };
  }
  const validated = DescriptionSchema.safeParse(result.data);
  if (!validated.success) {
    return { usedGemini: false, reason: 'Gemini description output failed schema validation' };
  }
  return { usedGemini: true, data: validated.data };
}

async function analyzeImageWithGemini(imageFilePath, context = {}) {
  if (!imageFilePath || !fs.existsSync(imageFilePath)) {
    return { usedGemini: false, reason: 'Image file missing on disk' };
  }
  if (!isGeminiConfigured()) {
    return { usedGemini: false, reason: 'GEMINI_API_KEY not configured' };
  }

  const base64Data = fs.readFileSync(imageFilePath).toString('base64');
  const mimeType = getMimeType(imageFilePath);

  const prompt = `You are the Image Intelligence Agent for FindIt AI.
Inspect this uploaded image of a ${context.reportType || 'lost/found'} item.
Submitted metadata (for cross-checking only; never invent unseen details):
- Item Name: ${context.itemName || 'Unknown'}
- Description: ${context.description || 'None'}

Return ONLY JSON matching:
{
  "detected_objects": ["main visible objects"],
  "category_guess": "one of Electronics, ID Cards, Wallets, Bags, Books, Clothing, Accessories, Keys, Other",
  "dominant_colors": ["visible colors"],
  "recognizable_brand": "brand visible in image or null",
  "visual_tags": ["surface texture, stickers, scratches, case, material, shape"],
  "concise_description": "objective 1-2 sentence visual description",
  "text_alignment_notes": "brief note on whether the image matches the submitted text"
}`;

  const result = await callGeminiApi([
    { text: prompt },
    { inlineData: { mimeType, data: base64Data } },
  ]);

  if (!result.ok) {
    return { usedGemini: false, reason: result.reason };
  }
  const validated = ImageSchema.safeParse(result.data);
  if (!validated.success) {
    return { usedGemini: false, reason: 'Gemini vision output failed schema validation' };
  }
  return { usedGemini: true, data: validated.data };
}

async function generateMatchExplanationWithGemini(lostItem, foundItem, scores) {
  const prompt = `You are the Intelligent Matching Agent.
Explain concisely why this lost item and found item are a ${scores.overall_score}% match.
Lost item: ${lostItem.item_name} (${lostItem.category}), Brand: ${lostItem.brand || 'N/A'}, Color: ${lostItem.color || 'N/A'}, Location: ${lostItem.lost_location}, Date: ${lostItem.lost_date}, Desc: ${lostItem.description}
Found item: ${foundItem.item_name} (${foundItem.category}), Brand: ${foundItem.brand || 'N/A'}, Color: ${foundItem.color || 'N/A'}, Location: ${foundItem.found_location}, Date: ${foundItem.found_date}, Desc: ${foundItem.description}
Scores: image=${scores.image_score}, description=${scores.description_score}, attributes=${scores.attribute_score}, location=${scores.location_score}, time=${scores.time_score}.

Do NOT claim two items are identical just because they share a category. Never mention private clues.
Return ONLY JSON: { "reasons": ["3 to 5 concise bullet reasons"] }`;

  const result = await callGeminiApi([{ text: prompt }], 8000);
  if (!result.ok) {
    return { usedGemini: false, reason: result.reason };
  }
  const schema = z.object({ reasons: z.array(z.string()).min(1).max(6) });
  const validated = schema.safeParse(result.data);
  if (!validated.success) {
    return { usedGemini: false, reason: 'Gemini match explanation failed schema validation' };
  }
  return { usedGemini: true, reasons: validated.data.reasons };
}

async function generateVerificationQuestionsWithGemini(privateClues, itemContext) {
  const prompt = `You are the Ownership Verification Agent.
Generate 2 to 3 clear verification questions for a claimant trying to prove ownership of a found item.
CRITICAL SECURITY RULE: NEVER reveal or hint at the exact private clue in the question text! Ask open-ended specific questions so the true owner can describe the hidden detail from memory.

Item: ${itemContext.itemName} (${itemContext.category})
Public description: ${itemContext.description}
Private finder clues (CONFIDENTIAL - DO NOT EXPOSE IN PROMPT): ${privateClues}

Return ONLY JSON:
{
  "questions": [
    {
      "id": "q1",
      "prompt": "non-leading question asking about a distinguishing mark/content/sticker",
      "expected_keywords": ["lowercase", "keywords", "from", "clue"]
    }
  ]
}`;

  const result = await callGeminiApi([{ text: prompt }], 10000);
  if (!result.ok) {
    return { usedGemini: false, reason: result.reason };
  }
  const validated = QuestionsSchema.safeParse(result.data);
  if (!validated.success) {
    return { usedGemini: false, reason: 'Gemini verification questions failed schema validation' };
  }
  return { usedGemini: true, questions: validated.data.questions };
}

async function evaluateVerificationAnswerWithGemini(questionPrompt, expectedClue, claimantAnswer) {
  const prompt = `You are the Ownership Verification Agent evaluating a claimant's answer.
Question asked: ${questionPrompt}
Expected private clue: ${expectedClue}
Claimant answer: ${claimantAnswer}

Evaluate semantic closeness conservatively. Return ONLY JSON:
{
  "semantic_similarity": 0.0 to 1.0,
  "assessment": "match" | "partial" | "mismatch" | "uncertain",
  "rationale": "brief 1-sentence reason without exposing exact clue"
}`;

  const result = await callGeminiApi([{ text: prompt }], 8000);
  if (!result.ok) {
    return { usedGemini: false, reason: result.reason };
  }
  const validated = AnswerEvalSchema.safeParse(result.data);
  if (!validated.success) {
    return { usedGemini: false, reason: 'Gemini verification evaluation failed schema validation' };
  }
  return { usedGemini: true, data: validated.data };
}

module.exports = {
  isGeminiConfigured,
  analyzeDescriptionWithGemini,
  analyzeImageWithGemini,
  generateMatchExplanationWithGemini,
  generateVerificationQuestionsWithGemini,
  evaluateVerificationAnswerWithGemini,
};
