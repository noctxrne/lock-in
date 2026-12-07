export const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    punch_in TEXT,
    punch_out TEXT,
    is_manual INTEGER DEFAULT 0,
    is_auto_out INTEGER DEFAULT 0,
    is_primary INTEGER DEFAULT 1,
    settings_snapshot TEXT NOT NULL,
    working_hours_sec INTEGER DEFAULT 0,
    overtime_sec INTEGER DEFAULT 0,
    shortfall_sec INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS breaks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    break_in TEXT NOT NULL,
    break_out TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS overtime_offsets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    target_date TEXT NOT NULL,
    source_year INTEGER NOT NULL,
    applied_seconds INTEGER NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS paid_leave_days (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,
    leave_type TEXT DEFAULT 'sick',
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS work_from_home_days (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS day_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,
    note TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    session_id INTEGER,
    description TEXT NOT NULL,
    old_value TEXT,
    new_value TEXT,
    timestamp TEXT NOT NULL
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_primary_session_per_day
    ON sessions(date, is_primary)
    WHERE is_primary = 1;`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_active_session_per_day
    ON sessions(date)
    WHERE punch_out IS NULL;`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_date ON sessions(date);`,
  `CREATE INDEX IF NOT EXISTS idx_breaks_session_id ON breaks(session_id);`,
  `CREATE INDEX IF NOT EXISTS idx_paid_leave_date ON paid_leave_days(date);`,
  `CREATE INDEX IF NOT EXISTS idx_overtime_offsets_target_date ON overtime_offsets(target_date);`,
  `CREATE INDEX IF NOT EXISTS idx_overtime_offsets_source_year ON overtime_offsets(source_year);`,
  `CREATE INDEX IF NOT EXISTS idx_work_from_home_date ON work_from_home_days(date);`,
  `CREATE INDEX IF NOT EXISTS idx_day_notes_date ON day_notes(date);`,
  `CREATE INDEX IF NOT EXISTS idx_audit_log_timestamp ON audit_log(timestamp DESC);`,
];
