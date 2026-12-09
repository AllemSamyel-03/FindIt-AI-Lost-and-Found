const { z } = require('zod');
const { getDb } = require('../config/database');
const { RECOVERY_STATUSES } = require('../utils/constants');
const { AppError, asyncHandler } = require('../utils/errors');
const { transitionRecoveryStatus } = require('../agents/recoveryCoordinationAgent');

const updateStatusSchema = z.object({
  status: z.enum(RECOVERY_STATUSES),
  notes: z.string().trim().max(500).optional(),
  handover_location: z.string().trim().max(150).optional(),
  handover_time: z.string().trim().max(80).optional(),
  confirm_party: z.enum(['owner', 'finder']).optional(),
});

const RECOVERY_SELECT = `
  SELECT r.*,
    m.overall_score, m.confidence_tier,
    l.user_id AS owner_id, lu.full_name AS owner_name, lu.institution AS owner_institution,
    l.item_name AS lost_item_name, l.category AS lost_category, l.image_path AS lost_image_path, l.lost_location,
    f.user_id AS finder_id, fu.full_name AS finder_name, fu.institution AS finder_institution,
    f.item_name AS found_item_name, f.image_path AS found_image_path, f.found_location
  FROM recovery_records r
  JOIN matches m ON m.id = r.match_id
  JOIN lost_items l ON l.id = r.lost_item_id
  JOIN users lu ON lu.id = l.user_id
  JOIN found_items f ON f.id = r.found_item_id
  JOIN users fu ON fu.id = f.user_id
`;

function attachHistory(db, record) {
  const history = db
    .prepare(
      `SELECT h.*, u.full_name AS changed_by_name
       FROM recovery_history h
       LEFT JOIN users u ON u.id = h.changed_by
       WHERE h.recovery_id = ?
       ORDER BY h.created_at ASC, h.id ASC`
    )
    .all(record.id);

  return {
    ...record,
    owner_confirmed: Boolean(record.owner_confirmed),
    finder_confirmed: Boolean(record.finder_confirmed),
    history,
  };
}

const listRecoveries = asyncHandler(async (req, res) => {
  const db = getDb();
  let rows;
  if (req.user.role === 'admin') {
    rows = db.prepare(`${RECOVERY_SELECT} ORDER BY r.updated_at DESC, r.id DESC`).all();
  } else {
    rows = db
      .prepare(`${RECOVERY_SELECT} WHERE l.user_id = ? OR f.user_id = ? ORDER BY r.updated_at DESC, r.id DESC`)
      .all(req.user.id, req.user.id);
  }

  res.json({
    success: true,
    data: {
      recoveries: rows.map((r) => attachHistory(db, r)),
    },
  });
});

const getRecovery = asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const row = db.prepare(`${RECOVERY_SELECT} WHERE r.id = ?`).get(id);

  if (!row) {
    throw new AppError('Recovery record not found.', 404);
  }
  if (req.user.role !== 'admin' && req.user.id !== row.owner_id && req.user.id !== row.finder_id) {
    throw new AppError('You do not have access to this recovery record.', 403);
  }

  res.json({
    success: true,
    data: { recovery: attachHistory(db, row) },
  });
});

const updateRecoveryStatus = asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const row = db.prepare(`${RECOVERY_SELECT} WHERE r.id = ?`).get(id);

  if (!row) {
    throw new AppError('Recovery record not found.', 404);
  }
  if (req.user.role !== 'admin' && req.user.id !== row.owner_id && req.user.id !== row.finder_id) {
    throw new AppError('You are not authorized to update this recovery status.', 403);
  }

  const { status, notes, handover_location, handover_time, confirm_party } = req.body;
  const result = transitionRecoveryStatus({
    recoveryId: id,
    newStatus: status,
    actorUserId: req.user.id,
    actorRole: req.user.role,
    notes,
    handoverLocation: handover_location,
    handoverTime: handover_time,
    confirmParty: confirm_party,
  });

  if (result.error) {
    throw new AppError(result.error, result.statusCode || 400);
  }

  const refreshed = db.prepare(`${RECOVERY_SELECT} WHERE r.id = ?`).get(id);
  res.json({
    success: true,
    message: result.message || `Recovery status updated to ${refreshed.status}.`,
    data: {
      recovery: attachHistory(db, refreshed),
      awaitingCounterpartConfirmation: Boolean(result.awaitingCounterpartConfirmation),
    },
  });
});

module.exports = {
  updateStatusSchema,
  listRecoveries,
  getRecovery,
  updateRecoveryStatus,
};
