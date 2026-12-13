CREATE TABLE IF NOT EXISTS editorial_collection (
 source_id TEXT PRIMARY KEY,
 checked_at TEXT NOT NULL,
 last_success_at TEXT,
 status TEXT NOT NULL CHECK(status IN ('loaded','unavailable')),
 items_json TEXT NOT NULL DEFAULT '[]',
 source_revision INTEGER
);
