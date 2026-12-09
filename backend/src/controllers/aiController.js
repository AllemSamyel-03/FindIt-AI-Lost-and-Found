const { z } = require('zod');
const { getDb } = require('../config/database');
const { isGeminiConfigured } = require('../services/geminiService');
const { runReportUnderstandingAgent } = require('../agents/reportUnderstandingAgent');
const { runImageIntelligenceAgent } = require('../agents/imageIntelligenceAgent');
const { AppError, asyncHandler } = require('../utils/errors');

const analyzeDescriptionSchema = z.object({
  item_name: z.string().trim().optional(),
  category: z.string().trim().optional(),
  description: z.string().trim().min(5, 'Description must be at least 5 characters'),
  brand: z.string().trim().optional(),
  color: z.string().trim().optional(),
});

const analyzeDescription = asyncHandler(async (req, res) => {
  const { item_name, category, description, brand, color } = req.body;
  const result = await runReportUnderstandingAgent({
    itemName: item_name,
    category,
    description,
    brand,
    color,
  });

  res.json({
    success: true,
    data: result,
  });
});

const analyzeImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please upload an image file (JPEG, PNG, or WebP) to analyze.', 400);
  }

  const result = await runImageIntelligenceAgent({
    imagePath: `/uploads/${req.file.filename}`,
    reportType: req.body.report_type || 'preview',
    itemName: req.body.item_name || '',
    category: req.body.category || '',
    brand: req.body.brand || '',
    color: req.body.color || '',
    description: req.body.description || '',
  });

  res.json({
    success: true,
    data: {
      image_path: `/uploads/${req.file.filename}`,
      ...result,
    },
  });
});

const getAgentsStatus = asyncHandler(async (_req, res) => {
  const db = getDb();
  const logs = db
    .prepare('SELECT * FROM agent_logs ORDER BY created_at DESC, id DESC LIMIT 30')
    .all();

  const agentDefinitions = [
    {
      name: 'Report Understanding Agent',
      role: 'NLP Attribute Extraction',
      description: 'Parses unstructured descriptions into category, brand, color, and identifying features.',
    },
    {
      name: 'Image Intelligence Agent',
      role: 'Multimodal Vision Analysis',
      description: 'Inspects uploaded item images via Gemini Vision or local metadata fallback.',
    },
    {
      name: 'Intelligent Matching Agent',
      role: 'Hybrid Weighted Scoring',
      description: 'Combines image, description, attributes, spatial distance, and temporal compatibility.',
    },
    {
      name: 'Ownership Verification Agent',
      role: 'Private Clue Challenge-Response',
      description: 'Generates non-disclosing questions from private clues and enforces deterministic checks.',
    },
    {
      name: 'Notification Agent',
      role: 'Deduplicated User Alerts',
      description: 'Notifies owners and finders on high/medium matches and recovery milestones.',
    },
    {
      name: 'Recovery Coordination Agent',
      role: 'Handover & Audit Trail',
      description: 'Tracks recovery state transitions and requires dual-party or admin handover confirmation.',
    },
  ];

  const agents = agentDefinitions.map((def) => {
    const recent = logs.find((l) => l.agent_name === def.name);
    const totalRuns = db
      .prepare('SELECT COUNT(*) as c FROM agent_logs WHERE agent_name = ?')
      .get(def.name).c;
    return {
      ...def,
      totalRuns,
      lastRunAt: recent?.created_at || null,
      lastStatus: recent?.execution_status || 'idle',
      lastSummary: recent?.output_summary || 'Ready',
    };
  });

  res.json({
    success: true,
    data: {
      geminiConfigured: isGeminiConfigured(),
      mode: isGeminiConfigured() ? 'gemini_hybrid' : 'deterministic_fallback',
      agents,
      recentLogs: logs,
    },
  });
});

module.exports = {
  analyzeDescriptionSchema,
  analyzeDescription,
  analyzeImage,
  getAgentsStatus,
};
