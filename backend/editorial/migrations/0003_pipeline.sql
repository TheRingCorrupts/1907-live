CREATE TABLE IF NOT EXISTS editorial_pipeline_attempts (
 day TEXT NOT NULL,
 draft_id TEXT NOT NULL,
 attempted_at TEXT NOT NULL,
 PRIMARY KEY (day,draft_id)
);
