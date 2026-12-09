const { z } = require('zod');
const { getDb } = require('../config/database');
const { AppError, asyncHandler } = require('../utils/errors');
const { computePairScores } = require('../agents/intelligentMatchingAgent');
const { ensureRecoveryRecordForMatch } = require('../agents/recoveryCoordinationAgent');
const { notifyForNewMatches } = require('../agents/notificationAgent');

const roleUpdateSchema = z.object({
  role: z.enum(['user', 'admin']),
});

const flagSchema = z.object({
  is_flagged: z.boolean(),
});

const manualMatchSchema = z.object({
  lost_item_id: z.coerce.number().int().positive(),
  found_item_id: z.coerce.number().int().positive(),
});

const getAdminOverview = asyncHandler(async (_req, res) => {
  const db = getDb();

  const stats = {
    totalUsers: db.prepare('SELECT COUNT(*) as c FROM users').get().c,
    totalLost: db.prepare('SELECT COUNT(*) as c FROM lost_items').get().c,
    totalFound: db.prepare('SELECT COUNT(*) as c FROM found_items').get().c,
    potentialMatches: db.prepare("SELECT COUNT(*) as c FROM matches WHERE status NOT IN ('rejected', 'incorrect')").get().c,
    recoveredItems: db.prepare("SELECT COUNT(*) as c FROM recovery_records WHERE status = 'Successfully Recovered'").get().c,
    pendingVerifications: db.prepare("SELECT COUNT(*) as c FROM verification_sessions WHERE status IN ('Pending', 'Requires Manual Review')").get().c,
  };

  const users = db
    .prepare(
      `SELECT id, full_name, email, institution, student_id, role, created_at,
        (SELECT COUNT(*) FROM lost_items l WHERE l.user_id = users.id) AS lost_count,
        (SELECT COUNT(*) FROM found_items f WHERE f.user_id = users.id) AS found_count
       FROM users ORDER BY created_at DESC`
    )
    .all();

  const manualReviewQueue = db
    .prepare(
      `SELECT vs.id, vs.match_id, vs.status, vs.result, vs.questions, vs.answers, vs.evaluation_details, vs.created_at,
              u.full_name AS claimant_name, u.email AS claimant_email,
              l.item_name AS lost_item_name, f.item_name AS found_item_name, f.private_clues
       FROM verification_sessions vs
       JOIN users u ON u.id = vs.claimant_id
       JOIN matches m ON m.id = vs.match_id
       JOIN lost_items l ON l.id = m.lost_item_id
       JOIN found_items f ON f.id = m.found_item_id
       WHERE vs.status = 'Requires Manual Review'
       ORDER BY vs.updated_at DESC`
    )
    .all();

  const recentReports = db
    .prepare(
      `SELECT * FROM (
         SELECT 'lost' AS type, l.id, l.item_name, l.category, l.lost_location AS location, l.status, l.is_flagged, l.created_at, u.full_name AS user_name
         FROM lost_items l JOIN users u ON u.id = l.user_id
         UNION ALL
         SELECT 'found' AS type, f.id, f.item_name, f.category, f.found_location AS location, f.status, f.is_flagged, f.created_at, u.full_name AS user_name
         FROM found_items f JOIN users u ON u.id = f.user_id
       )
       ORDER BY created_at DESC LIMIT 20`
    )
    .all();

  res.json({
    success: true,
    data: {
      stats,
      users,
      manualReviewQueue,
      recentReports,
    },
  });
});

const updateUserRole = asyncHandler(async (req, res) => {
  const db = getDb();
  const targetUserId = Number(req.params.id);
  const { role } = req.body;

  if (targetUserId === req.user.id && role !== 'admin') {
    throw new AppError('Administrators cannot demote their own active account.', 400);
  }

  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(targetUserId);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, targetUserId);
  res.json({
    success: true,
    message: `User role updated to ${role}.`,
  });
});

const toggleReportFlag = asyncHandler(async (req, res) => {
  const db = getDb();
  const { type, id } = req.params;
  if (!['lost', 'found'].includes(type)) {
    throw new AppError('Invalid report type.', 400);
  }
  const table = type === 'lost' ? 'lost_items' : 'found_items';
  const existing = db.prepare(`SELECT id FROM ${table} WHERE id = ?`).get(Number(id));
  if (!existing) {
    throw new AppError('Report not found.', 404);
  }

  db.prepare(`UPDATE ${table} SET is_flagged = ? WHERE id = ?`).run(req.body.is_flagged ? 1 : 0, Number(id));
  res.json({
    success: true,
    message: req.body.is_flagged ? 'Report flagged for review.' : 'Report flag cleared.',
  });
});

const createManualMatch = asyncHandler(async (req, res) => {
  const db = getDb();
  const { lost_item_id, found_item_id } = req.body;

  const lostItem = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(lost_item_id);
  const foundItem = db.prepare('SELECT * FROM found_items WHERE id = ?').get(found_item_id);

  if (!lostItem || !foundItem) {
    throw new AppError('Lost item or found item not found.', 404);
  }

  const existing = db
    .prepare('SELECT id FROM matches WHERE lost_item_id = ? AND found_item_id = ?')
    .get(lost_item_id, found_item_id);

  if (existing) {
    throw new AppError('A match already exists for these two items.', 409);
  }

  const scores = computePairScores(lostItem, foundItem);
  const reasons = [...scores.reasons, 'Manually linked by Campus Administrator'];

  const resInsert = db
    .prepare(
      `INSERT INTO matches (
        lost_item_id, found_item_id, image_score, description_score, attribute_score,
        location_score, time_score, overall_score, confidence_tier, match_reasons, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(
      lost_item_id,
      found_item_id,
      scores.image_score,
      scores.description_score,
      scores.attribute_score,
      scores.location_score,
      scores.time_score,
      scores.overall_score,
      scores.confidence_tier,
      JSON.stringify(reasons)
    );

  const matchId = Number(resInsert.lastInsertRowid);
  ensureRecoveryRecordForMatch(matchId, req.user.id);
  notifyForNewMatches([{ matchId, isNew: true, lostItem, foundItem, scores: { ...scores, reasons } }]);

  res.status(201).json({
    success: true,
    message: 'Manual match created successfully.',
    data: { matchId },
  });
});

module.exports = {
  roleUpdateSchema,
  flagSchema,
  manualMatchSchema,
  getAdminOverview,
  updateUserRole,
  toggleReportFlag,
  createManualMatch,
};
