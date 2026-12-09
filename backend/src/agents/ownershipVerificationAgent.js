const { getDb } = require('../config/database');
const {
  generateVerificationQuestionsWithGemini,
  evaluateVerificationAnswerWithGemini,
} = require('../services/geminiService');
const { tokenize, normalizeText, safeJsonParse } = require('../services/similarityService');
const { logAgentExecution } = require('./agentLogger');

const AGENT_NAME = 'Ownership Verification Agent';

const UNCERTAIN_PHRASES = [
  'i dont know',
  "i don't know",
  'not sure',
  'no idea',
  'maybe',
  'cannot remember',
  "can't remember",
  'forgot',
  'unsure',
  'unknown',
  'guess',
  'none',
];

function deterministicGenerateQuestions(privateClues, foundItem) {
  const questions = [];
  if (privateClues && privateClues.trim().length > 0) {
    const clauses = privateClues
      .split(/[.;\n]|,\s+and\s+|\s+and\s+/i)
      .map((s) => s.trim())
      .filter((s) => s.length >= 4);

    clauses.slice(0, 3).forEach((clause, idx) => {
      const lower = clause.toLowerCase();
      let prompt =
        'Describe any unique personal marking, sticker, or hidden detail on this item that helps identify it as yours.';

      if (/(sticker|decal|patch|logo)/.test(lower)) {
        prompt = 'Is there any sticker, decal, or emblem attached to the item? If so, describe its appearance and placement.';
      } else if (/(scratch|scuff|dent|crack|mark|wear|chip)/.test(lower)) {
        prompt = 'Are there any specific scratches, dents, or physical marks on the item? Where are they located?';
      } else if (/(initial|name|written|marker|engraved|label|tag)/.test(lower)) {
        prompt = 'Are there any handwritten initials, name tags, or custom markings on the item? What do they say?';
      } else if (/(wallpaper|lockscreen|screen|password|background)/.test(lower)) {
        prompt = 'What appears on the lockscreen, wallpaper, or interior label of this item?';
      } else if (/(card|pass|note|pocket|inside|contains|zip|cash|receipt)/.test(lower)) {
        prompt = 'What specific cards, notes, or small items were kept inside this item?';
      }

      questions.push({
        id: `q${idx + 1}`,
        prompt,
        clue: clause,
        expected_keywords: tokenize(clause, true),
      });
    });
  }

  if (questions.length === 0) {
    questions.push({
      id: 'q1',
      prompt: `Please describe one distinguishing detail, internal content, or accessory associated with your ${foundItem.item_name} that wasn't listed publicly.`,
      clue: foundItem.visible_details || foundItem.description,
      expected_keywords: tokenize(`${foundItem.visible_details || ''} ${foundItem.description}`, true),
    });
  }

  return questions.slice(0, 3);
}

function deterministicEvaluateSingleAnswer(expectedEntry, claimantAnswer) {
  const normAns = normalizeText(claimantAnswer);
  if (!normAns || normAns.length < 2) {
    return { score: 0, uncertain: true, matchedKeywords: [] };
  }

  const isUncertain = UNCERTAIN_PHRASES.some((phrase) => normAns.includes(phrase));
  if (isUncertain) {
    return { score: 0.2, uncertain: true, matchedKeywords: [] };
  }

  const expectedTokens = new Set(
    (expectedEntry.expected_keywords && expectedEntry.expected_keywords.length > 0
      ? expectedEntry.expected_keywords
      : tokenize(expectedEntry.clue || '', true)
    ).map((t) => normalizeText(t))
  );

  const ansTokens = new Set(tokenize(claimantAnswer, true));
  const rawClueNorm = normalizeText(expectedEntry.clue || '');

  // Exact substring match bonus for initials/codes/numbers
  const numberOrCodeMatches = (rawClueNorm.match(/\b[a-z0-9]{2,}\b/g) || []).filter(
    (token) => token.length >= 3 && normAns.includes(token)
  );

  let hits = 0;
  const matchedKeywords = [];
  for (const tok of expectedTokens) {
    if (ansTokens.has(tok)) {
      hits += 1;
      matchedKeywords.push(tok);
    }
  }

  const denominator = Math.max(1, Math.min(expectedTokens.size, 4));
  const keywordRatio = Math.min(1, hits / denominator);
  const codeBonus = numberOrCodeMatches.length > 0 ? 0.15 : 0;
  const score = Math.min(1, keywordRatio * 0.85 + codeBonus);

  return {
    score: Number(score.toFixed(2)),
    uncertain: false,
    matchedKeywords,
  };
}

