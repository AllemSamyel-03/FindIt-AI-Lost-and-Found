const { z } = require('zod');
const { getDb } = require('../config/database');
const { AppError, asyncHandler } = require('../utils/errors');
const { safeJsonParse } = require('../services/similarityService');
const { runIntelligentMatchingAgent } = require('../agents/intelligentMatchingAgent');
const { notifyForNewMatches } = require('../agents/notificationAgent');
const { ensureRecoveryRecordForMatch } = require('../agents/recoveryCoordinationAgent');

const rejectSchema = z.object({
  reason: z.enum(['rejected', 'incorrect']).optional().default('rejected'),
});

function formatMatchRow(row) {
  return {
    id: row.id,
    lost_item_id: row.lost_item_id,
    found_item_id: row.found_item_id,
    image_score: row.image_score,
    description_score: row.description_score,
    attribute_score: row.attribute_score,
    location_score: row.location_score,
    time_score: row.time_score,
    overall_score: row.overall_score,
    confidence_tier: row.confidence_tier,
    match_reasons: safeJsonParse(row.match_reasons, []),
    status: row.status,
    created_at: row.created_at,
    verification_session_id: row.verification_session_id || null,
    verification_status: row.verification_status || null,
    recovery_id: row.recovery_id || null,
    recovery_status: row.recovery_status || null,
    lost_item: {
      id: row.lost_item_id,
      user_id: row.lost_user_id,
      reporter_name: row.lost_user_name,
      item_name: row.lost_item_name,
      category: row.lost_category,
      description: row.lost_description,
      brand: row.lost_brand,
      color: row.lost_color,
      image_path: row.lost_image_path,
      image_analysis: safeJsonParse(row.lost_image_analysis),
      lost_location: row.lost_location,
      lost_date: row.lost_date,
      lost_time: row.lost_time,
      status: row.lost_status,
    },
    found_item: {
      id: row.found_item_id,
      user_id: row.found_user_id,
      finder_name: row.found_user_name,
      item_name: row.found_item_name,
      category: row.found_category,
      description: row.found_description,
      brand: row.found_brand,
      color: row.found_color,
      image_path: row.found_image_path,
      image_analysis: safeJsonParse(row.found_image_analysis),
      found_location: row.found_location,
      found_date: row.found_date,
      found_time: row.found_time,
      status: row.found_status,
      // Private clues NEVER included in match responses!
    },
  };
}

const MATCH_SELECT_SQL = `
  SELECT m.*,
    l.user_id AS lost_user_id, lu.full_name AS lost_user_name,
    l.item_name AS lost_item_name, l.category AS lost_category, l.description AS lost_description,
    l.brand AS lost_brand, l.color AS lost_color, l.image_path AS lost_image_path,
    l.image_analysis AS lost_image_analysis, l.lost_location, l.lost_date, l.lost_time, l.status AS lost_status,
    f.user_id AS found_user_id, fu.full_name AS found_user_name,
    f.item_name AS found_item_name, f.category AS found_category, f.description AS found_description,
    f.brand AS found_brand, f.color AS found_color, f.image_path AS found_image_path,
    f.image_analysis AS found_image_analysis, f.found_location, f.found_date, f.found_time, f.status AS found_status,
    (SELECT vs.id FROM verification_sessions vs WHERE vs.match_id = m.id ORDER BY vs.id DESC LIMIT 1) AS verification_session_id,
    (SELECT vs.status FROM verification_sessions vs WHERE vs.match_id = m.id ORDER BY vs.id DESC LIMIT 1) AS verification_status,
    (SELECT rr.id FROM recovery_records rr WHERE rr.match_id = m.id LIMIT 1) AS recovery_id,
    (SELECT rr.status FROM recovery_records rr WHERE rr.match_id = m.id LIMIT 1) AS recovery_status
  FROM matches m
  JOIN lost_items l ON l.id = m.lost_item_id
  JOIN users lu ON lu.id = l.user_id
  JOIN found_items f ON f.id = m.found_item_id
  JOIN users fu ON fu.id = f.user_id
`;

const runMatching = asyncHandler(async (req, res) => {
  const result = await runIntelligentMatchingAgent({ targetType: 'all' });

  for (const m of result.matches) {
    if (m.isNew) {
      ensureRecoveryRecordForMatch(m.matchId, req.user.id);
    }
  }
  const notificationsSent = notifyForNewMatches(result.matches);

  res.json({
    success: true,
    message: `AI Matching Engine evaluated ${result.pairsEvaluated} candidate pairs and found ${result.matches.length} qualifying match(es).`,
    data: {
      pairsEvaluated: result.pairsEvaluated,
      matchesCount: result.matches.length,
      newMatches: result.matches.filter((m) => m.isNew).length,
      notificationsSent,
    },
  });
});

const listMatches = asyncHandler(async (req, res) => {
  const db = getDb();
  const { scope = 'all', tier = '', status = '', minScore = '0' } = req.query;

  const where = ['m.overall_score >= ?'];
  const params = [Number(minScore) || 0];

  if (scope === 'mine' && req.user.role !== 'admin') {
    where.push('(l.user_id = ? OR f.user_id = ?)');
    params.push(req.user.id, req.user.id);
  }

  if (tier && tier !== 'All') {
    where.push('m.confidence_tier = ?');
    params.push(tier.toLowerCase());
  }

  if (status && status !== 'All') {
    where.push('m.status = ?');
    params.push(status);
  } else {
    where.push("m.status NOT IN ('rejected', 'incorrect')");
  }

  const rows = db
    .prepare(`${MATCH_SELECT_SQL} WHERE ${where.join(' AND ')} ORDER BY m.overall_score DESC, m.created_at DESC`)
    .all(...params);

  res.json({
    success: true,
    data: {
      matches: rows.map(formatMatchRow),
    },
  });
});

const getMatch = asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const row = db.prepare(`${MATCH_SELECT_SQL} WHERE m.id = ?`).get(id);

  if (!row) {
    throw new AppError('Match not found.', 404);
  }

  res.json({
    success: true,
    data: { match: formatMatchRow(row) },
  });
});

const rejectMatch = asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { reason } = req.body;

  const row = db
    .prepare(
      `SELECT m.*, l.user_id AS lost_user_id, f.user_id AS found_user_id
       FROM matches m
       JOIN lost_items l ON l.id = m.lost_item_id
       JOIN found_items f ON f.id = m.found_item_id
       WHERE m.id = ?`
    )
    .get(id);

  if (!row) {
    throw new AppError('Match not found.', 404);
  }

  if (
    req.user.role !== 'admin' &&
    req.user.id !== row.lost_user_id &&
    req.user.id !== row.found_user_id
  ) {
    throw new AppError('Only involved reporters or an administrator can reject this match.', 403);
  }

  const nextStatus = reason === 'incorrect' ? 'incorrect' : 'rejected';
  db.prepare('UPDATE matches SET status = ? WHERE id = ?').run(nextStatus, id);

  // Close linked recovery record if still open
  db.prepare(
    `UPDATE recovery_records SET status = 'Closed', handover_notes = ?, updated_at = datetime('now')
     WHERE match_id = ? AND status != 'Successfully Recovered'`
  ).run(`Match marked as ${nextStatus}.`, id);

  res.json({
    success: true,
    message: `Match marked as ${nextStatus}.`,
    data: { id, status: nextStatus },
  });
});

module.exports = {
  rejectSchema,
  runMatching,
  listMatches,
  getMatch,
  rejectMatch,
};
