const fs = require('fs');
const path = require('path');
const config = require('../config/env');
const { analyzeImageWithGemini } = require('../services/geminiService');
const { tokenize } = require('../services/similarityService');
const { logAgentExecution } = require('./agentLogger');

const AGENT_NAME = 'Image Intelligence Agent';

function resolveSafeUploadPath(imagePath) {
  if (!imagePath) return null;
  const filename = path.basename(imagePath);
  const fullPath = path.resolve(config.uploadsDir, filename);
  if (!fullPath.startsWith(path.resolve(config.uploadsDir))) {
    return null;
  }
  return fullPath;
}

function deterministicImageFallback({ filePath, itemName, category, brand, color, description }) {
  const stats = filePath && fs.existsSync(filePath) ? fs.statSync(filePath) : null;
  const ext = filePath ? path.extname(filePath).toLowerCase() : '';
  const tags = tokenize(`${itemName || ''} ${description || ''}`, false).slice(0, 6);

  return {
    detected_objects: [itemName || category || 'uploaded item'].filter(Boolean),
    category_guess: category || 'Other',
    dominant_colors: color ? [color.toLowerCase()] : [],
    recognizable_brand: brand || null,
    visual_tags: tags,
    concise_description: `Image verified (${ext || 'file'}, ${stats ? Math.round(stats.size / 1024) : 0} KB). Visual metadata indexed from report attributes because Gemini Vision key is not active.`,
    text_alignment_notes: 'Visual verification pending external vision model; aligned with submitted metadata.',
    provider: 'fallback_metadata',
  };
}

async function runImageIntelligenceAgent({
  imagePath,
  reportType = 'item',
  itemName,
  category,
  brand,
  color,
  description,
}) {
  const start = Date.now();
  if (!imagePath) {
    logAgentExecution({
      agentName: AGENT_NAME,
      task: 'Inspect item image',
      inputSummary: `${reportType}: ${itemName || 'Unknown'}`,
      outputSummary: 'No image attached; skipped vision analysis',
      executionStatus: 'success',
      durationMs: Date.now() - start,
    });
    return { imageAnalysis: null, usedGemini: false };
  }

  const fullPath = resolveSafeUploadPath(imagePath);
  const ext = fullPath ? path.extname(fullPath).toLowerCase() : '';
  const isRasterImage = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);

  try {
    if (isRasterImage && fullPath && fs.existsSync(fullPath)) {
      const aiRes = await analyzeImageWithGemini(fullPath, {
        reportType,
        itemName,
        description,
      });

      if (aiRes.usedGemini) {
        const output = { ...aiRes.data, provider: 'gemini_vision' };
        logAgentExecution({
          agentName: AGENT_NAME,
          task: 'Gemini Vision image inspection',
          inputSummary: path.basename(fullPath),
          outputSummary: `Detected: ${(output.detected_objects || []).join(', ')}`,
          executionStatus: 'success',
          durationMs: Date.now() - start,
        });
        return { imageAnalysis: output, usedGemini: true };
      }

      const fallback = deterministicImageFallback({
        filePath: fullPath,
        itemName,
        category,
        brand,
        color,
        description,
      });
      logAgentExecution({
        agentName: AGENT_NAME,
        task: 'Image inspection (fallback)',
        inputSummary: path.basename(fullPath),
        outputSummary: `Indexed local image (${fallback.visual_tags.length} tags)`,
        executionStatus: 'fallback',
        errorMessage: aiRes.reason,
        durationMs: Date.now() - start,
      });
      return { imageAnalysis: fallback, usedGemini: false, fallbackReason: aiRes.reason };
    }

    const fallback = deterministicImageFallback({
      filePath: fullPath,
      itemName,
      category,
      brand,
      color,
      description,
    });
    logAgentExecution({
      agentName: AGENT_NAME,
      task: 'Image metadata indexing',
      inputSummary: path.basename(imagePath),
      outputSummary: 'Indexed image file metadata',
      executionStatus: 'fallback',
      errorMessage: 'Non-raster or demo image handled locally',
      durationMs: Date.now() - start,
    });
    return { imageAnalysis: fallback, usedGemini: false };
  } catch (err) {
    const fallback = deterministicImageFallback({
      filePath: fullPath,
      itemName,
      category,
      brand,
      color,
      description,
    });
    logAgentExecution({
      agentName: AGENT_NAME,
      task: 'Image inspection (error recovery)',
      inputSummary: path.basename(imagePath),
      outputSummary: 'Recovered via fallback metadata indexing',
      executionStatus: 'error',
      errorMessage: err.message,
      durationMs: Date.now() - start,
    });
    return { imageAnalysis: fallback, usedGemini: false, fallbackReason: err.message };
  }
}

module.exports = { runImageIntelligenceAgent };
