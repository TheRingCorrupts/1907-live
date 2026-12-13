
CREATE TABLE IF NOT EXISTS editorial_drafts (
 id TEXT PRIMARY KEY,
 created_at TEXT NOT NULL,
 input_json TEXT NOT NULL,
 draft_json TEXT NOT NULL,
 review_state TEXT NOT NULL DEFAULT 'pending' CHECK(review_state IN ('pending','accepted','rejected')),
 reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS editorial_drafts_recent ON editorial_drafts(created_at DESC,id);
CREATE TABLE IF NOT EXISTS editorial_stories (
 id TEXT PRIMARY KEY,
 published_at TEXT NOT NULL,
 context_key TEXT NOT NULL,
 story_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS editorial_stories_context ON editorial_stories(context_key,published_at DESC,id);
CREATE INDEX IF NOT EXISTS editorial_stories_recent ON editorial_stories(published_at DESC,id);
