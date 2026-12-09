const { getDb } = require('../config/database');
const { logAgentExecution } = require('./agentLogger');

const AGENT_NAME = 'Notification Agent';

function sendNotification({ userId, title, message, type = 'info', relatedMatchId = null, deduplicate = true }) {
  const start = Date.now();
  const db = getDb();

  try {
    if (deduplicate && relatedMatchId) {
      const existing = db
        .prepare(
          'SELECT id FROM notifications WHERE user_id = ? AND related_match_id = ? AND type = ?'
        )
        .get(userId, relatedMatchId, type);

      if (existing) {
        return { created: false, id: existing.id };
      }
    }

    const res = db
      .prepare(
        `INSERT INTO notifications (user_id, title, message, type, related_match_id)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(userId, title, message, type, relatedMatchId);

    logAgentExecution({
      agentName: AGENT_NAME,
      task: `Dispatch ${type} notification`,
      inputSummary: `User #${userId}, Match #${relatedMatchId || 'N/A'}`,
      outputSummary: title,
      executionStatus: 'success',
      durationMs: Date.now() - start,
    });

    return { created: true, id: Number(res.lastInsertRowid) };
  } catch (err) {
    logAgentExecution({
      agentName: AGENT_NAME,
      task: 'Dispatch notification',
      inputSummary: `User #${userId}`,
      outputSummary: 'Failed to create notification',
      executionStatus: 'error',
      errorMessage: err.message,
      durationMs: Date.now() - start,
    });
    return { created: false, error: err.message };
  }
}

function notifyForNewMatches(matches) {
  let count = 0;
  for (const m of matches) {
    if (!m.isNew) continue;
    const score = m.scores.overall_score;

    const r1 = sendNotification({
      userId: m.lostItem.user_id,
      title: `Possible Match Found (${score}% Confidence)`,
      message: `A found report for "${m.foundItem.item_name}" at ${m.foundItem.found_location} matches your lost "${m.lostItem.item_name}". Start ownership verification to claim it.`,
      type: 'match',
      relatedMatchId: m.matchId,
      deduplicate: true,
    });
    if (r1.created) count += 1;

    if (m.foundItem.user_id !== m.lostItem.user_id) {
      const r2 = sendNotification({
        userId: m.foundItem.user_id,
        title: `Potential Owner Match (${score}% Confidence)`,
        message: `Someone reported losing "${m.lostItem.item_name}" near ${m.lostItem.lost_location}, matching the "${m.foundItem.item_name}" you found.`,
        type: 'match',
        relatedMatchId: m.matchId,
        deduplicate: true,
      });
      if (r2.created) count += 1;
    }
  }
  return count;
}

module.exports = {
  sendNotification,
  notifyForNewMatches,
};
