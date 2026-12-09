const { getDb } = require('../../src/config/database');

function runMigrations() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      institution TEXT NOT NULL,
      student_id TEXT,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin')),
      avatar_color TEXT DEFAULT '#4f46e5',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lost_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      brand TEXT,
      color TEXT,
      identifying_features TEXT,
      contact_preference TEXT DEFAULT 'in_app',
      image_path TEXT,
      image_analysis TEXT,
      structured_attributes TEXT,
      lost_location TEXT NOT NULL,
      lost_latitude REAL,
      lost_longitude REAL,
      lost_date TEXT NOT NULL,
      lost_time TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      is_flagged INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS found_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      brand TEXT,
      color TEXT,
      visible_details TEXT,
      image_path TEXT,
      image_analysis TEXT,
      structured_attributes TEXT,
      found_location TEXT NOT NULL,
      found_latitude REAL,
      found_longitude REAL,
      found_date TEXT NOT NULL,
      found_time TEXT,
      private_clues TEXT,
      status TEXT NOT NULL DEFAULT 'available',
      is_flagged INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lost_item_id INTEGER NOT NULL,
      found_item_id INTEGER NOT NULL,
      image_score REAL NOT NULL DEFAULT 0,
      description_score REAL NOT NULL DEFAULT 0,
      attribute_score REAL NOT NULL DEFAULT 0,
      location_score REAL NOT NULL DEFAULT 0,
      time_score REAL NOT NULL DEFAULT 0,
      overall_score REAL NOT NULL DEFAULT 0,
      confidence_tier TEXT NOT NULL DEFAULT 'medium',
      match_reasons TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (lost_item_id) REFERENCES lost_items(id) ON DELETE CASCADE,
      FOREIGN KEY (found_item_id) REFERENCES found_items(id) ON DELETE CASCADE,
      UNIQUE(lost_item_id, found_item_id)
    );

    CREATE TABLE IF NOT EXISTS verification_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id INTEGER NOT NULL,
      claimant_id INTEGER NOT NULL,
      questions TEXT NOT NULL,
      expected_answers TEXT NOT NULL,
      answers TEXT,
      evaluation_details TEXT,
      result TEXT,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Passed', 'Failed', 'Requires Manual Review')),
      reviewed_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
      FOREIGN KEY (claimant_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      related_match_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (related_match_id) REFERENCES matches(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS recovery_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_id INTEGER NOT NULL UNIQUE,
      lost_item_id INTEGER NOT NULL,
      found_item_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Potential Match Found' CHECK(status IN (
        'Reported',
        'Potential Match Found',
        'Verification Pending',
        'Verification Passed',
        'Handover Scheduled',
        'Successfully Recovered',
        'Closed'
      )),
      handover_notes TEXT,
      handover_location TEXT,
      handover_time TEXT,
      owner_confirmed INTEGER NOT NULL DEFAULT 0,
      finder_confirmed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE,
      FOREIGN KEY (lost_item_id) REFERENCES lost_items(id) ON DELETE CASCADE,
      FOREIGN KEY (found_item_id) REFERENCES found_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS recovery_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recovery_id INTEGER NOT NULL,
      previous_status TEXT,
      new_status TEXT NOT NULL,
      changed_by INTEGER,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (recovery_id) REFERENCES recovery_records(id) ON DELETE CASCADE,
      FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS agent_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_name TEXT NOT NULL,
      task TEXT NOT NULL,
      input_summary TEXT,
      output_summary TEXT,
      execution_status TEXT NOT NULL DEFAULT 'success' CHECK(execution_status IN ('running', 'success', 'fallback', 'error')),
      error_message TEXT,
      duration_ms INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_lost_items_user ON lost_items(user_id);
    CREATE INDEX IF NOT EXISTS idx_lost_items_category ON lost_items(category);
    CREATE INDEX IF NOT EXISTS idx_lost_items_status ON lost_items(status);
    CREATE INDEX IF NOT EXISTS idx_found_items_user ON found_items(user_id);
    CREATE INDEX IF NOT EXISTS idx_found_items_category ON found_items(category);
    CREATE INDEX IF NOT EXISTS idx_found_items_status ON found_items(status);
    CREATE INDEX IF NOT EXISTS idx_matches_score ON matches(overall_score DESC);
    CREATE INDEX IF NOT EXISTS idx_matches_lost ON matches(lost_item_id);
    CREATE INDEX IF NOT EXISTS idx_matches_found ON matches(found_item_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_recovery_match ON recovery_records(match_id);
    CREATE INDEX IF NOT EXISTS idx_agent_logs_name ON agent_logs(agent_name, created_at DESC);
  `);

  return db;
}

if (require.main === module) {
  runMigrations();
  console.log('FindIt AI SQLite database initialized successfully.');
}

module.exports = { runMigrations };
