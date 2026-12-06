CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, label TEXT NOT NULL, kind TEXT NOT NULL, data TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, label TEXT NOT NULL, created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, account_id TEXT, expires INTEGER NOT NULL, created TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS callbacks (event_id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expiry INTEGER NOT NULL);
