const { getDb } = require('../config/database');
const config = require('../config/env');
const {
  calculateImageSimilarity,
  calculateDescriptionSimilarity,
  calculateAttributeSimilarity,
  calculateLocationSimilarity,
  calculateTimeSimilarity,
  normalizeText,
} = require('../services/similarityService');
const { generateMatchExplanationWithGemini } = require('../services/geminiService');
const { logAgentExecution } = require('./agentLogger');

const AGENT_NAME = 'Intelligent Matching Agent';

const COMPATIBLE_CATEGORY_GROUPS = [
  new Set(['Accessories', 'Bags', 'Wallets']),
  new Set(['Electronics', 'Accessories']),
  new Set(['ID Cards', 'Wallets']),
];

function areCategoriesCompatible(catA, catB) {
  const a = normalizeText(catA);
  const b = normalizeText(catB);
  if (a === b) return true;
  if (a === 'other' || b === 'other') return true;
  return COMPATIBLE_CATEGORY_GROUPS.some((group) => {
    const normGroup = new Set(Array.from(group).map(normalizeText));
    return normGroup.has(a) && normGroup.has(b);
  });
}

function computePairScores(lostItem, foundItem) {
  const weights = config.matching.weights;

  const imgRes = calculateImageSimilarity(lostItem, foundItem);
  const descScore = calculateDescriptionSimilarity(lostItem, foundItem);
  const attrRes = calculateAttributeSimilarity(lostItem, foundItem);
  const locRes = calculateLocationSimilarity(lostItem, foundItem);
  const timeRes = calculateTimeSimilarity(lostItem, foundItem);

  // Build weighted sum only over available signals so missing attributes are never treated as matches
  const components = [
    { key: 'description', score: descScore, weight: weights.description, available: true },
    { key: 'attributes', score: attrRes.score, weight: weights.attributes, available: true },
    { key: 'location', score: locRes.score, weight: weights.location, available: locRes.available },
    { key: 'time', score: timeRes.score, weight: weights.time, available: timeRes.available },
    {
      key: 'image',
      score: imgRes.score,
      weight: imgRes.mode === 'cross_modal' ? weights.image * 0.65 : weights.image,
      available: imgRes.available,
    },
  ];

  let activeWeightSum = 0;
  let weightedScoreSum = 0;
  for (const c of components) {
    if (c.available) {
      activeWeightSum += c.weight;
      weightedScoreSum += c.score * c.weight;
    }
  }

  let overallScore = activeWeightSum > 0 ? weightedScoreSum / activeWeightSum : 0;

  // Apply modest confidence factor when no images are available on either side
  if (!imgRes.available) {
    overallScore = Math.min(92, overallScore * 0.94);
  }
  overallScore = Math.max(0, Math.min(100, Math.round(overallScore)));

  const reasons = [];
  if (imgRes.reason) reasons.push(imgRes.reason);
  reasons.push(...attrRes.reasons);
  if (descScore >= 55) reasons.push(`Strong description similarity (${descScore}%)`);
  if (locRes.reason) reasons.push(locRes.reason);
  if (timeRes.reason) reasons.push(timeRes.reason);
  if (!imgRes.available) {
    reasons.push('Scored without image comparison (no photos attached)');
  }

  const thresholds = config.matching.thresholds;
  let confidenceTier = 'low';
  if (overallScore >= thresholds.high) confidenceTier = 'high';
  else if (overallScore >= thresholds.medium) confidenceTier = 'medium';

  return {
    image_score: imgRes.score,
    description_score: descScore,
    attribute_score: attrRes.score,
    location_score: locRes.score,
    time_score: timeRes.score,
    overall_score: overallScore,
    confidence_tier: confidenceTier,
    reasons: Array.from(new Set(reasons)).slice(0, 6),
  };
}

