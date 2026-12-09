const { getDb } = require('../config/database');
const { asyncHandler } = require('../utils/errors');

const getDashboardStats = asyncHandler(async (_req, res) => {
  const db = getDb();

  const totalLost = db.prepare('SELECT COUNT(*) as c FROM lost_items').get().c;
  const totalFound = db.prepare('SELECT COUNT(*) as c FROM found_items').get().c;
  const potentialMatches = db
    .prepare("SELECT COUNT(*) as c FROM matches WHERE status NOT IN ('rejected', 'incorrect')")
    .get().c;
  const highConfidenceMatches = db
    .prepare("SELECT COUNT(*) as c FROM matches WHERE confidence_tier = 'high' AND status NOT IN ('rejected', 'incorrect')")
    .get().c;
  const recoveredItems = db
    .prepare("SELECT COUNT(*) as c FROM recovery_records WHERE status = 'Successfully Recovered'")
    .get().c;
  const pendingVerifications = db
    .prepare("SELECT COUNT(*) as c FROM verification_sessions WHERE status IN ('Pending', 'Requires Manual Review')")
    .get().c;
  const avgMatchScore = db
    .prepare("SELECT ROUND(AVG(overall_score), 1) as avg FROM matches WHERE status NOT IN ('rejected', 'incorrect')")
    .get().avg || 0;

  // Lost vs Found by category for Recharts
  const categoryStats = db
    .prepare(
      `SELECT c.category,
        (SELECT COUNT(*) FROM lost_items l WHERE l.category = c.category) AS lost,
        (SELECT COUNT(*) FROM found_items f WHERE f.category = c.category) AS found
       FROM (
         SELECT category FROM lost_items
         UNION
         SELECT category FROM found_items
       ) c
       ORDER BY (lost + found) DESC`
    )
    .all();

  // Lost vs Found timeline by date
  const timelineStats = db
    .prepare(
      `SELECT d.report_date AS date,
        (SELECT COUNT(*) FROM lost_items l WHERE l.lost_date = d.report_date) AS lost,
        (SELECT COUNT(*) FROM found_items f WHERE f.found_date = d.report_date) AS found
       FROM (
         SELECT lost_date AS report_date FROM lost_items
         UNION
         SELECT found_date AS report_date FROM found_items
       ) d
       ORDER BY d.report_date ASC
       LIMIT 14`
    )
    .all();

  const recentLost = db
    .prepare(
      `SELECT l.id, l.item_name, l.category, l.lost_location, l.lost_date, l.status, l.image_path, l.created_at,
              u.full_name AS reporter_name
       FROM lost_items l JOIN users u ON u.id = l.user_id
       ORDER BY l.created_at DESC, l.id DESC LIMIT 5`
    )
    .all();

  const recentFound = db
    .prepare(
      `SELECT f.id, f.item_name, f.category, f.found_location, f.found_date, f.status, f.image_path, f.created_at,
              u.full_name AS finder_name
       FROM found_items f JOIN users u ON u.id = f.user_id
       ORDER BY f.created_at DESC, f.id DESC LIMIT 5`
    )
    .all();

  const recentMatches = db
    .prepare(
      `SELECT m.id, m.overall_score, m.confidence_tier, m.status, m.created_at,
              l.item_name AS lost_item_name, l.lost_location,
              f.item_name AS found_item_name, f.found_location
       FROM matches m
       JOIN lost_items l ON l.id = m.lost_item_id
       JOIN found_items f ON f.id = m.found_item_id
       WHERE m.status NOT IN ('rejected', 'incorrect')
       ORDER BY m.created_at DESC, m.id DESC LIMIT 5`
    )
    .all();

  res.json({
    success: true,
    data: {
      stats: {
        totalLost,
        totalFound,
        potentialMatches,
        highConfidenceMatches,
        recoveredItems,
        pendingVerifications,
        avgMatchScore,
      },
      charts: {
        byCategory: categoryStats,
        timeline: timelineStats,
      },
      recentLost,
      recentFound,
      recentMatches,
    },
  });
});

const getDashboardActivity = asyncHandler(async (_req, res) => {
  const db = getDb();

  const activities = db
    .prepare(
      `SELECT * FROM (
         SELECT 'lost' AS kind, id, item_name AS title, lost_location AS location, status, created_at FROM lost_items
         UNION ALL
         SELECT 'found' AS kind, id, item_name AS title, found_location AS location, status, created_at FROM found_items
         UNION ALL
         SELECT 'agent' AS kind, id, agent_name || ': ' || task AS title, output_summary AS location, execution_status AS status, created_at FROM agent_logs
       )
       ORDER BY created_at DESC
       LIMIT 15`
    )
    .all();

  res.json({
    success: true,
    data: { activities },
  });
});

const getPublicSummary = asyncHandler(async (_req, res) => {
  const db = getDb();
  const totalLost = db.prepare('SELECT COUNT(*) as c FROM lost_items').get().c;
  const totalFound = db.prepare('SELECT COUNT(*) as c FROM found_items').get().c;
  const totalMatches = db
    .prepare("SELECT COUNT(*) as c FROM matches WHERE status NOT IN ('rejected', 'incorrect')")
    .get().c;
  const totalRecovered = db
    .prepare("SELECT COUNT(*) as c FROM recovery_records WHERE status = 'Successfully Recovered'")
    .get().c;

  const recentRecovered = db
    .prepare(
      `SELECT r.id, r.status, r.updated_at, r.handover_location,
              l.item_name, l.category, l.lost_location, l.image_path,
              m.overall_score
       FROM recovery_records r
       JOIN lost_items l ON l.id = r.lost_item_id
       JOIN matches m ON m.id = r.match_id
       ORDER BY r.updated_at DESC
       LIMIT 4`
    )
    .all();

  res.json({
    success: true,
    data: {
      stats: {
        totalLost,
        totalFound,
        totalMatches,
        totalRecovered,
      },
      recentRecovered,
    },
  });
});

module.exports = {
  getDashboardStats,
  getDashboardActivity,
  getPublicSummary,
};