async function createVerificationSession({ matchId, claimantId }) {
  const start = Date.now();
  const db = getDb();

  const match = db
    .prepare(
      `SELECT m.*, l.user_id AS lost_user_id, l.item_name AS lost_item_name,
              f.user_id AS found_user_id, f.item_name AS found_item_name,
              f.category AS found_category, f.description AS found_description,
              f.visible_details AS found_visible_details, f.private_clues AS found_private_clues
       FROM matches m
       JOIN lost_items l ON l.id = m.lost_item_id
       JOIN found_items f ON f.id = m.found_item_id
       WHERE m.id = ?`
    )
    .get(matchId);

  if (!match) {
    return { error: 'Match not found', statusCode: 404 };
  }

  // Return existing active/completed session if already created for this match & claimant
  const existing = db
    .prepare('SELECT * FROM verification_sessions WHERE match_id = ? AND claimant_id = ? ORDER BY id DESC LIMIT 1')
    .get(matchId, claimantId);

  if (existing && existing.status === 'Pending') {
    return {
      session: sanitizeSessionForClient(existing),
      reused: true,
    };
  }

  let generatedQuestions = null;
  let usedGemini = false;
  let fallbackReason = null;

  if (match.found_private_clues && match.found_private_clues.trim()) {
    const aiQ = await generateVerificationQuestionsWithGemini(match.found_private_clues, {
      itemName: match.found_item_name,
      category: match.found_category,
      description: match.found_description,
    });

    if (aiQ.usedGemini) {
      usedGemini = true;
      generatedQuestions = aiQ.questions.map((q, idx) => ({
        id: q.id || `q${idx + 1}`,
        prompt: q.prompt,
        clue: match.found_private_clues,
        expected_keywords: q.expected_keywords || tokenize(match.found_private_clues, true),
      }));
    } else {
      fallbackReason = aiQ.reason;
    }
  }

  if (!generatedQuestions) {
    generatedQuestions = deterministicGenerateQuestions(match.found_private_clues, {
      item_name: match.found_item_name,
      description: match.found_description,
      visible_details: match.found_visible_details,
    });
  }

  const publicQuestions = generatedQuestions.map(({ id, prompt }) => ({ id, prompt }));
  const expectedAnswers = generatedQuestions.map(({ id, clue, expected_keywords }) => ({
    id,
    clue,
    expected_keywords,
  }));

  const res = db
    .prepare(
      `INSERT INTO verification_sessions (match_id, claimant_id, questions, expected_answers, status)
       VALUES (?, ?, ?, ?, 'Pending')`
    )
    .run(matchId, claimantId, JSON.stringify(publicQuestions), JSON.stringify(expectedAnswers));

  db.prepare("UPDATE matches SET status = 'verification_in_progress' WHERE id = ? AND status = 'pending'").run(
    matchId
  );

  const created = db.prepare('SELECT * FROM verification_sessions WHERE id = ?').get(res.lastInsertRowid);

  logAgentExecution({
    agentName: AGENT_NAME,
    task: 'Start ownership verification session',
    inputSummary: `Match #${matchId} for claimant #${claimantId}`,
    outputSummary: `Generated ${publicQuestions.length} non-disclosing questions`,
    executionStatus: usedGemini ? 'success' : 'fallback',
    errorMessage: fallbackReason,
    durationMs: Date.now() - start,
  });

  return { session: sanitizeSessionForClient(created), reused: false };
}

