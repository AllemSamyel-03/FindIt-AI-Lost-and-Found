const { z } = require('zod');
const fs = require('fs');
const path = require('path');
const config = require('../config/env');
const { getDb } = require('../config/database');
const { ITEM_CATEGORIES } = require('../utils/constants');
const { AppError, asyncHandler } = require('../utils/errors');
const { resolveLocation, safeJsonParse } = require('../services/similarityService');
const { orchestrateNewReport } = require('../agents/orchestrator');

const foundItemSchema = z.object({
  item_name: z.string().trim().min(2, 'Item name is required').max(120),
  category: z.enum(ITEM_CATEGORIES, { errorMap: () => ({ message: 'Select a valid item category' }) }),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
  brand: z.string().trim().max(80).optional().nullable(),
  color: z.string().trim().max(50).optional().nullable(),
  visible_details: z.string().trim().max(600).optional().nullable(),
  found_location: z.string().trim().min(2, 'Found location is required').max(150),
  found_latitude: z.coerce.number().optional().nullable(),
  found_longitude: z.coerce.number().optional().nullable(),
  found_date: z.string().trim().min(4, 'Date found is required'),
  found_time: z.string().trim().max(20).optional().nullable(),
  private_clues: z.string().trim().min(3, 'Please provide at least one private clue for ownership verification').max(1000),
  status: z.enum(['available', 'with_campus_security', 'matched', 'recovered', 'closed']).optional().default('available'),
});

const foundItemUpdateSchema = foundItemSchema.partial();

// Strictly omit private_clues unless explicitly authorized (finder themselves or admin in owner view)
function formatFoundItem(row, includePrivateClues = false) {
  if (!row) return null;
  const formatted = {
    id: row.id,
    user_id: row.user_id,
    finder_name: row.finder_name || null,
    finder_institution: row.finder_institution || null,
    item_name: row.item_name,
    category: row.category,
    description: row.description,
    brand: row.brand,
    color: row.color,
    visible_details: row.visible_details,
    image_path: row.image_path,
    image_analysis: safeJsonParse(row.image_analysis),
    structured_attributes: safeJsonParse(row.structured_attributes),
    found_location: row.found_location,
    found_latitude: row.found_latitude,
    found_longitude: row.found_longitude,
    found_date: row.found_date,
    found_time: row.found_time,
    has_private_clues: Boolean(row.private_clues && row.private_clues.trim().length > 0),
    status: row.status,
    is_flagged: Boolean(row.is_flagged),
    created_at: row.created_at,
  };

  if (includePrivateClues) {
    formatted.private_clues = row.private_clues;
  }

  return formatted;
}

const createFoundItem = asyncHandler(async (req, res) => {
  const data = req.body;
  const db = getDb();

  const resolvedLoc = resolveLocation(data.found_location, data.found_latitude, data.found_longitude);
  const imagePath = req.file ? `/uploads/${req.file.filename}` : null;

  const result = db
    .prepare(
      `INSERT INTO found_items (
        user_id, item_name, category, description, brand, color, visible_details,
        image_path, found_location, found_latitude, found_longitude,
        found_date, found_time, private_clues, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user.id,
      data.item_name,
      data.category,
      data.description,
      data.brand || null,
      data.color || null,
      data.visible_details || null,
      imagePath,
      data.found_location,
      resolvedLoc.lat,
      resolvedLoc.lng,
      data.found_date,
      data.found_time || null,
      data.private_clues,
      data.status || 'available'
    );

  const itemId = Number(result.lastInsertRowid);
  const aiWorkflow = await orchestrateNewReport({ reportType: 'found', itemId });

  const item = db
    .prepare(
      `SELECT f.*, u.full_name AS finder_name, u.institution AS finder_institution
       FROM found_items f JOIN users u ON u.id = f.user_id WHERE f.id = ?`
    )
    .get(itemId);

  res.status(201).json({
    success: true,
    message: 'Found item report submitted securely. Private clues are encrypted/hidden from public view.',
    data: {
      item: formatFoundItem(item, true),
      aiWorkflow,
    },
  });
});

const listFoundItems = asyncHandler(async (req, res) => {
  const db = getDb();
  const {
    search = '',
    category = '',
    location = '',
    status = '',
    dateFrom = '',
    dateTo = '',
    sort = 'newest',
    mine = '',
    page = '1',
    limit = '12',
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
  const offset = (pageNum - 1) * limitNum;

  const where = ['1=1'];
  const params = [];

  const isMine = mine === 'true' && Boolean(req.user);
  if (isMine) {
    where.push('f.user_id = ?');
    params.push(req.user.id);
  }
  if (search.trim()) {
    where.push('(f.item_name LIKE ? OR f.description LIKE ? OR f.brand LIKE ? OR f.color LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q, q);
  }
  if (category && category !== 'All') {
    where.push('f.category = ?');
    params.push(category);
  }
  if (location.trim()) {
    where.push('f.found_location LIKE ?');
    params.push(`%${location.trim()}%`);
  }
  if (status && status !== 'All') {
    where.push('f.status = ?');
    params.push(status);
  }
  if (dateFrom) {
    where.push('f.found_date >= ?');
    params.push(dateFrom);
  }
  if (dateTo) {
    where.push('f.found_date <= ?');
    params.push(dateTo);
  }

  let orderBy = 'f.created_at DESC';
  if (sort === 'oldest') orderBy = 'f.created_at ASC';
  else if (sort === 'date_desc') orderBy = 'f.found_date DESC, f.created_at DESC';
  else if (sort === 'name_asc') orderBy = 'f.item_name ASC';

  const whereClause = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) as total FROM found_items f WHERE ${whereClause}`).get(...params).total;

  const rows = db
    .prepare(
      `SELECT f.*, u.full_name AS finder_name, u.institution AS finder_institution
       FROM found_items f
       JOIN users u ON u.id = f.user_id
       WHERE ${whereClause}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`
    )
    .all(...params, limitNum, offset);

  res.json({
    success: true,
    data: {
      items: rows.map((row) => formatFoundItem(row, isMine)),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    },
  });
});

