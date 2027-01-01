CREATE TABLE near_limit_sessions (
  id TEXT PRIMARY KEY,
  stamp TEXT NOT NULL,
  snapshot_backup_text TEXT NOT NULL,
  snapshot_evidence INTEGER NOT NULL,
  snapshot_audit INTEGER NOT NULL,
  baseline_bundle_chars INTEGER NOT NULL,
  baseline_evidence INTEGER NOT NULL,
  lanes_grown INTEGER NOT NULL,
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
