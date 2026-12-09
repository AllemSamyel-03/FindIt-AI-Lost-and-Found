const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { getDb } = require('../config/database');
const config = require('../config/env');
const { AppError, asyncHandler } = require('../utils/errors');

const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  institution: z.string().trim().min(2, 'Institution name is required').max(150),
  student_id: z.string().trim().max(50).optional().nullable(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  institution: z.string().trim().min(2).max(150),
  student_id: z.string().trim().max(50).optional().nullable(),
});

function signToken(user) {
  return jwt.sign({ userId: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

const AVATAR_COLORS = ['#4f46e5', '#6366f1', '#7c3aed', '#0ea5e9', '#0284c7', '#4338ca'];

const register = asyncHandler(async (req, res) => {
  const data = req.body;
  const db = getDb();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(data.email);
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const passwordHash = await bcrypt.hash(data.password, 10);
  const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

  const result = db
    .prepare(
      `INSERT INTO users (full_name, email, password_hash, institution, student_id, role, avatar_color)
       VALUES (?, ?, ?, ?, ?, 'user', ?)`
    )
    .run(
      data.full_name,
      data.email,
      passwordHash,
      data.institution,
      data.student_id || null,
      avatarColor
    );

  const user = db
    .prepare(
      'SELECT id, full_name, email, institution, student_id, role, avatar_color, created_at FROM users WHERE id = ?'
    )
    .get(result.lastInsertRowid);

  const token = signToken(user);

  res.status(201).json({
    success: true,
    message: 'Account registered successfully.',
    data: { token, user },
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const db = getDb();

  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!userRow) {
    throw new AppError('Invalid email or password.', 401);
  }

  const valid = await bcrypt.compare(password, userRow.password_hash);
  if (!valid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const user = {
    id: userRow.id,
    full_name: userRow.full_name,
    email: userRow.email,
    institution: userRow.institution,
    student_id: userRow.student_id,
    role: userRow.role,
    avatar_color: userRow.avatar_color,
    created_at: userRow.created_at,
  };

  const token = signToken(user);

  res.json({
    success: true,
    message: 'Signed in successfully.',
    data: { token, user },
  });
});

const getMe = asyncHandler(async (req, res) => {
  const db = getDb();
  const lostCount = db.prepare('SELECT COUNT(*) as c FROM lost_items WHERE user_id = ?').get(req.user.id).c;
  const foundCount = db.prepare('SELECT COUNT(*) as c FROM found_items WHERE user_id = ?').get(req.user.id).c;
  const unreadNotifications = db
    .prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user.id).c;

  res.json({
    success: true,
    data: {
      user: req.user,
      counts: {
        lostReports: lostCount,
        foundReports: foundCount,
        unreadNotifications,
      },
    },
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const { full_name, institution, student_id } = req.body;
  const db = getDb();

  db.prepare(
    `UPDATE users SET full_name = ?, institution = ?, student_id = ? WHERE id = ?`
  ).run(full_name, institution, student_id || null, req.user.id);

  const updated = db
    .prepare(
      'SELECT id, full_name, email, institution, student_id, role, avatar_color, created_at FROM users WHERE id = ?'
    )
    .get(req.user.id);

  res.json({
    success: true,
    message: 'Profile updated successfully.',
    data: { user: updated },
  });
});

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  register,
  login,
  getMe,
  updateProfile,
};
