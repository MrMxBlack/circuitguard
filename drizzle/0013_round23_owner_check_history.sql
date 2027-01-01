CREATE TABLE owner_check_history (
  id TEXT PRIMARY KEY,
  step_id TEXT NOT NULL,
  previous_status TEXT NOT NULL,
  status TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
