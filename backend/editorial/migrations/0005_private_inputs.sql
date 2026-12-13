-- Staged input copies only; existing derived collection and drafts stay intact.
CREATE TABLE IF NOT EXISTS editorial_private_inputs (
 source_id TEXT PRIMARY KEY CHECK(source_id IN ('project','curated')),
 source_revision INTEGER NOT NULL CHECK(source_revision>=1),
 payload_json TEXT NOT NULL,
 payload_sha256 TEXT NOT NULL,
 imported_at TEXT NOT NULL
);
