const { z } = require('zod');
const fs = require('fs');
const path = require('path');
const config = require('../config/env');
const { getDb } = require('../config/database');
const { ITEM_CATEGORIES } = require('../utils/constants');
const { AppError, asyncHandler } = require('../utils/errors');
const { resolveLocation, safeJsonParse } = require('../services/similarityService');
const { orchestrateNewReport } = require('../agents/orchestrator');

const lostItemSchema = z.object({
  item_name: z.string().trim().min(2, 'Item name is required').max(120),
  category: z.enum(ITEM_CATEGORIES, { errorMap: () => ({ message: 'Select a valid item category' }) }),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(2000),
  brand: z.string().trim().max(80).optional().nullable(),
  color: z.string().trim().max(50).optional().nullable(),
  identifying_features: z.string().trim().max(600).optional().nullable(),
  contact_preference: z.enum(['in_app', 'campus_desk', 'verified_only']).optional().default('in_app'),
  lost_location: z.string().trim().min(2, 'Lost location is required').max(150),
  lost_latitude: z.coerce.number().optional().nullable(),
  lost_longitude: z.coerce.number().optional().nullable(),
  lost_date: z.string().trim().min(4, 'Date lost is required'),
  lost_time: z.string().trim().max(20).optional().nullable(),
});

const lostItemUpdateSchema = lostItemSchema.partial().extend({
  status: z.enum(['open', 'matched', 'recovered', 'closed']).optional(),
});

function formatLostItem(row) {
  if (!row) return null;
  return {
    id: row.id,
    user_id: row.user_id,
    reporter_name: row.reporter_name || null,
    reporter_institution: row.reporter_institution || null,
    item_name: row.item_name,
    category: row.category,
    description: row.description,
    brand: row.brand,
    color: row.color,
    identifying_features: row.identifying_features,
    contact_preference: row.contact_preference,
    image_path: row.image_path,
    image_analysis: safeJsonParse(row.image_analysis),
    structured_attributes: safeJsonParse(row.structured_attributes),
    lost_location: row.lost_location,
    lost_latitude: row.lost_latitude,
    lost_longitude: row.lost_longitude,
    lost_date: row.lost_date,
    lost_time: row.lost_time,
    status: row.status,
    is_flagged: Boolean(row.is_flagged),
    created_at: row.created_at,
  };
}

const createLostItem = asyncHandler(async (req, res) => {
  const data = req.body;
  const db = getDb();

  const resolvedLoc = resolveLocation(data.lost_location, data.lost_latitude, data.lost_longitude);
  const imagePath = req.file ? `/uploads/${req.file.filename}` : null;

  const result = db
    .prepare(
      `INSERT INTO lost_items (
        user_id, item_name, category, description, brand, color, identifying_features,
        contact_preference, image_path, lost_location, lost_latitude, lost_longitude,
        lost_date, lost_time, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`
    )
    .run(
      req.user.id,
      data.item_name,
      data.category,
      data.description,
      data.brand || null,
      data.color || null,
      data.identifying_features || null,
      data.contact_preference || 'in_app',
      imagePath,
      data.lost_location,
      resolvedLoc.lat,
      resolvedLoc.lng,
      data.lost_date,
      data.lost_time || null
    );

  const itemId = Number(result.lastInsertRowid);
  const aiWorkflow = await orchestrateNewReport({ reportType: 'lost', itemId });

  const item = db
    .prepare(
      `SELECT l.*, u.full_name AS reporter_name, u.institution AS reporter_institution
       FROM lost_items l JOIN users u ON u.id = l.user_id WHERE l.id = ?`
    )
    .get(itemId);

  res.status(201).json({
    success: true,
    message: 'Lost item report submitted and analyzed by FindIt AI agents.',
    data: {
      item: formatLostItem(item),
      aiWorkflow,
    },
  });
});

