const { z } = require('zod');
const { getDb } = require('../config/database');
const { AppError, asyncHandler } = require('../utils/errors');
const {
  createVerificationSession,
  evaluateVerificationAnswers,
  sanitizeSessionForClient,
} = require('../agents/ownershipVerificationAgent');
const {
  ensureRecoveryRecordForMatch,
  transitionRecoveryStatus,
} = require('../agents/recoveryCoordinationAgent');
const { sendNotification } = require('../agents/notificationAgent');

const submitAnswersSchema = z.object({
  answers: z
    .array(
      z.object({
        id: z.string().min(1),
        answer: z.string().trim().min(1, 'Please answer all verification questions').max(1000),
      })
    )
    .min(1),
});

const adminReviewSchema = z.object({
  decision: z.enum(['Passed', 'Failed']),
  notes: z.string().trim().max(500).optional(),
});

const startVerification = asyncHandler(async (req, res) => {
  const matchId = Number(req.params.matchId);
  const db = getDb();

  const match = db
    .prepare(
      `SELECT m.*, l.user_id AS lost_user_id, l.item_name AS lost_item_name,
              f.user_id AS found_user_id, f.item_name AS found_item_name
       FROM matches m
       JOIN lost_items l ON l.id = m.lost_item_id
       JOIN found_items f ON f.id = m.found_item_id
       WHERE m.id = ?`
    )
    .get(matchId);

  if (!match) {
    throw new AppError('Match not found.', 404);
  }

  // Only the lost-item owner (or an admin) can start ownership verification for a match
  if (match.lost_user_id !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('Only the owner of the lost item report can initiate verification for this match.', 403);
  }

  const result = await createVerificationSession({
    matchId,
    claimantId: req.user.id,
  });

  if (result.error) {
    throw new AppError(result.error, result.statusCode || 400);
  }

  // Ensure recovery record exists and move to Verification Pending
  const rec = ensureRecoveryRecordForMatch(matchId, req.user.id);
  if (rec && rec.status === 'Potential Match Found') {
    transitionRecoveryStatus({
      recoveryId: rec.id,
      newStatus: 'Verification Pending',
      actorUserId: req.user.id,
      actorRole: req.user.role,
      notes: 'Ownership verification session initiated.',
    });
  }

  res.status(result.reused ? 200 : 201).json({
    success: true,
    message: result.reused
      ? 'Resumed existing ownership verification session.'
      : 'Ownership verification session created.',
    data: { session: result.session },
  });
});

const submitAnswers = asyncHandler(async (req, res) => {
  const sessionId = Number(req.params.sessionId);
  const db = getDb();

  const existing = db.prepare('SELECT * FROM verification_sessions WHERE id = ?').get(sessionId);
  if (!existing) {
    throw new AppError('Verification session not found.', 404);
  }
  if (existing.claimant_id !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('You are not authorized to submit answers for this session.', 403);
  }

  const evalRes = await evaluateVerificationAnswers({
    sessionId,
    answersPayload: req.body.answers,
  });

  if (evalRes.error) {
    throw new AppError(evalRes.error, evalRes.statusCode || 400);
  }

  const rec = ensureRecoveryRecordForMatch(existing.match_id, req.user.id);
  const match = db
    .prepare(
      `SELECT m.*, l.user_id AS lost_user_id, l.item_name AS lost_item_name, f.user_id AS found_user_id
       FROM matches m
       JOIN lost_items l ON l.id = m.lost_item_id
       JOIN found_items f ON f.id = m.found_item_id
       WHERE m.id = ?`
    )
    .get(existing.match_id);

  if (evalRes.status === 'Passed' && rec) {
    transitionRecoveryStatus({
      recoveryId: rec.id,
      newStatus: 'Verification Passed',
      actorUserId: req.user.id,
      actorRole: req.user.role,
      notes: `Verification passed (${evalRes.scorePct}% confidence). Ready to schedule safe campus handover.`,
    });
  } else if (evalRes.status === 'Requires Manual Review' && match) {
    sendNotification({
      userId: match.lost_user_id,
      title: 'Verification Under Manual Review',
      message: `Your verification responses for "${match.lost_item_name}" require administrator review before authorizing handover.`,
      type: 'verification',
      relatedMatchId: match.id,
      deduplicate: false,
    });
  }

  res.json({
    success: true,
    message: `Verification evaluation complete: ${evalRes.status}`,
    data: evalRes,
  });
});

const getVerificationSession = asyncHandler(async (req, res) => {
  const sessionId = Number(req.params.sessionId);
  const db = getDb();

  const session = db
    .prepare(
      `SELECT vs.*, l.user_id AS lost_user_id, f.user_id AS found_user_id,
              l.item_name AS lost_item_name, f.item_name AS found_item_name
       FROM verification_sessions vs
       JOIN matches m ON m.id = vs.match_id
       JOIN lost_items l ON l.id = m.lost_item_id
       JOIN found_items f ON f.id = m.found_item_id
       WHERE vs.id = ?`
    )
    .get(sessionId);

  if (!session) {
    throw new AppError('Verification session not found.', 404);
  }

  if (
    req.user.role !== 'admin' &&
    req.user.id !== session.claimant_id &&
    req.user.id !== session.lost_user_id &&
    req.user.id !== session.found_user_id
  ) {
    throw new AppError('Access denied to this verification session.', 403);
  }

  res.json({
    success: true,
    data: {
      session: sanitizeSessionForClient(session),
      lost_item_name: session.lost_item_name,
      found_item_name: session.found_item_name,
    },
  });
});

const adminReviewSession = asyncHandler(async (req, res) => {
  const sessionId = Number(req.params.sessionId);
  const { decision, notes } = req.body;
  const db = getDb();

  const session = db.prepare('SELECT * FROM verification_sessions WHERE id = ?').get(sessionId);
  if (!session) {
    throw new AppError('Verification session not found.', 404);
  }

  db.prepare(
    `UPDATE verification_sessions
     SET status = ?, result = ?, reviewed_by = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(decision, `${decision} by Admin Review${notes ? `: ${notes}` : ''}`, req.user.id, sessionId);

  db.prepare('UPDATE matches SET status = ? WHERE id = ?').run(
    decision === 'Passed' ? 'verified' : 'rejected',
    session.match_id
  );

  const rec = ensureRecoveryRecordForMatch(session.match_id, req.user.id);
  if (rec) {
    transitionRecoveryStatus({
      recoveryId: rec.id,
      newStatus: decision === 'Passed' ? 'Verification Passed' : 'Closed',
      actorUserId: req.user.id,
      actorRole: 'admin',
      notes: notes || `Admin manual review decision: ${decision}`,
    });
  }

  const updated = db.prepare('SELECT * FROM verification_sessions WHERE id = ?').get(sessionId);
  res.json({
    success: true,
    message: `Verification session marked as ${decision}.`,
    data: { session: sanitizeSessionForClient(updated) },
  });
});

module.exports = {
  submitAnswersSchema,
  adminReviewSchema,
  startVerification,
  submitAnswers,
  getVerificationSession,
  adminReviewSession,
};
