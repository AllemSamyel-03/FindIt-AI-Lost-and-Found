const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { getDb } = require('../config/database');
const { AppError } = require('../utils/errors');

function extractToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  return header.slice(7).trim();
}

function authenticate(req, _res, next) {
  const token = extractToken(req);
  if (!token) {
    return next(new AppError('Authentication required. Please log in.', 401));
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const db = getDb();
    const user = db
      .prepare('SELECT id, full_name, email, institution, student_id, role, avatar_color, created_at FROM users WHERE id = ?')
      .get(payload.userId);

    if (!user) {
      return next(new AppError('User account no longer exists.', 401));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(new AppError('Invalid or expired authentication token.', 401));
  }
}

function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (!token) {
    return next();
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const db = getDb();
    const user = db
      .prepare('SELECT id, full_name, email, institution, student_id, role, avatar_color, created_at FROM users WHERE id = ?')
      .get(payload.userId);
    if (user) {
      req.user = user;
    }
  } catch (_err) {
    // Ignore invalid optional token
  }
  return next();
}

function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }
  if (req.user.role !== 'admin') {
    return next(new AppError('Administrator privileges required for this action.', 403));
  }
  return next();
}

module.exports = {
  authenticate,
  optionalAuth,
  requireAdmin,
};
