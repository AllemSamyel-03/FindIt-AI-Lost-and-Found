const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

// Load .env from backend directory or project root if present
const backendEnv = path.resolve(__dirname, '../../.env');
const rootEnv = path.resolve(__dirname, '../../../.env');

if (fs.existsSync(backendEnv)) {
  dotenv.config({ path: backendEnv });
} else if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
} else {
  dotenv.config();
}

const toNumber = (val, fallback) => {
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
};

const config = {
  port: toNumber(process.env.PORT, 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'findit_ai_hackathon_dev_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  dbPath: process.env.DB_PATH || path.resolve(__dirname, '../../database/findit.db'),
  uploadsDir: path.resolve(__dirname, '../../uploads'),
  matching: {
    weights: {
      image: toNumber(process.env.MATCH_WEIGHT_IMAGE, 0.30),
      description: toNumber(process.env.MATCH_WEIGHT_DESCRIPTION, 0.30),
      attributes: toNumber(process.env.MATCH_WEIGHT_ATTRIBUTES, 0.20),
      location: toNumber(process.env.MATCH_WEIGHT_LOCATION, 0.10),
      time: toNumber(process.env.MATCH_WEIGHT_TIME, 0.10),
    },
    thresholds: {
      medium: toNumber(process.env.MATCH_THRESHOLD_MEDIUM, 60),
      high: toNumber(process.env.MATCH_THRESHOLD_HIGH, 80),
    },
  },
};

module.exports = config;
