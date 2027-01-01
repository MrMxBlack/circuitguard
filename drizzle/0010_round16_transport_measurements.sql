CREATE TABLE transport_measurements (
  id TEXT PRIMARY KEY,
  step_id TEXT NOT NULL,
  status TEXT NOT NULL,
  observed_chars INTEGER NOT NULL,
  observed_ms INTEGER NOT NULL,
  result_text TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
