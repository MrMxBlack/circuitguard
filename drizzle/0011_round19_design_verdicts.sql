CREATE TABLE design_verdicts (
  id TEXT PRIMARY KEY,
  verdict TEXT NOT NULL,
  note TEXT NOT NULL,
  build_version TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
