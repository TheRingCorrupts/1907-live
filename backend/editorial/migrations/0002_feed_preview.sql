CREATE TABLE IF NOT EXISTS editorial_feed_snapshots (
 id TEXT PRIMARY KEY,
 created_at TEXT NOT NULL,
 cards_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS editorial_feed_snapshots_recent ON editorial_feed_snapshots(created_at DESC,id);