async function evaluateVerificationAnswers({ sessionId, answersPayload }) {
  const start = Date.now();
  const db = getDb();

  const session = db.prepare('SELECT * FROM verification_sessions WHERE id = ?').get(sessionId);
  if (!session) {
    return { error: 'Verification session not found', statusCode: 404 };
  }

  const publicQuestions = safeJsonParse(session.questions, []);
  const expectedAnswers = safeJsonParse(session.expected_answers, []);

  let anyUncertain = false;
  let totalDeterministic = 0;
  let totalCombined = 0;
  let usedGeminiAny = false;
  const breakdown = [];

  for (const q of publicQuestions) {
    const submitted = answersPayload.find((a) => a.id === q.id);
    const answerText = submitted?.answer || '';
    const expected = expectedAnswers.find((e) => e.id === q.id) || expectedAnswers[0] || {};

    const detEval = deterministicEvaluateSingleAnswer(expected, answerText);
    if (detEval.uncertain) anyUncertain = true;

    let finalQuestionScore = detEval.score;
    let aiNotes = null;

    if (!detEval.uncertain && expected.clue) {
      const aiEval = await evaluateVerificationAnswerWithGemini(q.prompt, expected.clue, answerText);
      if (aiEval.usedGemini) {
        usedGeminiAny = true;
        if (aiEval.data.assessment === 'uncertain') {
          anyUncertain = true;
        }
        // Backend deterministic check carries majority weight (65%); LLM cannot unilaterally pass
        finalQuestionScore = Number(
          (detEval.score * 0.65 + aiEval.data.semantic_similarity * 0.35).toFixed(2)
        );
        aiNotes = aiEval.data.rationale;
      }
    }

    totalDeterministic += detEval.score;
    totalCombined += finalQuestionScore;
    breakdown.push({
      questionId: q.id,
      deterministicScore: Math.round(detEval.score * 100),
      combinedScore: Math.round(finalQuestionScore * 100),
      uncertain: detEval.uncertain,
      note: aiNotes || (detEval.uncertain ? 'Uncertain or incomplete response' : 'Evaluated against confidential clue'),
    });
  }

  const count = Math.max(1, publicQuestions.length);
  const avgDet = totalDeterministic / count;
  const avgCombined = totalCombined / count;
  const scorePct = Math.round(avgCombined * 100);

  let finalStatus = 'Failed';
  if (anyUncertain || (avgCombined >= 0.40 && avgCombined < 0.68)) {
    finalStatus = 'Requires Manual Review';
  } else if (avgDet >= 0.50 && avgCombined >= 0.68) {
    // Both deterministic verification AND combined score must pass
    finalStatus = 'Passed';
  } else {
    finalStatus = 'Failed';
  }

  const resultSummary = `${finalStatus} (${scorePct}% verification confidence)`;

  db.prepare(
    `UPDATE verification_sessions
     SET answers = ?, evaluation_details = ?, result = ?, status = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    JSON.stringify(answersPayload),
    JSON.stringify(breakdown),
    resultSummary,
    finalStatus,
    sessionId
  );

  // Update match status accordingly
  const nextMatchStatus =
    finalStatus === 'Passed'
      ? 'verified'
      : finalStatus === 'Requires Manual Review'
      ? 'verification_in_progress'
      : 'pending';
  db.prepare('UPDATE matches SET status = ? WHERE id = ?').run(nextMatchStatus, session.match_id);

  logAgentExecution({
    agentName: AGENT_NAME,
    task: 'Evaluate claimant verification answers',
    inputSummary: `Session #${sessionId} (${count} answers)`,
    outputSummary: resultSummary,
    executionStatus: usedGeminiAny ? 'success' : 'fallback',
    durationMs: Date.now() - start,
  });

  const updated = db.prepare('SELECT * FROM verification_sessions WHERE id = ?').get(sessionId);
  return {
    session: sanitizeSessionForClient(updated),
    status: finalStatus,
    scorePct,
    breakdown,
  };
}

function sanitizeSessionForClient(session) {
  if (!session) return null;
  // NEVER return expected_answers or private_clues to the client!
  return {
    id: session.id,
    match_id: session.match_id,
    claimant_id: session.claimant_id,
    questions: safeJsonParse(session.questions, []),
    answers: safeJsonParse(session.answers, null),
    evaluation_details: safeJsonParse(session.evaluation_details, null),
    result: session.result,
    status: session.status,
    reviewed_by: session.reviewed_by,
    created_at: session.created_at,
    updated_at: session.updated_at,
  };
}

module.exports = {
  createVerificationSession,
  evaluateVerificationAnswers,
  sanitizeSessionForClient,
};