const getFoundItem = asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const row = db
    .prepare(
      `SELECT f.*, u.full_name AS finder_name, u.institution AS finder_institution
       FROM found_items f JOIN users u ON u.id = f.user_id WHERE f.id = ?`
    )
    .get(id);

  if (!row) {
    throw new AppError('Found item report not found.', 404);
  }

  const canSeePrivate = req.user && (req.user.id === row.user_id || req.user.role === 'admin');
  const matchCount = db
    .prepare("SELECT COUNT(*) as c FROM matches WHERE found_item_id = ? AND status NOT IN ('rejected', 'incorrect')")
    .get(id).c;

  res.json({
    success: true,
    data: {
      item: formatFoundItem(row, Boolean(canSeePrivate)),
      matchCount,
    },
  });
});

const updateFoundItem = asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM found_items WHERE id = ?').get(id);

  if (!existing) {
    throw new AppError('Found item report not found.', 404);
  }
  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('You do not have permission to edit this report.', 403);
  }

  const data = req.body;
  const resolvedLoc = resolveLocation(
    data.found_location ?? existing.found_location,
    data.found_latitude ?? existing.found_latitude,
    data.found_longitude ?? existing.found_longitude
  );

  db.prepare(
    `UPDATE found_items SET
      item_name = ?, category = ?, description = ?, brand = ?, color = ?,
      visible_details = ?, found_location = ?, found_latitude = ?, found_longitude = ?,
      found_date = ?, found_time = ?, private_clues = ?, status = ?
     WHERE id = ?`
  ).run(
    data.item_name ?? existing.item_name,
    data.category ?? existing.category,
    data.description ?? existing.description,
    data.brand !== undefined ? data.brand : existing.brand,
    data.color !== undefined ? data.color : existing.color,
    data.visible_details !== undefined ? data.visible_details : existing.visible_details,
    data.found_location ?? existing.found_location,
    resolvedLoc.lat,
    resolvedLoc.lng,
    data.found_date ?? existing.found_date,
    data.found_time !== undefined ? data.found_time : existing.found_time,
    data.private_clues ?? existing.private_clues,
    data.status ?? existing.status,
    id
  );

  const updated = db
    .prepare(
      `SELECT f.*, u.full_name AS finder_name, u.institution AS finder_institution
       FROM found_items f JOIN users u ON u.id = f.user_id WHERE f.id = ?`
    )
    .get(id);

  res.json({
    success: true,
    message: 'Found item report updated.',
    data: { item: formatFoundItem(updated, true) },
  });
});

const deleteFoundItem = asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM found_items WHERE id = ?').get(id);

  if (!existing) {
    throw new AppError('Found item report not found.', 404);
  }
  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('You do not have permission to delete this report.', 403);
  }

  if (existing.image_path && !path.basename(existing.image_path).startsWith('demo-')) {
    const filePath = path.resolve(config.uploadsDir, path.basename(existing.image_path));
    if (filePath.startsWith(path.resolve(config.uploadsDir)) && fs.existsSync(filePath)) {
      fs.unlink(filePath, () => {});
    }
  }

  db.prepare('DELETE FROM found_items WHERE id = ?').run(id);

  res.json({
    success: true,
    message: 'Found item report deleted.',
  });
});

module.exports = {
  foundItemSchema,
  foundItemUpdateSchema,
  createFoundItem,
  listFoundItems,
  getFoundItem,
  updateFoundItem,
  deleteFoundItem,
  formatFoundItem,
};
