const { getDb } = require('../config/database');
const { AppError, asyncHandler } = require('../utils/errors');

const listNotifications = asyncHandler(async (req, res) => {
  const db = getDb();
  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50')
    .all(req.user.id);

  const unreadCount = db
    .prepare('SELECT COUNT(*) as c FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user.id).c;

  res.json({
    success: true,
    data: {
      notifications: notifications.map((n) => ({ ...n, is_read: Boolean(n.is_read) })),
      unreadCount,
    },
  });
});

const markAsRead = asyncHandler(async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);

  const existing = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  if (!existing) {
    throw new AppError('Notification not found.', 404);
  }
  if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('Cannot modify another user’s notification.', 403);
  }

  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);

  res.json({
    success: true,
    message: 'Notification marked as read.',
  });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({
    success: true,
    message: 'All notifications marked as read.',
  });
});

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
};
