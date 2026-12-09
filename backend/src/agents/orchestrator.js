const { getDb } = require('../config/database');
const { runReportUnderstandingAgent } = require('./reportUnderstandingAgent');
const { runImageIntelligenceAgent } = require('./imageIntelligenceAgent');
const { runIntelligentMatchingAgent } = require('./intelligentMatchingAgent');
const { notifyForNewMatches } = require('./notificationAgent');
const { ensureRecoveryRecordForMatch } = require('./recoveryCoordinationAgent');

async function orchestrateNewReport({ reportType, itemId }) {
  const db = getDb();
  const table = reportType === 'lost' ? 'lost_items' : 'found_items';
  const item = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(itemId);
  if (!item) {
    throw new Error(`${reportType} item #${itemId} not found`);
  }

  // Step 1: Report Understanding Agent
  const understandingRes = await runReportUnderstandingAgent({
    itemName: item.item_name,
    category: item.category,
    description: item.description,
    brand: item.brand,
    color: item.color,
    extraDetails: reportType === 'lost' ? item.identifying_features : item.visible_details,
  });

  db.prepare(`UPDATE ${table} SET structured_attributes = ? WHERE id = ?`).run(
    JSON.stringify(understandingRes.structuredAttributes),
    itemId
  );

  // Step 2: Image Intelligence Agent
  const imageRes = await runImageIntelligenceAgent({
    imagePath: item.image_path,
    reportType,
    itemName: item.item_name,
    category: item.category,
    brand: item.brand || understandingRes.structuredAttributes?.brand,
    color: item.color || understandingRes.structuredAttributes?.color,
    description: item.description,
  });

  if (imageRes.imageAnalysis) {
    db.prepare(`UPDATE ${table} SET image_analysis = ? WHERE id = ?`).run(
      JSON.stringify(imageRes.imageAnalysis),
      itemId
    );
  }

  // Step 3: Intelligent Matching Agent
  const matchRes = await runIntelligentMatchingAgent({
    targetType: reportType,
    itemId,
  });

  // Step 4 & 5: Recovery Coordination & Notification Agents for new qualifying matches
  for (const m of matchRes.matches) {
    if (m.isNew) {
      ensureRecoveryRecordForMatch(m.matchId, item.user_id);
    }
  }
  const notificationsSent = notifyForNewMatches(matchRes.matches);

  return {
    structuredAttributes: understandingRes.structuredAttributes,
    imageAnalysis: imageRes.imageAnalysis,
    matchesFound: matchRes.matches.length,
    matches: matchRes.matches.map((m) => ({
      id: m.matchId,
      overall_score: m.scores.overall_score,
      confidence_tier: m.scores.confidence_tier,
      reasons: m.scores.reasons,
      lost_item_id: m.lostItem.id,
      found_item_id: m.foundItem.id,
    })),
    notificationsSent,
  };
}

module.exports = {
  orchestrateNewReport,
};