const listLostItems = asyncHandler(async (req, res) => {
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

  if (mine === 'true' && req.user) {
    where.push('l.user_id = ?');
    params.push(req.user.id);
  }
  if (search.trim()) {
    where.push('(l.item_name LIKE ? OR l.description LIKE ? OR l.brand LIKE ? OR l.color LIKE ?)');
    const q = `%${search.trim()}%`;
    params.push(q, q, q, q);
  }
  if (category && category !== 'All') {
    where.push('l.category = ?');
    params.push(category);
  }
  if (location.trim()) {
    where.push('l.lost_location LIKE ?');
    params.push(`%${location.trim()}%`);
  }
  if (status && status !== 'All') {
    where.push('l.status = ?');
    params.push(status);
  }
  if (dateFrom) {
    where.push('l.lost_date >= ?');
    params.push(dateFrom);
  }
  if (dateTo) {
    where.push('l.lost_date <= ?');
    params.push(dateTo);
  }

  let orderBy = 'l.created_at DESC';
  if (sort === 'oldest') orderBy = 'l.created_at ASC';
  else if (sort === 'date_desc') orderBy = 'l.lost_date DESC, l.created_at DESC';
  else if (sort === 'name_asc') orderBy = 'l.item_name ASC';

  const whereClause = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) as total FROM lost_items l WHERE ${whereClause}`).get(...params).total;

  const rows = db
    .prepare(
      `SELECT l.*, u.full_name AS reporter_name, u.institution AS reporter_institution
       FROM lost_items l
       JOIN users u ON u.id = l.user_id
       WHERE ${whereClause}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`
    )
    .all(...params, limitNum, offset);

  res.json({
    success: true,
    data: {
      items: rows.map(formatLostItem),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    },
  });
});

const getLostItem = asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const row = db
    .prepare(
      `SELECT l.*, u.full_name AS reporter_name, u.institution AS reporter_institution
       FROM lost_items l JOIN users u ON u.id = l.user_id WHERE l.id = ?`
    )
    .get(id);

  if (!row) {
    throw new AppError('Lost item report not found.', 404);
  }

  const matchCount = db
    .prepare("SELECT COUNT(*) as c FROM matches WHERE lost_item_id = ? AND status NOT IN ('rejected', 'incorrect')")
    .get(id).c;

  res.json({
    success: true,
    data: {
      item: formatLostItem(row),
      matchCount,
    },
  });
});

const updateLostItem = asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(id);

  if (!existing) {
    throw new AppError('Lost item report not found.', 404);
  }
  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('You do not have permission to edit this report.', 403);
  }

  const data = req.body;
  const resolvedLoc = resolveLocation(
    data.lost_location ?? existing.lost_location,
    data.lost_latitude ?? existing.lost_latitude,
    data.lost_longitude ?? existing.lost_longitude
  );

  db.prepare(
    `UPDATE lost_items SET
      item_name = ?, category = ?, description = ?, brand = ?, color = ?,
      identifying_features = ?, contact_preference = ?, lost_location = ?,
      lost_latitude = ?, lost_longitude = ?, lost_date = ?, lost_time = ?, status = ?
     WHERE id = ?`
  ).run(
    data.item_name ?? existing.item_name,
    data.category ?? existing.category,
    data.description ?? existing.description,
    data.brand !== undefined ? data.brand : existing.brand,
    data.color !== undefined ? data.color : existing.color,
    data.identifying_features !== undefined ? data.identifying_features : existing.identifying_features,
    data.contact_preference ?? existing.contact_preference,
    data.lost_location ?? existing.lost_location,
    resolvedLoc.lat,
    resolvedLoc.lng,
    data.lost_date ?? existing.lost_date,
    data.lost_time !== undefined ? data.lost_time : existing.lost_time,
    data.status ?? existing.status,
    id
  );

  const updated = db
    .prepare(
      `SELECT l.*, u.full_name AS reporter_name, u.institution AS reporter_institution
       FROM lost_items l JOIN users u ON u.id = l.user_id WHERE l.id = ?`
    )
    .get(id);

  res.json({
    success: true,
    message: 'Lost item report updated.',
    data: { item: formatLostItem(updated) },
  });
});

const deleteLostItem = asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(id);

  if (!existing) {
    throw new AppError('Lost item report not found.', 404);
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

  db.prepare('DELETE FROM lost_items WHERE id = ?').run(id);

  res.json({
    success: true,
    message: 'Lost item report deleted.',
  });
});

module.exports = {
  lostItemSchema,
  lostItemUpdateSchema,
  createLostItem,
  listLostItems,
  getLostItem,
  updateLostItem,
  deleteLostItem,
};
