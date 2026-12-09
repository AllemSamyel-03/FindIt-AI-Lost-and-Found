const { getDb } = require('../config/database');

function summarize(value, maxLen = 180) {
  if (value === null || value === undefined) return '';
  const str = typeof value === 'string' ? value : JSON.stringify(value);
  return str.length > maxLen ? `${str.slice(0, maxLen - 3)}...` : str;
}

function logAgentExecution({
  agentName,
  task,
  inputSummary,
  outputSummary,
  executionStatus = 'success',
  errorMessage = null,
  durationMs = 0,
}) {
  try {
    const db = getDb();
    db.prepare(`
      INSERT INTO agent_logs (
        agent_name, task, input_summary, output_summary,
        execution_status, error_message, duration_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      agentName,
      task,
      summarize(inputSummary),
      summarize(outputSummary),
      executionStatus,
      errorMessage ? summarize(errorMessage, 250) : null,
      Math.max(0, Math.round(durationMs))
    );
  } catch (err) {
    console.error('[AgentLogger] Failed to persist agent log:', err.message);
  }
}

module.exports = { logAgentExecution };
