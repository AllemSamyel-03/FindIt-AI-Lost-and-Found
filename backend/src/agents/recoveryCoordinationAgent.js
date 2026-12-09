const { getDb } = require('../config/database');
const { sendNotification } = require('./notificationAgent');
const { logAgentExecution } = require('./agentLogger');

const AGENT_NAME = 'Recovery Coordination Agent';

function ensureRecoveryRecordForMatch(matchId, actorUserId = null) {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM recovery_records WHERE match_id = ?').get(matchId);
  if (existing) return existing;

  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
  if (!match) return null;

  const res = db
    .prepare(
      `INSERT INTO recovery_records (match_id, lost_item_id, found_item_id, status, handover_notes)
       VALUES (?, ?, ?, 'Potential Match Found', ?)`
    )
    .run(
      matchId,
      match.lost_item_id,
      match.found_item_id,
      `AI Matching Agent identified ${match.overall_score}% match.`
    );

  const recoveryId = Number(res.lastInsertRowid);
  db.prepare(
    `INSERT INTO recovery_history (recovery_id, previous_status, new_status, changed_by, notes)
     VALUES (?, 'Reported', 'Potential Match Found', ?, ?)`
  ).run(recoveryId, actorUserId, 'Initial recovery tracking record created.');

  return db.prepare('SELECT * FROM recovery_records WHERE id = ?').get(recoveryId);
}

function transitionRecoveryStatus({
  recoveryId,
  newStatus,
  actorUserId,
  actorRole = 'user',
  notes = '',
  handoverLocation = null,
  handoverTime = null,
  confirmParty = null, // 'owner' | 'finder'
}) {
  const start = Date.now();
  const db = getDb();

  const record = db
    .prepare(
      `SELECT r.*, l.user_id AS owner_id, l.item_name AS lost_item_name,
              f.user_id AS finder_id, f.item_name AS found_item_name
       FROM recovery_records r
       JOIN lost_items l ON l.id = r.lost_item_id
       JOIN found_items f ON f.id = r.found_item_id
       WHERE r.id = ?`
    )
    .get(recoveryId);

  if (!record) {
    return { error: 'Recovery record not found', statusCode: 404 };
  }

  let ownerConfirmed = record.owner_confirmed;
  let finderConfirmed = record.finder_confirmed;

  if (confirmParty === 'owner' || (actorUserId === record.owner_id && newStatus === 'Successfully Recovered')) {
    ownerConfirmed = 1;
  }
  if (confirmParty === 'finder' || (actorUserId === record.finder_id && newStatus === 'Successfully Recovered')) {
    finderConfirmed = 1;
  }

  // Enforce strict recovery rule:
  // Only mark Successfully Recovered after handover is confirmed by relevant users or an admin
  if (newStatus === 'Successfully Recovered' && actorRole !== 'admin') {
    if (!(ownerConfirmed && finderConfirmed)) {
      // Save partial confirmation without prematurely marking Successfully Recovered
      db.prepare(
        `UPDATE recovery_records
         SET owner_confirmed = ?, finder_confirmed = ?,
             handover_notes = COALESCE(?, handover_notes),
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(ownerConfirmed, finderConfirmed, notes || null, recoveryId);

      db.prepare(
        `INSERT INTO recovery_history (recovery_id, previous_status, new_status, changed_by, notes)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        recoveryId,
        record.status,
        record.status,
        actorUserId,
        `${actorUserId === record.owner_id ? 'Owner' : 'Finder'} confirmed handover; awaiting counterpart confirmation.`
      );

      const updatedPartial = db.prepare('SELECT * FROM recovery_records WHERE id = ?').get(recoveryId);
      return {
        record: updatedPartial,
        awaitingCounterpartConfirmation: true,
        message: 'Your handover confirmation was recorded. Item will be marked Successfully Recovered once the other party or an administrator confirms.',
      };
    }
  }

  db.prepare(
    `UPDATE recovery_records
     SET status = ?,
         handover_notes = COALESCE(?, handover_notes),
         handover_location = COALESCE(?, handover_location),
         handover_time = COALESCE(?, handover_time),
         owner_confirmed = ?,
         finder_confirmed = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    newStatus,
    notes || null,
    handoverLocation || null,
    handoverTime || null,
    ownerConfirmed,
    finderConfirmed,
    recoveryId
  );

  db.prepare(
    `INSERT INTO recovery_history (recovery_id, previous_status, new_status, changed_by, notes)
     VALUES (?, ?, ?, ?, ?)`
  ).run(recoveryId, record.status, newStatus, actorUserId, notes || `Status updated to ${newStatus}`);

  if (newStatus === 'Successfully Recovered') {
    db.prepare("UPDATE matches SET status = 'recovered' WHERE id = ?").run(record.match_id);
    db.prepare("UPDATE lost_items SET status = 'recovered' WHERE id = ?").run(record.lost_item_id);
    db.prepare("UPDATE found_items SET status = 'recovered' WHERE id = ?").run(record.found_item_id);
  } else if (newStatus === 'Closed') {
    db.prepare("UPDATE lost_items SET status = 'closed' WHERE id = ?").run(record.lost_item_id);
    db.prepare("UPDATE found_items SET status = 'closed' WHERE id = ?").run(record.found_item_id);
  }

  // Notify both parties on key milestones
  if (['Verification Passed', 'Handover Scheduled', 'Successfully Recovered'].includes(newStatus)) {
    const msg =
      newStatus === 'Successfully Recovered'
        ? `Your "${record.lost_item_name}" has been marked as Successfully Recovered.`
        : `Recovery status for "${record.lost_item_name}" is now: ${newStatus}.`;

    sendNotification({
      userId: record.owner_id,
      title: `Recovery Update: ${newStatus}`,
      message: msg,
      type: 'recovery',
      relatedMatchId: record.match_id,
      deduplicate: false,
    });

    if (record.finder_id !== record.owner_id) {
      sendNotification({
        userId: record.finder_id,
        title: `Recovery Update: ${newStatus}`,
        message: msg,
        type: 'recovery',
        relatedMatchId: record.match_id,
        deduplicate: false,
      });
    }
  }

  logAgentExecution({
    agentName: AGENT_NAME,
    task: `Transition recovery #${recoveryId}`,
    inputSummary: `${record.status} -> ${newStatus}`,
    outputSummary: `Updated recovery #${recoveryId} successfully`,
    executionStatus: 'success',
    durationMs: Date.now() - start,
  });

  const updated = db.prepare('SELECT * FROM recovery_records WHERE id = ?').get(recoveryId);
  return { record: updated };
}

module.exports = {
  ensureRecoveryRecordForMatch,
  transitionRecoveryStatus,
};