async function runIntelligentMatchingAgent({ targetType = 'all', itemId = null } = {}) {
  const start = Date.now();
  const db = getDb();

  try {
    let lostItems = [];
    let foundItems = [];

    if (targetType === 'lost' && itemId) {
      const target = db.prepare("SELECT * FROM lost_items WHERE id = ? AND status NOT IN ('recovered', 'closed')").get(itemId);
      if (target) lostItems = [target];
      foundItems = db.prepare("SELECT * FROM found_items WHERE status NOT IN ('recovered', 'closed')").all();
    } else if (targetType === 'found' && itemId) {
      const target = db.prepare("SELECT * FROM found_items WHERE id = ? AND status NOT IN ('recovered', 'closed')").get(itemId);
      if (target) foundItems = [target];
      lostItems = db.prepare("SELECT * FROM lost_items WHERE status NOT IN ('recovered', 'closed')").all();
    } else {
      lostItems = db.prepare("SELECT * FROM lost_items WHERE status NOT IN ('recovered', 'closed')").all();
      foundItems = db.prepare("SELECT * FROM found_items WHERE status NOT IN ('recovered', 'closed')").all();
    }

    const mediumThreshold = config.matching.thresholds.medium;
    const createdOrUpdated = [];
    let pairsEvaluated = 0;

    const findExistingStmt = db.prepare(
      'SELECT id, status FROM matches WHERE lost_item_id = ? AND found_item_id = ?'
    );
    const insertMatchStmt = db.prepare(`
      INSERT INTO matches (
        lost_item_id, found_item_id, image_score, description_score, attribute_score,
        location_score, time_score, overall_score, confidence_tier, match_reasons, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `);
    const updateMatchStmt = db.prepare(`
      UPDATE matches SET
        image_score = ?, description_score = ?, attribute_score = ?,
        location_score = ?, time_score = ?, overall_score = ?,
        confidence_tier = ?, match_reasons = ?
      WHERE id = ?
    `);

    for (const lost of lostItems) {
      for (const found of foundItems) {
        // Avoid matching a user's own lost item against their own found item unless different reports?
        // Actually prompt says: "Avoid comparing a report against itself." (Lost vs Found are separate tables,
        // and we also avoid same-user accidental self-matching unless admin/demo? Wait: in seed data Aarav lost laptop & found bottle - different items.
        // We check IDs & categories, and only flag if exact identical text + user? No, different tables can't be the same report!)
        if (!areCategoriesCompatible(lost.category, found.category)) {
          continue;
        }

        pairsEvaluated += 1;
        const scores = computePairScores(lost, found);

        // Only present medium (>=60) and high (>=80) matches
        if (scores.overall_score < mediumThreshold) {
          continue;
        }

        const existing = findExistingStmt.get(lost.id, found.id);
        if (existing && (existing.status === 'rejected' || existing.status === 'incorrect' || existing.status === 'recovered')) {
          continue;
        }

        // Enrich explanation with Gemini if configured (without blocking or faking on failure)
        let finalReasons = scores.reasons;
        if (!existing) {
          const aiExplain = await generateMatchExplanationWithGemini(lost, found, scores);
          if (aiExplain.usedGemini && aiExplain.reasons?.length) {
            finalReasons = aiExplain.reasons;
          }
        }

        if (!existing) {
          const res = insertMatchStmt.run(
            lost.id,
            found.id,
            scores.image_score,
            scores.description_score,
            scores.attribute_score,
            scores.location_score,
            scores.time_score,
            scores.overall_score,
            scores.confidence_tier,
            JSON.stringify(finalReasons)
          );

          // Update item status to matched if currently open/available
          db.prepare("UPDATE lost_items SET status = 'matched' WHERE id = ? AND status = 'open'").run(lost.id);
          db.prepare("UPDATE found_items SET status = 'matched' WHERE id = ? AND status = 'available'").run(found.id);

          createdOrUpdated.push({
            matchId: Number(res.lastInsertRowid),
            isNew: true,
            lostItem: lost,
            foundItem: found,
            scores: { ...scores, reasons: finalReasons },
          });
        } else {
          updateMatchStmt.run(
            scores.image_score,
            scores.description_score,
            scores.attribute_score,
            scores.location_score,
            scores.time_score,
            scores.overall_score,
            scores.confidence_tier,
            JSON.stringify(finalReasons),
            existing.id
          );
          createdOrUpdated.push({
            matchId: existing.id,
            isNew: false,
            lostItem: lost,
            foundItem: found,
            scores: { ...scores, reasons: finalReasons },
          });
        }
      }
    }

    logAgentExecution({
      agentName: AGENT_NAME,
      task: `Evaluate candidate matches (${targetType})`,
      inputSummary: `Evaluated ${pairsEvaluated} compatible pairs`,
      outputSummary: `Found ${createdOrUpdated.length} qualifying matches (>=${mediumThreshold}%)`,
      executionStatus: 'success',
      durationMs: Date.now() - start,
    });

    return { matches: createdOrUpdated, pairsEvaluated };
  } catch (err) {
    logAgentExecution({
      agentName: AGENT_NAME,
      task: 'Evaluate candidate matches',
      inputSummary: `${targetType} #${itemId || 'all'}`,
      outputSummary: 'Matching failed',
      executionStatus: 'error',
      errorMessage: err.message,
      durationMs: Date.now() - start,
    });
    throw err;
  }
}

module.exports = {
  runIntelligentMatchingAgent,
  computePairScores,
};
